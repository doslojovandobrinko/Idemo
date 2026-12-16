-- ============================================================================
-- IDEMO ORIGINAL STAGE 2: MULTI-COUNTRY, 7-LANGUAGE EDITORIAL COLLECTIONS,
-- CONFIGURABLE EDITORIAL PILLARS & COUNTRY-SCOPED STUDIO PREVIEW RLS
-- Migration: 20261215020000_stage2_editorial_collections_and_pillars.sql
--
-- Governance & Design Invariants:
--   - Principle 30: Everything is Draft Until Published (is_published DEFAULT FALSE).
--   - Principle 36: Supabase is the Single Source of Truth (SSOT).
--   - Principle 40: Human-Only Media Change Authority (approved existing assets only).
--   - Multi-Country RBAC: ONLY existing Serbia Super Admin (idemo_is_super_admin())
--     holds unrestricted global authority. Every other Studio operator requires
--     BOTH an authorized canonical Studio role AND active country scope via
--     public.studio_country_access.
--   - Simplicity: 3 minimal normalized tables; recommendation_ids[] is authoritative
--     ordering (no redundant recommended_order column); translations JSONB is the
--     single authoritative multilingual store; explicit country_code required (no
--     silent DEFAULT 'RS').
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. TABLE: public.editorial_pillars
-- Configurable multilingual editorial pillars (e.g. roots, nature_wellbeing, craft_table).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.editorial_pillars (
    code TEXT PRIMARY KEY CHECK (code ~ '^[a-z0-9_]+$'),
    sort_order INTEGER NOT NULL DEFAULT 100,
    translations JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.editorial_pillars IS
  'Authoritative configurable multilingual editorial pillars (Stage 2).';

-- ----------------------------------------------------------------------------
-- 2. TABLE: public.editorial_collections
-- Multi-country, 7-language Editorial Collections & Signature Experiences.
-- Explicit country_code is required (NO silent default to RS).
-- recommendation_ids[] provides authoritative ordering (no redundant recommended_order).
-- translations JSONB holds localized copy across en, sr, hu, de, es, ru, zh.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.editorial_collections (
    id TEXT PRIMARY KEY CHECK (BTRIM(id) <> ''),
    country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code) ON UPDATE CASCADE,
    slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
    category TEXT NOT NULL,
    presentation_mode TEXT NOT NULL DEFAULT 'curated_selection'
        CHECK (presentation_mode IN ('curated_selection', 'ordered_journey')),
    sort_order INTEGER NOT NULL DEFAULT 100,
    hero_image TEXT NOT NULL,
    gallery TEXT[] NOT NULL DEFAULT '{}'::text[],
    recommendation_ids TEXT[] NOT NULL DEFAULT '{}'::text[],
    visitor_profile TEXT[] NOT NULL DEFAULT '{}'::text[],
    recommended_season TEXT[] NOT NULL DEFAULT '{}'::text[],
    map_route JSONB,
    translations JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_editorial_collections_country_slug UNIQUE (country_code, slug)
);

COMMENT ON TABLE public.editorial_collections IS
  'Authoritative multi-country, 7-language Editorial Collections (Stage 2). Draft by default (Principle 30).';

CREATE INDEX IF NOT EXISTS idx_editorial_collections_country_pub_sort
    ON public.editorial_collections (country_code, is_published, sort_order, id);

-- ----------------------------------------------------------------------------
-- 3. TABLE: public.editorial_collection_pillars
-- Minimal 2-column join table supporting multi-pillar associations with native FKs.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.editorial_collection_pillars (
    collection_id TEXT NOT NULL REFERENCES public.editorial_collections(id) ON DELETE CASCADE,
    pillar_code TEXT NOT NULL REFERENCES public.editorial_pillars(code) ON DELETE RESTRICT,
    PRIMARY KEY (collection_id, pillar_code)
);

CREATE INDEX IF NOT EXISTS idx_editorial_collection_pillars_pillar
    ON public.editorial_collection_pillars (pillar_code);

-- ----------------------------------------------------------------------------
-- 4. UPDATED_AT TRIGGER (minimal, preserves created_at for safe rollback detection)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.idemo_touch_editorial_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_editorial_pillars_updated_at ON public.editorial_pillars;
CREATE TRIGGER trg_editorial_pillars_updated_at
    BEFORE UPDATE ON public.editorial_pillars
    FOR EACH ROW
    EXECUTE FUNCTION public.idemo_touch_editorial_updated_at();

DROP TRIGGER IF EXISTS trg_editorial_collections_updated_at ON public.editorial_collections;
CREATE TRIGGER trg_editorial_collections_updated_at
    BEFORE UPDATE ON public.editorial_collections
    FOR EACH ROW
    EXECUTE FUNCTION public.idemo_touch_editorial_updated_at();

-- ----------------------------------------------------------------------------
-- 5. COUNTRY-SCOPED STUDIO PERMISSION HELPERS
-- ONLY existing global Super Admin (idemo_is_super_admin()) has cross-country access.
-- All other operators MUST hold BOTH an authorised canonical Studio role AND active
-- country scope via public.studio_country_access.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.idemo_user_can_preview_country_editorial(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
    SELECT
        public.idemo_is_super_admin()
        OR (
            COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') IN (
                'editorial_lead',
                'curator',
                'translator',
                'partner_manager',
                'release_manager'
            )
            AND public.idemo_user_has_country_access(p_country_code)
        );
$$;

CREATE OR REPLACE FUNCTION public.idemo_user_can_manage_country_editorial(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
    SELECT
        public.idemo_is_super_admin()
        OR (
            COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') IN (
                'editorial_lead',
                'curator',
                'release_manager'
            )
            AND public.idemo_user_can_publish_country(p_country_code)
        );
$$;

REVOKE ALL ON FUNCTION public.idemo_user_can_preview_country_editorial(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_preview_country_editorial(TEXT) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.idemo_user_can_manage_country_editorial(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_manage_country_editorial(TEXT) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (DATABASE-ENFORCED PUBLICATION & COUNTRY ISOLATION)
-- ----------------------------------------------------------------------------
ALTER TABLE public.editorial_pillars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_collection_pillars ENABLE ROW LEVEL SECURITY;

-- 6A. editorial_pillars policies
DROP POLICY IF EXISTS "Public read active editorial pillars" ON public.editorial_pillars;
CREATE POLICY "Public read active editorial pillars"
    ON public.editorial_pillars
    FOR SELECT
    TO anon, authenticated
    USING (
        is_active = TRUE
        OR public.idemo_is_super_admin()
        OR (
            COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') IN (
                'editorial_lead',
                'curator',
                'translator',
                'partner_manager',
                'release_manager'
            )
            AND EXISTS (
                SELECT 1
                FROM public.studio_country_access sca
                WHERE sca.auth_user_id = auth.uid()
                  AND sca.is_active = TRUE
            )
        )
    );

DROP POLICY IF EXISTS "Super admin manages editorial pillars" ON public.editorial_pillars;
CREATE POLICY "Super admin manages editorial pillars"
    ON public.editorial_pillars
    FOR ALL
    TO authenticated
    USING (public.idemo_is_super_admin())
    WITH CHECK (public.idemo_is_super_admin());

DROP POLICY IF EXISTS "Service role manages editorial pillars" ON public.editorial_pillars;
CREATE POLICY "Service role manages editorial pillars"
    ON public.editorial_pillars
    FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

-- 6B. editorial_collections policies
DROP POLICY IF EXISTS "Public read published or country-scoped studio preview collections" ON public.editorial_collections;
CREATE POLICY "Public read published or country-scoped studio preview collections"
    ON public.editorial_collections
    FOR SELECT
    TO anon, authenticated
    USING (
        is_published = TRUE
        OR public.idemo_user_can_preview_country_editorial(country_code)
    );

DROP POLICY IF EXISTS "Authorized country editorial manages collections" ON public.editorial_collections;
CREATE POLICY "Authorized country editorial manages collections"
    ON public.editorial_collections
    FOR ALL
    TO authenticated
    USING (public.idemo_user_can_manage_country_editorial(country_code))
    WITH CHECK (public.idemo_user_can_manage_country_editorial(country_code));

DROP POLICY IF EXISTS "Service role manages editorial collections" ON public.editorial_collections;
CREATE POLICY "Service role manages editorial collections"
    ON public.editorial_collections
    FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

-- 6C. editorial_collection_pillars policies (identical country-scoped protection)
DROP POLICY IF EXISTS "Public read published or country-scoped studio preview collection pillars" ON public.editorial_collection_pillars;
CREATE POLICY "Public read published or country-scoped studio preview collection pillars"
    ON public.editorial_collection_pillars
    FOR SELECT
    TO anon, authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.editorial_collections ec
            WHERE ec.id = collection_id
              AND (
                  ec.is_published = TRUE
                  OR public.idemo_user_can_preview_country_editorial(ec.country_code)
              )
        )
    );

