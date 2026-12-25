# IDEMO — Package 2A.2a Gate 3 Containment Artifact
**Governance Version:** 1.2 (Authoritative)  
**Stage:** Gate 3 — Drafting & Isolated Verification ONLY (NOT DEPLOYED, NO LIVE WORKSPACE SOURCE EDITS)  
**Approved Scope:** Critical Edge Function Fail-Open Containment (Creator Gate 2 Decisions D1 Option A & D2)

---

## 1. Exact Scope & SHA-256 Manifest

Patch file: `docs/recovery/2a2/package_2a2a_containment.patch`  
Patch SHA-256: `6d7d92bf1e26e750fa4c0ee3870e7f93776daa885dff787614ae7245ac011a8c`  
Diff stats: `4 files changed, 76 insertions(+), 29 deletions(-)`

| Target File | Untouched Workspace Baseline SHA-256 | Patched 2A.2a Target SHA-256 |
|---|---|---|
| `supabase/functions/editorial_workflow_engine/index.ts` | `2bd3621e02a19b8cbfa1b7ab53e55bfc0ee636df42cf8ce83b85e91649691c6e` | `f0987c6370c7c7c42388052a67b024db19ac3114f227be3ab7f5d309833cf8f5` |
| `supabase/functions/private_escapes/index.ts` | `58b5678408cdb604efbfbaced2c14b34ec6c2dbab3c35eb907f968855ae7f1cd` | `e08f8d40ea1b07359b3ffce2da35801b341183e3efc565a211b6b10594303931` |
| `supabase/functions/partner_privileges/index.ts` | `5251e6e29d25bdd3e6b7f54523113eb1340b9c389a8c8ec30b9922fdecb4a5de` | `3d878f29770d8f63dcac6fa541fea44ee185ece7872189bb70cc46f30bb1965d` |
| `supabase/functions/personal_requests/index.ts` | `63935353c12cf5aa5c42f077db6fdbeaf8a537264881514cb26be07dd2f5e1a0` | `46c84d3df6cff93f52696cb56c72d0263fe77e14ca5722e5628984fc082c0f68` |

---

## 2. Exact Containment Summary (Zero Permission Expansion)

1. **`supabase/functions/editorial_workflow_engine/index.ts` (D1 Option A):**
   - `POST /foundation/submit` rejects `x-partner-session` (`403 FORBIDDEN`), requires valid `Authorization: Bearer <token>` (`401 UNAUTHORIZED`), verifies `user.app_metadata?.role` normalises to `superadmin` (`403 FORBIDDEN`), and derives accountable identity strictly server-side (`p_actor_type: "studio"`, `p_actor_id: user.id`), ignoring any client-supplied `actor_type` / `actor_id`.
2. **`supabase/functions/private_escapes/index.ts` (D2 Commercial Containment + Fail-Closed Country Scope):**
   - Tightens `ALLOWED_STUDIO_ROLES` to `["superadmin", "partnermanager"]` (removes `editoriallead`, `curator` from commercial partner/offer controls per D2).
   - Removes `|| user.role` fallback from `verifyStudioAdmin` (reads `user.app_metadata?.role` only).
   - Hardens `isCountryWithinAdminScope` to fail closed (`if (!admin.countryScope) return false`) when not `super_admin`.
   - Adds explicit `403 COUNTRY_SCOPE_FORBIDDEN` guard to `GET /admin/offers` when `!admin.isSuperAdmin && !admin.countryScope`.
   - Preserves existing unconditional `x-partner-session` rejection (line 90) and `super_admin`-only `POST /admin/toggle-country-activation` (line 1492).
3. **`supabase/functions/partner_privileges/index.ts` (D2 Commercial Containment + Fail-Closed Country Scope):**
   - Tightens `ALLOWED_STUDIO_ROLES` to `["superadmin", "partnermanager"]` (removes `editoriallead`, `curator`).
   - Enforces unconditional `x-partner-session` rejection (`403`) even if paired with an `Authorization` header.
   - Removes `|| user.role` fallback from `verifyStudioAdmin`.
   - Hardens `isCountryWithinAdminScope` to fail closed (`if (!admin.countryScope) return false`) when not `super_admin`.
   - Blocks `GET /admin/list` with `403 COUNTRY_SCOPE_FORBIDDEN` when `!admin.isSuperAdmin && !admin.countryScope` before the `"RS"` default fallback can trigger.
