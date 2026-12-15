-- =============================================================================
-- IDEMO — SERBIA GEOGRAPHICAL SERVICE AREA BACKFILL MIGRATION (PREREQUISITE)
-- Migration: 20261214050000_serbia_geographical_service_area_backfill.sql
--
-- Governance Compliance:
--   - Governance Framework v1.0 (APPROVED, 23 July 2026)
--   - Principle 26 (Core Engine Architecture Freeze — data backfill only)
--   - Principle 36 (Supabase Single Source of Truth)
--   - Principle 39 (Human-Governed Partner Lifecycle — zero partner mutations)
--   - Principle 40 (Human-Only Media Change Authority — zero media changes)
--   - Principle 41 (Frozen 4-Stage Visitor–Partner Handshake — untouched)
--
-- Mandatory Deployment Order:
--   1. THIS MIGRATION: 20261214050000_serbia_geographical_service_area_backfill.sql
--   2. Stage 1A:       20261214060000_stage1_specialist_routing_hardening.sql
--   3. Studio Pass:    Complete verified service languages on approved Passports
--   4. Stage 1B:       20261214070000_stage1b_language_matching.sql
--
-- Scope & Approved Counts (192 Published Serbia Recommendations):
--   - 185 mapped across the 6 canonical Serbian service areas:
--       * sa-belgrade-001 (Belgrade Metropolitan Area):     40
--       * sa-novisad-002  (Novi Sad & Vojvodina):           32  (incl. Rec 5 reassigned & Rec 74)
--       * sa-west-003     (Western Serbia & Podrinje):      36
--       * sa-sumadija-004 (Šumadija & Central Serbia):      18
--       * sa-east-005     (Eastern Serbia & Lower Danube):  30
--       * sa-south-006    (Niš & Southern Serbia):          29  (incl. Rec 26 Stara Planina)
--     (184 NULL -> UUID backfills + 1 baseline reassignment for Rec 5 = 185 updated rows)
--   - 7 explicitly governed controlled exceptions (service_area_id remains NULL):
--       * 5 multi-region experiences: 43, 53, 63, 93 (multi_region_alternative),
--                                     94 (multi_region_journey: sa-sumadija-004 + sa-east-005)
--       * 2 cross-border experiences: 77, 85 (cross_border — excluded from domestic auto-routing)
--   - Rec 91 (Belgrade Clinics + Tara Recovery): primary base sa-belgrade-001 +
--     full itinerary coverage requirement ["sa-belgrade-001", "sa-west-003"].
--
-- Non-Destructive & Safe Re-Execution Guarantees:
--   - Atomic transaction (BEGIN ... COMMIT) with strict precondition verification.
--   - NEVER overwrites subsequent legitimate editorial service_area_id changes.
--   - NEVER modifies public.partners (including test partners UNO1/UNO2),
--     public.partner_service_areas, public.recommendation_partner_eligibility,
--     public.service_areas, or HR/HU/ME recommendations.
--   - Records per-row rollback provenance in metadata->'geo_backfill_20261214050000'
--     so the paired rollback restores exact original assignments (including Rec 5
--     -> sa-belgrade-001) without overwriting subsequent editorial edits.
--
-- DO NOT EXECUTE AUTOMATICALLY. Run only upon explicit Gate 5 deployment approval.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Transactional Precondition Verification
--    Aborts cleanly with zero changes if canonical Serbian service areas,
--    published RS manifest, or Rec 5 / Rec 26 commercial coverage invariants fail.
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_sa_count INTEGER := 0;
  v_missing_manifest_ids TEXT[];
  v_unexpected_null_ids TEXT[];
  v_rec5_uncovered_partners TEXT[];
  v_rec26_uncovered_partners TEXT[];
  v_manifest_ids CONSTANT TEXT[] := ARRAY[
    -- sa-belgrade-001 (40)
    '3','7','10','14','15','23','27','29','31','33','35','37','39','41','42',
    '47','51','54','58','60','64','65','68','71','80','84','87','89','91','96',
    '97','102','130','143','149','150','151','153','161','163',
    -- sa-novisad-002 (32)
    '5','6','9','21','34','36','62','69','72','73','74','78','95','99','112',
    '113','114','118','124','128','135','136','144','152','155','156','159',
    '162','G-03','G-04','G-08','PKG-028',
    -- sa-west-003 (36)
    '1','8','11','12','22','24','30','32','38','44','50','66','70','75','76',
    '79','81','82','88','108','109','110','111','116','141','142','145','157',
    '164','F1-04','F1-07','F1-10','G-01','G-06','G-10','PKG-008',
    -- sa-sumadija-004 (18)
    '4','40','55','56','86','98','100','115','121','122','123','125','131',
    '137','158','F1-06','G-05','PKG-024',
    -- sa-east-005 (30)
    '2','16','17','18','19','20','25','28','46','48','83','90','103','104',
    '107','117','119','120','127','132','133','134','148','160','F1-01','F1-02',
    'F1-05','F1-08','PKG-007','PKG-018',
    -- sa-south-006 (29)
    '13','26','45','49','52','57','59','61','67','92','101','105','106','126',
    '129','138','139','140','146','147','154','F1-03','F1-09','G-02','G-07',
    'G-09','PKG-006','PKG-016','PKG-017',
    -- Controlled exceptions (7): 5 multi-region + 2 cross-border
    '43','53','63','93','94','77','85'
  ];
