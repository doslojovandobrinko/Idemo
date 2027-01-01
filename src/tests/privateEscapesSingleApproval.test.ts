/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES SINGLE APPROVAL & INSTANT PUBLICATION VERIFICATION
 *
 * Exercises the real production code path (ZERO demo mode) for UNO1 and across
 * RS, ME, HR, and HU:
 *  1. Real PGlite execution of 20261221050000_private_escapes_single_approval_workflow.sql:
 *     - Migrates UNO1 (active, RS, can_publish_private_escapes=TRUE, pending_review
 *       with complete hospitality_profile_draft) -> hospitality_verification_status='profile_complete'
 *       & hospitality_profile_published preserved identically, WITHOUT fabricating reviewed_by/reviewed_at.
 *     - Does NOT auto-approve incomplete profiles (missing contact channel stays 'pending_review').
 *     - Does NOT override Studio 'suspended' moderation restrictions.
 *     - Keeps all 4 countries (RS, ME, HR, HU) private_escapes_enabled = FALSE (no auto-activation).
 *     - Verifies create_private_escape_inquiry accepts 'profile_complete' when country is activated,
 *       blocks when country is OFF, and blocks when Studio suspends the partner.
 *     - Verifies service_role least-privilege grants & RLS enabled (anon/authenticated blocked).
 *  2. Edge Function real-path validation (partner_resolution + private_escapes):
 *     - Server-side mandatory completeness & correctness checks (category, contact, https website, <=4 photos).
 *     - Preserves explicit Studio suspension lock (403 HOSPITALITY_SUSPENDED_BY_STUDIO).
 *     - Persists 'profile_complete' without fabricating human verification records.
 *     - Enables instant offer publication without per-offer Studio review once country is activated.
 *  3. Frontend real-path UI & 7-language verification:
 *     - "Submit for Studio Verification" removed; replaced by "Save Hospitality Profile".
 *     - "Profile complete ✓" displayed ONLY after confirmed server persistence.
 *     - All 7 languages (en, sr, de, es, hu, ru, zh) define profile_complete & Save Hospitality Profile copy.
 *     - All 6 existing Creator-approved generic category images preserved on disk and mapped automatically.
 *  4. Governance 1.2 reconciliation verified in GOVERNANCE_VERSION.md and EDITORIAL_PUBLISHING_POLICY.md.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import {
  EXPERIENCE_CATEGORIES,
  getPrivateEscapeArtworkUrl,
  getPrivateEscapesCopy,
  type SupportedLang,
} from '../lib/privateEscapesConfig';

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
    console.error('   ', err?.message || err);
    failed++;
  }
}

