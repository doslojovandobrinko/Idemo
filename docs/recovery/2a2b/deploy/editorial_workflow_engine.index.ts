// IDEMO UNIFIED EDITORIAL WORKFLOW ENGINE - DEDICATED EDGE FUNCTION
// Target Platform: Supabase Edge Functions (Deno Runtime)
// Work Package: WP-14B3 Canonical Recommendation Workflow
// Version: v1.2.0

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-correlation-id, x-idempotency-key, x-partner-session",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

interface StudioCountryGrant {
  country_code: string;
  assigned_role: string;
  can_publish_public: boolean;
  allow_franchise_direct_publish: boolean;
  effective_can_publish: boolean;
}

interface StudioOperatorAuthority {
  authenticated: boolean;
  userId: string;
  isActiveAccount: boolean;
  isSuperAdmin: boolean;
  grants: StudioCountryGrant[];
}

async function resolveStudioOperatorAuthority(supabase: any, userId: string): Promise<StudioOperatorAuthority> {
  const { data, error } = await supabase.rpc("idemo_resolve_studio_operator_authority_service", {
    p_user_id: userId,
  });
  if (error || !data || data.authenticated !== true || data.is_active_account !== true) {
    return { authenticated: false, userId, isActiveAccount: false, isSuperAdmin: false, grants: [] };
  }
  return {
    authenticated: true,
    userId,
    isActiveAccount: true,
    isSuperAdmin: data.is_super_admin === true,
    grants: Array.isArray(data.grants) ? data.grants : [],
  };
}

function hasCountryRole(auth: StudioOperatorAuthority, targetCountryCode: string | null | undefined, allowedRoles: string[]): boolean {
  if (!auth.authenticated || !auth.isActiveAccount) return false;
  if (auth.isSuperAdmin) return true;
  const target = String(targetCountryCode || "").trim().toUpperCase();
  if (!target) return false;
  return auth.grants.some(
    (g) => String(g.country_code || "").trim().toUpperCase() === target && allowedRoles.includes(g.assigned_role)
  );
}

function canPublishCountry(auth: StudioOperatorAuthority, targetCountryCode: string | null | undefined): boolean {
  if (!auth.authenticated || !auth.isActiveAccount) return false;
  if (auth.isSuperAdmin) return true;
  const target = String(targetCountryCode || "").trim().toUpperCase();
  if (!target) return false;
  return auth.grants.some(
    (g) =>
      String(g.country_code || "").trim().toUpperCase() === target &&
      (g.assigned_role === "editorial_lead" || g.assigned_role === "release_manager") &&
      g.effective_can_publish === true
  );
}

function createUserScopedClient(supabaseUrl: string, token: string) {
  const anonKey = (Deno.env.get("SUPABASE_ANON_KEY") || "").trim();
  if (!anonKey) {
    throw new Error("SUPABASE_ANON_KEY is required for authenticated Studio RPC forwarding.");
  }
  return createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

function normalizeCountryCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toUpperCase();
  return normalized || null;
}

async function lookupAuthoritativeEntityCountry(
  supabase: any,
  rawType: unknown,
  rawId: unknown
): Promise<{ referenced: boolean; country: string | null }> {
  const type = String(rawType || "").trim().toLowerCase();
  const id = typeof rawId === "string" ? rawId.trim() : rawId != null ? String(rawId).trim() : "";

  if (!type && !id) return { referenced: false, country: null };
  if (type === "global" || type === "system" || type === "system_setting") {
    return { referenced: true, country: null };
  }
  if (!id) {
    // No concrete DB row ID on this slot (e.g. entity_type='recommendation', entity_id=null on CREATE drafts).
    // Caller still requires at least one unambiguous authoritative DB country reference or fails closed.
    return { referenced: false, country: null };
  }
  if (!type) {
    return { referenced: true, country: null };
  }

  if (type === "partner") {
    const { data: pRow } = await supabase.from("partners").select("country_code").eq("id", id).maybeSingle();
    return { referenced: true, country: normalizeCountryCode(pRow?.country_code) };
  }
  if (type === "destination" || type === "service_area") {
    const { data: saRow } = await supabase.from("service_areas").select("country_code").eq("id", id).maybeSingle();
    return { referenced: true, country: normalizeCountryCode(saRow?.country_code) };
  }
  if (type === "recommendation") {
    const { data: rRow } = await supabase.from("recommendations").select("country_code").eq("id", id).maybeSingle();
    return { referenced: true, country: normalizeCountryCode(rRow?.country_code) };
  }
  if (type === "country") {
    const { data: cRow } = await supabase.from("countries").select("code").eq("code", id.toUpperCase()).maybeSingle();
    return { referenced: true, country: normalizeCountryCode(cRow?.code) };
  }

  // Any unrecognized referenced entity fails closed rather than trusting payload strings.
  return { referenced: true, country: null };
}

