/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO PRIVATE ESCAPES — GATE 4 COMBINED POSTGRESQL (PGlite WASM) INTEGRATION SUITE
 *
 * Executes the COMPLETE real SQL migration chain and Gate 4 staging verification scripts
 * against an isolated in-memory PostgreSQL engine (@electric-sql/pglite):
 *   1. 01_preflight_schema_check.sql (against pre-Private-Escapes baseline)
 *   2. 20261221000000_private_escapes_foundation.sql
 *   3. 20261221020000_private_escapes_direct_publication.sql
 *   4. 02_verify_migrations_and_invariants.sql (full Governance 1.2 SQL verification)
 *   5. 20261221020000_private_escapes_direct_publication_rollback.sql (single-step rollback)
 *   6. 20261221000000_private_escapes_foundation_rollback.sql (full rollback)
 *   7. 03_verify_rollback_postcheck.sql (clean baseline restoration verification)
 *
 * ZERO remote database access. Strictly local & ephemeral.
 */

import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`ASSERTION_FAILED: ${message}`);
  }
}

const ROOT = process.cwd();
const FILES = {
  preflight: path.resolve(ROOT, 'docs/release/private_escapes_gate4_staging_verification/01_preflight_schema_check.sql'),
  foundation: path.resolve(ROOT, 'supabase/migrations/20261221000000_private_escapes_foundation.sql'),
  directPub: path.resolve(ROOT, 'supabase/migrations/20261221020000_private_escapes_direct_publication.sql'),
  verifyInvariants: path.resolve(ROOT, 'docs/release/private_escapes_gate4_staging_verification/02_verify_migrations_and_invariants.sql'),
  directPubRollback: path.resolve(ROOT, 'supabase/migrations/rollbacks/20261221020000_private_escapes_direct_publication_rollback.sql'),
  foundationRollback: path.resolve(ROOT, 'supabase/migrations/rollbacks/20261221000000_private_escapes_foundation_rollback.sql'),
  rollbackPostcheck: path.resolve(ROOT, 'docs/release/private_escapes_gate4_staging_verification/03_verify_rollback_postcheck.sql'),
};