4. **`supabase/functions/personal_requests/index.ts` (Fail-Closed Containment — Zero Permission Expansion):**
   - Tightens `allowedStudioRoles` conservatively to `["superadmin"]` (removes 6 legacy non-canonical roles `admin`, `owner`, `editor`, `concierge`, `idemostudio`, `studioadmin` plus `curator`; non-`super_admin` moderation eligibility is flagged for Creator decision in `2A.2b`).
   - Enforces unconditional `x-partner-session` rejection (`403`).
   - Removes `|| user?.role` and `|| user.role` fallbacks.
   - Locks `POST /admin/toggle` explicitly to `adminCheck.isSuperAdmin` (`403 SUPERADMIN_REQUIRED`).
   - Hardens `GET /admin/list` and `POST /admin/moderate` with fail-closed `403 COUNTRY_SCOPE_FORBIDDEN` if `!adminCheck.isSuperAdmin && !adminCheck.countryScope`.

---

## 3. Exact Minimal Containment Unified Diff

Authoritative machine-applicable patch: `docs/recovery/2a2/package_2a2a_containment.patch` (apply check verified via `git apply --check`).

### 3.1 `supabase/functions/editorial_workflow_engine/index.ts`
```diff
--- a/supabase/functions/editorial_workflow_engine/index.ts
+++ b/supabase/functions/editorial_workflow_engine/index.ts
@@ -46,12 +46,45 @@ serve(async (req: Request) => {
   const supabase = createClient(supabaseUrl, serviceRoleKey);
 
   try {
-    // 1. ROUTE: POST /foundation/submit (WP-14B1 Foundation Route)
+    // 1. ROUTE: POST /foundation/submit (WP-14B1 Foundation Route — Super Admin Only)
     if (pathname.endsWith("/foundation/submit") && req.method === "POST") {
+      if (req.headers.has("x-partner-session")) {
+        return new Response(
+          JSON.stringify({ success: false, error: "FORBIDDEN", message: "Partner sessions cannot access Studio foundation routes." }),
+          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
+        );
+      }
+
+      const authHeader = req.headers.get("Authorization") || "";
+      if (!authHeader.startsWith("Bearer ")) {
+        return new Response(
+          JSON.stringify({ success: false, error: "UNAUTHORIZED", message: "Super Admin authorization header is required." }),
+          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
+        );
+      }
+
+      const token = authHeader.substring(7).trim();
+      const { data: { user }, error: userErr } = await supabase.auth.getUser(token);
+      if (userErr || !user) {
+        return new Response(
+          JSON.stringify({ success: false, error: "UNAUTHORIZED", message: "Invalid or expired access token." }),
+          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
+        );
+      }
+
+      const rawRole = user.app_metadata?.role;
+      const isSuperAdmin = Array.isArray(rawRole)
+        ? rawRole.some((r) => typeof r === "string" && r.toLowerCase().replace(/[\s_-]+/g, "") === "superadmin")
+        : typeof rawRole === "string" && rawRole.toLowerCase().replace(/[\s_-]+/g, "") === "superadmin";
+      if (!isSuperAdmin) {
+        return new Response(
+          JSON.stringify({ success: false, error: "FORBIDDEN", message: "Verified Super Admin authority is required for foundation submissions." }),
+          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
+        );
+      }
+
       const body = await req.json().catch(() => ({}));
       const {
-        actor_type = "system",
-        actor_id = null,
         scope_type = "global",
         scope_id = null,
         entity_type = "system_setting",
@@ -62,9 +95,10 @@ serve(async (req: Request) => {
         correlation_id = null,
       } = body;
 
+      // Accountable identity is strictly server-derived; client actor_type/actor_id are ignored.
       const { data, error } = await supabase.rpc("submit_foundation_work_item_secure", {
-        p_actor_type: actor_type,
-        p_actor_id: actor_id,
+        p_actor_type: "studio",
+        p_actor_id: user.id,
         p_scope_type: scope_type,
         p_scope_id: scope_id,
         p_entity_type: entity_type,
```

