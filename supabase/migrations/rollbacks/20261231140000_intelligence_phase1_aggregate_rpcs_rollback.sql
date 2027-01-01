-- ============================================================================
-- IDEMO INTELLIGENCE — PHASE 1 ROLLBACK (DRAFT — NOT APPLIED)
-- Rollback for: 20261231140000_intelligence_phase1_aggregate_rpcs.sql
-- Governance Version: 1.3
--
-- Scope:
--   - Cleanly drops the 4 Phase 1 read-only aggregate RPCs only.
--   - Zero table drops, zero index drops (none were added), zero data changes.
--   - Existing Studio RPCs, RLS policies, inquiry flows, and tables remain untouched.
--   - Optional feature-flag cleanup is intentionally NOT destructive (left to Creator).
-- ============================================================================

BEGIN;

DROP FUNCTION IF EXISTS public.idemo_intelligence_get_countries_performance_secure(INT);
DROP FUNCTION IF EXISTS public.idemo_intelligence_get_partners_performance_secure(TEXT, INT);
DROP FUNCTION IF EXISTS public.idemo_intelligence_get_inquiries_breakdown_secure(TEXT, INT);
DROP FUNCTION IF EXISTS public.idemo_intelligence_get_overview_secure(TEXT, INT);

COMMIT;