const BASELINE_SQL = `
  DO $$
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role; END IF;
  END $$;

  CREATE SCHEMA IF NOT EXISTS auth;
  CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql AS $$ SELECT NULL::UUID; $$;

  CREATE TYPE public.inquiry_status AS ENUM (
    'new', 'matching', 'awaiting_visitor', 'confirmed', 'in_progress', 'completed', 'needs_assistance', 'closed', 'canceled'
  );
  CREATE TYPE public.match_status AS ENUM (
    'offered', 'viewed', 'responded', 'declined', 'expired', 'selected', 'withdrawn', 'not_selected'
  );
  CREATE TYPE public.candidate_status AS ENUM ('queued', 'offered', 'responded', 'skipped', 'expired');
  CREATE TYPE public.partner_response_status AS ENUM ('submitted', 'accepted_by_visitor', 'declined_by_visitor', 'superseded');
  CREATE TYPE public.response_type AS ENUM ('accept_as_requested', 'propose_alternative', 'counter_by_visitor', 'decline');
  CREATE TYPE public.partner_status AS ENUM ('invited', 'pending', 'active', 'suspended', 'archived');

  CREATE TABLE public.countries (code TEXT PRIMARY KEY, name_en TEXT NOT NULL);
  CREATE TABLE public.languages (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), code TEXT NOT NULL UNIQUE, name_en TEXT NOT NULL);
  CREATE TABLE public.service_areas (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), country_code TEXT NOT NULL REFERENCES public.countries(code), name_en TEXT NOT NULL);
  CREATE TABLE public.partners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    public_code TEXT,
    name TEXT NOT NULL,
    country_code TEXT REFERENCES public.countries(code),
    status public.partner_status NOT NULL DEFAULT 'active',
    is_open_for_inquiries BOOLEAN NOT NULL DEFAULT TRUE,
    contact_preference TEXT DEFAULT 'email',
    must_change_pin BOOLEAN NOT NULL DEFAULT FALSE
  );
  CREATE TABLE public.partner_service_areas (
    partner_id UUID NOT NULL REFERENCES public.partners(id),
    service_area_id UUID NOT NULL REFERENCES public.service_areas(id),
    PRIMARY KEY (partner_id, service_area_id)
  );
  CREATE TABLE public.partner_profile_content (
    partner_id UUID PRIMARY KEY REFERENCES public.partners(id),
    intro_draft TEXT,
    intro_published TEXT,
    draft_photo_path TEXT,
    draft_photo_mime TEXT,
    published_photo_path TEXT,
    published_photo_mime TEXT,
    draft_contact_phone TEXT,
    draft_contact_email TEXT,
    published_contact_phone TEXT,
    published_contact_email TEXT,
    languages TEXT[] DEFAULT ARRAY[]::TEXT[],
    published_languages TEXT[] DEFAULT ARRAY[]::TEXT[],
    service_coverage_regions TEXT[] DEFAULT ARRAY[]::TEXT[],
    canonical_region TEXT,
    review_status TEXT NOT NULL DEFAULT 'draft',
    reviewed_at TIMESTAMPTZ,
    reviewed_by UUID,
    review_note TEXT,
    content_version INTEGER NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE public.recommendations (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), title_en TEXT NOT NULL);
  CREATE TABLE public.made_in_serbia_offers (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), status TEXT NOT NULL DEFAULT 'active');
  CREATE TABLE public.partner_privileges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    status TEXT NOT NULL DEFAULT 'active',
    spots_remaining INTEGER NOT NULL DEFAULT 2,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '24 hours',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE public.personal_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    status TEXT NOT NULL DEFAULT 'open',
    expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '48 hours',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE public.personal_request_proposals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    personal_request_id UUID NOT NULL REFERENCES public.personal_requests(id),
    status TEXT NOT NULL DEFAULT 'submitted',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE public.recommendation_slot_reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    partner_id UUID NOT NULL REFERENCES public.partners(id),
    status TEXT NOT NULL DEFAULT 'reserved',
    released_at TIMESTAMPTZ,
    released_reason TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE public.inquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recommendation_id UUID NULL REFERENCES public.recommendations(id),
    visitor_auth_user_id UUID NULL,
    status public.inquiry_status NOT NULL DEFAULT 'matching',
    visitor_notes TEXT,
    preferred_language_id UUID NULL REFERENCES public.languages(id),
    service_area_id UUID NULL REFERENCES public.service_areas(id),
    requested_start_at TIMESTAMPTZ,
    requested_end_at TIMESTAMPTZ,
    public_reference_code VARCHAR(20) NOT NULL,
    recovery_token_hash TEXT NOT NULL,
    recovery_token_expires_at TIMESTAMPTZ,
    client_request_id UUID NULL UNIQUE,
    inquiry_domain TEXT NOT NULL DEFAULT 'tour',
    made_in_serbia_offer_id UUID NULL REFERENCES public.made_in_serbia_offers(id),
    partner_privilege_id UUID NULL REFERENCES public.partner_privileges(id),
    party_size SMALLINT,
    country_code TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT inquiries_service_area_required_chk CHECK (inquiry_domain = 'personal_request' OR service_area_id IS NOT NULL),
    CONSTRAINT inquiries_domain_offer_consistency_chk CHECK (
      (inquiry_domain = 'tour' AND made_in_serbia_offer_id IS NULL AND partner_privilege_id IS NULL)
      OR (inquiry_domain = 'made_in_serbia' AND made_in_serbia_offer_id IS NOT NULL AND partner_privilege_id IS NULL)
      OR (inquiry_domain = 'partner_privilege' AND partner_privilege_id IS NOT NULL AND made_in_serbia_offer_id IS NULL)
      OR (inquiry_domain = 'personal_request' AND made_in_serbia_offer_id IS NULL AND partner_privilege_id IS NULL)
    )
  );
  CREATE TABLE public.inquiry_private_contacts (
    inquiry_id UUID PRIMARY KEY REFERENCES public.inquiries(id) ON DELETE CASCADE,
    visitor_name TEXT NOT NULL,
    email TEXT,
    phone_number TEXT
  );
  CREATE TABLE public.visitor_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inquiry_id UUID NOT NULL REFERENCES public.inquiries(id) ON DELETE CASCADE,
    consent_text_version TEXT NOT NULL,
    purpose TEXT NOT NULL,
    channel TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE public.inquiry_candidates (
    inquiry_id UUID NOT NULL REFERENCES public.inquiries(id) ON DELETE CASCADE,
    partner_id UUID NOT NULL REFERENCES public.partners(id),
    queue_order INTEGER NOT NULL,
    candidate_status public.candidate_status NOT NULL DEFAULT 'queued',
    PRIMARY KEY (inquiry_id, partner_id)
  );
  CREATE TABLE public.inquiry_matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inquiry_id UUID NOT NULL REFERENCES public.inquiries(id) ON DELETE CASCADE,
    partner_id UUID NOT NULL REFERENCES public.partners(id),
    status public.match_status NOT NULL DEFAULT 'offered',
    offered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    viewed_at TIMESTAMPTZ
  );
  CREATE TABLE public.partner_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id UUID NOT NULL REFERENCES public.inquiry_matches(id) ON DELETE CASCADE,
    response_type public.response_type NOT NULL,
    status public.partner_response_status NOT NULL DEFAULT 'submitted',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_auth_user_id UUID NULL,
    actor_role TEXT,
    action TEXT NOT NULL,
    resource_type TEXT,
    resource_id UUID,
    result TEXT,
    safe_metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE public.notification_outbox (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_type TEXT NOT NULL,
    recipient_id UUID NOT NULL,
    channel TEXT NOT NULL,
    payload JSONB NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    retry_count INT NOT NULL DEFAULT 0,
    max_retries INT NOT NULL DEFAULT 3,
    idempotency_key TEXT,
    scheduled_at TIMESTAMPTZ DEFAULT NOW(),
    last_error_code TEXT,
    last_error TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE UNIQUE INDEX idx_notif_idempotency_unique ON public.notification_outbox(idempotency_key) WHERE idempotency_key IS NOT NULL;
  CREATE TABLE public.system_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, description TEXT);

  CREATE OR REPLACE FUNCTION public.generate_reference_code() RETURNS VARCHAR(20) LANGUAGE plpgsql AS $$
  BEGIN RETURN 'IDM-' || UPPER(SUBSTR(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 8)); END; $$;

  CREATE OR REPLACE FUNCTION public.get_system_setting_int(p_key TEXT, p_default INT) RETURNS INT LANGUAGE plpgsql AS $$
  DECLARE v_val TEXT;
  BEGIN SELECT value INTO v_val FROM public.system_settings WHERE key = p_key; RETURN COALESCE(v_val::INT, p_default); EXCEPTION WHEN OTHERS THEN RETURN p_default; END; $$;

  CREATE OR REPLACE FUNCTION public.get_system_setting_interval(p_key TEXT, p_default INTERVAL) RETURNS INTERVAL LANGUAGE plpgsql AS $$
  DECLARE v_val TEXT;
  BEGIN SELECT value INTO v_val FROM public.system_settings WHERE key = p_key; RETURN COALESCE(v_val::INTERVAL, p_default); EXCEPTION WHEN OTHERS THEN RETURN p_default; END; $$;

  CREATE OR REPLACE FUNCTION public.validate_and_get_inquiry(p_inquiry_id UUID, p_raw_token TEXT) RETURNS public.inquiries LANGUAGE plpgsql AS $$
  DECLARE v_inq public.inquiries;
  BEGIN
    SELECT * INTO v_inq FROM public.inquiries WHERE id = p_inquiry_id;
    IF v_inq.id IS NULL THEN RAISE EXCEPTION 'Inquiry not found'; END IF;
    IF v_inq.recovery_token_hash <> encode(pg_catalog.sha256(p_raw_token::BYTEA), 'hex') THEN RAISE EXCEPTION 'Invalid visitor token'; END IF;
    RETURN v_inq;
  END; $$;

  CREATE OR REPLACE FUNCTION public.process_expired_offers() RETURNS INT LANGUAGE plpgsql AS $$ BEGIN RETURN 0; END; $$;
  CREATE OR REPLACE FUNCTION public.sync_partner_languages_from_published_passport(p_partner_id UUID) RETURNS JSONB LANGUAGE plpgsql AS $$ BEGIN RETURN jsonb_build_object('synced', true); END; $$;
  CREATE OR REPLACE FUNCTION public.sync_partner_applied_recs_from_reservations_internal(p_partner_id UUID) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN RETURN; END; $$;

  CREATE OR REPLACE FUNCTION public.on_notification_trigger() RETURNS TRIGGER AS $$
  DECLARE v_contact_pref VARCHAR(100); v_ref_code VARCHAR(20);
  BEGIN
    IF TG_TABLE_NAME = 'inquiry_matches' AND TG_OP = 'INSERT' AND NEW.status = 'offered'::public.match_status THEN
      SELECT contact_preference INTO v_contact_pref FROM public.partners WHERE id = NEW.partner_id;
      SELECT public_reference_code INTO v_ref_code FROM public.inquiries WHERE id = NEW.inquiry_id;
      INSERT INTO public.notification_outbox (recipient_type, recipient_id, channel, payload, idempotency_key)
      VALUES ('partner', NEW.partner_id, COALESCE(LOWER(v_contact_pref), 'email'),
        jsonb_build_object('title', 'New Opportunity Offered', 'match_id', NEW.id, 'inquiry_id', NEW.inquiry_id, 'public_reference_code', v_ref_code, 'expires_at', NEW.expires_at),
        'partner_offer_' || NEW.id::text)
      ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING;
    END IF;
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql;

  CREATE TRIGGER trigger_notification_on_match AFTER INSERT OR UPDATE ON public.inquiry_matches FOR EACH ROW EXECUTE FUNCTION public.on_notification_trigger();

  INSERT INTO public.countries (code, name_en) VALUES ('RS', 'Serbia'), ('ME', 'Montenegro'), ('HR', 'Croatia'), ('HU', 'Hungary');
  INSERT INTO public.languages (code, name_en) VALUES ('en', 'English');
`;