async function resolveWorkItemCountry(supabase: any, item: any): Promise<string | null> {
  if (!item) return null;

  const scopeType = String(item.scope_type || "").trim().toLowerCase();
  const entityType = String(item.entity_type || "").trim().toLowerCase();
  if (scopeType === "global" || entityType === "global") {
    return null;
  }

  // 1. Resolve ALL authoritative database country assignments FIRST.
  const dbCountries = new Set<string>();
  const directRowCountry = normalizeCountryCode(item.country_code);
  if (directRowCountry) {
    dbCountries.add(directRowCountry);
  }

  const refs: Array<{ type: unknown; id: unknown }> = [];
  if (item.scope_type || item.scope_id) {
    refs.push({ type: item.scope_type, id: item.scope_id });
  }
  if (item.entity_type || item.entity_id) {
    refs.push({ type: item.entity_type, id: item.entity_id });
  }

  const payload = item.proposed_value && typeof item.proposed_value === "object" ? item.proposed_value : {};
  const provenance = payload.provenance && typeof payload.provenance === "object" ? payload.provenance : {};

  if (typeof payload.partner_id === "string" && payload.partner_id.trim()) {
    refs.push({ type: "partner", id: payload.partner_id.trim() });
  }
  if (typeof provenance.partner_id === "string" && provenance.partner_id.trim()) {
    refs.push({ type: "partner", id: provenance.partner_id.trim() });
  }
  if (typeof payload.destination_id === "string" && payload.destination_id.trim()) {
    refs.push({ type: "destination", id: payload.destination_id.trim() });
  }
  if (typeof payload.recommendation_id === "string" && payload.recommendation_id.trim()) {
    refs.push({ type: "recommendation", id: payload.recommendation_id.trim() });
  }
  if (typeof provenance.linked_recommendation_id === "string" && provenance.linked_recommendation_id.trim()) {
    refs.push({ type: "recommendation", id: provenance.linked_recommendation_id.trim() });
  }

  for (const ref of refs) {
    const resolved = await lookupAuthoritativeEntityCountry(supabase, ref.type, ref.id);
    if (resolved.referenced) {
      if (!resolved.country) {
        // Missing authoritative DB country assignment -> fail closed.
        return null;
      }
      dbCountries.add(resolved.country);
    }
  }

  // Must have exactly one unambiguous authoritative DB country assignment.
  if (dbCountries.size !== 1) {
    return null;
  }
  const authoritativeCountry = Array.from(dbCountries)[0];

  // 2. Payload country metadata may NEVER override DB truth; conflicting metadata fails closed.
  const payloadCountry = normalizeCountryCode(payload.country_code);
  const provenanceCountry = normalizeCountryCode(provenance.country_code);
  if (payloadCountry && provenanceCountry && payloadCountry !== provenanceCountry) {
    return null;
  }
  const declaredPayloadCountry = payloadCountry || provenanceCountry;
  if (declaredPayloadCountry && declaredPayloadCountry !== authoritativeCountry) {
    return null;
  }

  return authoritativeCountry;
}

