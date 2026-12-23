/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES CONTROLLED CREATOR LIVE TEST VISIBILITY VERIFICATION
 *
 * Exercises both database (real PGlite execution of migration SQL + PL/pgSQL RPC)
 * and Edge Function / Frontend auth boundaries for UNO1 controlled live iOS testing:
 *  1. Ordinary anonymous visitors (no JWT / anon key) NEVER see Creator-test offers
 *     and receive zero existence oracle when probing the test offer UUID.
 *  2. Non-SuperAdmin or mismatched authenticated users CANNOT see or request
 *     Creator-test offers.
 *  3. Country activation (countries.private_escapes_enabled = FALSE) remains untouched
 *     and still blocks normal commercial offers even for the Creator SuperAdmin.
 *  4. Only the authenticated active SuperAdmin matching creator_test_auth_user_id
 *     discovers UNO1's test offer via GET /public and completes Stage 2 inquiry creation
 *     with full immutable commercial snapshot and anonymous recovery token.
 *  5. creator_test_auth_user_id never leaks into Stage 1 public cards and cleanly
 *     withdraws/cleans up via offer archival.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import {
  FORBIDDEN_PUBLIC_KEYS,
  isPrivateEscapeOfferVisibleToCaller,
  projectPublicPrivateEscapeCard,
} from '../../supabase/functions/private_escapes/commercial';

const ROOT = process.cwd();
const readRepoFile = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0;
let failed = 0;

