-- ============================================================================
-- IDEMO INTELLIGENCE — PHASE 1: AGGREGATE READ-ONLY RPCs (DRAFT — NOT APPLIED)
-- Migration: 20261231140000_intelligence_phase1_aggregate_rpcs.sql
-- Governance Version: 1.3 (Principles 26, 36, 38, 41; SECURITY_MODEL.md)
--
-- Scope (Strictly Additive, Zero Table DDL, Zero Indexes, Zero Data Writes):
--   1. Creates four read-only, zero-PII SECURITY DEFINER aggregate RPCs:
--      - public.idemo_intelligence_get_overview_secure(TEXT, INT)
--      - public.idemo_intelligence_get_inquiries_breakdown_secure(TEXT, INT)
--      - public.idemo_intelligence_get_partners_performance_secure(TEXT, INT)
--      - public.idemo_intelligence_get_countries_performance_secure(INT)
--   2. Indexes are intentionally DEFERRED pending staging EXPLAIN verification.
--   3. Feature switch is DEFAULT-OFF via public.system_settings key
--      'intelligence_phase1_enabled' (no row inserted by this migration).
--      To enable after Creator approval (separate step):
--        INSERT INTO public.system_settings (key, value, description)
--        VALUES ('intelligence_phase1_enabled', 'true', 'IDEMO Intelligence Phase 1 toggle')
--        ON CONFLICT (key) DO UPDATE SET value = 'true', updated_at = pg_catalog.now();
--      To disable instantly:
--        UPDATE public.system_settings SET value = 'false', updated_at = pg_catalog.now()
--        WHERE key = 'intelligence_phase1_enabled';
--
-- Security & Data Invariants:
--   - SET search_path = '' and fully qualified object references everywhere.
--   - Reuses idemo_internal.user_is_creator(uuid) and
--     idemo_internal.user_is_country_super_admin(uuid, text) EXCLUSIVELY.
--     NEVER uses JWT-based public.idemo_is_super_admin() or generic Super Admin.
--   - Fails closed on missing/unverified authority, disabled feature flag,
--     test country ('ZZ' / is_test_country = TRUE), or invalid window.
--   - REVOKE ALL FROM PUBLIC, anon, service_role; GRANT EXECUTE TO authenticated.
--   - Zero PII returned (no emails, phones, visitor names, notes, or tokens).
--   - Unique inquiry counting (COUNT(DISTINCT i.id)).
--   - Genuine partner response allowlist ONLY:
--       pr.response_type IN ('accept_as_requested', 'propose_alternative')
--     Excludes 'counter_by_visitor' strictly by allowlist.
--   - Excludes converted personal_request rows from public.inquiries aggregates;
--     reports Personal Requests separately using original proposal timestamps
--     (personal_request_proposals.created_at - personal_requests.created_at).
--   - Separates canceled, closed, and expired outcomes from awaiting_reply.
--   - Excludes ZZ, synthetic/test records, and conflicting-country rows;
--     surfaces discrepancy counts strictly to Global Creator only.
--
-- Legacy Security Findings Recorded (NOT modified by this migration):
--   - fetch_matrix_operational_statistics_secure() fails open (NULL; on role mismatch),
--     has no country filter, and references invalid enum values ('accepted'/'accept'/'decline').
--   - fetch_admin_inquiry_dispatch_log_secure() relies on JWT app_metadata.role,
--     lacks server-side country filtering, caps at 200 rows, counts match joins
--     instead of distinct inquiries, and does not exclude counter_by_visitor.
--   - recommendation_statistics allows public SELECT USING (TRUE), lacks country_code
--     and daily time buckets, and increment_recommendation_view() is anon-writable.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. PREFLIGHT CHECKS (Fail Fast If Baseline Differs)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF pg_catalog.to_regprocedure('idemo_internal.user_is_creator(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_creator(uuid) missing.';
  END IF;
  IF pg_catalog.to_regprocedure('idemo_internal.user_is_country_super_admin(uuid,text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_country_super_admin(uuid,text) missing.';
  END IF;
  IF pg_catalog.to_regprocedure('public.idemo_intelligence_get_overview_secure(text,integer)') IS NOT NULL
     OR pg_catalog.to_regprocedure('public.idemo_intelligence_get_inquiries_breakdown_secure(text,integer)') IS NOT NULL
     OR pg_catalog.to_regprocedure('public.idemo_intelligence_get_partners_performance_secure(text,integer)') IS NOT NULL
     OR pg_catalog.to_regprocedure('public.idemo_intelligence_get_countries_performance_secure(integer)') IS NOT NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: One or more target Intelligence RPC signatures already exist.';
  END IF;
  IF pg_catalog.to_regclass('public.inquiries') IS NULL
     OR pg_catalog.to_regclass('public.inquiry_matches') IS NULL
     OR pg_catalog.to_regclass('public.partner_responses') IS NULL
     OR pg_catalog.to_regclass('public.partners') IS NULL
     OR pg_catalog.to_regclass('public.personal_requests') IS NULL
     OR pg_catalog.to_regclass('public.personal_request_proposals') IS NULL
     OR pg_catalog.to_regclass('public.recommendations') IS NULL
     OR pg_catalog.to_regclass('public.service_areas') IS NULL
     OR pg_catalog.to_regclass('public.countries') IS NULL
     OR pg_catalog.to_regclass('public.system_settings') IS NULL
     OR pg_catalog.to_regclass('public.studio_country_access') IS NULL
     OR pg_catalog.to_regclass('public.creator_authority_registry') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Required IDEMO tables missing.';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 1. RPC: idemo_intelligence_get_overview_secure
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.idemo_intelligence_get_overview_secure(
  p_country_code TEXT DEFAULT NULL,
  p_window_days INT DEFAULT 30
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_is_creator BOOLEAN := FALSE;
  v_enabled BOOLEAN := FALSE;
  v_target_cc TEXT := NULL;
  v_since TIMESTAMPTZ := NULL;
  v_summary JSONB;
  v_buckets JSONB;
  v_daily JSONB;
  v_personal JSONB;
  v_quality JSONB := NULL;
  v_today DATE := pg_catalog.timezone('utc'::text, pg_catalog.now())::DATE;
  v_start_day DATE;
  v_until TIMESTAMPTZ := (pg_catalog.timezone('utc'::text, pg_catalog.now())::DATE + 1)::TIMESTAMP AT TIME ZONE 'UTC';
BEGIN
  -- Feature flag: DEFAULT-OFF
  SELECT COALESCE(LOWER(pg_catalog.btrim(s.value)) = 'true', FALSE)
  INTO v_enabled
  FROM public.system_settings s
  WHERE s.key = 'intelligence_phase1_enabled';

  IF COALESCE(v_enabled, FALSE) IS NOT TRUE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'FEATURE_DISABLED',
      'message', 'IDEMO Intelligence is currently disabled.'
    );
  END IF;

  -- Window validation (NULL = all time; otherwise 7, 30, 90, 365)
  IF p_window_days IS NOT NULL AND p_window_days NOT IN (7, 30, 90, 365) THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_WINDOW',
      'message', 'Unsupported reporting window.'
    );
  END IF;

  -- Country code normalization & test-country exclusion
  IF p_country_code IS NOT NULL AND pg_catalog.btrim(p_country_code) <> '' THEN
    v_target_cc := UPPER(pg_catalog.btrim(p_country_code));
    IF v_target_cc = 'ZZ' OR v_target_cc !~ '^[A-Z]{2}$' THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'INVALID_COUNTRY',
        'message', 'Requested country is excluded or invalid.'
      );
    END IF;
    IF NOT EXISTS (
      SELECT 1
      FROM public.countries c
      WHERE UPPER(pg_catalog.btrim(c.code)) = v_target_cc
        AND COALESCE(c.is_test_country, FALSE) = FALSE
    ) THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'INVALID_COUNTRY',
        'message', 'Requested country is not an operational non-test country.'
      );
    END IF;
  END IF;

  -- Database-enforced RBAC: Global Creator worldwide; Country Super Admin own-country ONLY
  IF v_uid IS NULL THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'UNAUTHORIZED',
      'message', 'Authentication required.'
    );
  END IF;

  v_is_creator := idemo_internal.user_is_creator(v_uid) IS TRUE;

  IF v_target_cc IS NULL THEN
    IF NOT v_is_creator THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'FORBIDDEN',
        'message', 'Global Intelligence access is restricted to the active Global Creator.'
      );
    END IF;
  ELSE
    IF NOT v_is_creator AND idemo_internal.user_is_country_super_admin(v_uid, v_target_cc) IS NOT TRUE THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'FORBIDDEN',
        'message', 'Country Intelligence access requires an active Country Super Admin grant for this country.'
      );
    END IF;
  END IF;

  IF p_window_days IS NOT NULL THEN
    v_start_day := (v_today - (p_window_days - 1));
    v_since := v_start_day::TIMESTAMP AT TIME ZONE 'UTC';
  ELSE
    v_start_day := (v_today - 29);
    v_since := NULL;
  END IF;

  -- Main inquiry metrics (unique inquiries, genuine partner responses only,
  -- excluding ZZ, synthetic rows, conflicting-country rows, and converted personal_requests)
  WITH raw_inquiries AS (
    SELECT
      i.id,
      UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) AS cc,
      i.status,
      i.created_at,
      i.public_reference_code,
      i.visitor_notes,
      UPPER(pg_catalog.btrim(COALESCE(r.country_code, ''))) AS rec_cc,
      UPPER(pg_catalog.btrim(COALESCE(sa.country_code, ''))) AS sa_cc,
      c.is_test_country,
      (
        COALESCE(i.public_reference_code, '') ~* '(^|[^a-z0-9])(test|demo|smoke|synth|seed|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
        OR COALESCE(i.visitor_notes, '') ~* '(\[smoke[-_ ]?test\]|\[e2e[-_ ]?test\]|synthetic[-_ ]?test|idemo[-_ ]?qa[-_ ]?seed)'
      ) AS is_synthetic
    FROM public.inquiries i
    LEFT JOIN public.countries c ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(i.country_code))
    LEFT JOIN public.recommendations r ON r.id = i.recommendation_id
    LEFT JOIN public.service_areas sa ON sa.id = i.service_area_id
    WHERE i.inquiry_domain::TEXT <> 'personal_request'
      AND (v_since IS NULL OR i.created_at >= v_since)
      AND i.created_at < v_until
      AND (v_target_cc IS NULL OR UPPER(pg_catalog.btrim(i.country_code)) = v_target_cc)
  ),
  clean_inquiries AS (
    SELECT ri.id, ri.cc, ri.status, ri.created_at
    FROM raw_inquiries ri
    WHERE ri.cc <> ''
      AND ri.cc <> 'ZZ'
      AND ri.cc ~ '^[A-Z]{2}$'
      AND COALESCE(ri.is_test_country, FALSE) = FALSE
      AND NOT ri.is_synthetic
      AND (ri.rec_cc = '' OR ri.rec_cc = ri.cc)
      AND (ri.sa_cc = '' OR ri.sa_cc = ri.cc)
  ),
  first_partner_reply AS (
    SELECT
      m.inquiry_id,
      MIN(pr.created_at) AS first_replied_at
    FROM public.inquiry_matches m
    JOIN clean_inquiries ci ON ci.id = m.inquiry_id
    JOIN public.partners p
      ON p.id = m.partner_id
     AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = ci.cc
     AND p.is_onboarding_template IS FALSE
     AND COALESCE(p.name, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
    JOIN public.partner_responses pr
      ON pr.match_id = m.id
     AND pr.response_type IN (
       'accept_as_requested'::public.response_type,
       'propose_alternative'::public.response_type
     )
    WHERE pr.created_at >= ci.created_at
      AND pr.created_at >= m.offered_at
    GROUP BY m.inquiry_id
  ),
  inquiry_outcomes AS (
    SELECT
      ci.id,
      ci.status,
      ci.created_at,
      fpr.first_replied_at,
      CASE
        WHEN fpr.first_replied_at IS NOT NULL
          THEN EXTRACT(EPOCH FROM (fpr.first_replied_at - ci.created_at)) / 60.0
        ELSE NULL
      END AS reply_minutes,
      EXISTS (
        SELECT 1
        FROM public.inquiry_matches m_exp
        JOIN public.partners p_exp
          ON p_exp.id = m_exp.partner_id
         AND UPPER(pg_catalog.btrim(COALESCE(p_exp.country_code, ''))) = ci.cc
         AND p_exp.is_onboarding_template IS FALSE
         AND COALESCE(p_exp.name, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
        WHERE m_exp.inquiry_id = ci.id
          AND m_exp.status = 'expired'::public.match_status
      ) AS has_expired_match,
      EXISTS (
        SELECT 1
        FROM public.inquiry_matches m_act
        JOIN public.partners p_act
          ON p_act.id = m_act.partner_id
         AND UPPER(pg_catalog.btrim(COALESCE(p_act.country_code, ''))) = ci.cc
         AND p_act.is_onboarding_template IS FALSE
         AND COALESCE(p_act.name, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
        WHERE m_act.inquiry_id = ci.id
          AND m_act.status IN ('offered'::public.match_status, 'viewed'::public.match_status)
          AND m_act.expires_at > pg_catalog.now()
      ) AS has_active_offer
    FROM clean_inquiries ci
    LEFT JOIN first_partner_reply fpr ON fpr.inquiry_id = ci.id
  )
  SELECT
    pg_catalog.jsonb_build_object(
      'inquiries_total', COUNT(DISTINCT io.id)::INT,
      'answered_count', COUNT(DISTINCT io.id) FILTER (WHERE io.first_replied_at IS NOT NULL)::INT,
      'awaiting_reply_count', COUNT(DISTINCT io.id) FILTER (
        WHERE io.first_replied_at IS NULL
          AND io.status IN ('new'::public.inquiry_status, 'matching'::public.inquiry_status, 'needs_assistance'::public.inquiry_status)
          AND (NOT io.has_expired_match OR io.has_active_offer)
      )::INT,
      'active_offers_count', COUNT(DISTINCT io.id) FILTER (
        WHERE io.first_replied_at IS NULL AND io.has_active_offer
      )::INT,
      'canceled_count', COUNT(DISTINCT io.id) FILTER (WHERE io.status = 'canceled'::public.inquiry_status)::INT,
      'closed_count', COUNT(DISTINCT io.id) FILTER (WHERE io.status = 'closed'::public.inquiry_status)::INT,
      'expired_count', COUNT(DISTINCT io.id) FILTER (
        WHERE io.first_replied_at IS NULL
          AND io.status NOT IN ('canceled'::public.inquiry_status, 'closed'::public.inquiry_status)
          AND io.has_expired_match
          AND NOT io.has_active_offer
      )::INT,
      'needs_assistance_count', COUNT(DISTINCT io.id) FILTER (WHERE io.status = 'needs_assistance'::public.inquiry_status)::INT,
      'response_rate_pct', CASE
        WHEN COUNT(DISTINCT io.id) FILTER (
          WHERE io.first_replied_at IS NOT NULL
             OR io.status NOT IN ('canceled'::public.inquiry_status, 'closed'::public.inquiry_status)
        ) > 0
        THEN ROUND(
          100.0 * COUNT(DISTINCT io.id) FILTER (WHERE io.first_replied_at IS NOT NULL)
          / COUNT(DISTINCT io.id) FILTER (
            WHERE io.first_replied_at IS NOT NULL
               OR io.status NOT IN ('canceled'::public.inquiry_status, 'closed'::public.inquiry_status)
          ),
          1
        )
        ELSE NULL
      END,
      'avg_first_reply_minutes', ROUND(AVG(io.reply_minutes)::NUMERIC, 1),
      'median_first_reply_minutes', ROUND(
        (pg_catalog.percentile_cont(0.5) WITHIN GROUP (ORDER BY io.reply_minutes))::NUMERIC,
        1
      )
    ),
    pg_catalog.jsonb_build_object(
      'under_5', COUNT(*) FILTER (WHERE io.reply_minutes IS NOT NULL AND io.reply_minutes < 5)::INT,
      'from_5_to_15', COUNT(*) FILTER (WHERE io.reply_minutes >= 5 AND io.reply_minutes < 15)::INT,
      'from_15_to_30', COUNT(*) FILTER (WHERE io.reply_minutes >= 15 AND io.reply_minutes <= 30)::INT,
      'over_30', COUNT(*) FILTER (WHERE io.reply_minutes > 30)::INT,
      'answered_total', COUNT(*) FILTER (WHERE io.reply_minutes IS NOT NULL)::INT
    )
  INTO v_summary, v_buckets
  FROM inquiry_outcomes io;

  -- Daily inquiry and response trend (replaces deferred Downloads map)
  WITH clean_daily_inquiries AS (
    SELECT
      i.id,
      UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) AS cc,
      pg_catalog.timezone('utc'::text, i.created_at)::DATE AS created_day,
      i.created_at
    FROM public.inquiries i
    LEFT JOIN public.countries c ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(i.country_code))
    LEFT JOIN public.recommendations r ON r.id = i.recommendation_id
    LEFT JOIN public.service_areas sa ON sa.id = i.service_area_id
    WHERE i.inquiry_domain::TEXT <> 'personal_request'
      AND (v_since IS NULL OR i.created_at >= v_since)
      AND i.created_at < v_until
      AND (v_target_cc IS NULL OR UPPER(pg_catalog.btrim(i.country_code)) = v_target_cc)
      AND UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) ~ '^[A-Z]{2}$'
      AND UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) <> 'ZZ'
      AND COALESCE(c.is_test_country, FALSE) = FALSE
      AND COALESCE(i.public_reference_code, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|seed|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
      AND COALESCE(i.visitor_notes, '') !~* '(\[smoke[-_ ]?test\]|\[e2e[-_ ]?test\]|synthetic[-_ ]?test|idemo[-_ ]?qa[-_ ]?seed)'
      AND (r.country_code IS NULL OR UPPER(pg_catalog.btrim(r.country_code)) = UPPER(pg_catalog.btrim(i.country_code)))
      AND (sa.country_code IS NULL OR UPPER(pg_catalog.btrim(sa.country_code)) = UPPER(pg_catalog.btrim(i.country_code)))
  ),
  day_series AS (
    SELECT pg_catalog.generate_series(
      CASE
        WHEN p_window_days IS NULL THEN LEAST(
          v_start_day,
          COALESCE((SELECT MIN(cdi.created_day) FROM clean_daily_inquiries cdi), v_start_day)
        )
        ELSE v_start_day
      END,
      v_today,
      INTERVAL '1 day'
    )::DATE AS day
  ),
  daily_created AS (
    SELECT created_day AS day, COUNT(DISTINCT id)::INT AS inquiries_count
    FROM clean_daily_inquiries
    GROUP BY created_day
  ),
  daily_first_reply AS (
    SELECT
      pg_catalog.timezone('utc'::text, sub.first_replied_at)::DATE AS day,
      COUNT(DISTINCT sub.inquiry_id)::INT AS answered_count
    FROM (
      SELECT m.inquiry_id, MIN(pr.created_at) AS first_replied_at
      FROM public.inquiry_matches m
      JOIN clean_daily_inquiries cdi ON cdi.id = m.inquiry_id
      JOIN public.partners p
        ON p.id = m.partner_id
       AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = cdi.cc
       AND p.is_onboarding_template IS FALSE
       AND COALESCE(p.name, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
      JOIN public.partner_responses pr
        ON pr.match_id = m.id
       AND pr.response_type IN (
         'accept_as_requested'::public.response_type,
         'propose_alternative'::public.response_type
       )
      WHERE pr.created_at >= cdi.created_at
        AND pr.created_at >= m.offered_at
      GROUP BY m.inquiry_id
    ) sub
    GROUP BY pg_catalog.timezone('utc'::text, sub.first_replied_at)::DATE
  )
  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'day', ds.day::TEXT,
        'inquiries', COALESCE(dc.inquiries_count, 0),
        'answered', COALESCE(dfr.answered_count, 0)
      )
      ORDER BY ds.day ASC
    ),
    '[]'::jsonb
  )
  INTO v_daily
  FROM day_series ds
  LEFT JOIN daily_created dc ON dc.day = ds.day
  LEFT JOIN daily_first_reply dfr ON dfr.day = ds.day;

  -- Separate Personal Requests KPIs using original proposal timestamps
  -- (NEVER uses converted public.inquiries.created_at / partner_responses.created_at)
  WITH clean_pr AS (
    SELECT
      req.id,
      UPPER(pg_catalog.btrim(COALESCE(req.country_code, ''))) AS cc,
      req.status,
      req.created_at
    FROM public.personal_requests req
    LEFT JOIN public.countries c ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(req.country_code))
    WHERE (v_since IS NULL OR req.created_at >= v_since)
      AND req.created_at < v_until
      AND (v_target_cc IS NULL OR UPPER(pg_catalog.btrim(req.country_code)) = v_target_cc)
      AND UPPER(pg_catalog.btrim(COALESCE(req.country_code, ''))) ~ '^[A-Z]{2}$'
      AND UPPER(pg_catalog.btrim(COALESCE(req.country_code, ''))) <> 'ZZ'
      AND COALESCE(c.is_test_country, FALSE) = FALSE
      AND COALESCE(req.public_reference_code, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|seed|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
      AND COALESCE(req.description, '') !~* '(\[smoke[-_ ]?test\]|\[e2e[-_ ]?test\]|synthetic[-_ ]?test|idemo[-_ ]?qa[-_ ]?seed)'
  ),
  first_pr_proposal AS (
    SELECT
      prp.personal_request_id,
      MIN(prp.created_at) AS first_proposal_at
    FROM public.personal_request_proposals prp
    JOIN clean_pr cpr ON cpr.id = prp.personal_request_id
    JOIN public.partners p
      ON p.id = prp.partner_id
     AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = cpr.cc
     AND p.is_onboarding_template IS FALSE
     AND COALESCE(p.name, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
    WHERE prp.response_type IN (
      'accept_as_requested'::public.response_type,
      'propose_alternative'::public.response_type
    )
      AND prp.created_at >= cpr.created_at
    GROUP BY prp.personal_request_id
  ),
  pr_outcomes AS (
    SELECT
      cpr.id,
      cpr.status,
      fp.first_proposal_at,
      CASE
        WHEN fp.first_proposal_at IS NOT NULL
          THEN EXTRACT(EPOCH FROM (fp.first_proposal_at - cpr.created_at)) / 60.0
        ELSE NULL
      END AS reply_minutes
    FROM clean_pr cpr
    LEFT JOIN first_pr_proposal fp ON fp.personal_request_id = cpr.id
  )
  SELECT pg_catalog.jsonb_build_object(
    'requests_total', COUNT(DISTINCT po.id)::INT,
    'answered_count', COUNT(DISTINCT po.id) FILTER (WHERE po.first_proposal_at IS NOT NULL)::INT,
    'awaiting_proposal_count', COUNT(DISTINCT po.id) FILTER (
      WHERE po.first_proposal_at IS NULL AND po.status = 'open'
    )::INT,
    'selected_count', COUNT(DISTINCT po.id) FILTER (WHERE po.status = 'selected')::INT,
    'expired_count', COUNT(DISTINCT po.id) FILTER (WHERE po.status = 'expired')::INT,
    'cancelled_count', COUNT(DISTINCT po.id) FILTER (WHERE po.status = 'cancelled')::INT,
    'hidden_count', COUNT(DISTINCT po.id) FILTER (WHERE po.status = 'hidden')::INT,
    'response_rate_pct', CASE
      WHEN COUNT(DISTINCT po.id) FILTER (
        WHERE po.first_proposal_at IS NOT NULL OR po.status NOT IN ('cancelled', 'hidden')
      ) > 0
      THEN ROUND(
        100.0 * COUNT(DISTINCT po.id) FILTER (WHERE po.first_proposal_at IS NOT NULL)
        / COUNT(DISTINCT po.id) FILTER (
          WHERE po.first_proposal_at IS NOT NULL OR po.status NOT IN ('cancelled', 'hidden')
        ),
        1
      )
      ELSE NULL
    END,
    'avg_first_proposal_minutes', ROUND(AVG(po.reply_minutes)::NUMERIC, 1),
    'median_first_proposal_minutes', ROUND(
      (pg_catalog.percentile_cont(0.5) WITHIN GROUP (ORDER BY po.reply_minutes))::NUMERIC,
      1
    )
  )
  INTO v_personal
  FROM pr_outcomes po;

  -- Discrepancy reporting strictly for Global Creator ONLY
  IF v_is_creator THEN
    SELECT pg_catalog.jsonb_build_object(
      'country_mismatch_count', COUNT(DISTINCT i.id) FILTER (
        WHERE (r.country_code IS NOT NULL AND UPPER(pg_catalog.btrim(r.country_code)) <> UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))))
           OR (sa.country_code IS NOT NULL AND UPPER(pg_catalog.btrim(sa.country_code)) <> UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))))
      )::INT,
      'missing_country_count', COUNT(DISTINCT i.id) FILTER (
        WHERE pg_catalog.btrim(COALESCE(i.country_code, '')) = ''
      )::INT,
      'excluded_zz_count', COUNT(DISTINCT i.id) FILTER (
        WHERE UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) = 'ZZ'
           OR COALESCE(c.is_test_country, FALSE) = TRUE
      )::INT,
      'excluded_synthetic_count', COUNT(DISTINCT i.id) FILTER (
        WHERE COALESCE(i.public_reference_code, '') ~* '(^|[^a-z0-9])(test|demo|smoke|synth|seed|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
           OR COALESCE(i.visitor_notes, '') ~* '(\[smoke[-_ ]?test\]|\[e2e[-_ ]?test\]|synthetic[-_ ]?test|idemo[-_ ]?qa[-_ ]?seed)'
      )::INT,
      'excluded_converted_personal_requests_count', COUNT(DISTINCT i.id) FILTER (
        WHERE i.inquiry_domain::TEXT = 'personal_request'
      )::INT
    )
    INTO v_quality
    FROM public.inquiries i
    LEFT JOIN public.countries c ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(i.country_code))
    LEFT JOIN public.recommendations r ON r.id = i.recommendation_id
    LEFT JOIN public.service_areas sa ON sa.id = i.service_area_id
    WHERE (v_since IS NULL OR i.created_at >= v_since)
      AND i.created_at < v_until
      AND (v_target_cc IS NULL OR UPPER(pg_catalog.btrim(i.country_code)) = v_target_cc);
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'scope', COALESCE(v_target_cc, 'ALL'),
    'window_days', p_window_days,
    'generated_at', pg_catalog.timezone('utc'::text, pg_catalog.now()),
    'summary', v_summary,
    'reply_time_buckets', v_buckets,
    'daily_trend', v_daily,
    'personal_requests', v_personal,
    'data_quality', v_quality
  );