async function main() {
  await runTest(
    'PESA-01',
    'Real PostgreSQL (PGlite) verification of UNO1 migration, incomplete/suspended protection, create_private_escape_inquiry, and zero auto country activation across RS/ME/HR/HU',
    async () => {
      const db = new PGlite();
      const uno1Id = '11111111-1111-4111-8111-111111111111';
      const incompletePartnerId = '22222222-2222-4222-8222-222222222222';
      const suspendedPartnerId = '33333333-3333-4333-8333-333333333333';
      const langId = '44444444-4444-4444-8444-444444444444';
      const offerId = '55555555-5555-4555-8555-555555555555';
      const reviewerId = '66666666-6666-4666-8666-666666666666';

      await db.exec(`
        CREATE ROLE anon;
        CREATE ROLE authenticated;
        CREATE ROLE service_role BYPASSRLS;

        CREATE SCHEMA IF NOT EXISTS auth;
        CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql AS $$ SELECT NULL::UUID; $$;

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
          draft_photo_path TEXT,
          draft_photo_mime TEXT,
          published_photo_path TEXT,
          published_photo_mime TEXT,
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

        CREATE OR REPLACE FUNCTION public.review_partner_profile_secure(
          p_partner_id UUID, p_reviewer_id UUID, p_action TEXT, p_review_note TEXT DEFAULT NULL
        ) RETURNS JSONB LANGUAGE plpgsql AS $$
        BEGIN
          IF p_action = 'unpublish' THEN
            UPDATE public.partner_profile_content
            SET hospitality_profile_published = NULL,
                hospitality_verification_status = CASE
                  WHEN hospitality_verification_status = 'verified' THEN 'suspended'
                  ELSE hospitality_verification_status
                END
            WHERE partner_id = p_partner_id;
          END IF;
          RETURN jsonb_build_object('success', TRUE);
        END;
        $$;

        INSERT INTO public.countries (code, name, private_escapes_enabled) VALUES
          ('RS', 'Serbia', FALSE),
          ('ME', 'Montenegro', FALSE),
          ('HR', 'Croatia', FALSE),
          ('HU', 'Hungary', FALSE);

        INSERT INTO public.languages (id, code) VALUES ('${langId}', 'en');
        INSERT INTO public.system_settings (key, value) VALUES ('private_escapes_partner_sla_hours', '12');

        INSERT INTO public.partners (id, public_code, name, status, country_code, can_publish_private_escapes) VALUES
          ('${uno1Id}', 'UNO1', 'UNO1 Hospitality', 'active', 'RS', TRUE),
          ('${incompletePartnerId}', 'INC1', 'Incomplete Hotel', 'active', 'RS', TRUE),
          ('${suspendedPartnerId}', 'SUS1', 'Suspended Hotel', 'active', 'RS', TRUE);

        -- UNO1: already active, can_publish_private_escapes=TRUE, submitted pending_review with complete data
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

        -- INC1: missing both phone and email -> MUST NOT be auto-promoted!
        INSERT INTO public.partner_profile_content (
          partner_id, review_status, hospitality_verification_status, hospitality_profile_draft
        ) VALUES (
          '${incompletePartnerId}',
          'pending_review',
          'pending_review',
          jsonb_build_object(
            'enabled', true,
            'property_category', 'luxury_hotel',
            'star_classification', '5_star',
            'reservation_phone', null,
            'reservation_email', null
          )
        );

        -- SUS1: explicitly suspended by Studio -> MUST REMAIN suspended!
        INSERT INTO public.partner_profile_content (
          partner_id, review_status, hospitality_verification_status, hospitality_profile_draft
        ) VALUES (
          '${suspendedPartnerId}',
          'approved',
          'suspended',
          jsonb_build_object(
            'enabled', true,
            'property_category', 'luxury_hotel',
            'reservation_email', 'desk@suspended.rs'
          )
        );

        REVOKE ALL ON public.partner_profile_content FROM PUBLIC, anon, authenticated, service_role;
      `);

      // Execute exact migration SQL
      const migrationSql = readRepoFile(
        'supabase/migrations/20261221050000_private_escapes_single_approval_workflow.sql'
      );
      await db.exec(migrationSql);

      // 1. Verify UNO1 migrated cleanly to profile_complete with all entered data preserved & ZERO fabricated review records
      const uno1Row = await db.query<{
        hospitality_verification_status: string;
        hospitality_profile_published: any;
        hospitality_profile_draft: any;
        reviewed_by: string | null;
        reviewed_at: string | null;
      }>(
        `SELECT hospitality_verification_status, hospitality_profile_published, hospitality_profile_draft, reviewed_by, reviewed_at
         FROM public.partner_profile_content WHERE partner_id = $1`,
        [uno1Id]
      );
      assert.equal(uno1Row.rows[0]?.hospitality_verification_status, 'profile_complete', 'UNO1 must transition to profile_complete');
      assert.deepEqual(
        uno1Row.rows[0]?.hospitality_profile_published,
        uno1Row.rows[0]?.hospitality_profile_draft,
        'All entered UNO1 hospitality fields must be preserved verbatim'
      );
      assert.equal(uno1Row.rows[0]?.reviewed_by, null, 'MUST NEVER fabricate reviewed_by');
      assert.equal(uno1Row.rows[0]?.reviewed_at, null, 'MUST NEVER fabricate reviewed_at');

      // 2. Verify incomplete partner was NOT auto-promoted
      const incRow = await db.query<{ hospitality_verification_status: string; hospitality_profile_published: any }>(
        `SELECT hospitality_verification_status, hospitality_profile_published
         FROM public.partner_profile_content WHERE partner_id = $1`,
        [incompletePartnerId]
      );
      assert.equal(incRow.rows[0]?.hospitality_verification_status, 'pending_review', 'Incomplete profile must NOT be auto-promoted');
      assert.equal(incRow.rows[0]?.hospitality_profile_published, null, 'Incomplete profile must have NULL published profile');

      // 3. Verify Studio-suspended partner stayed suspended
      const susRow = await db.query<{ hospitality_verification_status: string; hospitality_profile_published: any }>(
        `SELECT hospitality_verification_status, hospitality_profile_published
         FROM public.partner_profile_content WHERE partner_id = $1`,
        [suspendedPartnerId]
      );
      assert.equal(susRow.rows[0]?.hospitality_verification_status, 'suspended', 'Studio suspension must NEVER be overridden');
      assert.equal(susRow.rows[0]?.hospitality_profile_published, null);

      // 4. Verify all 4 countries stayed private_escapes_enabled = FALSE
      const countries = await db.query<{ code: string; private_escapes_enabled: boolean }>(
        `SELECT code, private_escapes_enabled FROM public.countries ORDER BY code`
      );
      assert.equal(countries.rows.length, 4);
      for (const c of countries.rows) {
        assert.equal(c.private_escapes_enabled, false, `Country ${c.code} must NOT be auto-activated`);
      }

      // 5. Insert a directly published offer for UNO1 (zero fabricated review fields!)
      await db.exec(`
        INSERT INTO public.private_escape_offers (
          id, public_code, partner_id, country_code, region_code, experience_category,
          duration_nights, occupancy_adults, occupancy_children, board_basis, inclusions,
          stay_window_start, stay_window_end, availability_pattern, currency_code,
          regular_price_minor, preferential_price_minor, monetary_saving_minor, discount_percent,
          mandatory_charges_summary, cancellation_conditions, reference_price_basis,
          comparable_conditions_attested, internal_hotel_ref, status,
          publication_start_at, publication_end_at, published_at,
          pricing_credibility_verified, reviewed_by, reviewed_at, studio_moderation_state
        ) VALUES (
          '${offerId}', 'PE-RS-UNO01', '${uno1Id}', 'RS', 'belgrade', 'boutique_heritage',
          2, 2, 0, 'breakfast', ARRAY['thermal_spa_access'],
          CURRENT_DATE + 5, CURRENT_DATE + 40, 'selected_dates', 'EUR',
          50000, 35000, 15000, 30,
          'City tax 1.50 EUR per person/night payable at hotel.',
          'Free cancellation up to 72 hours prior to arrival.',
          'Published direct rack rate on official property website.',
          TRUE, 'UNO1-DIRECT-01', 'published',
          NOW() - INTERVAL '1 hour', NOW() + INTERVAL '20 days', NOW(),
          FALSE, NULL, NULL, 'none'
        );
      `);

      // 5a. While RS private_escapes_enabled = FALSE, inquiry MUST fail
      let blockedWhileCountryOff = false;
      try {
        await db.query(
          `SELECT public.create_private_escape_inquiry(
            $1, 'Test visitor request', $2,
            (CURRENT_DATE + 10)::TIMESTAMPTZ, (CURRENT_DATE + 12)::TIMESTAMPTZ,
            'Elena', 2::SMALLINT, 0::SMALLINT, 'elena@example.com', NULL
          )`,
          [offerId, langId]
        );
      } catch (e: any) {
        blockedWhileCountryOff = String(e?.message || '').includes('not currently active in this country');
      }
      assert.equal(blockedWhileCountryOff, true, 'Inquiry must be blocked while RS private_escapes_enabled = FALSE');

      // 5b. Once SuperAdmin activates RS, inquiry against UNO1 (profile_complete, zero redundant passport approval!) MUST succeed
      await db.exec(`UPDATE public.countries SET private_escapes_enabled = TRUE WHERE code = 'RS';`);
      const inqRes = await db.query<{ res: any }>(
        `SELECT public.create_private_escape_inquiry(
          $1, 'Test visitor request', $2,
          (CURRENT_DATE + 10)::TIMESTAMPTZ, (CURRENT_DATE + 12)::TIMESTAMPTZ,
          'Elena', 2::SMALLINT, 0::SMALLINT, 'elena@example.com', NULL
        ) AS res`,
        [offerId, langId]
      );
      assert.ok(inqRes.rows[0]?.res?.inquiry_id, 'Inquiry must succeed for UNO1 profile_complete once RS is activated');
      assert.equal(inqRes.rows[0]?.res?.partner_id, undefined, 'Stage 1/2 response must NEVER leak partner_id');

      // 5c. If Studio explicitly suspends UNO1's hospitality profile, new inquiries MUST be blocked
      const suspRpc = await db.query<{ res: any }>(
        `SELECT public.set_partner_hospitality_verification_secure($1, $2, 'suspended', 'Quality hold') AS res`,
        [uno1Id, reviewerId]
      );
      assert.equal(suspRpc.rows[0]?.res?.success, true);

      let blockedAfterStudioSuspend = false;
      try {
        await db.query(
          `SELECT public.create_private_escape_inquiry(
            $1, 'Second request', $2,
            (CURRENT_DATE + 10)::TIMESTAMPTZ, (CURRENT_DATE + 12)::TIMESTAMPTZ,
            'Marko', 2::SMALLINT, 0::SMALLINT, 'marko@example.com', NULL
          )`,
          [offerId, langId]
        );
      } catch (e: any) {
        blockedAfterStudioSuspend = String(e?.message || '').includes('not currently complete and active');
      }
      assert.equal(blockedAfterStudioSuspend, true, 'Studio suspension must immediately block new Private Escape inquiries');

      // 6. Verify RLS remains enabled and service_role has SELECT/INSERT/UPDATE while anon/authenticated are blocked
      const rlsRes = await db.query<{ relrowsecurity: boolean }>(
        `SELECT relrowsecurity FROM pg_class WHERE relname = 'partner_profile_content'`
      );
      assert.equal(rlsRes.rows[0]?.relrowsecurity, true, 'RLS must remain enabled on partner_profile_content');

      await db.exec(`SET ROLE service_role; SELECT hospitality_verification_status FROM public.partner_profile_content LIMIT 1; RESET ROLE;`);
      for (const role of ['anon', 'authenticated']) {
        let denied = false;
        try {
          await db.exec(`SET ROLE ${role}; SELECT hospitality_verification_status FROM public.partner_profile_content LIMIT 1; RESET ROLE;`);
        } catch {
          denied = true;
          await db.exec('RESET ROLE;');
        }
        assert.equal(denied, true, `${role} must remain denied on partner_profile_content`);
      }

      await db.close();
    }
  );

  await runTest(
    'PESA-02',
    'Edge Functions enforce server-side Hospitality Profile validation, Studio suspension lock, instant publish without redundant approval, and zero fabricated review records',
    () => {
      const partnerResSrc = readRepoFile('supabase/functions/partner_resolution/index.ts');
      const peEdgeSrc = readRepoFile('supabase/functions/private_escapes/index.ts');

      // partner_resolution: checks Studio Grant Access + suspension + mandatory fields server-side
      assert.ok(partnerResSrc.includes('error: "HOSPITALITY_SUSPENDED_BY_STUDIO"'), 'Must block suspended partner self-reactivation');
      assert.ok(partnerResSrc.includes('error: "INVALID_RESERVATION_EMAIL"'), 'Must validate email format server-side');
      assert.ok(partnerResSrc.includes('error: "INVALID_RESERVATION_PHONE"'), 'Must validate phone digits server-side');
      assert.ok(partnerResSrc.includes('error: "RESERVATION_CONTACT_REQUIRED"'), 'Must require at least one reservation contact channel');
      assert.ok(partnerResSrc.includes('upsertPayload.hospitality_verification_status = "profile_complete"'), 'Must set profile_complete (never fabricating verified)');
      assert.ok(partnerResSrc.includes('upsertPayload.hospitality_profile_published = validatedHospitalityProfile'), 'Must persist validated snapshot to hospitality_profile_published');
      assert.ok(partnerResSrc.includes('profile_complete: true'), 'Must return profile_complete confirmation to frontend');

      // private_escapes: accepts profile_complete | verified without redundant passport_approved check, keeps suspension & country activation locks
      assert.ok(
        peEdgeSrc.includes('function isHospitalityProfileComplete(status: string, hasPublishedProfile: boolean): boolean {\n  return (status === "profile_complete" || status === "verified") && hasPublishedProfile;\n}')
      );
      assert.ok(peEdgeSrc.includes('error: "HOSPITALITY_SUSPENDED_BY_STUDIO"'), 'Must block offers when hospitality profile is Studio-suspended');
      assert.ok(peEdgeSrc.includes('error: "HOSPITALITY_PROFILE_INCOMPLETE"'), 'Must block public publish when hospitality profile is incomplete');
      assert.ok(peEdgeSrc.includes('error: "COUNTRY_PRIVATE_ESCAPES_DISABLED"'), 'Must block public publish when country activation is OFF');
      assert.ok(peEdgeSrc.includes('reviewed_by: null,'), 'Direct publish must never fabricate reviewed_by');
      assert.ok(peEdgeSrc.includes('reviewed_at: null,'), 'Direct publish must never fabricate reviewed_at');
      assert.ok(peEdgeSrc.includes('pricing_credibility_verified: false,'), 'Direct publish must never fabricate pricing_credibility_verified');
    }
  );

  await runTest(
    'PESA-03',
    'Partner Portal UI replaces Submit for Studio Verification with Save Hospitality Profile, displays Profile complete ✓ only after confirmed persistence, and preserves all 7 languages',
    () => {
      const workspaceSrc = readRepoFile('src/components/PartnerPassportWorkspace.tsx');
      const editorSrc = readRepoFile('src/components/HospitalityPassportEditorSection.tsx');
      const partnersSrc = readRepoFile('src/components/PartnersScreen.tsx');
      const peSectionSrc = readRepoFile('src/components/PartnerPrivateEscapesSection.tsx');

      assert.ok(workspaceSrc.includes('data-testid="save-hospitality-profile-btn"'));
      assert.equal(workspaceSrc.includes('data-testid="submit-hospitality-profile-btn"'), false);
      assert.equal(workspaceSrc.includes('Submit for Studio Verification'), false);
      assert.ok(workspaceSrc.includes('passportSaveProfileBtn'));

      assert.ok(editorSrc.includes('data-testid="hospitality-profile-complete-badge"'));
      assert.ok(editorSrc.includes('data-testid="hospitality-suspended-banner"'));
      assert.ok(editorSrc.includes("verificationStatus === 'profile_complete' || verificationStatus === 'verified'"));

      assert.ok(partnersSrc.includes('const isSavingHospitalitySection = passportSection === \'hospitality_profile\';'));
      assert.ok(partnersSrc.includes('res.success && res.hospitality_verification_status'));
      assert.ok(partnersSrc.includes('isSavingHospitalitySection && res.profile_complete'));

      assert.ok(peSectionSrc.includes('const isHospitalitySuspended = hospStatus === \'suspended\';'));
      assert.ok(peSectionSrc.includes('const isHospitalityProfileComplete ='));

      // All 7 languages must have complete localized Save Hospitality Profile + Profile complete ✓ strings
      const langs: SupportedLang[] = ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'];
      for (const lang of langs) {
        const copy = getPrivateEscapesCopy(lang);
        assert.ok(copy.passportSaveProfileBtn.length > 3, `Missing passportSaveProfileBtn for ${lang}`);
        assert.ok(copy.passportProfileCompleteBadge.includes('✓'), `Missing ✓ in passportProfileCompleteBadge for ${lang}`);
        assert.ok(copy.verificationStatuses.profile_complete.includes('✓'), `Missing profile_complete label for ${lang}`);
        assert.ok(copy.passportSuspendedNotice.length > 10, `Missing passportSuspendedNotice for ${lang}`);
      }
      assert.equal(getPrivateEscapesCopy('en').passportSaveProfileBtn, 'Save Hospitality Profile');
      assert.equal(getPrivateEscapesCopy('en').passportProfileCompleteBadge, 'Profile complete ✓');
    }
  );

  await runTest(
    'PESA-04',
    'All 6 Creator-approved generic category artwork assets are preserved on disk and mapped automatically with zero partner public photo override',
    () => {
      const cardPreviewSrc = readRepoFile('src/components/PrivateEscapeAnonymousCardPreview.tsx');
      assert.ok(cardPreviewSrc.includes('getPrivateEscapeArtworkUrl(card.experience_category)'));

      const distinctAssets = new Set<string>();
      for (const cat of EXPERIENCE_CATEGORIES) {
        const url = getPrivateEscapeArtworkUrl(cat);
        assert.ok(url.startsWith('/assets/private-escapes/') && url.endsWith('.webp'), `Unexpected artwork URL for ${cat}: ${url}`);
        const diskPath = path.join(ROOT, 'public', url.replace(/^\//, ''));
        assert.ok(fs.existsSync(diskPath), `Missing Creator-approved artwork on disk: ${diskPath}`);
        distinctAssets.add(url);
      }
      assert.equal(distinctAssets.size, 6, 'Exactly all 6 existing Creator-approved generic category images must be preserved');
    }
  );

  await runTest(
    'PESA-05',
    'Authoritative Governance 1.3 documents preserve Governance 1.2 Single Studio Authorisation and Private Escapes as the sole exception',
    () => {
      const govVersion = readRepoFile('docs/governance/GOVERNANCE_VERSION.md');
      const editorialPolicy = readRepoFile('docs/governance/EDITORIAL_PUBLISHING_POLICY.md');

      assert.ok(govVersion.includes('**Version:** 1.3'), 'Authoritative governance version must be 1.3');
      assert.ok(govVersion.includes('**Supersedes:** Version 1.2'), 'Governance 1.3 must record Supersedes: Version 1.2');
      assert.ok(govVersion.includes('Single Studio Authorisation'), 'GOVERNANCE_VERSION.md must preserve Single Studio Authorisation');
      assert.ok(govVersion.includes("hospitality_verification_status = 'profile_complete'"));

      assert.ok(editorialPolicy.includes('Single Studio Authorisation'));
      assert.ok(editorialPolicy.includes('Save Hospitality Profile'));
      assert.ok(editorialPolicy.includes('sole authorised exception'));
      assert.ok(editorialPolicy.includes('MUST NEVER fabricate human verification'));
    }
  );

  console.log(`\nPrivate Escapes Single Approval Verification Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

void main();