BEGIN
  -- 1a. Verify all 6 canonical Serbian service areas exist with exact UUIDs & country_code = 'RS'
  SELECT COUNT(*) INTO v_sa_count
  FROM public.service_areas
  WHERE UPPER(COALESCE(country_code, 'RS')) = 'RS'
    AND (
      (id = '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid AND code = 'sa-belgrade-001') OR
      (id = 'a1000000-0000-0000-0000-000000000002'::uuid AND code = 'sa-novisad-002') OR
      (id = 'a1000000-0000-0000-0000-000000000003'::uuid AND code = 'sa-west-003') OR
      (id = 'a1000000-0000-0000-0000-000000000004'::uuid AND code = 'sa-sumadija-004') OR
      (id = 'a1000000-0000-0000-0000-000000000005'::uuid AND code = 'sa-east-005') OR
      (id = 'a1000000-0000-0000-0000-000000000006'::uuid AND code = 'sa-south-006')
    );

  IF v_sa_count <> 6 THEN
    RAISE EXCEPTION 'PRECONDITION FAILED: Expected 6 canonical RS service_areas with exact UUIDs and codes, found %.', v_sa_count;
  END IF;

  -- 1b. Verify all 192 manifest source_ids exist as published RS recommendations
  SELECT array_agg(m_id ORDER BY m_id)
  INTO v_missing_manifest_ids
  FROM unnest(v_manifest_ids) AS m_id
  WHERE NOT EXISTS (
    SELECT 1 FROM public.recommendations r
    WHERE UPPER(COALESCE(r.country_code, 'RS')) = 'RS'
      AND r.is_published = TRUE
      AND r.source_id = m_id
  );

  IF COALESCE(array_length(v_missing_manifest_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION 'PRECONDITION FAILED: Expected published RS source_id(s) missing from public.recommendations: %', array_to_string(v_missing_manifest_ids, ', ');
  END IF;

  -- 1c. Verify zero unexpected unmapped published RS recommendations exist outside the 192 manifest
  SELECT array_agg(COALESCE(r.source_id, r.id::text) ORDER BY COALESCE(r.source_id, r.id::text))
  INTO v_unexpected_null_ids
  FROM public.recommendations r
  WHERE UPPER(COALESCE(r.country_code, 'RS')) = 'RS'
    AND r.is_published = TRUE
    AND r.service_area_id IS NULL
    AND (r.source_id IS NULL OR NOT (r.source_id = ANY(v_manifest_ids)));

  IF COALESCE(array_length(v_unexpected_null_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION 'PRECONDITION FAILED: Unexpected unmapped published RS recommendations found outside approved manifest: %', array_to_string(v_unexpected_null_ids, ', ');
  END IF;

  -- 1d. Verify Rec 5 (Zasavica) commercial reassignment safety:
  --     All existing active, inquiry-open assigned partners on Rec 5 must cover sa-novisad-002
  SELECT array_agg(DISTINCT COALESCE(p.public_code, p.id::text))
  INTO v_rec5_uncovered_partners
  FROM public.recommendations r
  JOIN public.recommendation_partner_eligibility rpe
    ON rpe.recommendation_id IN (r.id::text, r.source_id)
   AND rpe.qualification_state::text = 'idemo_selected'
   AND rpe.routing_state::text = 'active'
  JOIN public.partners p ON p.id::text = rpe.partner_id
  WHERE UPPER(COALESCE(r.country_code, 'RS')) = 'RS'
    AND r.source_id = '5'
    AND p.status::text = 'active'
    AND COALESCE(p.is_open_for_inquiries, FALSE) = TRUE
    AND NOT EXISTS (
      SELECT 1 FROM public.partner_service_areas psa
      WHERE psa.partner_id = p.id
        AND psa.service_area_id = 'a1000000-0000-0000-0000-000000000002'::uuid
        AND psa.status::text = 'approved'
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.partner_profile_content ppc
      WHERE ppc.partner_id = p.id
        AND ppc.review_status::text = 'approved'
        AND ppc.service_coverage_scope::text = 'nationwide'
    );

  IF COALESCE(array_length(v_rec5_uncovered_partners, 1), 0) > 0 THEN
    RAISE EXCEPTION 'PRECONDITION FAILED: Rec 5 reassignment to sa-novisad-002 would drop active commercial partner coverage for: %', array_to_string(v_rec5_uncovered_partners, ', ');
  END IF;

  -- 1e. Verify Rec 26 (Stara Planina) commercial assignment safety:
  --     All existing active, inquiry-open assigned partners on Rec 26 must cover sa-south-006
  SELECT array_agg(DISTINCT COALESCE(p.public_code, p.id::text))
  INTO v_rec26_uncovered_partners
  FROM public.recommendations r
  JOIN public.recommendation_partner_eligibility rpe
    ON rpe.recommendation_id IN (r.id::text, r.source_id)
   AND rpe.qualification_state::text = 'idemo_selected'
   AND rpe.routing_state::text = 'active'
  JOIN public.partners p ON p.id::text = rpe.partner_id
  WHERE UPPER(COALESCE(r.country_code, 'RS')) = 'RS'
    AND r.source_id = '26'
    AND p.status::text = 'active'
    AND COALESCE(p.is_open_for_inquiries, FALSE) = TRUE
    AND NOT EXISTS (
      SELECT 1 FROM public.partner_service_areas psa
      WHERE psa.partner_id = p.id
        AND psa.service_area_id = 'a1000000-0000-0000-0000-000000000006'::uuid
        AND psa.status::text = 'approved'
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.partner_profile_content ppc
      WHERE ppc.partner_id = p.id
        AND ppc.review_status::text = 'approved'
        AND ppc.service_coverage_scope::text = 'nationwide'
    );

  IF COALESCE(array_length(v_rec26_uncovered_partners, 1), 0) > 0 THEN
    RAISE EXCEPTION 'PRECONDITION FAILED: Rec 26 assignment to sa-south-006 would drop active commercial partner coverage for: %', array_to_string(v_rec26_uncovered_partners, ', ');
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 2. Apply Approved Geographical Service Area Backfill (184 NULL -> UUID + Rec 5 Reassignment = 185 Rows)
--    Non-overwrite guard:
--      - For the 184 unmapped rows: updates ONLY when service_area_id IS NULL.
--      - For Rec 5 (Zasavica): updates ONLY when service_area_id IS NULL or still
--        equals its verified baseline sa-belgrade-001 (43ce68cc-5f50-42ba-b3ed-0116adf47b98).
--    Preserves all existing metadata keys and stamps reversible rollback provenance.
-- -----------------------------------------------------------------------------
WITH approved_rs_mapping (source_id, target_sa_code, target_sa_id, expected_prev_sa_id) AS (
  VALUES
    -- =========================================================================
    -- sa-belgrade-001 — Belgrade Metropolitan Area (40)
    -- =========================================================================
    ('3',   'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('7',   'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('10',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('14',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('15',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('23',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('27',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('29',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('31',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('33',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('35',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('37',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('39',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('41',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('42',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('47',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('51',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('54',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('58',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('60',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('64',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('65',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('68',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('71',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('80',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('84',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('87',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('89',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('91',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('96',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('97',  'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('102', 'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('130', 'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('143', 'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('149', 'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('150', 'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('151', 'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('153', 'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('161', 'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),
    ('163', 'sa-belgrade-001', '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid, NULL::uuid),

    -- =========================================================================
    -- sa-novisad-002 — Novi Sad & Vojvodina (32)
    -- Includes Rec 5 (Zasavica reassigned from sa-belgrade-001) & Rec 74 (Pančevo)
    -- =========================================================================
    ('5',       'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid),
    ('6',       'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('9',       'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('21',      'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('34',      'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('36',      'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('62',      'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('69',      'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('72',      'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('73',      'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('74',      'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('78',      'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('95',      'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('99',      'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('112',     'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('113',     'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('114',     'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('118',     'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('124',     'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('128',     'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('135',     'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('136',     'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('144',     'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('152',     'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('155',     'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('156',     'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('159',     'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('162',     'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('G-03',    'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('G-04',    'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('G-08',    'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),
    ('PKG-028', 'sa-novisad-002', 'a1000000-0000-0000-0000-000000000002'::uuid, NULL::uuid),

    -- =========================================================================
    -- sa-west-003 — Western Serbia & Podrinje (36)
    -- =========================================================================
    ('1',       'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('8',       'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('11',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('12',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('22',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('24',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('30',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('32',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('38',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('44',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('50',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('66',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('70',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('75',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('76',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('79',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('81',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('82',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('88',      'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('108',     'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('109',     'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('110',     'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('111',     'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('116',     'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('141',     'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('142',     'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('145',     'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('157',     'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('164',     'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('F1-04',   'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('F1-07',   'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('F1-10',   'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('G-01',    'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('G-06',    'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('G-10',    'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),
    ('PKG-008', 'sa-west-003', 'a1000000-0000-0000-0000-000000000003'::uuid, NULL::uuid),

    -- =========================================================================
    -- sa-sumadija-004 — Šumadija & Central Serbia (18)
    -- =========================================================================
    ('4',       'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('40',      'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('55',      'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('56',      'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('86',      'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('98',      'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('100',     'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('115',     'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('121',     'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('122',     'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('123',     'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('125',     'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('131',     'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('137',     'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('158',     'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('F1-06',   'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('G-05',    'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),
    ('PKG-024', 'sa-sumadija-004', 'a1000000-0000-0000-0000-000000000004'::uuid, NULL::uuid),

    -- =========================================================================
    -- sa-east-005 — Eastern Serbia & Lower Danube (30)
    -- =========================================================================
    ('2',       'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('16',      'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('17',      'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('18',      'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('19',      'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('20',      'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('25',      'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('28',      'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('46',      'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('48',      'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('83',      'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('90',      'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('103',     'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('104',     'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('107',     'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('117',     'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('119',     'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('120',     'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('127',     'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('132',     'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('133',     'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('134',     'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('148',     'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('160',     'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('F1-01',   'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('F1-02',   'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('F1-05',   'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('F1-08',   'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('PKG-007', 'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),
    ('PKG-018', 'sa-east-005', 'a1000000-0000-0000-0000-000000000005'::uuid, NULL::uuid),

    -- =========================================================================
    -- sa-south-006 — Niš & Southern Serbia (29)
    -- Includes Rec 26 (Stara Planina — Pirot/Gostuša itinerary)
    -- =========================================================================
    ('13',      'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('26',      'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('45',      'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('49',      'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('52',      'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('57',      'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('59',      'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('61',      'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('67',      'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('92',      'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('101',     'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('105',     'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('106',     'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('126',     'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('129',     'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('138',     'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('139',     'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('140',     'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('146',     'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('147',     'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('154',     'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('F1-03',   'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('F1-09',   'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('G-02',    'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('G-07',    'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('G-09',    'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('PKG-006', 'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('PKG-016', 'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid),
    ('PKG-017', 'sa-south-006', 'a1000000-0000-0000-0000-000000000006'::uuid, NULL::uuid)
)
UPDATE public.recommendations r
SET
  service_area_id = m.target_sa_id,
  metadata = COALESCE(r.metadata, '{}'::jsonb) || jsonb_build_object(
    'geo_backfill_20261214050000',
    jsonb_build_object(
      'previous_service_area_id', r.service_area_id,
      'applied_service_area_id', m.target_sa_id,
      'applied_service_area_code', m.target_sa_code,
      'applied_at', timezone('utc'::text, now())
    )
  )
FROM approved_rs_mapping m
WHERE UPPER(COALESCE(r.country_code, 'RS')) = 'RS'
  AND r.is_published = TRUE
  AND r.source_id = m.source_id
  -- Non-overwrite guard: only mutate if still NULL or matching verified baseline (Rec 5 -> sa-belgrade-001)
  AND (
    r.service_area_id IS NULL
    OR (m.expected_prev_sa_id IS NOT NULL AND r.service_area_id = m.expected_prev_sa_id)
  );

-- -----------------------------------------------------------------------------
-- 3. Record Full Itinerary Coverage Requirement for Rec 91
--    Primary operational base = sa-belgrade-001; full itinerary requires both
--    sa-belgrade-001 (Belgrade clinics) and sa-west-003 (Tara recovery) or
--    verified nationwide coverage.
-- -----------------------------------------------------------------------------
UPDATE public.recommendations r
SET metadata = COALESCE(r.metadata, '{}'::jsonb) || jsonb_build_object(
  'itinerary_required_service_area_codes', jsonb_build_array('sa-belgrade-001', 'sa-west-003')
)
WHERE UPPER(COALESCE(r.country_code, 'RS')) = 'RS'
  AND r.is_published = TRUE
  AND r.source_id = '91'
  AND r.service_area_id = '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid;

-- -----------------------------------------------------------------------------
-- 4. Tag the 7 Explicitly Governed Controlled Exceptions (service_area_id = NULL)
--    Zero 7th geographical region; zero arbitrary assignment; zero new tables.
--    Only tagged when service_area_id IS NULL (preserves any future manual override).
-- -----------------------------------------------------------------------------
WITH controlled_exceptions (source_id, exception_payload) AS (
  VALUES
    ('43', jsonb_build_object(
      'type', 'multi_region_alternative',
      'category', 'multi_region',
      'reason', 'Serbian Medical Rehabilitation spans multiple spa towns; resolves selected destination if supplied, otherwise verified nationwide coverage or needs_assistance.',
      'approved_at', '2026-12-15',
      'migration', '20261214050000'
    )),
    ('53', jsonb_build_object(
      'type', 'multi_region_alternative',
      'category', 'multi_region',
      'reason', 'Beehive Air Therapy operates across multiple rural regions; resolves selected destination if supplied, otherwise verified nationwide coverage or needs_assistance.',
      'approved_at', '2026-12-15',
      'migration', '20261214050000'
    )),
    ('63', jsonb_build_object(
      'type', 'multi_region_alternative',
      'category', 'multi_region',
      'reason', 'Boutique Rakija Distilleries spans multiple distillery regions; resolves selected destination if supplied, otherwise verified nationwide coverage or needs_assistance.',
      'approved_at', '2026-12-15',
      'migration', '20261214050000'
    )),
    ('93', jsonb_build_object(
      'type', 'multi_region_alternative',
      'category', 'multi_region',
      'reason', 'Apitherapy & Beehive-Air Recovery Retreats spans Šumadija and Fruška Gora; resolves selected destination if supplied, otherwise verified nationwide coverage or needs_assistance.',
      'approved_at', '2026-12-15',
      'migration', '20261214050000'
    )),
    ('94', jsonb_build_object(
      'type', 'multi_region_journey',
      'category', 'multi_region',
      'required_service_area_codes', jsonb_build_array('sa-sumadija-004', 'sa-east-005'),
      'reason', 'Serbian Thermal Spa Grand Tour connects Vrnjačka Banja, Sokobanja, and Bukovička Banja; requires full itinerary regional coverage or verified nationwide coverage, otherwise needs_assistance.',
      'approved_at', '2026-12-15',
      'migration', '20261214050000'
    )),
    ('77', jsonb_build_object(
      'type', 'cross_border',
      'category', 'cross_border',
      'reason', 'Durmitor Mountain & Black Lake Extension (Northern Montenegro) preserved under Serbia editorial catalogue pending commercial review; excluded from automatic domestic partner routing unless verified cross-border arrangement exists.',
      'approved_at', '2026-12-15',
      'migration', '20261214050000'
    )),
    ('85', jsonb_build_object(
      'type', 'cross_border',
      'category', 'cross_border',
      'reason', 'Splavarenje Tarom (Tara River Canyon, Montenegro/BiH border) preserved under Serbia editorial catalogue pending commercial review; excluded from automatic domestic partner routing unless verified cross-border arrangement exists.',
      'approved_at', '2026-12-15',
      'migration', '20261214050000'
    ))
)
UPDATE public.recommendations r
SET metadata = COALESCE(r.metadata, '{}'::jsonb) || jsonb_build_object(
  'geographical_routing_exception', ce.exception_payload,
  'geo_backfill_20261214050000', jsonb_build_object(
    'previous_service_area_id', NULL,
    'applied_service_area_id', NULL,
    'exception_type', ce.exception_payload->>'type',
    'applied_at', timezone('utc'::text, now())
  )
)
FROM controlled_exceptions ce
WHERE UPPER(COALESCE(r.country_code, 'RS')) = 'RS'
  AND r.is_published = TRUE
  AND r.source_id = ce.source_id
  AND r.service_area_id IS NULL;

-- -----------------------------------------------------------------------------
-- 5. Post-Update Invariant Assertion Inside Transaction
--    Guarantees zero unintentionally unmapped published RS recommendations.
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_unintentional_nulls INTEGER := 0;
  v_mapped_count INTEGER := 0;
  v_exception_count INTEGER := 0;
BEGIN
  SELECT COUNT(*) INTO v_unintentional_nulls
  FROM public.recommendations r
  WHERE UPPER(COALESCE(r.country_code, 'RS')) = 'RS'
    AND r.is_published = TRUE
    AND r.service_area_id IS NULL
    AND COALESCE(r.metadata->'geographical_routing_exception'->>'type', '') NOT IN (
      'multi_region_alternative', 'multi_region_journey', 'cross_border'
    );

  IF v_unintentional_nulls > 0 THEN
    RAISE EXCEPTION 'POST-CONDITION FAILED: % published RS recommendations remain unintentionally unmapped.', v_unintentional_nulls;
  END IF;

  SELECT COUNT(*) INTO v_mapped_count
  FROM public.recommendations r
  WHERE UPPER(COALESCE(r.country_code, 'RS')) = 'RS'
    AND r.is_published = TRUE
    AND r.service_area_id IS NOT NULL;

  SELECT COUNT(*) INTO v_exception_count
  FROM public.recommendations r
  WHERE UPPER(COALESCE(r.country_code, 'RS')) = 'RS'
    AND r.is_published = TRUE
    AND r.service_area_id IS NULL
    AND COALESCE(r.metadata->'geographical_routing_exception'->>'type', '') IN (
      'multi_region_alternative', 'multi_region_journey', 'cross_border'
    );

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    NULL,
    'admin',
    'SERBIA_GEO_SERVICE_AREA_BACKFILL',
    'recommendations',
    '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid,
    'success',
    jsonb_build_object(
      'migration', '20261214050000_serbia_geographical_service_area_backfill',
      'mapped_published_rs_count', v_mapped_count,
      'controlled_exception_count', v_exception_count,
      'unintentional_null_count', v_unintentional_nulls
    )
  );
END $$;

COMMIT;
