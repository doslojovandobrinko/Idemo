-- ============================================================================
-- ROLLBACK: 20261216030000_stage2_publish_and_attach_fishing_hunting_recs.sql
-- Restores EC-009 and EC-010 original stop arrays and reverts WW-01..WW-04 and
-- FT-01..FT-04 back to unpublished drafts (is_published = FALSE).
-- ============================================================================

BEGIN;

UPDATE public.editorial_collections
   SET recommendation_ids = ARRAY['108', '76', '157', '18', '62'],
       updated_at = timezone('utc'::text, now())
 WHERE id = 'EC-009'
   AND country_code = 'RS';

UPDATE public.editorial_collections
   SET recommendation_ids = ARRAY['114', '112', '162', '32', '160'],
       updated_at = timezone('utc'::text, now())
 WHERE id = 'EC-010'
   AND country_code = 'RS';

UPDATE public.recommendations
   SET is_published = FALSE
 WHERE country_code = 'RS'
   AND source_id IN ('WW-01', 'WW-02', 'WW-03', 'WW-04', 'FT-01', 'FT-02', 'FT-03', 'FT-04');

COMMIT;
