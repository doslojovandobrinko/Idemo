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

const ALLOWED_STUDIO_ROLES = new Set([
  "superadmin",
  "partnermanager",
]);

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

  // Also check authoritative public.studio_users record when present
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
      message: "Insufficient Studio permissions for Private Openings governance.",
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

function isCountryWithinAdminScope(admin: { isSuperAdmin: boolean; countryScope: string | null }, targetCountryCode: string | null | undefined): boolean {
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

  const { data: partnerRow, error: partnerErr } = await supabase
    .from("partners")
    .select("id, public_code, name, status, can_publish_privileges, country_code, must_change_pin")
    .eq("id", sessionData.partner_id)
    .maybeSingle();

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
      can_publish_privileges: Boolean(partnerRow.can_publish_privileges),
      country_code: String(partnerRow.country_code || "RS").trim().toUpperCase(),
      must_change_pin: Boolean(partnerRow.must_change_pin),
    },
  };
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
    return jsonResponse(req, { success: false, error: "SERVER_CONFIG_ERROR", message: "Missing server configuration." }, 500, !isPublicRoute);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    // ========================================================================
    // 1. PUBLIC VISITOR READ: GET /public?country_code=XX
    //    Applies dynamically to every country registered in public.countries.
    // ========================================================================
    if (pathname.endsWith("/public") && req.method === "GET") {
      const requestedCode = String(url.searchParams.get("country_code") || "").trim().toUpperCase();
      if (!requestedCode || !COUNTRY_CODE_RE.test(requestedCode)) {
        return jsonResponse(req, { success: false, error: "INVALID_COUNTRY_CODE", message: "Valid country_code query parameter is required." }, 400, false);
      }

      const { data: countryRow } = await supabase
        .from("countries")
        .select("code")
        .eq("code", requestedCode)
        .maybeSingle();

      if (!countryRow) {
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
           partners!inner(id, name, status, can_publish_privileges),
           recommendations(id, source_id, title_en, image_url, metadata)`
        )
        .eq("country_code", requestedCode)
        .eq("status", "active")
        .gt("expires_at", nowIso)
        .gt("spots_remaining", 0)
        .eq("partners.status", "active")
        .eq("partners.can_publish_privileges", true)
        .order("expires_at", { ascending: true })
        .limit(30);

      if (error) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: error.message }, 500, false);
      }

      const sanitized = (rows || []).map((r: any) => ({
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
    if (pathname.includes("/partner/")) {
      const auth = await verifyPartnerSession(supabase, req);
      if (!auth.ok) {
        return jsonResponse(req, { success: false, error: auth.error, message: auth.message }, auth.status, true);
      }

      const partner = auth.partner;

      // GET /partner/list
      if (pathname.endsWith("/partner/list") && req.method === "GET") {
        const { data: rows, error } = await supabase
          .from("partner_privileges")
          .select(
            "id, country_code, partner_id, recommendation_id, headline, venue_name, locality, summary, indicative_rate, spots_total, spots_remaining, expires_at, status, admin_pause_reason, created_at, updated_at, recommendations(id, source_id, title_en)"
          )
          .eq("partner_id", partner.id)
          .order("created_at", { ascending: false })
          .limit(30);

        if (error) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: error.message }, 500, true);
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
          can_publish_privileges: partner.status === "active" && partner.can_publish_privileges,
          partner_status: partner.status,
          partner_country_code: partner.country_code,
          partner_name: partner.name,
          active_count: activeCount,
          max_active: MAX_ACTIVE_PRIVILEGES_PER_PARTNER,
          privileges: normalized,
        }, 200, true);
      }

      if (partner.must_change_pin) {
        return jsonResponse(req, {
          success: false,
          error: "PIN_CHANGE_REQUIRED",
          message: "You must replace your temporary PIN before managing Private Openings.",
        }, 403, true);
      }

      // POST /partner/create
      if (pathname.endsWith("/partner/create") && req.method === "POST") {
        if (partner.status !== "active" || !partner.can_publish_privileges) {
          return jsonResponse(req, {
            success: false,
            error: "PRIVILEGES_NOT_ENABLED",
            message: "Your partner account is not yet authorized by Studio Admin to publish Private Openings.",
          }, 403, true);
        }

        const body = await req.json().catch(() => ({}));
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
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: countErr.message }, 500, true);
        }
        if ((liveCount || 0) >= MAX_ACTIVE_PRIVILEGES_PER_PARTNER) {
          return jsonResponse(req, {
            success: false,
            error: "ACTIVE_LIMIT_REACHED",
            message: `You can have at most ${MAX_ACTIVE_PRIVILEGES_PER_PARTNER} live Private Openings at a time. Withdraw or mark one filled first.`,
          }, 409, true);
        }

        // Optional canonical recommendation link (must belong to same country_code)
        let resolvedRecId: string | null = null;
        if (rawRecId) {
          const recQuery = UUID_RE.test(rawRecId)
            ? supabase.from("recommendations").select("id, country_code").eq("id", rawRecId).maybeSingle()
            : supabase.from("recommendations").select("id, country_code").eq("source_id", rawRecId).maybeSingle();
          const { data: recRow } = await recQuery;
          if (!recRow) {
            return jsonResponse(req, { success: false, error: "RECOMMENDATION_NOT_FOUND", message: "Linked recommendation was not found." }, 400, true);
          }
          if (String(recRow.country_code || "RS").toUpperCase() !== partner.country_code) {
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
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: insertErr.message }, 400, true);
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
      if (pathname.endsWith("/partner/update-spots") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const privilegeId = String(body.privilege_id || "").trim();
        const spotsRemaining = Number(body.spots_remaining);

        if (!UUID_RE.test(privilegeId)) {
          return jsonResponse(req, { success: false, error: "INVALID_ID", message: "Valid privilege_id is required." }, 400, true);
        }
        if (!Number.isInteger(spotsRemaining) || spotsRemaining < 0 || spotsRemaining > 50) {
          return jsonResponse(req, { success: false, error: "INVALID_SPOTS", message: "spots_remaining must be a whole number between 0 and 50." }, 400, true);
        }

        const { data: existing } = await supabase
          .from("partner_privileges")
          .select("id, spots_total, status, expires_at")
          .eq("id", privilegeId)
          .eq("partner_id", partner.id)
          .maybeSingle();

        if (!existing) {
          return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Private Opening not found for your account." }, 404, true);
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
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: updateErr.message }, 500, true);
        }

        return jsonResponse(req, { success: true, privilege: updated }, 200, true);
      }

      // POST /partner/withdraw
      if (pathname.endsWith("/partner/withdraw") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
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
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: updateErr.message }, 500, true);
        }
        if (!updated) {
          return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Private Opening not found for your account." }, 404, true);
        }

        return jsonResponse(req, { success: true, privilege: updated }, 200, true);
      }

      return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Unknown partner privilege route." }, 404, true);
    }

    // ========================================================================
    // 3. STUDIO ADMIN ENDPOINTS (REQUIRE Studio Admin Bearer JWT)
    // ========================================================================
    if (pathname.includes("/admin/")) {
      const admin = await verifyStudioAdmin(supabase, req);
      if (!admin.ok) {
        return jsonResponse(req, { success: false, error: admin.error, message: admin.message }, admin.status, true);
      }

      // GET /admin/list?country_code=XX
      if (pathname.endsWith("/admin/list") && req.method === "GET") {
        if (!admin.isSuperAdmin && !admin.countryScope) {
          return jsonResponse(req, { success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "No active country scope assigned for Private Openings governance." }, 403, true);
        }
        const requestedCode = String(url.searchParams.get("country_code") || admin.countryScope || "RS").trim().toUpperCase();
        if (!COUNTRY_CODE_RE.test(requestedCode)) {
          return jsonResponse(req, { success: false, error: "INVALID_COUNTRY_CODE", message: "Invalid country_code." }, 400, true);
        }
        if (!isCountryWithinAdminScope(admin, requestedCode)) {
          return jsonResponse(req, { success: false, error: "FORBIDDEN_COUNTRY_SCOPE", message: "Your Studio account is scoped to another country." }, 403, true);
        }

        const [{ data: privRows, error: privErr }, { data: partnerRows, error: partErr }] = await Promise.all([
          supabase
            .from("partner_privileges")
            .select(
              `id, country_code, partner_id, recommendation_id, headline, venue_name, locality, summary,
               indicative_rate, spots_total, spots_remaining, expires_at, status, admin_pause_reason, created_at, updated_at,
               partners(id, public_code, name, status, can_publish_privileges),
               recommendations(id, source_id, title_en)`
            )
            .eq("country_code", requestedCode)
            .order("created_at", { ascending: false })
            .limit(100),
          supabase
            .from("partners")
            .select("id, public_code, name, status, can_publish_privileges, country_code")
            .eq("country_code", requestedCode)
            .order("name", { ascending: true }),
        ]);

        if (privErr || partErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: (privErr || partErr)?.message }, 500, true);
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

        return jsonResponse(req, {
          success: true,
          country_code: requestedCode,
          privileges,
          partners: partnerRows || [],
        }, 200, true);
      }

      // POST /admin/toggle-partner-permission
      if (pathname.endsWith("/admin/toggle-partner-permission") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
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
              .select("id, public_code, name, status, country_code, can_publish_privileges")
              .eq("id", partnerId)
              .maybeSingle()
          : supabase
              .from("partners")
              .select("id, public_code, name, status, country_code, can_publish_privileges")
              .ilike("public_code", lookupKey)
              .maybeSingle();

        const { data: targetPartner, error: lookupErr } = await lookup;
        if (lookupErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: lookupErr.message }, 500, true);
        }
        if (!targetPartner) {
          return jsonResponse(req, { success: false, error: "PARTNER_NOT_FOUND", message: "Partner record not found in Supabase." }, 404, true);
        }

        const targetCountry = String(targetPartner.country_code || "").trim().toUpperCase();
        if (!targetCountry || !isCountryWithinAdminScope(admin, targetCountry)) {
          return jsonResponse(req, { success: false, error: "FORBIDDEN_COUNTRY_SCOPE", message: "Cannot modify partners outside your country scope." }, 403, true);
        }

        if (allow && String(targetPartner.status || "").toLowerCase() !== "active") {
          return jsonResponse(req, {
            success: false,
            error: "PARTNER_NOT_ACTIVE",
            message: "Only Active, verified partners may be granted Trusted Private Openings permission.",
          }, 400, true);
        }

        const { data: updated, error: updateErr } = await supabase
          .from("partners")
          .update({ can_publish_privileges: allow })
          .eq("id", targetPartner.id)
          .select("id, public_code, name, status, country_code, can_publish_privileges")
          .single();

        if (updateErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: updateErr.message }, 500, true);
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
          actor_role: admin.role,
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
      if (pathname.endsWith("/admin/pause") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const privilegeId = String(body.privilege_id || "").trim();
        const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 200) : "Paused by Studio Admin";

        if (!UUID_RE.test(privilegeId)) {
          return jsonResponse(req, { success: false, error: "INVALID_ID", message: "Valid privilege_id is required." }, 400, true);
        }

        const { data: existing } = await supabase
          .from("partner_privileges")
          .select("id, country_code, partner_id, status")
          .eq("id", privilegeId)
          .maybeSingle();

        if (!existing) {
          return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Private Opening not found." }, 404, true);
        }

        if (!isCountryWithinAdminScope(admin, String(existing.country_code || "RS"))) {
          return jsonResponse(req, { success: false, error: "FORBIDDEN_COUNTRY_SCOPE", message: "Cannot pause openings outside your country scope." }, 403, true);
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
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: updateErr.message }, 500, true);
        }

        await supabase.from("audit_logs").insert({
          actor_auth_user_id: admin.userId,
          actor_role: admin.role,
          action: "partner_privilege_admin_paused",
          resource_type: "partner_privileges",
          resource_id: privilegeId,
          result: "success",
          safe_metadata: { country_code: existing.country_code, partner_id: existing.partner_id, reason },
        });

        return jsonResponse(req, { success: true, privilege: updated }, 200, true);
      }

      // POST /admin/resume
      if (pathname.endsWith("/admin/resume") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const privilegeId = String(body.privilege_id || "").trim();

        if (!UUID_RE.test(privilegeId)) {
          return jsonResponse(req, { success: false, error: "INVALID_ID", message: "Valid privilege_id is required." }, 400, true);
        }

        const { data: existing } = await supabase
          .from("partner_privileges")
          .select("id, country_code, partner_id, status, spots_remaining, expires_at")
          .eq("id", privilegeId)
          .maybeSingle();

        if (!existing) {
          return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Private Opening not found." }, 404, true);
        }
        if (!isCountryWithinAdminScope(admin, String(existing.country_code || "RS"))) {
          return jsonResponse(req, { success: false, error: "FORBIDDEN_COUNTRY_SCOPE", message: "Cannot resume openings outside your country scope." }, 403, true);
        }
        if (new Date(existing.expires_at).getTime() <= Date.now()) {
          return jsonResponse(req, { success: false, error: "EXPIRED", message: "Cannot resume an expired opening." }, 400, true);
        }
        if (existing.spots_remaining <= 0) {
          return jsonResponse(req, { success: false, error: "FILLED", message: "Cannot resume an opening with 0 spots remaining." }, 400, true);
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
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: updateErr.message }, 500, true);
        }

        return jsonResponse(req, { success: true, privilege: updated }, 200, true);
      }

      return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Unknown Studio Admin privilege route." }, 404, true);
    }

    return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Route not found." }, 404, !isPublicRoute);
  } catch (err: any) {
    console.error("[partner_privileges] Error:", err);
    return jsonResponse(req, { success: false, error: "INTERNAL_ERROR", message: err?.message || "Unexpected error." }, 500, !isPublicRoute);
  }
});
