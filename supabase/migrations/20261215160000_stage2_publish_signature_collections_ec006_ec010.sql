-- ============================================================================
-- IDEMO STAGE 2 PUBLICATION: SIGNATURE COLLECTIONS EC-006..EC-010 (SERBIA)
-- Migration: 20261215160000_stage2_publish_signature_collections_ec006_ec010.sql
--
-- Creator Gate 5 Publication Authorization:
--   Publishes EC-006 (Sacred Serbia), EC-007 (Wild Herbs & Honey),
--   EC-008 (Behind Closed Doors), EC-009 (Wild Waters), and
--   EC-010 (Forest Traditions) as live visitor-visible RS collections.
--
-- Safeguards:
--   - Atomic (BEGIN ... COMMIT), pg_advisory_xact_lock(2026121516).
--   - Explicit RS isolation: UPPER(BTRIM(country_code)) = 'RS'.
--   - Precondition verifies all 5 collections exist, have all 7 languages
--     (en, sr, hu, de, es, ru, zh), and have active pillar mappings.
--   - Idempotent: re-running when already published performs 0 updates.
--   - Reversible via 20261215160000_stage2_publish_signature_collections_ec006_ec010_rollback.sql.
-- ============================================================================

BEGIN;

DO $publish_ec006_ec010$
DECLARE
  v_targets CONSTANT TEXT[] := ARRAY['EC-006', 'EC-007', 'EC-008', 'EC-009', 'EC-010']::TEXT[];
  v_missing TEXT[];
  v_incomplete_langs TEXT[];
  v_missing_pillars TEXT[];
  v_updated INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(2026121516);

  -- 1. Verify all 5 explicit-RS collections exist
  SELECT ARRAY_AGG(tid ORDER BY tid)
    INTO v_missing
    FROM UNNEST(v_targets) AS tid
   WHERE NOT EXISTS (
     SELECT 1
       FROM public.editorial_collections c
      WHERE c.id = tid
        AND UPPER(BTRIM(c.country_code)) = 'RS'
   );

  IF COALESCE(array_length(v_missing, 1), 0) > 0 THEN
    RAISE EXCEPTION 'PUBLICATION ABORTED: Missing RS collections: %', v_missing;
  END IF;

  -- 2. Verify all 7 required languages exist on every collection
  SELECT ARRAY_AGG(c.id ORDER BY c.id)
    INTO v_incomplete_langs
    FROM public.editorial_collections c
   WHERE c.id = ANY(v_targets)
     AND UPPER(BTRIM(c.country_code)) = 'RS'
     AND NOT (
       c.translations ?& ARRAY['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh']
     );

  IF COALESCE(array_length(v_incomplete_langs, 1), 0) > 0 THEN
    RAISE EXCEPTION 'PUBLICATION ABORTED: Incomplete 7-language translations on: %', v_incomplete_langs;
  END IF;

  -- 3. Verify pillar mappings exist for every collection
  SELECT ARRAY_AGG(tid ORDER BY tid)
    INTO v_missing_pillars
    FROM UNNEST(v_targets) AS tid
   WHERE NOT EXISTS (
     SELECT 1
       FROM public.editorial_collection_pillars p
      WHERE p.collection_id = tid
   );

  IF COALESCE(array_length(v_missing_pillars, 1), 0) > 0 THEN
    RAISE EXCEPTION 'PUBLICATION ABORTED: Missing pillar mappings on: %', v_missing_pillars;
  END IF;

  -- 4. Publish atomically (idempotent)
  UPDATE public.editorial_collections
     SET is_published = TRUE
   WHERE id = ANY(v_targets)
     AND UPPER(BTRIM(country_code)) = 'RS'
     AND is_published = FALSE;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RAISE NOTICE 'IDEMO Signature Collections publication complete: newly_published=%', v_updated;
END
$publish_ec006_ec010$;

COMMIT;
