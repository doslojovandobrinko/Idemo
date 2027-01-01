// IDEMO PRIVATE ESCAPES — DISCREET PERCENTAGE-LED HOSPITALITY OFFERS EDGE FUNCTION
// Governance Version 1.3 | Stage P2.2B Commercial Isolation & Franchise Authority Hardening
//
// Supported Routes:
//   - GET  /public?country_code=XX              (Visitor anonymized live offers — ZERO prices/identity)
//   - GET  /partner/offers                      (Partner Atelier own offers + permission/verification status)
//   - POST /partner/offers                      (Partner create draft or edit offer — edits reset approval)
//   - POST /partner/offers/action               (Partner publish | pause | resume | archive | duplicate)
//   - GET  /admin/offers?country_code=XX        (Studio Admin approval queue with pricing substantiation + Stage 1 preview + country activation flag)
//   - POST /admin/offers/review                 (Studio Admin approve | request_changes | pause | archive)
//   - POST /admin/toggle-partner-permission     (Studio Admin grant/revoke partners.can_publish_private_escapes)
//   - POST /admin/verify-hospitality-profile    (Studio Admin verify/suspend hospitality passport & promote draft->published)
//   - POST /admin/toggle-country-activation     (Creator-exclusive per-country activation gate for countries.private_escapes_enabled)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";
import {
  buildDuplicatedDraftPayload,
  deriveOfferDisplayState,
  isPrivateEscapeOfferVisibleToCaller,
  projectPublicPrivateEscapeCard,
  validatePrivateEscapeOfferInput,
} from "./commercial.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COUNTRY_CODE_RE = /^[A-Z]{2,8}$/;
// Matches authoritative SQL idemo_internal.is_partner_studio_verified(TEXT)
// and sibling Edge functions (partner_resolution, partner_privileges, made_in_serbia_public).
const PARTNER_VERIFIED_STATUSES = new Set([
  "verified",
  "approved",
  "public contact verified",
]);
const STUDIO_READ_ROLES = new Set([
  "creator",
  "super_admin",
  "country_super_admin",
  "editorial_lead",
  "partner_manager",
  "curator",
]);
const STUDIO_MUTATION_ROLES = new Set([
  "creator",
  "super_admin",
  "country_super_admin",
  "editorial_lead",
  "partner_manager",
]);

const NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

export interface PrivateEscapesDeps {
  supabase?: any;
  supabaseUrl?: string;
  serviceRoleKey?: string;
  supabaseAnonKey?: string;
  createUserClient?: (token: string) => any;
}

type StudioAccessMode = "read" | "mutate" | "creator";

interface VerifiedStudioAdmin {
  userId: string;
  role: string;
  isCreator: boolean;
  isSuperAdmin: boolean;
  allowedCountryCodes: string[];
  countryRoles: Record<string, string>;
  countryScope: string | null;
}

function getEnv(name: string): string {
  try {
    return typeof Deno !== "undefined" && Deno?.env?.get ? Deno.env.get(name) || "" : "";
  } catch {
    return "";
  }
}

function normalizeCountryCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toUpperCase();
  if (!normalized || !COUNTRY_CODE_RE.test(normalized)) return null;
  return normalized;
}

function isPartnerStudioVerified(status: unknown): boolean {
  return PARTNER_VERIFIED_STATUSES.has(String(status || "").trim().toLowerCase());
}

function buildCorsHeaders(req: Request, isAuthenticatedRoute: boolean): Record<string, string> {
  const origin = req.headers.get("Origin");
  const allowOrigin =
    origin && origin.trim().length > 0
      ? origin.trim()
      : isAuthenticatedRoute
      ? "null"
      : "*";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-partner-session",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    Vary: "Origin",
    ...(isAuthenticatedRoute ? NO_STORE_HEADERS : {}),
  };
}

function jsonResponse(
  req: Request,
  data: unknown,
  status = 200,
  isAuthenticatedRoute = false,
  extraHeaders?: Record<string, string>
) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...buildCorsHeaders(req, isAuthenticatedRoute),
      "Content-Type": "application/json",
      ...(extraHeaders || {}),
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

function generatePrivateEscapePublicCode(countryCode: string): string {
  const cc = countryCode.trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4) || "XX";
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[bytes[i % bytes.length] % alphabet.length];
  }
  return `PE-${cc}-${suffix}`;
}

async function verifyStudioAdmin(
  supabase: any,
  req: Request,
  deps: PrivateEscapesDeps,
  mode: StudioAccessMode = "mutate"
): Promise<
  | ({ ok: true } & VerifiedStudioAdmin)
  | { ok: false; status: number; error: string; message: string }
