-- =============================================================================
-- IDEMO SERBIA — TIER 1 & TIER 2 CATALOG DEDUPLICATION (SAFE SOFT-RETIRE)
-- Migration: 20261217030000_serbia_tier1_tier2_deduplication_soft_retire.sql
--
-- Authorizing Human: Creator (office@idemo.group)
-- Governance Version: 1.0 (APPROVED)
--
-- Scope (Strictly Isolated to Serbia / RS):
--   1. Verifies all 17 Canonical Winner recommendations exist and are published
--      (is_published = TRUE) before making any change; aborts atomically if any
--      winner is missing or unpublished.
--   2. Snapshots pre-change state of all 22 redundant Serbia rows and EC-004
--      into a private RLS-locked backup table (public.serbia_dedup_backup_20261217)
--      for 100% byte-exact rollback.
--   3. Soft-retires 22 redundant multi-wave Serbia duplicate records by setting
--      is_published = FALSE and stamping audit metadata (dedupStatus, mergedInto,
--      retiredAt, retiredBy, retiredReason). ZERO rows are hard-deleted so saved
--      itineraries, bookmarks, and historical inquiries remain intact.
--   4. Removes redundant stop 'PKG-007' from EC-004 (which already includes
--      canonical stop '16' Felix Romuliana).
--
-- Protected Invariants:
--   - Principle 29: Every Change Has A Reason (full audit metadata + backup).
--   - Principle 30: Non-destructive soft-retire (is_published = FALSE).
--   - Principle 36: Supabase SSOT updated directly.
--   - Principle 40: Zero image_url mutations on any record.
--   - Zero changes to ME, HR, HU, or any non-target RS record.
-- =============================================================================

BEGIN;

SELECT pg_advisory_xact_lock(2026121703);

ALTER TABLE public.recommendations
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- -----------------------------------------------------------------------------
-- 1. PRE-FLIGHT GUARD: VERIFY ALL 17 CANONICAL WINNERS ARE LIVE IN SERBIA
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_winners CONSTANT TEXT[] := ARRAY[
    'G-03',     -- Kovačica Naïve Art Painter Ateliers (EC-008)
    'G-02',     -- Pirot Kilim Weaving Looms (EC-008)
    '140',      -- Pirot at the Table (Regional Food + Craft Journey)
    'G-01',     -- Zlakusa Hand-Thrown Pottery Ateliers (EC-008)
    '38',       -- Ovčar-Kablar Gorge
    '61',       -- Prolom Banja
    'PKG-024',  -- Vrnjačka Banja Mineral Springs & Thermal Wellness (EC-001)
    '124',      -- Serbia's Art Nouveau North (Subotica) (EC-003)
    '132',      -- Wine Among Stone Cellars (Rajačke Pimnice at Dusk) (EC-008)
    '16',       -- Felix Romuliana (EC-004)
    '62',       -- Carska Bara Wetlands (EC-009)
    '46',       -- Resava Cave
    '48',       -- Lazarev Canyon
    '56',       -- Oplenac & Royal Mausoleum
    '6',        -- Sremski Karlovci
    '12',       -- Banjska Stena Viewpoint
    '141'       -- Breakfast on the Pešter Plateau
  ]::TEXT[];
  v_missing TEXT;
