import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-partner-session, x-visitor-token",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const allowedStudioRoles = new Set([
  "superadmin",
]);

function hasAllowedStudioRole(user: any): boolean {
  const rawRoles = user?.app_metadata?.role || "";
  const roles = Array.isArray(rawRoles) ? rawRoles : [rawRoles];
  return roles.some(
    (role: unknown) =>
      typeof role === "string" &&
      allowedStudioRoles.has(role.toLowerCase().replace(/[\s_-]+/g, ""))
  );
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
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
  const appId = Deno.env.get("ONESIGNAL_APP_ID");
  const apiKey = Deno.env.get("ONESIGNAL_REST_API_KEY");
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

async function verifyStudioAdmin(req: Request, supabase: any) {
  if (req.headers.has("x-partner-session")) {
    return { ok: false as const, status: 403, message: "Partner sessions cannot access Studio admin endpoints." };
  }
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { ok: false as const, status: 401, message: "Studio authentication required." };
  }
  const jwt = authHeader.slice(7).trim();
  const { data, error } = await supabase.auth.getUser(jwt);
  if (error || !data?.user) {
    return { ok: false as const, status: 401, message: "Invalid or expired Studio session." };
  }

  const { data: authority, error: authzErr } = await supabase.rpc("idemo_resolve_studio_operator_authority_service", {
    p_user_id: data.user.id,
  });
  if (authzErr || !authority || authority.authenticated !== true || authority.is_active_account !== true) {
    return { ok: false as const, status: 403, message: "Studio account is inactive or unauthorized." };
  }

  const isSuperAdmin = authority.is_super_admin === true;
  const grants = Array.isArray(authority.grants) ? authority.grants : [];
  const allowedCountries = grants
    .filter((g: any) => g?.assigned_role === "partner_manager")
    .map((g: any) => String(g.country_code || "").trim().toUpperCase())
    .filter(Boolean);

  if (!isSuperAdmin && allowedCountries.length === 0) {
    return { ok: false as const, status: 403, message: "Super Admin or country-scoped Partner Manager privileges required." };
  }

  return {
    ok: true as const,
    user: data.user,
    isSuperAdmin,
    countryScope: isSuperAdmin ? null : (allowedCountries[0] || null),
    allowedCountries,
  };
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ success: false, error: "SERVER_MISCONFIGURED" }, 500);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const rateSecret = Deno.env.get("RATE_LIMIT_SECRET") || serviceRoleKey.slice(0, 32);
  const clientIp = getClientIp(req);
  const url = new URL(req.url);
  const pathname = url.pathname.replace(/\/+$/, "");

  try {
    // -------------------------------------------------------------------------
    // 1. GET /config?country=RS — Feature flag + dynamic regions & languages
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/config") && req.method === "GET") {
      const countryCode = (url.searchParams.get("country") || "RS").trim().toUpperCase();
      const { data: enabledFlag } = await supabase.rpc("is_personal_requests_country_enabled", {
        p_country_code: countryCode,
      });

      const [{ data: countries }, { data: areas }, { data: languages }] = await Promise.all([
        supabase.from("countries").select("code, name_en").order("name_en", { ascending: true }),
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
        countries: (countries || []).map((c: { code: string; name_en: string }) => ({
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
    if (pathname.endsWith("/create") && req.method === "POST") {
      const allowed = await checkRateLimit(supabase, rateSecret, clientIp, "create", 5, clientIp, 15);
      if (!allowed) {
        return jsonResponse(
          { success: false, error: "RATE_LIMITED", message: "Too many requests. Please try again in a few minutes." },
          429
        );
      }

      const body = await req.json().catch(() => ({}));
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
        p_country_code: String(body.country_code || "RS").trim().toUpperCase(),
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
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: error.message }, 500);
      }
      if (!data?.success) {
        return jsonResponse(data || { success: false, error: "CREATE_FAILED" }, 400);
      }
      return jsonResponse(data, 200);
    }

    // -------------------------------------------------------------------------
    // 3. GET /whiteboard — Anonymous Public Whiteboard Feed (1611 Public Space)
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/whiteboard") && req.method === "GET") {
      const allowed = await checkRateLimit(supabase, rateSecret, clientIp, "whiteboard", 30, "global", 600);
      if (!allowed) {
        return jsonResponse({ success: false, error: "RATE_LIMITED", message: "Please wait a moment before refreshing." }, 429);
      }

      const countryCode = (url.searchParams.get("country") || "RS").trim().toUpperCase();
      const serviceAreaId = url.searchParams.get("service_area_id") || null;
      const page = Math.max(1, Number(url.searchParams.get("page") || 1));
      const pageSize = Math.min(20, Math.max(1, Number(url.searchParams.get("page_size") || 20)));

      const { data, error } = await supabase.rpc("list_open_requests_public_secure", {
        p_country_code: countryCode,
        p_service_area_id: serviceAreaId,
        p_page: page,
        p_page_size: pageSize,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: error.message }, 500);
      }
      return jsonResponse(data || { success: true, enabled: false, requests: [] }, 200);
    }

    // -------------------------------------------------------------------------
    // 4. POST /reply — Authenticated Partner Submits Proposal (Atomic FIFO)
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/reply") && req.method === "POST") {
      const rawSession = req.headers.get("x-partner-session")?.trim();
      if (!rawSession) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: "Partner sign-in is required to reply." }, 401);
      }

      const tokenHash = await sha256Hex(rawSession);
      const { data: sessionData, error: sessionErr } = await supabase.rpc("validate_partner_session", {
        p_token_hash: tokenHash,
      });

      if (sessionErr || !sessionData?.valid || !sessionData?.partner_id) {
        return jsonResponse(
          {
            success: false,
            error: sessionData?.error_code || "UNAUTHORIZED",
            message: sessionData?.message || "Invalid or expired partner session.",
          },
          401
        );
      }

      const body = await req.json().catch(() => ({}));
      const message = String(body.message || "").trim();
      const msgCheck = screenForContactDetails(message);
      if (msgCheck.blocked) {
        return jsonResponse({ success: false, error: "CONTACT_DETAILS_BLOCKED", message: msgCheck.reason }, 400);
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
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: error.message }, 500);
      }
      if (!data?.success) {
        const statusCode =
          data?.error === "PROPOSALS_CLOSED" || data?.error === "ALREADY_SUBMITTED" ? 409 : 400;
        return jsonResponse(data, statusCode);
      }

      // Optional non-blocking push notification if visitor had an existing OneSignal alias
      if (data.visitor_external_id && data.public_reference_code) {
        sendOptionalVisitorPush(data.visitor_external_id, data.public_reference_code);
      }

      // Strip internal visitor_external_id before returning to Partner client
      const { visitor_external_id: _omit, ...safePayload } = data;
      return jsonResponse(safePayload, 200);
    }

    // -------------------------------------------------------------------------
    // 5. GET /visitor/status?request_id=... — Visitor Reviews Request & Proposals
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/visitor/status") && req.method === "GET") {
      const requestId = url.searchParams.get("request_id");
      const rawToken = req.headers.get("x-visitor-token")?.trim();
      if (!requestId || !rawToken) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: "Request ID and token are required." }, 401);
      }

      const allowed = await checkRateLimit(supabase, rateSecret, clientIp, "vstatus", 30, requestId, 120);
      if (!allowed) {
        return jsonResponse({ success: false, error: "RATE_LIMITED" }, 429);
      }

      const { data, error } = await supabase.rpc("get_visitor_personal_request_secure", {
        p_request_id: requestId,
        p_raw_token: rawToken,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: error.message }, 500);
      }
      if (!data?.success) {
        return jsonResponse(data, 401);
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
        200
      );
    }

    // -------------------------------------------------------------------------
    // 6. POST /visitor/select — Visitor Selects Proposal -> Atomic Conversion
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/visitor/select") && req.method === "POST") {
      const rawToken = req.headers.get("x-visitor-token")?.trim();
      const body = await req.json().catch(() => ({}));
      if (!rawToken || !body.request_id || !body.proposal_id) {
        return jsonResponse({ success: false, error: "INVALID_REQUEST", message: "Missing required fields." }, 400);
      }

      const { data, error } = await supabase.rpc("select_personal_request_proposal_secure", {
        p_request_id: body.request_id,
        p_raw_token: rawToken,
        p_proposal_id: body.proposal_id,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: error.message }, 500);
      }
      if (!data?.success) {
        return jsonResponse(data, 400);
      }
      return jsonResponse(data, 200);
    }

    // -------------------------------------------------------------------------
    // 7. POST /visitor/action — Visitor Declines Proposal, Reopens, or Cancels
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/visitor/action") && req.method === "POST") {
      const rawToken = req.headers.get("x-visitor-token")?.trim();
      const body = await req.json().catch(() => ({}));
      if (!rawToken || !body.request_id || !body.action) {
        return jsonResponse({ success: false, error: "INVALID_REQUEST", message: "Missing required fields." }, 400);
      }

      const { data, error } = await supabase.rpc("resolve_personal_request_visitor_action_secure", {
        p_request_id: body.request_id,
        p_raw_token: rawToken,
        p_action: body.action,
        p_proposal_id: body.proposal_id || null,
        p_reason: body.reason || null,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: error.message }, 500);
      }
      if (!data?.success) {
        return jsonResponse(data, 400);
      }
      return jsonResponse(data, 200);
    }

    // -------------------------------------------------------------------------
    // 8. ADMIN STUDIO ROUTES: /admin/list, /admin/moderate, /admin/toggle
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/admin/list") && req.method === "GET") {
      const adminCheck = await verifyStudioAdmin(req, supabase);
      if (!adminCheck.ok) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: adminCheck.message }, adminCheck.status);
      }

      const requestedCountryFilter = url.searchParams.get("country")?.trim().toUpperCase() || null;
      if (!adminCheck.isSuperAdmin) {
        if (!adminCheck.allowedCountries || adminCheck.allowedCountries.length === 0) {
          return jsonResponse({ success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "No active country scope assigned for Personal Requests access." }, 403);
        }
        if (requestedCountryFilter && !adminCheck.allowedCountries.includes(requestedCountryFilter)) {
          return jsonResponse({ success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "Requested country is outside your assigned Partner Manager scope." }, 403);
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
          if (adminCheck.isSuperAdmin) {
            if (requestedCountryFilter) q = q.eq("country_code", requestedCountryFilter);
          } else if (requestedCountryFilter) {
            q = q.eq("country_code", requestedCountryFilter);
          } else {
            q = q.in("country_code", adminCheck.allowedCountries);
          }
          return q;
        })(),
      ]);

      const enabledCountries = (settingRow?.value || "")
        .split(",")
        .map((c: string) => c.trim().toUpperCase())
        .filter(Boolean);

      return jsonResponse({
        success: true,
        enabled_countries: enabledCountries,
        requests: reqQuery.data || [],
      });
    }

    if (pathname.endsWith("/admin/toggle") && req.method === "POST") {
      const adminCheck = await verifyStudioAdmin(req, supabase);
      if (!adminCheck.ok) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: adminCheck.message }, adminCheck.status);
      }

      const body = await req.json().catch(() => ({}));
      const countryCode = String(body.country_code || "").trim().toUpperCase();
      const enabled = Boolean(body.enabled);
      if (!countryCode) {
        return jsonResponse({ success: false, error: "INVALID_COUNTRY" }, 400);
      }
      if (!adminCheck.isSuperAdmin) {
        return jsonResponse({
          success: false,
          error: "SUPERADMIN_REQUIRED",
          message: "Only verified Super Admin may toggle country-level Personal Requests activation.",
        }, 403);
      }

      const { data: validCountry } = await supabase
        .from("countries")
        .select("code")
        .eq("code", countryCode)
        .maybeSingle();
      if (!validCountry) {
        return jsonResponse({ success: false, error: "INVALID_COUNTRY", message: "Country not found." }, 400);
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
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: upsertErr.message }, 500);
      }

      await supabase.from("audit_logs").insert({
        actor_auth_user_id: adminCheck.user.id,
        actor_role: "admin",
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
      });
    }

    if (pathname.endsWith("/admin/moderate") && req.method === "POST") {
      const adminCheck = await verifyStudioAdmin(req, supabase);
      if (!adminCheck.ok) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: adminCheck.message }, adminCheck.status);
      }

      const body = await req.json().catch(() => ({}));
      if (!adminCheck.isSuperAdmin) {
        if (!adminCheck.allowedCountries || adminCheck.allowedCountries.length === 0) {
          return jsonResponse({
            success: false,
            error: "COUNTRY_SCOPE_FORBIDDEN",
            message: "No active country scope assigned for Personal Requests moderation.",
          }, 403);
        }
        if (!body.request_id) {
          return jsonResponse({ success: false, error: "MISSING_REQUEST_ID", message: "request_id is required." }, 400);
        }
        const { data: reqRow } = await supabase
          .from("personal_requests")
          .select("country_code")
          .eq("id", body.request_id)
          .maybeSingle();
        const reqCountry = String(reqRow?.country_code || "").trim().toUpperCase();
        if (!reqCountry || !adminCheck.allowedCountries.includes(reqCountry)) {
          return jsonResponse({
            success: false,
            error: "COUNTRY_SCOPE_FORBIDDEN",
            message: "This request belongs to a country outside your assigned Partner Manager scope.",
          }, 403);
        }
      }
      const { data, error } = await supabase.rpc("admin_moderate_personal_request_secure", {
        p_request_id: body.request_id || null,
        p_admin_uid: adminCheck.user.id,
        p_action: body.action || "hide",
        p_reason: body.reason || null,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: error.message }, 500);
      }
      return jsonResponse(data, data?.success ? 200 : 400);
    }

    return jsonResponse({ success: false, error: "NOT_FOUND" }, 404);
  } catch (err: any) {
    return jsonResponse(
      { success: false, error: "INTERNAL_ERROR", message: err?.message || "Unexpected error" },
      500
    );
  }
});
