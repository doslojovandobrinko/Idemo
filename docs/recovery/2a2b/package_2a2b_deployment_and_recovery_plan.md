# IDEMO — Package 2A.2b Deployment, Verification & Security-Preserving Recovery Plan

- **Governance Version:** `1.2` (Authoritative)
- **Stage Gate:** Gate 3 Isolated Preparation — **COMPLETE (All 5 Edge Functions + DB + Fail-Closed Hardening + Rollback Parity Verified 17/17)**
- **Live Workspace Application Source Status:** **100% Untouched** (Zero changes to `supabase/functions/*`, `src/*`, `supabase/migrations/*`)
- **Production Status:** **NO production SQL executed, NO deployment performed, NO GitHub push performed, NO international activation**
- **Scope Boundary:** Ninth-country prototype remains strictly under **Package `2A.3`** (excluded from `2A.2b`).

---

## 1. Step 1 — Complete Production Baseline Reconciliation (`6/6 EXACT MATCH — BLOCKER RESOLVED`)

All six authoritative production baseline files were verified byte-for-byte via SHA-256 before generating any `2A.2b` patch:

| File | Authoritative Production SHA-256 | Verified Source Used for Disposable Baseline | Status |
|---|---|---|---|
| `editorial_workflow_engine/index.ts` | `f0987c6370c7c7c42388052a67b024db19ac3114f227be3ab7f5d309833cf8f5` | `supabase/functions/editorial_workflow_engine/index.ts` | **EXACT MATCH** |
| `partner_privileges/index.ts` | `3d878f29770d8f63dcac6fa541fea44ee185ece7872189bb70cc46f30bb1965d` | `supabase/functions/partner_privileges/index.ts` | **EXACT MATCH** |
| `personal_requests/index.ts` | `46c84d3df6cff93f52696cb56c72d0263fe77e14ca5722e5628984fc082c0f68` | `supabase/functions/personal_requests/index.ts` | **EXACT MATCH** |
| `partner_resolution/index.ts` | `5d49fa8f80f3feac1cbe5aaf8f605dfe03d4f027bf49f76a5651a6c9c49c0403` | `supabase/functions/partner_resolution/index.ts` | **EXACT MATCH** |
| `private_escapes/index.ts` (Prod v7) | `646fb76f5ed879c66d07f75f228fbfc1f6f1ebddbbf7e235d3552edee47be8d3` | `docs/recovery/2a2b/original/private_escapes.original.index.ts` *(imported from Creator Prod v7; temporary public upload removed)* | **EXACT MATCH** |
| `private_escapes/commercial.ts` (Prod v7) | `e63e1c1d0ba647b2df8fbe0ecc2cda6fa4ff98fad95915a4b93e0fbc486ebd1a` | `docs/recovery/2a2b/original/private_escapes.original.commercial.ts` *(imported from Creator Prod v7; temporary public upload removed)* | **EXACT MATCH (BYTE-IDENTICAL, UNCHANGED)** |

- **Workspace Divergence Note (Preserved Intact):** Live workspace `supabase/functions/private_escapes/index.ts` (`e08f8d40...`) and `commercial.ts` (`a01cb306...`) remain untouched. All `2A.2b` Private Escapes artifacts were generated strictly from the verified production v7 copies so existing production commercial behaviour (direct publication, Legal Hold, Stage 1 anonymity, BigInt discount rules, and Super-Admin-only country activation toggle) is preserved verbatim with zero unrelated workspace changes.

---

## 2. Finalised Capability Matrix (D1, D2, F1–F6 & Fail-Closed Country Hardening)

