# IDEMO — Final Automated Country Onboarding Deployment & Recovery Runbook
**Governance Version:** 1.2 (Principles 26, 28–41)  
**Gate Status:** STOP AT GATE 5 (Awaiting explicit Creator approval before any production execution)

---

## 1. Verified Production Baseline (DO NOT REPEAT)
Independent Supabase verification already confirmed the following are live and operational in production:
- `20261226040000_package_2a3_audit_resource_uuid_hotfix.sql` — **ALREADY DEPLOYED (skip)**
- `public.system_settings['recommendation_media_upload_enabled'] = 'true'` — **ALREADY SET (skip)**
- Live countries `RS`, `ME`, `HR`, `HU` — **PRESERVED UNTOUCHED**
- Spain (`ES`) `26` persisted draft recommendations — **PRESERVED UNTOUCHED**
- Duplicate undeployed migration `20261226060000_package_2a3_bulk_media_import_approval.sql` — **DELETED (replaced by `20261226070000`)**
- Undeployed `20261226050000_package_2a3_mandatory_country_media_standard.sql` — **SUPERSEDED & INTEGRATED directly inside `20261226070000`** (do not run `050000` separately)

---

## 2. Consolidated Deployment Execution Order (After Gate 5 Approval)

### Step 1 — Database Migration (Single Consolidated SQL File)
Execute in Supabase SQL Editor or via `supabase db push`:
1. `supabase/migrations/20261226070000_package_2a3_final_automated_country_onboarding.sql`

*What it applies (100% additive & idempotent):*
- `idemo_internal.user_is_creator(UUID)` & `public.idemo_is_creator()` (explicit, unique, server-enforced Creator registry; NEVER inferred from Super Admin).
- Strict fresh MFA guard `idemo_internal.caller_has_fresh_aal2_mfa(600)` requiring server-verified `aal = 'aal2'` AND explicit `amr` MFA challenge evidence within `600` seconds (no JWT `iat` fallback; missing, malformed, or stale evidence fails closed).
- Preserves and reuses already-deployed `20261226040000` `idemo_internal.country_audit_resource_uuid(TEXT)` untouched (verified in preflight).
- Safe `anon` SELECT policy on `public.countries` (exposes ONLY `public_launch_status = 'LIVE' AND is_test_country = FALSE`) preserving existing table privileges and unrelated policies.
- Extended `public.idemo_get_my_studio_country_scope()` returning `is_creator`, `is_designated_successor`, and `config`.
- `public.idemo_update_country_presentation_config_secure(...)` for Country Selector artwork URL & welcome headlines.
- Additive columns & indexes on existing `public.recommendation_media_assets` + private `recommendation-media` Storage RLS policies (`idemo_super_admin_{insert,select,update}_country_recommendation_media`).
- Unified media staging & Creator-only approval RPCs (`idemo_stage_country_media_asset_secure`, `idemo_creator_approve_recommendation_media_secure` + alias `idemo_apply_recommendation_media_approval_secure`).
- Integrated Mandatory Country Media Standard (`30` distinct Creator-approved heroes + `5/5` ROOTS + provenance/licence/attribution) and Seven-Language (`EN, SR, DE, ES, HU, RU, ZH`) server evaluators & extended `idemo_get_country_readiness_summary_secure`.
- Authoritative `public.destination_manifests` table + Creator release RPCs (`prepare`, `mark_failed`, `commit`, `rollback`, `list`) + `idemo_stage_published_recommendation_revision_secure` + `idemo_list_my_pending_team_invitations_secure`.
- Activation safeguard triggers blocking `is_test_country = TRUE`, incomplete media, missing ROOTS, or incomplete 7 languages while preserving `RS`/`ME`/`HR`/`HU`.
- Built-in postflight assertion guaranteeing zero `anon` execute grants on all privileged RPCs and zero `anon`/`authenticated` execute grants on internal Creator bootstrap/emergency functions.

### Step 2 — Supabase Edge Function Deployment
Deploy the updated Edge Function:
2. `supabase/functions/editorial_workflow_engine/index.ts`
   - Command: `supabase functions deploy editorial_workflow_engine`
   - Required existing secrets: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
   - Adds Creator-authenticated routes:
     - `POST /editorial_workflow_engine/country-releases/publish` (calls `prepare` -> copies approved hero/gallery WebP files from private `recommendation-media` to public `idemo-public-assets` -> calls `commit`; on any failure deletes newly copied public objects and calls `mark_failed`).
     - `POST /editorial_workflow_engine/country-releases/rollback` (calls `idemo_rollback_country_release_secure`).
   - Verify `studio_team_invitations` Edge Function remains deployed (unchanged, already handles invitation email dispatch & cancellation).

