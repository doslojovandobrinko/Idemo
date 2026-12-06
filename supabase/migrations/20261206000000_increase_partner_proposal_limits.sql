-- IDEMO PARTNER RECOMMENDATION PROPOSAL LIMITS & MEDIA FIREWALL ALIGNMENT
-- Migration: 20261206000000_increase_partner_proposal_limits.sql
-- Compliance: SECURITY_MODEL.md (RLS, SET search_path = '', REVOKE/GRANT), EDITORIAL_PUBLISHING_POLICY.md (Principle 40 Human-Only Media, Draft-First Invariant)
-- Description:
--   1. Increases submit_partner_recommendation_proposal_secure JSONB payload cap from 256KB (262144) to 4MB (4194304)
--      so high-resolution partner photos and multi-photo package proposals never fail size validation.
--   2. Increases rolling 24-hour partner submission rate limit from 10 to 50 proposals per partner.
--   3. Increases editorial field caps (description up to 10,000 chars, rationale up to 4,000 chars, title/location up to 300 chars).
--   4. Preserves XSS & credential leakage firewall on textual fields and adds strict image URI scheme validation
--      (allowing https/http/relative/recommendation-media/raster data:image URIs while blocking SVG/javascript injection).

CREATE OR REPLACE FUNCTION public.submit_partner_recommendation_proposal_secure(
  p_partner_id UUID,
  p_proposal_type VARCHAR(50),
  p_proposed_payload JSONB,
  p_rationale TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
  v_type TEXT;
  v_title TEXT;
  v_description TEXT;
  v_category TEXT;
  v_location TEXT;
  v_text_payload_str TEXT;
  v_img_val TEXT;
  v_recent_count INTEGER;
  v_clean_rationale TEXT;
  v_proposal_id UUID;
BEGIN
  IF p_partner_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Valid server-verified partner identity is required.');
  END IF;

  -- Verify partner exists and is not suspended/retired
  SELECT id, name, public_code, status::text AS status
  INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_FOUND', 'message', 'Authenticated partner record not found.');
  END IF;

  IF LOWER(COALESCE(v_partner.status, '')) IN ('suspended', 'retired', 'rejected') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_ELIGIBLE', 'message', 'Suspended or retired partners cannot submit new recommendation proposals.');
  END IF;

  v_type := UPPER(pg_catalog.btrim(COALESCE(p_proposal_type, 'NEW_RECOMMENDATION')));
  IF v_type NOT IN ('NEW_RECOMMENDATION', 'PACKAGE') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_PROPOSAL_TYPE', 'message', 'Proposal type must be NEW_RECOMMENDATION or PACKAGE.');
  END IF;

  -- Rolling 24-hour rate limit (max 50 submissions per partner)
  SELECT COUNT(*) INTO v_recent_count
  FROM public.partner_proposals
  WHERE partner_id = p_partner_id
    AND origin = 'PARTNER_SUBMISSION'
    AND created_at >= timezone('utc'::text, now()) - INTERVAL '24 hours';

  IF v_recent_count >= 50 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'RATE_LIMIT_EXCEEDED', 'message', 'Daily submission limit reached (50 proposals per 24 hours).');
  END IF;

  IF p_proposed_payload IS NULL OR jsonb_typeof(p_proposed_payload) <> 'object' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Proposed recommendation payload must be a JSON object.');
  END IF;

  -- Size cap (4 MB = 4194304 bytes) to support high-resolution partner photos and multi-photo packages
  IF pg_catalog.pg_column_size(p_proposed_payload) > 4194304 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Proposal payload exceeds maximum allowed size of 4MB.');
  END IF;

  -- Security firewall against XSS and credential leakage across all non-media textual fields
  v_text_payload_str := (p_proposed_payload - 'imageUrl' - 'images' - 'collageImageUrl')::text || ' ' || COALESCE(p_rationale, '');
  IF v_text_payload_str ILIKE '%<script%'
     OR v_text_payload_str ILIKE '%javascript:%'
     OR v_text_payload_str ILIKE '%Bearer %'
     OR v_text_payload_str ILIKE '%sk_live_%'
     OR v_text_payload_str ILIKE '%AIzaSy%'
     OR v_text_payload_str ILIKE '%BEGIN PRIVATE KEY%' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Proposal contains forbidden script or credential patterns.');
  END IF;

  -- Strict image URI firewall: allow https/http/relative/recommendation-media/raster data:image URIs only (never SVG or javascript:)
  FOR v_img_val IN
    SELECT val FROM (
      SELECT p_proposed_payload ->> 'imageUrl' AS val
      UNION ALL
      SELECT p_proposed_payload ->> 'collageImageUrl' AS val
      UNION ALL
      SELECT elem
      FROM jsonb_array_elements_text(
        CASE
          WHEN jsonb_typeof(p_proposed_payload -> 'images') = 'array' THEN p_proposed_payload -> 'images'
          ELSE '[]'::jsonb
        END
      ) AS elem
    ) imgs
    WHERE val IS NOT NULL AND pg_catalog.btrim(val) <> ''
  LOOP
    v_img_val := pg_catalog.btrim(v_img_val);
    IF v_img_val ILIKE '%<script%'
       OR v_img_val ILIKE 'javascript:%'
       OR v_img_val ILIKE 'data:image/svg%'
       OR NOT (
         v_img_val ~* '^https?://'
         OR v_img_val ~ '^/'
         OR v_img_val ~ '^recommendation-media/'
         OR v_img_val ~* '^data:image/(jpeg|jpg|png|webp);base64,[a-z0-9+/=\s]+$'
       ) THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Attached image reference uses an unsupported or unsafe format.');
    END IF;
  END LOOP;

  v_title := pg_catalog.btrim(COALESCE(p_proposed_payload ->> 'title', ''));
  v_description := pg_catalog.btrim(COALESCE(p_proposed_payload ->> 'description', ''));
  v_category := pg_catalog.btrim(COALESCE(p_proposed_payload ->> 'category', 'Nature'));
  v_location := pg_catalog.btrim(COALESCE(p_proposed_payload ->> 'location', 'Serbia'));

  IF LENGTH(v_title) < 3 OR LENGTH(v_title) > 300 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Title must be between 3 and 300 characters.');
  END IF;

  IF LENGTH(v_description) < 10 OR LENGTH(v_description) > 10000 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Description must be between 10 and 10000 characters.');
  END IF;

  IF LENGTH(v_location) > 300 OR LENGTH(v_category) > 120 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Category or location exceeds maximum allowed length.');
  END IF;

  v_clean_rationale := pg_catalog.btrim(COALESCE(p_rationale, v_description));
  IF LENGTH(v_clean_rationale) > 4000 THEN
    v_clean_rationale := LEFT(v_clean_rationale, 4000);
  END IF;

  INSERT INTO public.partner_proposals (
    proposal_type,
    partner_id,
    recommendation_id,
    proposed_rec_payload,
    rationale,
    origin,
    review_state,
    revision,
    curator_locked
  ) VALUES (
    v_type,
    p_partner_id,
    NULL,
    p_proposed_payload,
    v_clean_rationale,
    'PARTNER_SUBMISSION',
    'pending_review',
    1,
    FALSE
  )
  RETURNING id INTO v_proposal_id;

  INSERT INTO public.proposal_revision_history (
    proposal_id,
    revision,
    previous_state,
    new_state,
    changed_by,
    payload_snapshot
  ) VALUES (
    v_proposal_id,
    1,
    'none',
    'pending_review',
    'partner:' || p_partner_id::text,
    jsonb_build_object(
      'proposal_type', v_type,
      'partner_id', p_partner_id,
      'partner_code', v_partner.public_code,
      'partner_name', v_partner.name,
      'proposed_rec_payload', p_proposed_payload,
      'rationale', v_clean_rationale
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'proposal_id', v_proposal_id,
    'review_state', 'pending_review',
    'revision', 1,
    'partner_code', v_partner.public_code,
    'partner_name', v_partner.name,
    'message', 'Proposal saved to Supabase and queued for IDEMO Editorial Review.'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_partner_recommendation_proposal_secure(UUID, VARCHAR, JSONB, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_partner_recommendation_proposal_secure(UUID, VARCHAR, JSONB, TEXT) TO service_role;
