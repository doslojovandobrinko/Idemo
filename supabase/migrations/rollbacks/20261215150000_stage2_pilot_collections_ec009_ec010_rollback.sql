-- ============================================================================
-- ROLLBACK: 20261215150000_stage2_pilot_collections_ec009_ec010_rollback.sql
-- Safely removes ONLY unpublished draft collections EC-009 and EC-010.
-- Refuses to delete either collection if it has already been published.
-- Preserves EC-001..EC-008 and all recommendations untouched.
-- ============================================================================

BEGIN;

DO $$
DECLARE
    v_pub_count INTEGER;
BEGIN
    SELECT COUNT(*)
      INTO v_pub_count
      FROM public.editorial_collections
     WHERE id IN ('EC-009', 'EC-010')
       AND is_published = TRUE;

    IF v_pub_count > 0 THEN
        RAISE EXCEPTION 'ROLLBACK ABORTED: EC-009/EC-010 already published (% row(s)). Unpublish explicitly before rollback.', v_pub_count;
    END IF;
END
$$;

DELETE FROM public.editorial_collection_pillars
 WHERE collection_id IN ('EC-009', 'EC-010');

DELETE FROM public.editorial_collections
 WHERE id IN ('EC-009', 'EC-010')
   AND country_code = 'RS'
   AND is_published = FALSE;

COMMIT;
