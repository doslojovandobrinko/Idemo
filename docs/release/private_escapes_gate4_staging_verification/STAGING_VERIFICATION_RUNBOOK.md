# IDEMO Private Escapes — Gate 4 Executable Staging Verification Runbook

**Governance Version:** 1.2 (21 December 2026)  
**Scope:** Executable staging database verification package for the two remaining migrations.  
**Execution Status:** **NOT EXECUTED REMOTELY** (awaiting separate Gate 5 / staging execution approval).

---

## 1. Exact Migration & Rollback Order

### Forward Migration Order
1. `supabase/migrations/20261221000000_private_escapes_foundation.sql`
2. `supabase/migrations/20261221020000_private_escapes_direct_publication.sql`

> **Verified:** Zero migrations in `supabase/migrations/` set `countries.private_escapes_enabled = TRUE`. Both `20261221010000_enable_private_escapes_all_countries.sql` and its rollback were deleted.

### Reverse Rollback Order
1. `supabase/migrations/rollbacks/20261221020000_private_escapes_direct_publication_rollback.sql` *(self-contained: reverts direct-publication constraints, removes 5 additive columns, and restores foundation `public.create_private_escape_inquiry(...)`)*
2. `supabase/migrations/rollbacks/20261221000000_private_escapes_foundation_rollback.sql` *(blocks via `ROLLBACK_BLOCKED` if live `private_escape` inquiries exist; otherwise drops both tables, removes 6 additive columns, and restores all 6 baseline RPCs)*

---

## 2. Evaluation of `IDEMO STAGING 1` Supabase Project

### Inspected Workspace Evidence
- `.env.example`, `supabase/config.toml`, `docs/`, and runtime environment variables in this container contain **zero** `IDEMO STAGING 1` project URL, project reference ID, database connection string, or staging service-role secret.
- The only Supabase host present in repository audit files is `xapjtuvhrncxdlgqhckc.supabase.co` (production public asset host).
- **Conclusion:** This agent **cannot independently access or verify** `IDEMO STAGING 1` from this container.

### Mandatory Operator Isolation Checklist (Complete Before Running Remote SQL)
Before running any SQL against `IDEMO STAGING 1`, the Creator / operator must independently verify all 5 criteria:
1. **Distinct Project Ref:** Staging Supabase `project_ref` is **NOT** `xapjtuvhrncxdlgqhckc` and does not share database or Storage buckets with production.
2. **Zero Production Personal Data:** Confirm `public.inquiries` and `public.inquiry_private_contacts` on `IDEMO STAGING 1` contain zero live production visitor or hotel records.
3. **Separate Credentials:** Confirm staging uses a dedicated `STAGING_DB_URL` and staging-only `SUPABASE_SERVICE_ROLE_KEY`.
4. **Separate Storage Bucket:** Confirm private bucket `partner-passports` (`public = false`) exists on `IDEMO STAGING 1` and is isolated from production.
5. **Legal Hold Baseline:** Confirm `01_preflight_schema_check.sql` passes and `countries.private_escapes_enabled` is `FALSE` (or absent pre-migration) before and after verification.

---

## 3. Executable Staging Command Sequence (Do Not Run Without Approval)

```bash
# Require explicit non-production connection string
export STAGING_DB_URL="postgresql://postgres:<STAGING_PASSWORD>@db.<STAGING_PROJECT_REF>.supabase.co:5432/postgres?sslmode=require"

# Step 1: Read-only prerequisite schema check
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 \
  -f docs/release/private_escapes_gate4_staging_verification/01_preflight_schema_check.sql

# Step 2: Apply Foundation migration
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 \
  -f supabase/migrations/20261221000000_private_escapes_foundation.sql

# Step 3: Apply Direct Publication reconciliation migration
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 \
  -f supabase/migrations/20261221020000_private_escapes_direct_publication.sql

# Step 4: Execute non-destructive transactional verification suite (BEGIN ... ROLLBACK)
# Verifies RLS, privilege isolation, direct publication without fabricated review fields,
# 20%-80% unrounded discount CHECKs, Studio moderation locks, historical snapshot immutability,
# disclosure boundaries, 12h SLA, notification_outbox enqueue, and non-cascading decline.
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 \
  -f docs/release/private_escapes_gate4_staging_verification/02_verify_migrations_and_invariants.sql

# Step 5: Verify self-contained reverse-order rollback (staging only, zero live inquiries)
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 \
  -f supabase/migrations/rollbacks/20261221020000_private_escapes_direct_publication_rollback.sql
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 \
  -f supabase/migrations/rollbacks/20261221000000_private_escapes_foundation_rollback.sql
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 \
  -f docs/release/private_escapes_gate4_staging_verification/03_verify_rollback_postcheck.sql

# Step 6: Re-apply both migrations cleanly so staging matches release candidate
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 \
  -f supabase/migrations/20261221000000_private_escapes_foundation.sql
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 \
  -f supabase/migrations/20261221020000_private_escapes_direct_publication.sql
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 \
  -f docs/release/private_escapes_gate4_staging_verification/02_verify_migrations_and_invariants.sql
```

---

## 4. Local Pre-Validation (Isolated PGlite WASM PostgreSQL)

All three SQL scripts (`01_preflight_schema_check.sql`, `02_verify_migrations_and_invariants.sql`, `03_verify_rollback_postcheck.sql`), both forward migrations, and both rollback scripts are automatically validated locally via:

```bash
npx tsx src/tests/privateEscapesDirectPublicationPostgres.test.ts
```

> **Note:** Local PGlite WASM validates exact PostgreSQL DDL, CHECK constraints, triggers, PL/pgSQL RPCs, RLS flags, privilege grants, and rollback integrity, but does **not** substitute for final staging schema-parity verification against live `IDEMO STAGING 1` PostgreSQL + Supabase Storage + Edge Functions.
