# IDEMO — Revised Package 2A.2b Gate 2 Specification
**Governance Version:** 1.2 (Authoritative)  
**Stage:** Gate 2 Revised Specification (FOR CREATOR DECISION — NO IMPLEMENTATION YET)  
**Incorporates:** Creator Gate 2 Decisions (D1 Option A, D2 Role Capability Matrix) & All 5 Mandatory Architectural Corrections

---

## 1. Mandatory Architectural Corrections Incorporated

### Correction 1 — Non-Exposed `idemo_internal` Schema Placement
All new internal `SECURITY DEFINER` authorisation helpers shall be placed in **`idemo_internal`** (already provisioned by Package `2A.1a`, non-exposed in PostgREST, owned by `postgres`, `REVOKE ALL FROM PUBLIC, anon`).
- Zero new `SECURITY DEFINER` authorisation helpers will be added to `public`.
- `GRANT USAGE ON SCHEMA idemo_internal TO authenticated, service_role;` (never `PUBLIC` or `anon`) — or `service_role` only for Edge-Function-only helpers, while internal functions invoked by `public` `SECURITY DEFINER` RPCs execute under the `postgres` owner without needing direct `authenticated` `EXECUTE` grants!
  - **Preferred Strictest Privilege Boundary:** Because all 5 existing `public` direct-called RPCs are themselves `SECURITY DEFINER` owned by `postgres`:
    - `idemo_internal.user_has_country_role(...)` needs **`REVOKE ALL FROM PUBLIC, anon, authenticated`** (zero direct client invocation!) and **`GRANT EXECUTE ... TO service_role`** only where Edge Functions call it via `.schema("idemo_internal").rpc(...)` — or, if Supabase PostgREST blocks non-exposed schema `.rpc()` calls, a thin verified lookup via `idemo_internal` called strictly from `public` RPCs or a single `service_role`-only bridge.
    - **Technical Dependency Verification (Must Confirm Before Gate 3 SQL):** PostgREST only exposes schemas listed in `pgrst.db_schemas` (default `public, graphql_public`). Therefore:
      - **Postgres-to-Postgres calls** from `public.*_secure` `SECURITY DEFINER` RPCs into `idemo_internal.*` work natively with **zero** PostgREST exposure and **zero** `authenticated` privileges.
      - **Edge Function HTTP calls** (`supabase.schema("idemo_internal").rpc(...)`) would fail with PostgREST `PGRST106` if `idemo_internal` is not in `pgrst.db_schemas` (which we explicitly keep unexposed!).
      - **Clean Resolution (Zero Exposure Compromise):** Keep all core authorisation logic inside **`idemo_internal.assert_studio_country_role(...)`** and **`idemo_internal.resolve_studio_operator_authority(...)`** (strictly in non-exposed `idemo_internal`), and expose **only** a single `service_role`-exclusive wrapper or let Edge Functions call existing `public` RPCs with the **forwarded verified operator JWT** (see Correction 2 below) and query `public.studio_country_access` + `public.countries` through **one** `service_role`-only `public.idemo_resolve_studio_operator_authority_service(p_user_id UUID)` thin wrapper whose body is a 1-line `RETURN idemo_internal.resolve_studio_operator_authority(p_user_id);` with `REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role;`. This preserves non-exposed `idemo_internal` for all internal helper logic while remaining 100% compatible with PostgREST's `db_schemas` restriction.

### Correction 2 — Dual-Path Identity Propagation Compatibility (Direct Authenticated RPC vs. Edge Function `service_role`)
`auth.uid()` is populated on browser `authenticated` calls and **`NULL` on `service_role` calls**. Package `2A.2b` explicitly forbids assuming `auth.uid()` represents the originating Studio operator under `service_role`, and establishes two deterministic, fail-closed identity propagation patterns:

