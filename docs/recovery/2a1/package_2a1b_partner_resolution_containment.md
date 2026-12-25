# Package `2A.1b` — `partner_resolution` Minimal Containment Release Candidate

**Target File (Untouched in Workspace Until Separate Gate 5 Approval):** `supabase/functions/partner_resolution/index.ts`  
**Baseline File SHA-256 (Workspace):** `0807928f3edad26fcd87ef379f2023e69f4c0063022b688e2be6583d212c13e7`  
**Governance Version:** `1.2` | **Status:** Release Candidate (Isolated Verification Only — NOT Deployed)

---

## 1. Frozen Scope (`1.D` Containment Only)

1. **Close confirmed fail-open scope checks (`B9`):**
   - `isCountryWithinAdminScope`: remove `|| !admin.countryScope` fail-open branch → return `true` ONLY when `admin.isSuperAdmin === true`, and `false` whenever `!admin.countryScope`.
   - `assertPartnerWithinAdminScope`: remove `|| !admin.countryScope` fail-open branch → return `{ allowed: false, partnerCountry: null }` whenever `!admin.isSuperAdmin && !admin.countryScope`.
   - `GET /admin/inquiry-monitor` (L521–531): fail closed with `403 COUNTRY_SCOPE_FORBIDDEN` if `!adminScopeMonitor.isSuperAdmin && !adminScopeMonitor.countryScope`.
   - `GET /admin/profile-queue` (L609–622): fail closed with `403 COUNTRY_SCOPE_FORBIDDEN` if `!adminScopeQueue.isSuperAdmin && !adminScopeQueue.countryScope`.
2. **Moderation authorization parity with `2A.1a` direct RPC:**
   - `POST /admin/profile-review` (L270–299): require `adminScope1.isSuperAdmin === true` (matching `public.admin_review_partner_profile_secure`), returning `403 FORBIDDEN` for non-`super_admin` roles, unscoped operators, or partner sessions, while passing accountable `p_reviewer_id: user.id` to `review_partner_profile_secure`.
3. **Preserve trusted role source:**
   - Read Studio role strictly from server-managed `user.app_metadata?.role` (never `user_metadata` and never fallback `user.role`).
4. **Zero impact on Partner Portal & 4-stage handshake routes:**
   - `/login`, `/opportunities`, `/profile`, `/handshake`, `/private-escapes`, and all partner-session endpoints remain completely untouched.

---

## 2. Exact Minimal Unified Diff (`supabase/functions/partner_resolution/index.ts`)