| Capability Area | Authorised Roles | Scope / Controls |
|---|---|---|
| **Single Country Authority** | `public.studio_country_access` (`assigned_role`, `is_active`, `can_publish_public`) + `auth.users` (`deleted_at IS NULL`, not banned) | Zero dependency on missing `public.studio_users` or legacy `app_metadata.country_scope`. Per-country role never transfers across countries. Global `super_admin` retains global authority even with `0` country grants. |
| **F1 — `personal_requests` (`/admin/list`, `/admin/moderate`)** | Global `super_admin`, country-scoped `partner_manager` | Country-filtered; `/admin/toggle` remains **`super_admin`-only**. |
| **F2 — Inquiry Dispatch Monitor (`/admin/inquiry-monitor`, `fetch_admin_inquiry_dispatch_log_secure`)** | Global `super_admin`, country-scoped `partner_manager` | Verified operator JWT forwarded to Postgres (`createUserScopedClient`); requires non-blank `i.country_code` and matching `p.country_code` when matched; missing/conflicting rows fail closed (`NULL`, zero `'RS'` fallback). |
| **F3 — Partner Profile Review Queue & Moderation** | Read-only queue (`/admin/profile-queue`, `fetch_partner_profile_review_queue_secure`): global `super_admin` + country-scoped `partner_manager`. Moderation (`POST /admin/profile-review`): **`super_admin`-only**. | Strict separation between country-scoped queue visibility and Super-Admin-only moderation. |
| **F4 — Made in Serbia (`/studio/made-in-serbia/*`)** | **`super_admin`-only** | Locked exclusively to verified active `super_admin` during this phase. |
| **F5 — Portfolio Matching (`/admin/portfolio/override-match`, `partner.portfolio.submission` actions)** | Global `super_admin`, country-scoped `partner_manager` | Target country resolved server-side from `partners.country_code` / work item scope. |
| **F6 — Partner Proposals (`studio_read_partner_proposals`, `studio_read_proposal_rev_history`, `fetch_authoritative_partner_proposals_secure`, `curator_decide_proposal_secure`, `/admin/proposals`, `/admin/proposals/decide`)** | Read/Review: global `super_admin`, country-scoped `editorial_lead`, country-scoped `curator`. Decisions: global `super_admin`, country-scoped `editorial_lead` **ONLY** (`curator` prepares/reviews, cannot decide). | Strict fail-closed country validation: both `partners.country_code` and `partner_proposals.country_code` must be non-blank and equal (missing or conflicting assignments fail closed with `NULL` / `COUNTRY_ASSIGNMENT_INVALID`, zero `'RS'` fallback). |
| **Private Escapes (`private_escapes/index.ts`, `commercial.ts` untouched)** | `/admin/offers`, `/admin/offers/review`: global `super_admin`, country-scoped `partner_manager` (single or multi-country). `/admin/toggle-country-activation`: **`super_admin`-only**. | `commercial.ts` preserved byte-for-byte (`e63e1c1d...`). Conflicting/missing `offer.country_code` vs `partner.country_code` fails closed (`403 COUNTRY_ASSIGNMENT_INVALID` / excluded from non-Super-Admin listing). Partner session fails closed (`403 PARTNER_COUNTRY_MISSING`) when `partnerRow.country_code` is blank (zero `'RS'` fallback). |
| **Partner Privileges (`partner_privileges/index.ts`)** | `/admin/partners`, `/admin/pause`, `/admin/resume`, `/admin/audit`: global `super_admin`, country-scoped `partner_manager`. | Removed unintended `|| "RS"` fallback on `/admin/pause` and `/admin/resume` so missing `country_code` fails closed (`403`). |
| **Publication Separation** | Global `super_admin`, OR country-scoped `editorial_lead` / `release_manager` **ONLY WHEN BOTH** `studio_country_access.can_publish_public = TRUE` **AND** `countries.allow_franchise_direct_publish = TRUE` | `partner_manager`, `curator`, and `translator` can NEVER publish even if `can_publish_public = TRUE`. |
| **Direct RPCs & Dual-Path Identity Propagation** | All 5 direct-called RPCs keep exact signatures, `authenticated` grants, and JSON contracts while requiring real `auth.uid() IS NOT NULL`. | Edge Functions forward verified operator JWT via `createUserScopedClient` (`SUPABASE_ANON_KEY` + `Bearer <token>`). Raw `service_role` calls (`auth.uid() IS NULL`) fail closed (`UNAUTHORIZED`). `public.idemo_resolve_studio_operator_authority_service(UUID)` is strictly `service_role`-only (`REVOKE ALL FROM PUBLIC, anon, authenticated`). |
| **`x-partner-session` Isolation** | Partner sessions rejected (`403`) on all Studio admin routes across all 5 Edge Functions even if paired with an `Authorization` header. | Preserves public visitor and partner portal continuity. |

---

## 3. Complete Artifact Inventory & SHA-256 Verification

