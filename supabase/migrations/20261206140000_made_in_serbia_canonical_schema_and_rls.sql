-- ============================================================================
-- IDEMO MADE IN SERBIA V1 — CANONICAL SCHEMA, RLS & SYSTEM SETTINGS
-- Migration: 20261206140000_made_in_serbia_canonical_schema_and_rls.sql
-- Governance: Principles 30, 36, 38, 39, 40, 41
-- Notes:
--   - Additive, reversible canonical schema for Made in Serbia V1-A & V1-B.
--   - Seeds reversible read flag `made_in_serbia_supabase_read = 'false'`
--     and default reply timeout `made_in_serbia_partner_response_timeout = '12 hours'`.
--   - Preserves existing standard/proprietary tour inquiry schema untouched.
-- ============================================================================

BEGIN;

-- 1. System settings for reversible rollout and configurable tasting reply window
INSERT INTO public.system_settings (key, value, description)
VALUES
  (
    'made_in_serbia_supabase_read',
    'false',
    'Reversible kill-switch controlling whether visitor apps read Made in Serbia catalog from Supabase SSOT.'
  ),
  (
    'made_in_serbia_partner_response_timeout',
    '12 hours',
    'Default reply window for scheduled Made in Serbia tasting enquiries (bounded by session request_deadline).'
  )
ON CONFLICT (key) DO NOTHING;

-- 2. Canonical origin / producer records (Studio-owned editorial SSOT)
CREATE TABLE IF NOT EXISTS public.made_in_serbia_producers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  maker_name TEXT,
  maker_verified BOOLEAN NOT NULL DEFAULT FALSE,
  origin_locality TEXT NOT NULL,
  origin_service_area_id UUID REFERENCES public.service_areas(id) ON DELETE SET NULL,
  origin_region_code TEXT NOT NULL CHECK (
    origin_region_code IN ('vojvodina', 'west_serbia', 'belgrade', 'sumadija', 'east_serbia', 'south_serbia')
  ),
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (
    publication_status IN ('draft', 'review', 'approved', 'published', 'archived')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Canonical Made in Serbia products (Studio-owned copy, translations, approved media)
CREATE TABLE IF NOT EXISTS public.made_in_serbia_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  producer_id UUID NOT NULL REFERENCES public.made_in_serbia_producers(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  product_name_en TEXT NOT NULL,
  editorial_lead_en TEXT NOT NULL DEFAULT '',
  editorial_story_en TEXT NOT NULL DEFAULT '',
  translations JSONB NOT NULL DEFAULT '{}'::jsonb,
  hero_image_path TEXT NOT NULL,
  hero_alt_en TEXT NOT NULL DEFAULT '',
  travel_guidance JSONB NOT NULL DEFAULT '[]'::jsonb,
  planner_stop_duration_mins INTEGER NOT NULL DEFAULT 45 CHECK (planner_stop_duration_mins BETWEEN 10 AND 480),
  primary_recommendation_id UUID REFERENCES public.recommendations(id) ON DELETE SET NULL,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (
    publication_status IN ('draft', 'review', 'approved', 'published', 'archived')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Bidirectional links between Made in Serbia products and Explore recommendations
CREATE TABLE IF NOT EXISTS public.made_in_serbia_product_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.made_in_serbia_products(id) ON DELETE CASCADE,
  recommendation_id UUID NOT NULL REFERENCES public.recommendations(id) ON DELETE CASCADE,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, recommendation_id)
);

-- 5. Associate Passport V1 Capabilities (per-partner, per-role, Studio-verified)
-- V1 roles: producer | retail_stockist | tasting_host
CREATE TABLE IF NOT EXISTS public.partner_made_in_serbia_capabilities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('producer', 'retail_stockist', 'tasting_host')),
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  uses_retail_venue BOOLEAN NOT NULL DEFAULT TRUE,
  verification_status TEXT NOT NULL DEFAULT 'draft' CHECK (
    verification_status IN ('draft', 'pending_review', 'verified', 'changes_requested', 'suspended')
  ),
  draft_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  translation_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
  override_visit_policy TEXT CHECK (
    override_visit_policy IS NULL OR override_visit_policy IN ('walk_in', 'appointment_only', 'check_availability')
  ),
  reviewer_note TEXT,
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (partner_id, role)
);