### 3.2 `supabase/functions/private_escapes/index.ts`
```diff
--- a/supabase/functions/private_escapes/index.ts
+++ b/supabase/functions/private_escapes/index.ts
@@ -27,8 +27,6 @@ const COUNTRY_CODE_RE = /^[A-Z]{2,8}$/;
 
 const ALLOWED_STUDIO_ROLES = new Set([
   "superadmin",
-  "editoriallead",
-  "curator",
   "partnermanager",
 ]);
 
@@ -118,7 +116,7 @@ async function verifyStudioAdmin(
   }
 
   const user = authData.user;
-  const rawMetaRoles = user.app_metadata?.role || user.role || "";
+  const rawMetaRoles = user.app_metadata?.role || "";
   const metaRoles = (Array.isArray(rawMetaRoles) ? rawMetaRoles : [rawMetaRoles])
     .map(normalizeRoleKey)
     .filter(Boolean);
@@ -176,7 +174,8 @@ function isCountryWithinAdminScope(
   admin: { isSuperAdmin: boolean; countryScope: string | null },
   targetCountryCode: string | null | undefined
 ): boolean {
-  if (admin.isSuperAdmin || !admin.countryScope) return true;
+  if (admin.isSuperAdmin) return true;
+  if (!admin.countryScope) return false;
   const target = String(targetCountryCode || "").trim().toUpperCase();
   if (!target) return false;
   return admin.countryScope === target;
@@ -1086,6 +1085,15 @@ serve(async (req: Request) => {
         return jsonResponse(req, { success: false, error: admin.error, message: admin.message }, admin.status, true);
       }
 
+      if (!admin.isSuperAdmin && !admin.countryScope) {
+        return jsonResponse(
+          req,
+          { success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "No active country scope assigned for Private Escapes governance." },
+          403,
+          true
+        );
+      }
+
       const requestedCode = String(url.searchParams.get("country_code") || "").trim().toUpperCase();
       if (requestedCode && !COUNTRY_CODE_RE.test(requestedCode)) {
         return jsonResponse(req, { success: false, error: "INVALID_COUNTRY_CODE", message: "Invalid country_code." }, 400, true);
```

### 3.3 `supabase/functions/partner_privileges/index.ts`
```diff
--- a/supabase/functions/partner_privileges/index.ts
+++ b/supabase/functions/partner_privileges/index.ts
@@ -21,8 +21,6 @@ const MIN_DURATION_MS = 60 * 60 * 1000;
 
 const ALLOWED_STUDIO_ROLES = new Set([
   "superadmin",
-  "editoriallead",
-  "curator",
   "partnermanager",
 ]);
 
@@ -66,7 +64,7 @@ async function verifyStudioAdmin(
   | { ok: true; userId: string; role: string; isSuperAdmin: boolean; countryScope: string | null }
   | { ok: false; status: number; error: string; message: string }
 > {
-  if (req.headers.has("x-partner-session") && !req.headers.has("authorization")) {
+  if (req.headers.has("x-partner-session")) {
     return {
       ok: false,
       status: 403,
@@ -97,7 +95,7 @@ async function verifyStudioAdmin(
   }
 
   const user = authData.user;
-  const rawMetaRoles = user.app_metadata?.role || user.role || "";
+  const rawMetaRoles = user.app_metadata?.role || "";
   const metaRoles = (Array.isArray(rawMetaRoles) ? rawMetaRoles : [rawMetaRoles])
     .map(normalizeRoleKey)
     .filter(Boolean);
@@ -153,7 +151,8 @@ async function verifyStudioAdmin(
 }
 
 function isCountryWithinAdminScope(admin: { isSuperAdmin: boolean; countryScope: string | null }, targetCountryCode: string | null | undefined): boolean {
-  if (admin.isSuperAdmin || !admin.countryScope) return true;
+  if (admin.isSuperAdmin) return true;
+  if (!admin.countryScope) return false;
   const target = String(targetCountryCode || "").trim().toUpperCase();
   if (!target) return false;
   return admin.countryScope === target;
@@ -665,6 +664,9 @@ serve(async (req: Request) => {
 
       // GET /admin/list?country_code=XX
       if (pathname.endsWith("/admin/list") && req.method === "GET") {
+        if (!admin.isSuperAdmin && !admin.countryScope) {
+          return jsonResponse(req, { success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "No active country scope assigned for Private Openings governance." }, 403, true);
+        }
         const requestedCode = String(url.searchParams.get("country_code") || admin.countryScope || "RS").trim().toUpperCase();
         if (!COUNTRY_CODE_RE.test(requestedCode)) {
           return jsonResponse(req, { success: false, error: "INVALID_COUNTRY_CODE", message: "Invalid country_code." }, 400, true);
```

