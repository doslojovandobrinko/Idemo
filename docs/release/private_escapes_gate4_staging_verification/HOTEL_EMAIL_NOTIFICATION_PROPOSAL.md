# IDEMO Private Escapes — Minimal Transactional Hotel Email Proposal

**Status:** Architecture & cost proposal only — **NO external services provisioned, NO production edits applied.**  
**Scope:** Automatic transactional email alert to the verified hotel reservation address upon visitor inquiry, reusing existing `public.notification_outbox` and `notification_worker` infrastructure.

---

## 1. Existing Infrastructure Confirmed in Repository

1. **Outbox Enqueue (`20261014000000_visitor_proposal_push_and_badges.sql`):**
   - `public.create_private_escape_inquiry(...)` inserts a single-property row into `public.inquiry_matches` with `status = 'offered'` and `expires_at = NOW() + 12 hours` (`system_settings.private_escapes_partner_sla_hours = '12'`).
   - Existing trigger `trigger_notification_on_match` → `public.on_notification_trigger()` **already inserts** a `notification_outbox` row with:
     - `recipient_type = 'partner'`
     - `recipient_id = NEW.partner_id`
     - `channel = COALESCE(LOWER(partners.contact_preference), 'email')`
     - `idempotency_key = 'partner_offer_' || NEW.id::text` (enforced unique via `idx_notification_outbox_idempotency_key`)
     - `payload = { title, body, match_id, inquiry_id, public_reference_code, expires_at }` — **zero visitor PII**.
2. **Worker & Retry Engine (`supabase/functions/notification_worker/index.ts`):**
   - Already secures execution via timing-safe `x-idemo-worker-secret` (`NOTIFICATION_WORKER_SECRET`).
   - Already atomically dequeues via `public.dequeue_notifications(p_limit := 10)` (`FOR UPDATE SKIP LOCKED`), preventing concurrent duplicate dispatch.
   - Already persists `provider_message_id` + `status = 'sent'` on success, and `status = 'failed' | 'permanently_failed'`, `retry_count`, `last_error`, `last_error_code`, and linear backoff (`5, 10, 15 min`, max 3 retries) on failure.
   - **Current Gap:** Lines 344–352 of `notification_worker/index.ts` run a Phase 5 stub logger (`msg_email_XXXXXX`) for `partner` + `email` instead of calling a real email API, and dispatch currently waits for `cron_scheduler`.

---

## 2. Minimum-Complexity Implementation Design (Zero New Tables)

### A. Real Partner Email Branch in `supabase/functions/notification_worker/index.ts` (~60 lines)
Add a dedicated branch inside `dispatchNotificationWithIdempotency(...)` when `notification.recipient_type === "partner" && channel === "email"`:
1. **Verified Recipient Resolution (Server-Side `service_role` Only):**
   - Query `public.inquiry_private_escape_snapshots.reservation_email_snapshot` by `payload.inquiry_id` (if `private_escape` inquiry), falling back to `public.partner_profile_content.hospitality_profile_published->>'reservation_email'` → `partner_profile_content.published_contact_email`.
   - Never read unapproved draft fields (`hospitality_profile_draft`, `draft_contact_email`).
   - Fail closed (`MISSING_VERIFIED_PARTNER_EMAIL`) if no valid email exists so the failure is auditable in `notification_outbox.last_error`.
2. **Zero-PII Email Content:**
   - **Subject:** `IDEMO Private Escapes — New Discreet Inquiry (${public_reference_code})`
   - **Body (Plain text + minimal HTML):**
     - Inquiry reference code (`public_reference_code`)
     - Exact 12-hour response deadline (`expires_at` UTC + clear "12-hour response window" notice)
     - Static link to Partner Atelier login screen (`${PARTNER_ATELIER_BASE_URL}/?screen=partners&ref=${encodeURIComponent(public_reference_code)}`) — **always requires Partner authentication (code + PIN / active session)**; zero magic tokens.
     - **Explicitly excluded:** visitor name, email, phone number, party notes, or any personal data.
3. **Duplicate Prevention (Two Layers):**
   - Layer 1 (DB): `idx_notification_outbox_idempotency_key` (`partner_offer_<match_id>`) + atomic `dequeue_notifications` (`SKIP LOCKED`).
   - Layer 2 (Provider): Pass `Idempotency-Key: partner_offer_<match_id>` HTTP header to the email provider API so retries never deliver duplicate emails.
