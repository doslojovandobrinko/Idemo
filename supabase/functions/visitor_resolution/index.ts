// IDEMO PARTNER ROUTING ENGINE - PHASE 4: VISITOR RESOLUTION EDGE FUNCTION
// Target Platform: Supabase Edge Functions (Deno Runtime)
// Version: v1.4.0 (Phase 4D Implementation with Fail-Closed Throttling)
// Language: TypeScript (Deno)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-visitor-token",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

// Cryptographically secure non-reversible HMAC calculation
async function hmacSha256(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  const messageData = encoder.encode(message);

  const key = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign("HMAC", key, messageData);
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Normalize IPv4 and IPv6 representation before HMAC generation.
// Canonical Normalization Pipeline:
// 1. Trim leading/trailing whitespace
// 2. Convert to lowercase for hex characters in IPv6 addresses
// 3. Strip square brackets [] from IPv6 addresses
// 4. Strip trailing ports if appended (e.g., :8080 or :3000)
// 5. Unpack IPv4-mapped IPv6 addresses (::ffff:x.x.x.x -> x.x.x.x)
// This guarantees one unique canonical string representation before cryptographic hashing.
function normalizeIp(ip: string): string {
  let cleaned = ip.trim().toLowerCase();
  
  // Remove IPv6 brackets if present, e.g. [2001:db8::1] -> 2001:db8::1
  if (cleaned.startsWith("[") && cleaned.endsWith("]")) {
    cleaned = cleaned.slice(1, -1);
  }

  // Strip port suffix if present (e.g., 192.168.1.1:8080 or [2001:db8::1]:8080)
  const lastColon = cleaned.lastIndexOf(":");
  if (lastColon !== -1) {
    const portPart = cleaned.substring(lastColon + 1);
    if (/^\d+$/.test(portPart)) {
      cleaned = cleaned.substring(0, lastColon);
    }
  }

  // Handle IPv4-mapped IPv6 addresses (e.g. ::ffff:192.168.1.1 -> 192.168.1.1)
  if (cleaned.startsWith("::ffff:")) {
    cleaned = cleaned.substring(7);
  }
  return cleaned;
}

// In-memory bounded rate limiting map (IP-based secondary backup optimization)
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const limitWindow = 60 * 1000; // 1 minute window
  const maxRequests = 100; // Large threshold to only catch extreme abuse before hitting DB

  const record = rateLimitMap.get(ip);
  if (!record) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + limitWindow });
    return false;
  }

  if (now > record.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + limitWindow });
    return false;
  }

  record.count++;
  if (record.count > maxRequests) {
    return true;
  }
  return false;
}

function errorResponse(status: number, publicMessage: string, logMessage?: string, retryAfterSeconds?: number) {
  if (logMessage) {
    console.error(`[Edge Gateway Error] ${logMessage}`);
  }
  const headers: Record<string, string> = { ...corsHeaders, "Content-Type": "application/json" };
  const body: Record<string, any> = { success: false, error: publicMessage };
  if (status === 429) {
    const retrySec = retryAfterSeconds || 900;
    headers["Retry-After"] = String(retrySec);
    body.retry_after = retrySec;
  }
  return new Response(JSON.stringify(body), { status, headers });
}