### 3.4 `supabase/functions/personal_requests/index.ts`
```diff
--- a/supabase/functions/personal_requests/index.ts
+++ b/supabase/functions/personal_requests/index.ts
@@ -9,18 +9,11 @@ const corsHeaders = {
 };
 
 const allowedStudioRoles = new Set([
-  "admin",
   "superadmin",
-  "owner",
-  "editor",
-  "curator",
-  "concierge",
-  "idemostudio",
-  "studioadmin",
 ]);
 
 function hasAllowedStudioRole(user: any): boolean {
-  const rawRoles = user?.app_metadata?.role || user?.role || "";
+  const rawRoles = user?.app_metadata?.role || "";
   const roles = Array.isArray(rawRoles) ? rawRoles : [rawRoles];
   return roles.some(
     (role: unknown) =>
@@ -182,7 +175,7 @@ async function sendOptionalVisitorPush(
 }
 
 async function verifyStudioAdmin(req: Request, supabase: any) {
-  if (req.headers.has("x-partner-session") && !req.headers.has("authorization")) {
+  if (req.headers.has("x-partner-session")) {
     return { ok: false as const, status: 403, message: "Partner sessions cannot access Studio admin endpoints." };
   }
   const authHeader = req.headers.get("Authorization");
@@ -198,7 +191,7 @@ async function verifyStudioAdmin(req: Request, supabase: any) {
     return { ok: false as const, status: 403, message: "Insufficient Studio privileges." };
   }
 
-  const rawRoles = data.user.app_metadata?.role || data.user.role || "";
+  const rawRoles = data.user.app_metadata?.role || "";
   const roleList = (Array.isArray(rawRoles) ? rawRoles : [rawRoles])
     .filter((r): r is string => typeof r === "string")
     .map((r) => r.toLowerCase().replace(/[\s_-]+/g, ""));
@@ -610,8 +603,11 @@ serve(async (req: Request) => {
         return jsonResponse({ success: false, error: "UNAUTHORIZED", message: adminCheck.message }, adminCheck.status);
       }
 
+      if (!adminCheck.isSuperAdmin && !adminCheck.countryScope) {
+        return jsonResponse({ success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "No active country scope assigned for Personal Requests access." }, 403);
+      }
       const requestedCountryFilter = url.searchParams.get("country")?.trim().toUpperCase() || null;
-      const countryFilter = !adminCheck.isSuperAdmin && adminCheck.countryScope
+      const countryFilter = !adminCheck.isSuperAdmin
         ? adminCheck.countryScope
         : requestedCountryFilter;
       const [{ data: settingRow }, reqQuery] = await Promise.all([
@@ -657,11 +653,11 @@ serve(async (req: Request) => {
       if (!countryCode) {
         return jsonResponse({ success: false, error: "INVALID_COUNTRY" }, 400);
       }
-      if (!adminCheck.isSuperAdmin && adminCheck.countryScope && adminCheck.countryScope !== countryCode) {
+      if (!adminCheck.isSuperAdmin) {
         return jsonResponse({
           success: false,
-          error: "COUNTRY_SCOPE_FORBIDDEN",
-          message: "You can only toggle Personal Requests for your assigned country.",
+          error: "SUPERADMIN_REQUIRED",
+          message: "Only verified Super Admin may toggle country-level Personal Requests activation.",
         }, 403);
       }
 
@@ -731,7 +727,14 @@ serve(async (req: Request) => {
       }
 
       const body = await req.json().catch(() => ({}));
-      if (!adminCheck.isSuperAdmin && adminCheck.countryScope && body.request_id) {
+      if (!adminCheck.isSuperAdmin && !adminCheck.countryScope) {
+        return jsonResponse({
+          success: false,
+          error: "COUNTRY_SCOPE_FORBIDDEN",
+          message: "No active country scope assigned for Personal Requests moderation.",
+        }, 403);
+      }
+      if (!adminCheck.isSuperAdmin && body.request_id) {
         const { data: reqRow } = await supabase
           .from("personal_requests")
           .select("country_code")
```

