// IDEMO PRIVATE ESCAPES — DISCREET PERCENTAGE-LED HOSPITALITY OFFERS EDGE FUNCTION
// Governance Version 1.1 | Production All-Country Implementation (RS, ME, HR, HU)
//
// Supported Routes:
//   - GET  /public?country_code=XX              (Visitor anonymized live offers — ZERO prices/identity)
//   - GET  /partner/offers                      (Partner Atelier own offers + permission/verification status)
//   - POST /partner/offers                      (Partner create draft or edit offer — edits reset approval)
//   - POST /partner/offers/action               (Partner submit_for_review | pause | resume | archive | duplicate)
//   - GET  /admin/offers?country_code=XX        (Studio Admin approval queue with pricing substantiation + Stage 1 preview + country activation flag)
//   - POST /admin/offers/review                 (Studio Admin approve | request_changes | pause | archive)
//   - POST /admin/toggle-partner-permission     (Studio Admin grant/revoke partners.can_publish_private_escapes)
//   - POST /admin/verify-hospitality-profile    (Studio Admin verify/suspend hospitality passport & promote draft->published)
//   - POST /admin/toggle-country-activation     (SuperAdmin explicit per-country activation gate for countries.private_escapes_enabled)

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

const ALLOWED_STUDIO_ROLES = new Set([
  "superadmin",
  "partnermanager",
]);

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
  };
}

function jsonResponse(req: Request, data: unknown, status = 200, isAuthenticatedRoute = false) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...buildCorsHeaders(req, isAuthenticatedRoute), "Content-Type": "application/json" },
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

function normalizeRoleKey(role: unknown): string {
  return typeof role === "string" ? role.toLowerCase().replace(/[\s_-]+/g, "") : "";
}

async function verifyStudioAdmin(
  supabase: any,
  req: Request
): Promise<
  | { ok: true; userId: string; role: string; isSuperAdmin: boolean; countryScope: string | null }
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
  const { data: authData, error: authErr } = await supabase.auth.getUser(token);
  if (authErr || !authData?.user) {
    return {
      ok: false,
      status: 401,
      error: "UNAUTHORIZED",
      message: "Invalid or expired Studio Admin session.",
    };
  }

  const user = authData.user;
  const rawMetaRoles = user.app_metadata?.role || "";
  const metaRoles = (Array.isArray(rawMetaRoles) ? rawMetaRoles : [rawMetaRoles])
    .map(normalizeRoleKey)
    .filter(Boolean);

  let effectiveRole = metaRoles.find((r) => ALLOWED_STUDIO_ROLES.has(r)) || "";
  let countryScope: string | null =
    typeof user.app_metadata?.country_scope === "string" && user.app_metadata.country_scope.trim()
      ? user.app_metadata.country_scope.trim().toUpperCase()
      : null;

  const { data: studioUser } = await supabase
    .from("studio_users")
    .select("role, is_active, assigned_country_code")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (studioUser) {
    if (studioUser.is_active === false) {
      return {
        ok: false,
        status: 403,
        error: "FORBIDDEN",
        message: "Studio account is inactive.",
      };
    }
    const dbRole = normalizeRoleKey(studioUser.role);
    if (ALLOWED_STUDIO_ROLES.has(dbRole)) {
      effectiveRole = dbRole;
    }
    if (studioUser.assigned_country_code) {
      countryScope = String(studioUser.assigned_country_code).trim().toUpperCase();
    }
  }

  if (!effectiveRole || !ALLOWED_STUDIO_ROLES.has(effectiveRole)) {
    return {
      ok: false,
      status: 403,
      error: "FORBIDDEN",
      message: "Insufficient Studio permissions for Private Escapes governance.",
    };
  }

  const isSuperAdmin = effectiveRole === "superadmin" && (!countryScope || countryScope === "ALL");
  return {
    ok: true,
    userId: user.id,
    role: effectiveRole,
    isSuperAdmin,
    countryScope: countryScope === "ALL" ? null : countryScope,
  };
}