### Step 3 — Frontend Build & Publication
3. Build and publish the updated frontend bundle (`npm run build`).
   - Automatically bootstraps live non-test countries from `public.countries` on visitor startup (`bootstrapLiveCountriesFromSupabase`).
   - Automatically activates confirmed invited team members on Studio sign-in (`activatePendingCountryTeamInvitationsOnLogin`).
   - Exposes Creator-only Media Approval, 7-language editor (`EN, SR, DE, ES, HU, RU, ZH`), Country Presentation artwork/headline config, Creator server-side Publish & Rollback, Team & Access Creator Continuity, and updated embedded Admin Guide.

---

## 3. Post-Deployment Smoke Verification Queries (Read-Only)

```sql
-- 1. Confirm live countries & Spain 26 drafts untouched
SELECT code, public_launch_status, COALESCE(is_test_country, FALSE) AS is_test
FROM public.countries
ORDER BY code;

SELECT country_code, COUNT(*) AS rec_count
FROM public.recommendations
WHERE country_code IN ('RS', 'ME', 'HR', 'HU', 'ES')
GROUP BY country_code
ORDER BY country_code;

-- 2. Confirm Creator-only RPC & zero anon grants
SELECT routine_name
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name IN (
    'idemo_is_creator',
    'idemo_stage_country_media_asset_secure',
    'idemo_creator_approve_recommendation_media_secure',
    'idemo_prepare_country_release_secure',
    'idemo_commit_country_release_secure',
    'idemo_rollback_country_release_secure',
    'idemo_stage_published_recommendation_revision_secure',
    'idemo_list_my_pending_team_invitations_secure',
    'idemo_get_creator_continuity_status_secure',
    'idemo_nominate_designated_successor_secure',
    'idemo_revoke_designated_successor_secure',
    'idemo_transfer_creator_authority_voluntary_secure'
  )
ORDER BY routine_name;
```

---

## 4. Recovery & Rollback Procedures

### Scenario A — Failed Country Release Mid-Publish (Automatic Self-Healing)
- `POST /country-releases/publish` catches any Storage copy or commit failure, deletes all newly uploaded objects under `idemo-public-assets/countries/{CC}/releases/{version}/...`, and calls `idemo_mark_country_release_failed_secure(release_id, error)`.
- Country stays in its prior status (`STUDIO_DRAFT` or prior `LIVE` release); zero draft or broken assets are exposed publicly.
- Creator may safely retry publishing the same or incremented version once the underlying issue is fixed.

### Scenario B — Live Country Release Rollback (Creator One-Click in Studio)
- Open **Studio → Publications** for the affected country as Creator.
- Click **Rollback to Previous Release** (or **Rollback to this** beside any `SUPERSEDED` release row in the ledger).
- The server atomically restores the target `destination_manifests` row to `ACTIVE`, marks the faulty release `ROLLED_BACK`, and restores recommendation published snapshots/URLs from the target manifest snapshot.

### Scenario C — Full Migration Rollback (Database + Function + Frontend — Fully Self-Contained)
1. Re-deploy prior frontend bundle and prior `editorial_workflow_engine` Edge Function revision.
2. Execute `docs/recovery/2a3_final_automated_onboarding_checkpoint/ROLLBACK_20261226070000.sql`.
   - **Self-contained restoration (no re-execution of older migrations required):** Automatically restores the exact verified pre-migration baseline definitions, dependencies, and privileges for `public.idemo_user_has_country_access(TEXT)` (`2A.2b`), `public.idemo_get_my_studio_country_scope()` (`20261226010000`), and `public.idemo_get_country_readiness_summary_secure(TEXT)` (`20261226030000`).
   - **Exact RLS rollback:** Drops ONLY the three `storage.objects` policies created by `070000` (`idemo_super_admin_{insert,select,update}_country_recommendation_media`) and restores the exact pre-migration `public.countries` baseline policies (`countries_anon_live`, `countries_auth_read`), preserving all pre-existing storage/country policies and table privileges.
   - **Hotfix & baseline data preservation:** Preserves `20261226040000` (`idemo_internal.country_audit_resource_uuid(TEXT)` and all `040000` hotfix RPCs), `RS`/`ME`/`HR`/`HU`, Spain's 26 draft recommendations, and `recommendation_media_assets` 100% untouched.
   - **Retained history immutability:** Non-empty `destination_manifests`, `creator_authority_registry`, and `creator_designated_successor` tables are preserved with RLS enabled, write privileges revoked, and `BEFORE INSERT OR UPDATE OR DELETE` immutability triggers (`trg_protect_retained_creator_*_ledger` + `trg_prevent_creator_*_delete`) preventing unauthorized modification or deletion. Clean reapplication of `20261226070000` automatically removes the rollback freeze triggers while keeping delete protection intact.
   - **In-transaction postflight verification:** Confirms `040000` hotfix survival, restored Studio RPC privileges, and zero dangling references to dropped `070000` helpers before committing.

