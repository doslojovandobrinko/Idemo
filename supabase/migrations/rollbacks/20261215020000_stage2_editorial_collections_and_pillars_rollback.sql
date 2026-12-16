-- ============================================================================
-- IDEMO ORIGINAL STAGE 2: GUARDED NON-DESTRUCTIVE ROLLBACK PROCEDURE
-- Target Migration: 20261215020000_stage2_editorial_collections_and_pillars.sql
--
-- PREFERRED ROLLBACK STRATEGY (ZERO DATA LOSS):
--   Revert the frontend bundle only and leave the three additive tables
--   (editorial_pillars, editorial_collections, editorial_collection_pillars)
--   safely dormant in PostgreSQL. No existing tables or live workflows are
--   modified by these tables.
--
-- OPTIONAL DATABASE TEARDOWN (SEPARATELY GUARDED):
--   Execute this script ONLY when you explicitly intend to remove the Stage 2
--   tables AND no post-seed editorial content exists. The preflight guard below
--   AUTOMATICALLY ABORTS (RAISE EXCEPTION) if:
--     1. Any non-seed collection or pillar row exists, OR
--     2. Any seeded collection or pillar was modified after initial seeding, OR
--     3. Any pilot draft (EC-006, EC-007, EC-008) was promoted to published.
-- ============================================================================

BEGIN;

DO $$
DECLARE
    v_non_seed_collections INTEGER := 0;
    v_modified_collections INTEGER := 0;
    v_published_pilots     INTEGER := 0;
    v_non_seed_pillars     INTEGER := 0;
    v_modified_pillars     INTEGER := 0;
BEGIN
    IF to_regclass('public.editorial_collections') IS NOT NULL THEN
        SELECT COUNT(*) INTO v_non_seed_collections
        FROM public.editorial_collections
        WHERE id NOT IN (
            'EC-001', 'EC-002', 'EC-003', 'EC-004',
            'EC-005', 'EC-006', 'EC-007', 'EC-008'
        );

        SELECT COUNT(*) INTO v_modified_collections
        FROM public.editorial_collections
        WHERE updated_at > created_at + INTERVAL '5 seconds';

        SELECT COUNT(*) INTO v_published_pilots
        FROM public.editorial_collections
        WHERE id IN ('EC-006', 'EC-007', 'EC-008')
          AND is_published = TRUE;
    END IF;

    IF to_regclass('public.editorial_pillars') IS NOT NULL THEN
        SELECT COUNT(*) INTO v_non_seed_pillars
        FROM public.editorial_pillars
        WHERE code NOT IN ('roots', 'nature_wellbeing', 'craft_table');

        SELECT COUNT(*) INTO v_modified_pillars
        FROM public.editorial_pillars
        WHERE updated_at > created_at + INTERVAL '5 seconds';
    END IF;

    IF v_non_seed_collections > 0
       OR v_modified_collections > 0
       OR v_published_pilots > 0
       OR v_non_seed_pillars > 0
       OR v_modified_pillars > 0 THEN
        RAISE EXCEPTION
            'ABORTED STAGE 2 TEARDOWN TO PROTECT EDITORIAL DATA: non_seed_collections=%, modified_collections=%, published_pilots=%, non_seed_pillars=%, modified_pillars=%. Use frontend-only rollback and keep tables dormant, or archive/export editorial records explicitly first.',
            v_non_seed_collections,
            v_modified_collections,
            v_published_pilots,
            v_non_seed_pillars,
            v_modified_pillars;
    END IF;
END;
$$;

DROP TABLE IF EXISTS public.editorial_collection_pillars;
DROP TABLE IF EXISTS public.editorial_collections;
DROP TABLE IF EXISTS public.editorial_pillars;

DROP FUNCTION IF EXISTS public.idemo_user_can_manage_country_editorial(TEXT);
DROP FUNCTION IF EXISTS public.idemo_user_can_preview_country_editorial(TEXT);
DROP FUNCTION IF EXISTS public.idemo_touch_editorial_updated_at();

COMMIT;