END;
$$;

ALTER FUNCTION public.idemo_intelligence_get_overview_secure(TEXT, INT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_intelligence_get_overview_secure(TEXT, INT) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_intelligence_get_overview_secure(TEXT, INT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. RPC: idemo_intelligence_get_inquiries_breakdown_secure
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.idemo_intelligence_get_inquiries_breakdown_secure(
  p_country_code TEXT DEFAULT NULL,
  p_window_days INT DEFAULT 30
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_is_creator BOOLEAN := FALSE;
  v_enabled BOOLEAN := FALSE;
  v_target_cc TEXT := NULL;
  v_since TIMESTAMPTZ := NULL;
  v_today DATE := pg_catalog.timezone('utc'::text, pg_catalog.now())::DATE;
  v_until TIMESTAMPTZ := (pg_catalog.timezone('utc'::text, pg_catalog.now())::DATE + 1)::TIMESTAMP AT TIME ZONE 'UTC';
  v_by_domain JSONB;
  v_by_status JSONB;
  v_pr_by_status JSONB;
  v_match_outcomes JSONB;
BEGIN
  SELECT COALESCE(LOWER(pg_catalog.btrim(s.value)) = 'true', FALSE)
  INTO v_enabled
  FROM public.system_settings s
  WHERE s.key = 'intelligence_phase1_enabled';

  IF COALESCE(v_enabled, FALSE) IS NOT TRUE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FEATURE_DISABLED', 'message', 'IDEMO Intelligence is currently disabled.');
  END IF;

  IF p_window_days IS NOT NULL AND p_window_days NOT IN (7, 30, 90, 365) THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_WINDOW', 'message', 'Unsupported reporting window.');
  END IF;

  IF p_country_code IS NOT NULL AND pg_catalog.btrim(p_country_code) <> '' THEN
    v_target_cc := UPPER(pg_catalog.btrim(p_country_code));
    IF v_target_cc = 'ZZ' OR v_target_cc !~ '^[A-Z]{2}$' OR NOT EXISTS (
      SELECT 1 FROM public.countries c
      WHERE UPPER(pg_catalog.btrim(c.code)) = v_target_cc
        AND COALESCE(c.is_test_country, FALSE) = FALSE
    ) THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY', 'message', 'Requested country is excluded or invalid.');
    END IF;
  END IF;

  IF v_uid IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
  END IF;
  v_is_creator := idemo_internal.user_is_creator(v_uid) IS TRUE;
  IF v_target_cc IS NULL THEN
    IF NOT v_is_creator THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Global Intelligence access is restricted to the active Global Creator.');
    END IF;
  ELSIF NOT v_is_creator AND idemo_internal.user_is_country_super_admin(v_uid, v_target_cc) IS NOT TRUE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Country Intelligence access requires an active Country Super Admin grant.');
  END IF;

  IF p_window_days IS NOT NULL THEN
    v_since := (v_today - (p_window_days - 1))::TIMESTAMP AT TIME ZONE 'UTC';
  END IF;

  WITH clean_inquiries AS (
    SELECT
      i.id,
      UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) AS cc,
      i.inquiry_domain::TEXT AS domain,
      i.status::TEXT AS status
    FROM public.inquiries i
    LEFT JOIN public.countries c ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(i.country_code))
    LEFT JOIN public.recommendations r ON r.id = i.recommendation_id
    LEFT JOIN public.service_areas sa ON sa.id = i.service_area_id
    WHERE i.inquiry_domain::TEXT <> 'personal_request'
      AND (v_since IS NULL OR i.created_at >= v_since)
      AND i.created_at < v_until
      AND (v_target_cc IS NULL OR UPPER(pg_catalog.btrim(i.country_code)) = v_target_cc)
      AND UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) ~ '^[A-Z]{2}$'
      AND UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) <> 'ZZ'
      AND COALESCE(c.is_test_country, FALSE) = FALSE
      AND COALESCE(i.public_reference_code, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|seed|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
      AND COALESCE(i.visitor_notes, '') !~* '(\[smoke[-_ ]?test\]|\[e2e[-_ ]?test\]|synthetic[-_ ]?test|idemo[-_ ]?qa[-_ ]?seed)'
      AND (r.country_code IS NULL OR UPPER(pg_catalog.btrim(r.country_code)) = UPPER(pg_catalog.btrim(i.country_code)))
      AND (sa.country_code IS NULL OR UPPER(pg_catalog.btrim(sa.country_code)) = UPPER(pg_catalog.btrim(i.country_code)))
  )
  SELECT
    COALESCE((
      SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('domain', d.domain, 'count', d.cnt) ORDER BY d.cnt DESC, d.domain ASC)
      FROM (SELECT domain, COUNT(DISTINCT id)::INT AS cnt FROM clean_inquiries GROUP BY domain) d
    ), '[]'::jsonb),
    COALESCE((
      SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('status', s.status, 'count', s.cnt) ORDER BY s.cnt DESC, s.status ASC)
      FROM (SELECT status, COUNT(DISTINCT id)::INT AS cnt FROM clean_inquiries GROUP BY status) s
    ), '[]'::jsonb),
    COALESCE((
      SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('status', mo.status, 'count', mo.cnt) ORDER BY mo.cnt DESC, mo.status ASC)
      FROM (
        SELECT m.status::TEXT AS status, COUNT(*)::INT AS cnt
        FROM public.inquiry_matches m
        JOIN clean_inquiries ci ON ci.id = m.inquiry_id
        JOIN public.partners p
          ON p.id = m.partner_id
         AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = ci.cc
         AND p.is_onboarding_template IS FALSE
         AND COALESCE(p.name, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
        GROUP BY m.status::TEXT
      ) mo
    ), '[]'::jsonb)
  INTO v_by_domain, v_by_status, v_match_outcomes;

  SELECT COALESCE(
    pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('status', p.status, 'count', p.cnt) ORDER BY p.cnt DESC, p.status ASC),
    '[]'::jsonb
  )
  INTO v_pr_by_status
  FROM (
    SELECT req.status::TEXT AS status, COUNT(DISTINCT req.id)::INT AS cnt
    FROM public.personal_requests req
    LEFT JOIN public.countries c ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(req.country_code))
    WHERE (v_since IS NULL OR req.created_at >= v_since)
      AND req.created_at < v_until
      AND (v_target_cc IS NULL OR UPPER(pg_catalog.btrim(req.country_code)) = v_target_cc)
      AND UPPER(pg_catalog.btrim(COALESCE(req.country_code, ''))) ~ '^[A-Z]{2}$'
      AND UPPER(pg_catalog.btrim(COALESCE(req.country_code, ''))) <> 'ZZ'
      AND COALESCE(c.is_test_country, FALSE) = FALSE
      AND COALESCE(req.public_reference_code, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|seed|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
      AND COALESCE(req.description, '') !~* '(\[smoke[-_ ]?test\]|\[e2e[-_ ]?test\]|synthetic[-_ ]?test|idemo[-_ ]?qa[-_ ]?seed)'
    GROUP BY req.status::TEXT
  ) p;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'scope', COALESCE(v_target_cc, 'ALL'),
    'window_days', p_window_days,
    'generated_at', pg_catalog.timezone('utc'::text, pg_catalog.now()),
    'by_domain', v_by_domain,
    'by_status', v_by_status,
    'match_outcomes', v_match_outcomes,
    'personal_requests_by_status', v_pr_by_status
  );