-- 6. Independent Associate–Product–Role verification links
CREATE TABLE IF NOT EXISTS public.partner_made_in_serbia_product_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.made_in_serbia_products(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('producer', 'retail_stockist', 'tasting_host')),
  verification_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (
    verification_status IN ('pending_review', 'verified', 'rejected', 'suspended')
  ),
  curator_locked BOOLEAN NOT NULL DEFAULT FALSE,
  reviewer_note TEXT,
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (partner_id, product_id, role)
);

-- 7. Published scheduled tasting offers (Studio-managed for V1 pilot; host manages availability)
CREATE TABLE IF NOT EXISTS public.made_in_serbia_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.made_in_serbia_products(id) ON DELETE CASCADE,
  partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  product_role_id UUID NOT NULL REFERENCES public.partner_made_in_serbia_product_roles(id) ON DELETE RESTRICT,
  offer_type TEXT NOT NULL DEFAULT 'scheduled_tasting' CHECK (offer_type IN ('scheduled_tasting')),
  host_display_name TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Europe/Belgrade',
  request_deadline TIMESTAMPTZ NOT NULL,
  venue_name TEXT NOT NULL,
  venue_city TEXT NOT NULL,
  venue_address TEXT,
  languages TEXT[] NOT NULL DEFAULT ARRAY['English']::TEXT[],
  indicative_price_display TEXT NOT NULL DEFAULT '',
  inclusions_en TEXT,
  inclusions_translations JSONB NOT NULL DEFAULT '{}'::jsonb,
  min_guests INTEGER NOT NULL DEFAULT 1 CHECK (min_guests >= 1 AND min_guests <= 50),
  max_guests INTEGER NOT NULL DEFAULT 8 CHECK (max_guests >= 1 AND max_guests <= 50),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'published', 'full', 'cancelled', 'suspended', 'expired')
  ),
  cancellation_reason TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mis_offer_window CHECK (ends_at > starts_at AND request_deadline <= starts_at),
  CONSTRAINT chk_mis_offer_guests CHECK (max_guests >= min_guests)
);

-- 8. Extend partner_proposals to accept MADE_IN_SERBIA_ENTRY proposals through existing queue
DO $$
DECLARE
  v_conname TEXT;
BEGIN
  SELECT conname INTO v_conname
  FROM pg_constraint
  WHERE conrelid = 'public.partner_proposals'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%proposal_type%';

  IF v_conname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.partner_proposals DROP CONSTRAINT %I', v_conname);
  END IF;

  ALTER TABLE public.partner_proposals
    ADD CONSTRAINT partner_proposals_proposal_type_check
    CHECK (proposal_type IN ('NEW_EXPERIENCE', 'NEW_RECOMMENDATION', 'MODIFICATION', 'MADE_IN_SERBIA_ENTRY'));
EXCEPTION
  WHEN undefined_table THEN
    NULL;
END $$;

-- 9. Additive domain columns on public.inquiries (preserves tour rows untouched)
ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS inquiry_domain TEXT NOT NULL DEFAULT 'tour';

ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS made_in_serbia_offer_id UUID REFERENCES public.made_in_serbia_offers(id) ON DELETE SET NULL;

ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS party_size INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.inquiries'::regclass
      AND conname = 'inquiries_domain_offer_consistency_chk'
  ) THEN
    ALTER TABLE public.inquiries
      ADD CONSTRAINT inquiries_domain_offer_consistency_chk
      CHECK (
        (inquiry_domain = 'tour' AND made_in_serbia_offer_id IS NULL)
        OR (inquiry_domain = 'made_in_serbia' AND made_in_serbia_offer_id IS NOT NULL)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.inquiries'::regclass
      AND conname = 'inquiries_party_size_range_chk'
  ) THEN
    ALTER TABLE public.inquiries
      ADD CONSTRAINT inquiries_party_size_range_chk
      CHECK (party_size IS NULL OR (party_size >= 1 AND party_size <= 50));
  END IF;