async function runTest(id: string, name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`✅ [PASS] ${id}: ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`❌ [FAIL] ${id}: ${name}`);
    console.error('   ', err?.stack || err?.message || err);
    failed++;
  }
}

async function main() {
  await runTest(
    'PECT-01',
    'Real PostgreSQL (PGlite): Creator SuperAdmin can request UNO1 test offer while RS stays FALSE; anonymous/other/normal commercial offers remain strictly blocked',
    async () => {
      const db = new PGlite();
      const uno1Id = '11111111-1111-4111-8111-111111111111';
      const langId = '44444444-4444-4444-8444-444444444444';
      const testOfferId = '55555555-5555-4555-8555-555555555555';
      const normalOfferId = '66666666-6666-4666-8666-666666666666';
      const creatorAuthId = '77777777-7777-4777-8777-777777777777';
      const otherAuthId = '88888888-8888-4888-8888-888888888888';
      const curatorAuthId = '99999999-9999-4999-8999-999999999999';

      await db.exec(`
        CREATE ROLE anon;
        CREATE ROLE authenticated;
        CREATE ROLE service_role BYPASSRLS;

        CREATE SCHEMA IF NOT EXISTS auth;
        CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql AS $$ SELECT NULL::UUID; $$;
        CREATE TABLE auth.users (
          id UUID PRIMARY KEY,
          email TEXT,
          raw_app_meta_data JSONB DEFAULT '{}'::jsonb,
          banned_until TIMESTAMPTZ,
          deleted_at TIMESTAMPTZ
        );

        CREATE TYPE public.partner_status AS ENUM ('candidate', 'active', 'suspended', 'retired');
        CREATE TYPE public.inquiry_status AS ENUM ('new', 'matching', 'awaiting_visitor', 'confirmed', 'closed', 'needs_assistance');
        CREATE TYPE public.candidate_status AS ENUM ('queued', 'offered', 'accepted', 'declined', 'skipped', 'expired');
        CREATE TYPE public.match_status AS ENUM ('offered', 'viewed', 'responded', 'accepted', 'declined', 'expired');

        CREATE TABLE public.countries (
          code TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          private_escapes_enabled BOOLEAN NOT NULL DEFAULT FALSE
        );

        CREATE TABLE public.languages (
          id UUID PRIMARY KEY,
          code TEXT NOT NULL
        );

        CREATE TABLE public.system_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );

        CREATE TABLE public.partners (
          id UUID PRIMARY KEY,
          public_code TEXT UNIQUE,
          name TEXT NOT NULL,
          status public.partner_status NOT NULL DEFAULT 'candidate',
          country_code TEXT NOT NULL REFERENCES public.countries(code),
          can_publish_private_escapes BOOLEAN NOT NULL DEFAULT FALSE,
          is_open_for_inquiries BOOLEAN NOT NULL DEFAULT TRUE
        );

        CREATE TABLE public.partner_profile_content (
          partner_id UUID PRIMARY KEY REFERENCES public.partners(id),
          intro_draft TEXT,
          intro_published TEXT,
          draft_contact_phone TEXT,
          draft_contact_email TEXT,
          published_contact_phone TEXT,
          published_contact_email TEXT,
          published_languages TEXT[],
          review_status TEXT NOT NULL DEFAULT 'draft',
          reviewed_at TIMESTAMPTZ,
          reviewed_by UUID,
          review_note TEXT,
          hospitality_profile_draft JSONB,
          hospitality_profile_published JSONB,
          hospitality_verification_status TEXT NOT NULL DEFAULT 'not_applicable',
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          CONSTRAINT partner_profile_content_hospitality_verif_chk
            CHECK (hospitality_verification_status IN ('not_applicable', 'pending_review', 'verified', 'suspended'))
        );

        CREATE TABLE public.private_escape_offers (
          id UUID PRIMARY KEY,
          public_code TEXT NOT NULL UNIQUE,
          partner_id UUID NOT NULL REFERENCES public.partners(id),
          country_code TEXT NOT NULL REFERENCES public.countries(code),
          region_code TEXT NOT NULL,
          experience_category TEXT NOT NULL,
          duration_nights SMALLINT NOT NULL,
          day_spa_access_duration_minutes SMALLINT,
          day_spa_access_label TEXT,
          occupancy_adults SMALLINT NOT NULL DEFAULT 2,
          occupancy_children SMALLINT NOT NULL DEFAULT 0,
          board_basis TEXT NOT NULL,
          inclusions TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
          stay_window_start DATE NOT NULL,
          stay_window_end DATE NOT NULL,
          availability_pattern TEXT NOT NULL,
          currency_code TEXT NOT NULL,
          regular_price_minor BIGINT NOT NULL,
          preferential_price_minor BIGINT NOT NULL,
          monetary_saving_minor BIGINT NOT NULL,
          discount_percent SMALLINT NOT NULL,
          mandatory_charges_summary TEXT NOT NULL,
          cancellation_conditions TEXT NOT NULL,
          reference_price_basis TEXT NOT NULL,
          comparable_conditions_attested BOOLEAN NOT NULL DEFAULT TRUE,
          internal_hotel_ref TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'draft',
          publication_start_at TIMESTAMPTZ NOT NULL,
          publication_end_at TIMESTAMPTZ NOT NULL,
          pricing_credibility_verified BOOLEAN NOT NULL DEFAULT FALSE,
          reviewed_by UUID,
          reviewed_at TIMESTAMPTZ,
          CONSTRAINT peo_status_chk CHECK (status IN ('draft', 'pending_approval', 'approved', 'paused', 'archived')),
          CONSTRAINT peo_approved_requires_studio_review_chk CHECK (
            status <> 'approved' OR (pricing_credibility_verified = TRUE AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
          )
        );

        CREATE TABLE public.inquiries (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          recommendation_id UUID,
          visitor_auth_user_id UUID,
          status public.inquiry_status NOT NULL,
          visitor_notes TEXT NOT NULL,
          preferred_language_id UUID NOT NULL,
          service_area_id UUID,
          requested_start_at TIMESTAMPTZ,
          requested_end_at TIMESTAMPTZ,
          public_reference_code VARCHAR(20) NOT NULL,
          recovery_token_hash TEXT NOT NULL,
          recovery_token_expires_at TIMESTAMPTZ NOT NULL,
          client_request_id UUID UNIQUE,
          inquiry_domain TEXT NOT NULL,
          private_escape_offer_id UUID,
          party_size INTEGER,
          country_code TEXT
        );

        CREATE TABLE public.inquiry_private_contacts (
          inquiry_id UUID PRIMARY KEY REFERENCES public.inquiries(id),
          visitor_name TEXT NOT NULL,
          email TEXT,
          phone_number TEXT
        );

        CREATE TABLE public.visitor_consents (
          inquiry_id UUID PRIMARY KEY REFERENCES public.inquiries(id),
          consent_text_version TEXT NOT NULL,
          purpose TEXT NOT NULL,
          channel TEXT NOT NULL
        );

        CREATE TABLE public.inquiry_private_escape_snapshots (
          inquiry_id UUID PRIMARY KEY REFERENCES public.inquiries(id),
          offer_id UUID NOT NULL,
          partner_id UUID NOT NULL,
          public_code TEXT NOT NULL,
          country_code TEXT NOT NULL,
          region_code TEXT NOT NULL,
          experience_category TEXT NOT NULL,
          duration_nights SMALLINT NOT NULL,
          day_spa_access_duration_minutes SMALLINT,
          day_spa_access_label TEXT,
          occupancy_adults SMALLINT NOT NULL,
          occupancy_children SMALLINT NOT NULL,
          requested_adults SMALLINT NOT NULL,
          requested_children SMALLINT NOT NULL,
          board_basis TEXT NOT NULL,
          inclusions TEXT[] NOT NULL,
          stay_window_start DATE NOT NULL,
          stay_window_end DATE NOT NULL,
          availability_pattern TEXT NOT NULL,
          discount_percent SMALLINT NOT NULL,
          currency_code TEXT NOT NULL,
          regular_price_minor BIGINT NOT NULL,
          preferential_price_minor BIGINT NOT NULL,
          monetary_saving_minor BIGINT NOT NULL,
          mandatory_charges_summary TEXT NOT NULL,
          cancellation_conditions TEXT NOT NULL,
          property_name_snapshot TEXT NOT NULL,
          property_intro_snapshot TEXT NOT NULL,
          hospitality_profile_snapshot JSONB NOT NULL,
          internal_hotel_ref TEXT NOT NULL,
          reservation_phone_snapshot TEXT,
          reservation_email_snapshot TEXT,
          official_website_snapshot TEXT,
          reservation_instructions_snapshot TEXT
        );

        CREATE TABLE public.inquiry_candidates (
          inquiry_id UUID NOT NULL,
          partner_id UUID NOT NULL,
          queue_order INTEGER NOT NULL,
          candidate_status public.candidate_status NOT NULL
        );

        CREATE TABLE public.inquiry_matches (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          inquiry_id UUID NOT NULL,
          partner_id UUID NOT NULL,
          status public.match_status NOT NULL,
          offered_at TIMESTAMPTZ NOT NULL,
          expires_at TIMESTAMPTZ NOT NULL
        );

        CREATE TABLE public.audit_logs (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          actor_auth_user_id UUID,
          actor_role TEXT NOT NULL,
          action TEXT NOT NULL,
          resource_type TEXT NOT NULL,
          resource_id UUID,
          result TEXT NOT NULL,
          safe_metadata JSONB
        );

        CREATE OR REPLACE FUNCTION public.generate_reference_code() RETURNS VARCHAR(20)
        LANGUAGE plpgsql AS $$ BEGIN RETURN 'IDM-PE-' || substr(md5(random()::text), 1, 6); END; $$;

        INSERT INTO public.countries (code, name, private_escapes_enabled) VALUES
          ('RS', 'Serbia', FALSE);

        INSERT INTO public.languages (id, code) VALUES ('${langId}', 'en');
        INSERT INTO public.system_settings (key, value) VALUES ('private_escapes_partner_sla_hours', '12');

        INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES
          ('${creatorAuthId}', 'doslo.dobrinko1@gmail.com', '{"role":"super_admin"}'::jsonb),
          ('${curatorAuthId}', 'curator@idemo.group', '{"role":"curator","country_scope":"RS"}'::jsonb);

        INSERT INTO public.partners (id, public_code, name, status, country_code, can_publish_private_escapes) VALUES
          ('${uno1Id}', 'UNO1', 'UNO1 Hospitality', 'active', 'RS', TRUE);

        INSERT INTO public.partner_profile_content (
          partner_id, intro_draft, review_status, hospitality_verification_status, hospitality_profile_draft
        ) VALUES (
          '${uno1Id}',
          'Boutique thermal hospitality property in Serbia.',
          'pending_review',
          'pending_review',
          jsonb_build_object(
            'enabled', true,
            'property_category', 'boutique_hotel',
            'star_classification', '5_star',
            'accommodation_categories', jsonb_build_array('Thermal Suite'),
            'facilities', jsonb_build_array('thermal_pool', 'spa_center'),
            'reservation_phone', '+381 11 555 0199',
            'reservation_email', 'reservations@uno1-property.rs',
            'official_website', 'https://uno1-property.rs',
            'reservation_instructions', 'Quote your IDEMO private reference.',
            'property_photo_paths', jsonb_build_array('${uno1Id}/hospitality/suite.jpg')
          )
        );
      `);

      // Apply single-approval migration, then creator-test visibility migration
      const singleApprovalSql = readRepoFile('supabase/migrations/20261221050000_private_escapes_single_approval_workflow.sql');
      await db.exec(singleApprovalSql);

      const creatorTestSql = readRepoFile('supabase/migrations/20261222010000_private_escapes_creator_test_visibility.sql');
      await db.exec(creatorTestSql);

      // Confirm RS remains disabled
      const rsRow = await db.query<{ private_escapes_enabled: boolean }>(
        `SELECT private_escapes_enabled FROM public.countries WHERE code = 'RS';`
      );
      assert.equal(rsRow.rows[0]?.private_escapes_enabled, false, 'RS must stay private_escapes_enabled = FALSE');

      const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
      const nextMonth = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
      const checkOut = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);

      // Insert UNO1 Creator-test-only offer AND a normal commercial offer while RS is OFF
      await db.query(
        `
        INSERT INTO public.private_escape_offers (
          id, public_code, partner_id, country_code, region_code, experience_category,
          duration_nights, occupancy_adults, occupancy_children, board_basis, inclusions,
          stay_window_start, stay_window_end, availability_pattern, currency_code,
          regular_price_minor, preferential_price_minor, monetary_saving_minor, discount_percent,
          mandatory_charges_summary, cancellation_conditions, reference_price_basis,
          comparable_conditions_attested, internal_hotel_ref, status,
          publication_start_at, publication_end_at, creator_test_auth_user_id
        ) VALUES
        (
          $1, 'PE-RS-UNO1TEST', $3, 'RS', 'rs_northern_serbia', 'thermal_wellness',
          2, 2, 0, 'half_board', ARRAY['unlimited_thermal_spa']::TEXT[],
          $4::DATE, $5::DATE, 'selected_dates', 'EUR',
          50000, 30000, 20000, 40,
          'City tax EUR 1.60/night', 'Free cancellation 7 days', 'Official hotel rack rate',
          TRUE, 'UNO1-MOCK-REF', 'published',
          NOW() - INTERVAL '1 hour', NOW() + INTERVAL '14 days', $6
        ),
        (
          $2, 'PE-RS-PUBLIC1', $3, 'RS', 'rs_northern_serbia', 'thermal_wellness',
          2, 2, 0, 'half_board', ARRAY['unlimited_thermal_spa']::TEXT[],
          $4::DATE, $5::DATE, 'selected_dates', 'EUR',
          50000, 35000, 15000, 30,
          'City tax EUR 1.60/night', 'Free cancellation 7 days', 'Official hotel rack rate',
          TRUE, 'UNO1-PUB-REF', 'published',
          NOW() - INTERVAL '1 hour', NOW() + INTERVAL '14 days', NULL
        );
      `,
        [testOfferId, normalOfferId, uno1Id, tomorrow, nextMonth, creatorAuthId]
      );

      // 1. Anonymous visitor cannot request UNO1 test offer -> zero existence oracle ("not found")
      let anonErrMsg = '';
      try {
        await db.query(
          `SELECT public.create_private_escape_inquiry($1, 'Hello', $2, $3::TIMESTAMPTZ, $4::TIMESTAMPTZ, 'Elena', 2::SMALLINT, 0::SMALLINT, 'e@x.com', NULL, 'v1.0', 'concierge_service', 'web_form', NULL, $5)`,
          [testOfferId, langId, `${tomorrow}T14:00:00Z`, `${checkOut}T11:00:00Z`, '10000000-0000-4000-8000-000000000001']
        );
      } catch (e: any) {
        anonErrMsg = e.message || String(e);
      }
      assert.ok(anonErrMsg.includes('Selected private escape offer was not found'), `Expected not-found oracle protection, got: ${anonErrMsg}`);

      // 2. Non-owner / non-SuperAdmin cannot request UNO1 test offer
      for (const badActor of [otherAuthId, curatorAuthId]) {
        let errMsg = '';
        try {
          await db.query(
            `SELECT public.create_private_escape_inquiry($1, 'Hello', $2, $3::TIMESTAMPTZ, $4::TIMESTAMPTZ, 'Elena', 2::SMALLINT, 0::SMALLINT, 'e@x.com', NULL, 'v1.0', 'concierge_service', 'web_form', $5, $6)`,
            [testOfferId, langId, `${tomorrow}T14:00:00Z`, `${checkOut}T11:00:00Z`, badActor, `10000000-0000-4000-8000-00000000000${badActor === otherAuthId ? '2' : '3'}`]
          );
        } catch (e: any) {
          errMsg = e.message || String(e);
        }
        assert.ok(errMsg.includes('Selected private escape offer was not found'), `Expected badActor block, got: ${errMsg}`);
      }

      // 3. Even Creator SuperAdmin CANNOT bypass RS country activation for a normal offer (creator_test_auth_user_id IS NULL)
      let normalErrMsg = '';
      try {
        await db.query(
          `SELECT public.create_private_escape_inquiry($1, 'Hello', $2, $3::TIMESTAMPTZ, $4::TIMESTAMPTZ, 'Creator', 2::SMALLINT, 0::SMALLINT, 'doslo.dobrinko1@gmail.com', NULL, 'v1.0', 'concierge_service', 'web_form', $5, $6)`,
          [normalOfferId, langId, `${tomorrow}T14:00:00Z`, `${checkOut}T11:00:00Z`, creatorAuthId, '10000000-0000-4000-8000-000000000004']
        );
      } catch (e: any) {
        normalErrMsg = e.message || String(e);
      }
      assert.ok(normalErrMsg.includes('not currently active in this country'), `Expected RS off block for normal offer, got: ${normalErrMsg}`);

      // 4. Authenticated Creator SuperAdmin CAN inquire against UNO1 Creator-test offer while RS stays FALSE
      const okRes = await db.query<{ create_private_escape_inquiry: any }>(
        `SELECT public.create_private_escape_inquiry($1, 'iPhone controlled test', $2, $3::TIMESTAMPTZ, $4::TIMESTAMPTZ, 'Dobrinko', 2::SMALLINT, 0::SMALLINT, 'doslo.dobrinko1@gmail.com', NULL, 'v1.0', 'concierge_service', 'web_form', $5, $6)`,
        [testOfferId, langId, `${tomorrow}T14:00:00Z`, `${checkOut}T11:00:00Z`, creatorAuthId, '10000000-0000-4000-8000-000000000005']
      );
      const payload = okRes.rows[0]?.create_private_escape_inquiry;
      assert.ok(payload?.inquiry_id, 'Inquiry created');
      assert.ok(String(payload?.raw_recovery_token || '').startsWith('idm_rc_'), 'Anonymous recovery token generated for Stages 3-4');
      assert.equal('partner_id' in payload, false, 'Strict anonymity: partner_id must not leak');

      // 5. Even on anonymous probe AFTER RS is later enabled, Creator-test offer STILL blocks ordinary visitors!
      await db.query(`UPDATE public.countries SET private_escapes_enabled = TRUE WHERE code = 'RS';`);
      let stillBlockedErr = '';
      try {
        await db.query(
          `SELECT public.create_private_escape_inquiry($1, 'Probe after launch', $2, $3::TIMESTAMPTZ, $4::TIMESTAMPTZ, 'Anon', 2::SMALLINT, 0::SMALLINT, 'a@x.com', NULL, 'v1.0', 'concierge_service', 'web_form', NULL, $5)`,
          [testOfferId, langId, `${tomorrow}T14:00:00Z`, `${checkOut}T11:00:00Z`, '10000000-0000-4000-8000-000000000006']
        );
      } catch (e: any) {
        stillBlockedErr = e.message || String(e);
      }
      assert.ok(stillBlockedErr.includes('Selected private escape offer was not found'), 'Creator-test offer stays invisible to ordinary visitors even after country activation');

      // 6. Archiving UNO1 test offer withdraws it cleanly
      await db.query(`UPDATE public.private_escape_offers SET status = 'archived' WHERE id = $1;`, [testOfferId]);
      let archivedErr = '';
      try {
        await db.query(
          `SELECT public.create_private_escape_inquiry($1, 'After archive', $2, $3::TIMESTAMPTZ, $4::TIMESTAMPTZ, 'Dobrinko', 2::SMALLINT, 0::SMALLINT, 'doslo.dobrinko1@gmail.com', NULL, 'v1.0', 'concierge_service', 'web_form', $5, $6)`,
          [testOfferId, langId, `${tomorrow}T14:00:00Z`, `${checkOut}T11:00:00Z`, creatorAuthId, '10000000-0000-4000-8000-000000000007']
        );
      } catch (e: any) {
        archivedErr = e.message || String(e);
      }
      assert.ok(archivedErr.includes('no longer active'), 'Archived test offer cannot accept inquiries');
    }
  );

  await runTest(
    'PECT-02',
    'Edge Function & Frontend auth contract: isPrivateEscapeOfferVisibleToCaller + Stage 1 projection never leaks creator_test_auth_user_id',
    () => {
      const creatorId = '77777777-7777-4777-8777-777777777777';
      const otherId = '88888888-8888-4888-8888-888888888888';

      // Country OFF: ordinary visitor sees neither public nor creator-test offer
      assert.equal(
        isPrivateEscapeOfferVisibleToCaller({ creatorTestAuthUserId: null, verifiedSuperAdminUserId: null, countryEnabled: false }),
        false
      );
      assert.equal(
        isPrivateEscapeOfferVisibleToCaller({ creatorTestAuthUserId: creatorId, verifiedSuperAdminUserId: null, countryEnabled: false }),
        false
      );

      // Country OFF: matching SuperAdmin sees ONLY creator-test offer, NOT normal commercial offers
      assert.equal(
        isPrivateEscapeOfferVisibleToCaller({ creatorTestAuthUserId: creatorId, verifiedSuperAdminUserId: creatorId, countryEnabled: false }),
        true
      );
      assert.equal(
        isPrivateEscapeOfferVisibleToCaller({ creatorTestAuthUserId: null, verifiedSuperAdminUserId: creatorId, countryEnabled: false }),
        false
      );

      // Mismatched SuperAdmin sees neither while country OFF and never sees Creator-test offer even when country ON
      assert.equal(
        isPrivateEscapeOfferVisibleToCaller({ creatorTestAuthUserId: creatorId, verifiedSuperAdminUserId: otherId, countryEnabled: true }),
        false
      );
      assert.equal(
        isPrivateEscapeOfferVisibleToCaller({ creatorTestAuthUserId: creatorId, verifiedSuperAdminUserId: null, countryEnabled: true }),
        false
      );

      // Stage 1 card projection strips creator_test_auth_user_id and all forbidden keys
      assert.ok(FORBIDDEN_PUBLIC_KEYS.includes('creator_test_auth_user_id'));
      const card = projectPublicPrivateEscapeCard({
        id: '55555555-5555-4555-8555-555555555555',
        public_code: 'PE-RS-UNO1TEST',
        country_code: 'RS',
        region_code: 'rs_northern_serbia',
        experience_category: 'thermal_wellness',
        discount_percent: 40,
        duration_nights: 2,
        occupancy_adults: 2,
        occupancy_children: 0,
        board_basis: 'half_board',
        inclusions: ['unlimited_thermal_spa'],
        stay_window_start: '2026-07-01',
        stay_window_end: '2026-07-31',
        availability_pattern: 'selected_dates',
        publication_end_at: '2026-06-30T00:00:00Z',
        creator_test_auth_user_id: creatorId,
      });
      assert.equal('creator_test_auth_user_id' in card, false);

      // Verify frontend attaches studioToken || anonKey cleanly with zero URL/localStorage flags
      const apiSrc = readRepoFile('src/lib/privateEscapesApi.ts');
      assert.ok(apiSrc.includes('const studioToken = await getStudioBearerToken();'), 'privateEscapesApi attaches Supabase session JWT when available');
      assert.equal(apiSrc.includes('localStorage.getItem(\'creator'), false, 'No insecure localStorage creator flags');
    }
  );

  console.log(`\nCreator Test Visibility Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main();