END;
$$;

ALTER FUNCTION public.idemo_intelligence_get_inquiries_breakdown_secure(TEXT, INT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_intelligence_get_inquiries_breakdown_secure(TEXT, INT) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_intelligence_get_inquiries_breakdown_secure(TEXT, INT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. RPC: idemo_intelligence_get_partners_performance_secure
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.idemo_intelligence_get_partners_performance_secure(
  p_country_code TEXT DEFAULT NULL,
  p_window_days INT DEFAULT 30
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_is_creator BOOLEAN := FALSE;
  v_enabled BOOLEAN := FALSE;
  v_target_cc TEXT := NULL;
  v_since TIMESTAMPTZ := NULL;
  v_today DATE := pg_catalog.timezone('utc'::text, pg_catalog.now())::DATE;
  v_until TIMESTAMPTZ := (pg_catalog.timezone('utc'::text, pg_catalog.now())::DATE + 1)::TIMESTAMP AT TIME ZONE 'UTC';
  v_partners JSONB;
BEGIN
  SELECT COALESCE(LOWER(pg_catalog.btrim(s.value)) = 'true', FALSE)
  INTO v_enabled
  FROM public.system_settings s
  WHERE s.key = 'intelligence_phase1_enabled';

  IF COALESCE(v_enabled, FALSE) IS NOT TRUE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FEATURE_DISABLED', 'message', 'IDEMO Intelligence is currently disabled.');
  END IF;

  IF p_window_days IS NOT NULL AND p_window_days NOT IN (7, 30, 90, 365) THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_WINDOW', 'message', 'Unsupported reporting window.');
  END IF;

  IF p_country_code IS NOT NULL AND pg_catalog.btrim(p_country_code) <> '' THEN
    v_target_cc := UPPER(pg_catalog.btrim(p_country_code));
    IF v_target_cc = 'ZZ' OR v_target_cc !~ '^[A-Z]{2}$' OR NOT EXISTS (
      SELECT 1 FROM public.countries c
      WHERE UPPER(pg_catalog.btrim(c.code)) = v_target_cc
        AND COALESCE(c.is_test_country, FALSE) = FALSE
    ) THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY', 'message', 'Requested country is excluded or invalid.');
    END IF;
  END IF;

  IF v_uid IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
  END IF;
  v_is_creator := idemo_internal.user_is_creator(v_uid) IS TRUE;
  IF v_target_cc IS NULL THEN
    IF NOT v_is_creator THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Global Intelligence access is restricted to the active Global Creator.');
    END IF;
  ELSIF NOT v_is_creator AND idemo_internal.user_is_country_super_admin(v_uid, v_target_cc) IS NOT TRUE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Country Intelligence access requires an active Country Super Admin grant.');
  END IF;

  IF p_window_days IS NOT NULL THEN
    v_since := (v_today - (p_window_days - 1))::TIMESTAMP AT TIME ZONE 'UTC';
  END IF;

  WITH clean_inquiries AS (
    SELECT i.id, UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) AS cc, i.created_at
    FROM public.inquiries i
    LEFT JOIN public.countries c ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(i.country_code))
    LEFT JOIN public.recommendations r ON r.id = i.recommendation_id
    LEFT JOIN public.service_areas sa ON sa.id = i.service_area_id
    WHERE i.inquiry_domain::TEXT <> 'personal_request'
      AND (v_since IS NULL OR i.created_at >= v_since)
      AND i.created_at < v_until
      AND (v_target_cc IS NULL OR UPPER(pg_catalog.btrim(i.country_code)) = v_target_cc)
      AND UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) ~ '^[A-Z]{2}$'
      AND UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) <> 'ZZ'
      AND COALESCE(c.is_test_country, FALSE) = FALSE
      AND COALESCE(i.public_reference_code, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|seed|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
      AND COALESCE(i.visitor_notes, '') !~* '(\[smoke[-_ ]?test\]|\[e2e[-_ ]?test\]|synthetic[-_ ]?test|idemo[-_ ]?qa[-_ ]?seed)'
      AND (r.country_code IS NULL OR UPPER(pg_catalog.btrim(r.country_code)) = UPPER(pg_catalog.btrim(i.country_code)))
      AND (sa.country_code IS NULL OR UPPER(pg_catalog.btrim(sa.country_code)) = UPPER(pg_catalog.btrim(i.country_code)))
  ),
  match_first_reply AS (
    SELECT
      m.id AS match_id,
      m.inquiry_id,
      m.partner_id,
      m.status AS match_status,
      m.offered_at,
      MIN(pr.created_at) AS first_replied_at
    FROM public.inquiry_matches m
    JOIN clean_inquiries ci ON ci.id = m.inquiry_id
    JOIN public.partners p
      ON p.id = m.partner_id
     AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = ci.cc
     AND p.is_onboarding_template IS FALSE
     AND COALESCE(p.name, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
    LEFT JOIN public.partner_responses pr
      ON pr.match_id = m.id
     AND pr.response_type IN (
       'accept_as_requested'::public.response_type,
       'propose_alternative'::public.response_type
     )
     AND pr.created_at >= m.offered_at
     AND pr.created_at >= ci.created_at
    GROUP BY m.id, m.inquiry_id, m.partner_id, m.status, m.offered_at
  ),
  pr_counts AS (
    SELECT
      prp.partner_id,
      COUNT(DISTINCT prp.id)::INT AS pr_proposals_count
    FROM public.personal_request_proposals prp
    JOIN public.personal_requests req ON req.id = prp.personal_request_id
    LEFT JOIN public.countries c ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(req.country_code))
    JOIN public.partners p ON p.id = prp.partner_id
     AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = UPPER(pg_catalog.btrim(COALESCE(req.country_code, '')))
     AND p.is_onboarding_template IS FALSE
     AND COALESCE(p.name, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
    WHERE prp.response_type IN (
      'accept_as_requested'::public.response_type,
      'propose_alternative'::public.response_type
    )
      AND prp.created_at >= req.created_at
      AND (v_since IS NULL OR req.created_at >= v_since)
      AND req.created_at < v_until
      AND (v_target_cc IS NULL OR UPPER(pg_catalog.btrim(req.country_code)) = v_target_cc)
      AND UPPER(pg_catalog.btrim(COALESCE(req.country_code, ''))) ~ '^[A-Z]{2}$'
      AND UPPER(pg_catalog.btrim(COALESCE(req.country_code, ''))) <> 'ZZ'
      AND COALESCE(c.is_test_country, FALSE) = FALSE
      AND COALESCE(req.public_reference_code, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|seed|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
      AND COALESCE(req.description, '') !~* '(\[smoke[-_ ]?test\]|\[e2e[-_ ]?test\]|synthetic[-_ ]?test|idemo[-_ ]?qa[-_ ]?seed)'
    GROUP BY prp.partner_id
  ),
  partner_agg AS (
    SELECT
      p.id AS partner_id,
      p.public_code,
      p.name,
      UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) AS country_code,
      COUNT(mfr.match_id)::INT AS offers_count,
      COUNT(DISTINCT mfr.inquiry_id)::INT AS unique_inquiries_offered,
      COUNT(mfr.match_id) FILTER (WHERE mfr.first_replied_at IS NOT NULL)::INT AS answered_offers,
      COUNT(mfr.match_id) FILTER (WHERE mfr.match_status = 'declined'::public.match_status)::INT AS declined_offers,
      COUNT(mfr.match_id) FILTER (WHERE mfr.match_status = 'expired'::public.match_status)::INT AS expired_offers,
      COUNT(mfr.match_id) FILTER (WHERE mfr.match_status = 'withdrawn'::public.match_status)::INT AS withdrawn_offers,
      COUNT(mfr.match_id) FILTER (WHERE mfr.match_status = 'not_selected'::public.match_status)::INT AS not_selected_offers,
      COUNT(mfr.match_id) FILTER (WHERE mfr.match_status = 'selected'::public.match_status)::INT AS selected_offers,
      CASE
        WHEN COUNT(mfr.match_id) > 0
        THEN ROUND(100.0 * COUNT(mfr.match_id) FILTER (WHERE mfr.first_replied_at IS NOT NULL) / COUNT(mfr.match_id), 1)
        ELSE NULL
      END AS response_rate_pct,
      ROUND(AVG(
        CASE WHEN mfr.first_replied_at IS NOT NULL
          THEN EXTRACT(EPOCH FROM (mfr.first_replied_at - mfr.offered_at)) / 60.0
          ELSE NULL END
      )::NUMERIC, 1) AS avg_first_reply_minutes,
      ROUND((
        pg_catalog.percentile_cont(0.5) WITHIN GROUP (
          ORDER BY CASE WHEN mfr.first_replied_at IS NOT NULL
            THEN EXTRACT(EPOCH FROM (mfr.first_replied_at - mfr.offered_at)) / 60.0
            ELSE NULL END
        )
      )::NUMERIC, 1) AS median_first_reply_minutes,
      COALESCE(MAX(pc.pr_proposals_count), 0)::INT AS pr_proposals_count
    FROM public.partners p
    LEFT JOIN match_first_reply mfr ON mfr.partner_id = p.id
    LEFT JOIN pr_counts pc ON pc.partner_id = p.id
    LEFT JOIN public.countries c ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(p.country_code))
    WHERE (v_target_cc IS NULL OR UPPER(pg_catalog.btrim(p.country_code)) = v_target_cc)
      AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) ~ '^[A-Z]{2}$'
      AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) <> 'ZZ'
      AND COALESCE(c.is_test_country, FALSE) = FALSE
      AND p.is_onboarding_template IS FALSE
      AND COALESCE(p.name, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
      AND (mfr.match_id IS NOT NULL OR pc.pr_proposals_count IS NOT NULL)
    GROUP BY p.id, p.public_code, p.name, UPPER(pg_catalog.btrim(COALESCE(p.country_code, '')))
  )
  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'partner_id', pa.partner_id,
        'public_code', pa.public_code,
        'name', pa.name,
        'country_code', pa.country_code,
        'offers_count', pa.offers_count,
        'unique_inquiries_offered', pa.unique_inquiries_offered,
        'answered_offers', pa.answered_offers,
        'declined_offers', pa.declined_offers,
        'expired_offers', pa.expired_offers,
        'withdrawn_offers', pa.withdrawn_offers,
        'not_selected_offers', pa.not_selected_offers,
        'selected_offers', pa.selected_offers,
        'response_rate_pct', pa.response_rate_pct,
        'avg_first_reply_minutes', pa.avg_first_reply_minutes,
        'median_first_reply_minutes', pa.median_first_reply_minutes,
        'pr_proposals_count', pa.pr_proposals_count
      )
      ORDER BY pa.offers_count DESC, pa.response_rate_pct DESC NULLS LAST, pa.name ASC
    ),
    '[]'::jsonb
  )
  INTO v_partners
  FROM partner_agg pa;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'scope', COALESCE(v_target_cc, 'ALL'),
    'window_days', p_window_days,
    'generated_at', pg_catalog.timezone('utc'::text, pg_catalog.now()),
    'partners', v_partners
  );
