/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO PRIVATE ESCAPES — ISOLATED POSTGRESQL (PGlite WASM) INTEGRATION TESTS
 *
 * Executes the REAL Gate 3A SQL migration and self-contained transactional rollback
 * against an isolated in-memory PostgreSQL engine (@electric-sql/pglite).
 *
 * ZERO access to live Supabase. Strictly local & ephemeral.
 */

import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';

interface TestCase {
  name: string;
  fn: (db: PGlite) => Promise<void>;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`ASSERTION_FAILED: ${message}`);
  }
}

async function expectSqlError(db: PGlite, sql: string, params: unknown[] | undefined, expectedSubstring: string): Promise<void> {
  let caught: Error | null = null;
  try {
    if (params) {
      await db.query(sql, params);
    } else {
      await db.exec(sql);
    }
  } catch (err: any) {
    caught = err instanceof Error ? err : new Error(String(err));
  }
  assert(caught !== null, `Expected SQL error matching "${expectedSubstring}" but query succeeded.`);
  assert(
    caught.message.includes(expectedSubstring),
    `Expected SQL error containing "${expectedSubstring}", got: ${caught.message}`
  );
}

const MIGRATION_PATH = path.resolve(process.cwd(), 'supabase/migrations/20261221000000_private_escapes_foundation.sql');
const ROLLBACK_PATH = path.resolve(process.cwd(), 'supabase/migrations/rollbacks/20261221000000_private_escapes_foundation_rollback.sql');

const IDS = {
  countryRs: 'RS',
  serviceAreaId: '11111111-1111-4111-8111-111111111101',
  partnerHotelId: '22222222-2222-4222-8222-222222222201',
  partnerOtherId: '22222222-2222-4222-8222-222222222202',
  reviewerId: '33333333-3333-4333-8333-333333333301',
  languageEnId: '55555555-5555-4555-8555-555555555501',
};

