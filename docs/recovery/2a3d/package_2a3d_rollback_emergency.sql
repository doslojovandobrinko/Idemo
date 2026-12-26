-- =============================================================================
-- IDEMO — PACKAGE 2A.3d EMERGENCY ROLLBACK SQL
-- Governance Version: 1.2 (Authoritative)
--
-- Purpose:
--   Cleanly removes ONLY the 7 self-service & private invitation RPCs
--   introduced by Package 2A.3d while preserving all existing countries,
--   service areas, recommendations, collections, team access rows, private
--   invitation records (idemo_internal.studio_country_team_invitations), and
--   all verified 2A.2b / 2A.3a / 2A.3b definitions intact.
-- =============================================================================

BEGIN;

DROP FUNCTION IF EXISTS public.idemo_activate_country_team_invitation_secure(TEXT);
DROP FUNCTION IF EXISTS public.idemo_cancel_country_team_invitation_secure(TEXT, TEXT, UUID);
DROP FUNCTION IF EXISTS public.idemo_record_country_team_invitation_secure(TEXT, TEXT, TEXT, TEXT, UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS public.idemo_get_country_readiness_summary_secure(TEXT);
DROP FUNCTION IF EXISTS public.idemo_list_country_service_areas_secure(TEXT);
DROP FUNCTION IF EXISTS public.idemo_list_country_team_members_secure(TEXT);
DROP FUNCTION IF EXISTS public.idemo_upsert_country_draft_setup_secure(JSONB, JSONB);

COMMIT;