END $$;

-- 10. Indexes for read-heavy public catalog & Concierge offer queries
CREATE INDEX IF NOT EXISTS idx_mis_products_pub
  ON public.made_in_serbia_products (publication_status, producer_id);

CREATE INDEX IF NOT EXISTS idx_mis_prod_recs_product
  ON public.made_in_serbia_product_recommendations (product_id, display_order);

CREATE INDEX IF NOT EXISTS idx_mis_prod_recs_rec
  ON public.made_in_serbia_product_recommendations (recommendation_id);

CREATE INDEX IF NOT EXISTS idx_mis_caps_partner_role
  ON public.partner_made_in_serbia_capabilities (partner_id, role, verification_status);

CREATE INDEX IF NOT EXISTS idx_mis_prod_roles_lookup
  ON public.partner_made_in_serbia_product_roles (product_id, role, verification_status);

CREATE INDEX IF NOT EXISTS idx_mis_offers_public_lookup
  ON public.made_in_serbia_offers (product_id, status, starts_at);

CREATE INDEX IF NOT EXISTS idx_inquiries_mis_offer
  ON public.inquiries (made_in_serbia_offer_id)
  WHERE made_in_serbia_offer_id IS NOT NULL;

-- 11. Row Level Security (Strict fail-safe: no anonymous direct writes; public reads via Edge Function)
ALTER TABLE public.made_in_serbia_producers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.made_in_serbia_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.made_in_serbia_product_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_made_in_serbia_capabilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_made_in_serbia_product_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.made_in_serbia_offers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS mis_producers_public_read ON public.made_in_serbia_producers;
CREATE POLICY mis_producers_public_read
  ON public.made_in_serbia_producers
  FOR SELECT
  USING (publication_status = 'published');

DROP POLICY IF EXISTS mis_products_public_read ON public.made_in_serbia_products;
CREATE POLICY mis_products_public_read
  ON public.made_in_serbia_products
  FOR SELECT
  USING (publication_status = 'published');

DROP POLICY IF EXISTS mis_prod_recs_public_read ON public.made_in_serbia_product_recommendations;
CREATE POLICY mis_prod_recs_public_read
  ON public.made_in_serbia_product_recommendations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.made_in_serbia_products p
      WHERE p.id = product_id AND p.publication_status = 'published'
    )
  );

DROP POLICY IF EXISTS mis_offers_public_read ON public.made_in_serbia_offers;
CREATE POLICY mis_offers_public_read
  ON public.made_in_serbia_offers
  FOR SELECT
  USING (status = 'published' AND request_deadline > NOW());

-- Partner capability & product-role rows contain draft/reviewer data; only service_role reads/writes directly
REVOKE ALL ON public.partner_made_in_serbia_capabilities FROM anon, authenticated;
REVOKE ALL ON public.partner_made_in_serbia_product_roles FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.made_in_serbia_producers FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.made_in_serbia_products FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.made_in_serbia_product_recommendations FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.made_in_serbia_offers FROM anon, authenticated;

-- Explicit table grants for backend Edge Functions running as service_role
GRANT ALL ON public.made_in_serbia_producers TO service_role;
GRANT ALL ON public.made_in_serbia_products TO service_role;
GRANT ALL ON public.made_in_serbia_product_recommendations TO service_role;
GRANT ALL ON public.partner_made_in_serbia_capabilities TO service_role;
GRANT ALL ON public.partner_made_in_serbia_product_roles TO service_role;
GRANT ALL ON public.made_in_serbia_offers TO service_role;
GRANT SELECT ON public.system_settings TO service_role;
GRANT SELECT ON public.recommendations TO service_role;
GRANT SELECT ON public.partners TO service_role;
GRANT SELECT, INSERT ON public.partner_proposals TO service_role;

COMMIT;