END;
$$;

ALTER FUNCTION public.idemo_intelligence_get_partners_performance_secure(TEXT, INT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_intelligence_get_partners_performance_secure(TEXT, INT) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_intelligence_get_partners_performance_secure(TEXT, INT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. RPC: idemo_intelligence_get_countries_performance_secure (CREATOR ONLY)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.idemo_intelligence_get_countries_performance_secure(
  p_window_days INT DEFAULT 30
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_enabled BOOLEAN := FALSE;
  v_since TIMESTAMPTZ := NULL;
  v_today DATE := pg_catalog.timezone('utc'::text, pg_catalog.now())::DATE;
  v_until TIMESTAMPTZ := (pg_catalog.timezone('utc'::text, pg_catalog.now())::DATE + 1)::TIMESTAMP AT TIME ZONE 'UTC';
  v_countries JSONB;
BEGIN
  SELECT COALESCE(LOWER(pg_catalog.btrim(s.value)) = 'true', FALSE)
  INTO v_enabled
  FROM public.system_settings s
  WHERE s.key = 'intelligence_phase1_enabled';

  IF COALESCE(v_enabled, FALSE) IS NOT TRUE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FEATURE_DISABLED', 'message', 'IDEMO Intelligence is currently disabled.');
  END IF;

  IF p_window_days IS NOT NULL AND p_window_days NOT IN (7, 30, 90, 365) THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_WINDOW', 'message', 'Unsupported reporting window.');
  END IF;

  IF v_uid IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
  END IF;
  IF idemo_internal.user_is_creator(v_uid) IS NOT TRUE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Country comparison is restricted to the active Global Creator.');
  END IF;

  IF p_window_days IS NOT NULL THEN
    v_since := (v_today - (p_window_days - 1))::TIMESTAMP AT TIME ZONE 'UTC';
  END IF;

  WITH non_test_countries AS (
    SELECT
      UPPER(pg_catalog.btrim(c.code)) AS country_code,
      c.name_en,
      c.public_launch_status
    FROM public.countries c
    WHERE UPPER(pg_catalog.btrim(c.code)) ~ '^[A-Z]{2}$'
      AND UPPER(pg_catalog.btrim(c.code)) <> 'ZZ'
      AND COALESCE(c.is_test_country, FALSE) = FALSE
  ),
  clean_inquiries AS (
    SELECT
      i.id,
      UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) AS cc,
      i.status,
      i.created_at
    FROM public.inquiries i
    LEFT JOIN public.recommendations r ON r.id = i.recommendation_id
    LEFT JOIN public.service_areas sa ON sa.id = i.service_area_id
    WHERE i.inquiry_domain::TEXT <> 'personal_request'
      AND (v_since IS NULL OR i.created_at >= v_since)
      AND i.created_at < v_until
      AND UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) ~ '^[A-Z]{2}$'
      AND UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) <> 'ZZ'
      AND COALESCE(i.public_reference_code, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|seed|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
      AND COALESCE(i.visitor_notes, '') !~* '(\[smoke[-_ ]?test\]|\[e2e[-_ ]?test\]|synthetic[-_ ]?test|idemo[-_ ]?qa[-_ ]?seed)'
      AND (r.country_code IS NULL OR UPPER(pg_catalog.btrim(r.country_code)) = UPPER(pg_catalog.btrim(i.country_code)))
      AND (sa.country_code IS NULL OR UPPER(pg_catalog.btrim(sa.country_code)) = UPPER(pg_catalog.btrim(i.country_code)))
  ),
  first_reply AS (
    SELECT m.inquiry_id, MIN(pr.created_at) AS first_replied_at
    FROM public.inquiry_matches m
    JOIN clean_inquiries ci ON ci.id = m.inquiry_id
    JOIN public.partners p
      ON p.id = m.partner_id
     AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = ci.cc
     AND p.is_onboarding_template IS FALSE
     AND COALESCE(p.name, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
    JOIN public.partner_responses pr
      ON pr.match_id = m.id
     AND pr.response_type IN (
       'accept_as_requested'::public.response_type,
       'propose_alternative'::public.response_type
     )
    WHERE pr.created_at >= ci.created_at
      AND pr.created_at >= m.offered_at
    GROUP BY m.inquiry_id
  ),
  inquiry_outcomes AS (
    SELECT
      ci.id,
      ci.cc,
      ci.status,
      ci.created_at,
      fr.first_replied_at,
      EXISTS (
        SELECT 1
        FROM public.inquiry_matches m_exp
        JOIN public.partners p_exp
          ON p_exp.id = m_exp.partner_id
         AND UPPER(pg_catalog.btrim(COALESCE(p_exp.country_code, ''))) = ci.cc
         AND p_exp.is_onboarding_template IS FALSE
         AND COALESCE(p_exp.name, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
        WHERE m_exp.inquiry_id = ci.id
          AND m_exp.status = 'expired'::public.match_status
      ) AS has_expired_match,
      EXISTS (
        SELECT 1
        FROM public.inquiry_matches m_act
        JOIN public.partners p_act
          ON p_act.id = m_act.partner_id
         AND UPPER(pg_catalog.btrim(COALESCE(p_act.country_code, ''))) = ci.cc
         AND p_act.is_onboarding_template IS FALSE
         AND COALESCE(p_act.name, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
        WHERE m_act.inquiry_id = ci.id
          AND m_act.status IN ('offered'::public.match_status, 'viewed'::public.match_status)
          AND m_act.expires_at > pg_catalog.now()
      ) AS has_active_offer
    FROM clean_inquiries ci
    LEFT JOIN first_reply fr ON fr.inquiry_id = ci.id
  ),
  inq_agg AS (
    SELECT
      io.cc,
      COUNT(DISTINCT io.id)::INT AS inquiries_total,
      COUNT(DISTINCT io.id) FILTER (WHERE io.first_replied_at IS NOT NULL)::INT AS answered_count,
      COUNT(DISTINCT io.id) FILTER (
        WHERE io.first_replied_at IS NULL
          AND io.status IN ('new'::public.inquiry_status, 'matching'::public.inquiry_status, 'needs_assistance'::public.inquiry_status)
          AND (NOT io.has_expired_match OR io.has_active_offer)
      )::INT AS awaiting_reply_count,
      COUNT(DISTINCT io.id) FILTER (WHERE io.status = 'canceled'::public.inquiry_status)::INT AS canceled_count,
      COUNT(DISTINCT io.id) FILTER (WHERE io.status = 'closed'::public.inquiry_status)::INT AS closed_count,
      COUNT(DISTINCT io.id) FILTER (
        WHERE io.first_replied_at IS NULL
          AND io.status NOT IN ('canceled'::public.inquiry_status, 'closed'::public.inquiry_status)
          AND io.has_expired_match
          AND NOT io.has_active_offer
      )::INT AS expired_count,
      CASE
        WHEN COUNT(DISTINCT io.id) FILTER (
          WHERE io.first_replied_at IS NOT NULL
             OR io.status NOT IN ('canceled'::public.inquiry_status, 'closed'::public.inquiry_status)
        ) > 0
        THEN ROUND(
          100.0 * COUNT(DISTINCT io.id) FILTER (WHERE io.first_replied_at IS NOT NULL)
          / COUNT(DISTINCT io.id) FILTER (
            WHERE io.first_replied_at IS NOT NULL
               OR io.status NOT IN ('canceled'::public.inquiry_status, 'closed'::public.inquiry_status)
          ),
          1
        )
        ELSE NULL
      END AS response_rate_pct,
      ROUND(AVG(
        CASE WHEN io.first_replied_at IS NOT NULL
          THEN EXTRACT(EPOCH FROM (io.first_replied_at - io.created_at)) / 60.0
          ELSE NULL END
      )::NUMERIC, 1) AS avg_first_reply_minutes,
      ROUND((
        pg_catalog.percentile_cont(0.5) WITHIN GROUP (
          ORDER BY CASE WHEN io.first_replied_at IS NOT NULL
            THEN EXTRACT(EPOCH FROM (io.first_replied_at - io.created_at)) / 60.0
            ELSE NULL END
        )
      )::NUMERIC, 1) AS median_first_reply_minutes
    FROM inquiry_outcomes io
    GROUP BY io.cc
  ),
  pr_agg AS (
    SELECT
      UPPER(pg_catalog.btrim(req.country_code)) AS cc,
      COUNT(DISTINCT req.id)::INT AS personal_requests_total,
      COUNT(DISTINCT req.id) FILTER (
        WHERE EXISTS (
          SELECT 1 FROM public.personal_request_proposals prp
          JOIN public.partners p
            ON p.id = prp.partner_id
           AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = UPPER(pg_catalog.btrim(COALESCE(req.country_code, '')))
           AND p.is_onboarding_template IS FALSE
           AND COALESCE(p.name, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
          WHERE prp.personal_request_id = req.id
            AND prp.response_type IN (
              'accept_as_requested'::public.response_type,
              'propose_alternative'::public.response_type
            )
            AND prp.created_at >= req.created_at
        )
      )::INT AS personal_requests_answered
    FROM public.personal_requests req
    LEFT JOIN public.countries c ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(req.country_code))
    WHERE (v_since IS NULL OR req.created_at >= v_since)
      AND req.created_at < v_until
      AND UPPER(pg_catalog.btrim(COALESCE(req.country_code, ''))) ~ '^[A-Z]{2}$'
      AND UPPER(pg_catalog.btrim(COALESCE(req.country_code, ''))) <> 'ZZ'
      AND COALESCE(c.is_test_country, FALSE) = FALSE
      AND COALESCE(req.public_reference_code, '') !~* '(^|[^a-z0-9])(test|demo|smoke|synth|seed|mock|qa[-_]|e2e|zzz)([^a-z0-9]|$)'
      AND COALESCE(req.description, '') !~* '(\[smoke[-_ ]?test\]|\[e2e[-_ ]?test\]|synthetic[-_ ]?test|idemo[-_ ]?qa[-_ ]?seed)'
    GROUP BY UPPER(pg_catalog.btrim(req.country_code))
  ),
  mismatch_agg AS (
    SELECT
      UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))) AS cc,
      COUNT(DISTINCT i.id)::INT AS country_mismatch_count
    FROM public.inquiries i
    LEFT JOIN public.recommendations r ON r.id = i.recommendation_id
    LEFT JOIN public.service_areas sa ON sa.id = i.service_area_id
    WHERE (v_since IS NULL OR i.created_at >= v_since)
      AND i.created_at < v_until
      AND (
        (r.country_code IS NOT NULL AND UPPER(pg_catalog.btrim(r.country_code)) <> UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))))
        OR (sa.country_code IS NOT NULL AND UPPER(pg_catalog.btrim(sa.country_code)) <> UPPER(pg_catalog.btrim(COALESCE(i.country_code, ''))))
      )
    GROUP BY UPPER(pg_catalog.btrim(COALESCE(i.country_code, '')))
  )
  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'country_code', ntc.country_code,
        'name_en', ntc.name_en,
        'public_launch_status', ntc.public_launch_status,
        'inquiries_total', COALESCE(ia.inquiries_total, 0),
        'answered_count', COALESCE(ia.answered_count, 0),
        'awaiting_reply_count', COALESCE(ia.awaiting_reply_count, 0),
        'canceled_count', COALESCE(ia.canceled_count, 0),
        'closed_count', COALESCE(ia.closed_count, 0),
        'expired_count', COALESCE(ia.expired_count, 0),
        'response_rate_pct', ia.response_rate_pct,
        'avg_first_reply_minutes', ia.avg_first_reply_minutes,
        'median_first_reply_minutes', ia.median_first_reply_minutes,
        'personal_requests_total', COALESCE(pa.personal_requests_total, 0),
        'personal_requests_answered', COALESCE(pa.personal_requests_answered, 0),
        'country_mismatch_count', COALESCE(ma.country_mismatch_count, 0)
      )
      ORDER BY COALESCE(ia.inquiries_total, 0) DESC, ntc.name_en ASC
    ),
    '[]'::jsonb
  )
  INTO v_countries
  FROM non_test_countries ntc
  LEFT JOIN inq_agg ia ON ia.cc = ntc.country_code
  LEFT JOIN pr_agg pa ON pa.cc = ntc.country_code
  LEFT JOIN mismatch_agg ma ON ma.cc = ntc.country_code;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'scope', 'ALL',
    'window_days', p_window_days,
    'generated_at', pg_catalog.timezone('utc'::text, pg_catalog.now()),
    'countries', v_countries
  );
END;
$$;

ALTER FUNCTION public.idemo_intelligence_get_countries_performance_secure(INT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_intelligence_get_countries_performance_secure(INT) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_intelligence_get_countries_performance_secure(INT) TO authenticated;

COMMIT;