async function sha256Hex(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const buffer = await crypto.subtle.digest("SHA-256", encoder.encode(data));
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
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
    return new Response(
      JSON.stringify({ success: false, error: "SERVER_CONFIG_ERROR", message: "Server database configuration missing." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  try {
    // 1. ROUTE: POST /foundation/submit (WP-14B1 Foundation Route — Super Admin Only)
    if (pathname.endsWith("/foundation/submit") && req.method === "POST") {
      if (req.headers.has("x-partner-session")) {
        return new Response(
          JSON.stringify({ success: false, error: "FORBIDDEN", message: "Partner sessions cannot access Studio foundation routes." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const authHeader = req.headers.get("Authorization") || "";
      if (!authHeader.startsWith("Bearer ")) {
        return new Response(
          JSON.stringify({ success: false, error: "UNAUTHORIZED", message: "Super Admin authorization header is required." }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const token = authHeader.substring(7).trim();
      const { data: { user }, error: userErr } = await supabase.auth.getUser(token);
      if (userErr || !user) {
        return new Response(
          JSON.stringify({ success: false, error: "UNAUTHORIZED", message: "Invalid or expired access token." }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const foundationAuth = await resolveStudioOperatorAuthority(supabase, user.id);
      if (!foundationAuth.isSuperAdmin) {
        return new Response(
          JSON.stringify({ success: false, error: "FORBIDDEN", message: "Verified active Super Admin authority is required for foundation submissions." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const body = await req.json().catch(() => ({}));
      const {
        scope_type = "global",
        scope_id = null,
        entity_type = "system_setting",
        entity_id = null,
        operation = "verify",
        proposed_value = {},
        idempotency_key = null,
        correlation_id = null,
      } = body;

      // Accountable identity is strictly server-derived; client actor_type/actor_id are ignored.
      const { data, error } = await supabase.rpc("submit_foundation_work_item_secure", {
        p_actor_type: "studio",
        p_actor_id: user.id,
        p_scope_type: scope_type,
        p_scope_id: scope_id,
        p_entity_type: entity_type,
        p_entity_id: entity_id,
        p_operation: operation,
        p_proposed_value: proposed_value,
        p_idempotency_key: idempotency_key,
        p_correlation_id: correlation_id,
      });

      if (error) {
        return new Response(
          JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
        return new Response(
          JSON.stringify(data),
          { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify(data),
        { status: data.success ? 200 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 1B. ROUTE: POST /portfolio/submit (WP-14B2 Authenticated Partner Portfolio Submission)
    if (pathname.endsWith("/portfolio/submit") && req.method === "POST") {
      // MANDATORY CORRECTION 1: Require x-partner-session header credential
      const rawPartnerToken = req.headers.get("x-partner-session");
      if (!rawPartnerToken || !rawPartnerToken.trim()) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "UNAUTHORIZED",
            message: "Missing x-partner-session header credential.",
          }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const tokenHash = await sha256Hex(rawPartnerToken.trim());

      // Validate partner session via existing server-side RPC contract
      const { data: sessionData, error: sessionErr } = await supabase.rpc("validate_partner_session", {
        p_token_hash: tokenHash,
      });

      if (sessionErr || !sessionData || !sessionData.valid) {
        return new Response(
          JSON.stringify({
            success: false,
            error: sessionData?.error_code || "UNAUTHORIZED",
            message: sessionData?.message || "Invalid or expired partner session.",
          }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Server-derived authenticated partner ID
      const partnerId = sessionData.partner_id;

      const body = await req.json().catch(() => ({}));
      const {
        portfolio_data,
        idempotency_key = null,
        correlation_id = null,
      } = body;

      // Note: Body parameters partner_id, submitted_by, actor_id, role, or reviewer identity are strictly IGNORED.
      const { data, error } = await supabase.rpc("submit_partner_portfolio_work_item_secure", {
        p_partner_id: partnerId,
        p_portfolio_data: portfolio_data,
        p_idempotency_key: idempotency_key,
        p_correlation_id: correlation_id,
      });

      if (error) {
        return new Response(
          JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
        return new Response(
          JSON.stringify(data),
          { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify(data),
        { status: data.success ? 200 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 1B2. ROUTE: POST /proposals/submit (Authenticated Partner Recommendation / Package Proposal Submission)
    if (pathname.endsWith("/proposals/submit") && req.method === "POST") {
      const rawPartnerToken = req.headers.get("x-partner-session");
      if (!rawPartnerToken || !rawPartnerToken.trim()) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "UNAUTHORIZED",
            message: "Missing x-partner-session header credential.",
          }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const tokenHash = await sha256Hex(rawPartnerToken.trim());
      const { data: sessionData, error: sessionErr } = await supabase.rpc("validate_partner_session", {
        p_token_hash: tokenHash,
      });

      if (sessionErr || !sessionData || !sessionData.valid) {
        return new Response(
          JSON.stringify({
            success: false,
            error: sessionData?.error_code || "UNAUTHORIZED",
            message: sessionData?.message || "Invalid or expired partner session.",
          }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Server-derived authenticated partner ID (any client-supplied partner_id is strictly ignored)
      const partnerId = sessionData.partner_id;
      const contentLengthHeader = Number(req.headers.get("content-length") || "0");
      if (Number.isFinite(contentLengthHeader) && contentLengthHeader > 5 * 1024 * 1024) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "PAYLOAD_TOO_LARGE",
            message: "Proposal request exceeds maximum allowed size of 5MB.",
          }),
          { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const rawBodyText = await req.text();
      if (new TextEncoder().encode(rawBodyText).length > 5 * 1024 * 1024) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "PAYLOAD_TOO_LARGE",
            message: "Proposal request exceeds maximum allowed size of 5MB.",
          }),
          { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      let body: Record<string, unknown> = {};
      try {
        body = rawBodyText ? JSON.parse(rawBodyText) : {};
      } catch {
        return new Response(
          JSON.stringify({
            success: false,
            error: "INVALID_JSON",
            message: "Proposal request body must be valid JSON.",
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const {
        proposal_type = "NEW_RECOMMENDATION",
        proposed_rec_payload = null,
        rationale = null,
      } = body;

      const { data, error } = await supabase.rpc("submit_partner_recommendation_proposal_secure", {
        p_partner_id: partnerId,
        p_proposal_type: proposal_type,
        p_proposed_payload: proposed_rec_payload,
        p_rationale: rationale,
      });

      if (error) {
        return new Response(
          JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const status = data?.success
        ? 200
        : data?.error === "RATE_LIMIT_EXCEEDED"
        ? 429
        : data?.error === "UNAUTHORIZED"
        ? 401
        : 400;

      return new Response(
        JSON.stringify(data),
        { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 1C. ROUTES: POST /recommendations/* (WP-14B3 Recommendation Workflow Submissions)
    if (pathname.includes("/recommendations/")) {
      const authHeader = req.headers.get("Authorization") || "";
      if (!authHeader.startsWith("Bearer ")) {
        return new Response(
          JSON.stringify({ success: false, error: "UNAUTHORIZED", message: "Missing or invalid authorization header." }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const token = authHeader.substring(7).trim();
      const { data: { user }, error: userErr } = await supabase.auth.getUser(token);

      if (userErr || !user) {
        return new Response(
          JSON.stringify({ success: false, error: "UNAUTHORIZED", message: "Invalid access token." }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const userRole = user.app_metadata?.role;
      if (!userRole || !ALLOWED_STUDIO_ROLES.has(userRole)) {
        return new Response(
          JSON.stringify({ success: false, error: "FORBIDDEN", message: "Insufficient permissions for recommendation operations." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // POST /recommendations/reserve-draft (WP-14C5D1 Durable Draft Reservation)
      if (pathname.endsWith("/recommendations/reserve-draft") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const {
          destination_id,
          idempotency_key = null,
          correlation_id = null,
        } = body;

        const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!destination_id || typeof destination_id !== "string" || !destination_id.trim()) {
          return new Response(
            JSON.stringify({ success: false, error: "INVALID_REQUEST", message: "destination_id is mandatory for draft reservation." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (!UUID_REGEX.test(destination_id.trim())) {
          return new Response(
            JSON.stringify({ success: false, error: "INVALID_DESTINATION", message: "destination_id must be a valid canonical UUID." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const effectiveIdempotencyKey = (idempotency_key && typeof idempotency_key === "string" && idempotency_key.trim())
          ? idempotency_key.trim()
          : `reserve_${destination_id.trim()}_${user.id}`;

        const effectiveCorrelationId = (correlation_id && UUID_REGEX.test(correlation_id))
          ? correlation_id
          : crypto.randomUUID();

        const { data, error } = await supabase.rpc("reserve_recommendation_draft_secure", {
          p_destination_id: destination_id.trim(),
          p_reserved_by: user.id,
          p_idempotency_key: effectiveIdempotencyKey,
          p_correlation_id: effectiveCorrelationId,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
          return new Response(
            JSON.stringify(data),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify(data),
          { status: data?.success ? 200 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // POST /recommendations/abandon-draft (WP-14C5D1 Abandon Draft Reservation)
      if (pathname.endsWith("/recommendations/abandon-draft") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const { reserved_recommendation_id, reason = null } = body;

        const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!reserved_recommendation_id || typeof reserved_recommendation_id !== "string" || !UUID_REGEX.test(reserved_recommendation_id.trim())) {
          return new Response(
            JSON.stringify({ success: false, error: "INVALID_REQUEST", message: "reserved_recommendation_id must be a valid UUID." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const { data, error } = await supabase.rpc("abandon_recommendation_draft_secure", {
          p_reserved_recommendation_id: reserved_recommendation_id.trim(),
          p_reserved_by: user.id,
          p_reason: reason,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify(data),
          { status: data?.success ? 200 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // POST /recommendations/submit
      if (pathname.endsWith("/recommendations/submit") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const {
          destination_id,
          proposed_recommendation = body.recommendation_data || body.proposed_recommendation || {},
          idempotency_key = null,
          correlation_id = null,
          reserved_recommendation_id = body.reserved_recommendation_id || proposed_recommendation?.reserved_recommendation_id || proposed_recommendation?.id || null,
        } = body;

        const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!destination_id || typeof destination_id !== "string" || !destination_id.trim()) {
          return new Response(
            JSON.stringify({ success: false, error: "INVALID_REQUEST", message: "destination_id is mandatory for recommendation submission." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (!UUID_REGEX.test(destination_id.trim())) {
          return new Response(
            JSON.stringify({ success: false, error: "INVALID_DESTINATION", message: "destination_id must be a valid canonical UUID." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const { data, error } = await supabase.rpc("submit_recommendation_create_secure", {
          p_author_id: user.id,
          p_destination_id: destination_id.trim(),
          p_proposed_recommendation: proposed_recommendation,
          p_idempotency_key: idempotency_key,
          p_correlation_id: correlation_id,
          p_reserved_recommendation_id: reserved_recommendation_id,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
          return new Response(
            JSON.stringify(data),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify(data),
          { status: data?.success ? 200 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // POST /recommendations/amend
      if (pathname.endsWith("/recommendations/amend") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const {
          recommendation_id,
          proposed_changes = body.proposed_changes || body.changes || {},
          base_content_version = 1,
          idempotency_key = null,
          correlation_id = null,
        } = body;

        if (!recommendation_id) {
          return new Response(
            JSON.stringify({ success: false, error: "INVALID_REQUEST", message: "recommendation_id is required for amendment." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const { data, error } = await supabase.rpc("submit_recommendation_amend_secure", {
          p_author_id: user.id,
          p_recommendation_id: recommendation_id,
          p_proposed_changes: proposed_changes,
          p_base_content_version: base_content_version,
          p_idempotency_key: idempotency_key,
          p_correlation_id: correlation_id,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
          return new Response(
            JSON.stringify(data),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        let status = 200;
        if (!data.success) {
          if (data.error === "RECOMMENDATION_NOT_FOUND") {
            status = 404;
          } else if (data.error === "VERSION_CONFLICT") {
            status = 409;
          } else {
            status = 400;
          }
        }

        return new Response(
          JSON.stringify(data),
          { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // POST /recommendations/retire
      if (pathname.endsWith("/recommendations/retire") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const {
          recommendation_id,
          retirement_reason = null,
          idempotency_key = null,
          correlation_id = null,
        } = body;

        if (!recommendation_id || !retirement_reason) {
          return new Response(
            JSON.stringify({ success: false, error: "INVALID_REQUEST", message: "recommendation_id and mandatory retirement_reason are required." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const { data, error } = await supabase.rpc("submit_recommendation_retire_secure", {
          p_author_id: user.id,
          p_recommendation_id: recommendation_id,
          p_retirement_reason: retirement_reason,
          p_idempotency_key: idempotency_key,
          p_correlation_id: correlation_id,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
          return new Response(
            JSON.stringify(data),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify(data),
          { status: data.success ? 200 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // POST /recommendations/media/authorize-upload (WP-14C5C Upload Authorization)
      if (pathname.endsWith("/recommendations/media/authorize-upload") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const {
          destination_id,
          reserved_recommendation_id,
          mime_type,
          file_size_bytes,
          original_filename = null,
          work_item_id = null,
          replacement_asset_id = null,
          idempotency_key = null,
          correlation_id = null,
        } = body;

        const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (
          !reserved_recommendation_id ||
          typeof reserved_recommendation_id !== "string" ||
          !reserved_recommendation_id.trim() ||
          !UUID_REGEX.test(reserved_recommendation_id.trim())
        ) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "INVALID_RESERVATION_ID",
              message: "reserved_recommendation_id must be a valid UUID",
            }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const normReservedRecId = reserved_recommendation_id.trim();

        // Defensively normalize optional UUID inputs
        const normWorkItemId =
          typeof work_item_id === "string" && work_item_id.trim() && UUID_REGEX.test(work_item_id.trim())
            ? work_item_id.trim()
            : null;

        const normReplacementAssetId =
          typeof replacement_asset_id === "string" && replacement_asset_id.trim() && UUID_REGEX.test(replacement_asset_id.trim())
            ? replacement_asset_id.trim()
            : null;

        const normCorrelationId =
          typeof correlation_id === "string" && correlation_id.trim() && UUID_REGEX.test(correlation_id.trim())
            ? correlation_id.trim()
            : null;

        const { data: resRow } = await supabase
          .from("recommendation_draft_reservations")
          .select("id, status, reserved_by, destination_id")
          .eq("reserved_recommendation_id", normReservedRecId)
          .maybeSingle();

        if (resRow && (resRow.status !== "active" || resRow.reserved_by !== user.id || resRow.destination_id !== destination_id)) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "MEDIA_AUTHORIZATION_INVALID",
              message: "Draft reservation is inactive or actor/destination mismatched."
            }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const { data, error } = await supabase.rpc("issue_recommendation_media_upload_authorization_secure", {
          p_author_id: user.id,
          p_destination_id: destination_id,
          p_reserved_recommendation_id: normReservedRecId,
          p_mime_type: mime_type,
          p_file_size_bytes: file_size_bytes,
          p_original_filename: original_filename,
          p_work_item_id: normWorkItemId,
          p_replacement_asset_id: normReplacementAssetId,
          p_idempotency_key: idempotency_key,
          p_correlation_id: normCorrelationId,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
          return new Response(
            JSON.stringify(data),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.success && data.object_path) {
          const { data: signedData, error: signedErr } = await supabase.storage
            .from("recommendation-media")
            .createSignedUploadUrl(data.object_path);

          if (signedErr) {
            return new Response(
              JSON.stringify({ success: false, error: "STORAGE_AUTHORIZATION_FAILED", message: signedErr.message }),
              { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }

          let expiresAtIso: string;
          if (data.expires_at) {
            const rawStr = String(data.expires_at).trim();
            if (rawStr.includes("T")) {
              expiresAtIso = (!rawStr.endsWith("Z") && !rawStr.includes("+")) ? rawStr + "Z" : rawStr;
            } else if (rawStr.includes(" ")) {
              expiresAtIso = rawStr.replace(" ", "T") + "Z";
            } else {
              expiresAtIso = new Date(data.expires_at).toISOString();
            }
          } else {
            expiresAtIso = new Date(Date.now() + 15 * 60 * 1000).toISOString();
          }

          return new Response(
            JSON.stringify({
              ...data,
              bucket: data.bucket || "recommendation-media",
              allowed_mime_type: data.allowed_mime_type || mime_type,
              maximum_size_bytes: data.maximum_size_bytes || 5242880,
              expires_at: expiresAtIso,
              signed_upload_url: signedData?.signedUrl,
              token: signedData?.token,
              path: signedData?.path || data.object_path,
              object_path: data.object_path,
            }),
            { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify(data),
          { status: data?.success ? 200 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // POST /recommendations/media/confirm-upload
      if (pathname.endsWith("/recommendations/media/confirm-upload") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const { asset_id, correlation_id = null } = body;

        if (!asset_id) {
          return new Response(
            JSON.stringify({ success: false, error: "INVALID_ARGUMENTS", message: "asset_id parameter is required." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // 1. Load authoritative asset record from DB
        const { data: asset, error: fetchError } = await supabase
          .from("recommendation_media_assets")
          .select("id, bucket_name, object_path, mime_type, file_size_bytes, status")
          .eq("id", asset_id)
          .maybeSingle();

        if (fetchError) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: fetchError.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (!asset) {
          return new Response(
            JSON.stringify({ success: false, error: "ASSET_NOT_FOUND", message: "Recommendation media asset record not found." }),
            { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (asset.status !== "authorized") {
          return new Response(
            JSON.stringify({ success: false, error: "INVALID_STATE_TRANSITION", message: "Asset is not in authorized status." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // 2. Verify Storage Object Existence and Metadata in Supabase Storage
        const folderPath = asset.object_path.substring(0, asset.object_path.lastIndexOf("/"));
        const fileName = asset.object_path.substring(asset.object_path.lastIndexOf("/") + 1);

        const { data: fileList, error: storageErr } = await supabase.storage
          .from(asset.bucket_name)
          .list(folderPath, { search: fileName });

        if (storageErr) {
          return new Response(
            JSON.stringify({ success: false, error: "STORAGE_ERROR", message: storageErr.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const matchingFile = fileList?.find((f) => f.name === fileName);

        if (!matchingFile) {
          return new Response(
            JSON.stringify({ success: false, error: "UPLOAD_OBJECT_NOT_FOUND", message: "Object does not exist in storage." }),
            { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const actualSize = matchingFile.metadata?.size ?? (matchingFile as { size?: number }).size;
        const actualMime = matchingFile.metadata?.mimetype ?? (matchingFile as { mimetype?: string }).mimetype;

        if (actualSize !== undefined && actualSize !== null) {
          const sizeDiff = Math.abs(Number(actualSize) - Number(asset.file_size_bytes));
          if (sizeDiff > 1024 || Number(actualSize) > 5242880) {
            return new Response(
              JSON.stringify({ success: false, error: "UPLOAD_METADATA_MISMATCH", message: "Uploaded object size conflicts with authorized asset record." }),
              { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
        }

        if (actualMime && actualMime !== asset.mime_type) {
          return new Response(
            JSON.stringify({ success: false, error: "UPLOAD_METADATA_MISMATCH", message: "Uploaded object mime type conflicts with authorized asset record." }),
            { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // 3. State-Transition RPC Call
        const { data, error } = await supabase.rpc("confirm_recommendation_media_upload_secure", {
          p_author_id: user.id,
          p_asset_id: asset_id,
          p_correlation_id: correlation_id,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
          return new Response(
            JSON.stringify(data),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify(data),
          { status: data?.success ? 200 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // POST /recommendations/media/update-metadata
      if (pathname.endsWith("/recommendations/media/update-metadata") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const {
          asset_id,
          alt_text = {},
          provenance_source = null,
          acquisition_method = null,
          licence_type = null,
          attribution_required = false,
          attribution_text = null,
          creator_name = null,
          source_url = null,
          correlation_id = null,
        } = body;

        const { data, error } = await supabase.rpc("update_recommendation_media_metadata_secure", {
          p_author_id: user.id,
          p_asset_id: asset_id,
          p_alt_text: alt_text,
          p_provenance_source: provenance_source,
          p_acquisition_method: acquisition_method,
          p_licence_type: licence_type,
          p_attribution_required: attribution_required,
          p_attribution_text: attribution_text,
          p_creator_name: creator_name,
          p_source_url: source_url,
          p_correlation_id: correlation_id,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
          return new Response(
            JSON.stringify(data),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify(data),
          { status: data?.success ? 200 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // POST /recommendations/media/verify
      if (pathname.endsWith("/recommendations/media/verify") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const { asset_id, correlation_id = null } = body;

        const { data, error } = await supabase.rpc("verify_recommendation_media_asset_secure", {
          p_author_id: user.id,
          p_asset_id: asset_id,
          p_correlation_id: correlation_id,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
          return new Response(
            JSON.stringify(data),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify(data),
          { status: data?.success ? 200 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // POST /recommendations/media/attach
      if (pathname.endsWith("/recommendations/media/attach") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const { asset_id, work_item_id = null, correlation_id = null } = body;

        const { data, error } = await supabase.rpc("attach_recommendation_media_asset_secure", {
          p_author_id: user.id,
          p_asset_id: asset_id,
          p_work_item_id: work_item_id,
          p_correlation_id: correlation_id,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
          return new Response(
            JSON.stringify(data),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify(data),
          { status: data?.success ? 200 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // POST /recommendations/media/abandon
      if (pathname.endsWith("/recommendations/media/abandon") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const { asset_id, reason = null, correlation_id = null } = body;

        const { data, error } = await supabase.rpc("abandon_recommendation_media_asset_secure", {
          p_author_id: user.id,
          p_asset_id: asset_id,
          p_reason: reason,
          p_correlation_id: correlation_id,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
          return new Response(
            JSON.stringify(data),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify(data),
          { status: data?.success ? 200 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // 2. ADMIN AUTHENTICATION GUARD FOR /admin/*
    if (pathname.includes("/admin/")) {
      if (req.headers.has("x-partner-session")) {
        return new Response(
          JSON.stringify({ success: false, error: "FORBIDDEN", message: "Partner sessions cannot access Studio admin routes." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const authHeader = req.headers.get("Authorization") || "";
      if (!authHeader.startsWith("Bearer ")) {
        return new Response(
          JSON.stringify({ success: false, error: "UNAUTHORIZED", message: "Missing or invalid authorization header." }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const token = authHeader.substring(7).trim();
      const { data: { user }, error: userErr } = await supabase.auth.getUser(token);

      if (userErr || !user) {
        return new Response(
          JSON.stringify({ success: false, error: "UNAUTHORIZED", message: "Invalid access token." }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const operatorAuth = await resolveStudioOperatorAuthority(supabase, user.id);
      if (!operatorAuth.authenticated || !operatorAuth.isActiveAccount || (!operatorAuth.isSuperAdmin && operatorAuth.grants.length === 0)) {
        return new Response(
          JSON.stringify({ success: false, error: "FORBIDDEN", message: "Active Studio country grant or Super Admin authority is required." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // ROUTE: GET /admin/queue (WP-14B1 Foundation Queue Route)
      if (pathname.endsWith("/admin/queue") && req.method === "GET") {
        const review_status = url.searchParams.get("review_status") || null;
        const limit = parseInt(url.searchParams.get("limit") || "50", 10);
        const offset = parseInt(url.searchParams.get("offset") || "0", 10);

        const { data, error } = await supabase.rpc("get_editorial_work_items_queue_secure", {
          p_review_status: review_status,
          p_limit: limit,
          p_offset: offset,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
          return new Response(
            JSON.stringify(data),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (!operatorAuth.isSuperAdmin && data && Array.isArray(data.items)) {
          const filteredItems: any[] = [];
          for (const item of data.items) {
            const itemCountry = await resolveWorkItemCountry(supabase, item);
            const requiredRoles = item?.handler_key === "partner.portfolio.submission"
              ? ["partner_manager"]
              : ["editorial_lead", "curator", "release_manager"];
            if (hasCountryRole(operatorAuth, itemCountry, requiredRoles)) {
              filteredItems.push(item);
            }
          }
          data.items = filteredItems;
          if (typeof data.count === "number") data.count = filteredItems.length;
        }

        return new Response(
          JSON.stringify(data),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // ROUTE: GET /admin/work-item (WP-14B1 Foundation Detail Route)
      if (pathname.endsWith("/admin/work-item") && req.method === "GET") {
        const work_item_id = url.searchParams.get("id");
        if (!work_item_id) {
          return new Response(
            JSON.stringify({ success: false, error: "INVALID_REQUEST", message: "Work item ID is required." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const { data, error } = await supabase.rpc("get_editorial_work_item_detail_secure", {
          p_work_item_id: work_item_id,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
          return new Response(
            JSON.stringify(data),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (!operatorAuth.isSuperAdmin && data?.success) {
          const itemObj = data.work_item || data.item || data;
          const itemCountry = await resolveWorkItemCountry(supabase, itemObj);
          const requiredRoles = itemObj?.handler_key === "partner.portfolio.submission"
            ? ["partner_manager"]
            : ["editorial_lead", "curator", "release_manager"];
          if (!hasCountryRole(operatorAuth, itemCountry, requiredRoles)) {
            return new Response(
              JSON.stringify({ success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "Work item belongs to a country or capability outside your assigned Studio scope." }),
              { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
        }

        return new Response(
          JSON.stringify(data),
          { status: data.success ? 200 : 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // ROUTE: POST /admin/portfolio/override-match (WP-14B2 Match Override)
      if (pathname.endsWith("/admin/portfolio/override-match") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const {
          matching_id,
          new_score,
          new_confidence = new_score,
          override_reason,
        } = body;

        if (!matching_id || new_score === undefined || !override_reason) {
          return new Response(
            JSON.stringify({ success: false, error: "INVALID_REQUEST", message: "matching_id, new_score, and override_reason are required." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (!operatorAuth.isSuperAdmin) {
          const { data: matchRow } = await supabase
            .from("partner_matching_results")
            .select("partner_id")
            .eq("id", matching_id)
            .maybeSingle();
          const { data: partnerRow } = matchRow?.partner_id
            ? await supabase.from("partners").select("country_code").eq("id", matchRow.partner_id).maybeSingle()
            : { data: null };
          const targetCountry = partnerRow?.country_code ? String(partnerRow.country_code).trim().toUpperCase() : null;
          if (!hasCountryRole(operatorAuth, targetCountry, ["partner_manager"])) {
            return new Response(
              JSON.stringify({ success: false, error: "FORBIDDEN", message: "Super Admin or country-scoped Partner Manager authority is required for portfolio matching overrides." }),
              { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
        }

        const { data, error } = await supabase.rpc("override_partner_matching_secure", {
          p_matching_id: matching_id,
          p_reviewer_id: user.id,
          p_new_score: new_score,
          p_new_confidence: new_confidence,
          p_override_reason: override_reason,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
          return new Response(
            JSON.stringify(data),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify(data),
          { status: data.success ? 200 : 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // ROUTE: POST /admin/action (WP-14B1 Foundation Action & WP-14B2 Portfolio Approval Dispatcher)
      if (pathname.endsWith("/admin/action") && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const { work_item_id, action, reviewer_note = null, expected_version = null } = body;

        if (!work_item_id || !action) {
          return new Response(
            JSON.stringify({ success: false, error: "INVALID_REQUEST", message: "work_item_id and action are required." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const { data: actionItem } = await supabase
          .from("editorial_work_items")
          .select("id, handler_key, scope_type, scope_id, entity_type, entity_id, proposed_value")
          .eq("id", work_item_id)
          .maybeSingle();

        if (!operatorAuth.isSuperAdmin) {
          const itemCountry = await resolveWorkItemCountry(supabase, actionItem);
          const normalizedAction = String(action || "").trim().toLowerCase();
          if (actionItem?.handler_key === "partner.portfolio.submission") {
            if (!hasCountryRole(operatorAuth, itemCountry, ["partner_manager"])) {
              return new Response(
                JSON.stringify({ success: false, error: "FORBIDDEN", message: "Super Admin or country-scoped Partner Manager authority is required for partner portfolio actions." }),
                { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
          } else if (normalizedAction === "publish") {
            if (!canPublishCountry(operatorAuth, itemCountry)) {
              return new Response(
                JSON.stringify({ success: false, error: "PUBLISH_FORBIDDEN", message: "Publication requires authorised Editorial Lead or Release Manager with both country publication controls enabled, or global Super Admin." }),
                { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
          } else if (["approve", "reject", "request_changes"].includes(normalizedAction)) {
            if (!hasCountryRole(operatorAuth, itemCountry, ["editorial_lead"])) {
              return new Response(
                JSON.stringify({ success: false, error: "FORBIDDEN", message: "Country-scoped Editorial Lead or Super Admin authority is required for editorial decisions." }),
                { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
          } else {
            if (!hasCountryRole(operatorAuth, itemCountry, ["editorial_lead", "curator"])) {
              return new Response(
                JSON.stringify({ success: false, error: "FORBIDDEN", message: "Country-scoped Editorial Lead or Curator authority is required." }),
                { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
          }
        }

        // Check if work item uses partner.portfolio.submission handler when approving
        if (action === "approve") {
          const itemData = actionItem;

          if (itemData?.handler_key === "partner.portfolio.submission") {
            const { data, error } = await supabase.rpc("approve_partner_portfolio_work_item_secure", {
              p_work_item_id: work_item_id,
              p_reviewer_id: user.id,
              p_reviewer_note: reviewer_note,
              p_expected_version: expected_version,
            });

            if (error) {
              return new Response(
                JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
                { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }

            if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
              return new Response(
                JSON.stringify(data),
                { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }

            let status = 200;
            if (!data.success) {
              if (data.error === "VERSION_CONFLICT" || data.error === "INVALID_STATE_TRANSITION") {
                status = 409;
              } else if (data.error === "WORK_ITEM_NOT_FOUND") {
                status = 404;
              } else {
                status = 400;
              }
            }

            return new Response(
              JSON.stringify(data),
              { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          } else if (
            itemData?.handler_key === "recommendation.create" ||
            itemData?.handler_key === "recommendation.amend" ||
            itemData?.handler_key === "recommendation.retire"
          ) {
            const { data, error } = await supabase.rpc("approve_recommendation_work_item_secure", {
              p_work_item_id: work_item_id,
              p_reviewer_id: user.id,
              p_reviewer_note: reviewer_note,
              p_expected_version: expected_version,
            });

            if (error) {
              return new Response(
                JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
                { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }

            if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
              return new Response(
                JSON.stringify(data),
                { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }

            let status = 200;
            if (!data.success) {
              if (data.error === "VERSION_CONFLICT" || data.error === "INVALID_STATE_TRANSITION") {
                status = 409;
              } else if (data.error === "WORK_ITEM_NOT_FOUND" || data.error === "SNAPSHOT_NOT_FOUND") {
                status = 404;
              } else {
                status = 400;
              }
            }

            return new Response(
              JSON.stringify(data),
              { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
        }

        const { data, error } = await supabase.rpc("review_editorial_work_item_secure", {
          p_work_item_id: work_item_id,
          p_reviewer_id: user.id,
          p_action: action,
          p_reviewer_note: reviewer_note,
          p_expected_version: expected_version,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (data && data.error === "WORKFLOW_ENGINE_DISABLED") {
          return new Response(
            JSON.stringify(data),
            { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        let status = 200;
        if (!data.success) {
          if (data.error === "VERSION_CONFLICT" || data.error === "INVALID_STATE_TRANSITION") {
            status = 409;
          } else if (data.error === "WORK_ITEM_NOT_FOUND") {
            status = 404;
          } else {
            status = 400;
          }
        }

        return new Response(
          JSON.stringify(data),
          { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // ROUTE: GET /admin/proposals (F6 Read: Super Admin / country editorial_lead & curator via user-scoped JWT forwarding)
      if (pathname.endsWith("/admin/proposals") && req.method === "GET") {
        if (!operatorAuth.isSuperAdmin && !operatorAuth.grants.some((g) => g.assigned_role === "editorial_lead" || g.assigned_role === "curator")) {
          return new Response(
            JSON.stringify({ success: false, error: "FORBIDDEN", message: "Editorial Lead, Curator (assigned country), or Super Admin authority is required." }),
            { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const review_state = url.searchParams.get("review_state") || "all";
        const limit = parseInt(url.searchParams.get("limit") || "100", 10);

        const userSupabase = createUserScopedClient(supabaseUrl, token);
        const { data, error } = await userSupabase.rpc("fetch_authoritative_partner_proposals_secure", {
          p_review_state: review_state,
          p_limit: Number.isFinite(limit) ? limit : 100,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const statusCode = data?.success ? 200 : (data?.error === "FORBIDDEN" ? 403 : 400);
        return new Response(
          JSON.stringify(data),
          { status: statusCode, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // ROUTE: POST /admin/proposals/decide (F6 Decision: Super Admin / country editorial_lead ONLY via user-scoped JWT forwarding)
      if (pathname.endsWith("/admin/proposals/decide") && req.method === "POST") {
        if (!operatorAuth.isSuperAdmin && !operatorAuth.grants.some((g) => g.assigned_role === "editorial_lead")) {
          return new Response(
            JSON.stringify({ success: false, error: "FORBIDDEN", message: "Editorial Lead (assigned country) or Super Admin authority is required for proposal decisions." }),
            { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const body = await req.json().catch(() => ({}));
        const {
          proposal_id,
          decision,
          note = null,
          expected_revision = 1,
          approved_image_url = null,
        } = body;

        if (!proposal_id || !decision) {
          return new Response(
            JSON.stringify({ success: false, error: "INVALID_REQUEST", message: "proposal_id and decision are required." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const userSupabase = createUserScopedClient(supabaseUrl, token);
        const { data, error } = await userSupabase.rpc("curator_decide_proposal_secure", {
          p_proposal_id: proposal_id,
          p_decision: decision,
          p_note: note,
          p_expected_revision: expected_revision,
          p_approved_image_url: approved_image_url,
          p_actor_id: user.id,
        });

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: "DATABASE_ERROR", message: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        let status = 200;
        if (!data?.success) {
          if (data?.error === "CONCURRENCY_CONFLICT") status = 409;
          else if (data?.error === "NOT_FOUND") status = 404;
          else if (data?.error === "FORBIDDEN") status = 403;
          else status = 400;
        }

        return new Response(
          JSON.stringify(data),
          { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    return new Response(
      JSON.stringify({ success: false, error: "NOT_FOUND", message: `Route '${pathname}' not found.` }),
      { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: "SERVER_ERROR", message: err.message || "Internal server error." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
