-- ============================================================================
-- IDEMO STAGE 2 ROLLBACK: UNPUBLISH SIGNATURE COLLECTIONS EC-006..EC-010 (SERBIA)
-- Reverts 20261215160000_stage2_publish_signature_collections_ec006_ec010.sql
-- ============================================================================

BEGIN;

DO $unpublish_ec006_ec010$
DECLARE
  v_targets CONSTANT TEXT[] := ARRAY['EC-006', 'EC-007', 'EC-008', 'EC-009', 'EC-010']::TEXT[];
  v_reverted INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(2026121516);

  UPDATE public.editorial_collections
     SET is_published = FALSE
   WHERE id = ANY(v_targets)
     AND UPPER(BTRIM(country_code)) = 'RS'
     AND is_published = TRUE;

  GET DIAGNOSTICS v_reverted = ROW_COUNT;
  RAISE NOTICE 'IDEMO Signature Collections rollback complete: unpublished=%', v_reverted;
END
$unpublish_ec006_ec010$;

COMMIT;