```diff
diff --git a/supabase/functions/partner_resolution/index.ts b/supabase/functions/partner_resolution/index.ts
index 283c7c0..36f196b 100644
--- a/supabase/functions/partner_resolution/index.ts
+++ b/supabase/functions/partner_resolution/index.ts
@@ -9,7 +9,7 @@ import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";
 const allowedStudioRoles = new Set(["editoriallead", "superadmin", "curator", "partnermanager"]);
 
 function hasAllowedStudioRole(user: any): boolean {
-  const rawRoles = user.app_metadata?.role || user.role || "";
+  const rawRoles = user.app_metadata?.role || "";
   const roles = Array.isArray(rawRoles) ? rawRoles : [rawRoles];
   return roles.some((role: unknown) =>
     typeof role === "string" &&
@@ -23,7 +23,7 @@ interface AdminCountryScope {
 }
 
 async function resolveAdminCountryScope(supabase: any, user: any): Promise<AdminCountryScope> {
-  const rawRoles = user.app_metadata?.role || user.role || "";
+  const rawRoles = user.app_metadata?.role || "";
   const roleList = (Array.isArray(rawRoles) ? rawRoles : [rawRoles])
     .filter((r): r is string => typeof r === "string")
     .map((r) => r.toLowerCase().replace(/[\s_-]+/g, ""));
@@ -59,7 +59,8 @@ async function resolveAdminCountryScope(supabase: any, user: any): Promise<Admin
 }
 
 function isCountryWithinAdminScope(admin: AdminCountryScope, targetCountryCode: string | null | undefined): boolean {
-  if (admin.isSuperAdmin || !admin.countryScope) return true;
+  if (admin.isSuperAdmin) return true;
+  if (!admin.countryScope) return false;
   const target = String(targetCountryCode || "").trim().toUpperCase();
   if (!target) return false;
   return admin.countryScope === target;
@@ -70,9 +71,12 @@ async function assertPartnerWithinAdminScope(
   admin: AdminCountryScope,
   partnerId: string
 ): Promise<{ allowed: boolean; partnerCountry: string | null }> {
-  if (admin.isSuperAdmin || !admin.countryScope) {
+  if (admin.isSuperAdmin) {
     return { allowed: true, partnerCountry: null };
   }
+  if (!admin.countryScope) {
+    return { allowed: false, partnerCountry: null };
+  }
   const { data: pRow } = await supabase
     .from("partners")
     .select("country_code")
@@ -286,9 +290,12 @@ serve(async (req: Request) => {
       }
 
       const adminScope1 = await resolveAdminCountryScope(supabase, user);
-      const scopeCheck1 = await assertPartnerWithinAdminScope(supabase, adminScope1, String(partner_id));
-      if (!scopeCheck1.allowed) {
-        return jsonResponse({ success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "Partner belongs to a country outside your assigned Studio scope." }, 403);
+      if (!adminScope1.isSuperAdmin) {
+        return jsonResponse({
+          success: false,
+          error: "FORBIDDEN",
+          message: "Insufficient permissions. Verified Super Admin authority is required for partner profile moderation.",
+        }, 403);
       }
 
       return invokeRpc(supabase, "review_partner_profile_secure", {
@@ -519,6 +526,13 @@ serve(async (req: Request) => {
       const boundedLimit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 200) : 100;
 
       const adminScopeMonitor = await resolveAdminCountryScope(supabase, user);
+      if (!adminScopeMonitor.isSuperAdmin && !adminScopeMonitor.countryScope) {
+        return jsonResponse({
+          success: false,
+          error: "COUNTRY_SCOPE_FORBIDDEN",
+          message: "No active country scope assigned for inquiry monitor access.",
+        }, 403);
+      }
       if (rawPartnerId) {
         const monitorPartnerScope = await assertPartnerWithinAdminScope(supabase, adminScopeMonitor, rawPartnerId);
         if (!monitorPartnerScope.allowed) {
@@ -607,6 +621,13 @@ serve(async (req: Request) => {
         `);
 
       const adminScopeQueue = await resolveAdminCountryScope(supabase, user);
+      if (!adminScopeQueue.isSuperAdmin && !adminScopeQueue.countryScope) {
+        return jsonResponse({
+          success: false,
+          error: "COUNTRY_SCOPE_FORBIDDEN",
+          message: "No active country scope assigned for partner review queue access.",
+        }, 403);
+      }
       const requestedQueueCountry = (url.searchParams.get("country") || "").trim().toUpperCase();
       const effectiveQueueCountry = !adminScopeQueue.isSuperAdmin && adminScopeQueue.countryScope
         ? adminScopeQueue.countryScope
```

---

## 3. Mandatory Pre-Deployment Deployed-Source Parity Gate

Before any production edit or `supabase functions deploy partner_resolution`:
1. Export or inspect the currently deployed `partner_resolution` Edge Function source from Supabase Dashboard (`Edge Functions -> partner_resolution -> Code`).
2. Confirm line-for-line parity with workspace `supabase/functions/partner_resolution/index.ts` (SHA-256 `0807928f3edad26fcd87ef379f2023e69f4c0063022b688e2be6583d212c13e7`) so no out-of-band production hotfixes are overwritten.
3. Obtain explicit Creator Gate 5 approval for production deployment.
