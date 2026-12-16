-- ============================================================================
-- ROLLBACK: 20261216020000_stage2_official_websites_ec009_ec010_stops.sql
-- Removes ONLY the official_url values added by 20261216020000 if unchanged.
-- ============================================================================

BEGIN;

WITH official_links (source_id, official_url) AS (
  VALUES
    ('108', 'https://rekagradac.org'),
    ('76',  'https://www.srbijasume.rs'),
    ('18',  'https://npdjerdap.rs'),
    ('112', 'https://www.vojvodinasume.rs'),
    ('114', 'https://www.vojvodinasume.rs'),
    ('162', 'https://nptara.rs')
)
UPDATE public.recommendations r
   SET metadata = COALESCE(r.metadata, '{}'::jsonb) - 'website'
  FROM official_links ol
 WHERE r.country_code = 'RS'
   AND r.source_id = ol.source_id
   AND r.metadata->>'website' = ol.official_url;

COMMIT;