const BASELINE_BOOTSTRAP_SQL = `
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

  CREATE TABLE public.countries (
    code TEXT PRIMARY KEY,
    name_en TEXT NOT NULL
  );

  CREATE TABLE public.languages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    name_en TEXT NOT NULL
  );

  CREATE TABLE public.service_areas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    country_code TEXT NOT NULL REFERENCES public.countries(code),
    name_en TEXT NOT NULL
  );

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

  CREATE TABLE public.recommendations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title_en TEXT NOT NULL
  );

  CREATE TABLE public.made_in_serbia_offers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    status TEXT NOT NULL DEFAULT 'active'
  );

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

  CREATE TABLE public.system_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    description TEXT
  );

  CREATE OR REPLACE FUNCTION public.generate_reference_code() RETURNS VARCHAR(20) LANGUAGE plpgsql AS $$
  BEGIN
    RETURN 'IDM-' || UPPER(SUBSTR(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 8));
  END; $$;

  CREATE OR REPLACE FUNCTION public.get_system_setting_int(p_key TEXT, p_default INT)
  RETURNS INT LANGUAGE plpgsql AS $$
  DECLARE v_val TEXT;
  BEGIN
    SELECT value INTO v_val FROM public.system_settings WHERE key = p_key;
    IF v_val IS NULL THEN RETURN p_default; END IF;
    RETURN v_val::INT;
  EXCEPTION WHEN OTHERS THEN RETURN p_default;
  END; $$;

  CREATE OR REPLACE FUNCTION public.get_system_setting_interval(p_key TEXT, p_default INTERVAL)
  RETURNS INTERVAL LANGUAGE plpgsql AS $$
  DECLARE v_val TEXT;
  BEGIN
    SELECT value INTO v_val FROM public.system_settings WHERE key = p_key;
    IF v_val IS NULL THEN RETURN p_default; END IF;
    RETURN v_val::INTERVAL;
  EXCEPTION WHEN OTHERS THEN RETURN p_default;
  END; $$;

  CREATE OR REPLACE FUNCTION public.validate_and_get_inquiry(p_inquiry_id UUID, p_raw_token TEXT)
  RETURNS public.inquiries LANGUAGE plpgsql AS $$
  DECLARE v_inq public.inquiries;
  BEGIN
    SELECT * INTO v_inq FROM public.inquiries WHERE id = p_inquiry_id;
    IF v_inq.id IS NULL THEN RAISE EXCEPTION 'Inquiry not found'; END IF;
    IF v_inq.recovery_token_hash <> encode(pg_catalog.sha256(p_raw_token::BYTEA), 'hex') THEN
      RAISE EXCEPTION 'Invalid visitor token';
    END IF;
    RETURN v_inq;
  END; $$;

  CREATE OR REPLACE FUNCTION public.process_expired_offers() RETURNS INT LANGUAGE plpgsql AS $$
  BEGIN RETURN 0; END; $$;

  CREATE OR REPLACE FUNCTION public.sync_partner_languages_from_published_passport(p_partner_id UUID)
  RETURNS JSONB LANGUAGE plpgsql AS $$
  BEGIN RETURN jsonb_build_object('synced', true); END; $$;

  CREATE OR REPLACE FUNCTION public.sync_partner_applied_recs_from_reservations_internal(p_partner_id UUID)
  RETURNS VOID LANGUAGE plpgsql AS $$
  BEGIN RETURN; END; $$;

  CREATE OR REPLACE FUNCTION public.on_notification_trigger() RETURNS TRIGGER AS $$
  DECLARE
    v_contact_pref VARCHAR(100);
    v_ref_code VARCHAR(20);
  BEGIN
    IF TG_TABLE_NAME = 'inquiry_matches' THEN
      IF (TG_OP = 'INSERT' AND NEW.status = 'offered'::public.match_status) THEN
        SELECT contact_preference INTO v_contact_pref FROM public.partners WHERE id = NEW.partner_id;
        SELECT public_reference_code INTO v_ref_code FROM public.inquiries WHERE id = NEW.inquiry_id;
        INSERT INTO public.notification_outbox (recipient_type, recipient_id, channel, payload, idempotency_key)
        VALUES (
          'partner',
          NEW.partner_id,
          COALESCE(LOWER(v_contact_pref), 'email'),
          jsonb_build_object(
            'title', 'New Opportunity Offered',
            'match_id', NEW.id,
            'inquiry_id', NEW.inquiry_id,
            'public_reference_code', v_ref_code,
            'expires_at', NEW.expires_at
          ),
          'partner_offer_' || NEW.id::text
        ) ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING;
      END IF;
    END IF;
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql;

  CREATE TRIGGER trigger_notification_on_match
  AFTER INSERT OR UPDATE ON public.inquiry_matches
  FOR EACH ROW EXECUTE FUNCTION public.on_notification_trigger();

  -- Isolated test fixtures only (NEVER live Supabase)
  INSERT INTO public.countries (code, name_en) VALUES ('RS', 'Serbia');
  INSERT INTO public.languages (id, code, name_en) VALUES ('${IDS.languageEnId}', 'en', 'English');
  INSERT INTO public.service_areas (id, country_code, name_en) VALUES ('${IDS.serviceAreaId}', 'RS', 'Northern Serbia');
  INSERT INTO public.partners (id, public_code, name, country_code, status, is_open_for_inquiries, contact_preference)
  VALUES
    ('${IDS.partnerHotelId}', 'P-HOTEL-01', 'Fruška Thermal Sanctuary', 'RS', 'active', TRUE, 'email'),
    ('${IDS.partnerOtherId}', 'P-GUIDE-02', 'Belgrade Heritage Guide', 'RS', 'active', TRUE, 'email');
  INSERT INTO public.partner_profile_content (
    partner_id, intro_draft, intro_published, published_contact_phone, published_contact_email, review_status
  ) VALUES (
    '${IDS.partnerHotelId}',
    'Thermal retreat set among the vineyards of Northern Serbia.',
    'Thermal retreat set among the vineyards of Northern Serbia.',
    '+381 21 555 0199',
    'reservations@fruska-sanctuary.example',
    'approved'
  );
`;

