-- =============================================================================
-- IDEMO PRIVATE ESCAPES — GATE 4 EXECUTABLE STAGING VERIFICATION SUITE
-- Governance Version: 1.2 (Direct Hospitality Publication)
-- =============================================================================
-- Run AFTER applying BOTH migrations in exact order:
--   1. supabase/migrations/20261221000000_private_escapes_foundation.sql
--   2. supabase/migrations/20261221020000_private_escapes_direct_publication.sql
--
-- Fully transactional: executes inside BEGIN ... ROLLBACK so ZERO synthetic
-- verification rows remain on staging after completion.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_country_code TEXT := 'RS';
  v_lang_id UUID;
  v_partner_hotel_id UUID := '99990001-1111-4111-8111-111111111101';
  v_partner_unauth_id UUID := '99990001-1111-4111-8111-111111111102';
  v_studio_actor_id UUID := '99990001-1111-4111-8111-111111111109';
  v_offer_id UUID;
  v_suspended_offer_id UUID;
  v_withdrawn_offer_id UUID;
  v_unauth_offer_id UUID;
  v_inq_res JSONB;
  v_inq_id UUID;
  v_match_id UUID;
  v_raw_token TEXT;
  v_opps JSONB;
  v_conf JSONB;
  v_dec_res JSONB;
  v_diff_hours NUMERIC;
  v_outbox_cnt INT;
  v_snap_pref BIGINT;
  v_snap_disc INT;
  v_caught BOOLEAN;
