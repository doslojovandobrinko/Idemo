-- =============================================================================
-- IDEMO Additive Migration: Promote Montenegro (ME), Croatia (HR), and Hungary (HU) to LIVE
-- =============================================================================
-- Executed per Creator's explicit directive to make all 4 IDEMO countries
-- (Serbia RS, Montenegro ME, Croatia HR, Hungary HU) LIVE in Studio & public registry.
-- =============================================================================

UPDATE public.countries
SET
  public_launch_status = 'LIVE',
  updated_at = NOW()
WHERE code IN ('RS', 'ME', 'HR', 'HU')
  AND public_launch_status IS DISTINCT FROM 'LIVE';
