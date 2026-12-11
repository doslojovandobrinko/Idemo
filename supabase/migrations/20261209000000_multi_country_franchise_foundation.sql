-- =============================================================================
-- IDEMO GROUP — MULTI-COUNTRY & FRANCHISE PLATFORM FOUNDATION (STEP 1)
-- Migration: 20261209000000_multi_country_franchise_foundation.sql
--
-- Governance Compliance:
--   - Principle 26 (Core Engine Architecture Freeze — additive extension only)
--   - Principle 30 (Everything Is Draft Until Published — ME starts STUDIO_DRAFT)
--   - Principle 36 (Single Source of Truth in Supabase)
--   - 100% backward-compatible with live IDEMO Serbia (all existing rows default
--     to country_code = 'RS', zero destructive DDL).
-- =============================================================================

-- 1. Authoritative Countries Registry (IDEMO Group Holding Level)
CREATE TABLE IF NOT EXISTS public.countries (
    code VARCHAR(8) PRIMARY KEY, -- ISO-2 uppercase: 'RS', 'ME', 'HR'
    slug VARCHAR(40) UNIQUE NOT NULL, -- 'serbia', 'montenegro', 'croatia'
    name_en VARCHAR(120) NOT NULL,
    name_local VARCHAR(120) NOT NULL,
    currency_code VARCHAR(8) NOT NULL DEFAULT 'EUR',
    phone_prefix VARCHAR(12) NOT NULL DEFAULT '+381',
    default_locale VARCHAR(10) NOT NULL DEFAULT 'en',
    public_launch_status VARCHAR(24) NOT NULL DEFAULT 'STUDIO_DRAFT'
        CHECK (public_launch_status IN ('LIVE', 'STUDIO_DRAFT', 'PLANNED', 'SUSPENDED')),
    -- Master IDEMO Group release gate: if FALSE, local franchise operators can
    -- only submit drafts and IDEMO Group (super_admin) holds final Publish authority.
    allow_franchise_direct_publish BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);

INSERT INTO public.countries (
    code, slug, name_en, name_local, currency_code, phone_prefix,
    default_locale, public_launch_status, allow_franchise_direct_publish
) VALUES
    ('RS', 'serbia', 'Serbia', 'Srbija', 'RSD', '+381', 'en', 'LIVE', TRUE),
    ('ME', 'montenegro', 'Montenegro', 'Crna Gora', 'EUR', '+382', 'en', 'STUDIO_DRAFT', FALSE),
    ('HR', 'croatia', 'Croatia', 'Hrvatska', 'EUR', '+385', 'en', 'PLANNED', FALSE)
ON CONFLICT (code) DO NOTHING;

-- 2. Additive country_code Column Across Core Tables (Existing Serbia Rows = 'RS')
DO $$
DECLARE
    tbl TEXT;
    target_tables TEXT[] := ARRAY[
        'service_areas',
        'recommendations',
        'partners',
        'partner_proposals',
        'inquiries',
        'editorial_collections',
        'agent_007_resource_telemetry'
    ];
BEGIN
    FOREACH tbl IN ARRAY target_tables LOOP
        IF EXISTS (
            SELECT 1
            FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = tbl
        ) THEN
            IF NOT EXISTS (
                SELECT 1
                FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND table_name = tbl
                  AND column_name = 'country_code'
            ) THEN
                EXECUTE format(
                    'ALTER TABLE public.%I ADD COLUMN country_code VARCHAR(8) NOT NULL DEFAULT ''RS'' REFERENCES public.countries(code) ON UPDATE CASCADE;',
                    tbl
                );
            END IF;

            EXECUTE format(
                'CREATE INDEX IF NOT EXISTS %I ON public.%I (country_code);',
                'idx_' || tbl || '_country_code',
                tbl
            );
        END IF;
    END LOOP;
END $$;

-- 3. Seed Montenegro Canonical Service Areas (country_code = 'ME')
INSERT INTO public.service_areas (name_en, name_sr, country_code)
VALUES
    ('Boka Bay & Kotor', 'Boka Kotorska i Kotor', 'ME'),
    ('Budva & Coastal Riviera', 'Budva i Primorje', 'ME'),
    ('Lovćen & Cetinje', 'Lovćen i Cetinje', 'ME'),
    ('Durmitor & Tara North', 'Durmitor i kanjon Tare', 'ME'),
    ('Skadar Lake & Podgorica', 'Skadarsko jezero i Podgorica', 'ME'),
    ('Ulcinj & Bar Coast', 'Ulcinj i Bar', 'ME')
ON CONFLICT (name_en) DO UPDATE
    SET country_code = 'ME'
    WHERE public.service_areas.country_code IS NULL OR public.service_areas.country_code = 'ME';

