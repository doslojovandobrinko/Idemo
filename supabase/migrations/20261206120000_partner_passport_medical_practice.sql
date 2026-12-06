-- ============================================================================
-- IDEMO Partner Passport Expansion: Optional Medical Practice Credentials
-- Date: 2026-12-06
-- Purpose:
--   1. Add strictly additive, backward-compatible columns to
--      public.partner_profile_content for licensed medical, dental, aesthetic,
--      and corrective clinics onboarding to IDEMO Serbia.
--   2. Preserve Principle 39 (fail-safe verification: unknown/new defaults to
--      'not_applicable' / 'pending_review', never auto-verified).
--   3. Provide a SECURITY DEFINER admin verification RPC restricted strictly
--      to authorized Studio roles (super_admin, editorial_lead, curator).
-- ============================================================================

ALTER TABLE public.partner_profile_content
  ADD COLUMN IF NOT EXISTS medical_credentials JSONB DEFAULT NULL;

ALTER TABLE public.partner_profile_content
  ADD COLUMN IF NOT EXISTS medical_verification_status TEXT NOT NULL DEFAULT 'not_applicable';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'partner_profile_content_medical_verification_status_check'
  ) THEN
    ALTER TABLE public.partner_profile_content
      ADD CONSTRAINT partner_profile_content_medical_verification_status_check
      CHECK (medical_verification_status IN ('not_applicable', 'pending_review', 'verified', 'suspended'));
  END IF;
END $$;

COMMENT ON COLUMN public.partner_profile_content.medical_credentials IS
  'Optional structured clinical credentials (Ministry license, Chamber ID, specialties, accreditations, recovery pace, international readiness) for Medical Tourism partners. Never stores visitor PHI.';

COMMENT ON COLUMN public.partner_profile_content.medical_verification_status IS
  'Human-governed Studio verification state for medical partner credentials (not_applicable | pending_review | verified | suspended). Principle 39 fail-safe.';

CREATE OR REPLACE FUNCTION public.set_partner_medical_verification_secure(
  p_partner_id UUID,
  p_status TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role TEXT;
  v_actor TEXT;
  v_clean_status TEXT;
BEGIN
  v_role := COALESCE(
    auth.jwt() -> 'app_metadata' ->> 'role',
    auth.jwt() ->> 'role',
    ''
  );
  v_actor := COALESCE(auth.jwt() ->> 'email', auth.uid()::TEXT, 'studio_admin');

  IF v_role NOT IN ('super_admin', 'editorial_lead', 'curator', 'service_role') THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'FORBIDDEN',
      'message', 'Authorized IDEMO Studio role required to update medical verification status.'
    );
  END IF;

  v_clean_status := LOWER(TRIM(COALESCE(p_status, '')));
  IF v_clean_status NOT IN ('not_applicable', 'pending_review', 'verified', 'suspended') THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_STATUS',
      'message', 'medical_verification_status must be one of: not_applicable, pending_review, verified, suspended.'
    );
  END IF;

  UPDATE public.partner_profile_content
  SET
    medical_verification_status = v_clean_status,
    review_note = COALESCE(NULLIF(TRIM(p_note), ''), review_note),
    reviewed_by = v_actor,
    reviewed_at = NOW(),
    updated_at = NOW()
  WHERE partner_id = p_partner_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'NOT_FOUND',
      'message', 'Partner profile content record not found.'
    );
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'partner_id', p_partner_id,
    'medical_verification_status', v_clean_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.set_partner_medical_verification_secure(UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_partner_medical_verification_secure(UUID, TEXT, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_partner_medical_verification_secure(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_partner_medical_verification_secure(UUID, TEXT, TEXT) TO service_role;