| Artifact | Path | SHA-256 |
|---|---|---|
| **Forward SQL** | `docs/recovery/2a2b/package_2a2b_forward.sql` | `869e9637b0fd53eab4b44aaaf55bf46a69ee1e1bdd21e9d3513632bfdd032d94` |
| **Emergency Rollback SQL** | `docs/recovery/2a2b/package_2a2b_rollback_emergency.sql` | `b823729d4c1093048f93c2f84dae4c72a040e325647494d24b619a1b8b9c132b` |
| **Unified 5-Function Patch** | `docs/recovery/2a2b/package_2a2b_edge_functions.patch` | `9d25ff198999e1b31ca62d87b78e5e93eb1ae09351e89aab300f0cb1816cadcc` |
| **Isolated Verification Runner** | `docs/recovery/2a2b/package_2a2b_isolated_verification_runner.mjs` | `fc2831f7f81e74e9327e93cfb02b306621d89bb974c8063742d3680100347b8a` |
| **Checksum Manifest** | `docs/recovery/2a2b/MANIFEST_SHA256.txt` | *(Verified via `sha256sum -c`)* |

### Edge Function Baselines (`original/`) vs. Tested Replacements (`deploy/`)

| Edge Function File | Production Original SHA-256 (`original/`) | `2A.2b` Tested Replacement SHA-256 (`deploy/`) |
|---|---|---|
| `partner_resolution/index.ts` | `5d49fa8f80f3feac1cbe5aaf8f605dfe03d4f027bf49f76a5651a6c9c49c0403` | `e6d0f402b9b3e40d0df962dd30b90ea5d9cd71c91e76a58cee6f0ed32e0f34de` |
| `editorial_workflow_engine/index.ts` | `f0987c6370c7c7c42388052a67b024db19ac3114f227be3ab7f5d309833cf8f5` | `dc9e265854fe5ee7505fbe9281b4fb3eb186cd8e6e20ca2adad6e4bf7e89b482` |
| `partner_privileges/index.ts` | `3d878f29770d8f63dcac6fa541fea44ee185ece7872189bb70cc46f30bb1965d` | `9fc81835848ef1d5d6e3712cbe6a0eed27b407fa3b1877bfe230cb145077cafb` |
| `personal_requests/index.ts` | `46c84d3df6cff93f52696cb56c72d0263fe77e14ca5722e5628984fc082c0f68` | `38b43bc667e615325d3a25b26f023d7dec1acd09538ff3f0bd03800dc269280e` |
| `private_escapes/index.ts` | `646fb76f5ed879c66d07f75f228fbfc1f6f1ebddbbf7e235d3552edee47be8d3` | `2b7b50558bcd92cb7c46acf6e99593d591f13bf2c451bf9c5d26193e8abef320` |
| `private_escapes/commercial.ts` | `e63e1c1d0ba647b2df8fbe0ecc2cda6fa4ff98fad95915a4b93e0fbc486ebd1a` | `e63e1c1d0ba647b2df8fbe0ecc2cda6fa4ff98fad95915a4b93e0fbc486ebd1a` *(UNCHANGED)* |

---

## 4. Isolated Verification Evidence (`17/17 PASSED, 0 FAILED`)

Executed via `node docs/recovery/2a2b/package_2a2b_isolated_verification_runner.mjs` against real PostgreSQL 17 (`@electric-sql/pglite`) + `git apply` + `esbuild`-compiled disposable copies of all **5** Edge Functions + untouched `commercial.ts` (plus rolled-back original `2A.2a` Edge Functions):