-- 4. Franchise / Country-Scoped Studio Access Table
CREATE TABLE IF NOT EXISTS public.studio_country_access (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code) ON DELETE CASCADE,
    assigned_role VARCHAR(40) NOT NULL
        CHECK (assigned_role IN ('editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager')),
    -- Optional per-operator release grant; still bounded by countries.allow_franchise_direct_publish
    can_publish_public BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    granted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE (auth_user_id, country_code)
);

CREATE INDEX IF NOT EXISTS idx_studio_country_access_user
    ON public.studio_country_access (auth_user_id)
    WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_studio_country_access_country
    ON public.studio_country_access (country_code)
    WHERE is_active = TRUE;

-- 5. Authoritative IDEMO Group RBAC & Country Scope Helpers
CREATE OR REPLACE FUNCTION public.idemo_is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
    SELECT COALESCE(
        (auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin',
        FALSE
    );
$$;

CREATE OR REPLACE FUNCTION public.idemo_user_has_country_access(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
    SELECT
        public.idemo_is_super_admin()
        OR EXISTS (
            SELECT 1
            FROM public.studio_country_access sca
            WHERE sca.auth_user_id = auth.uid()
              AND sca.country_code = UPPER(TRIM(COALESCE(p_country_code, '')))
              AND sca.is_active = TRUE
        );
$$;

CREATE OR REPLACE FUNCTION public.idemo_user_can_publish_country(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
    SELECT
        public.idemo_is_super_admin()
        OR EXISTS (
            SELECT 1
            FROM public.studio_country_access sca
            JOIN public.countries c ON c.code = sca.country_code
            WHERE sca.auth_user_id = auth.uid()
              AND sca.country_code = UPPER(TRIM(COALESCE(p_country_code, '')))
              AND sca.is_active = TRUE
              AND sca.can_publish_public = TRUE
              AND c.allow_franchise_direct_publish = TRUE
        );
$$;

CREATE OR REPLACE FUNCTION public.idemo_get_my_studio_country_scope()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_is_super BOOLEAN := public.idemo_is_super_admin();
    v_countries JSONB;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN jsonb_build_object(
            'authenticated', FALSE,
            'is_super_admin', FALSE,
            'allowed_countries', '[]'::jsonb
        );
    END IF;

    IF v_is_super THEN
        SELECT COALESCE(
            jsonb_agg(
                jsonb_build_object(
                    'country_code', c.code,
                    'slug', c.slug,
                    'name_en', c.name_en,
                    'public_launch_status', c.public_launch_status,
                    'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
                    'can_publish_public', TRUE,
                    'assigned_role', 'super_admin'
                )
                ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 ELSE 99 END
            ),
            '[]'::jsonb
        ) INTO v_countries
        FROM public.countries c;
    ELSE
        SELECT COALESCE(
            jsonb_agg(
                jsonb_build_object(
                    'country_code', c.code,
                    'slug', c.slug,
                    'name_en', c.name_en,
                    'public_launch_status', c.public_launch_status,
                    'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
                    'can_publish_public', (sca.can_publish_public AND c.allow_franchise_direct_publish),
                    'assigned_role', sca.assigned_role
                )
                ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 ELSE 99 END
            ),
            '[]'::jsonb
        ) INTO v_countries
        FROM public.studio_country_access sca
        JOIN public.countries c ON c.code = sca.country_code
        WHERE sca.auth_user_id = auth.uid()
          AND sca.is_active = TRUE;
    END IF;

    RETURN jsonb_build_object(
        'authenticated', TRUE,
        'is_super_admin', v_is_super,
        'allowed_countries', v_countries
    );
END;
$$;

-- 6. Row Level Security on Countries & Studio Country Access
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_country_access ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read live countries" ON public.countries;
CREATE POLICY "Public read live countries"
    ON public.countries
    FOR SELECT
    USING (
        public_launch_status = 'LIVE'
        OR public.idemo_user_has_country_access(code)
    );

DROP POLICY IF EXISTS "Super admin manages countries" ON public.countries;
CREATE POLICY "Super admin manages countries"
    ON public.countries
    FOR ALL
    USING (public.idemo_is_super_admin())
    WITH CHECK (public.idemo_is_super_admin());

DROP POLICY IF EXISTS "Operators read own country access" ON public.studio_country_access;
CREATE POLICY "Operators read own country access"
    ON public.studio_country_access
    FOR SELECT
    USING (
        auth.uid() = auth_user_id
        OR public.idemo_is_super_admin()
    );

DROP POLICY IF EXISTS "Super admin manages studio country access" ON public.studio_country_access;
CREATE POLICY "Super admin manages studio country access"
    ON public.studio_country_access
    FOR ALL
    USING (public.idemo_is_super_admin())
    WITH CHECK (public.idemo_is_super_admin());

GRANT EXECUTE ON FUNCTION public.idemo_is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.idemo_user_has_country_access(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_publish_country(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.idemo_get_my_studio_country_scope() TO authenticated;