---

## 5. Creator Continuity & Controlled Succession Procedures (Proposed Principle 42)

### 5A. Mandatory One-Time Explicit Creator Identity Selection (Immediately After Deploying `070000`)
`20261226070000` intentionally leaves `public.creator_authority_registry` **EMPTY** and **NEVER** assumes which existing Super Admin account is the Creator. Existing Super Admin operational permissions remain active throughout; Creator-only media approval, country publication, rollback, and succession controls fail closed until the Creator runs this explicit one-time binding in Supabase SQL Editor (`postgres` role):

```sql
-- Step 1: Inspect candidate verified accounts (read-only; NEVER guess the UUID)
SELECT id, email, email_confirmed_at, raw_app_meta_data ->> 'role' AS role
FROM auth.users
WHERE deleted_at IS NULL AND banned_until IS NULL AND email_confirmed_at IS NOT NULL
ORDER BY created_at ASC;

-- Step 2: Explicitly bind the ONE chosen Creator account UUID (one-time)
SELECT idemo_internal.bootstrap_initial_creator_authority(
  '<EXPLICIT_CREATOR_USER_UUID>'::uuid,
  'Creator explicit post-deployment identity binding'
);
```

### 5B. Documented Emergency Custodian Succession Procedure (Never Self-Activatable)
- Neither a dormant Designated Successor nor any Super Admin can self-activate Creator authority.
- Account inactivity alone **NEVER** triggers succession.
- Emergency succession is executable ONLY by privileged database administration (`postgres` / `service_role`) after offline legal/custodian verification by **two distinct independent custodians** and confirmation that the target matches the Creator's nominated `DORMANT` Designated Successor with active verified MFA:

```sql
-- Step 1: Verify the currently registered ACTIVE Creator and DORMANT Designated Successor (read-only)
SELECT car.creator_user_id, u_c.email AS active_creator_email,
       cds.successor_user_id, u_s.email AS dormant_successor_email, cds.nominated_at
FROM public.creator_authority_registry car
JOIN auth.users u_c ON u_c.id = car.creator_user_id
LEFT JOIN public.creator_designated_successor cds ON cds.status = 'DORMANT'
LEFT JOIN auth.users u_s ON u_s.id = cds.successor_user_id
WHERE car.status = 'ACTIVE';

-- Step 2: Execute atomic Custodian-Verified Emergency Succession
SELECT idemo_internal.execute_emergency_creator_succession(
  p_case_reference                => '<CASE_REF_E_G_IDEMO-EMERG-2027-001>',
  p_custodian_1_name              => '<INDEPENDENT_CUSTODIAN_1_FULL_NAME>',
  p_custodian_2_name              => '<INDEPENDENT_CUSTODIAN_2_FULL_NAME>',
  p_verification_evidence_summary => '<DOCUMENTED_LEGAL_AND_IDENTITY_VERIFICATION_SUMMARY>',
  p_expected_successor_user_id    => '<VERIFIED_DORMANT_SUCCESSOR_UUID>'::uuid
);
```

- Immediately verifies that the previous Creator row moved to `EMERGENCY_REPLACED`, the successor moved to `ACTIVATED`, the new sole `ACTIVE` row was created with `authority_source = 'EMERGENCY_SUCCESSION'`, and an immutable `CREATOR_AUTHORITY_EMERGENCY_SUCCESSION` record was written to `public.audit_logs`.

---

## 6. Proposed Governance Amendment (For Separate Creator Approval — Governance Docs Untouched)

**Proposed Principle 42 — Creator Continuity, Exclusive Identity & Controlled Succession Invariant:**
> IDEMO shall at all times enforce at most one explicit, unique, server-verified active Creator identity (`public.creator_authority_registry`) and at most one optional dormant Designated Successor (`public.creator_designated_successor`). Super Admin status or operational roles shall never automatically confer Creator authority. Only the active Creator may nominate, replace, or revoke a Designated Successor, who must hold an independent verified account with enrolled Multi-Factor Authentication (MFA) and shall receive zero operational authority while dormant. Voluntary Creator transfer requires explicit Creator confirmation and fresh MFA (AAL2) verification; emergency succession requires documented verification by two independent custodians through a controlled recovery procedure and shall never be self-activated by a successor or Super Admin nor triggered by inactivity alone. Every binding, nomination, replacement, revocation, voluntary transfer, and emergency succession shall be atomic, immediately revoke outgoing Creator authority upon transfer, and preserve an immutable permanent audit history.