| Scenario | Result | Verified Behaviour |
|---|---|---|
| **S0** — 5-Function Baseline, Patch, Reverse & `commercial.ts` Immutability | **PASS** | All 5 Edge Functions verified forward (`git apply`), reverse (`git apply -R`), and byte-identical to `deploy/` & `original/`; `private_escapes/commercial.ts` confirmed byte-identical (`e63e1c1d...`) with zero diff. |
| **S1** — Existing Super Admin (`0` country grants, All 5 Functions) | **PASS** | Full authority across `RS/ME/HR/HU` on scope, direct RPCs, and all Super-Admin-only Edge routes (`/foundation/submit`, `/admin/profile-review`, `/studio/made-in-serbia/overview`, `/admin/toggle`, `private_escapes /admin/toggle-country-activation`). |
| **S2** — Single-Country Operator (`HU partner_manager`, All 5 Functions) | **PASS** | Allowed across all HU `partner_manager` paths (including `private_escapes` offers/review, `partner_privileges`, `personal_requests`); `403` denied on country toggle, profile moderation, Made in Serbia, proposals, and RS targets. |
| **S3** — Multi-Country Operator (Different Roles, All 5 Functions) | **PASS** | `RS=partner_manager`, `HU=editorial_lead(no pub)`, `ME=curator`, `HR=translator`: zero cross-country role transfer across all 5 functions; ME curator read-only (`403` on decide); HR translator preview-only; HU `editorial_lead` denied `private_escapes`. |
| **S4** — Cross-Country Access Denial (All 5 Edge Functions) | **PASS** | All 11 cross-country probe paths across all 5 Edge Functions and direct RPCs returned explicit `403` / `COUNTRY_SCOPE_FORBIDDEN`. |
| **S5** — Inactive, Revoked, Banned & Deleted Operators | **PASS** | `is_active=false`, mid-session deleted grant, banned Super Admin (`banned_until`), and `deleted_at` account all failed closed (`403` / `FORBIDDEN`) across DB and all 5 Edge Functions. |
| **S6** — Direct RPC/Edge Consistency & No `service_role` Substitution | **PASS** | Real `auth.uid()` persisted in `audit_logs` & `curator_decision`; 5/5 raw `service_role` RPC calls returned `UNAUTHORIZED`; `authenticated` denied (`permission denied`) on `idemo_resolve_studio_operator_authority_service`. |
| **S7** — Drafting vs. Publication Separation | **PASS** | Dual publication controls verified; RS `editorial_lead(can_publish_public=false)`, ME `release_manager(allow_franchise_direct_publish=false)`, RS `partner_manager`, and RS `curator` blocked (`403 PUBLISH_FORBIDDEN`); RS `release_manager` allowed (`200`) and denied partner lifecycle (`403`). |
| **S8** — Visitor, Partner & Private Escapes Commercial Continuity + `x-partner-session` Isolation | **PASS** | Public routes (`/partner_privileges/public`, `/personal_requests/config`, `private_escapes /public/offers`), Stage 1 anonymity, HU Legal Hold, direct publication, 19.99% BigInt rejection, and 5/5 `x-partner-session` Studio admin blocks verified. |
| **S9** — Existing `2A.1` & `2A.2a` Protections Preserved | **PASS** | Exact `6` objects in `idemo_internal`, `0` `PUBLIC`/`anon` EXECUTE grants on all protected functions, `/foundation/submit` strictly Super-Admin-only. |
| **S10** — Existing 4-Country Functionality (`RS/ME/HR/HU`) | **PASS** | `LIVE` `RS` publicly visible; `ME/HR/HU` hidden from anon and ordinary authenticated users. |
| **S11** — No New-Country Leakage (5th Draft Country `SI`) | **PASS** | Zero `SI` data leakage to anon, ordinary users, or `RS/ME/HR/HU` operators; `SI` operator sees only `SI`; global Super Admin sees `SI`. |
| **S14** — Missing & Conflicting Country Assignments Fail Closed (Zero `'RS'` Fallback) | **PASS** | Conflicting `(HU partner, RS proposal)` and missing `(NULL partner)` assignments excluded from non-Super-Admin RLS/RPC and rejected on decision with `COUNTRY_ASSIGNMENT_INVALID`; mismatched inquiry/partner hidden in inquiry monitor; missing `partner_privileges` country denied (`403`); conflicting/missing `private_escapes` offers hidden & rejected (`403 COUNTRY_ASSIGNMENT_INVALID`); blank-country partner session rejected (`403 PARTNER_COUNTRY_MISSING`) with zero `'RS'` fallback. |
| **S15** — `resolveWorkItemCountry` Authoritative DB Precedence & Fail-Closed | **PASS** | Spoofed `proposed_value.country_code`, conflicting DB references (`scope_id` vs `entity_id`), missing DB country on referenced partner, payload-only unbacked items, and payload vs provenance mismatches all failed closed (`403` / excluded from `/admin/queue`); valid DB-backed RS work item without payload `country_code` resolved authoritatively (`200` for RS `editorial_lead`). |
| **S12** — Security-Preserving Emergency Rollback & Reapplication | **PASS** | Rollback preserved `2A.1a` (`1` object in `idemo_internal`), failed closed all non-Super-Admin direct RPCs/RLS (`0` rows / `FORBIDDEN`), and reapplied `package_2a2b_forward.sql` cleanly (`6` objects). |
| **S16** — Rollback Verified Super Admin Enforcement Across All 5 RPCs & Original Edge Functions | **PASS** | All 5 rollback RPCs strictly restricted to verified active Super Admin (direct `authenticated` Super Admin succeeded across all 5 RPCs preserving full proposal/lifecycle/monitor/queue contracts); unattributed `service_role` calls failed closed (`UNAUTHORIZED`) across all 5 RPCs and through actual rolled-back original `2A.2a` Edge Functions (`editorial_workflow_engine` `GET /admin/proposals` proposal listing, `partner_resolution` `POST /admin/partner-lifecycle` & `GET /admin/inquiry-monitor`); non-Super-Admin & banned Super Admin blocked (`403 FORBIDDEN`) on rolled-back `POST /admin/proposals/decide`, while verified active Super Admin `p_actor_id` approval created proprietary `recommendations` row, `recommendation_partner_eligibility`, `proposal_revision_history`, and governed draft work item (and failed closed `PREREQUISITE_PROFILE_NOT_APPROVED` on unapproved passport `ASSIGNMENT`). |
| **S13** — Live Workspace Immutability | **PASS** | All 5 live workspace Edge Functions remained byte-for-byte identical before and after isolated verification. |

