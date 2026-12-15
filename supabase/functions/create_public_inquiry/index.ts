// IDEMO PARTNER ROUTING ENGINE - PHASE 2: INQUIRY PIPELINE EDGE FUNCTION
// Target Platform: Supabase Edge Functions (Deno Runtime)
// Version: v1.1.0 (Phase 2 Implementation)
// Language: TypeScript (Deno)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
  // 1. Handle CORS Preflight Options Request
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // 2. Read and parse incoming payload
    let body: any = {};
    try {
      body = await req.json();
    } catch {
      return new Response(
        JSON.stringify({ error: "Missing or invalid required inquiry fields" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const {
      recommendation_id,
      made_in_serbia_offer_id,
      partner_privilege_id,
      party_size,
      visitor_notes,
      preferred_language_id,
      preferred_language_code,
      service_area_id,
      requested_start_at,
      requested_end_at,
      visitor_name,
      email,
      phone_number,
      consent_text_version,
      consent_purpose,
      consent_channel,
      required_capability_ids,
      client_request_id,
    } = body || {};

    // 3. Pre-RPC Validation
    const isNonEmptyString = (val: any): boolean =>
      typeof val === "string" && val.trim().length > 0;
    const UUID_RE =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    const hasMadeInSerbiaOffer = isNonEmptyString(made_in_serbia_offer_id);
    const hasPartnerPrivilege = isNonEmptyString(partner_privilege_id);
    if (hasMadeInSerbiaOffer && hasPartnerPrivilege) {
      return new Response(
        JSON.stringify({ error: "Cannot combine made_in_serbia_offer_id and partner_privilege_id" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }
    if (hasMadeInSerbiaOffer && !UUID_RE.test(String(made_in_serbia_offer_id).trim())) {
      return new Response(
        JSON.stringify({ error: "Invalid made_in_serbia_offer_id format" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }
    if (hasPartnerPrivilege && !UUID_RE.test(String(partner_privilege_id).trim())) {
      return new Response(
        JSON.stringify({ error: "Invalid partner_privilege_id format" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const normalizedPartySize =
      party_size !== undefined && party_size !== null && party_size !== ""
        ? Number(party_size)
        : null;
    if (
      normalizedPartySize !== null &&
      (!Number.isInteger(normalizedPartySize) ||
        normalizedPartySize < 1 ||
        normalizedPartySize > 50)
    ) {
      return new Response(
        JSON.stringify({ error: "Invalid party_size (must be between 1 and 50)" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const hasValidEmailOrPhone =
      isNonEmptyString(email) || isNonEmptyString(phone_number);

    const hasServiceAreaId = isNonEmptyString(service_area_id);
    if (hasServiceAreaId && !UUID_RE.test(String(service_area_id).trim())) {
      return new Response(
        JSON.stringify({ error: "Invalid service_area_id format" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Tour inquiries require recommendation_id (backend resolves authoritative service_area_id if omitted by older cached cards);
    // Made-in-Country tastings require made_in_serbia_offer_id;
    // All-country Partner Private Openings require partner_privilege_id (recommendation_id optional for off-catalogue associate venues).
    const hasRecommendationId = isNonEmptyString(recommendation_id);
    const hasValidTarget = hasMadeInSerbiaOffer || hasPartnerPrivilege || hasRecommendationId;
    const hasValidServiceArea = hasServiceAreaId || hasRecommendationId;

    const hasPreferredLanguageId = isNonEmptyString(preferred_language_id);
    const hasPreferredLanguageCode = isNonEmptyString(preferred_language_code);
    if (hasPreferredLanguageId && !UUID_RE.test(String(preferred_language_id).trim())) {
      return new Response(
        JSON.stringify({ error: "Invalid preferred_language_id format" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const isValidInput =
      hasValidTarget &&
      isNonEmptyString(visitor_notes) &&
      (hasPreferredLanguageId || hasPreferredLanguageCode) &&
      hasValidServiceArea &&
      isNonEmptyString(requested_start_at) &&
      isNonEmptyString(requested_end_at) &&
      isNonEmptyString(visitor_name) &&
      hasValidEmailOrPhone &&
      isNonEmptyString(consent_text_version) &&
      isNonEmptyString(consent_purpose) &&
      isNonEmptyString(consent_channel);

    if (!isValidInput) {
      return new Response(
        JSON.stringify({ error: "Missing or invalid required inquiry fields" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // 4. Initialize Supabase Client with environment keys
    // Edge functions are injected with SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
    // Using service role key is appropriate because create_public_inquiry relies on privileged table inserts.
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Missing Supabase configuration environment variables.");
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // 5. Extract active user ID if caller is authenticated
    let callerUserId: string | null = null;
    const authHeader = req.headers.get("Authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.substring(7);
      const { data: { user }, error } = await supabase.auth.getUser(token);
      if (!error && user) {
        callerUserId = user.id;
      }
    }

    // 6. Invoke the atomic create_public_inquiry PL/pgSQL RPC
    const normalizedEmail = isNonEmptyString(email) ? email : null;
    const normalizedPhone = isNonEmptyString(phone_number) ? phone_number : null;
    const normalizedCapabilityIds = Array.isArray(required_capability_ids)
      ? required_capability_ids
      : null;

    // Stage 1B: Resolve canonical preferred_language_id when caller passes preferred_language_code.
    // Strictly rejects unknown codes and NEVER infers spoken English from legacy 'en-test'.
    let resolvedPreferredLanguageId: string | null = hasPreferredLanguageId
      ? String(preferred_language_id).trim()
      : null;

    if (!resolvedPreferredLanguageId && hasPreferredLanguageCode) {
      const cleanCode = String(preferred_language_code).trim().toLowerCase();
      if (cleanCode === "en-test") {
        return new Response(
          JSON.stringify({ error: "Unsupported legacy language code" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      const { data: langRow, error: langLookupErr } = await supabase
        .from("languages")
        .select("id, code")
        .ilike("code", cleanCode)
        .maybeSingle();

      if (langLookupErr || !langRow?.id) {
        return new Response(
          JSON.stringify({ error: `Requested service language '${cleanCode}' is not configured.` }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      resolvedPreferredLanguageId = String(langRow.id);
    }

    const rpcParams: Record<string, unknown> = {
      p_recommendation_id: hasRecommendationId ? String(recommendation_id).trim() : null,
      p_visitor_notes: visitor_notes,
      p_preferred_language_id: resolvedPreferredLanguageId,
      p_service_area_id: hasServiceAreaId ? String(service_area_id).trim() : null,
      p_requested_start_at: requested_start_at,
      p_requested_end_at: requested_end_at,
      p_visitor_name: visitor_name,
      p_email: normalizedEmail,
      p_phone_number: normalizedPhone,
      p_consent_text_version: consent_text_version,
      p_consent_purpose: consent_purpose,
      p_consent_channel: consent_channel,
      p_required_capability_ids: normalizedCapabilityIds,
      p_visitor_auth_user_id: callerUserId,
      p_client_request_id: isNonEmptyString(client_request_id) ? client_request_id : null,
    };
    if (hasMadeInSerbiaOffer) {
      rpcParams.p_made_in_serbia_offer_id = String(made_in_serbia_offer_id).trim();
    }
    if (hasPartnerPrivilege) {
      rpcParams.p_partner_privilege_id = String(partner_privilege_id).trim();
    }
    if (normalizedPartySize !== null) {
      rpcParams.p_party_size = normalizedPartySize;
    }

    const { data, error } = await supabase.rpc("create_public_inquiry", rpcParams);

    if (error) {
      console.error("RPC execution failed:", error);
      return new Response(
        JSON.stringify({ error: error.message }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // 6. Return successful payload (including raw recovery token)
    return new Response(
      JSON.stringify(data),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );

  } catch (err: any) {
    console.error("Edge function error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "An unexpected error occurred." }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