> {
  if (req.headers.has("x-partner-session")) {
    return {
      ok: false,
      status: 403,
      error: "UNAUTHORIZED",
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

  const { data: authData, error: authErr } = await supabase.auth.getUser(token);
  if (authErr || !authData?.user || typeof authData.user.id !== "string" || !UUID_RE.test(authData.user.id)) {
    return {
      ok: false,
      status: 401,
      error: "UNAUTHORIZED",
      message: "Invalid or expired Studio Admin session.",
    };
  }

  const user = authData.user;
  if (user.deleted_at) {
    return {
      ok: false,
      status: 403,
      error: "FORBIDDEN",
      message: "Studio account is inactive.",
    };
  }
  if (user.banned_until && Date.parse(String(user.banned_until)) > Date.now()) {
    return {
      ok: false,
      status: 403,
      error: "FORBIDDEN",
      message: "Studio account is suspended.",
    };
  }
  if (!user.email_confirmed_at) {
    return {
      ok: false,
      status: 403,
      error: "FORBIDDEN",
      message: "Studio account email must be confirmed.",
    };
  }

  let userSupabase: any;
  if (deps.createUserClient) {
    userSupabase = deps.createUserClient(token);
  } else {
    const supabaseUrl = deps.supabaseUrl ?? getEnv("SUPABASE_URL");
    const supabaseAnonKey = (deps.supabaseAnonKey ?? getEnv("SUPABASE_ANON_KEY")).trim();
    if (!supabaseUrl || !supabaseAnonKey) {
      return {
        ok: false,
        status: 500,
        error: "SERVER_CONFIG_ERROR",
        message: "Studio authority configuration unavailable.",
      };
    }
    userSupabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
  }

  const { data: rawScope, error: scopeErr } = await userSupabase.rpc("idemo_get_my_studio_country_scope", {});
  if (scopeErr) {
    return {
      ok: false,
      status: 502,
      error: "STUDIO_AUTHORITY_UNAVAILABLE",
      message: "Unable to verify authoritative Studio permissions.",
    };
  }

  if (
    !rawScope ||
    typeof rawScope !== "object" ||
    Array.isArray(rawScope) ||
    typeof rawScope.authenticated !== "boolean" ||
    typeof rawScope.is_super_admin !== "boolean" ||
    typeof rawScope.is_creator !== "boolean"
  ) {
    return {
      ok: false,
      status: 502,
      error: "STUDIO_AUTHORITY_INVALID",
      message: "Authoritative Studio permission response was invalid.",
    };
  }

  if (rawScope.authenticated !== true) {
    return {
      ok: false,
      status: 401,
      error: "UNAUTHORIZED",
      message: "Studio session could not be authenticated.",
    };
  }

  const isCreator = rawScope.is_creator === true;
  const isSuperAdmin = rawScope.is_super_admin === true || isCreator;
  const countryRoles: Record<string, string> = {};
  const allowedCountryCodes: string[] = [];

  if (Array.isArray(rawScope.allowed_countries)) {
    for (const entry of rawScope.allowed_countries) {
      if (!entry || typeof entry !== "object") continue;
      const code = normalizeCountryCode((entry as any).country_code);
      const assignedRole = String((entry as any).assigned_role || "").trim().toLowerCase();
      if (!code || code === "ZZ" || !STUDIO_READ_ROLES.has(assignedRole)) continue;
      countryRoles[code] = assignedRole;
      if (!allowedCountryCodes.includes(code)) {
        allowedCountryCodes.push(code);
      }
    }
  }

  const hasAnyReadAccess = isSuperAdmin || allowedCountryCodes.length > 0;
  const hasAnyMutationAccess =
    isSuperAdmin ||
    allowedCountryCodes.some((cc) => STUDIO_MUTATION_ROLES.has(countryRoles[cc] || ""));

  if (!hasAnyReadAccess) {
    return {
      ok: false,
      status: 403,
      error: "FORBIDDEN",
      message: "Insufficient Studio permissions for Private Escapes governance.",
    };
  }

  if (mode === "creator" && !isCreator) {
    return {
      ok: false,
      status: 403,
      error: "FORBIDDEN_CREATOR_ONLY",
      message: "Only the Global Creator may perform this action.",
    };
  }

  if (mode === "mutate" && !hasAnyMutationAccess) {
    return {
      ok: false,
      status: 403,
      error: "FORBIDDEN_READ_ONLY_ROLE",
      message: "Your Studio role has read-only access for Private Escapes.",
    };
  }

  const effectiveRole = isCreator
    ? "creator"
    : isSuperAdmin
    ? "super_admin"
    : allowedCountryCodes.map((cc) => countryRoles[cc]).find((r) => STUDIO_MUTATION_ROLES.has(r)) ||
      countryRoles[allowedCountryCodes[0]] ||
      "curator";

  return {
    ok: true,
    userId: user.id,
    role: effectiveRole,
    isCreator,
    isSuperAdmin,
    allowedCountryCodes,
    countryRoles,
    countryScope: isSuperAdmin ? null : allowedCountryCodes[0] || null,
  };
}

function isCountryWithinAdminScope(
  admin: { isSuperAdmin: boolean; allowedCountryCodes: string[]; countryRoles: Record<string, string> },
  targetCountryCode: string | null | undefined,
  mode: "read" | "mutate" = "mutate"
): boolean {
  if (admin.isSuperAdmin) return true;
  const target = normalizeCountryCode(targetCountryCode);
  if (!target || target === "ZZ") return false;
  if (!admin.allowedCountryCodes.includes(target)) return false;
  const roleForCountry = admin.countryRoles[target] || "";
  return mode === "read" ? STUDIO_READ_ROLES.has(roleForCountry) : STUDIO_MUTATION_ROLES.has(roleForCountry);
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
        studio_verification_status: string;
        is_studio_verified: boolean;
        can_publish_private_escapes: boolean;
        country_code: string;
        is_onboarding_template: boolean;
        must_change_pin: boolean;
        hospitality_verification_status: string;
        has_published_hospitality_profile: boolean;
        passport_approved: boolean;
      };
    }
  | { ok: false; status: number; error: string; code?: string; message: string }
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
  const { data: sessionData, error: sessionErr } = await supabase.rpc("validate_partner_session", {
    p_token_hash: tokenHash,
  });

  if (sessionErr) {
    return {
      ok: false,
      status: 502,
      error: "SESSION_VALIDATION_UNAVAILABLE",
      message: "Unable to validate partner session.",
    };
  }

  if (!sessionData || sessionData.valid !== true || typeof sessionData.partner_id !== "string" || !UUID_RE.test(sessionData.partner_id)) {
    return {
      ok: false,
      status: 401,
      error: "UNAUTHORIZED",
      message: "Invalid or expired partner session.",
    };
  }

  if (
    typeof sessionData.is_onboarding_template !== "boolean" ||
    typeof sessionData.must_change_pin !== "boolean"
  ) {
    return {
      ok: false,
      status: 502,
      error: "SESSION_CONTRACT_INVALID",
      message: "Partner session verification contract is incomplete.",
    };
  }

  if (sessionData.is_onboarding_template === true) {
    return {
      ok: false,
      status: 403,
      error: "TEMPLATE_SESSION_RESTRICTED",
      code: "TEMPLATE_SESSION_RESTRICTED",
      message: "Onboarding template accounts cannot access Private Escapes.",
    };
  }

  if (sessionData.must_change_pin === true) {
    return {
      ok: false,
      status: 403,
      error: "PIN_CHANGE_REQUIRED",
      code: "PIN_CHANGE_REQUIRED",
      message: "Replace temporary PIN before managing Private Escapes.",
    };
  }

  const [{ data: partnerRow, error: partnerErr }, { data: profileRow, error: profileErr }] = await Promise.all([
    supabase
      .from("partners")
      .select(
        "id, public_code, name, status, studio_verification_status, can_publish_private_escapes, country_code, is_onboarding_template, must_change_pin"
      )
      .eq("id", sessionData.partner_id)
      .maybeSingle(),
    supabase
      .from("partner_profile_content")
      .select("review_status, intro_published, hospitality_verification_status, hospitality_profile_published")
      .eq("partner_id", sessionData.partner_id)
      .maybeSingle(),
  ]);

  if (partnerErr || profileErr) {
    return {
      ok: false,
      status: 502,
      error: "DATABASE_ERROR",
      message: "Unable to verify partner commercial status.",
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
      code: "TEMPLATE_SESSION_RESTRICTED",
      message: "Onboarding template accounts cannot access Private Escapes.",
    };
  }

  if (partnerRow.must_change_pin !== false) {
    return {
      ok: false,
      status: 403,
      error: "PIN_CHANGE_REQUIRED",
      code: "PIN_CHANGE_REQUIRED",
      message: "Replace temporary PIN before managing Private Escapes.",
    };
  }

  const partnerStatus = String(partnerRow.status || "").trim().toLowerCase();
  if (partnerStatus !== "active") {
    return {
      ok: false,
      status: 403,
      error: "PARTNER_NOT_ACTIVE",
      message: "Partner account is not active.",
    };
  }

  const partnerCountry = normalizeCountryCode(partnerRow.country_code);
  if (!partnerCountry || partnerCountry === "ZZ") {
    return {
      ok: false,
      status: 403,
      error: "INVALID_PARTNER_COUNTRY",
      message: "Partner country assignment is invalid for commercial operations.",
    };
  }

  if (sessionData.country_code !== undefined && sessionData.country_code !== null) {
    const sessionCountry = normalizeCountryCode(sessionData.country_code);
    if (!sessionCountry || sessionCountry !== partnerCountry) {
      return {
        ok: false,
        status: 403,
        error: "COUNTRY_MISMATCH",
        message: "Partner session country scope does not match partner record.",
      };
    }
  }

  const studioVerificationStatus = String(partnerRow.studio_verification_status || "").trim().toLowerCase();
  return {
    ok: true,
    partner: {
      id: partnerRow.id,
      public_code: partnerRow.public_code || null,
      name: partnerRow.name || "Verified Partner",
      status: partnerStatus,
      studio_verification_status: studioVerificationStatus,
      is_studio_verified: isPartnerStudioVerified(studioVerificationStatus),
      can_publish_private_escapes: partnerRow.can_publish_private_escapes === true,
      country_code: partnerCountry,
      is_onboarding_template: false,
      must_change_pin: false,
      hospitality_verification_status: String(profileRow?.hospitality_verification_status || "not_applicable"),
      has_published_hospitality_profile: Boolean(profileRow?.hospitality_profile_published),
      passport_approved:
        profileRow?.review_status === "approved" &&
        typeof profileRow?.intro_published === "string" &&
        profileRow.intro_published.trim().length > 0,
    },
  };
}

function isHospitalityProfileComplete(status: string, hasPublishedProfile: boolean): boolean {
  return (status === "profile_complete" || status === "verified") && hasPublishedProfile;
}