---

## 5. Production Deployment Sequence (Requires Separate Gate 5 Approval)

> **STOP — DO NOT EXECUTE WITHOUT EXPLICIT GATE 5 DEPLOYMENT APPROVAL.**

1. **Database First (Atomic Transaction):**
   - Execute `docs/recovery/2a2b/package_2a2b_forward.sql` (`869e9637...`) in Supabase SQL Editor.
   - Verify transaction commits cleanly (built-in preflight + postflight verify `6` objects in `idemo_internal`, `0` `PUBLIC`/`anon` EXECUTE grants, and `authenticated` denied on `idemo_resolve_studio_operator_authority_service`).
2. **Edge Function Deployment (All 5 Functions, Preserve `--no-verify-jwt`):**
   - Deploy from `docs/recovery/2a2b/deploy/`:
     1. `partner_resolution` (`partner_resolution.index.ts`)
     2. `editorial_workflow_engine` (`editorial_workflow_engine.index.ts`)
     3. `partner_privileges` (`partner_privileges.index.ts`)
     4. `personal_requests` (`personal_requests.index.ts`)
     5. `private_escapes` (`private_escapes.index.ts` alongside unchanged `private_escapes.commercial.ts` `e63e1c1d...`)
   - Confirm `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are set in Supabase Edge secrets.
   - Preserve `--no-verify-jwt` on functions serving public visitor or partner-session routes; never rely on gateway `verify_jwt` as an authorisation boundary.
3. **Production Post-Deploy Smoke Verification (Read-Only):**
   - Verify Super Admin login (`idemo_get_my_studio_country_scope()` returns `RS, ME, HR, HU`), public routes (`GET /partner_privileges/public?country_code=RS`, `GET /personal_requests/config?country=RS`, `GET /private_escapes/public/offers?country_code=RS`), and unauthenticated `401` on Studio admin endpoints.
   - Keep `RS` as the only `LIVE` country; do NOT onboard non-Super-Admin accounts or activate international countries until approved.

---

## 6. Security-Preserving Emergency Recovery Plan

If any production defect occurs after deploying Package `2A.2b`:

1. **Roll Back All 5 Edge Functions First** (so no function calls the `2A.2b` service bridge after SQL rollback):
   - Redeploy exact pre-`2A.2b` production originals from `docs/recovery/2a2b/original/`:
     - `partner_resolution.original.index.ts` (`5d49fa8f...`)
     - `editorial_workflow_engine.original.index.ts` (`f0987c63...`)
     - `partner_privileges.original.index.ts` (`3d878f29...`)
     - `personal_requests.original.index.ts` (`46c84d3d...`)
     - `private_escapes.original.index.ts` (`646fb76f...`) + `private_escapes.original.commercial.ts` (`e63e1c1d...`)
   - **Critical Security Rule:** Gateway JWT verification alone (`verify_jwt = true`) is NEVER sufficient Super Admin or country-operator authorisation; every Studio endpoint MUST enforce server-side `auth.getUser(token)` and role/country verification.
2. **Execute Security-Preserving Emergency SQL Rollback:**
   - Run `docs/recovery/2a2b/package_2a2b_rollback_emergency.sql` (`b823729d...`) in Supabase SQL Editor.
   - Confirms `1` function remains in `idemo_internal` (`idemo_internal.can_read_inactive_editorial_pillars()` from `2A.1a`), restricts all 5 administrative RPCs strictly to verified active Super Admin authority (failing closed with `UNAUTHORIZED` whenever verified identity is unavailable, including unattributed `service_role` calls from rolled-back `2A.2a` Edge Functions), preserves full production business contracts across all 5 RPCs (including proprietary recommendation creation, eligibility, exclusivity, passport prerequisite, and revision history in `curator_decide_proposal_secure` for both direct `authenticated` Super Admin and verified active Super Admin `p_actor_id`), fails closed all non-Super-Admin access (zero fail-open regression), and allows clean reapplication of `package_2a2b_forward.sql` after root-cause fix.