BEGIN
  -- ---------------------------------------------------------------------------
  -- CHECK 1: Schema, columns, defaults & Legal Hold (private_escapes_enabled)
  -- ---------------------------------------------------------------------------
  IF EXISTS (SELECT 1 FROM public.countries WHERE COALESCE(private_escapes_enabled, FALSE) = TRUE) THEN
    RAISE EXCEPTION 'VERIFY_FAIL [1]: countries.private_escapes_enabled must remain FALSE after both migrations.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'private_escape_offers'
      AND column_name IN ('published_at', 'studio_moderation_state', 'studio_moderated_by', 'studio_moderated_at', 'studio_moderation_reason')
    HAVING COUNT(*) = 5
  ) THEN
    RAISE EXCEPTION 'VERIFY_FAIL [1]: Missing one or more Governance 1.2 moderation/publication columns on private_escape_offers.';
  END IF;

  -- ---------------------------------------------------------------------------
  -- CHECK 2: RLS & Privilege Isolation
  -- ---------------------------------------------------------------------------
  IF (
    SELECT COUNT(*) FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname IN ('private_escape_offers', 'inquiry_private_escape_snapshots')
      AND c.relrowsecurity = TRUE
  ) <> 2 THEN
    RAISE EXCEPTION 'VERIFY_FAIL [2]: RLS must be enabled on both private_escape_offers and inquiry_private_escape_snapshots.';
  END IF;

  IF has_function_privilege('anon', 'public.create_private_escape_inquiry(uuid,text,uuid,timestamptz,timestamptz,varchar,smallint,smallint,varchar,varchar,varchar,varchar,varchar,uuid,uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.create_private_escape_inquiry(uuid,text,uuid,timestamptz,timestamptz,varchar,smallint,smallint,varchar,varchar,varchar,varchar,varchar,uuid,uuid)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.create_private_escape_inquiry(uuid,text,uuid,timestamptz,timestamptz,varchar,smallint,smallint,varchar,varchar,varchar,varchar,varchar,uuid,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'VERIFY_FAIL [2]: Incorrect EXECUTE privileges on public.create_private_escape_inquiry.';
  END IF;

  IF has_function_privilege('anon', 'public.set_partner_hospitality_verification_secure(uuid,uuid,text,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.set_partner_hospitality_verification_secure(uuid,uuid,text,text)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.set_partner_hospitality_verification_secure(uuid,uuid,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'VERIFY_FAIL [2]: Incorrect EXECUTE privileges on public.set_partner_hospitality_verification_secure.';
  END IF;

  -- ---------------------------------------------------------------------------
  -- SETUP: Ephemeral staging fixtures (rolled back at end of script)
  -- ---------------------------------------------------------------------------
  INSERT INTO public.countries (code, name_en) VALUES ('RS', 'Serbia') ON CONFLICT (code) DO NOTHING;

  SELECT id INTO v_lang_id FROM public.languages WHERE LOWER(code) = 'en' LIMIT 1;
  IF v_lang_id IS NULL THEN
    INSERT INTO public.languages (code, name_en) VALUES ('en', 'English') RETURNING id INTO v_lang_id;
  END IF;

  INSERT INTO public.partners (id, public_code, name, country_code, status, is_open_for_inquiries, contact_preference, can_publish_private_escapes)
  VALUES
    (v_partner_hotel_id, 'STG-HTL-1', 'Staging Thermal Sanctuary', 'RS', 'active', TRUE, 'email', TRUE),
    (v_partner_unauth_id, 'STG-UNAUTH', 'Staging Unauthorized Hotel', 'RS', 'active', TRUE, 'email', FALSE);

  INSERT INTO public.partner_profile_content (
    partner_id, intro_draft, intro_published, published_contact_phone, published_contact_email, review_status,
    hospitality_profile_draft
  ) VALUES (
    v_partner_hotel_id,
    'Published sanctuary description.',
    'Published sanctuary description.',
    '+381 21 555 0100',
    'reservations@staging-sanctuary.example',
    'approved',
    jsonb_build_object(
      'property_category', 'thermal_resort',
      'official_classification', '5-star sanctuary',
      'accommodation_categories', jsonb_build_array('Thermal Suite'),
      'facilities', jsonb_build_array('Thermal pools'),
      'reservation_phone', '+381 21 555 0100',
      'reservation_email', 'reservations@staging-sanctuary.example',
      'official_website', 'https://staging-sanctuary.example',
      'reservation_instructions', 'Quote your IDEMO reference.',
      'property_photo_paths', jsonb_build_array(v_partner_hotel_id::TEXT || '/hospitality/p1.webp')
    )
  );

  -- Verify one-time Studio venue approval copies draft -> published cleanly
  IF COALESCE((public.set_partner_hospitality_verification_secure(v_partner_hotel_id, v_studio_actor_id, 'verified', 'Staging verification')->>'success')::BOOLEAN, FALSE) IS NOT TRUE THEN
    RAISE EXCEPTION 'VERIFY_FAIL [3]: set_partner_hospitality_verification_secure failed.';
  END IF;

  -- Mutate draft AFTER approval to verify disclosure isolation
  UPDATE public.partner_profile_content
  SET hospitality_profile_draft = jsonb_set(hospitality_profile_draft, '{official_classification}', '"UNAPPROVED DRAFT EDIT"')
  WHERE partner_id = v_partner_hotel_id;

  -- ---------------------------------------------------------------------------
  -- CHECK 3: Direct Publication (NO fabricated Studio review records)
  -- ---------------------------------------------------------------------------
  INSERT INTO public.private_escape_offers (
    public_code, partner_id, country_code, region_code, experience_category,
    duration_nights, occupancy_adults, occupancy_children, board_basis, inclusions,
    stay_window_start, stay_window_end, availability_pattern,
    currency_code, regular_price_minor, preferential_price_minor,
    mandatory_charges_summary, cancellation_conditions,
    reference_price_basis, comparable_conditions_attested, internal_hotel_ref,
    status, published_at, publication_start_at, publication_end_at,
    reviewed_by, reviewed_at, pricing_credibility_verified
  ) VALUES (
    'PE-RS-STG01', v_partner_hotel_id, 'RS', 'northern_serbia', 'thermal_wellness',
    2, 2, 0, 'half_board', ARRAY['thermal_spa_unlimited'],
    CURRENT_DATE + 1, CURRENT_DATE + 45, 'selected_dates',
    'EUR', 50000, 32500,
    'Tourist tax 1.50 EUR/person/night at property.',
    'Free cancellation up to 48h prior.',
    'Published direct website flexible rate.', TRUE, 'STG-INT-01',
    'published', NOW(), NOW() - INTERVAL '1 hour', NOW() + INTERVAL '14 days',
    NULL, NULL, FALSE
  ) RETURNING id INTO v_offer_id;

  -- Reject fabricated pricing_credibility_verified = TRUE without reviewed_by/reviewed_at
  v_caught := FALSE;
  BEGIN
    UPDATE public.private_escape_offers SET pricing_credibility_verified = TRUE WHERE id = v_offer_id;
  EXCEPTION WHEN check_violation THEN
    v_caught := TRUE;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'VERIFY_FAIL [3]: pricing_credibility_verified = TRUE without reviewed_by/reviewed_at must be rejected.';
  END IF;

  -- Reject invalid discount <20% (19.99%) and >80% (80.01%)
  v_caught := FALSE;
  BEGIN
    INSERT INTO public.private_escape_offers (
      public_code, partner_id, country_code, region_code, experience_category,
      duration_nights, occupancy_adults, occupancy_children, board_basis, inclusions,
      stay_window_start, stay_window_end, availability_pattern,
      currency_code, regular_price_minor, preferential_price_minor,
      mandatory_charges_summary, cancellation_conditions,
      reference_price_basis, comparable_conditions_attested, internal_hotel_ref,
      status, published_at, publication_start_at, publication_end_at
    ) VALUES (
      'PE-RS-BAD19', v_partner_hotel_id, 'RS', 'northern_serbia', 'thermal_wellness',
      2, 2, 0, 'half_board', ARRAY['thermal_spa_unlimited'],
      CURRENT_DATE + 1, CURRENT_DATE + 30, 'selected_dates',
      'EUR', 10000, 8001, 'Tax included.', '48h free.', 'Direct BAR.', TRUE, 'BAD19',
      'published', NOW(), NOW() - INTERVAL '1 hour', NOW() + INTERVAL '14 days'
    );
  EXCEPTION WHEN check_violation THEN
    v_caught := TRUE;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'VERIFY_FAIL [3]: 19.99%% discount must be rejected by DB CHECK constraint.';
  END IF;

  v_caught := FALSE;
  BEGIN
    INSERT INTO public.private_escape_offers (
      public_code, partner_id, country_code, region_code, experience_category,
      duration_nights, occupancy_adults, occupancy_children, board_basis, inclusions,
      stay_window_start, stay_window_end, availability_pattern,
      currency_code, regular_price_minor, preferential_price_minor,
      mandatory_charges_summary, cancellation_conditions,
      reference_price_basis, comparable_conditions_attested, internal_hotel_ref,
      status, published_at, publication_start_at, publication_end_at
    ) VALUES (
      'PE-RS-BAD81', v_partner_hotel_id, 'RS', 'northern_serbia', 'thermal_wellness',
      2, 2, 0, 'half_board', ARRAY['thermal_spa_unlimited'],
      CURRENT_DATE + 1, CURRENT_DATE + 30, 'selected_dates',
      'EUR', 10000, 1999, 'Tax included.', '48h free.', 'Direct BAR.', TRUE, 'BAD81',
      'published', NOW(), NOW() - INTERVAL '1 hour', NOW() + INTERVAL '14 days'
    );
  EXCEPTION WHEN check_violation THEN
    v_caught := TRUE;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'VERIFY_FAIL [3]: 80.01%% discount must be rejected by DB CHECK constraint.';
  END IF;

  -- ---------------------------------------------------------------------------
  -- CHECK 4: Studio Moderation Locks (suspended_by_studio & withdrawn_by_studio)
  -- ---------------------------------------------------------------------------
  INSERT INTO public.private_escape_offers (
    public_code, partner_id, country_code, region_code, experience_category,
    duration_nights, occupancy_adults, occupancy_children, board_basis, inclusions,
    stay_window_start, stay_window_end, availability_pattern,
    currency_code, regular_price_minor, preferential_price_minor,
    mandatory_charges_summary, cancellation_conditions,
    reference_price_basis, comparable_conditions_attested, internal_hotel_ref,
    status, studio_moderation_state, studio_moderated_by, studio_moderated_at, studio_moderation_reason,
    publication_start_at, publication_end_at
  ) VALUES (
    'PE-RS-SUSP1', v_partner_hotel_id, 'RS', 'northern_serbia', 'thermal_wellness',
    2, 2, 0, 'half_board', ARRAY['thermal_spa_unlimited'],
    CURRENT_DATE + 1, CURRENT_DATE + 45, 'selected_dates',
    'EUR', 50000, 32500, 'Tax included.', '48h free.', 'Direct BAR.', TRUE, 'SUSP-1',
    'paused', 'suspended_by_studio', v_studio_actor_id, NOW(), 'Pricing audit review.',
    NOW() - INTERVAL '1 hour', NOW() + INTERVAL '14 days'
  ) RETURNING id INTO v_suspended_offer_id;

  -- Attempting to set suspended offer back to 'published' without clearing moderation MUST fail
  v_caught := FALSE;
  BEGIN
    UPDATE public.private_escape_offers
    SET status = 'published', published_at = NOW()
    WHERE id = v_suspended_offer_id;
  EXCEPTION WHEN check_violation THEN
    v_caught := TRUE;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'VERIFY_FAIL [4]: Studio-suspended offer must NOT be allowed to transition to published while studio_moderation_state = suspended_by_studio.';
  END IF;

  INSERT INTO public.private_escape_offers (
    public_code, partner_id, country_code, region_code, experience_category,
    duration_nights, occupancy_adults, occupancy_children, board_basis, inclusions,
    stay_window_start, stay_window_end, availability_pattern,
    currency_code, regular_price_minor, preferential_price_minor,
    mandatory_charges_summary, cancellation_conditions,
    reference_price_basis, comparable_conditions_attested, internal_hotel_ref,
    status, studio_moderation_state, studio_moderated_by, studio_moderated_at, studio_moderation_reason,
    publication_start_at, publication_end_at
  ) VALUES (
    'PE-RS-WDRW1', v_partner_hotel_id, 'RS', 'northern_serbia', 'thermal_wellness',
    2, 2, 0, 'half_board', ARRAY['thermal_spa_unlimited'],
    CURRENT_DATE + 1, CURRENT_DATE + 45, 'selected_dates',
    'EUR', 50000, 32500, 'Tax included.', '48h free.', 'Direct BAR.', TRUE, 'WDRW-1',
    'archived', 'withdrawn_by_studio', v_studio_actor_id, NOW(), 'Withdrawn by Studio.',
    NOW() - INTERVAL '1 hour', NOW() + INTERVAL '14 days'
  ) RETURNING id INTO v_withdrawn_offer_id;

  -- Unauthorized partner offer
  INSERT INTO public.private_escape_offers (
    public_code, partner_id, country_code, region_code, experience_category,
    duration_nights, occupancy_adults, occupancy_children, board_basis, inclusions,
    stay_window_start, stay_window_end, availability_pattern,
    currency_code, regular_price_minor, preferential_price_minor,
    mandatory_charges_summary, cancellation_conditions,
    reference_price_basis, comparable_conditions_attested, internal_hotel_ref,
    status, published_at, publication_start_at, publication_end_at
  ) VALUES (
    'PE-RS-UNAU1', v_partner_unauth_id, 'RS', 'northern_serbia', 'thermal_wellness',
    2, 2, 0, 'half_board', ARRAY['thermal_spa_unlimited'],
    CURRENT_DATE + 1, CURRENT_DATE + 45, 'selected_dates',
    'EUR', 50000, 32500, 'Tax included.', '48h free.', 'Direct BAR.', TRUE, 'UNAU-1',
    'published', NOW(), NOW() - INTERVAL '1 hour', NOW() + INTERVAL '14 days'
  ) RETURNING id INTO v_unauth_offer_id;

  -- ---------------------------------------------------------------------------
  -- CHECK 5: Country Hold, Direct-Publish Inquiry, Rejection Gates & Snapshots
  -- ---------------------------------------------------------------------------
  -- Must FAIL while countries.private_escapes_enabled = FALSE
  v_caught := FALSE;
  BEGIN
    PERFORM public.create_private_escape_inquiry(
      v_offer_id, 'Staging inquiry note'::TEXT, v_lang_id,
      NOW() + INTERVAL '3 days', NOW() + INTERVAL '5 days',
      'Ana'::VARCHAR, 2::SMALLINT, 0::SMALLINT, 'ana@staging.example'::VARCHAR, NULL::VARCHAR
    );
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%not currently active in this country%' THEN v_caught := TRUE; END IF;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'VERIFY_FAIL [5]: create_private_escape_inquiry must reject when countries.private_escapes_enabled = FALSE.';
  END IF;

  -- Enable RS ONLY inside this rolled-back transaction
  UPDATE public.countries SET private_escapes_enabled = TRUE WHERE code = v_country_code;

  -- Reject Studio-suspended offer
  v_caught := FALSE;
  BEGIN
    PERFORM public.create_private_escape_inquiry(
      v_suspended_offer_id, 'Should fail'::TEXT, v_lang_id,
      NOW() + INTERVAL '3 days', NOW() + INTERVAL '5 days',
      'Ana'::VARCHAR, 2::SMALLINT, 0::SMALLINT, 'ana@staging.example'::VARCHAR, NULL::VARCHAR
    );
  EXCEPTION WHEN OTHERS THEN v_caught := TRUE;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'VERIFY_FAIL [5]: Suspended offer must be rejected by create_private_escape_inquiry.'; END IF;

  -- Reject Studio-withdrawn offer
  v_caught := FALSE;
  BEGIN
    PERFORM public.create_private_escape_inquiry(
      v_withdrawn_offer_id, 'Should fail'::TEXT, v_lang_id,
      NOW() + INTERVAL '3 days', NOW() + INTERVAL '5 days',
      'Ana'::VARCHAR, 2::SMALLINT, 0::SMALLINT, 'ana@staging.example'::VARCHAR, NULL::VARCHAR
    );
  EXCEPTION WHEN OTHERS THEN v_caught := TRUE;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'VERIFY_FAIL [5]: Withdrawn offer must be rejected by create_private_escape_inquiry.'; END IF;

  -- Reject unauthorized partner offer
  v_caught := FALSE;
  BEGIN
    PERFORM public.create_private_escape_inquiry(
      v_unauth_offer_id, 'Should fail'::TEXT, v_lang_id,
      NOW() + INTERVAL '3 days', NOW() + INTERVAL '5 days',
      'Ana'::VARCHAR, 2::SMALLINT, 0::SMALLINT, 'ana@staging.example'::VARCHAR, NULL::VARCHAR
    );
  EXCEPTION WHEN OTHERS THEN v_caught := TRUE;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'VERIFY_FAIL [5]: Unauthorized partner offer must be rejected by create_private_escape_inquiry.'; END IF;

  -- ACCEPT directly published offer (reviewed_by IS NULL, pricing_credibility_verified = FALSE!)
  v_inq_res := public.create_private_escape_inquiry(
    v_offer_id, 'Quiet spa weekend'::TEXT, v_lang_id,
    NOW() + INTERVAL '3 days', NOW() + INTERVAL '5 days',
    'Ana'::VARCHAR, 2::SMALLINT, 0::SMALLINT, 'ana@staging.example'::VARCHAR, NULL::VARCHAR
  );

  IF v_inq_res ? 'partner_id' OR v_inq_res ? 'first_partner_id' THEN
    RAISE EXCEPTION 'VERIFY_FAIL [6]: Disclosure violation — create_private_escape_inquiry leaked partner_id/first_partner_id.';
  END IF;

  v_inq_id := (v_inq_res->>'inquiry_id')::UUID;
  v_match_id := (v_inq_res->>'first_match_id')::UUID;
  v_raw_token := v_inq_res->>'raw_recovery_token';

  -- Verify 12h SLA & notification_outbox enqueue
  SELECT EXTRACT(EPOCH FROM (expires_at - offered_at)) / 3600.0
  INTO v_diff_hours
  FROM public.inquiry_matches WHERE id = v_match_id;
  IF ABS(v_diff_hours - 12.0) > 0.05 THEN
    RAISE EXCEPTION 'VERIFY_FAIL [5]: Expected 12h partner SLA, got % hours.', v_diff_hours;
  END IF;

  SELECT COUNT(*) INTO v_outbox_cnt
  FROM public.notification_outbox
  WHERE idempotency_key = 'partner_offer_' || v_match_id::TEXT
    AND recipient_type = 'partner'
    AND recipient_id = v_partner_hotel_id;
  IF v_outbox_cnt <> 1 THEN
    RAISE EXCEPTION 'VERIFY_FAIL [5]: Expected 1 partner notification_outbox row, got %.', v_outbox_cnt;
  END IF;

  -- Verify historical snapshot immutability & draft isolation
  v_caught := FALSE;
  BEGIN
    UPDATE public.inquiry_private_escape_snapshots SET preferential_price_minor = 1 WHERE inquiry_id = v_inq_id;
  EXCEPTION WHEN OTHERS THEN v_caught := TRUE;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'VERIFY_FAIL [5]: Snapshot UPDATE must be blocked.'; END IF;

  UPDATE public.private_escape_offers SET preferential_price_minor = 27500 WHERE id = v_offer_id;
  SELECT preferential_price_minor, discount_percent
  INTO v_snap_pref, v_snap_disc
  FROM public.inquiry_private_escape_snapshots WHERE inquiry_id = v_inq_id;
  IF v_snap_pref <> 32500 OR v_snap_disc <> 35 THEN
    RAISE EXCEPTION 'VERIFY_FAIL [5]: Later offer price edit mutated historical snapshot (% / %).', v_snap_pref, v_snap_disc;
  END IF;

  IF (
    SELECT hospitality_profile_snapshot->>'official_classification'
    FROM public.inquiry_private_escape_snapshots WHERE inquiry_id = v_inq_id
  ) <> '5-star sanctuary' THEN
    RAISE EXCEPTION 'VERIFY_FAIL [6]: Unapproved hospitality draft leaked into snapshot!';
  END IF;

  -- ---------------------------------------------------------------------------
  -- CHECK 6: Disclosure Boundaries & Stage 3 -> 4 Handshake
  -- ---------------------------------------------------------------------------
  v_opps := public.get_partner_opportunities_secure(v_partner_hotel_id, 'new');
  IF v_opps::TEXT LIKE '%ana@staging.example%' THEN
    RAISE EXCEPTION 'VERIFY_FAIL [6]: Visitor email leaked into new partner opportunities.';
  END IF;

  UPDATE public.inquiry_matches SET status = 'responded' WHERE id = v_match_id;
  UPDATE public.inquiries SET status = 'awaiting_visitor' WHERE id = v_inq_id;
  INSERT INTO public.partner_responses (match_id, response_type, status)
  VALUES (v_match_id, 'accept_as_requested', 'submitted');

  v_conf := public.confirm_proposal(v_inq_id, v_raw_token, v_match_id);
  IF COALESCE((v_conf->>'success')::BOOLEAN, FALSE) IS NOT TRUE
     OR v_conf->>'confirmation_type' <> 'direct_property_introduction' THEN
    RAISE EXCEPTION 'VERIFY_FAIL [6]: confirm_proposal did not return direct_property_introduction.';
  END IF;

  v_opps := public.get_partner_opportunities_secure(v_partner_hotel_id, 'active');
  IF v_opps::TEXT LIKE '%ana@staging.example%' THEN
    RAISE EXCEPTION 'VERIFY_FAIL [6]: Visitor email leaked into confirmed partner opportunities.';
  END IF;

  -- Verify non-cascading decline
  v_inq_res := public.create_private_escape_inquiry(
    v_offer_id, 'Decline non-cascade test'::TEXT, v_lang_id,
    NOW() + INTERVAL '6 days', NOW() + INTERVAL '8 days',
    'Marko'::VARCHAR, 2::SMALLINT, 0::SMALLINT, 'marko@staging.example'::VARCHAR, NULL::VARCHAR
  );
  UPDATE public.inquiry_matches SET status = 'responded' WHERE id = (v_inq_res->>'first_match_id')::UUID;
  UPDATE public.inquiries SET status = 'awaiting_visitor' WHERE id = (v_inq_res->>'inquiry_id')::UUID;
  INSERT INTO public.partner_responses (match_id, response_type, status)
  VALUES ((v_inq_res->>'first_match_id')::UUID, 'accept_as_requested', 'submitted');

  v_dec_res := public.decline_proposal(
    (v_inq_res->>'inquiry_id')::UUID,
    v_inq_res->>'raw_recovery_token',
    (v_inq_res->>'first_match_id')::UUID,
    'Changed plans'
  );
  IF v_dec_res->>'status' <> 'closed' THEN
    RAISE EXCEPTION 'VERIFY_FAIL [6]: decline_proposal must close private_escape directly without cascading.';
  END IF;

  RAISE NOTICE 'STAGING_VERIFY_PASS: All 6 Governance 1.2 database verification groups PASSED cleanly. Rolling back synthetic fixtures.';
END;
$$;

ROLLBACK;
