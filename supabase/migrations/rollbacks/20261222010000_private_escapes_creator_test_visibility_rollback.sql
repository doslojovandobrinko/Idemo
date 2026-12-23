-- Rollback for 20261222010000_private_escapes_creator_test_visibility.sql
-- Removes Creator test scoping column and restores previous create_private_escape_inquiry behavior.

DROP INDEX IF EXISTS public.idx_private_escape_offers_creator_test_auth_user_id;

ALTER TABLE public.private_escape_offers
  DROP COLUMN IF EXISTS creator_test_auth_user_id;

-- After reverting column, re-apply 20261221050000_private_escapes_single_approval_workflow.sql create_private_escape_inquiry definition.