DROP POLICY IF EXISTS "Authorized country editorial manages collection pillars" ON public.editorial_collection_pillars;
CREATE POLICY "Authorized country editorial manages collection pillars"
    ON public.editorial_collection_pillars
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.editorial_collections ec
            WHERE ec.id = collection_id
              AND public.idemo_user_can_manage_country_editorial(ec.country_code)
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.editorial_collections ec
            WHERE ec.id = collection_id
              AND public.idemo_user_can_manage_country_editorial(ec.country_code)
        )
    );

DROP POLICY IF EXISTS "Service role manages editorial collection pillars" ON public.editorial_collection_pillars;
CREATE POLICY "Service role manages editorial collection pillars"
    ON public.editorial_collection_pillars
    FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

-- Explicit table grants (RLS governs row visibility)
GRANT SELECT ON public.editorial_pillars TO anon, authenticated;
GRANT SELECT ON public.editorial_collections TO anon, authenticated;
GRANT SELECT ON public.editorial_collection_pillars TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.editorial_pillars TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.editorial_collections TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.editorial_collection_pillars TO authenticated;
GRANT ALL ON public.editorial_pillars TO service_role;
GRANT ALL ON public.editorial_collections TO service_role;
GRANT ALL ON public.editorial_collection_pillars TO service_role;