export async function handlePrivateEscapesRequest(
  req: Request,
  deps: PrivateEscapesDeps = {}
): Promise<Response> {
  const url = new URL(req.url);
  const pathname = url.pathname.replace(/\/+$/, "");
  const isPublicRoute = pathname.endsWith("/public");

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: buildCorsHeaders(req, !isPublicRoute) });
  }

  let supabase = deps.supabase;
  if (!supabase) {
    const supabaseUrl = deps.supabaseUrl ?? getEnv("SUPABASE_URL");
    const serviceRoleKey = deps.serviceRoleKey ?? getEnv("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(
        req,
        { success: false, error: "SERVER_CONFIG_ERROR", message: "Missing server configuration." },
        500,
        !isPublicRoute
      );
    }

    supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  try {
    // ========================================================================
    // 1. PUBLIC VISITOR READ: GET /public?country_code=XX
    //    STRICT ANONYMITY CONTRACT:
    //    - Returns ONLY allow-listed Stage 1 fields (discount_percent + package attributes)
    //    - ZERO regular price, ZERO preferential price, ZERO hotel identity,
    //      ZERO exact location, ZERO hotel photos, ZERO contact, ZERO internal_hotel_ref.
    //    - Enforces LIVE non-test country + private_escapes_enabled gate
    //      (plus controlled Creator-only live testing via authoritative Governance 1.3 Creator identity).
    // ========================================================================
    if (pathname.endsWith("/public") && req.method === "GET") {
      const requestedCode = normalizeCountryCode(url.searchParams.get("country_code"));
      if (!requestedCode) {
        return jsonResponse(
          req,
          { success: false, error: "INVALID_COUNTRY_CODE", message: "Valid country_code query parameter is required." },
          400,
          false
        );
      }

      // Optional authenticated Global Creator verification (strictly Governance 1.3 Creator; fails closed to anonymous)
      let verifiedCreatorSuperAdminId: string | null = null;
      const authHeader = req.headers.get("Authorization");
      const anonKey = (deps.supabaseAnonKey ?? getEnv("SUPABASE_ANON_KEY")).trim();
      const rawBearer = authHeader && authHeader.startsWith("Bearer ") ? authHeader.substring(7).trim() : "";
      if (rawBearer && rawBearer !== anonKey && !req.headers.has("x-partner-session")) {
        try {
          const adminCheck = await verifyStudioAdmin(supabase, req, deps, "creator");
          if (adminCheck.ok && adminCheck.isCreator && UUID_RE.test(adminCheck.userId)) {
            verifiedCreatorSuperAdminId = adminCheck.userId;
          }
        } catch {
          verifiedCreatorSuperAdminId = null;
        }
      }

      const { data: countryRow, error: countryErr } = await supabase
        .from("countries")
        .select("code, private_escapes_enabled, public_launch_status, is_test_country")
        .eq("code", requestedCode)
        .maybeSingle();

      if (countryErr) {
        return jsonResponse(
          req,
          { success: false, error: "DATABASE_ERROR", message: "Failed to load country availability." },
          500,
          Boolean(verifiedCreatorSuperAdminId)
        );
      }

      const countryEnabled = Boolean(
        countryRow &&
          countryRow.code !== "ZZ" &&
          countryRow.is_test_country === false &&
          String(countryRow.public_launch_status || "").trim().toUpperCase() === "LIVE" &&
          countryRow.private_escapes_enabled === true
      );

      if (!countryEnabled && !verifiedCreatorSuperAdminId) {
        return jsonResponse(
          req,
          { success: true, country_code: requestedCode, enabled: false, offers: [] },
          200,
          false
        );
      }

      const nowIso = new Date().toISOString();

      // Explicit Stage 1 column allow-list (never fetches private prices or internal_hotel_ref!)
      let listQuery = supabase
        .from("private_escape_offers")
        .select(`
          id,
          public_code,
          country_code,
          region_code,
          experience_category,
          discount_percent,
          duration_nights,
          day_spa_access_duration_minutes,
          day_spa_access_label,
          occupancy_adults,
          occupancy_children,
          board_basis,
          inclusions,
          stay_window_start,
          stay_window_end,
          availability_pattern,
          publication_end_at,
          creator_test_auth_user_id,
          partners!inner (
            status,
            studio_verification_status,
            can_publish_private_escapes,
            country_code,
            is_onboarding_template,
            must_change_pin,
            partner_profile_content!inner (
              review_status,
              intro_published,
              hospitality_verification_status,
              hospitality_profile_published
            )
          )
        `)
        .eq("country_code", requestedCode)
        .in("status", ["published", "approved"])
        .eq("studio_moderation_state", "none")
        .lte("publication_start_at", nowIso)
        .gt("publication_end_at", nowIso)
        .eq("partners.status", "active")
        .eq("partners.is_onboarding_template", false)
        .eq("partners.must_change_pin", false)
        .eq("partners.can_publish_private_escapes", true)
        .eq("partners.country_code", requestedCode);

      if (!countryEnabled && verifiedCreatorSuperAdminId) {
        listQuery = listQuery.eq("creator_test_auth_user_id", verifiedCreatorSuperAdminId);
      } else if (countryEnabled && !verifiedCreatorSuperAdminId) {
        listQuery = listQuery.is("creator_test_auth_user_id", null);
      } else if (verifiedCreatorSuperAdminId) {
        listQuery = listQuery.or(
          `creator_test_auth_user_id.is.null,creator_test_auth_user_id.eq.${verifiedCreatorSuperAdminId}`
        );
      }

      const { data: rows, error: listErr } = await listQuery
        .order("discount_percent", { ascending: false })
        .order("stay_window_start", { ascending: true });

      if (listErr) {
        return jsonResponse(
          req,
          { success: false, error: "DATABASE_ERROR", message: "Failed to load Private Escapes." },
          500,
          Boolean(verifiedCreatorSuperAdminId)
        );
      }

      const safeOffers = (rows || [])
        .filter((r: any) => {
          if (
            !isPrivateEscapeOfferVisibleToCaller({
              creatorTestAuthUserId: r.creator_test_auth_user_id,
              verifiedSuperAdminUserId: verifiedCreatorSuperAdminId,
              countryEnabled,
            })
          ) {
            return false;
          }
          const partner = Array.isArray(r.partners) ? r.partners[0] : r.partners;
          if (
            !partner ||
            String(partner.status || "").trim().toLowerCase() !== "active" ||
            partner.is_onboarding_template !== false ||
            partner.must_change_pin !== false ||
            !isPartnerStudioVerified(partner.studio_verification_status) ||
            partner.can_publish_private_escapes !== true ||
            normalizeCountryCode(partner.country_code) !== requestedCode
          ) {
            return false;
          }
          const ppc = Array.isArray(partner.partner_profile_content)
            ? partner.partner_profile_content[0]
            : partner.partner_profile_content;
          return (
            ppc &&
            isHospitalityProfileComplete(
              String(ppc.hospitality_verification_status || "not_applicable"),
              ppc.hospitality_profile_published !== null && ppc.hospitality_profile_published !== undefined
            )
          );
        })
        .map((r: any) => projectPublicPrivateEscapeCard(r));

      return jsonResponse(
        req,
        {
          success: true,
          country_code: requestedCode,
          enabled: countryEnabled || (Boolean(verifiedCreatorSuperAdminId) && safeOffers.length > 0),
          offers: safeOffers,
        },
        200,
        Boolean(verifiedCreatorSuperAdminId)
      );
    }

    // ========================================================================
    // 2. PARTNER PORTAL: GET /partner/offers
    // ========================================================================
    if (pathname.endsWith("/partner/offers") && req.method === "GET") {
      const auth = await verifyPartnerSession(supabase, req);
      if (!auth.ok) {
        return jsonResponse(
          req,
          { success: false, error: auth.error, ...(auth.code ? { code: auth.code } : {}), message: auth.message },
          auth.status,
          true
        );
      }

      const [{ data: offers, error: offersErr }, { data: countryRow }] = await Promise.all([
        supabase
          .from("private_escape_offers")
          .select("*")
          .eq("partner_id", auth.partner.id)
          .order("updated_at", { ascending: false }),
        supabase
          .from("countries")
          .select("private_escapes_enabled, public_launch_status, is_test_country")
          .eq("code", auth.partner.country_code)
          .maybeSingle(),
      ]);

      if (offersErr) {
        return jsonResponse(
          req,
          { success: false, error: "DATABASE_ERROR", message: "Failed to load partner Private Escapes." },
          500,
          true
        );
      }

      const nowMs = Date.now();
      const enriched = (offers || []).map((o: any) => ({
        ...o,
        derived_display_state: deriveOfferDisplayState(o.status, o.publication_start_at, o.publication_end_at, nowMs),
        public_card_preview: projectPublicPrivateEscapeCard(o),
      }));

      const partnerEligibleForAtelier =
        auth.partner.status === "active" &&
        auth.partner.is_studio_verified &&
        auth.partner.can_publish_private_escapes;
      const hospitalityComplete = isHospitalityProfileComplete(
        auth.partner.hospitality_verification_status,
        auth.partner.has_published_hospitality_profile
      );

      return jsonResponse(
        req,
        {
          success: true,
          can_publish_private_escapes: partnerEligibleForAtelier,
          country_private_escapes_enabled: Boolean(
            countryRow && countryRow.is_test_country === false && countryRow.private_escapes_enabled === true
          ),
          hospitality_verification_status: auth.partner.hospitality_verification_status,
          has_published_hospitality_profile: auth.partner.has_published_hospitality_profile,
          hospitality_profile_complete: hospitalityComplete,
          passport_approved: auth.partner.passport_approved,
          offers: enriched,
        },
        200,
        true
      );
    }

    // ========================================================================
    // 3. PARTNER PORTAL: POST /partner/offers (Create/Edit Draft or Publish/Republish)
    //    - Active Studio-verified partners with can_publish_private_escapes may prepare & save drafts
    //      before hospitality profile completion and before country activation.
    //    - Single-approval hospitality workflow preserved (no second hospitality verification stage):
    //      public publication (publish_immediately === true) strictly requires:
    //        (a) active, Studio-verified, non-template individual partner + can_publish_private_escapes
    //        (b) complete Hospitality Profile (profile_complete or verified + published profile, not suspended)
    //        (c) countries.private_escapes_enabled === true (non-test country) for partner's country
    //    - Rejects unrounded discounts < 20% or > 80% server-side.
    //    - Ignores any client-sent discount_percent / monetary_saving_minor.
    //    - Never fabricates Studio approval/review records.
    //    - Strictly blocks editing Studio-suspended or Studio-withdrawn offers.
    // ========================================================================
    if (pathname.endsWith("/partner/offers") && req.method === "POST") {
      const auth = await verifyPartnerSession(supabase, req);
      if (!auth.ok) {
        return jsonResponse(
          req,
          { success: false, error: auth.error, ...(auth.code ? { code: auth.code } : {}), message: auth.message },
          auth.status,
          true
        );
      }
      if (!auth.partner.is_studio_verified) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "STUDIO_VERIFICATION_REQUIRED",
            message: "Studio verification is required before creating or publishing Private Escapes.",
          },
          403,
          true
        );
      }
      if (auth.partner.status !== "active" || !auth.partner.can_publish_private_escapes) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "PRIVATE_ESCAPES_PERMISSION_REQUIRED",
            message: "Active partner status and explicit Private Escapes authorization are required.",
          },
          403,
          true
        );
      }

      if (auth.partner.hospitality_verification_status === "suspended") {
        return jsonResponse(
          req,
          {
            success: false,
            error: "HOSPITALITY_SUSPENDED_BY_STUDIO",
            message: "Your Hospitality Profile is suspended by IDEMO Studio. Offers cannot be created, edited, or published while suspended.",
          },
          403,
          true
        );
      }

      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      const validation = validatePrivateEscapeOfferInput(body);
      if (!validation.ok) {
        return jsonResponse(req, { success: false, error: validation.code, message: validation.message }, 400, true);
      }

      const publishImmediately = body.publish_immediately === true;
      if (publishImmediately) {
        if (
          !isHospitalityProfileComplete(
            auth.partner.hospitality_verification_status,
            auth.partner.has_published_hospitality_profile
          )
        ) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "HOSPITALITY_PROFILE_INCOMPLETE",
              message: "Complete and save your Hospitality Profile before publishing Private Escapes. You may save as a draft first.",
            },
            403,
            true
          );
        }

        const { data: countryRow, error: countryErr } = await supabase
          .from("countries")
          .select("private_escapes_enabled, is_test_country")
          .eq("code", auth.partner.country_code)
          .maybeSingle();

        if (
          countryErr ||
          !countryRow ||
          countryRow.is_test_country !== false ||
          countryRow.private_escapes_enabled !== true
        ) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "COUNTRY_PRIVATE_ESCAPES_DISABLED",
              message: `Private Escapes is not yet activated for ${auth.partner.country_code}. Save your offer as a draft until IDEMO Studio activates this country.`,
            },
            403,
            true
          );
        }
      }

      const nowIso = new Date().toISOString();
      const offerId = typeof body.offer_id === "string" && body.offer_id.trim() ? body.offer_id.trim() : null;

      if (offerId) {
        if (!UUID_RE.test(offerId)) {
          return jsonResponse(req, { success: false, error: "INVALID_OFFER_ID", message: "Invalid offer_id format." }, 400, true);
        }

        const { data: existing, error: fetchErr } = await supabase
          .from("private_escape_offers")
          .select("id, partner_id, status, published_at, studio_moderation_state")
          .eq("id", offerId)
          .eq("partner_id", auth.partner.id)
          .maybeSingle();

        if (fetchErr || !existing) {
          return jsonResponse(req, { success: false, error: "OFFER_NOT_FOUND", message: "Offer not found or access denied." }, 404, true);
        }
        if (
          existing.studio_moderation_state === "suspended_by_studio" ||
          existing.studio_moderation_state === "withdrawn_by_studio"
        ) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "STUDIO_MODERATION_LOCKED",
              message: "This offer is locked by IDEMO Studio moderation and cannot be edited or republished by the partner.",
            },
            403,
            true
          );
        }
        if (existing.status === "archived") {
          return jsonResponse(
            req,
            { success: false, error: "OFFER_ARCHIVED", message: "Archived offers are read-only. Duplicate the offer to create a new draft." },
            400,
            true
          );
        }

        if (publishImmediately && Date.parse(validation.payload.publication_end_at) <= Date.now()) {
          return jsonResponse(
            req,
            { success: false, error: "OFFER_EXPIRED", message: "Publication end date must be in the future to publish immediately." },
            400,
            true
          );
        }

        // Direct publication or draft update: clears any prior retrospective audit flag on price/terms edit
        // and NEVER fabricates Studio review records.
        const nextStatus = publishImmediately ? "published" : "draft";
        const { data: updated, error: updateErr } = await supabase
          .from("private_escape_offers")
          .update({
            ...validation.payload,
            status: nextStatus,
            published_at: publishImmediately ? (existing.published_at || nowIso) : existing.published_at,
            pricing_credibility_verified: false,
            reviewed_by: null,
            reviewed_at: null,
            review_notes: null,
            updated_at: nowIso,
          })
          .eq("id", offerId)
          .eq("partner_id", auth.partner.id)
          .select("*")
          .single();

        if (updateErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to update Private Escape offer." }, 400, true);
        }

        return jsonResponse(
          req,
          {
            success: true,
            offer: updated,
            derived_display_state: deriveOfferDisplayState(updated.status, updated.publication_start_at, updated.publication_end_at),
            public_card_preview: projectPublicPrivateEscapeCard(updated),
          },
          200,
          true
        );
      }

      if (publishImmediately && Date.parse(validation.payload.publication_end_at) <= Date.now()) {
        return jsonResponse(
          req,
          { success: false, error: "OFFER_EXPIRED", message: "Publication end date must be in the future to publish immediately." },
          400,
          true
        );
      }

      // Create new offer (draft or directly published — zero fabricated Studio review records)
      const publicCode = generatePrivateEscapePublicCode(auth.partner.country_code);
      const { data: created, error: insertErr } = await supabase
        .from("private_escape_offers")
        .insert({
          public_code: publicCode,
          partner_id: auth.partner.id,
          country_code: auth.partner.country_code,
          ...validation.payload,
          status: publishImmediately ? "published" : "draft",
          published_at: publishImmediately ? nowIso : null,
          pricing_credibility_verified: false,
          reviewed_by: null,
          reviewed_at: null,
          studio_moderation_state: "none",
        })
        .select("*")
        .single();

      if (insertErr) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to create Private Escape offer." }, 400, true);
      }

      return jsonResponse(
        req,
        {
          success: true,
          offer: created,
          derived_display_state: deriveOfferDisplayState(created.status, created.publication_start_at, created.publication_end_at),
          public_card_preview: projectPublicPrivateEscapeCard(created),
        },
        201,
        true
      );
    }

    // ========================================================================
    // 4. PARTNER PORTAL: POST /partner/offers/action
    //    Actions: publish | pause | resume | archive | duplicate
    //    Note: pause & archive remain available to owning active individual partners
    //    even after can_publish_private_escapes or verification revocation.
    // ========================================================================
    if (pathname.endsWith("/partner/offers/action") && req.method === "POST") {
      const auth = await verifyPartnerSession(supabase, req);
      if (!auth.ok) {
        return jsonResponse(
          req,
          { success: false, error: auth.error, ...(auth.code ? { code: auth.code } : {}), message: auth.message },
          auth.status,
          true
        );
      }

      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      const offerId = String(body.offer_id || "").trim();
      const action = String(body.action || "").trim().toLowerCase();

      if (!UUID_RE.test(offerId)) {
        return jsonResponse(req, { success: false, error: "INVALID_OFFER_ID", message: "Valid offer_id is required." }, 400, true);
      }

      const { data: offer, error: fetchErr } = await supabase
        .from("private_escape_offers")
        .select("*")
        .eq("id", offerId)
        .eq("partner_id", auth.partner.id)
        .maybeSingle();

      if (fetchErr || !offer) {
        return jsonResponse(req, { success: false, error: "OFFER_NOT_FOUND", message: "Offer not found or access denied." }, 404, true);
      }

      if (action === "duplicate") {
        if (!auth.partner.is_studio_verified) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "STUDIO_VERIFICATION_REQUIRED",
              message: "Studio verification is required to duplicate Private Escapes.",
            },
            403,
            true
          );
        }
        if (auth.partner.status !== "active" || !auth.partner.can_publish_private_escapes) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "PRIVATE_ESCAPES_PERMISSION_REQUIRED",
              message: "Active partner status and explicit Private Escapes authorization are required.",
            },
            403,
            true
          );
        }
        if (auth.partner.hospitality_verification_status === "suspended") {
          return jsonResponse(
            req,
            {
              success: false,
              error: "HOSPITALITY_SUSPENDED_BY_STUDIO",
              message: "Your Hospitality Profile is suspended by IDEMO Studio.",
            },
            403,
            true
          );
        }
        // Creates a new unpublished draft with new ID/public_code,
        // cleared approval state, zero inherited inquiries or publication authority.
        const newCode = generatePrivateEscapePublicCode(auth.partner.country_code);
        const dupPayload = buildDuplicatedDraftPayload(offer, newCode);
        dupPayload.country_code = auth.partner.country_code;

        const { data: duplicated, error: dupErr } = await supabase
          .from("private_escape_offers")
          .insert(dupPayload)
          .select("*")
          .single();

        if (dupErr) {
          return jsonResponse(req, { success: false, error: "DUPLICATE_FAILED", message: "Failed to duplicate Private Escape offer." }, 400, true);
        }

        await supabase.from("audit_logs").insert({
          actor_role: "partner",
          action: "private_escape_offer_duplicated",
          resource_type: "private_escape_offers",
          resource_id: duplicated.id,
          result: "success",
          safe_metadata: {
            partner_id: auth.partner.id,
            source_offer_id: offer.id,
            new_public_code: duplicated.public_code,
          },
        });

        return jsonResponse(
          req,
          {
            success: true,
            offer: duplicated,
            derived_display_state: "draft",
            public_card_preview: projectPublicPrivateEscapeCard(duplicated),
          },
          201,
          true
        );
      }

      if (action === "publish") {
        if (auth.partner.hospitality_verification_status === "suspended") {
          return jsonResponse(
            req,
            {
              success: false,
              error: "HOSPITALITY_SUSPENDED_BY_STUDIO",
              message: "Your Hospitality Profile is suspended by IDEMO Studio and offers cannot be published.",
            },
            403,
            true
          );
        }
        if (!auth.partner.is_studio_verified) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "STUDIO_VERIFICATION_REQUIRED",
              message: "Studio verification is required before publishing Private Escapes.",
            },
            403,
            true
          );
        }
        if (
          auth.partner.status !== "active" ||
          !auth.partner.can_publish_private_escapes ||
          !isHospitalityProfileComplete(
            auth.partner.hospitality_verification_status,
            auth.partner.has_published_hospitality_profile
          )
        ) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "HOSPITALITY_PROFILE_INCOMPLETE",
              message: "Active partner status, Private Escapes authorization, and a complete Hospitality Profile are required to publish.",
            },
            403,
            true
          );
        }
        const { data: pubCountryRow, error: pubCountryErr } = await supabase
          .from("countries")
          .select("private_escapes_enabled, is_test_country")
          .eq("code", auth.partner.country_code)
          .maybeSingle();
        if (
          pubCountryErr ||
          !pubCountryRow ||
          pubCountryRow.is_test_country !== false ||
          pubCountryRow.private_escapes_enabled !== true
        ) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "COUNTRY_PRIVATE_ESCAPES_DISABLED",
              message: `Private Escapes is not yet activated for ${auth.partner.country_code}. Offers remain drafts until IDEMO Studio activates this country.`,
            },
            403,
            true
          );
        }
        if (
          offer.studio_moderation_state === "suspended_by_studio" ||
          offer.studio_moderation_state === "withdrawn_by_studio"
        ) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "STUDIO_MODERATION_LOCKED",
              message: "This offer is locked by IDEMO Studio moderation and cannot be published by the partner.",
            },
            403,
            true
          );
        }
        if (offer.status !== "draft" && offer.status !== "pending_approval") {
          return jsonResponse(req, { success: false, error: "INVALID_TRANSITION", message: "Only draft offers can be published." }, 400, true);
        }
        if (offer.comparable_conditions_attested !== true) {
          return jsonResponse(req, { success: false, error: "COMPARABLE_CONDITIONS_ATTESTATION_REQUIRED", message: "Comparable conditions attestation is required before publishing." }, 400, true);
        }
        if (Date.parse(offer.publication_end_at) <= Date.now()) {
          return jsonResponse(req, { success: false, error: "OFFER_EXPIRED", message: "Cannot publish an offer whose publication window has ended." }, 400, true);
        }
        const nowIso = new Date().toISOString();
        const { data: updated, error: uErr } = await supabase
          .from("private_escape_offers")
          .update({
            status: "published",
            published_at: offer.published_at || nowIso,
            updated_at: nowIso,
          })
          .eq("id", offer.id)
          .select("*")
          .single();
        if (uErr) return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to publish offer." }, 400, true);
        return jsonResponse(
          req,
          {
            success: true,
            offer: updated,
            derived_display_state: deriveOfferDisplayState(updated.status, updated.publication_start_at, updated.publication_end_at),
            public_card_preview: projectPublicPrivateEscapeCard(updated),
          },
          200,
          true
        );
      }

      if (action === "submit_for_review") {
        return jsonResponse(
          req,
          {
            success: false,
            error: "DIRECT_PUBLICATION_ENABLED",
            message: "Individual Private Escape offers publish directly without Studio pre-approval. Use action='publish'.",
          },
          400,
          true
        );
      }

      if (action === "pause") {
        if (offer.status !== "published" && offer.status !== "approved") {
          return jsonResponse(req, { success: false, error: "INVALID_TRANSITION", message: "Only published offers can be paused." }, 400, true);
        }
        const { data: updated, error: uErr } = await supabase
          .from("private_escape_offers")
          .update({ status: "paused", updated_at: new Date().toISOString() })
          .eq("id", offer.id)
          .select("*")
          .single();
        if (uErr) return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to pause offer." }, 400, true);
        return jsonResponse(req, { success: true, offer: updated, derived_display_state: "paused" }, 200, true);
      }

      if (action === "resume") {
        if (offer.status !== "paused") {
          return jsonResponse(req, { success: false, error: "INVALID_TRANSITION", message: "Only paused offers can be resumed." }, 400, true);
        }
        if (
          offer.studio_moderation_state === "suspended_by_studio" ||
          offer.studio_moderation_state === "withdrawn_by_studio"
        ) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "STUDIO_SUSPENSION_LOCKED",
              message: "This offer was suspended by IDEMO Studio and cannot be resumed independently by the partner.",
            },
            403,
            true
          );
        }
        if (auth.partner.hospitality_verification_status === "suspended") {
          return jsonResponse(
            req,
            {
              success: false,
              error: "HOSPITALITY_SUSPENDED_BY_STUDIO",
              message: "Your Hospitality Profile is suspended by IDEMO Studio and offers cannot be resumed.",
            },
            403,
            true
          );
        }
        if (!auth.partner.is_studio_verified) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "STUDIO_VERIFICATION_REQUIRED",
              message: "Studio verification is required to resume Private Escapes.",
            },
            403,
            true
          );
        }
        if (
          auth.partner.status !== "active" ||
          !auth.partner.can_publish_private_escapes ||
          !isHospitalityProfileComplete(
            auth.partner.hospitality_verification_status,
            auth.partner.has_published_hospitality_profile
          )
        ) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "HOSPITALITY_PROFILE_INCOMPLETE",
              message: "Active partner status, Private Escapes authorization, and a complete Hospitality Profile are required to resume.",
            },
            403,
            true
          );
        }
        const { data: resumeCountryRow, error: resumeCountryErr } = await supabase
          .from("countries")
          .select("private_escapes_enabled, is_test_country")
          .eq("code", auth.partner.country_code)
          .maybeSingle();
        if (
          resumeCountryErr ||
          !resumeCountryRow ||
          resumeCountryRow.is_test_country !== false ||
          resumeCountryRow.private_escapes_enabled !== true
        ) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "COUNTRY_PRIVATE_ESCAPES_DISABLED",
              message: `Private Escapes is not yet activated for ${auth.partner.country_code}. Offers cannot resume while country activation is disabled.`,
            },
            403,
            true
          );
        }
        if (Date.parse(offer.publication_end_at) <= Date.now()) {
          return jsonResponse(req, { success: false, error: "OFFER_EXPIRED", message: "Cannot resume an offer whose publication window has ended." }, 400, true);
        }
        const nowIso = new Date().toISOString();
        const { data: updated, error: uErr } = await supabase
          .from("private_escape_offers")
          .update({
            status: "published",
            published_at: offer.published_at || nowIso,
            updated_at: nowIso,
          })
          .eq("id", offer.id)
          .select("*")
          .single();
        if (uErr) return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to resume offer." }, 400, true);
        return jsonResponse(
          req,
          {
            success: true,
            offer: updated,
            derived_display_state: deriveOfferDisplayState(updated.status, updated.publication_start_at, updated.publication_end_at),
          },
          200,
          true
        );
      }

      if (action === "archive") {
        if (offer.studio_moderation_state === "withdrawn_by_studio") {
          return jsonResponse(
            req,
            {
              success: false,
              error: "STUDIO_MODERATION_LOCKED",
              message: "This offer was already withdrawn by IDEMO Studio.",
            },
            403,
            true
          );
        }
        const { data: updated, error: uErr } = await supabase
          .from("private_escape_offers")
          .update({ status: "archived", updated_at: new Date().toISOString() })
          .eq("id", offer.id)
          .select("*")
          .single();
        if (uErr) return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to archive offer." }, 400, true);
        return jsonResponse(req, { success: true, offer: updated, derived_display_state: "archived" }, 200, true);
      }

      return jsonResponse(req, { success: false, error: "UNSUPPORTED_ACTION", message: "Unsupported offer action." }, 400, true);
    }

    // ========================================================================
    // 5. STUDIO ADMIN: GET /admin/offers?country_code=XX
    // ========================================================================
    if (pathname.endsWith("/admin/offers") && req.method === "GET") {
      const admin = await verifyStudioAdmin(supabase, req, deps, "read");
      if (!admin.ok) {
        return jsonResponse(req, { success: false, error: admin.error, message: admin.message }, admin.status, true);
      }

      const rawRequested = url.searchParams.get("country_code");
      const requestedCode = rawRequested && rawRequested.trim() ? normalizeCountryCode(rawRequested) : null;
      if (rawRequested && rawRequested.trim() && !requestedCode) {
        return jsonResponse(req, { success: false, error: "INVALID_COUNTRY_CODE", message: "Invalid country_code." }, 400, true);
      }
      if (requestedCode && !isCountryWithinAdminScope(admin, requestedCode, "read")) {
        return jsonResponse(
          req,
          { success: false, error: "FORBIDDEN_COUNTRY_SCOPE", message: "Your Studio account is scoped to another country." },
          403,
          true
        );
      }

      const effectiveCountry = requestedCode || (!admin.isSuperAdmin && admin.allowedCountryCodes.length === 1 ? admin.allowedCountryCodes[0] : null);

      let query = supabase
        .from("private_escape_offers")
        .select("*, partners ( id, name, public_code, status, studio_verification_status, can_publish_private_escapes, country_code, is_onboarding_template )")
        .order("updated_at", { ascending: false });

      let partnersQuery = supabase
        .from("partners")
        .select("id, public_code, name, status, studio_verification_status, can_publish_private_escapes, country_code, is_onboarding_template, must_change_pin")
        .eq("is_onboarding_template", false)
        .order("name", { ascending: true });

      if (effectiveCountry) {
        query = query.eq("country_code", effectiveCountry);
        partnersQuery = partnersQuery.eq("country_code", effectiveCountry);
      } else if (!admin.isSuperAdmin) {
        query = query.in("country_code", admin.allowedCountryCodes);
        partnersQuery = partnersQuery.in("country_code", admin.allowedCountryCodes);
      }

      const [{ data: rows, error: listErr }, { data: partnerRows, error: partnerListErr }] = await Promise.all([
        query,
        partnersQuery,
      ]);
      if (listErr || partnerListErr) {
        return jsonResponse(
          req,
          { success: false, error: "DATABASE_ERROR", message: "Failed to load Studio Private Escapes queue." },
          500,
          true
        );
      }

      let countryPrivateEscapesEnabled: boolean | null = null;
      if (effectiveCountry) {
        const { data: cRow } = await supabase
          .from("countries")
          .select("private_escapes_enabled")
          .eq("code", effectiveCountry)
          .maybeSingle();
        countryPrivateEscapesEnabled = Boolean(cRow?.private_escapes_enabled);
      }

      const nowMs = Date.now();
      const enriched = (rows || []).map((row: any) => ({
        ...row,
        derived_display_state: deriveOfferDisplayState(row.status, row.publication_start_at, row.publication_end_at, nowMs),
        stage_1_public_preview: projectPublicPrivateEscapeCard(row),
      }));

      return jsonResponse(
        req,
        {
          success: true,
          country_code: effectiveCountry,
          country_private_escapes_enabled: countryPrivateEscapesEnabled,
          offers: enriched,
          partners: (partnerRows || []).filter((p: any) => p.is_onboarding_template === false),
        },
        200,
        true
      );
    }

    // ========================================================================
    // 6. STUDIO ADMIN: POST /admin/offers/review
    // ========================================================================
    if (pathname.endsWith("/admin/offers/review") && req.method === "POST") {
      const admin = await verifyStudioAdmin(supabase, req, deps, "mutate");
      if (!admin.ok) {
        return jsonResponse(req, { success: false, error: admin.error, message: admin.message }, admin.status, true);
      }

      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      const offerId = String(body.offer_id || "").trim();
      const decision = String(body.decision || "").trim().toLowerCase();
      const reviewNotes = typeof body.review_notes === "string" ? body.review_notes.trim().slice(0, 500) : null;

      if (!UUID_RE.test(offerId)) {
        return jsonResponse(req, { success: false, error: "INVALID_OFFER_ID", message: "Valid offer_id is required." }, 400, true);
      }

      const { data: offer, error: fetchErr } = await supabase
        .from("private_escape_offers")
        .select("*")
        .eq("id", offerId)
        .maybeSingle();

      if (fetchErr || !offer) {
        return jsonResponse(req, { success: false, error: "OFFER_NOT_FOUND", message: "Offer not found." }, 404, true);
      }

      if (!isCountryWithinAdminScope(admin, String(offer.country_code || ""))) {
        return jsonResponse(req, { success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "Offer is outside your assigned country scope." }, 403, true);
      }

      const nowIso = new Date().toISOString();
      let updatePayload: Record<string, unknown>;

      if (decision === "audit_verify" || decision === "approve") {
        if (body.pricing_credibility_verified !== true || body.anonymity_verified !== true) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "STUDIO_VERIFICATION_CHECKS_REQUIRED",
              message: "Studio must explicitly confirm both pricing_credibility_verified and anonymity_verified when recording a retrospective audit.",
            },
            400,
            true
          );
        }
        updatePayload = {
          status: offer.status === "pending_approval" ? "published" : offer.status,
          published_at: offer.published_at || (offer.status === "pending_approval" ? nowIso : offer.published_at),
          pricing_credibility_verified: true,
          reviewed_by: admin.userId,
          reviewed_at: nowIso,
          review_notes: reviewNotes,
          updated_at: nowIso,
        };
      } else if (decision === "request_changes") {
        updatePayload = {
          status: "draft",
          pricing_credibility_verified: false,
          reviewed_by: admin.userId,
          reviewed_at: nowIso,
          review_notes: reviewNotes || "Returned to draft for pricing or anonymity adjustments.",
          studio_moderation_state: "none",
          updated_at: nowIso,
        };
      } else if (decision === "pause" || decision === "suspend") {
        updatePayload = {
          status: "paused",
          studio_moderation_state: "suspended_by_studio",
          studio_moderated_by: admin.userId,
          studio_moderated_at: nowIso,
          studio_moderation_reason: reviewNotes || "Suspended by IDEMO Studio.",
          reviewed_by: admin.userId,
          reviewed_at: nowIso,
          review_notes: reviewNotes,
          updated_at: nowIso,
        };
      } else if (decision === "lift_suspension") {
        if (offer.studio_moderation_state !== "suspended_by_studio") {
          return jsonResponse(
            req,
            { success: false, error: "NOT_STUDIO_SUSPENDED", message: "Only Studio-suspended offers can have their suspension lifted." },
            400,
            true
          );
        }
        updatePayload = {
          status: "paused",
          studio_moderation_state: "none",
          studio_moderated_by: null,
          studio_moderated_at: null,
          studio_moderation_reason: null,
          reviewed_by: admin.userId,
          reviewed_at: nowIso,
          review_notes: reviewNotes,
          updated_at: nowIso,
        };
      } else if (decision === "archive" || decision === "withdraw") {
        updatePayload = {
          status: "archived",
          studio_moderation_state: "withdrawn_by_studio",
          studio_moderated_by: admin.userId,
          studio_moderated_at: nowIso,
          studio_moderation_reason: reviewNotes || "Withdrawn by IDEMO Studio.",
          reviewed_by: admin.userId,
          reviewed_at: nowIso,
          review_notes: reviewNotes,
          updated_at: nowIso,
        };
      } else {
        return jsonResponse(req, { success: false, error: "INVALID_DECISION", message: "Unsupported review decision." }, 400, true);
      }

      const { data: updated, error: uErr } = await supabase
        .from("private_escape_offers")
        .update(updatePayload)
        .eq("id", offer.id)
        .select("*")
        .single();

      if (uErr) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to record offer review." }, 400, true);
      }

      await supabase.from("audit_logs").insert({
        actor_auth_user_id: admin.userId,
        actor_role: admin.role,
        action: `private_escape_offer_${decision}`,
        resource_type: "private_escape_offers",
        resource_id: offer.id,
        result: "success",
        safe_metadata: {
          country_code: offer.country_code,
          public_code: offer.public_code,
          decision,
          discount_percent: offer.discount_percent,
        },
      });

      return jsonResponse(
        req,
        {
          success: true,
          offer: updated,
          derived_display_state: deriveOfferDisplayState(updated.status, updated.publication_start_at, updated.publication_end_at),
        },
        200,
        true
      );
    }

    // ========================================================================
    // 7. STUDIO ADMIN: POST /admin/toggle-partner-permission
    // ========================================================================
    if (pathname.endsWith("/admin/toggle-partner-permission") && req.method === "POST") {
      const admin = await verifyStudioAdmin(supabase, req, deps, "mutate");
      if (!admin.ok) {
        return jsonResponse(req, { success: false, error: admin.error, message: admin.message }, admin.status, true);
      }

      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      const partnerId = typeof body.partner_id === "string" ? body.partner_id.trim() : "";
      const publicCode = typeof body.public_code === "string" ? body.public_code.trim() : "";
      const allowed = Boolean(body.allowed);

      if (!partnerId && !publicCode) {
        return jsonResponse(
          req,
          { success: false, error: "INVALID_PARTNER_ID", message: "Valid partner_id or public_code is required." },
          400,
          true
        );
      }

      const lookupKey = publicCode || partnerId;
      const partnerSelect =
        "id, public_code, name, status, studio_verification_status, country_code, is_onboarding_template, must_change_pin, can_publish_private_escapes";
      const lookup = UUID_RE.test(partnerId)
        ? supabase.from("partners").select(partnerSelect).eq("id", partnerId).maybeSingle()
        : supabase.from("partners").select(partnerSelect).ilike("public_code", lookupKey).maybeSingle();

      const { data: partner, error: lookupErr } = await lookup;
      if (lookupErr) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to resolve partner." }, 500, true);
      }
      if (!partner) {
        return jsonResponse(req, { success: false, error: "PARTNER_NOT_FOUND", message: "Partner not found." }, 404, true);
      }

      const targetCountry = normalizeCountryCode(partner.country_code);
      if (!targetCountry || !isCountryWithinAdminScope(admin, targetCountry)) {
        return jsonResponse(
          req,
          { success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "Partner is outside your assigned country scope." },
          403,
          true
        );
      }

      if (allowed) {
        if (partner.is_onboarding_template !== false) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "TEMPLATE_PERMISSION_FORBIDDEN",
              message: "Onboarding template accounts cannot be granted Private Escapes permission.",
            },
            403,
            true
          );
        }
        if (targetCountry === "ZZ") {
          return jsonResponse(
            req,
            {
              success: false,
              error: "INVALID_PARTNER_COUNTRY",
              message: "Test-country partners cannot be granted Private Escapes permission.",
            },
            403,
            true
          );
        }
        const { data: countryRow, error: countryErr } = await supabase
          .from("countries")
          .select("code, is_test_country")
          .eq("code", targetCountry)
          .maybeSingle();
        if (countryErr || !countryRow || countryRow.is_test_country !== false) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "INVALID_PARTNER_COUNTRY",
              message: "Partner country is not eligible for commercial Private Escapes permission.",
            },
            403,
            true
          );
        }
        if (String(partner.status || "").trim().toLowerCase() !== "active") {
          return jsonResponse(
            req,
            {
              success: false,
              error: "PARTNER_NOT_ACTIVE",
              message: "Only Active, Studio-verified partners may be granted Private Escapes eligibility.",
            },
            400,
            true
          );
        }
        if (!isPartnerStudioVerified(partner.studio_verification_status)) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "STUDIO_VERIFICATION_REQUIRED",
              message: "Partner must be Studio-verified before Private Escapes eligibility may be granted.",
            },
            403,
            true
          );
        }
      }

      const { data: updated, error: updateErr } = await supabase
        .from("partners")
        .update({ can_publish_private_escapes: allowed })
        .eq("id", partner.id)
        .select("id, public_code, name, status, studio_verification_status, country_code, can_publish_private_escapes")
        .single();

      if (updateErr) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to update partner permission." }, 500, true);
      }
      if (!updated || Boolean(updated.can_publish_private_escapes) !== allowed) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "PERSISTENCE_VERIFICATION_FAILED",
            message: "Database did not confirm the updated Private Escapes eligibility.",
          },
          500,
          true
        );
      }

      await supabase.from("audit_logs").insert({
        actor_auth_user_id: admin.userId,
        actor_role: admin.role,
        action: allowed ? "partner_private_escapes_permission_granted" : "partner_private_escapes_permission_revoked",
        resource_type: "partners",
        resource_id: updated.id,
        result: "success",
        safe_metadata: {
          country_code: targetCountry,
          public_code: updated.public_code,
          partner_id: updated.id,
          can_publish_private_escapes: Boolean(updated.can_publish_private_escapes),
        },
      });

      return jsonResponse(
        req,
        {
          success: true,
          partner_id: updated.id,
          can_publish_private_escapes: Boolean(updated.can_publish_private_escapes),
          partner: updated,
        },
        200,
        true
      );
    }

    // ========================================================================
    // 8. STUDIO ADMIN: POST /admin/verify-hospitality-profile
    //    Invokes set_partner_hospitality_verification_secure to promote
    //    hospitality_profile_draft -> hospitality_profile_published safely.
    // ========================================================================
    if (pathname.endsWith("/admin/verify-hospitality-profile") && req.method === "POST") {
      const admin = await verifyStudioAdmin(supabase, req, deps, "mutate");
      if (!admin.ok) {
        return jsonResponse(req, { success: false, error: admin.error, message: admin.message }, admin.status, true);
      }

      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      const partnerId = String(body.partner_id || "").trim();
      const status = String(body.status || "").trim().toLowerCase();
      const reviewNote = typeof body.review_note === "string" ? body.review_note.trim().slice(0, 500) : null;

      if (!UUID_RE.test(partnerId)) {
        return jsonResponse(req, { success: false, error: "INVALID_PARTNER_ID", message: "Valid partner_id is required." }, 400, true);
      }

      const { data: partner, error: partnerErr } = await supabase
        .from("partners")
        .select("id, country_code, is_onboarding_template")
        .eq("id", partnerId)
        .maybeSingle();

      if (partnerErr) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to resolve partner." }, 500, true);
      }
      if (!partner) {
        return jsonResponse(req, { success: false, error: "PARTNER_NOT_FOUND", message: "Partner not found." }, 404, true);
      }
      if (partner.is_onboarding_template !== false) {
        return jsonResponse(
          req,
          { success: false, error: "TEMPLATE_ACTION_FORBIDDEN", message: "Hospitality verification does not apply to onboarding templates." },
          403,
          true
        );
      }
      if (!isCountryWithinAdminScope(admin, String(partner.country_code || ""))) {
        return jsonResponse(req, { success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "Partner is outside your assigned country scope." }, 403, true);
      }

      const { data: rpcRes, error: rpcErr } = await supabase.rpc("set_partner_hospitality_verification_secure", {
        p_partner_id: partnerId,
        p_reviewer_id: admin.userId,
        p_status: status,
        p_review_note: reviewNote,
      });

      if (rpcErr) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to update hospitality profile status." }, 500, true);
      }

      return jsonResponse(req, rpcRes, rpcRes?.success ? 200 : 400, true);
    }

    // ========================================================================
    // 9. CREATOR EXCLUSIVE: POST /admin/toggle-country-activation
    //    Explicitly enables or disables countries.private_escapes_enabled per country.
    //    Strictly restricted to authoritative Governance 1.3 Global Creator;
    //    blocks ZZ / test countries from activation.
    // ========================================================================
    if (pathname.endsWith("/admin/toggle-country-activation") && req.method === "POST") {
      const admin = await verifyStudioAdmin(supabase, req, deps, "creator");
      if (!admin.ok) {
        return jsonResponse(req, { success: false, error: admin.error, message: admin.message }, admin.status, true);
      }

      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      const targetCode = normalizeCountryCode(body.country_code);
      const enabled = Boolean(body.enabled);

      if (!targetCode) {
        return jsonResponse(req, { success: false, error: "INVALID_COUNTRY_CODE", message: "Valid country_code is required." }, 400, true);
      }

      const { data: existingCountry, error: countryLookupErr } = await supabase
        .from("countries")
        .select("code, is_test_country")
        .eq("code", targetCode)
        .maybeSingle();

      if (countryLookupErr) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to look up country record." }, 500, true);
      }
      if (!existingCountry) {
        return jsonResponse(req, { success: false, error: "COUNTRY_NOT_FOUND", message: `Country '${targetCode}' not found.` }, 404, true);
      }
      if (enabled && (targetCode === "ZZ" || existingCountry.is_test_country === true)) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "TEST_COUNTRY_ACTIVATION_BLOCKED",
            message: "Test or sandbox countries cannot be activated for Private Escapes.",
          },
          403,
          true
        );
      }

      const { data: updatedCountry, error: updErr } = await supabase
        .from("countries")
        .update({ private_escapes_enabled: enabled })
        .eq("code", targetCode)
        .select("code, private_escapes_enabled")
        .maybeSingle();

      if (updErr) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to update country activation." }, 500, true);
      }
      if (!updatedCountry) {
        return jsonResponse(req, { success: false, error: "COUNTRY_NOT_FOUND", message: `Country '${targetCode}' not found.` }, 404, true);
      }

      await supabase.from("audit_logs").insert({
        actor_auth_user_id: admin.userId,
        actor_role: admin.role,
        action: "country_private_escapes_activation_updated",
        resource_type: "countries",
        resource_id: targetCode,
        result: "success",
        safe_metadata: { country_code: targetCode, private_escapes_enabled: enabled },
      });

      return jsonResponse(
        req,
        {
          success: true,
          country_code: updatedCountry.code,
          private_escapes_enabled: Boolean(updatedCountry.private_escapes_enabled),
        },
        200,
        true
      );
    }

    return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Private Escapes endpoint not found." }, 404, !isPublicRoute);
  } catch {
    return jsonResponse(
      req,
      { success: false, error: "INTERNAL_ERROR", message: "Unexpected server error." },
      500,
      !isPublicRoute
    );
  }
}

if (!(globalThis as any).__IDEMO_DISABLE_AUTO_SERVE__) {
  serve((req: Request) => handlePrivateEscapesRequest(req));
}