BEGIN
  SELECT string_agg(w, ', ' ORDER BY w)
    INTO v_missing
  FROM unnest(v_winners) AS w
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.recommendations r
    WHERE r.source_id = w
      AND UPPER(COALESCE(NULLIF(BTRIM(r.country_code), ''), 'RS')) = 'RS'
      AND r.is_published = TRUE
  );

  IF v_missing IS NOT NULL THEN
    RAISE EXCEPTION
      'SERBIA DEDUP ABORTED: Canonical winner(s) missing or not published in RS: %',
      v_missing;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 2. PRIVATE RLS-LOCKED BACKUP TABLES (BYTE-EXACT ROLLBACK SUPPORT)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.serbia_dedup_backup_20261217 (
  source_id TEXT PRIMARY KEY,
  country_code VARCHAR(2) NOT NULL CHECK (country_code = 'RS'),
  merged_into TEXT NOT NULL,
  previous_is_published BOOLEAN NOT NULL,
  previous_metadata JSONB,
  backed_up_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.serbia_dedup_backup_20261217 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.serbia_dedup_backup_20261217 FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.serbia_dedup_backup_20261217 TO service_role;

CREATE TABLE IF NOT EXISTS public.serbia_dedup_collection_backup_20261217 (
  collection_id TEXT PRIMARY KEY,
  country_code VARCHAR(2) NOT NULL CHECK (country_code = 'RS'),
  previous_recommendation_ids TEXT[] NOT NULL,
  backed_up_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.serbia_dedup_collection_backup_20261217 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.serbia_dedup_collection_backup_20261217 FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.serbia_dedup_collection_backup_20261217 TO service_role;

-- -----------------------------------------------------------------------------
-- 3. BACKUP & SOFT-RETIRE 22 REDUNDANT SERBIA DUPLICATES
-- -----------------------------------------------------------------------------
WITH retire_map(source_id, merged_into, cluster_name) AS (
  VALUES
    -- Tier 1: 3x duplicate clusters
    ('36',      'G-03',    'Kovačica Naïve Art'),
    ('PKG-028', 'G-03',    'Kovačica Naïve Art'),
    ('67',      'G-02',    'Pirot Kilim Weaving'),
    ('PKG-006', 'G-02',    'Pirot Kilim Weaving'),
    ('52',      '140',     'Pirot Gastronomy'),
    ('8',       'G-01',    'Zlakusa Pottery'),
    ('142',     'G-01',    'Zlakusa Pottery'),
    ('109',     '38',      'Ovčar-Kablar Gorge'),
    ('145',     '38',      'Ovčar-Kablar Gorge'),
    ('147',     '61',      'Prolom Banja'),
    ('PKG-017', '61',      'Prolom Banja / Đavolja Varoš'),
    ('4',       'PKG-024', 'Vrnjačka Banja'),
    ('34',      '124',     'Subotica & Palić'),
    -- Tier 2: 2x duplicate clusters
    ('25',      '132',     'Rajačke Pimnice'),
    ('PKG-007', '16',      'Felix Romuliana'),
    ('113',     '62',      'Carska Bara Wetlands'),
    ('PKG-018', '46',      'Resava Cave'),
    ('103',     '48',      'Lazarev Canyon'),
    ('125',     '56',      'Oplenac & Royal Mausoleum'),
    ('135',     '6',       'Sremski Karlovci'),
    ('75',      '12',      'Banjska Stena Viewpoint'),
    ('G-10',    '141',     'Pešter Plateau')
)
INSERT INTO public.serbia_dedup_backup_20261217 (
  source_id,
  country_code,
  merged_into,
  previous_is_published,
  previous_metadata
)
SELECT
  r.source_id,
  'RS',
  m.merged_into,
  r.is_published,
  r.metadata
FROM public.recommendations r
JOIN retire_map m ON m.source_id = r.source_id
WHERE UPPER(COALESCE(NULLIF(BTRIM(r.country_code), ''), 'RS')) = 'RS'
ON CONFLICT (source_id) DO NOTHING;

WITH retire_map(source_id, merged_into, cluster_name) AS (
  VALUES
    ('36',      'G-03',    'Kovačica Naïve Art'),
    ('PKG-028', 'G-03',    'Kovačica Naïve Art'),
    ('67',      'G-02',    'Pirot Kilim Weaving'),
    ('PKG-006', 'G-02',    'Pirot Kilim Weaving'),
    ('52',      '140',     'Pirot Gastronomy'),
    ('8',       'G-01',    'Zlakusa Pottery'),
    ('142',     'G-01',    'Zlakusa Pottery'),
    ('109',     '38',      'Ovčar-Kablar Gorge'),
    ('145',     '38',      'Ovčar-Kablar Gorge'),
    ('147',     '61',      'Prolom Banja'),
    ('PKG-017', '61',      'Prolom Banja / Đavolja Varoš'),
    ('4',       'PKG-024', 'Vrnjačka Banja'),
    ('34',      '124',     'Subotica & Palić'),
    ('25',      '132',     'Rajačke Pimnice'),
    ('PKG-007', '16',      'Felix Romuliana'),
    ('113',     '62',      'Carska Bara Wetlands'),
    ('PKG-018', '46',      'Resava Cave'),
    ('103',     '48',      'Lazarev Canyon'),
    ('125',     '56',      'Oplenac & Royal Mausoleum'),
    ('135',     '6',       'Sremski Karlovci'),
    ('75',      '12',      'Banjska Stena Viewpoint'),
    ('G-10',    '141',     'Pešter Plateau')
)
UPDATE public.recommendations r
SET
  is_published = FALSE,
  metadata = COALESCE(r.metadata, '{}'::jsonb) || jsonb_build_object(
    'dedupStatus', 'SOFT_RETIRED_DUPLICATE',
    'mergedInto', m.merged_into,
    'dedupCluster', m.cluster_name,
    'retiredAt', '2026-12-17',
    'retiredBy', 'Creator (office@idemo.group)',
    'retiredReason', 'Serbia Tier 1 & Tier 2 catalog deduplication (non-destructive soft-retire)'
  )
FROM retire_map m
WHERE r.source_id = m.source_id
  AND UPPER(COALESCE(NULLIF(BTRIM(r.country_code), ''), 'RS')) = 'RS';

-- -----------------------------------------------------------------------------
-- 4. CLEAN DUPLICATE STOP 'PKG-007' OUT OF EC-004 (STOP '16' REMAINS LIVE)
-- -----------------------------------------------------------------------------
INSERT INTO public.serbia_dedup_collection_backup_20261217 (
  collection_id,
  country_code,
  previous_recommendation_ids
)
SELECT
  ec.id,
  'RS',
  ec.recommendation_ids
FROM public.editorial_collections ec
WHERE ec.id = 'EC-004'
  AND UPPER(COALESCE(NULLIF(BTRIM(ec.country_code), ''), 'RS')) = 'RS'
ON CONFLICT (collection_id) DO NOTHING;

UPDATE public.editorial_collections
SET
  recommendation_ids = array_remove(recommendation_ids, 'PKG-007'),
  updated_at = timezone('utc'::text, now())
WHERE id = 'EC-004'
  AND UPPER(COALESCE(NULLIF(BTRIM(country_code), ''), 'RS')) = 'RS'
  AND 'PKG-007' = ANY(recommendation_ids)
  AND '16' = ANY(recommendation_ids);

COMMIT;

-- =============================================================================
-- POST-RUN VERIFICATION QUERY (Run read-only after executing migration):
--
-- SELECT source_id, title_en, is_published, metadata->>'mergedInto' AS merged_into
-- FROM public.recommendations
-- WHERE UPPER(COALESCE(NULLIF(BTRIM(country_code), ''), 'RS')) = 'RS'
--   AND source_id IN (
--     '36','PKG-028','67','PKG-006','52','8','142','109','145','147','PKG-017',
--     '4','34','25','PKG-007','113','PKG-018','103','125','135','75','G-10'
--   )
-- ORDER BY source_id;
--
-- SELECT id, recommendation_ids
-- FROM public.editorial_collections
-- WHERE id = 'EC-004';
-- =============================================================================
