-- =============================================================================
-- IDEMO — SERBIA GEOGRAPHICAL SERVICE AREA BACKFILL ROLLBACK
-- Rollback for: supabase/migrations/20261214050000_serbia_geographical_service_area_backfill.sql
--
-- Safety Guarantees:
--   1. Atomic transaction (BEGIN ... COMMIT).
--   2. Restores EXACT original service_area_id recorded by the forward migration:
--        - Rec 5 (Zasavica) -> restored to original sa-belgrade-001
--          ('43ce68cc-5f50-42ba-b3ed-0116adf47b98'), NOT NULL.
--        - The 184 backfilled recommendations -> restored to original NULL.
--   3. Non-overwrite protection for subsequent legitimate editorial edits:
--        - Only reverts rows whose current service_area_id STILL equals the
--          exact applied_service_area_id stamped by migration 20261214050000.
--        - Any recommendation manually edited by Studio curators AFTER the
--          backfill is preserved untouched (only its backfill marker is cleaned).
--   4. Removes ONLY the metadata keys introduced by migration 20261214050000
--      ('geo_backfill_20261214050000', 'geographical_routing_exception',
--       'itinerary_required_service_area_codes'), preserving all other metadata.
--   5. Zero mutations to partners (including UNO1/UNO2), partner_service_areas,
--      recommendation_partner_eligibility, or HR/HU/ME recommendations.
--
-- DO NOT EXECUTE AUTOMATICALLY. Run only upon explicit rollback authorization.
-- =============================================================================

BEGIN;

-- 1. Restore exact original service_area_id ONLY for rows not subsequently edited
UPDATE public.recommendations r
SET
  service_area_id = NULLIF(r.metadata->'geo_backfill_20261214050000'->>'previous_service_area_id', '')::uuid,
  metadata = (COALESCE(r.metadata, '{}'::jsonb)
    - 'geo_backfill_20261214050000'
    - 'geographical_routing_exception'
    - 'itinerary_required_service_area_codes')
WHERE UPPER(COALESCE(r.country_code, 'RS')) = 'RS'
  AND r.metadata ? 'geo_backfill_20261214050000'
  AND r.service_area_id IS NOT DISTINCT FROM
      NULLIF(r.metadata->'geo_backfill_20261214050000'->>'applied_service_area_id', '')::uuid;

-- 2. For any row whose service_area_id was legitimately edited AFTER backfill,
--    preserve the newer editorial service_area_id and clean up only the backfill marker.
UPDATE public.recommendations r
SET
  metadata = (COALESCE(r.metadata, '{}'::jsonb)
    - 'geo_backfill_20261214050000'
    - 'geographical_routing_exception'
    - 'itinerary_required_service_area_codes')
WHERE UPPER(COALESCE(r.country_code, 'RS')) = 'RS'
  AND r.metadata ? 'geo_backfill_20261214050000';

-- 3. Record immutable rollback audit entry
INSERT INTO public.audit_logs (
  actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
) VALUES (
  NULL,
  'admin',
  'SERBIA_GEO_SERVICE_AREA_BACKFILL_ROLLBACK',
  'recommendations',
  '43ce68cc-5f50-42ba-b3ed-0116adf47b98'::uuid,
  'success',
  jsonb_build_object(
    'rolled_back_migration', '20261214050000_serbia_geographical_service_area_backfill',
    'preserved_subsequent_editorial_edits', TRUE
  )
);

COMMIT;