---

## 4. Paired Recovery Instructions (If Rollback Needed After Future Gate 5 Deployment)

Because Package 2A.2a modifies **only** four stateless Supabase Edge Functions (zero SQL schema or data changes):

1. **Revert patch cleanly in workspace:**
   ```bash
   git apply -R --check docs/recovery/2a2/package_2a2a_containment.patch
   git apply -R docs/recovery/2a2/package_2a2a_containment.patch
   ```
2. **Confirm restored baseline checksums:**
   ```bash
   sha256sum \
     supabase/functions/editorial_workflow_engine/index.ts \
     supabase/functions/private_escapes/index.ts \
     supabase/functions/partner_privileges/index.ts \
     supabase/functions/personal_requests/index.ts
   ```
   All four must match the Untouched Workspace Baseline SHA-256 column in Section 1.
3. **Redeploy reverted Edge Functions (only if previously deployed under Gate 5):**
   - Redeploy only the affected function(s) (`editorial_workflow_engine`, `private_escapes`, `partner_privileges`, `personal_requests`) with their documented `--no-verify-jwt` gateway flags preserved.
   - **Critical Warning:** Never roll back `editorial_workflow_engine` while `system_settings.editorial_workflow_engine_enabled = true` without either re-disabling that flag or enabling gateway `verify_jwt = true`, because baseline `/foundation/submit` had no authentication check.

---

## 5. Production Configuration Confirmation Checklist (Pre-Gate 5)

Repository evidence cannot verify live Supabase project settings. Before Gate 5 deployment approval, Creator must confirm the following live production settings:

| # | Check | Why Required | Verification Method |
|---|---|---|---|
| C1 | Deployed `verify_jwt` setting for `editorial_workflow_engine`, `private_escapes`, `partner_privileges`, `personal_requests` | `supabase/config.toml` sets `verify_jwt = false` on `private_escapes`, `partner_privileges`, `personal_requests`, and omits `editorial_workflow_engine` (defaults to gateway-dependent). Public visitor & partner routes on these functions require `verify_jwt = false`, making in-function auth mandatory. | Supabase Dashboard → Edge Functions → Details for each of the 4 functions |
| C2 | Live value of `system_settings.editorial_workflow_engine_enabled` | Determines whether `submit_foundation_work_item_secure` currently executes or returns `FEATURE_DISABLED` in production. | `SELECT key, value FROM public.system_settings WHERE key = 'editorial_workflow_engine_enabled';` |
| C3 | Confirm `editorial_workflow_engine` `POST /foundation/submit` has zero active external/cron/automated callers | Repo search confirmed zero callers in `src/` and `supabase/`. Confirm no external webhook/scheduler calls `/foundation/submit` without a `super_admin` JWT. | Edge Function invocation logs (`editorial_workflow_engine`) |
| C4 | Confirm Super Admin account JWT claim format (`app_metadata.role`) | `2A.2a` requires `app_metadata.role` normalising to `superadmin` (and removes `user.role` fallback). Confirm active Super Admin accounts have `raw_app_meta_data->>'role' = 'super_admin'`. | `SELECT id, raw_app_meta_data->>'role' AS app_role, raw_app_meta_data->>'country_scope' AS scope FROM auth.users WHERE raw_app_meta_data->>'role' IS NOT NULL;` |
| C5 | Confirm non-Super-Admin onboarding remains frozen & `public.studio_users` table absence/state | `2A.2a` preserves Super Admin continuity and does not activate non-Super-Admin multi-country access yet (`2A.2b` unifies `studio_country_access`). | `SELECT to_regclass('public.studio_users') AS studio_users_table, count(*) AS active_country_grants FROM public.studio_country_access WHERE is_active = true;` |
| C6 | Post-deploy smoke test (after Gate 5 approval) | Verify: (a) unauthenticated `POST /editorial_workflow_engine/foundation/submit` returns `401`, (b) Super Admin `GET /private_escapes/admin/offers`, `GET /partner_privileges/admin/list`, `GET /personal_requests/admin/list` return `200`, (c) public visitor endpoints (`/private_escapes/public`, `/partner_privileges/public`, `/personal_requests/config`) return `200`. | Creator smoke check |
