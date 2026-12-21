// IDEMO PARTNER ROUTING ENGINE - PHASE 5: NOTIFICATION WORKER EDGE FUNCTION
// Target Platform: Supabase Edge Functions (Deno Runtime)
// Version: v1.3.1 (Phase 5 Secure & Idempotent Implementation)
// Language: TypeScript (Deno)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-idemo-worker-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/**
 * Timing-safe string comparison to prevent side-channel timing attacks
 */
function safeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

serve(async (req) => {
  // 1. Handle CORS Preflight Options Request
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Enforce HTTP POST requirement for notification_worker
  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }

  try {
    // 2. Enforce Privileged Endpoint Security via custom worker-secret header
    const workerSecretHeader = req.headers.get("x-idemo-worker-secret");
    
    if (!workerSecretHeader) {
      return new Response(
        JSON.stringify({ error: "Missing worker authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const workerSecret = Deno.env.get("NOTIFICATION_WORKER_SECRET") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

    if (!workerSecret) {
      console.error("NOTIFICATION_WORKER_SECRET environment variable is not configured.");
      return new Response(
        JSON.stringify({ error: "Server authentication misconfigured" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Safety check: Reject if the secret presented is empty or matches the public anon key
    if (workerSecretHeader === "" || (anonKey && safeCompare(workerSecretHeader, anonKey))) {
      return new Response(
        JSON.stringify({ error: "Invalid worker authentication credentials" }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (!safeCompare(workerSecretHeader, workerSecret)) {
      return new Response(
        JSON.stringify({ error: "Unauthorized operational access" }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // 3. Initialize Supabase Client with environment service role key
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

    // 4. Atomically dequeue notifications for processing (up to a batch of 10)
    const { data: notifications, error: dequeueError } = await supabase
      .rpc("dequeue_notifications", { p_limit: 10 });

    if (dequeueError) {
      console.error("Failed to dequeue notifications atomically:", dequeueError);
      throw dequeueError;
    }

    const processedResults = [];

    // 5. Process each notification independently
    for (const notification of notifications || []) {
      const { id, channel, recipient_type, recipient_id, payload, retry_count, max_retries } = notification;

      try {
        console.log(`Processing notification ${id}: channel=${channel}, recipient=${recipient_type}:${recipient_id}`);
        
        // 6. Stable Provider Idempotency
        // Retain explicit idempotency_key if set by trigger, otherwise fall back to outbox UUID
        const idempotencyKey = notification.idempotency_key || id;

        // Dispatch with provider-specific idempotency key
        const providerResponse = await dispatchNotificationWithIdempotency(
          supabase,
          notification,
          channel,
          payload,
          idempotencyKey
        );

        if (!providerResponse.success) {
          throw new Error(providerResponse.error || "Delivery failed");
        }

        // 7. Atomic success update (State: sent)
        const { error: successError } = await supabase
          .from("notification_outbox")
          .update({
            status: "sent",
            idempotency_key: idempotencyKey,
            provider_message_id: providerResponse.providerMessageId,
            processed_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          .eq("id", id);

        if (successError) {
          console.error(`Failed to update status to sent for notification ${id}:`, successError);
        } else {
          processedResults.push({
            id,
            status: providerResponse.skipped ? "skipped_disabled" : "sent",
            providerMessageId: providerResponse.providerMessageId,
          });
        }

      } catch (err: any) {
        const errorMsg = err?.message || "Unknown error";
        console.error(`Delivery failure on notification ${id}:`, errorMsg);

        // Calculate next scheduled retry time (linear backoff of 5 minutes per retry step)
        const nextRetryCount = retry_count + 1;
        const backoffMinutes = nextRetryCount * 5; // 5, 10, 15 minutes backoff
        const nextScheduledAt = new Date(Date.now() + backoffMinutes * 60000).toISOString();

        // 8. Atomic failure update (State: failed / retry-scheduled)
        const { error: failError } = await supabase
          .from("notification_outbox")
          .update({
            status: nextRetryCount < max_retries ? "failed" : "permanently_failed",
            retry_count: nextRetryCount,
            last_error: errorMsg,
            last_error_code: "DELIVERY_FAILED",
            idempotency_key: notification.idempotency_key || id, // Retain stable idempotency key across retries
            scheduled_at: nextRetryCount < max_retries ? nextScheduledAt : notification.scheduled_at,
            updated_at: new Date().toISOString()
          })
          .eq("id", id);

        if (failError) {
          console.error(`Failed to record failure for notification ${id}:`, failError);
        } else {
          processedResults.push({ id, status: "failed", error: errorMsg });
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, processed: processedResults }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );

  } catch (error: any) {
    console.error("Worker process execution failed:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

/**
 * Escape dynamic strings before placing into minimal transactional HTML email body.
 */
function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isValidEmailAddress(value: unknown): value is string {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function normalizePartnerAtelierBaseUrl(raw: string | undefined): string | null {
  const trimmed = (raw || "").trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === "https:";
    const isLocalHttp =
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
    if (!isHttps && !isLocalHttp) return null;
    return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

function formatUtcDeadline(expiresAt: unknown): string {
  if (typeof expiresAt === "string" && expiresAt.trim()) {
    const parsed = new Date(expiresAt);
    if (!Number.isNaN(parsed.getTime())) {
      return `${parsed.toISOString().slice(0, 16).replace("T", " ")} UTC`;
    }
  }
  return "within 12 hours of receipt";
}

/**
 * Dispatches verified partner email alerts via Resend REST API with zero visitor PII,
 * Partner Atelier login-required link, and provider-level Idempotency-Key deduplication.
 *
 * OPTIONAL BY DESIGN: Remains cleanly disabled until server-side RESEND_API_KEY
 * (or EMAIL_PROVIDER_API_KEY) is configured in Supabase Edge secrets. Existing
 * in-app partner notifications remain fully operational regardless of email config.
 */
async function dispatchPartnerEmailViaResend(
  supabase: any,
  notification: any,
  payload: any,
  idempotencyKey: string
): Promise<{ success: boolean; skipped?: boolean; providerMessageId?: string; error?: string }> {
  const emailToggle = (Deno.env.get("EMAIL_NOTIFICATIONS_ENABLED") || "").trim().toLowerCase();
  const resendApiKey = (
    Deno.env.get("RESEND_API_KEY") ||
    Deno.env.get("EMAIL_PROVIDER_API_KEY") ||
    ""
  ).trim();

  if (emailToggle === "false" || !resendApiKey) {
    console.log(
      `[EMAIL DISABLED] Partner email skipped for ${idempotencyKey} (Resend server secrets not configured); in-app notifications remain active.`
    );
    return {
      success: true,
      skipped: true,
      providerMessageId: "disabled_email_unconfigured",
    };
  }

  const emailFrom = (Deno.env.get("EMAIL_FROM_ADDRESS") || "").trim();
  const partnerAtelierBaseUrl = normalizePartnerAtelierBaseUrl(
    Deno.env.get("PARTNER_ATELIER_BASE_URL")
  );

  if (!emailFrom || !partnerAtelierBaseUrl) {
    return {
      success: false,
      error:
        "INCOMPLETE_EMAIL_CONFIG: EMAIL_FROM_ADDRESS and a valid https PARTNER_ATELIER_BASE_URL must be set when RESEND_API_KEY is configured.",
    };
  }

  const partnerId = notification?.recipient_id;
  const inquiryId = payload?.inquiry_id || null;

  if (!partnerId) {
    return {
      success: false,
      error: "MISSING_PARTNER_ID: Cannot resolve verified partner email without recipient_id.",
    };
  }

  // Resolve verified hotel email strictly from approved/immutable server-side records (never draft fields)
  let snapshotRow: any = null;
  if (inquiryId) {
    const { data: snapData } = await supabase
      .from("inquiry_private_escape_snapshots")
      .select("reservation_email_snapshot, public_code")
      .eq("inquiry_id", inquiryId)
      .maybeSingle();
    snapshotRow = snapData || null;
  }

  const { data: profileRow, error: profileErr } = await supabase
    .from("partner_profile_content")
    .select("review_status, hospitality_profile_published, published_contact_email")
    .eq("partner_id", partnerId)
    .maybeSingle();

  if (profileErr && !snapshotRow) {
    return {
      success: false,
      error: `PARTNER_PROFILE_LOOKUP_FAILED: ${profileErr.message}`,
    };
  }

  const isApprovedProfile = profileRow?.review_status === "approved";
  const publishedHospitalityEmail =
    isApprovedProfile &&
    profileRow?.hospitality_profile_published &&
    typeof profileRow.hospitality_profile_published === "object"
      ? profileRow.hospitality_profile_published.reservation_email
      : null;
  const publishedContactEmail = isApprovedProfile ? profileRow?.published_contact_email : null;

  const recipientEmail = isValidEmailAddress(snapshotRow?.reservation_email_snapshot)
    ? snapshotRow.reservation_email_snapshot.trim()
    : isValidEmailAddress(publishedHospitalityEmail)
      ? publishedHospitalityEmail.trim()
      : isValidEmailAddress(publishedContactEmail)
        ? publishedContactEmail.trim()
        : null;

  if (!recipientEmail) {
    return {
      success: false,
      error:
        "MISSING_VERIFIED_PARTNER_EMAIL: No verified reservation or approved contact email found for partner.",
    };
  }

  const isPrivateEscape = Boolean(snapshotRow);
  const rawRefCode =
    typeof payload?.public_reference_code === "string" && payload.public_reference_code.trim()
      ? payload.public_reference_code.trim()
      : typeof snapshotRow?.public_code === "string" && snapshotRow.public_code.trim()
        ? snapshotRow.public_code.trim()
        : "IDEMO";
  const deadlineText = formatUtcDeadline(payload?.expires_at);
  const partnerAtelierUrl = `${partnerAtelierBaseUrl}/?screen=partners&ref=${encodeURIComponent(rawRefCode)}`;

  const subject = isPrivateEscape
    ? `IDEMO Private Escapes — New Discreet Inquiry (${rawRefCode})`
    : `IDEMO Partner Atelier — New Inquiry (${rawRefCode})`;

  const windowNotice = isPrivateEscape
    ? `Please review and respond within the 12-hour response window (deadline: ${deadlineText}).`
    : `Please review and respond before expiration (deadline: ${deadlineText}).`;

  // Strictly zero visitor PII in email content
  const textBody = [
    isPrivateEscape
      ? "A new discreet Private Escapes inquiry is awaiting your response in IDEMO Partner Atelier."
      : "A new visitor inquiry is awaiting your response in IDEMO Partner Atelier.",
    "",
    `Reference: ${rawRefCode}`,
    windowNotice,
    "",
    `Sign in to Partner Atelier to review and respond: ${partnerAtelierUrl}`,
    "",
    "For guest privacy, no visitor personal information is included in this notification. Partner sign-in is required.",
  ].join("\n");

  const safeRef = escapeHtml(rawRefCode);
  const safeWindowNotice = escapeHtml(windowNotice);
  const safeUrl = escapeHtml(partnerAtelierUrl);
  const htmlBody = [
    "<div style=\"font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1D1F19;line-height:1.55;max-width:560px;margin:0 auto;padding:24px;\">",
    `<p style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#800020;font-weight:700;margin:0 0 12px;">${isPrivateEscape ? "IDEMO Private Escapes" : "IDEMO Partner Atelier"}</p>`,
    `<h2 style="font-size:20px;margin:0 0 12px;color:#1D1F19;">New Discreet Inquiry (${safeRef})</h2>`,
    `<p style="margin:0 0 16px;color:#3E4036;">${safeWindowNotice}</p>`,
    `<p style="margin:0 0 20px;"><a href="${safeUrl}" style="display:inline-block;background:#800020;color:#FFFFFF;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;font-size:14px;">Open Partner Atelier (Sign-In Required)</a></p>`,
    "<p style=\"font-size:12px;color:#6E7065;margin:0;\">For guest privacy, this notification contains no visitor personal information. Partner authentication is required to view inquiry details and respond.</p>",
    "</div>",
  ].join("");

  const resendResponse = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      from: emailFrom,
      to: [recipientEmail],
      subject,
      text: textBody,
      html: htmlBody,
    }),
  });

  const resendBody = await resendResponse.json().catch(() => ({}));
  if (!resendResponse.ok || !resendBody?.id) {
    const errDetail = resendBody?.message || resendBody?.name || `HTTP_${resendResponse.status}`;
    return {
      success: false,
      error: `RESEND_DISPATCH_FAILED: HTTP_${resendResponse.status} ${String(errDetail)}`,
    };
  }

  return { success: true, providerMessageId: String(resendBody.id) };
}

/**
 * Dispatches visitor push notifications via OneSignal REST API using database unread count
 * as the absolute badge source of truth, partner email alerts via Resend REST API,
 * and falls back to logging for other non-push channels.
 */
async function dispatchNotificationWithIdempotency(
  supabase: any,
  notification: any,
  channel: string,
  payload: any,
  idempotencyKey: string
): Promise<{ success: boolean; skipped?: boolean; providerMessageId?: string; error?: string }> {
  if (!channel || typeof channel !== "string") {
    return { success: false, error: "Invalid communication channel" };
  }

  if (notification?.recipient_type === "partner" && channel === "email") {
    return await dispatchPartnerEmailViaResend(supabase, notification, payload, idempotencyKey);
  }

  if (notification?.recipient_type === "visitor" && channel === "push") {
    const oneSignalAppId = Deno.env.get("ONESIGNAL_APP_ID")?.trim();
    const oneSignalApiKey = Deno.env.get("ONESIGNAL_REST_API_KEY")?.trim();

    if (!oneSignalAppId || !oneSignalApiKey) {
      return {
        success: false,
        error: "MISSING_ONESIGNAL_CONFIG: ONESIGNAL_APP_ID and ONESIGNAL_REST_API_KEY must be configured in backend secrets."
      };
    }

    const inquiryId = payload?.inquiry_id || notification?.recipient_id;
    if (!inquiryId) {
      return { success: false, error: "MISSING_INQUIRY_ID: Cannot resolve visitor push context without inquiry_id." };
    }

    const { data: dispatchCtx, error: ctxErr } = await supabase.rpc(
      "get_visitor_push_dispatch_context",
      { p_inquiry_id: inquiryId }
    );

    if (ctxErr || !dispatchCtx?.found) {
      return {
        success: false,
        error: `DISPATCH_CONTEXT_ERROR: ${ctxErr?.message || dispatchCtx?.error || "Inquiry not found"}`
      };
    }

    const visitorExternalId =
      typeof dispatchCtx.visitor_external_id === "string" && dispatchCtx.visitor_external_id.trim() !== ""
        ? dispatchCtx.visitor_external_id.trim()
        : "";

    if (!visitorExternalId) {
      return {
        success: false,
        error: "MISSING_VISITOR_PUSH_IDENTITY: Inquiry has no bound OneSignal external_id."
      };
    }

    const unreadCount = Math.max(0, Number(dispatchCtx.unread_count ?? 1));
    const responseId = dispatchCtx.response_id || payload?.response_id || null;
    const matchId = dispatchCtx.match_id || payload?.match_id || null;
    const isSessionCancelled = payload?.action === "session_cancelled";

    // Strict UUID validation for OneSignal provider idempotency_key
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const pushIdempotencyUuid = isSessionCancelled
      ? (typeof notification?.id === "string" && uuidRegex.test(notification.id)
          ? notification.id
          : typeof payload?.offer_id === "string" && uuidRegex.test(payload.offer_id)
            ? payload.offer_id
            : null)
      : responseId;

    if (!pushIdempotencyUuid || typeof pushIdempotencyUuid !== "string" || !uuidRegex.test(pushIdempotencyUuid)) {
      return {
        success: false,
        error: isSessionCancelled
          ? "INVALID_CANCELLATION_UUID: Cannot dispatch OneSignal push without a valid UUID for idempotency_key."
          : "INVALID_PROPOSAL_RESPONSE_UUID: Cannot dispatch OneSignal push without a valid proposal response UUID for idempotency_key."
      };
    }

    const oneSignalPayload = {
      app_id: oneSignalAppId,
      target_channel: "push",
      include_aliases: {
        external_id: [visitorExternalId]
      },
      headings: {
        en: "IDEMO"
      },
      contents: {
        en: isSessionCancelled
          ? (typeof payload?.body === "string" && payload.body.trim().length > 0
              ? payload.body.trim()
              : "A tasting session you confirmed has been cancelled by the host. Open Planner for details.")
          : "You have a new partner proposal ready to review."
      },
      ios_badgeType: "SetTo",
      ios_badgeCount: unreadCount,
      idempotency_key: pushIdempotencyUuid,
      data: isSessionCancelled
        ? {
            inquiry_id: inquiryId,
            offer_id: payload?.offer_id || null,
            action: "session_cancelled"
          }
        : {
            inquiry_id: inquiryId,
            match_id: matchId,
            response_id: responseId,
            action: "review_proposal"
          }
    };

    const osResponse = await fetch("https://api.onesignal.com/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Authorization": `Key ${oneSignalApiKey}`
      },
      body: JSON.stringify(oneSignalPayload)
    });

    const osBody = await osResponse.json().catch(() => ({}));
    if (!osResponse.ok || !osBody?.id) {
      const errDetail = osBody?.errors ? JSON.stringify(osBody.errors) : `HTTP_${osResponse.status}`;
      return { success: false, error: `ONESIGNAL_DISPATCH_FAILED: ${errDetail}` };
    }

    return { success: true, providerMessageId: String(osBody.id) };
  }

  await new Promise((resolve) => setTimeout(resolve, 200));

  // Generate unique provider tracking ID for remaining non-visitor/non-email channels
  const mockRandomPart = Math.floor(Math.random() * 1000000).toString().padStart(6, "0");
  const providerMessageId = `msg_${channel}_${mockRandomPart}`;

  console.log(`[DISPATCH SUCCESS] [Channel: ${channel}] [Idempotency Key: ${idempotencyKey}] [Provider Message ID: ${providerMessageId}] Dispatching message: "${payload?.title || ""}" -> "${payload?.body || ""}"`);
  
  return { success: true, providerMessageId };
}