| Execution Path | Originating Callers | `auth.role()` / `auth.uid()` in Postgres | Accountable Identity & Authorisation Mechanism |
|---|---|---|---|
| **Path A — Direct Authenticated RPC Calls** | `src/lib/partnerService.ts` (`1740`, `1955`, `3445`) & `src/lib/partnerProposalService.ts` (`711`, `843`) | `authenticated` / real operator UUID | Inside the RPC: verify `auth.uid() IS NOT NULL`, check operator account active/not-banned via `idemo_internal.user_has_country_role(auth.uid(), v_target_country, v_allowed_roles)`. Never trust client-supplied actor IDs. |
| **Path B1 — Edge Function Calling One of the 5 Direct-Callable RPCs** | `partner_resolution` calling `admin_update_partner_lifecycle_secure`, `fetch_partner_profile_review_queue_secure`, `fetch_admin_inquiry_dispatch_log_secure` | **`authenticated` / real operator UUID** (via forwarded verified Bearer JWT!) | Edge Function first validates JWT via `supabase.auth.getUser(token)`, then executes the RPC using a per-request **user-scoped client** (`SUPABASE_ANON_KEY` + `Authorization: Bearer <verifiedToken>`). **Result:** Postgres receives the real `auth.uid()` and runs the exact same `idemo_internal` guard as Path A — zero `service_role` bypass, zero signature changes, zero duplicated logic. |
| **Path B2 — Edge Function Calling `service_role`-Only RPCs or Direct Table Queries** | `editorial_workflow_engine`, `private_escapes`, `partner_privileges`, `personal_requests`, and `partner_resolution` (`review_partner_profile_secure`, `approve_partner_slot_reservations_secure`, `release_recommendation_slot_secure`, `set_partner_hospitality_verification_secure`, etc.) | `service_role` / **`NULL`** | Edge Function MUST: (1) reject `x-partner-session` unconditionally (`403`), (2) validate Bearer JWT via `supabase.auth.getUser(token)` (`401`), (3) resolve operator global/per-country authority from Postgres by passing explicit verified `user.id` (never `auth.uid()`), (4) pass verified `user.id` explicitly into every audit/reviewer parameter (`p_actor_id`, `p_reviewer_id`, `p_admin_uid`, `reviewed_by`). Any `service_role`-only RPC invoked without a non-null verified `p_actor_id`/`p_reviewer_id` fails closed. |

**Critical Safeguard on Path A RPCs (`service_role` Branch):**
If any of the 5 direct-callable RPCs still receives a direct `service_role` call (e.g., internal backend maintenance), it MUST NOT silently allow unattributed writes unless called through an explicit verified path — specifically, in `2A.2b`, `partner_resolution` switches to **Path B1 (user-scoped JWT forwarding)** for `admin_update_partner_lifecycle_secure`, `fetch_partner_profile_review_queue_secure`, and `fetch_admin_inquiry_dispatch_log_secure`, so **100% of Studio UI and Edge Function traffic executes the identical `idemo_internal` authorisation guard with real `auth.uid()` attribution**.

### Correction 3 — Preservation of All 5 Existing Direct RPC Callers, Signatures & Response Contracts
All 5 direct frontend RPCs keep their exact SQL names, parameter lists, parameter defaults, `GRANT EXECUTE TO authenticated`, and JSON response shapes:

