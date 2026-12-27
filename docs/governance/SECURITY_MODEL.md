# Security Model

## Purpose and Scope

This document defines the end-to-end security architecture, credential governance, access control policies, and data protection standards for the IDEMO platform. In compliance with `/docs/governance/IDEMO_PLATFORM_CONSTITUTION.md` Sections 5 and 10, security policies are strictly enforced at the API and database levels.

---

## Core Security Architecture

```
[ Public Client ]
       │
       ▼  (JWT / Public Token / Anon Role)
[ Supabase PostgREST & Edge Functions ] ──► (RLS Policies & Grants)
       │
       ▼  (Service Role Key - Restricted to Edge Functions & Backend RPCs)
[ PostgreSQL Database (SECURITY DEFINER RPCs) ]
```

---

## Access Control & Authentication

### 1. Row Level Security (RLS)
* Every table in the `public` schema MUST have RLS explicitly enabled.
* Public table reads are restricted strictly to published content (`public.recommendations`, `public.collections`).
* Operational tables (`public.inquiries`, `public.notification_outbox`, `public.audit_logs`) MUST deny direct SELECT/INSERT/UPDATE from `anon` and `authenticated` roles.
* Interactions with operational tables MUST occur through audited `SECURITY DEFINER` RPCs or `service_role` Edge Functions.

### 2. Privilege Escalation Defense
* Function permissions MUST be explicitly defined using `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated;` and `GRANT EXECUTE ... TO service_role;` (or strictly minimal `authenticated` grants where RPCs internally enforce `auth.uid()` and DB-verified authority).
* All PL/pgSQL functions MUST explicitly set an empty search path: `SET search_path = '';` and reference fully qualified schema objects to prevent search path hijacking attacks.

### 3. Country-Scoped Franchise Authority & Fail-Closed Boundaries (Governance 1.3)
* **Single Authority Architecture:** Franchise operational authority reuses existing `public.creator_authority_registry` (Global Creator) and `public.studio_country_access` (adding `assigned_role = 'country_super_admin'`). Parallel RBAC systems are prohibited.
* **Live Server-Side Re-Verification:** Every RPC, Storage RLS policy, and Edge Function MUST re-verify current, unrevoked database identity and grant status (`studio_country_access.is_active = TRUE`, confirmed and unbanned `auth.users` account) on every operation. Client JWT claims, displayed role labels, selected country state, email matches, `localStorage`, or `DEV` prefixes MUST NEVER grant authority.
* **Authoritative Row & Path Country Binding:** Every country-scoped read, write, media stage/approval, team management action, and release operation MUST validate the actual database row's `country_code` (`recommendations`, `recommendation_media_assets`, `destination_manifests`, `countries`) and canonical Storage object paths (`^countries/[a-z]{2,8}/...`, explicitly rejecting path traversal `..` and unregistered/unauthorized country scopes) rather than trusting client-supplied country codes alone.
* **Exclusive Creator Controls:** Franchise `country_super_admin` appointment/revocation, new-country record creation, toggling `countries.allow_franchise_direct_publish`, and initial country activation/re-activation to `LIVE` are exclusively enforced server-side for `idemo_internal.user_is_creator`.
* **Post-Activation Publish Gate & Test Country Lock:** Country Super Admin release publication/rollback is permitted ONLY for an already-`LIVE`, non-test country (`public_launch_status = 'LIVE'`, `is_test_country = FALSE`) where both `countries.allow_franchise_direct_publish = TRUE` and `studio_country_access.can_publish_public = TRUE`. Synthetic test countries (`ZZ` / `is_test_country = TRUE`) remain permanently non-public for all roles.
* **Fail-Closed Client UI:** Frontend capability flags (`canApproveMedia`, `canManageCountryTeam`, `canPublishLiveUpdates`, `canActivateCountry`) MUST be strictly server-derived from `idemo_get_my_studio_country_scope()` and default to `false` whenever offline, unauthenticated, or malformed.

---

## Secret Governance

### 1. Strict Exclusion of Secrets from Frontend
* Service-role keys, worker authorization secrets (`NOTIFICATION_WORKER_SECRET`), and Gemini API keys MUST NEVER be committed to Git, stored in React source files, or exposed via `VITE_` prefixed environment variables.
* Client bundles are audited to guarantee zero secret leakage.

### 2. Secret Management in Server Environments
* Secrets are injected into Supabase Edge Functions exclusively via encrypted Deno environment variables (`Deno.env.get(...)`).
* Edge Functions MUST validate secret existence on boot and fail securely if unconfigured.

---

## Audit Logging & Immutability

1. **Transactional Audit Ledger**: Material events (inquiry creation, match transition, watchdog runs, notification failures, Principle 40 media staging/approval, franchise `country_super_admin` appointment/revocation, publish entitlement changes, team invitations/revocations, and country releases/rollbacks) write an immutable entry to `public.audit_logs` capturing `actor_auth_user_id`, authoritative `actor_role`/authority scope (`creator` vs `country_super_admin` vs `super_admin`), `country_code`, resource UUID, result, and UTC timestamp.
2. **PII Protection**: Visitor phone numbers and emails are masked in public logs and accessible only via validated visitor token RPCs.

---

## Cross References

* `/docs/governance/IDEMO_PLATFORM_CONSTITUTION.md` (Section 5, 10)
* `/docs/governance/API_CONTRACT_SPECIFICATION.md`
* `/docs/governance/AI_INTEGRATION_POLICY.md`
* `/docs/governance/EDITORIAL_PUBLISHING_POLICY.md`
* `/docs/governance/GOVERNANCE_VERSION.md` (Version 1.3)