serve(async (req) => {
  // 1. Handle CORS Preflight OPTIONS Request
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // 2. Extract Client IP securely using platform-approved client-address headers.
  // SECURITY NOTE ON SOURCE TRUST:
  // These headers ('x-real-ip' and 'cf-connecting-ip') are trusted ONLY because they are written and guaranteed
  // by the platform's edge gateway (Supabase Edge Network / Cloudflare) which intercepts and sanitizes incoming traffic,
  // discarding any client-supplied spoofed headers. No arbitrary caller-supplied header from the request body or
  // query string is ever trusted. If the deployment platform or proxy configuration changes, this source header list
  // must be adjusted/configured accordingly to match the new trusted proxy boundary.
  const rawIp = req.headers.get("x-real-ip") || req.headers.get("cf-connecting-ip");
  if (!rawIp) {
    return errorResponse(500, "Your request cannot be checked at this moment. Please try again shortly.", "Untrusted or missing client source identity.");
  }

  const clientIp = normalizeIp(rawIp);
  if (!clientIp || clientIp === "unknown" || clientIp === "") {
    return errorResponse(500, "Your request cannot be checked at this moment. Please try again shortly.", "Invalid client source identity.");
  }

  // Check fast in-memory limiter to guard against massive visual spam (secondary optimization)
  if (isRateLimited(clientIp)) {
    return errorResponse(429, "Too many requests. Please slow down.", "In-memory backup rate limit exceeded.");
  }

  try {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, "");

    // 3. Initialize Supabase Client with Service Role (Privileged Server Environment)
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!supabaseUrl || !supabaseServiceKey) {
      return errorResponse(500, "Internal gateway misconfiguration.", "Missing environment keys on edge runtime.");
    }

    // Key-separation: RECOVERY_LIMIT_SECRET is strictly required for HMAC generation.
    // Do NOT fall back to service-role key or any other secret.
    const secret = Deno.env.get("RECOVERY_LIMIT_SECRET") ?? "";
    if (!secret) {
      return errorResponse(500, "Your request cannot be checked at this moment. Please try again shortly.", "Server misconfiguration: RECOVERY_LIMIT_SECRET is absent.");
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // 4. Parse request parameters based on Endpoint
    // Canonical Credential Transport: x-visitor-token HTTP header ONLY
    let inquiryId = "";
    const rawToken = req.headers.get("x-visitor-token") ?? "";
    let matchId = "";
    let responseId = "";
    let visitorExternalId = "";
    let siblingInquiries: any[] = [];
    let reason = "";
    let proposedStartAt = "";
    let proposedEndAt = "";
    let notes = "";

    if (req.method === "GET") {
      inquiryId = url.searchParams.get("inquiry_id") ?? "";
    } else if (req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      inquiryId = body.inquiry_id ?? "";
      matchId = body.match_id ?? "";
      responseId = body.response_id ?? body.proposal_id ?? "";
      visitorExternalId = typeof body.visitor_external_id === "string" ? body.visitor_external_id.trim() : "";
      siblingInquiries = Array.isArray(body.sibling_inquiries) ? body.sibling_inquiries : [];
      reason = body.reason ?? "";
      proposedStartAt = body.proposed_start_at ?? body.proposed_start ?? "";
      proposedEndAt = body.proposed_end_at ?? body.proposed_end ?? "";
      notes = body.notes ?? body.message ?? "";
    } else {
      return errorResponse(405, "Method not allowed.");
    }

    // Strict structural validation
    if (!inquiryId || !rawToken) {
      return errorResponse(400, "Access denied", "Missing required parameters inquiry_id or token.");
    }

    // UUID format check to prevent SQL or format exceptions
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(inquiryId)) {
      return errorResponse(400, "Access denied", "Invalid inquiry UUID format.");
    }

    if (matchId && !uuidRegex.test(matchId)) {
      return errorResponse(400, "Access denied", "Invalid match UUID format.");
    }

    if (responseId && !uuidRegex.test(responseId)) {
      return errorResponse(400, "Access denied", "Invalid response UUID format.");
    }

    // Token format validation
    const tokenFormatValid = /^idm_rc_[0-9a-f]{32}$/i.test(rawToken);
    if (!tokenFormatValid) {
      return errorResponse(400, "Access denied", "Invalid token format.");
    }

    // 5. Pre-validation Admission Guard: Atomically reserve capacity before credential validation.
    // Uses check_and_increment_rate_limits with dedicated admission buckets to prevent concurrent bypass.
    const isReadOnly =
      path.endsWith("/proposal") ||
      path.endsWith("/status") ||
      path.endsWith("/partner-introduction") ||
      path.endsWith("/mark-proposal-read") ||
      path.endsWith("/bind-push-identity") ||
      path.endsWith("/unbind-push-identity");
    const admissionScope = isReadOnly ? "admission:read" : "admission:mutation";
    const admissionSourceHash = await hmacSha256(secret, `${clientIp}:${admissionScope}`);
    const admissionTargetHash = await hmacSha256(secret, `${clientIp}:${inquiryId}:${admissionScope}`);

    const admissionTargetMax = isReadOnly ? 80 : 5;
    const admissionSourceMax = isReadOnly ? 60 : 10;

    const { data: admissionAllowed, error: admissionError } = await supabase.rpc("check_and_increment_rate_limits", {
      p_source_bucket: admissionSourceHash,
      p_source_max: admissionSourceMax,
      p_source_window: "1 minute",
      p_source_cooldown: "5 minutes",
      p_target_bucket: admissionTargetHash,
      p_target_max: admissionTargetMax,
      p_target_window: "15 minutes",
      p_target_cooldown: "15 minutes",
    });

    // FAIL-CLOSED behavior: If rate-limiter errors or quota is exhausted, block before credential validation
    if (admissionError || admissionAllowed === null || admissionAllowed === undefined) {
      return errorResponse(
        500,
        "Your request cannot be checked at this moment. Please try again shortly.",
        `Admission rate limiter check failed: ${admissionError?.message || "No response data"}`
      );
    } else if (!admissionAllowed) {
      return errorResponse(429, "Too many requests. Please slow down.", "Admission rate limit exceeded.", 900);
    }

    // 6. Authenticate visitor token credential (executed ONLY after admission capacity is atomically reserved)
    const { data: inquiryData, error: valError } = await supabase.rpc("validate_and_get_inquiry", {
      p_inquiry_id: inquiryId,
      p_raw_token: rawToken,
    });
    const isAuthenticated = !valError && !!inquiryData;

    // 7. Post-validation: Enforce strict invalid-token and unauthenticated limits
    if (!isAuthenticated) {
      const unauthSourceHash = await hmacSha256(secret, `${clientIp}:unauth`);
      const unauthTargetHash = await hmacSha256(secret, `${clientIp}:${inquiryId}:unauth`);

      const { data: unauthAllowed } = await supabase.rpc("check_and_increment_rate_limits", {
        p_source_bucket: unauthSourceHash,
        p_source_max: 10,
        p_source_window: "1 minute",
        p_source_cooldown: "5 minutes",
        p_target_bucket: unauthTargetHash,
        p_target_max: 5,
        p_target_window: "15 minutes",
        p_target_cooldown: "15 minutes",
      });

      if (unauthAllowed === false) {
        return errorResponse(429, "Too many requests. Please slow down.", "Invalid token attempt limit exceeded.", 900);
      }

      return errorResponse(403, "Access denied", `Visitor validation failed: ${valError?.message || "Invalid credential"}`);
    }

    // 8. Route handling & safe RPC invocation
    let rpcName = "";
    let rpcParams: Record<string, any> = {
      p_inquiry_id: inquiryId,
      p_raw_token: rawToken,
    };

    if (path.endsWith("/status")) {
      rpcName = "get_visitor_inquiry_status";
    } else if (path.endsWith("/proposal")) {
      rpcName = "get_visitor_active_proposal";
    } else if (path.endsWith("/mark-proposal-read")) {
      if (req.method !== "POST") {
        return errorResponse(405, "Method not allowed.");
      }
      rpcName = "mark_visitor_proposal_read";
      rpcParams.p_response_id = responseId || null;
      rpcParams.p_sibling_inquiries = siblingInquiries;
    } else if (path.endsWith("/bind-push-identity")) {
      if (req.method !== "POST") {
        return errorResponse(405, "Method not allowed.");
      }
      if (!visitorExternalId) {
        return errorResponse(400, "Missing required visitor_external_id.", "Missing visitor_external_id.");
      }
      rpcName = "bind_visitor_push_identity";
      rpcParams.p_visitor_external_id = visitorExternalId;
      rpcParams.p_sibling_inquiries = siblingInquiries;
    } else if (path.endsWith("/unbind-push-identity")) {
      if (req.method !== "POST") {
        return errorResponse(405, "Method not allowed.");
      }
      rpcName = "unbind_visitor_push_identity";
      rpcParams.p_sibling_inquiries = siblingInquiries;
    } else if (path.endsWith("/confirm")) {
      if (!matchId) return errorResponse(400, "Access denied", "Missing match_id for confirmation.");
      rpcName = "confirm_proposal";
      rpcParams.p_match_id = matchId;
    } else if (path.endsWith("/decline")) {
      if (!matchId) return errorResponse(400, "Access denied", "Missing match_id for decline.");
      rpcName = "decline_proposal";
      rpcParams.p_match_id = matchId;
      rpcParams.p_reason = reason;
    } else if (path.endsWith("/cancel")) {
      rpcName = "cancel_inquiry_by_visitor";
      rpcParams.p_reason = reason;
    } else if (path.endsWith("/counter")) {
      if (!matchId) return errorResponse(400, "Access denied", "Missing match_id for counter proposal.");
      if (!proposedStartAt || !proposedEndAt) {
        return errorResponse(400, "Missing required proposed_start_at or proposed_end_at dates.", "Missing start or end date.");
      }
      rpcName = "counter_proposal_by_visitor";
      rpcParams.p_match_id = matchId;
      rpcParams.p_proposed_start = proposedStartAt;
      rpcParams.p_proposed_end = proposedEndAt;
      rpcParams.p_notes = notes;
    } else if (path.endsWith("/request-alternative")) {
      if (!matchId) return errorResponse(400, "Access denied", "Missing match_id for alternative request.");
      rpcName = "request_alternative_option";
      rpcParams.p_match_id = matchId;
      rpcParams.p_reason = reason;
    } else if (path.endsWith("/partner-introduction")) {
      // 1. Reuse already-validated inquiry row from step 6 (validate_and_get_inquiry)
      const valData = Array.isArray(inquiryData) ? inquiryData[0] : inquiryData;
      if (!valData) {
        return errorResponse(403, "Access denied", "Visitor validation returned empty inquiry row.");
      }

      const inquiryStatus = String(valData.status || "").toLowerCase();
      const inquiryDomain = String(valData.inquiry_domain || "").toLowerCase();

      // Isolated Private Escapes 4-Stage Disclosure Boundary (Reads strictly from immutable snapshot)
      if (inquiryDomain === "private_escape") {
        if (!["awaiting_visitor", "confirmed", "in_progress"].includes(inquiryStatus)) {
          return new Response(
            JSON.stringify({
              success: true,
              inquiry_domain: "private_escape",
              disclosure_stage: "locked_pre_response",
              introduction_available: false,
              message: "Property identity and preferential price are revealed upon positive hotel response.",
            }),
            { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const [{ data: peMatches, error: peMatchErr }, { data: peSnapshot, error: peSnapErr }] = await Promise.all([
          supabase
            .from("inquiry_matches")
            .select("id, partner_id, status, created_at")
            .eq("inquiry_id", inquiryId)
            .in("status", ["selected", "responded"])
            .order("created_at", { ascending: false }),
          supabase
            .from("inquiry_private_escape_snapshots")
            .select("*")
            .eq("inquiry_id", inquiryId)
            .maybeSingle(),
        ]);

        if (peMatchErr || !peMatches || peMatches.length === 0 || peSnapErr || !peSnapshot) {
          return new Response(
            JSON.stringify({
              success: true,
              inquiry_domain: "private_escape",
              disclosure_stage: "locked_pre_response",
              introduction_available: false,
              message: "Property identity and preferential price are revealed upon positive hotel response.",
            }),
            { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const activeMatch = peMatches.find((m: any) => m.status === "selected") || peMatches[0];
        const isStage4Confirmed =
          activeMatch.status === "selected" &&
          (inquiryStatus === "confirmed" || inquiryStatus === "in_progress");
        const isStage3Proposal =
          !isStage4Confirmed &&
          activeMatch.status === "responded" &&
          inquiryStatus === "awaiting_visitor";

        if (!isStage3Proposal && !isStage4Confirmed) {
          return new Response(
            JSON.stringify({
              success: true,
              inquiry_domain: "private_escape",
              disclosure_stage: "locked_pre_response",
              introduction_available: false,
              message: "Property identity and preferential price are revealed upon positive hotel response.",
            }),
            { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // Mint short-lived (300s) signed URLs exclusively for Studio-approved snapshot photos (max 4)
        const snapProfile =
          peSnapshot.hospitality_profile_snapshot &&
          typeof peSnapshot.hospitality_profile_snapshot === "object" &&
          !Array.isArray(peSnapshot.hospitality_profile_snapshot)
            ? (peSnapshot.hospitality_profile_snapshot as Record<string, any>)
            : {};
        const allowedPrefix = `${peSnapshot.partner_id}/hospitality/`;
        const photoPaths: string[] = Array.isArray(snapProfile.property_photo_paths)
          ? snapProfile.property_photo_paths
              .map((p: unknown) => String(p || "").trim())
              .filter((p: string) => p.startsWith(allowedPrefix) && !p.includes(".."))
              .slice(0, 4)
          : [];

        const signedPropertyPhotos: string[] = [];
        for (const p of photoPaths) {
          try {
            const { data: signedData } = await supabase.storage
              .from("partner-passports")
              .createSignedUrl(p, 300);
            if (signedData?.signedUrl) {
              signedPropertyPhotos.push(signedData.signedUrl);
            }
          } catch {
            // Skip unreadable optional photo without exposing storage error
          }
        }

        return new Response(
          JSON.stringify({
            success: true,
            inquiry_domain: "private_escape",
            disclosure_stage: isStage4Confirmed ? "stage_4_confirmed" : "stage_3_proposal",
            introduction_available: true,
            partner_name: peSnapshot.property_name_snapshot || "Verified Hospitality Property",
            introduction: peSnapshot.property_intro_snapshot || null,
            property_category: snapProfile.property_category || null,
            star_classification: snapProfile.star_classification || null,
            accommodation_categories: Array.isArray(snapProfile.accommodation_categories)
              ? snapProfile.accommodation_categories
              : [],
            facilities: Array.isArray(snapProfile.facilities) ? snapProfile.facilities : [],
            property_photos: signedPropertyPhotos,
            offer_terms: {
              offer_public_code: peSnapshot.public_code,
              country_code: peSnapshot.country_code,
              region_code: peSnapshot.region_code,
              experience_category: peSnapshot.experience_category,
              duration_nights: peSnapshot.duration_nights,
              day_spa_access_duration_minutes: peSnapshot.day_spa_access_duration_minutes ?? null,
              day_spa_access_label: peSnapshot.day_spa_access_label ?? null,
              requested_adults: peSnapshot.requested_adults,
              requested_children: peSnapshot.requested_children,
              board_basis: peSnapshot.board_basis,
              inclusions: Array.isArray(peSnapshot.inclusions) ? peSnapshot.inclusions : [],
              currency_code: peSnapshot.currency_code,
              regular_price_minor: peSnapshot.regular_price_minor,
              preferential_price_minor: peSnapshot.preferential_price_minor,
              monetary_saving_minor: peSnapshot.monetary_saving_minor,
              discount_percent: peSnapshot.discount_percent,
              mandatory_charges_summary: peSnapshot.mandatory_charges_summary,
              cancellation_conditions: peSnapshot.cancellation_conditions,
              snapshot_captured_at: peSnapshot.snapshot_captured_at,
            },
            // Stage 4 confidential reservation handoff fields strictly withheld during Stage 3
            contact_phone: isStage4Confirmed ? peSnapshot.reservation_phone_snapshot || null : null,
            contact_email: isStage4Confirmed ? peSnapshot.reservation_email_snapshot || null : null,
            official_website: isStage4Confirmed ? peSnapshot.official_website_snapshot || null : null,
            reservation_instructions: isStage4Confirmed ? peSnapshot.reservation_instructions_snapshot || null : null,
            confidential_reference: isStage4Confirmed ? peSnapshot.internal_hotel_ref || null : null,
            confirmation_type: isStage4Confirmed ? "direct_property_introduction" : null,
            handoff_notice: isStage4Confirmed
              ? "Introduction confirmed. Contact the property directly to complete your reservation."
              : null,
          }),
          {
            status: 200,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
              "Cache-Control": "no-store, private, max-age=0",
            },
          }
        );
      }

      if (!["awaiting_visitor", "confirmed", "in_progress"].includes(inquiryStatus)) {
        return new Response(
          JSON.stringify({
            success: true,
            introduction_available: false,
            message: "No eligible partner match found for this inquiry.",
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // 2. Query eligible match directly (no fragile embedded PostgREST join filter)
      const { data: matches, error: matchErr } = await supabase
        .from("inquiry_matches")
        .select("id, partner_id, status, created_at")
        .eq("inquiry_id", inquiryId)
        .in("status", ["selected", "responded"])
        .order("created_at", { ascending: false });

      if (matchErr || !matches || matches.length === 0) {
        return new Response(
          JSON.stringify({
            success: true,
            introduction_available: false,
            message: "No eligible partner match found for this inquiry.",
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Prefer the mutually confirmed 'selected' match over any prior 'responded' match
      const match = matches.find((m: any) => m.status === "selected") || matches[0];
      const partnerId = match.partner_id;

      // 3. Fetch partner info, published profile content, and portfolio relations
      const [
        { data: partnerRow },
        { data: profileRow },
        { data: langRows },
        { data: areaRows },
        { data: capRows },
        { data: snapshotRow },
      ] = await Promise.all([
        supabase.from("partners").select("id, name, public_code").eq("id", partnerId).single(),
        supabase.from("partner_profile_content").select("*").eq("partner_id", partnerId).single(),
        supabase.from("partner_languages").select("status, languages(code, name)").eq("partner_id", partnerId).eq("status", "approved"),
        supabase.from("partner_service_areas").select("service_areas(name_en)").eq("partner_id", partnerId),
        supabase.from("partner_capabilities").select("capabilities(name_en)").eq("partner_id", partnerId),
        supabase.from("partner_portfolio_snapshots").select("portfolio_data").eq("partner_id", partnerId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      ]);

      if (!profileRow || profileRow.review_status !== "approved" || !profileRow.intro_published) {
        return new Response(
          JSON.stringify({
            success: true,
            introduction_available: false,
            partner_name: partnerRow?.name || "Verified Partner",
            partner_code: partnerRow?.public_code || "IDM-PTR",
            contact_phone: null,
            contact_email: null,
            message: "Partner profile introduction is pending or not yet published.",
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // 4. Extract portfolio metadata
      const publishedPassportLangs = Array.isArray(profileRow.published_languages)
        ? profileRow.published_languages
            .map((l: any) => String(l || "").trim())
            .filter((l: string) => l.length > 0 && l.toLowerCase() !== "en-test" && l.toLowerCase() !== "english test")
        : [];
      const approvedCanonicalLangs = (langRows || [])
        .filter((r: any) => String(r.languages?.code || "").toLowerCase() !== "en-test")
        .map((r: any) => r.languages?.name)
        .filter(Boolean);
      const languages = publishedPassportLangs.length > 0 ? publishedPassportLangs : approvedCanonicalLangs;
      const serviceAreas = (areaRows || []).map((r: any) => r.service_areas?.name_en).filter(Boolean);
      const capabilities = (capRows || []).map((r: any) => r.capabilities?.name_en).filter(Boolean);
      const portfolioItems = snapshotRow?.portfolio_data?.portfolio_items || [];

      // 5. Generate signed photo URL if published_photo_path exists and consent is active
      let signedPhotoUrl: string | null = null;

      if (profileRow.published_photo_path && profileRow.photo_consent_given !== false) {
        const rawPath = String(profileRow.published_photo_path).trim();
        if (
          rawPath.startsWith("/") ||
          rawPath.startsWith("http://") ||
          rawPath.startsWith("https://") ||
          rawPath.startsWith("data:")
        ) {
          signedPhotoUrl = rawPath;
        } else {
          try {
            const { data: signedData } = await supabase.storage
              .from("partner-passports")
              .createSignedUrl(rawPath, 300); // 5 minutes signed expiration
            signedPhotoUrl = signedData?.signedUrl || null;
          } catch {
            signedPhotoUrl = null;
          }
        }
      }

      // 6. Contact disclosure gate (Standalone Security Fix — Principle 41):
      // Strictly disclose partner contact ONLY after mutual confirmation
      // (match.status === 'selected' AND inquiry.status IN ('confirmed', 'in_progress')).
      // NEVER fall back to unapproved draft contact fields.
      const isConfirmedHandoff =
        match.status === "selected" &&
        (inquiryStatus === "confirmed" || inquiryStatus === "in_progress");
      let contactPhone: string | null = null;
      let contactEmail: string | null = null;

      if (isConfirmedHandoff) {
        const targetRecId = valData?.recommendation_id || null;
        if (targetRecId) {
          const { data: eligRow } = await supabase
            .from("recommendation_partner_eligibility")
            .select("contact_phone, contact_email")
            .eq("partner_id", partnerId)
            .eq("recommendation_id", targetRecId)
            .maybeSingle();

          contactPhone = profileRow.published_contact_phone || eligRow?.contact_phone || null;
          contactEmail = profileRow.published_contact_email || eligRow?.contact_email || null;
        } else {
          contactPhone = profileRow.published_contact_phone || null;
          contactEmail = profileRow.published_contact_email || null;
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          introduction_available: true,
          partner_name: partnerRow?.name || "Verified Partner",
          partner_code: partnerRow?.public_code || "IDM-PTR",
          category: "IDEMO Verified Partner",
          verification_status: "IDEMO Verified Host",
          introduction: profileRow.intro_published,
          photo_available: !!profileRow.published_photo_path,
          photo_url: signedPhotoUrl,
          languages,
          service_areas: serviceAreas,
          capabilities,
          portfolio_items: portfolioItems,
          contact_phone: contactPhone,
          contact_email: contactEmail,
          content_version: profileRow.content_version,
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
            "Cache-Control": "no-store, private, max-age=0",
          },
        }
      );
    } else {
      return errorResponse(404, "Endpoint not found.");
    }

    // Execute database RPC
    const { data, error } = await supabase.rpc(rpcName, rpcParams);

    if (error) {
      const errMsg = error.message;

      // Map technical database errors to calm generic messages
      if (
        errMsg.includes("Inquiry not found") || 
        errMsg.includes("Invalid secure recovery token") || 
        errMsg.includes("Secure token has expired") || 
        errMsg.includes("Secure token has been revoked") ||
        errMsg.includes("Access denied")
      ) {
        return errorResponse(403, "Access denied", `Auth failure: ${errMsg}`);
      }

      if (errMsg.includes("Inquiry is not awaiting visitor resolution")) {
        return errorResponse(400, "The request is not in a resolvable state.", `State mismatch: ${errMsg}`);
      }

      if (errMsg.includes("Proposal already accepted")) {
        return errorResponse(400, "This offer has already been accepted.", `Idempotency block: ${errMsg}`);
      }

      if (errMsg.includes("Proposal already declined") || errMsg.includes("Proposal details not found or already resolved")) {
        return errorResponse(400, "This offer has already been resolved.", `Idempotency block: ${errMsg}`);
      }

      if (errMsg.includes("Alternative option already requested")) {
        return errorResponse(400, "An alternative option has already been requested.", `Idempotency block: ${errMsg}`);
      }

      if (
        errMsg.includes("tasting session is no longer available") ||
        errMsg.includes("session was cancelled") ||
        errMsg.includes("session has been cancelled")
      ) {
        return errorResponse(
          400,
          "This tasting session is no longer available to confirm. Please choose another published date.",
          `Cancelled session guard: ${errMsg}`
        );
      }

      // Default fallback error
      return errorResponse(400, "An error occurred while processing your request. Please try again.", `Database RPC exception: ${errMsg}`);
    }

    // 7. Return successful response
    return new Response(
      JSON.stringify(data),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );

  } catch (err: any) {
    return errorResponse(500, "An unexpected error occurred. Please try again.", `Internal crash: ${err.message}`);
  }
});