4. **Delivery Failure Recording:**
   - Return `{ success: false, error: "EMAIL_PROVIDER_ERROR: HTTP_<status> ..." }` so existing lines 163–190 of `notification_worker` automatically record `last_error`, `last_error_code`, increment `retry_count`, schedule linear retry (`5 / 10 / 15 min`), and escalate to `permanently_failed` + watchdog alert (`watchdog_notification_exhausted_alert`) after 3 failed attempts.

### B. Immediate Alert Trigger in `supabase/functions/create_public_inquiry/index.ts` (~15 lines)
- Immediately after `create_private_escape_inquiry` returns HTTP 200 in `create_public_inquiry/index.ts`, fire a non-blocking, bounded-timeout (3s) `POST ${SUPABASE_URL}/functions/v1/notification_worker` with `x-idemo-worker-secret: ${NOTIFICATION_WORKER_SECRET}`.
- If the immediate wake-up times out or fails, the visitor inquiry **still succeeds** and `cron_scheduler` automatically picks up the pending `notification_outbox` row on the next tick.
- If `cron_scheduler` runs concurrently, `dequeue_notifications` (`FOR UPDATE SKIP LOCKED`) ensures only one worker processes the row.

---

## 3. Provider Comparison, Configuration & Estimated Operating Costs

| Provider | API Simplicity (Deno `fetch`) | Native `Idempotency-Key` | EU Data Region | Free Tier | Paid Tier Estimate | Recommended? |
|---|---|---|---|---|---|---|
| **Resend** | Single JSON `POST /emails` (zero SDK needed) | **Yes** (`Idempotency-Key` header) | Yes (`eu-west-1` Ireland) | 3,000 emails/mo (100/day) | **$20/mo** (50,000 emails/mo) | **Recommended (Minimum Complexity)** |
| **Brevo (Sendinblue)** | Single JSON `POST /v3/smtp/email` | No native header (relies on DB outbox) | Yes (EU-native GDPR) | 300 emails/day (~9,000/mo) | **~$9–$15/mo** (5k–20k/mo) | Strong EU alternative |
| **Postmark** | Single JSON `POST /email` | No native header (relies on DB outbox) | US/EU routing | Dev test only (100/mo) | **$15/mo** (10,000 emails/mo) | Strong deliverability alternative |
| **Amazon SES** | Requires AWS SigV4 signing or SDK | No native header | Yes (`eu-central-1` Frankfurt) | 3,000/mo (first 12m only) | **~$0.10 / 1,000 emails** (~$1/mo at 10k) | Lowest unit cost at high scale, highest setup friction (IAM + sandbox exit) |

### Realistic Operating Cost Forecast for Private Escapes
- **Pilot / Early Launch (100–2,000 inquiries/month across RS, ME, HR, HU):** **$0/month** on Resend Free (3,000/mo, 100/day cap) or Brevo Free (300/day), or **$15–$20/month** for production SLA without daily caps.
- **Growth Scale (10,000–30,000 inquiries/month):** **$20/month** (Resend Pro, 50k/mo) or **~$1–$3/month** (AWS SES).

### Required Configuration Before Gate 5 Activation (Not Provisioned Yet)
1. **DNS Verification on `idemo.group`:** Add provider SPF (`TXT`), DKIM (`CNAME`/`TXT`), and DMARC (`v=DMARC1; p=quarantine;`) records for a dedicated sending address (e.g. `atelier@idemo.group` or `notifications@idemo.group`).
2. **Supabase Edge Function Secrets (Staging & Production separately):**
   - `EMAIL_PROVIDER_API_KEY` (e.g. `RESEND_API_KEY`)
   - `EMAIL_FROM_ADDRESS` (e.g. `IDEMO Partner Atelier <atelier@idemo.group>`)
   - `PARTNER_ATELIER_BASE_URL` (e.g. `https://app.idemo.group`)
   - `NOTIFICATION_WORKER_SECRET` (already required by `notification_worker` and `cron_scheduler`)
3. **Cron Schedule Confirmation:** Confirm `cron_scheduler` runs every 1–5 minutes as durable retry safety net for failed deliveries and 12-hour SLA expirations.