-- ----------------------------------------------------------------------------
-- 7. SEED: INITIAL 3 EDITORIAL PILLARS (7 LANGUAGES: EN, SR, HU, DE, ES, RU, ZH)
-- Idempotent ON CONFLICT DO NOTHING so subsequent Studio edits are preserved.
-- ----------------------------------------------------------------------------
INSERT INTO public.editorial_pillars (code, sort_order, translations, is_active)
VALUES
(
    'roots',
    10,
    '{
      "en": { "label": "Roots", "tagline": "Sacred heritage, historical memory, and enduring cultural foundations" },
      "sr": { "label": "Koreni", "tagline": "Sakralno nasleđe, istorijsko pamćenje i trajni kulturni temelji" },
      "hu": { "label": "Gyökerek", "tagline": "Szakrális örökség, történelmi emlékezet és maradandó kulturális alapok" },
      "de": { "label": "Wurzeln", "tagline": "Sakrales Erbe, historisches Gedächtnis und beständige kulturelle Grundlagen" },
      "es": { "label": "Raíces", "tagline": "Patrimonio sacro, memoria histórica y fundamentos culturales perdurables" },
      "ru": { "label": "Корни", "tagline": "Сакральное наследие, историческая память и устойчивые культурные основы" },
      "zh": { "label": "根脉", "tagline": "宗教遗产、历史记忆与延续至今的文化根基" }
    }'::jsonb,
    TRUE
),
(
    'nature_wellbeing',
    20,
    '{
      "en": { "label": "Nature & Wellbeing", "tagline": "Botanical traditions, mountain air, and unhurried restorative landscapes" },
      "sr": { "label": "Priroda i blagostanje", "tagline": "Botaničke tradicije, planinski vazduh i mirni predeli za oporavak" },
      "hu": { "label": "Természet és jóllét", "tagline": "Botanikai hagyományok, hegyi levegő és nyugodt, feltöltő tájak" },
      "de": { "label": "Natur & Wohlbefinden", "tagline": "Botanische Traditionen, Bergluft und entschleunigte Erholungslandschaften" },
      "es": { "label": "Naturaleza y Bienestar", "tagline": "Tradiciones botánicas, aire de montaña y paisajes serenos de recuperación" },
      "ru": { "label": "Природа и благополучие", "tagline": "Ботанические традиции, горный воздух и спокойные восстановительные ландшафты" },
      "zh": { "label": "自然与疗愈", "tagline": "草本传统、山林空气与从容休养的自然地貌" }
    }'::jsonb,
    TRUE
),
(
    'craft_table',
    30,
    '{
      "en": { "label": "Craft & Table", "tagline": "Living workshops, master artisans, regional cellars, and local harvest" },
      "sr": { "label": "Zanati i trpeza", "tagline": "Žive radionice, majstori zanata, regionalni podrumi i lokalna trpeza" },
      "hu": { "label": "Kézművesség és asztal", "tagline": "Élő műhelyek, kézműves mesterek, borospincék és helyi ízek" },
      "de": { "label": "Handwerk & Tafel", "tagline": "Lebendige Werkstätten, Meisterhandwerk, regionale Keller und lokale Küche" },
      "es": { "label": "Oficios y Mesa", "tagline": "Talleres vivos, maestros artesanos, bodegas regionales y productos locales" },
      "ru": { "label": "Ремесло и стол", "tagline": "Живые мастерские, мастера ремёсел, региональные погреба и местные вкусы" },
      "zh": { "label": "匠艺与风味", "tagline": "传统工坊、手作匠人、地方酒窖与乡土物产" }
    }'::jsonb,
    TRUE
)
ON CONFLICT (code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 8. SEED: EXISTING PUBLISHED SERBIA COLLECTIONS EC-001 THROUGH EC-005
-- Preserves exact authoritative IDs, titles, stops, ordering, photographs,
-- and is_published = TRUE from src/data/editorialCollections.ts.
-- ----------------------------------------------------------------------------
INSERT INTO public.editorial_collections (
    id, country_code, slug, category, presentation_mode, sort_order,
    hero_image, gallery, recommendation_ids, visitor_profile, recommended_season,
    translations, is_published
)
VALUES
(
    'EC-001',
    'RS',
    'global-diplomacy-twentieth-century',
    'History & Heritage',
    'ordered_journey',
    10,
    '/src/assets/images/bitef_theatre_belgrade_modern_1778847369770.webp',
    ARRAY['/src/assets/images/silosi_belgrade_industrial_night_1778842947193.webp'],
    ARRAY['130', '65', '64', '7', 'PKG-024'],
    ARRAY['History Enthusiasts', 'Cultural & Architectural Observers', 'Diplomatic History Scholars'],
    ARRAY['Spring', 'Summer', 'Autumn', 'Winter'],
    '{
      "en": {
        "title": "Serbia’s Role in Global Diplomacy During the Twentieth Century",
        "subtitle": "Belgrade as a Pivot of International Non-Alignment and Cold War Geopolitics",
        "introduction": "Throughout the twentieth century, Belgrade occupied an extraordinary position in international statecraft. Operating at the geopolitical intersection of Western democracies, the Eastern Bloc, and developing nations across the Global South, the capital served as a primary neutral forum for transcontinental negotiation and multilateral dialogue.\n\nThe diplomatic architecture of Belgrade was deliberately constructed to project sovereignty and international engagement. From the suburban institutional enclave of Dedinje—where foreign delegations met in diplomatic residences and state protocol centers—to the monumental urban planning of New Belgrade, the built environment physically embodied Yugoslavia''s role as a mediator between competing global power structures.\n\nKey architectural landmarks such as the Palace of Serbia (SIV) and the Sava Centre were specifically designed to host grand assemblies, international congresses, and bilateral summits. Today, exploring these sites offers visitors a direct encounter with the physical spaces, monumental art, and material culture that framed pivotal moments in twentieth-century international relations.",
        "visitorTakeaway": "Visitors completing this collection gain a nuanced understanding of how Belgrade served as a neutral diplomatic crossroads during the Cold War. The journey reveals how statecraft, modernist architecture, and urban planning merged to create a unique spatial canvas for twentieth-century global diplomacy.",
        "estimatedDuration": "1 Day",
        "estimatedBudget": "Moderate",
        "geographicScope": "Belgrade (Dedinje & New Belgrade)",
        "journeyRationale": {
          "130": "Primary institutional archive and modernist administrative complex documenting 20th-century state visits and diplomatic assemblies.",
          "65": "Contemporary evolution of Belgrade''s international assembly architecture and global forum tradition.",
          "64": "Monumental state architecture providing panoramic view over Belgrade''s geopolitical landscape.",
          "7": "UNESCO-registered global archival legacy illustrating Serbia''s international scientific diplomacy.",
          "PKG-024": "Royal spa retreat patronized by 19th-century Serbian dynasties and historic fin-de-siècle diplomatic leisure sanctuary."
        }
      },
      "sr": {
        "title": "Uloga Srbije u globalnoj diplomatiji dvadesetog veka",
        "subtitle": "Beograd kao težište međunarodnog nesvrstavanja i hladnoratovske geopolitike",
        "introduction": "Tokom dvadesetog veka, Beograd je zauzimao izuzetan položaj u međunarodnoj diplomatiji. Delujući na geopolitičkom raskršću zapadnih demokratija, Istočnog bloka i zemalja u razvoju Globalnog juga, prestonica je služila kao primarni neutralni forum za transkontinentalne pregovore i multilateralni dijalog.\n\nDiplomatska arhitektura Beograda namenski je građena da izrazi suverenitet i međunarodno angažovanje. Od Dedinja do monumentalnog urbanizma Novog Beograda, izgrađeno okruženje fizički je odražavalo ulogu posrednika između suprotstavljenih sila.",
        "visitorTakeaway": "Posetioci kroz ovu kolekciju stiču duboko razumevanje Beograda kao neutralnog diplomatskog raskršća tokom Hladnog rata i spoja arhitekture i diplomatije.",
        "estimatedDuration": "1 dan",
        "estimatedBudget": "Umereno",
        "geographicScope": "Beograd (Dedinje i Novi Beograd)"
      },
      "hu": {
        "title": "Szerbia szerepe a huszadik századi globális diplomáciában",
        "subtitle": "Belgrád az el nem kötelezettség és a hidegháborús geopolitika metszéspontján",
        "introduction": "A huszadik században Belgrád különleges helyet foglalt el a nemzetközi diplomáciában, semleges fórumként összekötve a nyugati és keleti tömböt, valamint a fejlődő világ országait. Dedinje és Új-Belgrád modernista épületei ma is kézzelfoghatóan őrzik ezt a diplomáciai örökséget.",
        "estimatedDuration": "1 nap",
        "estimatedBudget": "Mérsékelt",
        "geographicScope": "Belgrád (Dedinje és Új-Belgrád)"
      },
      "de": {
        "title": "Serbiens Rolle in der globalen Diplomatie des 20. Jahrhunderts",
        "subtitle": "Belgrad als Drehkreuz der Blockfreiheit und der Geopolitik des Kalten Krieges",
        "introduction": "Im 20. Jahrhundert nahm Belgrad eine besondere Stellung in der internationalen Diplomatie ein. Von den Protokollbauten in Dedinje bis zur monumentalen Moderne in Neu-Belgrad spiegeln die ausgewählten Orte diese Vermittlerrolle wider.",
        "estimatedDuration": "1 Tag",
        "estimatedBudget": "Moderat",
        "geographicScope": "Belgrad (Dedinje & Neu-Belgrad)"
      },
      "es": {
        "title": "El papel de Serbia en la diplomacia global del siglo XX",
        "subtitle": "Belgrado como eje del no alineamiento y la geopolítica de la Guerra Fría",
        "introduction": "Durante el siglo XX, Belgrado ocupó una posición singular como foro neutral de diálogo multilateral. Desde Dedinje hasta la arquitectura modernista de Nuevo Belgrado, estos lugares conservan la memoria material de aquella diplomacia.",
        "estimatedDuration": "1 día",
        "estimatedBudget": "Moderado",
        "geographicScope": "Belgrado (Dedinje y Nuevo Belgrado)"
      },
      "ru": {
        "title": "Роль Сербии в мировой дипломатии XX века",
        "subtitle": "Белград как центр неприсоединения и геополитики холодной войны",
        "introduction": "В XX веке Белград занимал особое место в международной дипломатии как нейтральная площадка многостороннего диалога. Архитектура Дединье и Нового Белграда сохраняет материальную историю этих встреч.",
        "estimatedDuration": "1 день",
        "estimatedBudget": "Умеренный",
        "geographicScope": "Белград (Дединье и Новый Белград)"
      },
      "zh": {
        "title": "二十世纪塞尔维亚在全球外交中的角色",
        "subtitle": "贝尔格莱德作为国际不结盟与冷战地缘政治的枢纽",
        "introduction": "二十世纪期间，贝尔格莱德在东西方与全球南方之间扮演了独特的中立外交平台角色。从德迪涅使馆区到新贝尔格莱德现代主义建筑群，这些地标完整保留了那段国际外交的空间记忆。",
        "estimatedDuration": "1 天",
        "estimatedBudget": "适中",
        "geographicScope": "贝尔格莱德（德迪涅与新贝尔格莱德）"
      }
    }'::jsonb,
    TRUE
),
(
    'EC-002',
    'RS',
    'serbia-non-aligned-movement',
    'History & Heritage',
    'ordered_journey',
    20,
    '/src/assets/images/bitef_theatre_belgrade_modern_1778847369770.webp',
    ARRAY['/src/assets/images/silosi_belgrade_industrial_night_1778842947193.webp'],
    ARRAY['130', '68', '7'],
    ARRAY['Global Historians', 'Modernist Architecture Enthusiasts', 'Cultural Heritage Travelers'],
    ARRAY['Spring', 'Summer', 'Autumn'],
    '{
      "en": {
        "title": "Serbia and the Non-Aligned Movement",
        "subtitle": "The Heritage of the 1961 Belgrade Summit and Transcontinental Cooperation",
        "introduction": "In September 1961, leaders from twenty-five nations across Asia, Africa, Latin America, and Europe gathered in Belgrade for the First Summit Conference of Non-Aligned Countries. Co-founded by Yugoslavia alongside India, Egypt, Indonesia, and Ghana, the Non-Aligned Movement (NAM) established a third diplomatic pillar during the height of Cold War bipolar tensions.\n\nThis collection guides visitors through the key sites associated with the founding of NAM, presenting the history of the movement through verifiable cultural heritage, diplomatic archives, and architectural legacy.",
        "visitorTakeaway": "After experiencing this collection, visitors will appreciate Belgrade''s historical role as the birthplace of the Non-Aligned Movement and how mid-century initiatives shaped enduring public spaces and cultural institutions.",
        "estimatedDuration": "1 Day",
        "estimatedBudget": "Moderate",
        "geographicScope": "Belgrade (Dedinje, Ušće & New Belgrade)",
        "journeyRationale": {
          "130": "Houses state gift archives, protocol materials, and administrative spaces of the inaugural 1961 Belgrade Summit.",
          "68": "International theatre festival founded in 1967 as a direct cultural extension of Non-Aligned intercultural dialogue.",
          "7": "Global archival center honoring transnational scientific heritage and international exchange."
        }
      },
      "sr": {
        "title": "Srbija i Pokret nesvrstanih",
        "subtitle": "Nasleđe Beogradskog samita 1961. godine i transkontinentalne saradnje",
        "introduction": "U septembru 1961. godine, lideri iz dvadeset pet zemalja Azije, Afrike, Latinske Amerike i Evrope okupili su se u Beogradu na Prvoj konferenciji šefova država ili vlada nesvrstanih zemalja. Beograd je postao svetski centar antikolonijalne diplomatije i međukulturne saradnje.",
        "visitorTakeaway": "Nakon ove kolekcije, posetioci razumeju istorijsku ulogu Beograda kao mesta rođenja Pokreta nesvrstanih i njegov uticaj na javni prostor i kulturne institucije.",
        "estimatedDuration": "1 dan",
        "estimatedBudget": "Umereno",
        "geographicScope": "Beograd (Dedinje, Ušće i Novi Beograd)"
      },
      "hu": {
        "title": "Szerbia és az El Nem Kötelezett Mozgalom",
        "subtitle": "Az 1961-es belgrádi csúcstalálkozó és a kontinenseken átívelő együttműködés öröksége",
        "introduction": "1961 szeptemberében huszonöt ország vezetői gyűltek össze Belgrádban az El Nem Kötelezett Országok első csúcstalálkozóján. Ez a válogatás a mozgalomhoz kötődő archívumokon, kulturális intézményeken és tereken vezet végig.",
        "estimatedDuration": "1 nap",
        "estimatedBudget": "Mérsékelt",
        "geographicScope": "Belgrád (Dedinje, Ušće és Új-Belgrád)"
      },
      "de": {
        "title": "Serbien und die Bewegung der Blockfreien Staaten",
        "subtitle": "Das Erbe des Belgrader Gipfels von 1961 und transkontinentaler Zusammenarbeit",
        "introduction": "Im September 1961 versammelten sich Staats- und Regierungschefs aus 25 Ländern in Belgrad zum ersten Gipfel der Blockfreien Bewegung. Diese Auswahl führt zu den wichtigsten Archiven und Kulturorten dieses Erbes.",
        "estimatedDuration": "1 Tag",
        "estimatedBudget": "Moderat",
        "geographicScope": "Belgrad (Dedinje, Ušće & Neu-Belgrad)"
      },
      "es": {
        "title": "Serbia y el Movimiento de Países No Alineados",
        "subtitle": "El legado de la Cumbre de Belgrado de 1961 y la cooperación transcontinental",
        "introduction": "En septiembre de 1961, líderes de veinticinco naciones se reunieron en Belgrado en la primera cumbre del Movimiento de Países No Alineados. Esta selección recorre los archivos y espacios culturales vinculados a ese hito.",
        "estimatedDuration": "1 día",
        "estimatedBudget": "Moderado",
        "geographicScope": "Belgrado (Dedinje, Ušće y Nuevo Belgrado)"
      },
      "ru": {
        "title": "Сербия и Движение неприсоединения",
        "subtitle": "Наследие Белградского саммита 1961 года и трансконтинентального сотрудничества",
        "introduction": "В сентябре 1961 года лидеры 25 стран собрались в Белграде на первом саммите Движения неприсоединения. Подборка знакомит с архивами, культурными институциями и пространствами этого наследия.",
        "estimatedDuration": "1 день",
        "estimatedBudget": "Умеренный",
        "geographicScope": "Белград (Дединье, Ушче и Новый Белград)"
      },
      "zh": {
        "title": "塞尔维亚与不结盟运动",
        "subtitle": "1961年贝尔格莱德峰会遗产与跨洲合作",
        "introduction": "1961年9月，来自亚非拉及欧洲25个国家的领导人齐聚贝尔格莱德召开首届不结盟国家峰会。本合集串联与该历史事件直接相关的档案与文化地标。",
        "estimatedDuration": "1 天",
        "estimatedBudget": "适中",
        "geographicScope": "贝尔格莱德（德迪涅、乌什切与新贝尔格莱德）"
      }
    }'::jsonb,
    TRUE
),
(
    'EC-003',
    'RS',
    'serbia-of-three-faiths',
    'Spiritual & Culture',
    'curated_selection',
    30,
    '/src/assets/images/saint_sava_temple_interior_1778845911761.webp',
    ARRAY['/src/assets/images/subotica_palic_lake_villa_1778843996440.webp'],
    ARRAY['54', '124', '123', '2'],
    ARRAY['Spiritual & Cultural Heritage Travelers', 'Architectural Historians', 'Interfaith Scholars'],
    ARRAY['Spring', 'Summer', 'Autumn', 'Winter'],
    '{
      "en": {
        "title": "Serbia of Three Faiths",
        "subtitle": "A Journey Through Centuries of Orthodox, Islamic, and Jewish Sacred Heritage",
        "introduction": "For over two millennia, the Central Balkans have stood as a meeting point of civilizations, languages, and religious traditions. Serbia’s cultural landscape preserves an extraordinary sacred heritage, where Christian Orthodox cathedrals, Islamic mosques, and Jewish synagogues reflect centuries of co-existence, artistic achievement, and communal resilience.\n\nFrom the Serbo-Byzantine gold mosaics of the Temple of Saint Sava to the Ottoman stone masonry of Novi Pazar and the Hungarian Secessionist tilework of the Subotica Synagogue, each site represents a masterwork of sacral design.",
        "visitorTakeaway": "Travelers exploring this selection gain a grounded appreciation for Serbia’s interfaith heritage and how Orthodox, Islamic, and Jewish communities shaped distinct yet intertwined architectural legacies.",
        "estimatedDuration": "1 - 2 Days",
        "estimatedBudget": "Moderate",
        "geographicScope": "Belgrade, Subotica & Regional Serbia",
        "journeyRationale": {
          "54": "One of the world''s largest Orthodox temples, featuring 15,000 square meters of Serbo-Byzantine gold mosaic art.",
          "124": "Masterpiece of Art Nouveau sacral architecture, featuring hand-painted Zsolnay ceramic tiles and stained glass.",
          "123": "Centuries-old Ottoman sacred architecture including the Altun-Alem mosque and traditional hammam masonry.",
          "2": "Fortified 15th-century Orthodox monastic citadel preserving medieval Resava scriptorium art."
        }
      },
      "sr": {
        "title": "Srbija tri vere",
        "subtitle": "Putovanje kroz vekove pravoslavnog, islamskog i jevrejskog svetog nasleđa",
        "introduction": "Već više od dva milenijuma, Centralni Balkan predstavlja susretište civilizacija i veroispovesti. Sakralno nasleđe Srbije svedoči o vekovnom suživotu pravoslavne, islamske i jevrejske tradicije.",
        "visitorTakeaway": "Putnici kroz ovu kolekciju stiču duboko poštovanje prema bogatom međukonfesionalnom nasleđu Srbije i prepletenim umetničkim tradicijama.",
        "estimatedDuration": "1 - 2 dana",
        "estimatedBudget": "Umereno",
        "geographicScope": "Beograd, Subotica i regionalna Srbija"
      },
      "hu": {
        "title": "Három hit Szerbiája",
        "subtitle": "Évszázados ortodox, iszlám és zsidó szakrális örökség válogatása",
        "introduction": "Több mint két évezrede a Közép-Balkán civilizációk és vallási hagyományok találkozóhelye. A Szent Száva-templomtól a szabadkai szecessziós zsinagógáig és az oszmán kori mecsetekig ez a válogatás három hit építészeti örökségét mutatja be.",
        "estimatedDuration": "1 - 2 nap",
        "estimatedBudget": "Mérsékelt",
        "geographicScope": "Belgrád, Szabadka és regionális Szerbia"
      },
      "de": {
        "title": "Serbien der drei Glaubensrichtungen",
        "subtitle": "Orthodoxes, islamisches und jüdisches Sakralerbe über Jahrhunderte",
        "introduction": "Seit über zwei Jahrtausenden treffen auf dem Zentralbalkan Kulturen und Religionen aufeinander. Vom Dom des Heiligen Sava über die Jugendstilsynagoge von Subotica bis zu osmanischen Moscheen vereint diese Auswahl sakrale Meisterwerke dreier Traditionen.",
        "estimatedDuration": "1 - 2 Tage",
        "estimatedBudget": "Moderat",
        "geographicScope": "Belgrad, Subotica & Regionen Serbiens"
      },
      "es": {
        "title": "Serbia de tres confesiones",
        "subtitle": "Patrimonio sacro ortodoxo, islámico y judío a través de los siglos",
        "introduction": "Durante más de dos milenios, los Balcanes centrales han sido punto de encuentro de culturas y religiones. Esta selección reúne hitos arquitectónicos ortodoxos, islámicos y judíos en Belgrado, Subotica y el interior de Serbia.",
        "estimatedDuration": "1 - 2 días",
        "estimatedBudget": "Moderado",
        "geographicScope": "Belgrado, Subotica y regiones de Serbia"
      },
      "ru": {
        "title": "Сербия трёх вер",
        "subtitle": "Многовековое православное, исламское и иудейское сакральное наследие",
        "introduction": "На протяжении более двух тысячелетий Центральные Балканы оставались местом встречи культур и религий. Подборка объединяет православные святыни, синагогу Суботицы и османские памятники.",
        "estimatedDuration": "1 - 2 дня",
        "estimatedBudget": "Умеренный",
        "geographicScope": "Белград, Суботица и регионы Сербии"
      },
      "zh": {
        "title": "三信仰之地的塞尔维亚",
        "subtitle": "穿越数世纪东正教、伊斯兰教与犹太教圣地遗产之旅",
        "introduction": "两千余年来，中巴尔干一直是多元文明与宗教的交汇处。从贝尔格莱德圣萨瓦大教堂、苏博蒂察新艺术风格犹太会堂到奥斯曼石砌清真寺，本合集呈现三种信仰交织的宗教建筑遗产。",
        "estimatedDuration": "1 - 2 天",
        "estimatedBudget": "适中",
        "geographicScope": "贝尔格莱德、苏博蒂察及塞尔维亚各地区"
      }
    }'::jsonb,
    TRUE
),
(
    'EC-004',
    'RS',
    'roman-emperors-serbia',
    'History & Heritage',
    'curated_selection',
    40,
    '/src/assets/images/felix_romuliana_ruins_1778841314415.webp',
    ARRAY[
      '/src/assets/images/viminacium_archaeology_1778841330074.webp',
      '/src/assets/images/mediana_roman_villa_1778845820866.webp'
    ],
    ARRAY['17', '16', '49', '45', 'PKG-007', 'PKG-016'],
    ARRAY['Classical Archaeology Enthusiasts', 'Roman Imperial Historians', 'Cultural Explorers'],
    ARRAY['Spring', 'Summer', 'Autumn'],
    '{
      "en": {
        "title": "The Roman Emperors’ Serbia",
        "subtitle": "Imperial Palaces, Castra, and Mosaics Across the Birthland of Eighteen Roman Rulers",
        "introduction": "During the Late Roman Empire, the territory of modern Serbia stood along the strategic Danube Limes frontier and gave birth to eighteen Roman emperors—including Constantine the Great and Galerius.\n\nFrom the legionary complex of Viminacium to the UNESCO-listed imperial palace of Felix Romuliana and Constantine’s suburban villa at Mediana, this selection gathers late antique archaeology, fortifications, and floor mosaics.",
        "visitorTakeaway": "Completing this imperial selection reveals Serbia''s vital role in the Late Roman Empire and how frontier provinces became architectural centers of power, law, and art.",
        "estimatedDuration": "2 - 3 Days",
        "estimatedBudget": "Moderate",
        "geographicScope": "Sirmium (Sremska Mitrovica), Viminacium, Mediana (Niš), Felix Romuliana (Zaječar)",
        "journeyRationale": {
          "17": "Capital of Moesia Superior with preserved legionary castrum, amphitheater, Roman therms, and painted burial vaults.",
          "16": "UNESCO-listed imperial palace complex of Emperor Galerius featuring monumental fortification towers and world-class floor mosaics.",
          "49": "Suburban imperial estate of Constantine the Great in ancient Naissus, featuring more than 1,000 m² of preserved Roman mosaics.",
          "45": "Ottoman ramparts standing upon ancient Roman Naissus foundations in the birthplace of Constantine the Great.",
          "PKG-007": "UNESCO-listed imperial palace complex of Emperor Galerius featuring monumental fortification towers, world-class floor mosaics, and Negotin stone wine cellars.",
          "PKG-016": "Birthplace of Constantine the Great featuring more than 1,000 m² of preserved Roman mosaics, Ottoman fortress ramparts, and Ćele Kula."
        }
      },
      "sr": {
        "title": "Srbija rimskih imperatora",
        "subtitle": "Carski dvorci, kastrumi i mozaici u zavičaju osamnaest rimskih imperatora",
        "introduction": "Tokom poznorimskog carstva, teritorija današnje Srbije bila je jedno od najvažnijih geopolitičkih područja u kom je rođeno 18 rimskih imperatora, uključujući Konstantina Velikog i Galerija.",
        "visitorTakeaway": "Ova carska ruta otkriva ključnu ulogu Srbije u oblikovanju Poznog rimskog carstva i transformaciji vojnih granica u centre moći i umetnosti.",
        "estimatedDuration": "2 - 3 dana",
        "estimatedBudget": "Umereno",
        "geographicScope": "Sirmijum, Viminacijum, Medijana (Niš), Feliks Romulijana (Zaječar)"
      },
      "hu": {
        "title": "A római császárok Szerbiája",
        "subtitle": "Császári paloták, katonai táborok és mozaikok tizennyolc római uralkodó szülőföldjén",
        "introduction": "A késő római korban a mai Szerbia területén tizennyolc római császár született, köztük Nagy Konstantin és Galerius. Viminacium, Felix Romuliana és Mediana megőrzött mozaikjai és palotái ennek a korszaknak állítanak emléket.",
        "estimatedDuration": "2 - 3 nap",
        "estimatedBudget": "Mérsékelt",
        "geographicScope": "Sirmium, Viminacium, Mediana (Niš), Felix Romuliana"
      },
      "de": {
        "title": "Serbien der römischen Kaiser",
        "subtitle": "Kaiserpaläste, Legionslager und Mosaike im Geburtsland von achtzehn römischen Herrschern",
        "introduction": "In der Spätantike wurden achtzehn römische Kaiser auf dem Gebiet des heutigen Serbien geboren, darunter Konstantin der Große und Galerius. Diese Auswahl verbindet Viminacium, Felix Romuliana und Mediana.",
        "estimatedDuration": "2 - 3 Tage",
        "estimatedBudget": "Moderat",
        "geographicScope": "Sirmium, Viminacium, Mediana (Niš), Felix Romuliana"
      },
      "es": {
        "title": "La Serbia de los emperadores romanos",
        "subtitle": "Palacios imperiales, campamentos y mosaicos en la tierra de dieciocho emperadores",
        "introduction": "Durante el Bajo Imperio romano, dieciocho emperadores nacieron en el territorio de la actual Serbia, incluidos Constantino el Grande y Galerio. Esta selección reúne Viminacium, Felix Romuliana y Mediana.",
        "estimatedDuration": "2 - 3 días",
        "estimatedBudget": "Moderado",
        "geographicScope": "Sirmium, Viminacium, Mediana (Niš), Felix Romuliana"
      },
      "ru": {
        "title": "Сербия римских императоров",
        "subtitle": "Императорские дворцы, каструмы и мозаики на родине восемнадцати римских правителей",
        "introduction": "В эпоху Поздней Римской империи на территории современной Сербии родились восемнадцать императоров, включая Константина Великого и Галерия. Подборка объединяет Виминациум, Феликс Ромулиану и Медиану.",
        "estimatedDuration": "2 - 3 дня",
        "estimatedBudget": "Умеренный",
        "geographicScope": "Сирмий, Виминациум, Медиана (Ниш), Феликс Ромулиана"
      },
      "zh": {
        "title": "罗马皇帝的塞尔维亚",
        "subtitle": "十八位罗马皇帝诞生地的帝王宫殿、军营与马赛克艺术",
        "introduction": "罗马帝国晚期，今塞尔维亚境内曾诞生十八位罗马皇帝，包括君士坦丁大帝与伽列里乌斯。本合集涵盖维米纳西姆、费利克斯·罗慕利亚纳世界遗产宫殿与梅迪亚纳遗址。",
        "estimatedDuration": "2 - 3 天",
        "estimatedBudget": "适中",
        "geographicScope": "西尔米乌姆、维米纳西姆、梅迪亚纳（尼什）、费利克斯·罗慕利亚纳"
      }
    }'::jsonb,
    TRUE
),
(
    'EC-005',
    'RS',
    'hidden-belgrade',
    'Urban & Modern',
    'ordered_journey',
    50,
    '/src/assets/images/zemun_danube_kafana_1778846414640.webp',
    ARRAY['/src/assets/images/silosi_belgrade_industrial_night_1778842947193.webp'],
    ARRAY['51', '58', '23', '10'],
    ARRAY['Urban Explorers', 'Flâneurs', 'Architectural & Local Culture Lovers'],
    ARRAY['Spring', 'Summer', 'Autumn', 'Winter'],
    '{
      "en": {
        "title": "Hidden Belgrade",
        "subtitle": "Secret Passages, Atmospheric Quarters, and the Everyday Soul of the Capital",
        "introduction": "Beyond its grand boulevards and famous fortress, Belgrade conceals a rich tapestry of intimate quarters, subterranean passages, and artistic enclaves. From the cobblestone alleys of Kosančićev Venac and Habsburg-era Zemun to repurposed Danube silos and intimate tasting rooms, this collection invites unhurried neighborhood discovery.",
        "visitorTakeaway": "Visitors completing Hidden Belgrade gain an authentic connection to the capital’s inner character beyond standard tourist landmarks.",
        "estimatedDuration": "1 - 2 Days",
        "estimatedBudget": "Moderate",
        "geographicScope": "Belgrade (Zemun, Kosančićev Venac, Dorćol, Savamala, Tašmajdan)",
        "journeyRationale": {
          "51": "Belgrade’s oldest preserved urban quarter with cobblestone alleys, historic ateliers, and quiet river viewpoints.",
          "58": "Habsburg-era cobbled alleys of Gardoš Hill leading to traditional riverside fish taverns along the Danube.",
          "23": "Repurposed industrial Danube grain silos transformed into an open-air public art and community space.",
          "10": "Intimate artisanal tasting venue preserving authentic Serbian spirit heritage and local hospitality culture."
        }
      },
      "sr": {
        "title": "Skriveni Beograd",
        "subtitle": "Tajni prolazi, atmosferske četvrti i svakodnevna duša prestonice",
        "introduction": "Izvan glavnih bulevara i čuvene tvrđave, Beograd krije intiman svet tihih prolaza, istorijskih četvrti i umetničkih oaza nastalih na slojevima prošlosti.",
        "visitorTakeaway": "Posetioci kroz Skriveni Beograd ostvaruju autentičnu vezu sa duhom grada, otkrivajući dvorišta, podzemne prolaze i živopisne komšijske tradicije.",
        "estimatedDuration": "1 - 2 dana",
        "estimatedBudget": "Umereno",
        "geographicScope": "Beograd (Zemun, Kosančićev venac, Dorćol, Savamala)"
      },
      "hu": {
        "title": "Rejtett Belgrád",
        "subtitle": "Titkos átjárók, hangulatos negyedek és a főváros mindennapi lelke",
        "introduction": "A fő sugárutakon és az erődnél túl Belgrád csendes macskaköves utcákat, dunai művészeti tereket és autentikus helyi műhelyeket rejt Kosančićev Venactól Zimonyig.",
        "estimatedDuration": "1 - 2 nap",
        "estimatedBudget": "Mérsékelt",
        "geographicScope": "Belgrád (Zimony, Kosančićev Venac, Dorćol)"
      },
      "de": {
        "title": "Verborgenes Belgrad",
        "subtitle": "Versteckte Passagen, atmosphärische Viertel und der Alltag der Hauptstadt",
        "introduction": "Abseits der großen Boulevards verbirgt Belgrad ruhige Kopfsteinpflastergassen in Kosančićev Venac, das historische Zemun an der Donau und umgenutzte Industriesilos.",
        "estimatedDuration": "1 - 2 Tage",
        "estimatedBudget": "Moderat",
        "geographicScope": "Belgrad (Zemun, Kosančićev Venac, Dorćol)"
      },
      "es": {
        "title": "Belgrado oculto",
        "subtitle": "Pasajes discretos, barrios con carácter y el alma cotidiana de la capital",
        "introduction": "Más allá de sus grandes avenidas y la fortaleza, Belgrado guarda callejuelas adoquinadas en Kosančićev Venac, el encanto ribereño de Zemun y espacios creativos frente al Danubio.",
        "estimatedDuration": "1 - 2 días",
        "estimatedBudget": "Moderado",
        "geographicScope": "Belgrado (Zemun, Kosančićev Venac, Dorćol)"
      },
      "ru": {
        "title": "Скрытый Белград",
        "subtitle": "Тихие кварталы, атмосферные улочки и повседневная душа столицы",
        "introduction": "За пределами главных проспектов Белград открывает мощёные улочки Косанчичева венца, придунайский Земун и современные арт-пространства на месте бывших силосов.",
        "estimatedDuration": "1 - 2 дня",
        "estimatedBudget": "Умеренный",
        "geographicScope": "Белград (Земун, Косанчичев венац, Дорчол)"
      },
      "zh": {
        "title": "隐藏的贝尔格莱德",
        "subtitle": "首都的静谧街区、河畔旧巷与日常灵魂",
        "introduction": "在主干道与要塞之外，贝尔格莱德藏着科桑契奇花环的石板街巷、泽蒙多瑙河畔老城、由工业筒仓改造的公共艺术空间与地道品鉴馆。",
        "estimatedDuration": "1 - 2 天",
        "estimatedBudget": "适中",
        "geographicScope": "贝尔格莱德（泽蒙、科桑契奇花环、多尔乔尔）"
      }
    }'::jsonb,
    TRUE
)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 9. SEED: INITIAL 3 SERBIAN PILOT COLLECTIONS (EC-006, EC-007, EC-008)
-- STRICTLY UNPUBLISHED DRAFTS (is_published = FALSE) — Studio preview only.
-- Geographically dispersed across Serbia -> presentation_mode = 'curated_selection'.
-- Uses ONLY verified Serbia CANONICAL recommendation IDs (5 + 5 + 6 = 16 refs),
-- existing human-approved photographs (Principle 40), and verified indicative
-- euro ranges derived directly from linked recommendation estimatedCost values.
-- ----------------------------------------------------------------------------
INSERT INTO public.editorial_collections (
    id, country_code, slug, category, presentation_mode, sort_order,
    hero_image, gallery, recommendation_ids, visitor_profile, recommended_season,
    translations, is_published
)
VALUES
(
    'EC-006',
    'RS',
    'sacred-serbia',
    'Spiritual & Culture',
    'curated_selection',
    60,
    '/src/assets/images/st_peters_church_old_ras.webp',
    ARRAY[
      '/src/assets/images/manasija_monastery_1778841065960.webp',
      '/src/assets/images/fruska_gora_monastery_vineyard_1778842911981.webp'
    ],
    ARRAY['121', '122', '2', '128', '116'],
    ARRAY['Cultural Heritage Travelers', 'Architectural & Art Historians', 'Quiet Contemplative Visitors'],
    ARRAY['Spring', 'Summer', 'Autumn'],
    '{
      "en": {
        "title": "Sacred Serbia — A Journey Through Centuries",
        "subtitle": "Medieval frescoes, fortified monasteries, and quiet spiritual landscapes across Serbia",
        "introduction": "Across river valleys, forested hills, and quiet mountain clearings, Serbia’s monastic heritage preserves centuries of medieval architecture, fresco painting, and literary continuity. Rather than a single continuous route, this curated selection gathers five distinct sacred regions—from the stone foundations of Old Ras and fortified Manasija to Fruška Gora and Tara’s manuscript trail—so you can explore individual sanctuaries or combine them at your own pace.",
        "visitorTakeaway": "Each sanctuary offers a distinct chapter of Serbian sacred art and quiet regional atmosphere. Select any experience below to inspect practical visitor details or send an enquiry for that specific site.",
        "estimatedDuration": "Half-day visits to weekend stays per region",
        "estimatedBudget": "Free – €100 per experience (indicative)",
        "recommendedSeasonLabel": "Spring – Autumn",
        "geographicScope": "Raška Valley, Novi Pazar, Pomoravlje, Fruška Gora & Tara (curated selection)",
        "journeyRationale": {
          "121": "Raška Valley medieval royal endowments and mountain monastic architecture.",
          "122": "UNESCO-listed early medieval foundations of Old Ras and the pre-Romanesque Church of St. Peter.",
          "2": "Fortified 15th-century monastic citadel renowned for its Morava School frescoes and Resava scriptorium.",
          "128": "Forested ridges of Fruška Gora sheltering historic baroque-era Orthodox monasteries.",
          "116": "Rača Monastery in Tara National Park, remembered for preserving handwritten manuscripts in quiet woodland."
        }
      },
      "sr": {
        "title": "Sveta Srbija — Putovanje kroz vekove",
        "subtitle": "Srednjovekovne freske, utvrđeni manastiri i tihi duhovni predeli širom Srbije",
        "introduction": "Duž rečnih dolina, šumovitih obronaka i planinskih proplanaka, manastirsko nasleđe Srbije čuva vekove srednjovekovne arhitekture, freskoslikarstva i pisane tradicije. Ovaj urednički izbor okuplja pet geografski odvojenih duhovnih celina koje možete posetiti pojedinačno ili povezati po sopstvenom ritmu.",
        "visitorTakeaway": "Svaka odabrana celina otvara posebno poglavlje srpske sakralne umetnosti. Odaberite pojedinačno iskustvo ispod za detalje ili konkretan upit.",
        "estimatedDuration": "Poludnevne posete do vikend boravaka po regiji",
        "estimatedBudget": "Besplatno – €100 po iskustvu (okvirno)",
        "recommendedSeasonLabel": "Proleće – Jesen",
        "geographicScope": "Dolina Raške, Novi Pazar, Pomoravlje, Fruška gora i Tara (urednički izbor)"
      },
      "hu": {
        "title": "Szakrális Szerbia — Utazás az évszázadokon át",
        "subtitle": "Középkori freskók, erődített kolostorok és csendes szellemi tájak Szerbia szerte",
        "introduction": "Folyóvölgyekben, erdős dombokon és hegyi tisztásokon Szerbia kolostori öröksége évszázados építészetet és freskóművészetet őriz. Ez a válogatás öt különböző régió kiemelkedő szakrális helyszíneit gyűjti össze, amelyeket külön-külön vagy saját tempóban kombinálva is felfedezhet.",
        "estimatedDuration": "Félnapos látogatásoktól hétvégi tartózkodásig régiónként",
        "estimatedBudget": "Ingyenes – €100 élményenként (tájékoztató)",
        "recommendedSeasonLabel": "Tavasz – Ősz",
        "geographicScope": "Raška-völgy, Novi Pazar, Pomoravlje, Fruška Gora és Tara (válogatás)"
      },
      "de": {
        "title": "Sakrales Serbien — Eine Reise durch Jahrhunderte",
        "subtitle": "Mittelalterliche Fresken, befestigte Klöster und ruhige Kulturlandschaften",
        "introduction": "In Flusstälern, bewaldeten Hügeln und Berglandschaften bewahrt Serbiens Klostererbe Jahrhunderte mittelalterlicher Baukunst und Freskenmalerei. Diese kuratierte Auswahl vereint fünf eigenständige Regionen, die einzeln besucht oder individuell kombiniert werden können.",
        "estimatedDuration": "Halbtagesbesuche bis Wochenendaufenthalte je Region",
        "estimatedBudget": "Kostenfrei – €100 je Erlebnis (Richtwert)",
        "recommendedSeasonLabel": "Frühling – Herbst",
        "geographicScope": "Raška-Tal, Novi Pazar, Pomoravlje, Fruška Gora & Tara (kuratierte Auswahl)"
      },
      "es": {
        "title": "Serbia Sagrada — Un viaje a través de los siglos",
        "subtitle": "Frescos medievales, monasterios fortificados y paisajes espirituales serenos",
        "introduction": "Entre valles fluviales y colinas boscosas, el patrimonio monástico de Serbia conserva siglos de arquitectura medieval y arte mural. Esta selección curada reúne cinco enclaves espirituales en distintas regiones para explorarlos por separado o combinarlos a tu ritmo.",
        "estimatedDuration": "Visitas de medio día a fines de semana por región",
        "estimatedBudget": "Gratuito – €100 por experiencia (orientativo)",
        "recommendedSeasonLabel": "Primavera – Otoño",
        "geographicScope": "Valle de Raška, Novi Pazar, Pomoravlje, Fruška Gora y Tara (selección curada)"
      },
      "ru": {
        "title": "Сакральная Сербия — Путешествие сквозь века",
        "subtitle": "Средневековые фрески, укреплённые монастыри и тихие духовные ландшафты",
        "introduction": "В речных долинах и лесистых предгорьях монастырское наследие Сербии хранит многовековую архитектуру и фресковую живопись. Эта кураторская подборка объединяет пять регионов, которые удобно посещать по отдельности или сочетать в собственном ритме.",
        "estimatedDuration": "От полудневных визитов до выходных в каждом регионе",
        "estimatedBudget": "Бесплатно – €100 за опыт (ориентировочно)",
        "recommendedSeasonLabel": "Весна – Осень",
        "geographicScope": "Долина Рашки, Нови-Пазар, Поморавье, Фрушка-Гора и Тара (подборка)"
      },
      "zh": {
        "title": "神圣塞尔维亚 — 穿越世纪的静谧之旅",
        "subtitle": "中世纪壁画、堡垒修道院与宁静的宗教人文地貌",
        "introduction": "在河谷、林丘与静谧山间，塞尔维亚的修道院遗产保存着数世纪的中世纪建筑、湿壁画与抄本传统。本精选汇集五个不同地区的宗教文化地标，既可单点探访，也可按个人节奏组合规划。",
        "estimatedDuration": "每地半日至周末不等",
        "estimatedBudget": "免费 – €100 / 项（参考范围）",
        "recommendedSeasonLabel": "春季 – 秋季",
        "geographicScope": "拉什卡谷地、诺维帕扎尔、摩拉瓦河谷、弗鲁什卡山与塔拉（精选合集）"
      }
    }'::jsonb,
    FALSE
),
(
    'EC-007',
    'RS',
    'wild-herbs-honey',
    'Nature & Trails',
    'curated_selection',
    70,
    '/src/assets/images/fruska_gora_herbal_pharmacy_1778847479340.webp',
    ARRAY[
      '/src/assets/images/rtanj_mountain_sokobanja_1778843487063.webp',
      '/src/assets/images/beehive_air_therapy_1778845890030.webp'
    ],
    ARRAY['73', '28', '53', '90', '111'],
    ARRAY['Nature & Botanical Enthusiasts', 'Slow-Travel & Wellbeing Seekers', 'Culinary Heritage Explorers'],
    ARRAY['Spring', 'Summer', 'Autumn'],
    '{
      "en": {
        "title": "Wild Herbs & Mountain Honey",
        "subtitle": "Monastic herbal apothecaries, Rtanj mountain flora, apiary wellness, and highland forest air",
        "introduction": "From monastic herbal preparations in Fruška Gora to the endemic mountain savory of Rtanj, rural apiary air chambers, and the forested UNESCO biosphere slopes of Golija, Serbia’s botanical and honey traditions remain rooted in seasonal rhythm. Presented as a curated selection across distinct regions, each entry can be explored independently or folded into a wider nature-focused stay.",
        "visitorTakeaway": "Whether you have two quiet hours near Novi Sad or several days in Eastern or Southwestern Serbia, choose any individual experience below to view verified practical notes or submit a focused Concierge enquiry.",
        "estimatedDuration": "1–2 hours to multi-day stays per experience",
        "estimatedBudget": "€20 – €240 per experience (indicative)",
        "recommendedSeasonLabel": "May – October",
        "geographicScope": "Fruška Gora, Rtanj, Sokobanja & Golija (curated selection)",
        "journeyRationale": {
          "73": "Historic monastic herbal pharmacies preserving traditional tinctures, teas, and botanical balms.",
          "28": "Limestone slopes of Mount Rtanj and Sokobanja, renowned for wild endemic mountain tea and thermal air.",
          "53": "Rural apiary sessions drawing on natural beehive microclimate and raw mountain honey traditions.",
          "90": "Structured multi-day respiratory and herbal recovery stays in Sokobanja’s mild mountain climate.",
          "111": "Deeply forested Golija UNESCO Biosphere Reserve offering quiet highland meadows and pure mountain air."
        }
      },
      "sr": {
        "title": "Divlje bilje i planinski med",
        "subtitle": "Manastirske biljne apoteke, flora Rtnja, apiterapija i šumski vazduh planinskih predela",
        "introduction": "Od manastirskih biljnih preparata Fruške gore do endemskog rtanjskog čaja, seoskih apikomora i šumovitih padina rezervata biosfere Golija, botaničke i pčelarske tradicije Srbije ostaju duboko povezane sa sezonskim ritmom prirode. Svaku lokaciju iz ovog uredničkog izbora možete posetiti zasebno ili ukomponovati u duži boravak.",
        "visitorTakeaway": "Odaberite pojedinačno iskustvo ispod da biste pregledali praktične informacije ili poslali konkretan upit našem konsijeržu.",
        "estimatedDuration": "1–2 sata do višednevnih boravaka po iskustvu",
        "estimatedBudget": "€20 – €240 po iskustvu (okvirno)",
        "recommendedSeasonLabel": "Maj – Oktobar",
        "geographicScope": "Fruška gora, Rtanj, Sokobanja i Golija (urednički izbor)"
      },
      "hu": {
        "title": "Vadgyógynövények és hegyi méz",
        "subtitle": "Kolostori gyógynövénytárak, a Rtanj-hegy flórája, apiterápia és hegyvidéki erdei levegő",
        "introduction": "A Fruška Gora kolostori gyógynövény-hagyományaitól a Rtanj endemikus hegyi teáján és a vidéki kaptárlevegős pihenésen át a Golija bioszféra-rezervátum erdeiig ez a válogatás Szerbia természeti és méhészeti hagyományait mutatja be különálló régiókban.",
        "estimatedDuration": "1–2 órától többnapos pihenésig élményenként",
        "estimatedBudget": "€20 – €240 élményenként (tájékoztató)",
        "recommendedSeasonLabel": "Május – Október",
        "geographicScope": "Fruška Gora, Rtanj, Sokobanja és Golija (válogatás)"
      },
      "de": {
        "title": "Wildkräuter & Berghonig",
        "subtitle": "Klösterliche Kräuterapotheken, Rtanj-Bergflora, Bienenstockluft und Hochwald-Refugien",
        "introduction": "Von klösterlichen Kräutertinkturen in der Fruška Gora über den endemischen Bergtee am Rtanj und ländliche Apitherapie bis zu den Wäldern des Biosphärenreservats Golija bündelt diese kuratierte Auswahl fünf eigenständige Natur- und Wohlbefindenserlebnisse.",
        "estimatedDuration": "1–2 Stunden bis mehrtägige Aufenthalte je Erlebnis",
        "estimatedBudget": "€20 – €240 je Erlebnis (Richtwert)",
        "recommendedSeasonLabel": "Mai – Oktober",
        "geographicScope": "Fruška Gora, Rtanj, Sokobanja & Golija (kuratierte Auswahl)"
      },
      "es": {
        "title": "Hierbas silvestres y miel de montaña",
        "subtitle": "Boticas herbales monásticas, flora del monte Rtanj, apiterapia y aire de alta montaña",
        "introduction": "Desde los preparados herbales de Fruška Gora hasta el té silvestre de Rtanj, sesiones rurales de apiterapia y los bosques de Golija, esta selección curada reúne experiencias independientes de naturaleza y bienestar en distintas regiones de Serbia.",
        "estimatedDuration": "De 1–2 horas a estancias de varios días por experiencia",
        "estimatedBudget": "€20 – €240 por experiencia (orientativo)",
        "recommendedSeasonLabel": "Mayo – Octubre",
        "geographicScope": "Fruška Gora, Rtanj, Sokobanja y Golija (selección curada)"
      },
      "ru": {
        "title": "Дикие травы и горный мёд",
        "subtitle": "Монастырские травяные аптеки, флора горы Ртань, апитерапия и горный воздух",
        "introduction": "От монастырских травяных сборов Фрушка-Горы и знаменитого чая с горы Ртань до апитерапии и лесных склонов биосферного заповедника Голия — эта подборка объединяет пять самостоятельных природных впечатлений из разных регионов Сербии.",
        "estimatedDuration": "От 1–2 часов до многодневного отдыха",
        "estimatedBudget": "€20 – €240 за опыт (ориентировочно)",
        "recommendedSeasonLabel": "Май – Октябрь",
        "geographicScope": "Фрушка-Гора, Ртань, Сокобаня и Голия (подборка)"
      },
      "zh": {
        "title": "山野草本与高山蜂蜜",
        "subtitle": "修道院草本药房、尔坦山野茶、蜂房疗愈与高山林地空气",
        "introduction": "从弗鲁什卡山的修道院草本制剂、尔坦山特有的高山野茶与乡村蜂房空气体验，到戈利亚联合国生物圈保护区林地，本精选汇聚塞尔维亚不同地区的自然与疗愈体验，适合单独探访或自由组合。",
        "estimatedDuration": "每项 1–2 小时至多日静修不等",
        "estimatedBudget": "€20 – €240 / 项（参考范围）",
        "recommendedSeasonLabel": "5 月 – 10 月",
        "geographicScope": "弗鲁什卡山、尔坦山、索科巴尼亚与戈利亚（精选合集）"
      }
    }'::jsonb,
    FALSE
),
(
    'EC-008',
    'RS',
    'behind-closed-doors',
    'Special Journey',
    'curated_selection',
    80,
    '/src/assets/images/zlakusa_pottery_craft_1778841163739.webp',
    ARRAY[
      '/src/assets/images/pirot_kilim_weaving_craft_1778847353764.webp',
      '/src/assets/images/rajacke_pimnice_village_1778843436699.webp'
    ],
    ARRAY['G-01', 'G-02', 'G-03', 'G-04', 'G-07', '132'],
    ARRAY['Craft & Design Collectors', 'Authentic Cultural Travelers', 'Slow-Travel & Wine Enthusiasts'],
    ARRAY['Spring', 'Summer', 'Autumn', 'Winter'],
    '{
      "en": {
        "title": "Behind Closed Doors — Serbia’s Living Traditions",
        "subtitle": "Working family ateliers, UNESCO-recognized crafts, and historic stone wine cellars across Serbia",
        "introduction": "Some of Serbia’s most memorable encounters take place inside working studios rather than museums: hand-wheel clay pottery in Zlakusa, upright kilim looms in Pirot, naïve art studios in Kovačica, tamburica lutherie in Sombor, silver filigree in Niš, and the stone wine-cellar village of Rajac. Because these workshops span different regions of Serbia, this collection is curated as a geographic anthology—choose the specific atelier or village that fits your itinerary.",
        "visitorTakeaway": "Workshop visits are arranged individually according to each artisan’s schedule. Open any experience below to review practical notes or send a direct Concierge enquiry for that specific workshop.",
        "estimatedDuration": "1.5 – 4 hours per atelier or village visit",
        "estimatedBudget": "€20 – €60 per experience (indicative)",
        "recommendedSeasonLabel": "Year-round (Spring – Autumn best for Rajac)",
        "geographicScope": "Zlakusa, Pirot, Kovačica, Sombor, Niš & Rajac (curated selection)",
        "journeyRationale": {
          "G-01": "UNESCO-inscribed hand-wheel clay and calcite pottery crafted in Zlakusa village workshops.",
          "G-02": "Double-sided flat-woven wool kilims produced on traditional vertical looms in Pirot.",
          "G-03": "Living naïve painting studios in the Slovak-heritage Banat town of Kovačica.",
          "G-04": "Master luthier workshops shaping traditional acoustic tamburica instruments in Sombor.",
          "G-07": "Delicate hand-twisted silver filigree craftsmanship maintained in Niš master ateliers.",
          "132": "Historic hillside village of stone wine cellars in eastern Serbia, active since the 18th century."
        }
      },
      "sr": {
        "title": "Iza zatvorenih vrata — Žive tradicije Srbije",
        "subtitle": "Porodični ateljei, zanati pod zaštitom UNESCO-a i kameni vinski podrumi širom Srbije",
        "introduction": "Najautentičniji susreti u Srbiji često se odvijaju u aktivnim radionicama, a ne u muzejima: grnčarija u Zlakusi, pirotski ćilimi, naivno slikarstvo Kovačice, gradnja tambura u Somboru, niški filigran i kamene Rajačke pimnice. Kako su radionice raspoređene u različitim delovima Srbije, ova selekcija je koncipirana kao geografski izbor — odaberite atelje koji odgovara vašem putovanju.",
        "visitorTakeaway": "Posete radionicama zavise od rasporeda svakog majstora. Izaberite konkretno iskustvo ispod da biste videli detalje ili poslali upit za tu radionicu.",
        "estimatedDuration": "1,5 – 4 sata po poseti ateljeu ili selu",
        "estimatedBudget": "€20 – €60 po iskustvu (okvirno)",
        "recommendedSeasonLabel": "Tokom cele godine (proleće – jesen za Rajac)",
        "geographicScope": "Zlakusa, Pirot, Kovačica, Sombor, Niš i Rajac (urednički izbor)"
      },
      "hu": {
        "title": "Zárt ajtók mögött — Szerbia élő hagyományai",
        "subtitle": "Működő családi műhelyek, UNESCO-örökségi kézművesség és kő borospincék",
        "introduction": "Szerbia legemlékezetesebb találkozásai gyakran működő műhelyekben zajlanak: zlakusai fazekasság, piroti szőnyegszövés, kovačicai naiv festészet, zombori tamburakészítés, niši ezüstfiligrán és a rajaci kő borospincék. A különböző régiókban található helyszíneket egyenként, útvonalához igazítva fedezheti fel.",
        "estimatedDuration": "1,5 – 4 óra műhelylátogatásonként",
        "estimatedBudget": "€20 – €60 élményenként (tájékoztató)",
        "recommendedSeasonLabel": "Egész évben (Rajac: tavasz – ősz)",
        "geographicScope": "Zlakusa, Pirot, Kovačica, Zombor, Niš és Rajac (válogatás)"
      },
      "de": {
        "title": "Hinter verschlossenen Türen — Serbiens lebendige Traditionen",
        "subtitle": "Aktive Familienwerkstätten, UNESCO-Handwerk und historische Steinkeller",
        "introduction": "Einige der eindrücklichsten Begegnungen Serbiens finden in aktiven Werkstätten statt: Töpferei in Zlakusa, Kelimweberei in Pirot, naive Malerei in Kovačica, Tamburica-Instrumentenbau in Sombor, Silberfiligran in Niš und die Steinkeller von Rajac. Da diese Orte über verschiedene Regionen verteilt liegen, lässt sich jede Werkstatt gezielt auswählen.",
        "estimatedDuration": "1,5 – 4 Stunden je Werkstattbesuch",
        "estimatedBudget": "€20 – €60 je Erlebnis (Richtwert)",
        "recommendedSeasonLabel": "Ganzjährig (Rajac: Frühling – Herbst)",
        "geographicScope": "Zlakusa, Pirot, Kovačica, Sombor, Niš & Rajac (kuratierte Auswahl)"
      },
      "es": {
        "title": "Tras puertas cerradas — Tradiciones vivas de Serbia",
        "subtitle": "Talleres familiares activos, oficios reconocidos por la UNESCO y bodegas de piedra",
        "introduction": "Algunos de los encuentros más memorables de Serbia ocurren en talleres activos: cerámica de Zlakusa, telares de Pirot, arte naíf en Kovačica, lutería de tamburica en Sombor, filigrana de plata en Niš y las bodegas de piedra de Rajac. Selecciona cada taller según tu itinerario regional.",
        "estimatedDuration": "1,5 – 4 horas por taller o visita",
        "estimatedBudget": "€20 – €60 por experiencia (orientativo)",
        "recommendedSeasonLabel": "Todo el año (Rajac: primavera – otoño)",
        "geographicScope": "Zlakusa, Pirot, Kovačica, Sombor, Niš y Rajac (selección curada)"
      },
      "ru": {
        "title": "За закрытыми дверями — Живые традиции Сербии",
        "subtitle": "Действующие семейные мастерские, ремёсла ЮНЕСКО и каменные винные погреба",
        "introduction": "Самые запоминающиеся встречи в Сербии часто происходят в действующих мастерских: гончарное дело Злакусы, пиротские килимы, наивная живопись Ковачицы, изготовление тамбуриц в Сомборе, серебряная филигрань Ниша и каменные погреба Раяца. Выбирайте отдельные мастерские под свой маршрут.",
        "estimatedDuration": "1,5 – 4 часа на визит в мастерскую",
        "estimatedBudget": "€20 – €60 за опыт (ориентировочно)",
        "recommendedSeasonLabel": "Круглый год (Раяц: весна – осень)",
        "geographicScope": "Злакуса, Пирот, Ковачица, Сомбор, Ниш и Раяц (подборка)"
      },
      "zh": {
        "title": "推开匠人之门 — 塞尔维亚的活态传统",
        "subtitle": "家族手作工坊、世界非遗工艺与石砌酒窖村落",
        "introduction": "塞尔维亚最难忘的文化相遇往往藏在仍在运转的匠人工坊里：兹拉库萨手工制陶、皮罗特竖机挂毯、科瓦契察素人画坊、松博尔坦布里察制琴、尼什银丝工艺与拉亚茨石砌酒窖村。因各工坊分布在不同地区，可按您的行程挑选具体体验。",
        "estimatedDuration": "每处工坊 1.5 – 4 小时",
        "estimatedBudget": "€20 – €60 / 项（参考范围）",
        "recommendedSeasonLabel": "全年皆宜（拉亚茨推荐春秋）",
        "geographicScope": "兹拉库萨、皮罗特、科瓦契察、松博尔、尼什与拉亚茨（精选合集）"
      }
    }'::jsonb,
    FALSE
)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 10. SEED: EDITORIAL COLLECTION <-> PILLAR ASSOCIATIONS
-- Supports single and multi-pillar associations cleanly via FK join table.
-- ----------------------------------------------------------------------------
INSERT INTO public.editorial_collection_pillars (collection_id, pillar_code)
VALUES
    ('EC-001', 'roots'),
    ('EC-002', 'roots'),
    ('EC-003', 'roots'),
    ('EC-004', 'roots'),
    ('EC-005', 'roots'),
    ('EC-005', 'craft_table'),
    ('EC-006', 'roots'),
    ('EC-007', 'nature_wellbeing'),
    ('EC-007', 'craft_table'),
    ('EC-008', 'craft_table'),
    ('EC-008', 'roots')
ON CONFLICT (collection_id, pillar_code) DO NOTHING;

COMMIT;
