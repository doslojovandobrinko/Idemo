-- ============================================================================
-- IDEMO STAGE 2 — PUBLISH & ATTACH DEDICATED FISHING/HUNTING HERITAGE STOPS
-- Migration: 20261216030000_stage2_publish_and_attach_fishing_hunting_recs.sql
--
-- Creator Authorization: Explicitly approved ("approved all") on 2026-12-16.
-- Preconditions:
--   Requires 20261216010000_stage2_fishing_hunting_draft_recommendations.sql
--   to have been executed first.
--
-- Scope:
--   1. Publishes WW-01..WW-04 and FT-01..FT-04 (country_code = 'RS').
--   2. Attaches them alongside non-duplicating complementary stops in:
--        - EC-009 (wild-waters):       WW-01, WW-02, WW-03, WW-04, 157, 18, 62
--        - EC-010 (forest-traditions): FT-01, FT-02, FT-03, FT-04, 112, 162, 32, 160
--   3. Preserves EC-001..EC-008 completely untouched.
-- ============================================================================

BEGIN;

-- Precondition: Verify all 8 heritage recommendations & complementary stops exist
DO $$
DECLARE
    v_missing TEXT[];
BEGIN
    SELECT ARRAY_AGG(req_id ORDER BY req_id)
      INTO v_missing
      FROM UNNEST(ARRAY[
        'WW-01', 'WW-02', 'WW-03', 'WW-04',
        'FT-01', 'FT-02', 'FT-03', 'FT-04',
        '157', '18', '62', '112', '162', '32', '160'
      ]) AS req_id
     WHERE NOT EXISTS (
         SELECT 1
           FROM public.recommendations r
          WHERE r.source_id = req_id
            AND r.country_code = 'RS'
     );

    IF v_missing IS NOT NULL AND array_length(v_missing, 1) > 0 THEN
        RAISE EXCEPTION 'PUBLISH ABORTED: Missing RS recommendations (run 20261216010000 first): %', v_missing;
    END IF;
END
$$;

-- 1. Publish the 8 Creator-approved heritage recommendations
UPDATE public.recommendations
   SET is_published = TRUE
 WHERE country_code = 'RS'
   AND source_id IN ('WW-01', 'WW-02', 'WW-03', 'WW-04', 'FT-01', 'FT-02', 'FT-03', 'FT-04');

-- 2. Attach dedicated Wild Waters stops + complementary river/wetland hospitality stops
UPDATE public.editorial_collections
   SET recommendation_ids = ARRAY['WW-01', 'WW-02', 'WW-03', 'WW-04', '157', '18', '62'],
       updated_at = timezone('utc'::text, now())
 WHERE id = 'EC-009'
   AND country_code = 'RS';

-- 3. Attach dedicated Forest Traditions stops + complementary forest/gastronomy stops
UPDATE public.editorial_collections
   SET recommendation_ids = ARRAY['FT-01', 'FT-02', 'FT-03', 'FT-04', '112', '162', '32', '160'],
       updated_at = timezone('utc'::text, now())
 WHERE id = 'EC-010'
   AND country_code = 'RS';

COMMIT;
