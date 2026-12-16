-- ============================================================================
-- IDEMO STAGE 2 — VERIFIED OFFICIAL WEBSITE ENRICHMENT FOR EC-009 / EC-010 STOPS
-- Migration: 20261216020000_stage2_official_websites_ec009_ec010_stops.sql
--
-- Non-destructive & Idempotent:
--   Populates metadata->>'website' ONLY where currently null/empty for existing
--   published Serbian stops in EC-009 (Wild Waters) & EC-010 (Forest Traditions),
--   using verified official Serbian managing-authority websites.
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
   SET metadata = jsonb_set(
         COALESCE(r.metadata, '{}'::jsonb),
         '{website}',
         to_jsonb(ol.official_url),
         TRUE
       )
  FROM official_links ol
 WHERE r.country_code = 'RS'
   AND r.source_id = ol.source_id
   AND COALESCE(NULLIF(trim(r.metadata->>'website'), ''), '') = '';

COMMIT;
