// IDEMO PARTNER AUTHENTICATION & OPPORTUNITY RESOLUTION EDGE FUNCTION
// Target Platform: Supabase Edge Functions (Deno Runtime)
// Version: v1.0.0 (Slice 6 Implementation)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

// Shared by both Studio routes; inspect every trusted app-metadata role.
const allowedStudioRoles = new Set(["editoriallead", "superadmin", "curator", "partnermanager"]);

function hasAllowedStudioRole(user: any): boolean {
  const rawRoles = user.app_metadata?.role || "";
  const roles = Array.isArray(rawRoles) ? rawRoles : [rawRoles];
  return roles.some((role: unknown) =>
    typeof role === "string" &&
    allowedStudioRoles.has(role.toLowerCase().replace(/[\s_-]+/g, ""))
  );
}

interface AdminCountryScope {
  isSuperAdmin: boolean;
  countryScope: string | null;
}

async function resolveAdminCountryScope(supabase: any, user: any): Promise<AdminCountryScope> {
  const rawRoles = user.app_metadata?.role || "";
  const roleList = (Array.isArray(rawRoles) ? rawRoles : [rawRoles])
    .filter((r): r is string => typeof r === "string")
    .map((r) => r.toLowerCase().replace(/[\s_-]+/g, ""));
  let effectiveRole = roleList.find((r) => allowedStudioRoles.has(r)) || "";
  let countryScope: string | null =
    typeof user.app_metadata?.country_scope === "string" && user.app_metadata.country_scope.trim()
      ? user.app_metadata.country_scope.trim().toUpperCase()
      : null;

  const { data: studioUser } = await supabase
    .from("studio_users")
    .select("role, is_active, assigned_country_code")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (studioUser && studioUser.is_active !== false) {
    if (typeof studioUser.role === "string" && studioUser.role.trim()) {
      const dbRole = studioUser.role.toLowerCase().replace(/[\s_-]+/g, "");
      if (allowedStudioRoles.has(dbRole)) {
        effectiveRole = dbRole;
      }
    }
    if (studioUser.assigned_country_code) {
      countryScope = String(studioUser.assigned_country_code).trim().toUpperCase();
    }
  }

  const isSuperAdmin = effectiveRole === "superadmin" && (!countryScope || countryScope === "ALL");
  return {
    isSuperAdmin,
    countryScope: isSuperAdmin ? null : countryScope,
  };
}

function isCountryWithinAdminScope(admin: AdminCountryScope, targetCountryCode: string | null | undefined): boolean {
  if (admin.isSuperAdmin) return true;
  if (!admin.countryScope) return false;
  const target = String(targetCountryCode || "").trim().toUpperCase();
  if (!target) return false;
  return admin.countryScope === target;
}

