-- =============================================================================
-- IDEMO Additive Migration: Restore PACKAGE & ASSIGNMENT in partner_proposals
-- =============================================================================
-- Preserves all canonical partner_proposals.proposal_type values so that
-- Partner Package submissions ('PACKAGE'), Assignment requests ('ASSIGNMENT'),
-- New Recommendations ('NEW_RECOMMENDATION'), Made-in-Country entries
-- ('MADE_IN_SERBIA_ENTRY'), and editorial variants never collide.
--
-- Fixes regression introduced by 20261206140000_made_in_serbia_canonical_schema_and_rls.sql
-- which replaced partner_proposals_proposal_type_check without 'PACKAGE' or 'ASSIGNMENT'.
-- =============================================================================

DO $$
DECLARE
  v_constraint_name TEXT;
BEGIN
  IF to_regclass('public.partner_proposals') IS NULL THEN
    RETURN;
  END IF;

  -- Drop any existing CHECK constraint on public.partner_proposals referencing proposal_type
  FOR v_constraint_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.partner_proposals'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%proposal_type%'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.partner_proposals DROP CONSTRAINT IF EXISTS %I',
      v_constraint_name
    );
  END LOOP;

  -- Re-create canonical union CHECK constraint
  ALTER TABLE public.partner_proposals
    ADD CONSTRAINT partner_proposals_proposal_type_check
    CHECK (
      proposal_type IN (
        'ASSIGNMENT',
        'NEW_RECOMMENDATION',
        'PACKAGE',
        'NEW_EXPERIENCE',
        'MODIFICATION',
        'MADE_IN_SERBIA_ENTRY'
      )
    );
END $$;