| # | Direct Frontend Caller | Exact RPC Signature (Preserved) | `2A.2b` Internal DB Enforcement |
|---|---|---|---|
| 1 | `src/lib/partnerService.ts:1740` | `public.admin_update_partner_lifecycle_secure(p_partner_id uuid, p_action text, p_reason text, p_partner_status text, p_review_status text, p_is_concierge_routable boolean)` | Resolve partner `country_code` from `partners`; require `idemo_internal.user_has_country_role(auth.uid(), v_country, ARRAY['partner_manager'])` (or `super_admin`). Fail closed if partner/country missing. |
| 2 | `src/lib/partnerService.ts:1955` | `public.fetch_partner_profile_review_queue_secure(p_country_code text DEFAULT NULL, p_status text DEFAULT NULL)` | Replace `idemo_is_super_admin()`-only check OR retain `super_admin`-only per Creator decision on Flagged Item #3 below. Always fail closed on unauthorised caller (`42501` / `UNAUTHORIZED`). |
| 3 | `src/lib/partnerService.ts:3445` | `public.fetch_admin_inquiry_dispatch_log_secure(p_country_code text DEFAULT NULL, p_limit integer DEFAULT 100)` | Require `super_admin` OR country-scoped `partner_manager` (confirm Flagged Item #2 for `editorial_lead`). Non-super-admin MUST filter strictly to authorised `country_code`(s) and reject cross-country `p_country_code` with `403`/exception. |
| 4 | `src/lib/partnerProposalService.ts:711` | `public.fetch_editorial_work_queue_secure(...)` (exact existing signature preserved) | Replace non-canonical `app_metadata.role` checks (`'admin'`, `'editor'`) with `idemo_internal` per-country check (`super_admin` global; `editorial_lead`/`curator`/`release_manager` strictly filtered to their active `studio_country_access` countries). |
| 5 | `src/lib/partnerProposalService.ts:843` | `public.curator_decide_proposal_secure(...)` (exact existing signature preserved) | Resolve proposal target `country_code` from DB; require `super_admin` OR country-scoped `editorial_lead` (confirm Flagged Item #6 on `curator` decision vs review-only boundary). Never allow drafting/review to confer publication. |

### Correction 4 — Distinct Editorial Management / Drafting vs. Publication Authority
- Drafting, editing, and proposal review (`editorial_lead`, `curator`) **never** automatically confer public publication authority.
- Public publication (`publish_*` / canonical-to-published transitions / `countries` public release) requires **all three**:
  1. Active country role in `studio_country_access` (`release_manager` or `editorial_lead` with conditional publication grant, or global `super_admin`);
  2. `studio_country_access.can_publish_public = TRUE` for that exact `(user_id, country_code)`;
  3. `countries.allow_franchise_direct_publish = TRUE` for that exact `country_code` (global `super_admin` retains override authority).
- `idemo_internal.user_can_publish_country(p_user_id UUID, p_country_code TEXT)` remains a separate, dedicated predicate from `idemo_internal.user_has_country_role(...)` — drafting helpers never call or bypass publication predicates.

### Correction 5 — Per-Country Role Non-Transferability
- Authority is always evaluated against the **exact target resource's `country_code`** (derived from the authoritative DB row, never solely from client request parameters) joined to `public.studio_country_access` where:
  - `user_id = p_user_id`
  - `country_code = UPPER(TRIM(v_target_country_code))`
  - `is_active = TRUE`
  - `assigned_role = ANY(p_required_roles)`
- Example invariant (verified in `2A.2c` negative tests): An operator with `(RS, partner_manager)` and `(HU, translator)` can manage partners in `RS` ONLY, can view/translate in `HU` ONLY, and receives `403` when attempting partner management in `HU`, editorial changes in `RS`, or any action in `HR`.
- Global `super_admin` (`auth.users.raw_app_meta_data->>'role' = 'super_admin'`, account active and not banned/deleted, and no single-country restriction) is the sole global authority across all countries.
- Legacy `public.studio_users` table queries (non-existent in schema) and `app_metadata.country_scope` single-string fallbacks are retired across all 5 Edge Functions in `2A.2b` in favour of the single DB source of truth (`public.studio_country_access` + `auth.users.raw_app_meta_data`).

---

## 2. Frozen D2 Role Capability Matrix (Single Source of Truth)

| Capability Domain | `super_admin` | `partner_manager` | `editorial_lead` | `curator` | `translator` | `release_manager` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Global cross-country authority | YES | NO | NO | NO | NO | NO |
| Country-wide commercial activation (`private_escapes /admin/toggle-country-activation`, `personal_requests /admin/toggle`) | YES | NO | NO | NO | NO | NO |
| Partner profile moderation (`POST /admin/profile-review`, `review_partner_profile_secure`) | YES | NO | NO | NO | NO | NO |
| Foundation submissions (`POST /foundation/submit`) | YES | NO | NO | NO | NO | NO |
| Country-scoped partner lifecycle & operational partner mgmt (`admin_update_partner_lifecycle_secure`, `/admin/partner-lifecycle`, `/admin/slot-reservations/*`) | YES | Own country | NO | NO | NO | NO |
| Country-scoped partner-level commercial permissions & offers (`private_escapes`, `partner_privileges`) | YES | Own country | NO | NO | NO | NO |
| Country-scoped editorial management & drafting | YES | NO | Own country | Own country (existing boundaries) | NO | NO |
| Country-scoped proposal decisions | YES | NO | Own country | **FLAGGED (#6)** | NO | NO |
| Translation & preview | YES | NO | Own country | NO | Own country | NO |
| Country-scoped public publication (requires BOTH `can_publish_public` AND `allow_franchise_direct_publish`) | YES (global) | NO | Own country (conditional) | NO | NO | Own country (conditional) |

---

## 3. Unresolved Capabilities Flagged for Explicit Creator Decision (No Expansion by Assumption)

Before freezing `2A.2b` Gate 2 for Gate 3 drafting, please confirm the intended role boundary for these **6** specific routes/RPCs (until confirmed, all 6 remain at their strictest existing / `super_admin`-only boundary):

| # | Route / RPC | Current / 2A.2a State | Specific Decision Needed |
|---|---|---|---|
| **F1** | `personal_requests`: `GET /admin/list` & `POST /admin/moderate` | Locked to `super_admin` only in `2A.2a` | Keep `super_admin`-only, OR grant country-scoped `partner_manager`? |
| **F2** | `partner_resolution`: `GET /admin/inquiry-monitor` & `fetch_admin_inquiry_dispatch_log_secure` | Currently `super_admin` + Studio roles | Grant to `super_admin` + country-scoped `partner_manager` only, OR also read-only to `editorial_lead`? |
| **F3** | `partner_resolution`: `GET /admin/profile-queue` & `fetch_partner_profile_review_queue_secure` | Currently `super_admin` (RPC) / Studio admin (Edge) | Keep `super_admin`-only (matching moderation), OR allow country-scoped `partner_manager` read-only queue visibility (while approval remains `super_admin`-only)? |
| **F4** | `partner_resolution`: `/studio/made-in-serbia/*` (`overview`, `review-capability`, `review-product-role`, `offer`, `product-links` — RS-only) | Currently unsplit Studio roles | Keep `super_admin`-only for now, OR split RS `partner_manager` (capability/offer) vs RS `editorial_lead` (product-role/links)? |
| **F5** | `editorial_workflow_engine`: `POST /admin/portfolio/override-match` & `approve_partner_portfolio_work_item_secure` | Currently `super_admin` / Studio | Assign to `super_admin` + country-scoped `partner_manager`, OR `super_admin` + `editorial_lead`? |
| **F6** | `editorial_workflow_engine`: `POST /admin/proposals/decide` & `curator_decide_proposal_secure` | Currently allows `curator` + `editorial_lead` | D2 grants `editorial_lead` "proposal decisions" and `curator` "proposal review under existing approved boundaries". Confirm whether `curator` keeps `curator_decide_proposal_secure` (`curator_approved`/`curator_rejected`) or becomes read/review-only while `editorial_lead` makes the decision. |

---

## 4. Exact Proposed `2A.2b` Implementation Scope (Minimal)

- **Database Migration (1 additive forward SQL + paired rollback SQL, no historical edits):**
  - `idemo_internal.resolve_studio_operator_authority(p_user_id UUID)` (returns `is_super_admin`, `is_account_active`, and active per-country `studio_country_access` grants + `countries.allow_franchise_direct_publish`).
  - `idemo_internal.user_has_country_role(p_user_id UUID, p_country_code TEXT, p_allowed_roles TEXT[])` (strict per-country `assigned_role` check + `super_admin` global).
  - `idemo_internal.user_can_publish_country(p_user_id UUID, p_country_code TEXT)` (separate publication predicate enforcing both `can_publish_public` and `allow_franchise_direct_publish`).
  - `public.idemo_resolve_studio_operator_authority_service(p_user_id UUID)` (`service_role`-only 1-line wrapper into `idemo_internal`, `REVOKE ALL FROM PUBLIC, anon, authenticated`).
  - Internal `idemo_internal` guard updates inside the 5 direct-called `public.*_secure` RPCs (preserving exact signatures, `GRANT EXECUTE TO authenticated`, and response contracts) + `service_role` reviewer/actor non-null enforcement on `service_role`-only admin RPCs.
  - Note on `idemo_internal` object count: Package `2A.1a` verified `1` object in `idemo_internal`; `2A.2b` will verify the exact updated count (`4` objects in `idemo_internal`, `0` privileges for `PUBLIC`/`anon`).
- **Edge Functions (5 files, replacing legacy `studio_users` & `app_metadata.country_scope` with single DB authority + Path B1 JWT forwarding where applicable):**
  - `supabase/functions/partner_resolution/index.ts`
  - `supabase/functions/editorial_workflow_engine/index.ts`
  - `supabase/functions/private_escapes/index.ts`
  - `supabase/functions/partner_privileges/index.ts`
  - `supabase/functions/personal_requests/index.ts`
- **Explicitly Untouched / Protected:**
  - Zero frontend changes (`src/*`), zero visual changes, zero historical migration edits, zero international activation, non-Super-Admin onboarding remains frozen, Package `2A.5` remains deferred.

---

## 5. Planned `2A.2c` Acceptance Matrix (Preview)

1. Direct authenticated RPC calls (`authenticated` JWT, real `auth.uid()`) for all 5 direct callers: positive & negative cross-country + wrong-role tests.
2. Edge Function calls with `service_role` DB client + Path B1 JWT forwarding: proves `auth.uid()` is never assumed under `service_role`, real operator UUID is preserved in audit columns, and forged `actor_id`/`country_code` is rejected.
3. Multi-country dual-role non-transferability test: user with `(RS, partner_manager)` + `(HU, translator)` passes own-country permitted actions and fails `403` on every transferred capability.
4. Publication separation test: `editorial_lead` with `can_publish_public = false` OR `countries.allow_franchise_direct_publish = false` can draft/review but is blocked `403` from publishing.
5. Zero regression for `super_admin`, anonymous visitors, and partner sessions across all 5 Edge Functions.
