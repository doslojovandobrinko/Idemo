-- =============================================================================
-- ROLLBACK: IDEMO MONTENEGRO — PHASE 3 DRAFT EXPANSION & ME-EC-001
-- Target Forward Migration: 20261217010000_montenegro_phase3_draft_expansion_and_collection.sql
--
-- Safety Guarantees:
--   - Removes ME-EC-001 ONLY if still unpublished (is_published = FALSE).
--   - Removes me-durmitor-06..09 and me-ulcinj-06 ONLY if still unpublished
--     (is_published = FALSE) and scoped strictly to country_code = 'ME'.
--   - Restores the 5 existing Montenegro recommendations' exact pre-enrichment
--     editorial text verbatim from public.montenegro_phase3_text_backup_20261217
--     without touching any image_url or publication status.
-- =============================================================================

BEGIN;

SELECT pg_advisory_xact_lock(2026121701);

-- 1. Remove unpublished ME-EC-001 collection & pillar links
DELETE FROM public.editorial_collection_pillars
WHERE collection_id = 'ME-EC-001'
  AND EXISTS (
    SELECT 1
    FROM public.editorial_collections ec
    WHERE ec.id = 'ME-EC-001'
      AND ec.country_code = 'ME'
      AND ec.is_published = FALSE
  );

DELETE FROM public.editorial_collections
WHERE id = 'ME-EC-001'
  AND country_code = 'ME'
  AND is_published = FALSE;

-- 2. Remove the 5 new unpublished Montenegro draft recommendations
DELETE FROM public.recommendations
WHERE country_code = 'ME'
  AND is_published = FALSE
  AND source_id IN (
    'me-durmitor-06',
    'me-durmitor-07',
    'me-durmitor-08',
    'me-durmitor-09',
    'me-ulcinj-06'
  );

-- 3. Restore original editorial text on the 5 enriched existing Montenegro records
UPDATE public.recommendations r
SET
  long_description_en = b.previous_long_description_en,
  long_description_sr = b.previous_long_description_sr,
  insider_tip_en = b.previous_insider_tip_en,
  insider_tip_sr = b.previous_insider_tip_sr,
  translations = b.previous_translations,
  metadata = COALESCE(r.metadata, '{}'::jsonb)
    - 'editorialEnrichmentPhase3'
    - 'editorialEnrichmentApprovedBy'
    - 'macanskaPoljanaIntegrated'
    - 'imageLock'
FROM public.montenegro_phase3_text_backup_20261217 b
WHERE r.source_id = b.source_id
  AND r.country_code = 'ME'
  AND b.country_code = 'ME';

COMMIT;