async function run(): Promise<void> {
  console.log('=== IDEMO PRIVATE ESCAPES — GATE 4 COMBINED POSTGRESQL (PGlite WASM) SUITE ===\n');
  const db = new PGlite();

  try {
    await db.exec(BASELINE_SQL);

    // 1. Run real preflight script
    await db.exec(fs.readFileSync(FILES.preflight, 'utf8'));
    console.log('[✓ PASS] G4-PG-01: 01_preflight_schema_check.sql passed on clean baseline');

    // 2. Apply BOTH real migrations in exact order
    await db.exec(fs.readFileSync(FILES.foundation, 'utf8'));
    console.log('[✓ PASS] G4-PG-02: 20261221000000_private_escapes_foundation.sql applied cleanly');

    await db.exec(fs.readFileSync(FILES.directPub, 'utf8'));
    console.log('[✓ PASS] G4-PG-03: 20261221020000_private_escapes_direct_publication.sql applied cleanly');

    // 3. Verify all 4 countries remain FALSE (zero auto-activation)
    const countriesRes = await db.query<{ code: string; private_escapes_enabled: boolean }>(
      `SELECT code, private_escapes_enabled FROM public.countries ORDER BY code`
    );
    assert(countriesRes.rows.length === 4, 'All 4 countries must exist');
    assert(
      countriesRes.rows.every((r) => r.private_escapes_enabled === false),
      'ALL 4 countries (RS, ME, HR, HU) must remain private_escapes_enabled = FALSE after both migrations'
    );
    console.log('[✓ PASS] G4-PG-04: All 4 countries (RS, ME, HR, HU) remain private_escapes_enabled = FALSE');

    // 4. Run real transactional Gate 4 staging verification script (02_verify_migrations_and_invariants.sql)
    await db.exec(fs.readFileSync(FILES.verifyInvariants, 'utf8'));
    const leftoverOffers = await db.query<{ cnt: string }>(`SELECT COUNT(*)::text AS cnt FROM public.private_escape_offers`);
    assert(Number(leftoverOffers.rows[0].cnt) === 0, 'Transactional verification script must leave zero residual rows');
    console.log('[✓ PASS] G4-PG-05: 02_verify_migrations_and_invariants.sql passed & rolled back cleanly (0 residual rows)');

    // 5. Verify single-step rollback of 20261221020000 restores foundation RPC cleanly without broken column references
    await db.exec(fs.readFileSync(FILES.directPubRollback, 'utf8'));
    const postSingleRollbackCols = await db.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'private_escape_offers'
         AND column_name IN ('published_at', 'studio_moderation_state', 'studio_moderated_by', 'studio_moderated_at', 'studio_moderation_reason')`
    );
    assert(Number(postSingleRollbackCols.rows[0].cnt) === 0, 'Single-step rollback must remove all 5 reconciliation columns');

    // Confirm restored foundation create_private_escape_inquiry executes (fails cleanly on offer-not-found, NOT missing column!)
    let rpcErr = '';
    try {
      const langRow = await db.query<{ id: string }>(`SELECT id FROM public.languages WHERE code = 'en' LIMIT 1`);
      await db.query(
        `SELECT public.create_private_escape_inquiry($1::UUID, 'Test'::TEXT, $2::UUID, NOW() + INTERVAL '2 days', NOW() + INTERVAL '4 days', 'Test'::VARCHAR, 2::SMALLINT, 0::SMALLINT, 't@example.com'::VARCHAR, NULL::VARCHAR)`,
        ['00000000-0000-4000-8000-000000000001', langRow.rows[0].id]
      );
    } catch (e: any) {
      rpcErr = String(e?.message || e);
    }
    assert(
      rpcErr.includes('Selected private escape offer was not found'),
      `Restored foundation RPC must execute cleanly after single-step rollback, got: ${rpcErr}`
    );
    console.log('[✓ PASS] G4-PG-06: Single-step 20261221020000 rollback cleanly restores foundation schema & RPC');

    // 6. Execute foundation rollback + real 03_verify_rollback_postcheck.sql
    await db.exec(fs.readFileSync(FILES.foundationRollback, 'utf8'));
    await db.exec(fs.readFileSync(FILES.rollbackPostcheck, 'utf8'));
    console.log('[✓ PASS] G4-PG-07: Full reverse-order rollback & 03_verify_rollback_postcheck.sql passed');

    // 7. Re-apply both migrations cleanly after rollback (proves idempotent re-installability)
    await db.exec(fs.readFileSync(FILES.foundation, 'utf8'));
    await db.exec(fs.readFileSync(FILES.directPub, 'utf8'));
    await db.exec(fs.readFileSync(FILES.verifyInvariants, 'utf8'));
    console.log('[✓ PASS] G4-PG-08: Clean re-application of both migrations + invariants verification after rollback passed');

    console.log('\n=== ALL 8/8 GATE 4 COMBINED POSTGRESQL (PGlite WASM) INTEGRATION TESTS PASSED ===');
  } finally {
    await db.close();
  }
}

run().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