function isCountryWithinAdminScope(
  admin: { isSuperAdmin: boolean; countryScope: string | null },
  targetCountryCode: string | null | undefined
): boolean {
  if (admin.isSuperAdmin) return true;
  if (!admin.countryScope) return false;
  const target = String(targetCountryCode || "").trim().toUpperCase();
  if (!target) return false;
  return admin.countryScope === target;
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
        can_publish_private_escapes: boolean;
        country_code: string;
        must_change_pin: boolean;
        hospitality_verification_status: string;
        has_published_hospitality_profile: boolean;
        passport_approved: boolean;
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
  const { data: sessionData, error: sessionErr } = await supabase.rpc("validate_partner_session", {
    p_token_hash: tokenHash,
  });

  if (sessionErr || !sessionData || !sessionData.valid || !sessionData.partner_id) {
    return {
      ok: false,
      status: 401,
      error: sessionData?.error_code || "UNAUTHORIZED",
      message: sessionData?.message || "Invalid or expired partner session.",
    };
  }

  const [{ data: partnerRow, error: partnerErr }, { data: profileRow }] = await Promise.all([
    supabase
      .from("partners")
      .select("id, public_code, name, status, can_publish_private_escapes, country_code, must_change_pin")
      .eq("id", sessionData.partner_id)
      .maybeSingle(),
    supabase
      .from("partner_profile_content")
      .select("review_status, intro_published, hospitality_verification_status, hospitality_profile_published")
      .eq("partner_id", sessionData.partner_id)
      .maybeSingle(),
  ]);

  if (partnerErr || !partnerRow) {
    return {
      ok: false,
      status: 404,
      error: "PARTNER_NOT_FOUND",
      message: "Partner account record not found.",
    };
  }

  return {
    ok: true,
    partner: {
      id: partnerRow.id,
      public_code: partnerRow.public_code || null,
      name: partnerRow.name || "Verified Partner",
      status: String(partnerRow.status || "").toLowerCase(),
      can_publish_private_escapes: Boolean(partnerRow.can_publish_private_escapes),
      country_code: String(partnerRow.country_code || "RS").trim().toUpperCase(),
      must_change_pin: Boolean(partnerRow.must_change_pin),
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

serve(async (req: Request) => {
  const url = new URL(req.url);
  const pathname = url.pathname.replace(/\/+$/, "");
  const isPublicRoute = pathname.endsWith("/public");

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: buildCorsHeaders(req, !isPublicRoute) });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      req,
      { success: false, error: "SERVER_CONFIG_ERROR", message: "Missing server configuration." },
      500,
      !isPublicRoute
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    // ========================================================================
    // 1. PUBLIC VISITOR READ: GET /public?country_code=XX
    //    STRICT ANONYMITY CONTRACT:
    //    - Returns ONLY allow-listed Stage 1 fields (discount_percent + package attributes)
    //    - ZERO regular price, ZERO preferential price, ZERO hotel identity,
    //      ZERO exact location, ZERO hotel photos, ZERO contact, ZERO internal_hotel_ref.
    //    - Enforces country activation flag (default FALSE — Legal Hold).
    // ========================================================================
    if (pathname.endsWith("/public") && req.method === "GET") {
      const requestedCode = String(url.searchParams.get("country_code") || "").trim().toUpperCase();
      if (!requestedCode || !COUNTRY_CODE_RE.test(requestedCode)) {
        return jsonResponse(
          req,
          { success: false, error: "INVALID_COUNTRY_CODE", message: "Valid country_code query parameter is required." },
          400,
          false
        );
      }

      // Optional authenticated Creator SuperAdmin verification (never trusted from URL/body; fails closed to anonymous)
      let verifiedCreatorSuperAdminId: string | null = null;
      const authHeader = req.headers.get("Authorization");
      const anonKey = (Deno.env.get("SUPABASE_ANON_KEY") || "").trim();
      const rawBearer = authHeader && authHeader.startsWith("Bearer ") ? authHeader.substring(7).trim() : "";
      if (rawBearer && rawBearer !== anonKey) {
        try {
          const adminCheck = await verifyStudioAdmin(supabase, req);
          if (adminCheck.ok && adminCheck.isSuperAdmin && /^[0-9a-f-]{36}$/i.test(adminCheck.userId)) {
            verifiedCreatorSuperAdminId = adminCheck.userId;
          }
        } catch {
          verifiedCreatorSuperAdminId = null;
        }
      }

      const { data: countryRow } = await supabase
        .from("countries")
        .select("code, private_escapes_enabled")
        .eq("code", requestedCode)
        .maybeSingle();

      const countryEnabled = Boolean(countryRow && countryRow.private_escapes_enabled === true);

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
            can_publish_private_escapes,
            country_code,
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
          false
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
          const ppc = Array.isArray(r.partners?.partner_profile_content)
            ? r.partners.partner_profile_content[0]
            : r.partners?.partner_profile_content;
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
        false
      );
    }

    // ========================================================================
    // 2. PARTNER PORTAL: GET /partner/offers
    // ========================================================================
    if (pathname.endsWith("/partner/offers") && req.method === "GET") {
      const auth = await verifyPartnerSession(supabase, req);
      if (!auth.ok) {
        return jsonResponse(req, { success: false, error: auth.error, message: auth.message }, auth.status, true);
      }
      if (auth.partner.must_change_pin) {
        return jsonResponse(
          req,
          { success: false, code: "PIN_CHANGE_REQUIRED", message: "Replace temporary PIN before managing Private Escapes." },
          403,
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
          .select("private_escapes_enabled")
          .eq("code", auth.partner.country_code)
          .maybeSingle(),
      ]);

      if (offersErr) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: offersErr.message }, 500, true);
      }

      const nowMs = Date.now();
      const enriched = (offers || []).map((o: any) => ({
        ...o,
        derived_display_state: deriveOfferDisplayState(o.status, o.publication_start_at, o.publication_end_at, nowMs),
        public_card_preview: projectPublicPrivateEscapeCard(o),
      }));

      const partnerEligibleForAtelier =
        auth.partner.status === "active" && auth.partner.can_publish_private_escapes;
      const hospitalityComplete = isHospitalityProfileComplete(
        auth.partner.hospitality_verification_status,
        auth.partner.has_published_hospitality_profile
      );

      return jsonResponse(
        req,
        {
          success: true,
          can_publish_private_escapes: partnerEligibleForAtelier,
          country_private_escapes_enabled: Boolean(countryRow?.private_escapes_enabled),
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
    //    - Active partners with can_publish_private_escapes may prepare & save drafts
    //      before hospitality verification and before country activation.
    //    - Public publication (publish_immediately === true) strictly requires:
    //        (a) active partner + can_publish_private_escapes
    //        (b) verified Hospitality Passport + published hospitality profile + approved Passport
    //        (c) countries.private_escapes_enabled === true for partner's country
    //    - Rejects unrounded discounts < 20% or > 80% server-side.
    //    - Ignores any client-sent discount_percent / monetary_saving_minor.
    //    - Never fabricates Studio approval/review records.
    //    - Strictly blocks editing Studio-suspended or Studio-withdrawn offers.
    // ========================================================================
    if (pathname.endsWith("/partner/offers") && req.method === "POST") {
      const auth = await verifyPartnerSession(supabase, req);
      if (!auth.ok) {
        return jsonResponse(req, { success: false, error: auth.error, message: auth.message }, auth.status, true);
      }
      if (auth.partner.must_change_pin) {
        return jsonResponse(req, { success: false, code: "PIN_CHANGE_REQUIRED", message: "Replace temporary PIN first." }, 403, true);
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
          .select("private_escapes_enabled")
          .eq("code", auth.partner.country_code)
          .maybeSingle();

        if (countryErr || !countryRow?.private_escapes_enabled) {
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
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: updateErr.message }, 400, true);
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
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: insertErr.message }, 400, true);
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
    //    Actions: submit_for_review | pause | resume | archive | duplicate
    // ========================================================================
    if (pathname.endsWith("/partner/offers/action") && req.method === "POST") {
      const auth = await verifyPartnerSession(supabase, req);
      if (!auth.ok) {
        return jsonResponse(req, { success: false, error: auth.error, message: auth.message }, auth.status, true);
      }
      if (auth.partner.must_change_pin) {
        return jsonResponse(req, { success: false, code: "PIN_CHANGE_REQUIRED", message: "Replace temporary PIN first." }, 403, true);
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
        // Correction 2: Creates a new unpublished draft with new ID/public_code,
        // cleared approval state, zero inherited inquiries or publication authority.
        const newCode = generatePrivateEscapePublicCode(String(offer.country_code || auth.partner.country_code));
        const dupPayload = buildDuplicatedDraftPayload(offer, newCode);

        const { data: duplicated, error: dupErr } = await supabase
          .from("private_escape_offers")
          .insert(dupPayload)
          .select("*")
          .single();

        if (dupErr) {
          return jsonResponse(req, { success: false, error: "DUPLICATE_FAILED", message: dupErr.message }, 400, true);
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
          .select("private_escapes_enabled")
          .eq("code", auth.partner.country_code)
          .maybeSingle();
        if (pubCountryErr || !pubCountryRow?.private_escapes_enabled) {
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
        if (uErr) return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: uErr.message }, 400, true);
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
        if (uErr) return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: uErr.message }, 400, true);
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
          .select("private_escapes_enabled")
          .eq("code", auth.partner.country_code)
          .maybeSingle();
        if (resumeCountryErr || !resumeCountryRow?.private_escapes_enabled) {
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
        if (uErr) return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: uErr.message }, 400, true);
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
        if (uErr) return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: uErr.message }, 400, true);
        return jsonResponse(req, { success: true, offer: updated, derived_display_state: "archived" }, 200, true);
      }

      return jsonResponse(req, { success: false, error: "UNSUPPORTED_ACTION", message: "Unsupported offer action." }, 400, true);
    }

    // ========================================================================
    // 5. STUDIO ADMIN: GET /admin/offers?country_code=XX
    // ========================================================================
    if (pathname.endsWith("/admin/offers") && req.method === "GET") {
      const admin = await verifyStudioAdmin(supabase, req);
      if (!admin.ok) {
        return jsonResponse(req, { success: false, error: admin.error, message: admin.message }, admin.status, true);
      }

      if (!admin.isSuperAdmin && !admin.countryScope) {
        return jsonResponse(
          req,
          { success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "No active country scope assigned for Private Escapes governance." },
          403,
          true
        );
      }

      const requestedCode = String(url.searchParams.get("country_code") || "").trim().toUpperCase();
      if (requestedCode && !COUNTRY_CODE_RE.test(requestedCode)) {
        return jsonResponse(req, { success: false, error: "INVALID_COUNTRY_CODE", message: "Invalid country_code." }, 400, true);
      }
      if (requestedCode && !isCountryWithinAdminScope(admin, requestedCode)) {
        return jsonResponse(
          req,
          { success: false, error: "FORBIDDEN_COUNTRY_SCOPE", message: "Your Studio account is scoped to another country." },
          403,
          true
        );
      }
      const effectiveCountry = !admin.isSuperAdmin && admin.countryScope ? admin.countryScope : requestedCode || null;

      let query = supabase
        .from("private_escape_offers")
        .select("*, partners ( id, name, public_code, status, can_publish_private_escapes, country_code )")
        .order("updated_at", { ascending: false });

      let partnersQuery = supabase
        .from("partners")
        .select("id, public_code, name, status, can_publish_private_escapes, country_code")
        .order("name", { ascending: true });

      if (effectiveCountry) {
        if (!COUNTRY_CODE_RE.test(effectiveCountry)) {
          return jsonResponse(req, { success: false, error: "INVALID_COUNTRY_CODE", message: "Invalid country_code." }, 400, true);
        }
        query = query.eq("country_code", effectiveCountry);
        partnersQuery = partnersQuery.eq("country_code", effectiveCountry);
      }

      const [{ data: rows, error: listErr }, { data: partnerRows, error: partnerListErr }] = await Promise.all([
        query,
        partnersQuery,
      ]);
      if (listErr || partnerListErr) {
        return jsonResponse(
          req,
          { success: false, error: "DATABASE_ERROR", message: (listErr || partnerListErr)?.message },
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
          partners: partnerRows || [],
        },
        200,
        true
      );
    }

    // ========================================================================
    // 6. STUDIO ADMIN: POST /admin/offers/review
    // ========================================================================
    if (pathname.endsWith("/admin/offers/review") && req.method === "POST") {
      const admin = await verifyStudioAdmin(supabase, req);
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
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: uErr.message }, 400, true);
      }

      await supabase.from("audit_logs").insert({
        actor_auth_user_id: admin.userId,
        actor_role: "studio_admin",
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
      const admin = await verifyStudioAdmin(supabase, req);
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
      const lookup = UUID_RE.test(partnerId)
        ? supabase
            .from("partners")
            .select("id, public_code, name, status, country_code, can_publish_private_escapes")
            .eq("id", partnerId)
            .maybeSingle()
        : supabase
            .from("partners")
            .select("id, public_code, name, status, country_code, can_publish_private_escapes")
            .ilike("public_code", lookupKey)
            .maybeSingle();

      const { data: partner, error: lookupErr } = await lookup;
      if (lookupErr) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: lookupErr.message }, 500, true);
      }
      if (!partner) {
        return jsonResponse(req, { success: false, error: "PARTNER_NOT_FOUND", message: "Partner not found." }, 404, true);
      }

      const targetCountry = String(partner.country_code || "").trim().toUpperCase();
      if (!targetCountry || !isCountryWithinAdminScope(admin, targetCountry)) {
        return jsonResponse(
          req,
          { success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "Partner is outside your assigned country scope." },
          403,
          true
        );
      }

      if (allowed && String(partner.status || "").toLowerCase() !== "active") {
        return jsonResponse(
          req,
          {
            success: false,
            error: "PARTNER_NOT_ACTIVE",
            message: "Only Active, verified partners may be granted Private Escapes eligibility.",
          },
          400,
          true
        );
      }

      const { data: updated, error: updateErr } = await supabase
        .from("partners")
        .update({ can_publish_private_escapes: allowed })
        .eq("id", partner.id)
        .select("id, public_code, name, status, country_code, can_publish_private_escapes")
        .single();

      if (updateErr) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: updateErr.message }, 500, true);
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
      const admin = await verifyStudioAdmin(supabase, req);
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

      const { data: partner } = await supabase
        .from("partners")
        .select("id, country_code")
        .eq("id", partnerId)
        .maybeSingle();

      if (!partner) {
        return jsonResponse(req, { success: false, error: "PARTNER_NOT_FOUND", message: "Partner not found." }, 404, true);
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
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: rpcErr.message }, 500, true);
      }

      return jsonResponse(req, rpcRes, rpcRes?.success ? 200 : 400, true);
    }

    // ========================================================================
    // 9. STUDIO SUPERADMIN: POST /admin/toggle-country-activation
    //    Explicitly enables or disables countries.private_escapes_enabled per country.
    // ========================================================================
    if (pathname.endsWith("/admin/toggle-country-activation") && req.method === "POST") {
      const admin = await verifyStudioAdmin(supabase, req);
      if (!admin.ok) {
        return jsonResponse(req, { success: false, error: admin.error, message: admin.message }, admin.status, true);
      }
      if (!admin.isSuperAdmin) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "SUPERADMIN_REQUIRED",
            message: "Only SuperAdmin may change country-level Private Escapes activation.",
          },
          403,
          true
        );
      }

      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      const targetCode = String(body.country_code || "").trim().toUpperCase();
      const enabled = Boolean(body.enabled);

      if (!targetCode || !COUNTRY_CODE_RE.test(targetCode)) {
        return jsonResponse(req, { success: false, error: "INVALID_COUNTRY_CODE", message: "Valid country_code is required." }, 400, true);
      }

      const { data: updatedCountry, error: updErr } = await supabase
        .from("countries")
        .update({ private_escapes_enabled: enabled })
        .eq("code", targetCode)
        .select("code, private_escapes_enabled")
        .maybeSingle();

      if (updErr) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: updErr.message }, 500, true);
      }
      if (!updatedCountry) {
        return jsonResponse(req, { success: false, error: "COUNTRY_NOT_FOUND", message: `Country '${targetCode}' not found.` }, 404, true);
      }

      await supabase.from("audit_logs").insert({
        actor_auth_user_id: admin.userId,
        actor_role: "studio_superadmin",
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
  } catch (err: any) {
    return jsonResponse(
      req,
      { success: false, error: "INTERNAL_ERROR", message: err?.message || "Unexpected server error." },
      500,
      !isPublicRoute
    );
  }
});