async function assertPartnerWithinAdminScope(
  supabase: any,
  admin: AdminCountryScope,
  partnerId: string
): Promise<{ allowed: boolean; partnerCountry: string | null }> {
  if (admin.isSuperAdmin) {
    return { allowed: true, partnerCountry: null };
  }
  if (!admin.countryScope) {
    return { allowed: false, partnerCountry: null };
  }
  const { data: pRow } = await supabase
    .from("partners")
    .select("country_code")
    .eq("id", partnerId)
    .maybeSingle();
  const partnerCountry = pRow?.country_code ? String(pRow.country_code).trim().toUpperCase() : null;
  return {
    allowed: isCountryWithinAdminScope(admin, partnerCountry),
    partnerCountry,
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

async function invokeRpc(supabase: any, rpcName: string, params: Record<string, any>) {
  const { data, error } = await supabase.rpc(rpcName, params);
  if (error) {
    return jsonResponse({ success: false, error: "DATABASE_ERROR", message: error.message }, 500);
  }
  return jsonResponse(data, data?.success ? 200 : 400);
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders, status: 204 });
  }

  const url = new URL(req.url);
  const pathname = url.pathname.replace(/\/+$/, "");

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ success: false, error: "SERVER_CONFIG_ERROR", message: "Server database configuration missing." }, 500);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  try {
    // 1. PUBLIC ENDPOINT: /login
    if (pathname.endsWith("/login") && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { public_code, pin } = body;

      if (!public_code || !pin) {
        return jsonResponse({ success: false, error: "MISSING_FIELDS", message: "Partner code and PIN are required." }, 400);
      }

      const rawSessionToken = `idm_pts_${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().replace(/-/g, "")}`;
      const tokenHash = await sha256Hex(rawSessionToken);

      const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
      const userAgent = req.headers.get("user-agent") || "unknown";
      const sourceHash = await sha256Hex(`${clientIp}:${userAgent}`);
      const partnerCodeHash = await sha256Hex(public_code.trim().toLowerCase());

      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

      const { data, error } = await supabase.rpc("authenticate_partner_login", {
        p_public_code: public_code.trim(),
        p_pin: pin.trim(),
        p_token_hash: tokenHash,
        p_expires_at: expiresAt,
        p_source_hash: sourceHash,
        p_partner_code_hash: partnerCodeHash,
      });

      if (error) {
        return jsonResponse({ success: false, error: "AUTH_ERROR", message: error.message }, 500);
      }

      if (!data.success) {
        return jsonResponse({ success: false, error: data.error_code || "INVALID_CREDENTIALS", message: data.message }, 401);
      }

      const { data: partnerMeta } = await supabase
        .from("partners")
        .select("country_code")
        .eq("id", data.partner_id)
        .maybeSingle();

      return jsonResponse({
        success: true,
        session_token: rawSessionToken,
        partner: {
          id: data.partner_id,
          public_code: data.public_code,
          name: data.name,
          must_change_pin: data.must_change_pin,
          country_code: partnerMeta?.country_code ? String(partnerMeta.country_code).trim().toUpperCase() : null,
        },
        expires_at: data.expires_at,
      });
    }

    // 2. STUDIO / ADMIN ENDPOINT: /admin/profile-review (POST)
    if (pathname.endsWith("/admin/profile-review") && req.method === "POST") {
      if (req.headers.has("x-partner-session") && !req.headers.has("authorization")) {
        return jsonResponse({
          success: false,
          error: "UNAUTHORIZED",
          message: "Partner sessions are not authorized to perform administrative or editorial profile reviews.",
        }, 403);
      }

      const authHeader = req.headers.get("Authorization");
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return jsonResponse({
          success: false,
          error: "UNAUTHORIZED",
          message: "Studio/admin authentication token is required in Authorization header.",
        }, 401);
      }

      const token = authHeader.substring(7).trim();
      const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
      if (authErr || !user) {
        return jsonResponse({
          success: false,
          error: "UNAUTHORIZED",
          message: "Invalid or expired Studio/admin authentication session.",
        }, 401);
      }

      const reviewerId = user.id;
      const isAllowedRole1 = hasAllowedStudioRole(user);

      if (!isAllowedRole1) {
        return jsonResponse({
          success: false,
          error: "FORBIDDEN",
          message: "Insufficient permissions. Only authorized Studio roles can review partner profiles.",
        }, 403);
      }

      const body = await req.json().catch(() => ({}));
      const { partner_id, action, review_note } = body;

      if (!partner_id || !action) {
        return jsonResponse({ success: false, error: "MISSING_FIELDS", message: "partner_id and action are required." }, 400);
      }

      const adminScope1 = await resolveAdminCountryScope(supabase, user);
      if (!adminScope1.isSuperAdmin) {
        return jsonResponse({
          success: false,
          error: "FORBIDDEN",
          message: "Insufficient permissions. Verified Super Admin authority is required for partner profile moderation.",
        }, 403);
      }

      return invokeRpc(supabase, "review_partner_profile_secure", {
        p_partner_id: partner_id,
        p_reviewer_id: reviewerId,
        p_action: action,
        p_review_note: review_note || null,
      });
    }

    // 2a-slot. STUDIO / ADMIN ENDPOINT: /admin/slot-reservations/approve (POST)
    if (pathname.endsWith("/admin/slot-reservations/approve") && req.method === "POST") {
      if (req.headers.has("x-partner-session") && !req.headers.has("authorization")) {
        return jsonResponse({
          success: false,
          error: "UNAUTHORIZED",
          message: "Partner sessions are not authorized to approve slot reservations.",
        }, 403);
      }

      const authHeader = req.headers.get("Authorization");
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: "Studio authentication required." }, 401);
      }

      const token = authHeader.substring(7).trim();
      const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
      if (authErr || !user) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: "Invalid or expired Studio session." }, 401);
      }
      if (!hasAllowedStudioRole(user)) {
        return jsonResponse({ success: false, error: "FORBIDDEN", message: "Studio editorial authorization required." }, 403);
      }

      const body = await req.json().catch(() => ({}));
      const { partner_id, approved_items } = body;
      if (!partner_id || !Array.isArray(approved_items)) {
        return jsonResponse({ success: false, error: "MISSING_FIELDS", message: "partner_id and approved_items array are required." }, 400);
      }

      const adminScopeSlot1 = await resolveAdminCountryScope(supabase, user);
      const slotScopeCheck1 = await assertPartnerWithinAdminScope(supabase, adminScopeSlot1, String(partner_id));
      if (!slotScopeCheck1.allowed) {
        return jsonResponse({ success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "Partner belongs to a country outside your assigned Studio scope." }, 403);
      }

      const sanitizedItems = approved_items
        .map((item: any) => ({
          recommendation_id: String(item?.recommendation_id || "").trim(),
          priority_rank: Number(item?.priority_rank),
        }))
        .filter((item: any) => item.recommendation_id && [1, 2, 3].includes(item.priority_rank));

      return invokeRpc(supabase, "approve_partner_slot_reservations_secure", {
        p_partner_id: partner_id,
        p_approved_items: sanitizedItems,
      });
    }

    // 2a-slot2. STUDIO / ADMIN ENDPOINT: /admin/slot-reservations/release (POST)
    if (pathname.endsWith("/admin/slot-reservations/release") && req.method === "POST") {
      if (req.headers.has("x-partner-session") && !req.headers.has("authorization")) {
        return jsonResponse({
          success: false,
          error: "UNAUTHORIZED",
          message: "Partner sessions are not authorized to release another partner's slot reservations.",
        }, 403);
      }

      const authHeader = req.headers.get("Authorization");
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: "Studio authentication required." }, 401);
      }

      const token = authHeader.substring(7).trim();
      const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
      if (authErr || !user) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: "Invalid or expired Studio session." }, 401);
      }
      if (!hasAllowedStudioRole(user)) {
        return jsonResponse({ success: false, error: "FORBIDDEN", message: "Studio editorial authorization required." }, 403);
      }

      const body = await req.json().catch(() => ({}));
      const { partner_id, recommendation_id, reason, allow_approved } = body;
      if (!partner_id) {
        return jsonResponse({ success: false, error: "MISSING_FIELDS", message: "partner_id is required." }, 400);
      }

      const adminScopeSlot2 = await resolveAdminCountryScope(supabase, user);
      const slotScopeCheck2 = await assertPartnerWithinAdminScope(supabase, adminScopeSlot2, String(partner_id));
      if (!slotScopeCheck2.allowed) {
        return jsonResponse({ success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "Partner belongs to a country outside your assigned Studio scope." }, 403);
      }

      return invokeRpc(supabase, "release_recommendation_slot_secure", {
        p_partner_id: partner_id,
        p_recommendation_id: recommendation_id ? String(recommendation_id).trim() : null,
        p_reason: reason ? String(reason).trim() : "curator_rejected",
        p_allow_approved: Boolean(allow_approved),
      });
    }

    // 2a. STUDIO / ADMIN ENDPOINT: /admin/partner-lifecycle (POST)
    if (pathname.endsWith("/admin/partner-lifecycle") && req.method === "POST") {
      if (req.headers.has("x-partner-session") && !req.headers.has("authorization")) {
        return jsonResponse({
          success: false,
          error: "UNAUTHORIZED",
          message: "Partner sessions are not authorized to perform administrative partner lifecycle updates.",
        }, 403);
      }

      const authHeader = req.headers.get("Authorization");
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return jsonResponse({
          success: false,
          error: "UNAUTHORIZED",
          message: "Studio/admin authentication token is required in Authorization header.",
        }, 401);
      }

      const token = authHeader.substring(7).trim();
      const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
      if (authErr || !user) {
        return jsonResponse({
          success: false,
          error: "UNAUTHORIZED",
          message: "Invalid or expired Studio/admin authentication session.",
        }, 401);
      }

      if (!hasAllowedStudioRole(user)) {
        return jsonResponse({
          success: false,
          error: "FORBIDDEN",
          message: "Insufficient permissions. Only authorized Studio roles can update partner lifecycle state.",
        }, 403);
      }

      const body = await req.json().catch(() => ({}));
      const { partner_id, action, note, profile_overrides } = body;

      if (!partner_id || !action) {
        return jsonResponse({
          success: false,
          error: "MISSING_FIELDS",
          message: "partner_id and action are required.",
        }, 400);
      }

      const adminScopeLifecycle = await resolveAdminCountryScope(supabase, user);
      const lifecycleScopeCheck = await assertPartnerWithinAdminScope(supabase, adminScopeLifecycle, String(partner_id));
      if (!lifecycleScopeCheck.allowed) {
        return jsonResponse({
          success: false,
          error: "COUNTRY_SCOPE_FORBIDDEN",
          message: "Partner belongs to a country outside your assigned Studio scope.",
        }, 403);
      }

      return invokeRpc(supabase, "admin_update_partner_lifecycle_secure", {
        p_partner_id: partner_id,
        p_action: action,
        p_note: note || null,
        p_profile_overrides: profile_overrides || null,
      });
    }

    // 2a-bis. STUDIO / ADMIN ENDPOINT: /admin/inquiry-monitor (GET)
    if (pathname.endsWith("/admin/inquiry-monitor") && req.method === "GET") {
      if (req.headers.has("x-partner-session") && !req.headers.has("authorization")) {
        return jsonResponse({
          success: false,
          error: "UNAUTHORIZED",
          message: "Partner sessions are not authorized to access the Studio inquiry dispatch monitor.",
        }, 403);
      }

      const authHeader = req.headers.get("Authorization");
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return jsonResponse({
          success: false,
          error: "UNAUTHORIZED",
          message: "Valid Studio authentication is required.",
        }, 401);
      }

      const token = authHeader.substring(7).trim();
      const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
      if (authErr || !user) {
        return jsonResponse({
          success: false,
          error: "UNAUTHORIZED",
          message: "Valid Studio authentication is required.",
        }, 401);
      }

      if (!hasAllowedStudioRole(user)) {
        return jsonResponse({
          success: false,
          error: "FORBIDDEN",
          message: "Inquiry dispatch monitor access is restricted to Studio admins.",
        }, 403);
      }

      const rawPartnerId = (url.searchParams.get("partner_id") || "").trim();
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (rawPartnerId && !uuidPattern.test(rawPartnerId)) {
        return jsonResponse({
          success: false,
          error: "INVALID_PARTNER_ID",
          message: "partner_id must be a valid UUID.",
        }, 400);
      }

      const statusParam = (url.searchParams.get("status") || "all").toLowerCase().trim();
      const allowedMonitorStatuses = ["all", "active", "offered", "confirmed", "needs_assistance", "closed"];
      if (!allowedMonitorStatuses.includes(statusParam)) {
        return jsonResponse({
          success: false,
          error: "INVALID_STATUS_FILTER",
          message: "Unsupported dispatch status filter.",
        }, 400);
      }

      const rawLimit = Number.parseInt(url.searchParams.get("limit") || "100", 10);
      const boundedLimit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 200) : 100;

      const adminScopeMonitor = await resolveAdminCountryScope(supabase, user);
      if (!adminScopeMonitor.isSuperAdmin && !adminScopeMonitor.countryScope) {
        return jsonResponse({
          success: false,
          error: "COUNTRY_SCOPE_FORBIDDEN",
          message: "No active country scope assigned for inquiry monitor access.",
        }, 403);
      }
      if (rawPartnerId) {
        const monitorPartnerScope = await assertPartnerWithinAdminScope(supabase, adminScopeMonitor, rawPartnerId);
        if (!monitorPartnerScope.allowed) {
          return jsonResponse({
            success: false,
            error: "COUNTRY_SCOPE_FORBIDDEN",
            message: "Requested partner belongs to a country outside your assigned Studio scope.",
          }, 403);
        }
      }

      const { data: monitorData, error: monitorErr } = await supabase.rpc("fetch_admin_inquiry_dispatch_log_secure", {
        p_partner_id: rawPartnerId || null,
        p_status: statusParam,
        p_limit: boundedLimit,
      });
      if (monitorErr) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: monitorErr.message }, 500);
      }
      if (!adminScopeMonitor.isSuperAdmin && adminScopeMonitor.countryScope && monitorData && Array.isArray(monitorData.inquiries)) {
        const scopedPartnerIds = new Set<string>();
        const { data: countryPartners } = await supabase
          .from("partners")
          .select("id")
          .eq("country_code", adminScopeMonitor.countryScope);
        for (const row of countryPartners || []) {
          if (row?.id) scopedPartnerIds.add(String(row.id));
        }
        monitorData.inquiries = monitorData.inquiries.filter((inq: any) => {
          const inqCountry = String(inq?.country_code || "").trim().toUpperCase();
          if (inqCountry) return inqCountry === adminScopeMonitor.countryScope;
          const pid = String(inq?.partner_id || inq?.assigned_partner_id || "");
          return pid ? scopedPartnerIds.has(pid) : false;
        });
      }
      return jsonResponse(monitorData, monitorData?.success ? 200 : 400);
    }

    // 2b. STUDIO / ADMIN ENDPOINT: /admin/profile-queue (GET)
    if (pathname.endsWith("/admin/profile-queue") && req.method === "GET") {
      if (req.headers.has("x-partner-session") && !req.headers.has("authorization")) {
        return jsonResponse({
          success: false,
          error: "UNAUTHORIZED",
          message: "Partner sessions are not authorized to perform administrative or editorial profile reviews.",
        }, 403);
      }

      const authHeader = req.headers.get("Authorization");
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: "Valid Studio authentication is required." }, 401);
      }

      const token = authHeader.substring(7).trim();
      const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
      if (authErr || !user) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: "Valid Studio authentication is required." }, 401);
      }

      const isAllowedRole2 = hasAllowedStudioRole(user);

      if (!isAllowedRole2) {
        return jsonResponse({ success: false, error: "FORBIDDEN", message: "Editorial review access is restricted." }, 403);
      }

      const statusParam = (url.searchParams.get("status") || "pending_review").toLowerCase().trim();
      const allowedStatuses = ["pending_review", "changes_requested", "approved", "all"];
      if (!allowedStatuses.includes(statusParam)) {
        return jsonResponse({ success: false, error: "INVALID_STATUS_FILTER", message: "Unsupported Partner Passport review status filter." }, 400);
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
          partners!inner ( id, public_code, name, country_code, status, studio_lifecycle_stage, studio_verification_status, concierge_routing_eligible, studio_verification_details, studio_last_verified, studio_profile_overrides )
        `);

      const adminScopeQueue = await resolveAdminCountryScope(supabase, user);
      if (!adminScopeQueue.isSuperAdmin && !adminScopeQueue.countryScope) {
        return jsonResponse({
          success: false,
          error: "COUNTRY_SCOPE_FORBIDDEN",
          message: "No active country scope assigned for partner review queue access.",
        }, 403);
      }
      const requestedQueueCountry = (url.searchParams.get("country") || "").trim().toUpperCase();
      const effectiveQueueCountry = !adminScopeQueue.isSuperAdmin && adminScopeQueue.countryScope
        ? adminScopeQueue.countryScope
        : requestedQueueCountry || null;

      if (statusParam === "all") {
        query = query.in("review_status", ["pending_review", "changes_requested", "approved", "rejected"]);
      } else {
        query = query.eq("review_status", statusParam);
      }
      if (effectiveQueueCountry) {
        query = query.eq("partners.country_code", effectiveQueueCountry);
      }

      const { data: records, error: dbErr } = await query;
      if (dbErr) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: "Failed to fetch partner profile review queue." }, 500);
      }

      const statusPriority: Record<string, number> = { pending_review: 1, changes_requested: 2, approved: 3, rejected: 4 };

      const profiles = await Promise.all(
        (records || []).map(async (row: any) => {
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

      return jsonResponse({
        success: true,
        status_filter: statusParam,
        count: profiles.length,
        profiles,
      });
    }

    // 2c. STUDIO / ADMIN ENDPOINTS: /studio/made-in-serbia/*
    if (pathname.includes("/studio/made-in-serbia/")) {
      if (req.headers.has("x-partner-session") && !req.headers.has("authorization")) {
        return jsonResponse({
          success: false,
          error: "UNAUTHORIZED",
          message: "Partner sessions are not authorized to access Made in Serbia Studio governance routes.",
        }, 403);
      }

      const authHeader = req.headers.get("Authorization");
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: "Studio authentication is required." }, 401);
      }

      const token = authHeader.substring(7).trim();
      const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
      if (authErr || !user) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: "Invalid or expired Studio session." }, 401);
      }
      if (!hasAllowedStudioRole(user)) {
        return jsonResponse({ success: false, error: "FORBIDDEN", message: "Studio editorial authorization required." }, 403);
      }
      const adminScopeMis = await resolveAdminCountryScope(supabase, user);
      if (!isCountryWithinAdminScope(adminScopeMis, "RS")) {
        return jsonResponse({ success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "Made in Serbia Studio governance is restricted to RS-scoped admins or Super Admin." }, 403);
      }

      // GET /studio/made-in-serbia/overview
      if (pathname.endsWith("/studio/made-in-serbia/overview") && req.method === "GET") {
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
          supabase.from("partner_made_in_serbia_capabilities").select("*, partners(id, public_code, name, status)").order("updated_at", { ascending: false }),
          supabase.from("partner_made_in_serbia_product_roles").select("*, partners(id, public_code, name, status), made_in_serbia_products(id, slug, product_name_en)").order("updated_at", { ascending: false }),
          supabase.from("made_in_serbia_offers").select("*, partners(id, public_code, name), made_in_serbia_products(id, slug, product_name_en)").order("starts_at", { ascending: true }),
          supabase.from("made_in_serbia_product_recommendations").select("id, product_id, recommendation_id, is_primary, display_order, recommendations(id, source_id, title)").order("display_order", { ascending: true }),
          supabase.from("recommendations").select("id, source_id, title, location").order("source_id", { ascending: true }),
        ]);

        const firstErr = pErr || prErr || cErr || rlErr || oErr || plErr || recErr;
        if (firstErr) {
          return jsonResponse({ success: false, error: "DATABASE_ERROR", message: firstErr.message }, 500);
        }

        return jsonResponse({
          success: true,
          supabase_read_enabled: String(flagRow?.value || "false").toLowerCase() === "true",
          producers: producers || [],
          products: products || [],
          capabilities: capabilities || [],
          product_roles: productRoles || [],
          offers: offers || [],
          product_links: productLinks || [],
          available_recommendations: recommendationsList || [],
        });
      }

      // POST /studio/made-in-serbia/review-capability
      if (pathname.endsWith("/studio/made-in-serbia/review-capability") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const { capability_id, new_status, reviewer_note, translation_overrides } = body;
        if (!capability_id || !new_status) {
          return jsonResponse({ success: false, error: "MISSING_FIELDS", message: "capability_id and new_status are required." }, 400);
        }
        return invokeRpc(supabase, "review_partner_mis_capability_secure", {
          p_capability_id: capability_id,
          p_new_status: new_status,
          p_reviewer_note: reviewer_note || null,
          p_reviewed_by: user.id,
          p_translation_overrides: translation_overrides || null,
        });
      }

      // POST /studio/made-in-serbia/review-product-role
      if (pathname.endsWith("/studio/made-in-serbia/review-product-role") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const { product_role_id, new_status, reviewer_note, curator_locked } = body;
        if (!product_role_id || !new_status) {
          return jsonResponse({ success: false, error: "MISSING_FIELDS", message: "product_role_id and new_status are required." }, 400);
        }
        return invokeRpc(supabase, "review_partner_mis_product_role_secure", {
          p_product_role_id: product_role_id,
          p_new_status: new_status,
          p_reviewer_note: reviewer_note || null,
          p_curator_locked: Boolean(curator_locked),
          p_reviewed_by: user.id,
        });
      }

      // POST /studio/made-in-serbia/offer
      if (pathname.endsWith("/studio/made-in-serbia/offer") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        if (body.action === "update_status") {
          const { offer_id, status, reason } = body;
          if (!offer_id || !status) {
            return jsonResponse({ success: false, error: "MISSING_FIELDS", message: "offer_id and status are required." }, 400);
          }
          return invokeRpc(supabase, "update_mis_offer_status_secure", {
            p_offer_id: offer_id,
            p_new_status: status,
            p_reason: reason || null,
            p_actor_partner_id: null,
            p_actor_admin_uid: user.id,
          });
        }

        const offer = body.offer || {};
        const offerId = body.offer_id || null;
        if (!offer.product_id || !offer.partner_id || !offer.product_role_id || !offer.starts_at || !offer.ends_at || !offer.request_deadline) {
          return jsonResponse({
            success: false,
            error: "MISSING_FIELDS",
            message: "product_id, partner_id, product_role_id, starts_at, ends_at, and request_deadline are required.",
          }, 400);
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
          created_by: user.id,
          updated_at: new Date().toISOString(),
        };

        const op = offerId
          ? supabase.from("made_in_serbia_offers").update(writePayload).eq("id", offerId).select("*").single()
          : supabase.from("made_in_serbia_offers").insert(writePayload).select("*").single();

        const { data: savedOffer, error: saveErr } = await op;
        if (saveErr) {
          return jsonResponse({ success: false, error: "DATABASE_ERROR", message: saveErr.message }, 400);
        }
        return jsonResponse({ success: true, offer: savedOffer });
      }

      // POST /studio/made-in-serbia/product-links
      if (pathname.endsWith("/studio/made-in-serbia/product-links") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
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
          return jsonResponse({ success: false, error: "MISSING_FIELDS", message: "product_id is required." }, 400);
        }

        // Resolve canonical recommendation UUIDs by source_id
        let resolvedRecs: Array<{ id: string; source_id: string }> = [];
        if (sourceIds.length > 0) {
          const { data: recRows, error: recLookupErr } = await supabase
            .from("recommendations")
            .select("id, source_id")
            .in("source_id", sourceIds);

          if (recLookupErr) {
            return jsonResponse({ success: false, error: "DATABASE_ERROR", message: recLookupErr.message }, 500);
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
          return jsonResponse({ success: false, error: "DATABASE_ERROR", message: delErr.message }, 500);
        }

        if (orderedLinks.length > 0) {
          const { error: insErr } = await supabase
            .from("made_in_serbia_product_recommendations")
            .insert(orderedLinks);
          if (insErr) {
            return jsonResponse({ success: false, error: "DATABASE_ERROR", message: insErr.message }, 500);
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
          return jsonResponse({ success: false, error: "DATABASE_ERROR", message: prodUpdErr.message }, 500);
        }

        return jsonResponse({
          success: true,
          product_id: productId,
          linked_count: orderedLinks.length,
          unresolved_source_ids: sourceIds.filter((s) => !recBySourceId.has(s)),
          regional_signature: hasRegionalSig ? Boolean(body.regional_signature) : undefined,
        });
      }

      return jsonResponse({ success: false, error: "NOT_FOUND", message: `Studio Made in Serbia route '${pathname}' not found.` }, 404);
    }

    // 3. OPERATIONAL ENDPOINTS (REQUIRE x-partner-session HEADER)
    const rawToken = req.headers.get("x-partner-session");
    if (!rawToken || !rawToken.trim()) {
      return jsonResponse({ success: false, error: "UNAUTHORIZED", message: "Missing x-partner-session header credential." }, 401);
    }

    const tokenHash = await sha256Hex(rawToken.trim());

    const { data: sessionData, error: sessionErr } = await supabase.rpc("validate_partner_session", { p_token_hash: tokenHash });
    if (sessionErr || !sessionData || !sessionData.valid) {
      return jsonResponse({
        success: false,
        error: sessionData?.error_code || "UNAUTHORIZED",
        message: sessionData?.message || "Invalid or expired partner session.",
      }, 401);
    }

    const partnerId = sessionData.partner_id;

    // ENDPOINT: /assigned-recommendations (GET)
    // partnerId comes exclusively from validate_partner_session above.
    if (pathname.endsWith("/assigned-recommendations") && req.method === "GET") {
      if (typeof partnerId !== "string" || !partnerId.trim()) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: "Invalid partner session identity." }, 401);
      }

      const { data: assignments, error: assignErr } = await supabase
        .from("recommendation_partner_eligibility")
        .select("id, recommendation_id, priority_rank, qualification_state, participation_state, routing_state, passport_state, updated_at")
        .eq("partner_id", partnerId)
        .eq("qualification_state", "idemo_selected")
        .eq("routing_state", "active")
        .in("participation_state", ["introduction_ready", "introduced", "confirmed"]);

      if (assignErr) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: assignErr.message }, 500);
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
    if (pathname.endsWith("/logout") && req.method === "POST") {
      await supabase.rpc("revoke_partner_session", { p_token_hash: tokenHash });
      return jsonResponse({ success: true, message: "Logged out successfully." });
    }

    // ENDPOINT: /me
    if (pathname.endsWith("/me") && req.method === "GET") {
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
          must_change_pin: sessionData.must_change_pin,
          expires_at: sessionData.expires_at,
          contact_phone: profileContent?.published_contact_phone || profileContent?.draft_contact_phone || partnerRow?.contact_phone || null,
          contact_email: profileContent?.published_contact_email || profileContent?.draft_contact_email || partnerRow?.contact_email || null,
        },
      });
    }

    // ENDPOINT: /me/contact (POST)
    const cleanPathName = pathname.toLowerCase();
    if ((cleanPathName.endsWith("/me/contact") || cleanPathName.endsWith("/me/contact/")) && req.method.toUpperCase() === "POST") {
      const body = await req.json().catch(() => ({}));
      const { contact_phone, contact_email } = body;

      return invokeRpc(supabase, "update_partner_professional_contact_secure", {
        p_partner_id: partnerId,
        p_contact_phone: contact_phone !== undefined && contact_phone !== null ? String(contact_phone).trim() : null,
        p_contact_email: contact_email !== undefined && contact_email !== null ? String(contact_email).trim() : null,
      });
    }

    // ENDPOINT: /change-pin (POST)
    if (pathname.endsWith("/change-pin") && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { current_pin, new_pin, confirm_new_pin, partner_name } = body;

      if (!current_pin || !new_pin || !confirm_new_pin) {
        return jsonResponse({
          success: false,
          error: "MISSING_FIELDS",
          message: "Trenutni PIN, novi PIN i potvrda novog PIN-a su obavezni.",
        }, 400);
      }

      if (partner_name && String(partner_name).trim().length > 16) {
        return jsonResponse({
          success: false,
          error: "NAME_TOO_LONG",
          message: "Naziv partnera ne može biti duži od 16 karaktera.",
        }, 400);
      }

      const { data: pinData, error: pinErr } = await supabase.rpc("change_partner_pin_secure", {
        p_partner_id: partnerId,
        p_current_pin: String(current_pin).trim(),
        p_new_pin: String(new_pin).trim(),
        p_confirm_new_pin: String(confirm_new_pin).trim(),
        p_partner_name: partner_name ? String(partner_name).trim() : null,
      });

      if (pinErr) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: pinErr.message }, 500);
      }

      if (pinData?.success) {
        await supabase.rpc("revoke_partner_session", { p_token_hash: tokenHash });
      }

      return jsonResponse(pinData, pinData?.success ? 200 : 400);
    }

    // ENDPOINT: /opportunities (GET)
    if (pathname.endsWith("/opportunities") && req.method === "GET") {
      const scope = url.searchParams.get("scope") || "new";
      const { data, error } = await supabase.rpc("get_partner_opportunities_secure", {
        p_partner_id: partnerId,
        p_scope: scope,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: error.message }, 500);
      }

      return jsonResponse({ success: true, scope, opportunities: data.opportunities || [] });
    }

    // ENDPOINT: /opportunities/view (POST)
    if (pathname.endsWith("/opportunities/view") && req.method === "POST") {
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
    if ((pathname.endsWith("/profile-content") || pathname.endsWith("/profile-content/")) && req.method === "GET") {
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
    if (pathname.endsWith("/profile-content/upload-authorize") && req.method === "POST") {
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
    if (pathname.endsWith("/profile-content/draft") && req.method === "POST") {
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
    if (pathname.endsWith("/profile-content/submit") && req.method === "POST") {
      return invokeRpc(supabase, "submit_partner_profile_secure", { p_partner_id: partnerId });
    }

    // ENDPOINT: /profile-content/withdraw (POST)
    if (pathname.endsWith("/profile-content/withdraw") && req.method === "POST") {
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
    if (pathname.endsWith("/slot-reservations/availability") && req.method === "GET") {
      return invokeRpc(supabase, "fetch_recommendation_slot_availability_secure", {
        p_partner_id: partnerId,
      });
    }

    // ENDPOINT: /slot-reservations/reserve (POST)
    if (pathname.endsWith("/slot-reservations/reserve") && req.method === "POST") {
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
    if (pathname.endsWith("/slot-reservations/release") && req.method === "POST") {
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
    if (pathname.endsWith("/opportunities/accept") && req.method === "POST") {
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
    if (pathname.endsWith("/opportunities/decline") && req.method === "POST") {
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
    if (pathname.endsWith("/opportunities/propose") && req.method === "POST") {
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
    if (pathname.endsWith("/opportunities/accept-counter") && req.method === "POST") {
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
    if (pathname.endsWith("/opportunities/decline-counter") && req.method === "POST") {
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
    if (pathname.endsWith("/opportunities/withdraw") && req.method === "POST") {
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
    if (pathname.endsWith("/made-in-serbia/passport") && req.method === "GET") {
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
    if (pathname.endsWith("/made-in-serbia/capability") && req.method === "POST") {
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
    if (pathname.endsWith("/made-in-serbia/product-role") && req.method === "POST") {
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
    if (pathname.endsWith("/made-in-serbia/propose-entry") && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const productName = String(body.product_name || "").trim();
      const originLocality = String(body.origin_locality || "").trim();
      const makerName = String(body.maker_name || "").trim();
      const role = String(body.role || "retail_stockist").trim();
      const notes = String(body.notes || "").trim();
      const requestedCountry = String(body.country_code || "RS").trim().toUpperCase();
      const categoryByCountry: Record<string, string> = {
        RS: "Made in Serbia",
        ME: "Made in Montenegro",
        HR: "Made in Croatia",
        HU: "Made in Hungary",
      };
      const resolvedCountryCode = categoryByCountry[requestedCountry] ? requestedCountry : "RS";
      const resolvedCategory = categoryByCountry[resolvedCountryCode];

      if (!productName || !originLocality) {
        return jsonResponse({
          success: false,
          error: "MISSING_FIELDS",
          message: "product_name and origin_locality are required.",
        }, 400);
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
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: insErr.message }, 500);
      }

      return jsonResponse({ success: true, proposal: inserted });
    }

    // ENDPOINT: /made-in-serbia/offer-status (POST)
    if (pathname.endsWith("/made-in-serbia/offer-status") && req.method === "POST") {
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

    return jsonResponse({ success: false, error: "NOT_FOUND", message: `Endpoint '${pathname}' not found.` }, 404);
  } catch (err: any) {
    return jsonResponse({ success: false, error: "SERVER_ERROR", message: err.message || "Internal server error." }, 500);
  }
});