async function run(): Promise<void> {
  console.log('=== IDEMO PRIVATE ESCAPES — ISOLATED POSTGRESQL (PGlite WASM) INTEGRATION SUITE ===\n');

  const db = new PGlite();
  await db.exec(BASELINE_BOOTSTRAP_SQL);

  const migrationSql = fs.readFileSync(MIGRATION_PATH, 'utf8');
  const rollbackSql = fs.readFileSync(ROLLBACK_PATH, 'utf8');

  let liveOfferId = '';
  let liveInquiryId = '';
  let liveMatchId = '';
  let liveVisitorToken = '';

  const tests: TestCase[] = [
    {
      name: 'PG-01: Execute real Gate 3A migration cleanly against baseline schema',
      fn: async (pg) => {
        await pg.exec(migrationSql);

        const countryRes = await pg.query<{ private_escapes_enabled: boolean }>(
          `SELECT private_escapes_enabled FROM public.countries WHERE code = 'RS'`
        );
        assert(countryRes.rows[0]?.private_escapes_enabled === false, 'countries.private_escapes_enabled must default FALSE');

        const partnerRes = await pg.query<{ can_publish_private_escapes: boolean }>(
          `SELECT can_publish_private_escapes FROM public.partners WHERE id = $1`,
          [IDS.partnerHotelId]
        );
        assert(partnerRes.rows[0]?.can_publish_private_escapes === false, 'partners.can_publish_private_escapes must default FALSE');

        const profileRes = await pg.query<{ hospitality_verification_status: string }>(
          `SELECT hospitality_verification_status FROM public.partner_profile_content WHERE partner_id = $1`,
          [IDS.partnerHotelId]
        );
        assert(profileRes.rows[0]?.hospitality_verification_status === 'not_applicable', 'hospitality_verification_status must default not_applicable');

        const slaRes = await pg.query<{ value: string }>(
          `SELECT value FROM public.system_settings WHERE key = 'private_escapes_partner_sla_hours'`
        );
        assert(slaRes.rows[0]?.value === '12', 'SLA must default to 12 hours');
      },
    },
    {
      name: 'PG-02: Verify RLS enabled on new tables and EXECUTE revoked from anon/authenticated',
      fn: async (pg) => {
        const rlsRes = await pg.query<{ relname: string; relrowsecurity: boolean }>(
          `SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('private_escape_offers', 'inquiry_private_escape_snapshots') ORDER BY relname`
        );
        assert(rlsRes.rows.length === 2, 'Both tables must exist');
        assert(rlsRes.rows.every((r) => r.relrowsecurity === true), 'RLS must be enabled on both new tables');

        const privRes = await pg.query<{ anon_exec: boolean; auth_exec: boolean; svc_exec: boolean }>(`
          SELECT
            has_function_privilege('anon', 'public.set_partner_hospitality_verification_secure(uuid,uuid,text,text)', 'EXECUTE') AS anon_exec,
            has_function_privilege('authenticated', 'public.set_partner_hospitality_verification_secure(uuid,uuid,text,text)', 'EXECUTE') AS auth_exec,
            has_function_privilege('service_role', 'public.set_partner_hospitality_verification_secure(uuid,uuid,text,text)', 'EXECUTE') AS svc_exec
        `);
        assert(privRes.rows[0].anon_exec === false, 'anon must NOT have EXECUTE');
        assert(privRes.rows[0].auth_exec === false, 'authenticated must NOT have EXECUTE');
        assert(privRes.rows[0].svc_exec === true, 'service_role must have EXECUTE');
      },
    },
    {
      name: 'PG-03: Hospitality Passport verification enforces <=4 photos, contact channel, and draft/published split',
      fn: async (pg) => {
        await pg.query(
          `UPDATE public.partner_profile_content SET hospitality_profile_draft = $2 WHERE partner_id = $1`,
          [
            IDS.partnerHotelId,
            JSON.stringify({
              property_category: 'thermal_resort',
              property_photo_paths: ['p/1.jpg', 'p/2.jpg', 'p/3.jpg', 'p/4.jpg', 'p/5.jpg'],
              reservation_email: 'desk@hotel.example',
            }),
          ]
        );
        const tooManyRes = await pg.query<{ res: any }>(
          `SELECT public.set_partner_hospitality_verification_secure($1, $2, 'verified', 'check') AS res`,
          [IDS.partnerHotelId, IDS.reviewerId]
        );
        assert(tooManyRes.rows[0].res.success === false && tooManyRes.rows[0].res.error === 'TOO_MANY_PHOTOS', 'Should reject >4 photos');

        await pg.query(
          `UPDATE public.partner_profile_content SET hospitality_profile_draft = $2 WHERE partner_id = $1`,
          [
            IDS.partnerHotelId,
            JSON.stringify({
              property_category: 'thermal_resort',
              official_classification: '5-star luxury thermal resort',
              accommodation_categories: ['Thermal Suite', 'Vineyard Junior Suite'],
              facilities: ['Thermal pools', 'Sauna world', 'Fine dining'],
              reservation_phone: '+381 21 555 0199',
              reservation_email: 'reservations@fruska-sanctuary.example',
              reservation_instructions: 'Mention your IDEMO reference when calling the reservations desk.',
              official_website: 'https://fruska-sanctuary.example',
              property_photo_paths: [`${IDS.partnerHotelId}/hospitality/p1.jpg`, `${IDS.partnerHotelId}/hospitality/p2.jpg`],
            }),
          ]
        );
        const okRes = await pg.query<{ res: any }>(
          `SELECT public.set_partner_hospitality_verification_secure($1, $2, 'verified', 'Approved by Studio') AS res`,
          [IDS.partnerHotelId, IDS.reviewerId]
        );
        assert(okRes.rows[0].res.success === true && okRes.rows[0].res.hospitality_verification_status === 'verified', 'Should verify hospitality profile');

        await pg.query(
          `UPDATE public.partner_profile_content
           SET hospitality_profile_draft = jsonb_set(hospitality_profile_draft, '{official_classification}', '"Unapproved edit"')
           WHERE partner_id = $1`,
          [IDS.partnerHotelId]
        );
        const splitRes = await pg.query<{ draft_cls: string; pub_cls: string }>(
          `SELECT hospitality_profile_draft->>'official_classification' AS draft_cls,
                  hospitality_profile_published->>'official_classification' AS pub_cls
           FROM public.partner_profile_content WHERE partner_id = $1`,
          [IDS.partnerHotelId]
        );
        assert(splitRes.rows[0].draft_cls === 'Unapproved edit', 'Draft should update');
        assert(splitRes.rows[0].pub_cls === '5-star luxury thermal resort', 'Published must remain isolated from draft edits');
      },
    },
    {
      name: 'PG-04: Discount boundary CHECK constraints enforce exact unrounded 20%-80% + FLOOR display + zero overflow + day spa rules',
      fn: async (pg) => {
        const baseInsert = `
          INSERT INTO public.private_escape_offers (
            public_code, partner_id, country_code, region_code, experience_category,
            duration_nights, occupancy_adults, occupancy_children, board_basis, inclusions,
            stay_window_start, stay_window_end, availability_pattern,
            currency_code, regular_price_minor, preferential_price_minor,
            mandatory_charges_summary, cancellation_conditions,
            reference_price_basis, comparable_conditions_attested, internal_hotel_ref,
            status, publication_start_at, publication_end_at
          ) VALUES (
            $1, $2, 'RS', 'northern_serbia', 'thermal_wellness',
            2, 2, 0, 'half_board', ARRAY['thermal_spa_unlimited'],
            CURRENT_DATE + 1, CURRENT_DATE + 30, 'selected_dates',
            'EUR', $3, $4,
            'Local tourist tax 1.50 EUR/person/night payable on arrival.',
            'Free cancellation up to 48 hours prior to arrival.',
            'Published direct hotel website rack rate for identical dates', TRUE, 'REF-001',
            'draft', NOW() - INTERVAL '1 hour', NOW() + INTERVAL '14 days'
          ) RETURNING id, discount_percent, monetary_saving_minor
        `;

        // 19.99% (FLOOR=19, unrounded=19.99%) -> REJECT by discount range CHECK
        await expectSqlError(pg, baseInsert, ['PE-RS-T1999', IDS.partnerHotelId, 10000, 8001], 'discount_range_chk');

        // 80.01% (FLOOR=80, unrounded=80.01%) -> REJECT specifically by unrounded CHECK!
        await expectSqlError(pg, baseInsert, ['PE-RS-T8001', IDS.partnerHotelId, 10000, 1999], 'peo_unrounded_discount_range_chk');

        // 20.00% exact -> ACCEPT
        const r20 = await pg.query<{ discount_percent: number; monetary_saving_minor: string }>(baseInsert, ['PE-RS-T2000', IDS.partnerHotelId, 10000, 8000]);
        assert(Number(r20.rows[0].discount_percent) === 20 && Number(r20.rows[0].monetary_saving_minor) === 2000, '20.00% must pass with 20');

        // 40.90% -> ACCEPT & FLOOR to 40
        const r409 = await pg.query<{ discount_percent: number }>(baseInsert, ['PE-RS-T4090', IDS.partnerHotelId, 10000, 5910]);
        assert(Number(r409.rows[0].discount_percent) === 40, '40.90% must floor to 40');

        // 80.00% exact -> ACCEPT
        const r80 = await pg.query<{ discount_percent: number }>(baseInsert, ['PE-RS-T8000', IDS.partnerHotelId, 10000, 2000]);
        assert(Number(r80.rows[0].discount_percent) === 80, '80.00% must pass with 80');

        // High-value minor units (100M RSD in paras = 10,000,000,000) -> ZERO overflow
        const rBig = await pg.query<{ discount_percent: number }>(baseInsert, ['PE-RS-TBIG1', IDS.partnerHotelId, '10000000000', '6000000000']);
        assert(Number(rBig.rows[0].discount_percent) === 40, 'Large BIGINT values must compute 40% without overflow');

        // Standalone day spa missing duration/label -> REJECT
        await expectSqlError(
          pg,
          `INSERT INTO public.private_escape_offers (
            public_code, partner_id, country_code, region_code, experience_category,
            duration_nights, occupancy_adults, occupancy_children, board_basis, inclusions,
            stay_window_start, stay_window_end, availability_pattern,
            currency_code, regular_price_minor, preferential_price_minor,
            mandatory_charges_summary, cancellation_conditions,
            reference_price_basis, comparable_conditions_attested, internal_hotel_ref,
            status, publication_start_at, publication_end_at
          ) VALUES (
            'PE-RS-SPA01', $1, 'RS', 'belgrade_region', 'day_spa_escape',
            0, 2, 0, 'day_pass', ARRAY['thermal_spa_unlimited'],
            CURRENT_DATE + 1, CURRENT_DATE + 30, 'weekdays_only',
            'EUR', 20000, 12000,
            'No mandatory extra charges.',
            'Free reschedule up to 24 hours prior.',
            'Official direct spa day tariff for identical package', TRUE, 'SPA-REF-1',
            'draft', NOW() - INTERVAL '1 hour', NOW() + INTERVAL '14 days'
          )`,
          [IDS.partnerHotelId],
          'peo_day_spa_duration_consistency_chk'
        );

        // Standalone day spa WITH duration/label -> ACCEPT
        const spaOk = await pg.query<{ id: string }>(
          `INSERT INTO public.private_escape_offers (
            public_code, partner_id, country_code, region_code, experience_category,
            duration_nights, day_spa_access_duration_minutes, day_spa_access_label,
            occupancy_adults, occupancy_children, board_basis, inclusions,
            stay_window_start, stay_window_end, availability_pattern,
            currency_code, regular_price_minor, preferential_price_minor,
            mandatory_charges_summary, cancellation_conditions,
            reference_price_basis, comparable_conditions_attested, internal_hotel_ref,
            status, publication_start_at, publication_end_at
          ) VALUES (
            'PE-RS-SPA02', $1, 'RS', 'belgrade_region', 'day_spa_escape',
            0, 240, 'Half-day thermal sanctuary access',
            2, 0, 'day_pass', ARRAY['thermal_spa_unlimited', 'wellness_treatment'],
            CURRENT_DATE + 1, CURRENT_DATE + 30, 'weekdays_only',
            'EUR', 20000, 12000,
            'No mandatory extra charges.',
            'Free reschedule up to 24 hours prior.',
            'Official direct spa day tariff for identical package', TRUE, 'SPA-REF-2',
            'draft', NOW() - INTERVAL '1 hour', NOW() + INTERVAL '14 days'
          ) RETURNING id`,
          [IDS.partnerHotelId]
        );
        assert(Boolean(spaOk.rows[0].id), 'Valid day spa offer must be accepted');

        // Approved offer requires Studio review fields -> REJECT without pricing_credibility_verified
        await expectSqlError(
          pg,
          `INSERT INTO public.private_escape_offers (
            public_code, partner_id, country_code, region_code, experience_category,
            duration_nights, occupancy_adults, occupancy_children, board_basis, inclusions,
            stay_window_start, stay_window_end, availability_pattern,
            currency_code, regular_price_minor, preferential_price_minor,
            mandatory_charges_summary, cancellation_conditions,
            reference_price_basis, comparable_conditions_attested, internal_hotel_ref,
            status, publication_start_at, publication_end_at
          ) VALUES (
            'PE-RS-UNREV', $1, 'RS', 'northern_serbia', 'thermal_wellness',
            2, 2, 0, 'half_board', ARRAY['thermal_spa_unlimited'],
            CURRENT_DATE + 1, CURRENT_DATE + 30, 'selected_dates',
            'EUR', 60000, 36000,
            'Local tourist tax 1.50 EUR/person/night payable at property.',
            'Free cancellation up to 48 hours before arrival.',
            'Official direct booking engine flexible rate for identical Thermal Suite', TRUE, 'FRUSKA-01',
            'approved', NOW() - INTERVAL '1 hour', NOW() + INTERVAL '14 days'
          )`,
          [IDS.partnerHotelId],
          'peo_approved_requires_studio_review_chk'
        );

        // Create approved live offer for handshake tests
        const liveRes = await pg.query<{ id: string }>(
          `INSERT INTO public.private_escape_offers (
            public_code, partner_id, country_code, region_code, experience_category,
            duration_nights, occupancy_adults, occupancy_children, board_basis, inclusions,
            stay_window_start, stay_window_end, availability_pattern,
            currency_code, regular_price_minor, preferential_price_minor,
            mandatory_charges_summary, cancellation_conditions,
            reference_price_basis, comparable_conditions_attested, internal_hotel_ref,
            status, publication_start_at, publication_end_at,
            pricing_credibility_verified, reviewed_by, reviewed_at
          ) VALUES (
            'PE-RS-LIVE01', $1, 'RS', 'northern_serbia', 'thermal_wellness',
            2, 2, 0, 'half_board', ARRAY['thermal_spa_unlimited', 'late_checkout'],
            CURRENT_DATE + 1, CURRENT_DATE + 30, 'selected_dates',
            'EUR', 60000, 36000,
            'Local tourist tax 1.50 EUR/person/night payable at property.',
            'Free cancellation up to 48 hours before arrival.',
            'Official direct booking engine flexible rate for identical Thermal Suite', TRUE, 'FRUSKA-IDEMO-40',
            'approved', NOW() - INTERVAL '1 hour', NOW() + INTERVAL '14 days',
            TRUE, $2, NOW()
          ) RETURNING id`,
          [IDS.partnerHotelId, IDS.reviewerId]
        );
        liveOfferId = liveRes.rows[0].id;
        assert(Boolean(liveOfferId), 'Approved live offer created');
      },
    },
    {
      name: 'PG-05: Inquiry creation enforces country gate, 12h SLA, outbox trigger, zero partner_id leak, and immutable snapshot',
      fn: async (pg) => {
        await pg.query(`UPDATE public.partners SET can_publish_private_escapes = TRUE WHERE id = $1`, [IDS.partnerHotelId]);

        const startDate = new Date(Date.now() + 3 * 86400_000);
        const endDate = new Date(startDate.getTime() + 2 * 86400_000);

        // Must fail while countries.private_escapes_enabled = FALSE
        await expectSqlError(
          pg,
          `SELECT public.create_private_escape_inquiry($1::UUID, 'Quiet weekend'::TEXT, $2::UUID, $3::TIMESTAMPTZ, $4::TIMESTAMPTZ, 'Ana'::VARCHAR, 2::SMALLINT, 0::SMALLINT, 'ana@example.com'::VARCHAR, NULL::VARCHAR)`,
          [liveOfferId, IDS.languageEnId, startDate.toISOString(), endDate.toISOString()],
          'Private Escapes is not currently active in this country.'
        );

        // Enable RS ONLY inside this isolated in-memory test database
        await pg.query(`UPDATE public.countries SET private_escapes_enabled = TRUE WHERE code = 'RS'`);

        const inqRes = await pg.query<{ res: any }>(
          `SELECT public.create_private_escape_inquiry($1::UUID, 'Quiet weekend'::TEXT, $2::UUID, $3::TIMESTAMPTZ, $4::TIMESTAMPTZ, 'Ana'::VARCHAR, 2::SMALLINT, 0::SMALLINT, 'ana@example.com'::VARCHAR, NULL::VARCHAR) AS res`,
          [liveOfferId, IDS.languageEnId, startDate.toISOString(), endDate.toISOString()]
        );
        const payload = inqRes.rows[0].res;
        assert(Boolean(payload.inquiry_id), 'Inquiry creation must return inquiry_id');
        assert(payload.partner_id === undefined && payload.first_partner_id === undefined, 'Stage 2 response must NOT expose partner_id or first_partner_id');

        liveInquiryId = payload.inquiry_id;
        liveMatchId = payload.first_match_id;
        liveVisitorToken = payload.raw_recovery_token;

        // Verify 12-hour SLA stored on inquiry_matches.expires_at
        const matchRes = await pg.query<{ diff_hours: number }>(
          `SELECT EXTRACT(EPOCH FROM (expires_at - offered_at)) / 3600.0 AS diff_hours FROM public.inquiry_matches WHERE id = $1`,
          [liveMatchId]
        );
        assert(Math.abs(Number(matchRes.rows[0].diff_hours) - 12) < 0.05, `Expected ~12h SLA, got ${matchRes.rows[0].diff_hours}`);

        // Verify trigger_notification_on_match inserted partner outbox row with 12h expires_at
        const notifRes = await pg.query<{ recipient_type: string; recipient_id: string; payload: any }>(
          `SELECT recipient_type, recipient_id, payload FROM public.notification_outbox WHERE idempotency_key = $1`,
          [`partner_offer_${liveMatchId}`]
        );
        assert(notifRes.rows.length === 1, 'Notification outbox trigger must enqueue partner notification');
        assert(notifRes.rows[0].recipient_type === 'partner' && notifRes.rows[0].recipient_id === IDS.partnerHotelId, 'Outbox recipient must be originating hotel');
        assert(Boolean(notifRes.rows[0].payload?.expires_at), 'Outbox payload must include 12h expires_at');

        // Verify immutable snapshot trigger blocks UPDATE and DELETE
        await expectSqlError(
          pg,
          `UPDATE public.inquiry_private_escape_snapshots SET preferential_price_minor = 1 WHERE inquiry_id = $1`,
          [liveInquiryId],
          'immutable'
        );
        await expectSqlError(
          pg,
          `DELETE FROM public.inquiry_private_escape_snapshots WHERE inquiry_id = $1`,
          [liveInquiryId],
          'immutable'
        );

        // Verify later offer price edit does NOT mutate snapshot
        await pg.query(
          `UPDATE public.private_escape_offers SET preferential_price_minor = 42000 WHERE id = $1`,
          [liveOfferId]
        );
        const snapRes = await pg.query<{ pref: string; disc: number; ref: string }>(
          `SELECT preferential_price_minor AS pref, discount_percent AS disc, internal_hotel_ref AS ref
           FROM public.inquiry_private_escape_snapshots WHERE inquiry_id = $1`,
          [liveInquiryId]
        );
        assert(Number(snapRes.rows[0].pref) === 36000 && Number(snapRes.rows[0].disc) === 40 && snapRes.rows[0].ref === 'FRUSKA-IDEMO-40', 'Snapshot must preserve original commercial terms');
      },
    },
    {
      name: 'PG-06: Stage 3->4 handshake confirms direct introduction without inventory mutation and preserves Part A1 visitor privacy',
      fn: async (pg) => {
        const newOpps = await pg.query<{ res: any }>(`SELECT public.get_partner_opportunities_secure($1, 'new') AS res`, [IDS.partnerHotelId]);
        assert(newOpps.rows[0].res.success === true && newOpps.rows[0].res.opportunities.length === 1, 'Hotel should see 1 new private escape opportunity');
        const opp = newOpps.rows[0].res.opportunities[0];
        assert(opp.inquiry_domain === 'private_escape', 'Opportunity domain must be private_escape');
        assert(opp.private_escape_snapshot?.discount_percent === 40, 'Opportunity should expose immutable snapshot discount');
        assert(!JSON.stringify(opp).includes('ana@example.com'), 'Part A1 privacy: zero visitor email in partner opportunities');

        await pg.query(`UPDATE public.inquiry_matches SET status = 'responded' WHERE id = $1`, [liveMatchId]);
        await pg.query(`UPDATE public.inquiries SET status = 'awaiting_visitor' WHERE id = $1`, [liveInquiryId]);
        await pg.query(
          `INSERT INTO public.partner_responses (match_id, response_type, status) VALUES ($1, 'accept_as_requested', 'submitted')`,
          [liveMatchId]
        );

        const confRes = await pg.query<{ res: any }>(
          `SELECT public.confirm_proposal($1, $2, $3) AS res`,
          [liveInquiryId, liveVisitorToken, liveMatchId]
        );
        const conf = confRes.rows[0].res;
        assert(conf.success === true && conf.status === 'confirmed', 'confirm_proposal must succeed');
        assert(conf.confirmation_type === 'direct_property_introduction', 'Private escape confirmation_type must be direct_property_introduction');
        assert(
          conf.message === 'Introduction confirmed. Contact the property directly to complete your reservation.',
          'Exact direct-introduction notice required'
        );

        const actOpps = await pg.query<{ res: any }>(`SELECT public.get_partner_opportunities_secure($1, 'active') AS res`, [IDS.partnerHotelId]);
        const actOpp = actOpps.rows[0].res.opportunities[0];
        assert(actOpp.visitor_contact?.visitor_name === 'Ana', 'Confirmed opportunity may show visitor_name');
        assert(actOpp.visitor_contact?.email === undefined && actOpp.visitor_contact?.phone_number === undefined, 'Zero visitor email/phone even after confirmation');
      },
    },
    {
      name: 'PG-07: Strictly non-cascading behaviour on decline_proposal, advance_inquiry_queue, and run_operational_watchdog',
      fn: async (pg) => {
        const startDate = new Date(Date.now() + 5 * 86400_000);
        const endDate = new Date(startDate.getTime() + 2 * 86400_000);

        // Inquiry B: visitor declines Stage 3 proposal -> transitions directly to 'closed'
        const inqBRes = await pg.query<{ res: any }>(
          `SELECT public.create_private_escape_inquiry($1::UUID, 'Decline test'::TEXT, $2::UUID, $3::TIMESTAMPTZ, $4::TIMESTAMPTZ, 'Marko'::VARCHAR, 2::SMALLINT, 0::SMALLINT, 'marko@example.com'::VARCHAR, NULL::VARCHAR) AS res`,
          [liveOfferId, IDS.languageEnId, startDate.toISOString(), endDate.toISOString()]
        );
        const inqB = inqBRes.rows[0].res;
        await pg.query(`UPDATE public.inquiry_matches SET status = 'responded' WHERE id = $1`, [inqB.first_match_id]);
        await pg.query(`UPDATE public.inquiries SET status = 'awaiting_visitor' WHERE id = $1`, [inqB.inquiry_id]);
        await pg.query(`INSERT INTO public.partner_responses (match_id, response_type, status) VALUES ($1, 'accept_as_requested', 'submitted')`, [inqB.first_match_id]);

        const decRes = await pg.query<{ res: any }>(
          `SELECT public.decline_proposal($1, $2, $3, 'Changed plans') AS res`,
          [inqB.inquiry_id, inqB.raw_recovery_token, inqB.first_match_id]
        );
        assert(decRes.rows[0].res.success === true && decRes.rows[0].res.status === 'closed', 'decline_proposal must close without cascade');
        const matchCntB = await pg.query<{ cnt: string }>(`SELECT COUNT(*)::text AS cnt FROM public.inquiry_matches WHERE inquiry_id = $1`, [inqB.inquiry_id]);
        assert(Number(matchCntB.rows[0].cnt) === 1, 'Zero cascade: Inquiry B must still have exactly 1 match row');

        const statusB = await pg.query<{ status: string }>(`SELECT status::text FROM public.inquiries WHERE id = $1`, [inqB.inquiry_id]);
        assert(statusB.rows[0].status === 'closed', 'Inquiry B status must be closed (never needs_assistance)');

        // Inquiry C: hotel expires/declines -> advance_inquiry_queue closes directly
        const inqCRes = await pg.query<{ res: any }>(
          `SELECT public.create_private_escape_inquiry($1::UUID, 'Timeout test'::TEXT, $2::UUID, $3::TIMESTAMPTZ, $4::TIMESTAMPTZ, 'Jelena'::VARCHAR, 2::SMALLINT, 0::SMALLINT, 'jelena@example.com'::VARCHAR, NULL::VARCHAR) AS res`,
          [liveOfferId, IDS.languageEnId, startDate.toISOString(), endDate.toISOString()]
        );
        const inqC = inqCRes.rows[0].res;
        await pg.query(`UPDATE public.inquiry_matches SET status = 'expired' WHERE id = $1`, [inqC.first_match_id]);
        await pg.query(`SELECT public.advance_inquiry_queue($1)`, [inqC.inquiry_id]);
        const statusC = await pg.query<{ status: string }>(`SELECT status::text FROM public.inquiries WHERE id = $1`, [inqC.inquiry_id]);
        assert(statusC.rows[0].status === 'closed', 'advance_inquiry_queue must close private_escape directly');

        // Inquiry D: stuck in matching with zero active matches -> run_operational_watchdog closes directly
        const inqDRes = await pg.query<{ res: any }>(
          `SELECT public.create_private_escape_inquiry($1::UUID, 'Watchdog test'::TEXT, $2::UUID, $3::TIMESTAMPTZ, $4::TIMESTAMPTZ, 'Petar'::VARCHAR, 2::SMALLINT, 0::SMALLINT, 'petar@example.com'::VARCHAR, NULL::VARCHAR) AS res`,
          [liveOfferId, IDS.languageEnId, startDate.toISOString(), endDate.toISOString()]
        );
        const inqD = inqDRes.rows[0].res;
        await pg.query(`UPDATE public.inquiry_matches SET status = 'declined' WHERE id = $1`, [inqD.first_match_id]);
        await pg.query(`UPDATE public.inquiry_candidates SET candidate_status = 'skipped' WHERE inquiry_id = $1`, [inqD.inquiry_id]);
        await pg.query(`SELECT public.run_operational_watchdog()`);
        const statusD = await pg.query<{ status: string }>(`SELECT status::text FROM public.inquiries WHERE id = $1`, [inqD.inquiry_id]);
        assert(statusD.rows[0].status === 'closed', 'run_operational_watchdog must close stuck private_escape without concierge escalation');
      },
    },
    {
      name: 'PG-08: Self-contained transactional rollback blocks on live inquiries, then executes cleanly & restores all 6 baseline RPCs',
      fn: async (pg) => {
        await expectSqlError(pg, rollbackSql, undefined, 'ROLLBACK_BLOCKED');
        await pg.exec('ROLLBACK;');

        await pg.exec(`
          DROP TRIGGER secure_private_escape_snapshots_immutability ON public.inquiry_private_escape_snapshots;
          DELETE FROM public.inquiry_private_escape_snapshots;
          DELETE FROM public.inquiries WHERE inquiry_domain = 'private_escape';
        `);

        await pg.exec(rollbackSql);

        const tblRes = await pg.query<{ cnt: string }>(
          `SELECT COUNT(*)::text AS cnt FROM information_schema.tables
           WHERE table_schema = 'public' AND table_name IN ('private_escape_offers', 'inquiry_private_escape_snapshots')`
        );
        assert(Number(tblRes.rows[0].cnt) === 0, 'Both Private Escapes tables must be dropped');

        const colRes = await pg.query<{ cnt: string }>(
          `SELECT COUNT(*)::text AS cnt FROM information_schema.columns
           WHERE table_schema = 'public'
             AND ((table_name = 'countries' AND column_name = 'private_escapes_enabled')
               OR (table_name = 'partners' AND column_name = 'can_publish_private_escapes')
               OR (table_name = 'partner_profile_content' AND column_name LIKE 'hospitality_%')
               OR (table_name = 'inquiries' AND column_name = 'private_escape_offer_id'))`
        );
        assert(Number(colRes.rows[0].cnt) === 0, 'All 6 additive columns must be removed');

        const restoredOpps = await pg.query<{ res: any }>(
          `SELECT public.get_partner_opportunities_secure($1, 'new') AS res`,
          [IDS.partnerHotelId]
        );
        assert(restoredOpps.rows[0].res.success === true, 'Restored baseline get_partner_opportunities_secure must execute cleanly after rollback');

        const restoredWatchdog = await pg.query<{ cnt: number }>(`SELECT public.run_operational_watchdog() AS cnt`);
        assert(Number.isInteger(restoredWatchdog.rows[0].cnt), 'Restored baseline run_operational_watchdog must execute cleanly after rollback');
      },
    },
  ];

  let passed = 0;
  for (const tc of tests) {
    try {
      await tc.fn(db);
      console.log(`[✓ PASS] ${tc.name}`);
      passed++;
    } catch (err: any) {
      console.error(`[✗ FAIL] ${tc.name}`);
      console.error(`  ${err?.message || err}`);
      await db.close();
      process.exit(1);
    }
  }

  await db.close();
  console.log(`\n=== ALL ${passed}/${tests.length} ISOLATED POSTGRESQL (PGlite WASM) INTEGRATION TESTS PASSED ===`);
}

run().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
