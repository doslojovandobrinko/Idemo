-- ============================================================================
-- ROLLBACK: 20261216010000_stage2_fishing_hunting_draft_recommendations.sql
-- Removes ONLY the 8 unpublished fishing/hunting heritage draft recommendations
-- (WW-01..WW-04 and FT-01..FT-04) if they are still unpublished drafts.
-- ============================================================================

BEGIN;

DELETE FROM public.recommendations
 WHERE country_code = 'RS'
   AND source_id IN ('WW-01', 'WW-02', 'WW-03', 'WW-04', 'FT-01', 'FT-02', 'FT-03', 'FT-04')
   AND is_published = FALSE;

COMMIT;
