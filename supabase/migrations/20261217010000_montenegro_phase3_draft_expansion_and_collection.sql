-- =============================================================================
-- IDEMO MONTENEGRO — PHASE 3 DRAFT EXPANSION, EDITORIAL ENRICHMENTS &
-- SIGNATURE COLLECTION ME-EC-001 ("BEYOND THE ADRIATIC")
-- Migration: 20261217010000_montenegro_phase3_draft_expansion_and_collection.sql
--
-- STATUS: STAGED DRAFT MIGRATION (DO NOT EXECUTE IN PRODUCTION UNTIL GATE 5)
--
-- Authorizing Manifests:
--   - /docs/audits/montenegro/montenegro_phase1_creator_decisions.json
--   - /docs/audits/montenegro/montenegro_phase2_creator_decisions.json
--   - /docs/audits/montenegro/montenegro_phase2b_creator_decisions.json
--   - Approving Human: Creator (office@idemo.group)
--   - Governance Version: 1.0 (APPROVED)
--
-- Scope:
--   1. Seeds 5 Creator-approved Montenegro recommendations as UNPUBLISHED DRAFTS
--      (is_published = FALSE) with full 7-language translations (en, sr, hu, de,
--      es, ru, zh) and verified media attribution metadata:
--        * me-durmitor-06 — Meandri Ćehotine — Pljevlja
--        * me-durmitor-07 — Grebaje Valley / Dolina Grebaje — Prokletije
--        * me-durmitor-08 — Piva Lake & Relocated Piva Monastery — Plužine
--        * me-durmitor-09 — Bobotov Kuk Guided Alpine Ascent — Durmitor
--        * me-ulcinj-06   — Velika Plaža Dawn Walk & Kitesurfing — Ulcinj
--   2. Applies Creator-approved editorial text enrichments (TEXT ONLY) to 5
--      existing Montenegro recommendations while locking ALL 30 existing images
--      as KEEP_CURRENT (zero image_url mutations):
--        * me-skadar-01   (Pavlova Strana / Rijeka Crnojevića)
--        * me-durmitor-01 (Crno Jezero — Durmitor)
--        * me-boka-01     (Perast & Boka Kotorska)
--        * me-durmitor-02 (Đurđevića Tara Bridge — engineering & golden hour)
--        * me-durmitor-03 (Durmitor Ring — Macanska Poljana spruce-avenue stop)
--   3. Seeds flagship Montenegro editorial collection ME-EC-001 ("BEYOND THE
--      ADRIATIC") as an UNPUBLISHED DRAFT (is_published = FALSE) in 7 languages.
--
-- Governance Invariants:
--   - Principle 29: Every Change Has A Reason (logged in backup + metadata).
--   - Principle 30: Everything Is Draft Until Published (is_published = FALSE).
--   - Principle 36: Supabase is the Single Source of Truth (SSOT).
--   - Principle 40: Human-Only Media Change Authority (30 existing ME images
--     untouched; 6 new WebP assets require upload to
--     idemo-public-assets/countries/montenegro/ before Gate 5 publication).
--   - Atomic & Idempotent: BEGIN ... COMMIT; full byte-exact rollback provided.
-- =============================================================================

BEGIN;

SELECT pg_advisory_xact_lock(2026121701);

ALTER TABLE public.recommendations
  ADD COLUMN IF NOT EXISTS coordinate_x DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS coordinate_y DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS translations JSONB DEFAULT '{}'::jsonb;

-- -----------------------------------------------------------------------------
-- 1. PRIVATE RLS-LOCKED BACKUP TABLE FOR EXISTING MONTENEGRO TEXT ENRICHMENTS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.montenegro_phase3_text_backup_20261217 (
  source_id TEXT PRIMARY KEY,
  country_code VARCHAR(2) NOT NULL CHECK (country_code = 'ME'),
  previous_long_description_en TEXT,
  previous_long_description_sr TEXT,
  previous_insider_tip_en TEXT,
  previous_insider_tip_sr TEXT,
  previous_translations JSONB,
  previous_image_url TEXT,
  backed_up_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.montenegro_phase3_text_backup_20261217 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.montenegro_phase3_text_backup_20261217 FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.montenegro_phase3_text_backup_20261217 TO service_role;

INSERT INTO public.montenegro_phase3_text_backup_20261217 (
  source_id,
  country_code,
  previous_long_description_en,
  previous_long_description_sr,
  previous_insider_tip_en,
  previous_insider_tip_sr,
  previous_translations,
  previous_image_url
)
SELECT
  r.source_id,
  'ME',
  r.long_description_en,
  r.long_description_sr,
  r.insider_tip_en,
  r.insider_tip_sr,
  r.translations,
  r.image_url
FROM public.recommendations r
WHERE r.country_code = 'ME'
  AND r.source_id IN (
    'me-skadar-01',
    'me-durmitor-01',
    'me-boka-01',
    'me-durmitor-02',
    'me-durmitor-03'
  )
ON CONFLICT (source_id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. SEED 5 NEW CREATOR-APPROVED MONTENEGRO RECOMMENDATIONS (UNPUBLISHED DRAFTS)
-- -----------------------------------------------------------------------------
WITH me_phase3_drafts (
  source_id,
  area_name_en,
  title_en,
  title_sr,
  category,
  short_description_en,
  short_description_sr,
  long_description_en,
  long_description_sr,
  image_url,
  duration,
  travel_time,
  travel_time_minutes,
  location_en,
  location_sr,
  estimated_cost,
  preferred_transport,
  latitude,
  longitude,
  best_time_to_visit_en,
  best_time_to_visit_sr,
  insider_tip_en,
  insider_tip_sr,
  moods,
  ranking_score,
  coordinate_x,
  coordinate_y,
  metadata,
  translations
) AS (
  VALUES
  -- ---------------------------------------------------------------------------
  -- ME-NEW-01 -> me-durmitor-06: Meandri Ćehotine — Pljevlja
  -- ---------------------------------------------------------------------------
  (
    'me-durmitor-06',
    'Durmitor & Tara North',
    'Meandri Ćehotine Canyon Overlook',
    'Meandri Ćehotine — vidikovac kod Pljevalja',
    'Nature',
    'Stand above one of the Balkans’ most striking emerald river bends where the Ćehotina carves a tight limestone horseshoe through autumn-cloaked hills near Pljevlja.',
    'Jedan od najimpresivnijih rečnih meandara na Balkanu, gde Ćehotina pravi duboku smaragdnu potkovicu kroz šumovite krečnjačke padine kod Pljevalja.',
    'Roughly twenty kilometers southeast of Pljevlja near the village of Mataruge and Otilovići reservoir, the Ćehotina River folds back on itself in a dramatic sequence of steep forested meanders. Reached by a quiet rural ridge track leading to the cliffside Vidikovac Meandri Ćehotine overlook, the gorge remains far off Montenegro’s coastal tourist trail—rewarding unhurried travelers and landscape photographers with crisp highland silence, layered karst geology, and fiery copper-and-pine slopes every October.',
    'Na dvadesetak kilometara jugoistočno od Pljevalja, u blizini sela Mataruge i Otilovićkog jezera, reka Ćehotina pravi niz dubokih, gotovo zatvorenih meandara kroz krečnjačku klisuru. Do vidikovca Meandri Ćehotine vodi miran seoski put daleko od primorskih gužvi, pružajući putnicima i fotografima netaknutu tišinu severa Crne Gore i nestvarnu paletu bakarnih bukovih šuma i četinara svakog oktobra.',
    '/assets/countries/montenegro/me-durmitor-06.webp',
    '3 hours',
    '~2h 15m from Podgorica',
    135,
    'Mataruge & Otilovići, Pljevlja',
    'Mataruge i Otilovići, Pljevlja',
    'Free / €90–€140 private driver',
    'Car / Private Driver',
    43.2558,
    19.4714,
    'Mid-October for peak autumn foliage; early morning or late afternoon for soft directional light',
    'Sredina oktobra za najbogatije jesenje boje; rano jutro ili kasno popodne za meko svetlo',
    'Combine the Vidikovac Meandri Ćehotine viewpoint with a stop in Pljevlja to visit Husein-paša’s 16th-century mosque and the Holy Trinity Monastery; wear sturdy footwear for the short rocky path to the cliff rim.',
    'Spojite posetu vidikovcu sa obilaskom Husein-pašine džamije i Manastira Svete Trojice u Pljevljima; obujte stabilnu obuću za kratku kamenitu stazu do ivice vidikovca.',
    ARRAY['Hidden Gem', 'Photography', 'Nature', 'Scenic'],
    96,
    2.4,
    -4.7,
    '{
      "regionSlug": "durmitor-tara-north",
      "equivalents": {"en": "Uvac River Meanders & Horseshoe Bend (quiet Balkan karst edition)"},
      "energy": 4.5,
      "social": 2.0,
      "luxury": 4.0,
      "urbanity": 1.0,
      "nature": 9.8,
      "seasonality": "spring-fall",
      "budgetLevel": "low",
      "recommendedVisitDuration": 180,
      "website": "https://pljevlja.travel",
      "mediaReviewStatus": "HUMAN_APPROVED",
      "mediaApprovedBy": "Creator (office@idemo.group)",
      "mediaApprovedAt": "2026-12-17",
      "mediaApprovedCode": "ME-NEW-01-AI",
      "mediaAttribution": "IDEMO Editorial Studio (Creator-Authorized Reference-Based Asset, Phase 2B)"
    }'::jsonb,
    '{
      "en": {
        "title": "Meandri Ćehotine Canyon Overlook",
        "shortDescription": "Stand above one of the Balkans’ most striking emerald river bends where the Ćehotina carves a tight limestone horseshoe through autumn-cloaked hills near Pljevlja.",
        "longDescription": "Roughly twenty kilometers southeast of Pljevlja near the village of Mataruge and Otilovići reservoir, the Ćehotina River folds back on itself in a dramatic sequence of steep forested meanders. Reached by a quiet rural ridge track leading to the cliffside Vidikovac Meandri Ćehotine overlook, the gorge remains far off Montenegro’s coastal tourist trail—rewarding unhurried travelers and landscape photographers with crisp highland silence, layered karst geology, and fiery copper-and-pine slopes every October.",
        "location": "Mataruge & Otilovići, Pljevlja",
        "bestTimeToVisit": "Mid-October for peak autumn foliage; early morning or late afternoon for soft directional light",
        "insiderTip": "Combine the Vidikovac Meandri Ćehotine viewpoint with a stop in Pljevlja to visit Husein-paša’s 16th-century mosque and the Holy Trinity Monastery; wear sturdy footwear for the short rocky path to the cliff rim."
      },
      "sr": {
        "title": "Meandri Ćehotine — vidikovac kod Pljevalja",
        "shortDescription": "Jedan od najimpresivnijih rečnih meandara na Balkanu, gde Ćehotina pravi duboku smaragdnu potkovicu kroz šumovite krečnjačke padine kod Pljevalja.",
        "longDescription": "Na dvadesetak kilometara jugoistočno od Pljevalja, u blizini sela Mataruge i Otilovićkog jezera, reka Ćehotina pravi niz dubokih, gotovo zatvorenih meandara kroz krečnjačku klisuru. Do vidikovca Meandri Ćehotine vodi miran seoski put daleko od primorskih gužvi, pružajući putnicima i fotografima netaknutu tišinu severa Crne Gore i nestvarnu paletu bakarnih bukovih šuma i četinara svakog oktobra.",
        "location": "Mataruge i Otilovići, Pljevlja",
        "bestTimeToVisit": "Sredina oktobra za najbogatije jesenje boje; rano jutro ili kasno popodne za meko svetlo",
        "insiderTip": "Spojite posetu vidikovcu sa obilaskom Husein-pašine džamije i Manastira Svete Trojice u Pljevljima; obujte stabilnu obuću za kratku kamenitu stazu do ivice vidikovca."
      },
      "hu": {
        "title": "Ćehotina-kanyarulatok kilátópont — Pljevlja",
        "shortDescription": "A Balkán egyik legdrámaibb smaragdzöld folyókanyarulata, ahol a Ćehotina mély mészkőpatkót váj Pljevlja erdős dombjai közé.",
        "longDescription": "Pljevljától mintegy húsz kilométerre délkeletre, Mataruge falu és az Otilovići-víztározó közelében a Ćehotina folyó látványos, meredek erdős kanyarulatokkal kanyarog vissza önmagába. A csendes hegyháti úton megközelíthető kilátópont távol esik a tengerparti tömegtől, és különösen októberben, a rézszínű bükkerdők idején nyújt rendkívüli látványt.",
        "location": "Mataruge és Otilovići, Pljevlja",
        "bestTimeToVisit": "Október közepe az őszi lombszíneződéshez; kora reggel vagy késő délután",
        "insiderTip": "Kapcsolja össze a kilátót Pljevlja XVI. századi Husein-pasa mecsetének és a Szentháromság-kolostornak a meglátogatásával; a sziklaperemhez viseljen stabil cipőt."
      },
      "de": {
        "title": "Ćehotina-Mäander — Aussichtspunkt bei Pljevlja",
        "shortDescription": "Eine der eindrucksvollsten smaragdgrünen Flussschleifen des Balkans, wo die Ćehotina ein enges Kalkstein-Hufeisen bei Pljevlja einschneidet.",
        "longDescription": "Rund zwanzig Kilometer südöstlich von Pljevlja nahe Mataruge und dem Otilovići-Stausee windet sich die Ćehotina in engen, tief bewaldeten Mäandern durch eine stille Karstschlucht. Fernab der Küstenrouten belohnt der Aussichtspunkt Vidikovac Meandri Ćehotine ruhige Reisende und Fotografen besonders Mitte Oktober mit kupferfarbenem Buchenlaub und klarem Hochlandlicht.",
        "location": "Mataruge & Otilovići, Pljevlja",
        "bestTimeToVisit": "Mitte Oktober für herbstliche Laubfärbung; frühmorgens oder spätnachmittags",
        "insiderTip": "Verbinden Sie den Aussichtspunkt mit der Husein-Pascha-Moschee aus dem 16. Jahrhundert und dem Dreifaltigkeitskloster in Pljevlja; für den kurzen Felspfad festes Schuhwerk tragen."
      },
      "es": {
        "title": "Mirador de los Meandros del Ćehotina — Pljevlja",
        "shortDescription": "Uno de los meandros fluviales más espectaculares de los Balcanes, donde el río Ćehotina dibuja una profunda herradura esmeralda cerca de Pljevlja.",
        "longDescription": "A unos veinte kilómetros al sureste de Pljevlja, cerca de Mataruge y del embalse de Otilovići, el río Ćehotina traza cerrados meandros entre laderas kársticas cubiertas de bosque. Lejos del turismo costero, el mirador Vidikovac Meandri Ćehotine regala silencio de montaña y un espectacular mosaico otoñal de hayas cobrizas y coníferas cada octubre.",
        "location": "Mataruge y Otilovići, Pljevlja",
        "bestTimeToVisit": "Mediados de octubre para el follaje otoñal; primera hora de la mañana o última de la tarde",
        "insiderTip": "Combina el mirador con la mezquita de Husein-paša del siglo XVI y el monasterio de la Santísima Trinidad en Pljevlja; lleva calzado firme para el sendero rocoso."
      },
      "ru": {
        "title": "Меандры Чехотины — смотровая площадка у Плевли",
        "shortDescription": "Один из самых выразительных изумрудных изгибов рек на Балканах, где Чехотина вырезает узкую известняковую подкову в лесистых холмах близ Плевли.",
        "longDescription": "Примерно в двадцати километрах к юго-востоку от Плевли, у села Матаруге и водохранилища Отиловичи, река Чехотина образует серию крутых лесистых меандров в тихом карстовом каньоне. Вдали от приморской суеты смотровая площадка дарит высокогорную тишину и яркую октябрьскую палитру медных буковых лесов и тёмных хвойников.",
        "location": "Матаруге и Отиловичи, Плевля",
        "bestTimeToVisit": "Середина октября для золотой осени; раннее утро или мягкий вечерний свет",
        "insiderTip": "Совместите поездку с мечетью Хусейн-паши XVI века и монастырём Святой Троицы в Плевле; для короткой каменистой тропы к краю обрыва наденьте устойчивую обувь."
      },
      "zh": {
        "title": "切霍蒂纳河曲峡谷观景台 — 普列夫利亚",
        "shortDescription": "巴尔干最震撼的翡翠河曲之一，切霍蒂纳河在普列夫利亚近郊切出深邃马蹄形石灰岩峡谷，秋日漫山流金。",
        "longDescription": "位于黑山北部普列夫利亚东南约二十公里、马塔鲁格村与奥蒂洛维奇水库附近，切霍蒂纳河在陡峭的喀斯特森林峡谷间回环成紧致马蹄湾。远离亚得里亚海岸喧嚣，悬崖观景台在每年十月呈现出铜红山毛榉、深绿针叶林与碧绿河水交织的静谧画卷。",
        "location": "马塔鲁格与奥蒂洛维奇，普列夫利亚",
        "bestTimeToVisit": "十月中旬秋叶最盛时；清晨或午后柔和斜阳时段",
        "insiderTip": "可顺道探访普列夫利亚十六世纪胡赛因帕夏清真寺与圣三一修道院；通往悬崖观景边缘的短途碎石路建议穿着防滑徒步鞋。"
      }
    }'::jsonb
  ),

  -- ---------------------------------------------------------------------------
  -- ME-NEW-02 -> me-durmitor-07: Grebaje Valley / Dolina Grebaje — Prokletije
  -- ---------------------------------------------------------------------------
  (
    'me-durmitor-07',
    'Durmitor & Tara North',
    'Grebaje Valley & Prokletije Karst Amphitheatre',
    'Dolina Grebaje — srce Nacionalnog parka Prokletije',
    'Nature',
    'Walk through a glacial emerald meadow encircled by sheer Dolomite-like karst spires in Prokletije National Park, paired with a warm northern valley lunch.',
    'Šetnja kroz glečersku livadu okruženu vertikalnim krečnjačkim vrhovima Nacionalnog parka Prokletije, uz ručak u tradicionalnom planinskom domaćinstvu.',
    'Tucked into Montenegro’s far northeast just outside Gusinje, Grebaje Valley (Dolina Grebaje) is the dramatic glacial gateway to Prokletije National Park—often compared to the Dolomites for its vertical limestone walls such as Karanfili, Maja Vukoces, and Volušnica. Whether following a gentle valley floor walk through beech forests and wildflower pastures or ascending toward the Volušnica panoramic ridge with a local mountain guide, Grebaje reveals Montenegro at its most untamed, finishing effortlessly over homemade pita, mountain cheese, and trout at a family katun.',
    'Ušuškana na krajnjem severoistoku Crne Gore iznad Gusinja, Dolina Grebaje je glečerski amfiteatar Nacionalnog parka Prokletije, gde vertikalne krečnjačke stene Karanfila, Maje Vukočes i Volušnice podsećaju na Dolomite. Bilo da odaberete laganu šetnju ravnom dolinom kroz bukove šume i livade ili vođeni uspon ka vidikovcu Volušnica, Grebaje otkrivaju najdivljiju planinsku stranu Crne Gore uz topao ručak od domaćeg sira, pite i pastrmke u dolinskom domaćinstvu.',
    '/assets/countries/montenegro/me-durmitor-07.webp',
    '5 hours',
    '~2h from Podgorica',
    120,
    'Grebaje Valley, Gusinje (Prokletije NP)',
    'Dolina Grebaje, Gusinje (NP Prokletije)',
    '€3 park entry / €20–€35 lunch',
    'Car / Private Guide',
    42.5172,
    19.7867,
    'June–October; crisp golden-hour alpenglow on the Karanfili walls after 17:00',
    'Jun–oktobar; zlatni planinski odsjaj na stenama Karanfila posle 17:00',
    'Stop at the Ali Pasha Springs (Alipašini izvori) just outside Gusinje on the approach road, and reserve a licensed Prokletije guide if continuing above the valley floor to Volušnica or Popadija.',
    'Zastanite na Alipašinim izvorima kod Gusinja na prilaznom putu, a za uspon iznad doline ka Volušnici ili Popadiji angažujte licenciranog lokalnog planinskog vodiča.',
    ARRAY['Nature', 'Hidden Gem', 'Adventure', 'Scenic'],
    97,
    3.4,
    -4.8,
    '{
      "regionSlug": "durmitor-tara-north",
      "equivalents": {"en": "Val di Funes & Cortina Dolomites (without resort crowds)"},
      "energy": 6.5,
      "social": 3.0,
      "luxury": 4.0,
      "urbanity": 1.0,
      "nature": 9.9,
      "seasonality": "spring-fall",
      "budgetLevel": "low",
      "recommendedVisitDuration": 300,
      "website": "https://nparkovi.me",
      "mediaReviewStatus": "HUMAN_APPROVED",
      "mediaApprovedBy": "Creator (office@idemo.group)",
      "mediaApprovedAt": "2026-12-17",
      "mediaApprovedCode": "ME-NEW-02-A",
      "mediaAttribution": "Marko Randjic / Wikimedia Commons (CC BY-SA 4.0) — File:Maja Bojes, Maja Vukoces, and Maja Lagojvet.jpg"
    }'::jsonb,
    '{
      "en": {
        "title": "Grebaje Valley & Prokletije Karst Amphitheatre",
        "shortDescription": "Walk through a glacial emerald meadow encircled by sheer Dolomite-like karst spires in Prokletije National Park, paired with a warm northern valley lunch.",
        "longDescription": "Tucked into Montenegro’s far northeast just outside Gusinje, Grebaje Valley (Dolina Grebaje) is the dramatic glacial gateway to Prokletije National Park—often compared to the Dolomites for its vertical limestone walls such as Karanfili, Maja Vukoces, and Volušnica. Whether following a gentle valley floor walk through beech forests and wildflower pastures or ascending toward the Volušnica panoramic ridge with a local mountain guide, Grebaje reveals Montenegro at its most untamed, finishing effortlessly over homemade pita, mountain cheese, and trout at a family katun.",
        "location": "Grebaje Valley, Gusinje (Prokletije NP)",
        "bestTimeToVisit": "June–October; crisp golden-hour alpenglow on the Karanfili walls after 17:00",
        "insiderTip": "Stop at the Ali Pasha Springs (Alipašini izvori) just outside Gusinje on the approach road, and reserve a licensed Prokletije guide if continuing above the valley floor to Volušnica or Popadija."
      },
      "sr": {
        "title": "Dolina Grebaje — srce Nacionalnog parka Prokletije",
        "shortDescription": "Šetnja kroz glečersku livadu okruženu vertikalnim krečnjačkim vrhovima Nacionalnog parka Prokletije, uz ručak u tradicionalnom planinskom domaćinstvu.",
        "longDescription": "Ušuškana na krajnjem severoistoku Crne Gore iznad Gusinja, Dolina Grebaje je glečerski amfiteatar Nacionalnog parka Prokletije, gde vertikalne krečnjačke stene Karanfila, Maje Vukočes i Volušnice podsećaju na Dolomite. Bilo da odaberete laganu šetnju ravnom dolinom kroz bukove šume i livade ili vođeni uspon ka vidikovcu Volušnica, Grebaje otkrivaju najdivljiju planinsku stranu Crne Gore uz topao ručak od domaćeg sira, pite i pastrmke u dolinskom domaćinstvu.",
        "location": "Dolina Grebaje, Gusinje (NP Prokletije)",
        "bestTimeToVisit": "Jun–oktobar; zlatni planinski odsjaj na stenama Karanfila posle 17:00",
        "insiderTip": "Zastanite na Alipašinim izvorima kod Gusinja na prilaznom putu, a za uspon iznad doline ka Volušnici ili Popadiji angažujte licenciranog lokalnog planinskog vodiča."
      },
      "hu": {
        "title": "Grebaje-völgy — A Prokletije Nemzeti Park karsztamfiteátruma",
        "shortDescription": "Séta a Prokletije Nemzeti Park gleccservölgyében, a Dolomitokat idéző meredek mészkőcsúcsok ölelésében, helyi hegyi ebéddel.",
        "longDescription": "Montenegró északkeleti csücskében, Gusinje fölött nyílik a Grebaje-völgy, a Prokletije Nemzeti Park leglátványosabb gleccserkapuja. A Karanfili és a Maja Vukoces égbe szökő mészkőfalai alatt könnyed völgyi séták és vezetett gerinctúrák várják a látogatót, melyeket családi katunok házi sajtja és pisztrángja koronáz meg.",
        "location": "Grebaje-völgy, Gusinje (Prokletije NP)",
        "bestTimeToVisit": "Június–október; aranyóra a Karanfili sziklafalain 17:00 után",
        "insiderTip": "Álljon meg útközben a gusinjei Ali pasa forrásainál, a Volušnica-gerincre való feljutáshoz pedig foglaljon engedéllyel rendelkező helyi hegyivezetőt."
      },
      "de": {
        "title": "Grebaje-Tal — Karst-Amphitheater im Nationalpark Prokletije",
        "shortDescription": "Spaziergang durch eine Gletscherwiese inmitten dolomitenhafter Kalkspitzen im Nationalpark Prokletije samt Einkehr in einer Talwirtschaft.",
        "longDescription": "Im äußersten Nordosten Montenegros oberhalb von Gusinje öffnet sich das Grebaje-Tal als eindrucksvolles Gletschertor zum Nationalpark Prokletije. Zwischen den senkrechten Kalkwänden von Karanfili und Maja Vukoces verbinden sich entspannte Talwanderungen oder geführte Aufstiege zur Volušnica mit herzhafter Bergküche in familiären Katuns.",
        "location": "Grebaje-Tal, Gusinje (NP Prokletije)",
        "bestTimeToVisit": "Juni–Oktober; warmes Alpenglühen an den Karanfili-Wänden ab 17:00 Uhr",
        "insiderTip": "Legen Sie unterwegs einen Halt an den Ali-Pascha-Quellen bei Gusinje ein und buchen Sie für Grattouren oberhalb des Tals einen lizenzierten Bergführer."
      },
      "es": {
        "title": "Valle de Grebaje — Anfiteatro kárstico de Prokletije",
        "shortDescription": "Camina por una pradera glaciar rodeada de agujas calizas al estilo de los Dolomitas en el Parque Nacional Prokletije, con almuerzo local de montaña.",
        "longDescription": "Escondido en el extremo noreste de Montenegro sobre Gusinje, el valle de Grebaje es la gran puerta glaciar del Parque Nacional Prokletije. Flanqueado por las paredes verticales de Karanfili y Maja Vukoces, combina paseos serenos por el fondo del valle o ascensiones guiadas hacia Volušnica con cocina casera de montaña en katuns familiares.",
        "location": "Valle de Grebaje, Gusinje (PN Prokletije)",
        "bestTimeToVisit": "Junio–octubre; luz dorada sobre las paredes de Karanfili a partir de las 17:00",
        "insiderTip": "Detente en los manantiales de Ali Pasha junto a Gusinje y contrata un guía de montaña acreditado si asciendes por encima del valle hacia Volušnica o Popadija."
      },
      "ru": {
        "title": "Долина Гребае — горный амфитеатр Проклетие",
        "shortDescription": "Прогулка по ледниковому лугу в окружении отвесных известняковых пиков национального парка Проклетие с обедом в горном хозяйстве.",
        "longDescription": "Укрытая на крайнем северо-востоке Черногории близ Гусинье долина Гребае служит величественными воротами в национальный парк Проклетие, который часто сравнивают с Доломитами. Под отвесными стенами Каранфили и Маи-Вукочес можно выбрать спокойную прогулку по долине или восхождение с гидом на хребет Волушница, завершив день домашним сыром и форелью в семейном катуне.",
        "location": "Долина Гребае, Гусинье (НП Проклетие)",
        "bestTimeToVisit": "Июнь–октябрь; золотой закатный свет на стенах Каранфили после 17:00",
        "insiderTip": "Загляните по дороге к источникам Али-паши у Гусинье, а для подъёма выше дна долины к Волушнице пригласите лицензированного местного гида."
      },
      "zh": {
        "title": "格雷巴耶冰川山谷 — 普罗克莱蒂耶国家公园",
        "shortDescription": "漫步在黑山普罗克莱蒂耶国家公园的翠绿冰川谷地，仰望媲美多洛米蒂的垂直石灰岩尖峰，并享山地农家午餐。",
        "longDescription": "隐匿于黑山东北角古西涅镇外的格雷巴耶山谷，是进入普罗克莱蒂耶国家公园最震撼的冰川门户，四周耸立着卡兰菲利峰与马亚武科切斯峰等陡峭喀斯特绝壁。无论是轻松漫步山谷草甸，还是随持证向导登临沃卢什尼察观景山脊，旅程终能在质朴山庄的现烤馅饼、高山奶酪与山溪鳟鱼中圆满收尾。",
        "location": "格雷巴耶山谷，古西涅（普罗克莱蒂耶国家公园）",
        "bestTimeToVisit": "6 月–10 月；17:00 后卡兰菲利岩壁常现金色余晖",
        "insiderTip": "沿途可先探访古西涅镇外的阿里帕夏泉；若计划离开谷底攀登沃卢什尼察或波帕迪亚山脊，请务必预约当地持证高山向导。"
      }
    }'::jsonb
  ),

  -- ---------------------------------------------------------------------------
  -- ME-NEW-03 -> me-durmitor-08: Piva Lake & Relocated Piva Monastery — Plužine
  -- ---------------------------------------------------------------------------
  (
    'me-durmitor-08',
    'Durmitor & Tara North',
    'Piva Lake Canyon Cruise & Relocated Piva Monastery',
    'Pivsko jezero — plovidba kanjonom i Manastir Piva',
    'History',
    'Glide across a luminous turquoise canyon fjord in Nature Park Piva and visit the 16th-century Piva Monastery relocated stone by stone above the reservoir.',
    'Plovidba nestvarno tirkiznim fjordom Parka prirode Piva i poseta manastiru Piva iz XVI veka, koji je kamen po kamen premešten iznad nivoa jezera.',
    'Carved along Montenegro’s northwestern border inside Nature Park Piva, Piva Lake (Pivsko jezero) stretches 45 kilometers between sheer limestone cliffs of electric turquoise water—formed by the towering Mratinje Dam in 1975. Pair a quiet small-boat cruise from Plužine through flooded canyon coves with a visit to the 16th-century Piva Monastery, whose entire stone nave and over 1,260 square meters of Renaissance-era frescoes were painstakingly dismantled and rebuilt on higher ground between 1969 and 1982.',
    'U severozapadnom delu Crne Gore, u okviru Parka prirode Piva, Pivsko jezero se proteže 45 kilometara između strmih krečnjačkih litica intenzivno tirkizne vode. Spojite mirnu plovidbu čamcem iz Plužina kroz potopljene kanjonske uvale sa obilaskom Manastira Piva iz XVI veka, čiji su zidovi i preko 1.260 kvadratnih metara fresaka između 1969. i 1982. godine strpljivo preneti kamen po kamen na bezbednu visoravan.',
    '/assets/countries/montenegro/me-durmitor-08.webp',
    '4 hours',
    '~1h 50m from Podgorica',
    110,
    'Plužine & Goransko, Nature Park Piva',
    'Plužine i Goransko, Park prirode Piva',
    '€25–€45 boat / Free monastery',
    'Car / Local Boat',
    43.1536,
    18.8408,
    'May–October; morning glass-calm water on the canyon bends before afternoon breeze',
    'Maj–oktobar; jutarnja mirna voda u kanjonu pre popodnevnog vetra',
    'Drive the carved rock-tunnel switchbacks above Plužine toward Trsa for the highest canyon vista, and allow unhurried time inside Piva Monastery’s frescoed nave (modest attire required).',
    'Popnite se serpentinama sa kamenim tunelima iznad Plužina ka Trsi za najlepši pogled na jezero, i odvojite dovoljno vremena za freskopis u Manastiru Piva (pristojna odeća obavezna).',
    ARRAY['Heritage', 'Scenic', 'Nature', 'Hidden Gem'],
    96,
    -1.2,
    -4.3,
    '{
      "regionSlug": "durmitor-tara-north",
      "equivalents": {"en": "Norwegian Fjords & Abu Simbel Relocation Heritage"},
      "energy": 4.0,
      "social": 3.5,
      "luxury": 5.0,
      "urbanity": 1.5,
      "nature": 9.6,
      "seasonality": "spring-fall",
      "budgetLevel": "moderate",
      "recommendedVisitDuration": 240,
      "website": "https://parkpiva.com",
      "mediaReviewStatus": "HUMAN_APPROVED",
      "mediaApprovedBy": "Creator (office@idemo.group)",
      "mediaApprovedAt": "2026-12-17",
      "mediaApprovedCode": "ME-NEW-03-B",
      "mediaAttribution": "SarahTz / Wikimedia Commons (CC BY 2.0) — File:Bridge at Pluzine, Durmitor National Park, Montenegro (14890361468).jpg"
    }'::jsonb,
    '{
      "en": {
        "title": "Piva Lake Canyon Cruise & Relocated Piva Monastery",
        "shortDescription": "Glide across a luminous turquoise canyon fjord in Nature Park Piva and visit the 16th-century Piva Monastery relocated stone by stone above the reservoir.",
        "longDescription": "Carved along Montenegro’s northwestern border inside Nature Park Piva, Piva Lake (Pivsko jezero) stretches 45 kilometers between sheer limestone cliffs of electric turquoise water—formed by the towering Mratinje Dam in 1975. Pair a quiet small-boat cruise from Plužine through flooded canyon coves with a visit to the 16th-century Piva Monastery, whose entire stone nave and over 1,260 square meters of Renaissance-era frescoes were painstakingly dismantled and rebuilt on higher ground between 1969 and 1982.",
        "location": "Plužine & Goransko, Nature Park Piva",
        "bestTimeToVisit": "May–October; morning glass-calm water on the canyon bends before afternoon breeze",
        "insiderTip": "Drive the carved rock-tunnel switchbacks above Plužine toward Trsa for the highest canyon vista, and allow unhurried time inside Piva Monastery’s frescoed nave (modest attire required)."
      },
      "sr": {
        "title": "Pivsko jezero — plovidba kanjonom i Manastir Piva",
        "shortDescription": "Plovidba nestvarno tirkiznim fjordom Parka prirode Piva i poseta manastiru Piva iz XVI veka, koji je kamen po kamen premešten iznad nivoa jezera.",
        "longDescription": "U severozapadnom delu Crne Gore, u okviru Parka prirode Piva, Pivsko jezero se proteže 45 kilometara između strmih krečnjačkih litica intenzivno tirkizne vode. Spojite mirnu plovidbu čamcem iz Plužina kroz potopljene kanjonske uvale sa obilaskom Manastira Piva iz XVI veka, čiji su zidovi i preko 1.260 kvadratnih metara fresaka između 1969. i 1982. godine strpljivo preneti kamen po kamen na bezbednu visoravan.",
        "location": "Plužine i Goransko, Park prirode Piva",
        "bestTimeToVisit": "Maj–oktobar; jutarnja mirna voda u kanjonu pre popodnevnog vetra",
        "insiderTip": "Popnite se serpentinama sa kamenim tunelima iznad Plužina ka Trsi za najlepši pogled na jezero, i odvojite dovoljno vremena za freskopis u Manastiru Piva (pristojna odeća obavezna)."
      },
      "hu": {
        "title": "Piva-tó kanyonhajózás és az áthelyezett Piva-kolostor",
        "shortDescription": "Hajókirándulás a Piva Natúrpark türkiz kanyonfjordján és látogatás a XVI. századi, kőről kőre áthelyezett Piva-kolostorban.",
        "longDescription": "Montenegró északnyugati részén, a Piva Natúrparkban húzódik 45 kilométeren át a meredek mészkőfalak közé szorított, élénk türkiz Piva-tó. A plužinei csónaktúra tökéletesen kiegészül a XVI. századi Piva-kolostor felkeresésével, amelynek teljes kőtemplomát és 1260 m² freskóját 1969 és 1982 között kőről kőre telepítették magasabb fekvésű területre.",
        "location": "Plužine és Goransko, Piva Natúrpark",
        "bestTimeToVisit": "Május–október; reggel tükörsima víz a kanyonban",
        "insiderTip": "Autózzon fel a Plužine feletti sziklaalagutas szerpentinen Trsa irányába a legszebb panorámáért, a kolostorban pedig szánjon időt a freskókra (visszafogott öltözet ajánlott)."
      },
      "de": {
        "title": "Piva-Stausee-Bootsfahrt & versetztes Kloster Piva",
        "shortDescription": "Gleiten Sie über den türkisfarbenen Canyon-Fjord im Naturpark Piva und besuchen Sie das Stein für Stein versetzte Kloster Piva aus dem 16. Jahrhundert.",
        "longDescription": "Im Nordwesten Montenegros erstreckt sich der Piva-See über 45 Kilometer zwischen steilen Kalkwänden in intensivem Türkis. Verbinden Sie eine ruhige Bootsfahrt ab Plužine mit dem Besuch des Klosters Piva aus dem 16. Jahrhundert, dessen gesamte Kirche samt über 1.260 Quadratmetern Fresken zwischen 1969 und 1982 behutsam abgetragen und oberhalb des Wasserspiegels neu errichtet wurde.",
        "location": "Plužine & Goransko, Naturpark Piva",
        "bestTimeToVisit": "Mai–Oktober; morgens spiegelglattes Wasser in den Schluchtschleifen",
        "insiderTip": "Fahren Sie die in den Fels gehauenen Kehrentunnel oberhalb von Plužine Richtung Trsa hinauf und planen Sie ausreichend Ruhezeit für die Fresken im Kloster Piva ein."
      },
      "es": {
        "title": "Crucero por el Lago Piva y Monasterio trasladado de Piva",
        "shortDescription": "Navega por un fiordo kárstico de aguas turquesas en el Parque Natural Piva y descubre el monasterio del siglo XVI trasladado piedra a piedra.",
        "longDescription": "En el noroeste de Montenegro, dentro del Parque Natural Piva, el lago Piva se extiende 45 kilómetros entre escarpados muros de caliza y aguas de un turquesa intenso. Combina una tranquila travesía en barca desde Plužine con la visita al monasterio de Piva del siglo XVI, desmontado y reconstruido íntegramente con más de 1.260 m² de frescos entre 1969 y 1982.",
        "location": "Plužine y Goransko, Parque Natural Piva",
        "bestTimeToVisit": "Mayo–octubre; aguas serenas por la mañana antes de la brisa vespertina",
        "insiderTip": "Recorre las curvas con túneles excavados en roca sobre Plužine rumbo a Trsa para la mejor panorámica y dedica tiempo pausado a los frescos del monasterio."
      },
      "ru": {
        "title": "Пивское озеро и перенесённый монастырь Пива",
        "shortDescription": "Прогулка по бирюзовому каньонному фьорду природного парка Пива и визит в монастырь XVI века, перенесённый камень за камнем.",
        "longDescription": "На северо-западе Черногории в природном парке Пива на 45 километров тянется Пивское озеро — глубокий бирюзовый фьорд в отвесных известняковых скалах. Совместите прогулку на лодке из Плужине с посещением монастыря Пива XVI века, чей храм и более 1 260 квадратных метров фресок в 1969–1982 годах бережно разобрали и восстановили выше уровня воды.",
        "location": "Плужине и Горанско, Природный парк Пива",
        "bestTimeToVisit": "Май–октябрь; зеркальная утренняя гладь до дневного ветра",
        "insiderTip": "Поднимитесь по вырубленному в скале серпантину с тоннелями над Плужине в сторону Трсы ради лучшей панорамы и не спешите при осмотре фресок монастыря."
      },
      "zh": {
        "title": "皮瓦湖峡湾巡游与整体迁建皮瓦修道院",
        "shortDescription": "泛舟黑山皮瓦自然公园的翡翠松石蓝峡湾，并探访十六世纪逐石拆迁重建于高地之上的皮瓦修道院。",
        "longDescription": "位于黑山西北部皮瓦自然公园内的皮瓦湖绵延四十五公里，峭壁夹峙着宛如北欧峡湾般的澄澈松石蓝湖水。从普卢日内乘小船漫游淹没峡谷湾汊后，可前往十六世纪皮瓦修道院——1969 至 1982 年间，工匠将整座石砌教堂及逾 1,260 平方米壁画逐块编号拆迁至湖岸高地完整复原。",
        "location": "普卢日内与戈兰斯科，皮瓦自然公园",
        "bestTimeToVisit": "5 月–10 月；清晨午风起前峡湾水面如镜",
        "insiderTip": "驾车沿普卢日内上方开凿于悬崖岩壁的隧道盘山路驶向特尔萨可俯瞰全景；进入修道院欣赏壁画需着装得体。"
      }
    }'::jsonb
  ),

  -- ---------------------------------------------------------------------------
  -- ME-NEW-04 -> me-durmitor-09: Bobotov Kuk Guided Alpine Ascent — Durmitor
  -- ---------------------------------------------------------------------------
  (
    'me-durmitor-09',
    'Durmitor & Tara North',
    'Bobotov Kuk Guided Alpine Ascent (2,523 m)',
    'Bobotov kuk — vođeni planinarski uspon na vrh Durmitora (2.523 m)',
    'Nature',
    'Climb Durmitor’s signature 2,523-meter limestone pyramid with a certified mountain guide for sweeping views straight down onto emerald Škrčko Lake.',
    'Uspon sa licenciranim planinskim vodičem na čuveni vrh Durmitora (2.523 m), sa spektakularnim pogledom na Škrčka jezera i dinarske masive.',
    'Rising 2,523 meters at the heart of UNESCO-listed Durmitor National Park, Bobotov Kuk is Montenegro’s quintessential alpine summit. Starting from the high Sedlo Pass (1,907 m) with an accredited mountain guide, the trail crosses rolling glacial cirques, limestone scree saddles, and short cable-assisted summit rock before opening onto a 360-degree panorama directly above Veliko Škrčko Jezero and stretching on clear mornings all the way to Prokletije and the Adriatic horizon.',
    'Sa 2.523 metra nadmorske visine u srcu Nacionalnog parka Durmitor, Bobotov kuk predstavlja najprepoznatljiviji planinarski vrh Crne Gore. Polazeći sa prevoja Sedlo (1.907 m) u pratnji licenciranog planinskog vodiča, staza prelazi preko glečerskih cirkova, Zelenog vira i završnog osiguranog stenovitog grebena, nagrađujući planinare pogledom pravo na smaragdno Veliko Škrčko jezero i čitav dinarski horizont.',
    '/assets/countries/montenegro/me-durmitor-09.webp',
    '6 hours',
    '~1h 55m from Podgorica',
    115,
    'Sedlo Pass & Bobotov Kuk, Durmitor NP',
    'Prevoj Sedlo i Bobotov kuk, NP Durmitor',
    '€5 park entry + €90–€150 guide',
    'Car + Licensed Alpine Guide',
    43.1281,
    19.0339,
    'Late June through September when upper snowfields melt and morning skies stay stable',
    'Kraj juna do septembra kada se povuku snežnici i jutra budu stabilna',
    'Start from Sedlo Pass no later than 07:30 to beat midday cumulus build-up and exposed ridge heat; proper ankle-support hiking boots, windproof shell, and 2 liters of water are essential, and a certified local guide is strongly advised for the exposed summit scramble.',
    'Krenite sa prevoja Sedlo najkasnije u 07:30 pre popodnevnih oblaka; čvrste planinarske cipele, vetrovka i 2 litra vode su obavezni, a za završni eksponirani uspon preporučuje se licencirani lokalni vodič.',
    ARRAY['Adventure', 'Active', 'Panoramic', 'Iconic'],
    96,
    4.8,
    -4.9,
    '{
      "regionSlug": "durmitor-tara-north",
      "equivalents": {"en": "Triglav & Julian Alps Classic Limestone Summit"},
      "energy": 9.2,
      "social": 3.5,
      "luxury": 3.5,
      "urbanity": 1.0,
      "nature": 9.9,
      "seasonality": "summer",
      "budgetLevel": "moderate",
      "recommendedVisitDuration": 360,
      "website": "https://nparkovi.me",
      "mediaReviewStatus": "HUMAN_APPROVED",
      "mediaApprovedBy": "Creator (office@idemo.group)",
      "mediaApprovedAt": "2026-12-17",
      "mediaApprovedCode": "ME-NEW-04-A",
      "mediaAttribution": "Mercy / Wikimedia Commons (CC BY-SA 3.0) — File:Durmitor - Škrčko jezero.jpg"
    }'::jsonb,
    '{
      "en": {
        "title": "Bobotov Kuk Guided Alpine Ascent (2,523 m)",
        "shortDescription": "Climb Durmitor’s signature 2,523-meter limestone pyramid with a certified mountain guide for sweeping views straight down onto emerald Škrčko Lake.",
        "longDescription": "Rising 2,523 meters at the heart of UNESCO-listed Durmitor National Park, Bobotov Kuk is Montenegro’s quintessential alpine summit. Starting from the high Sedlo Pass (1,907 m) with an accredited mountain guide, the trail crosses rolling glacial cirques, limestone scree saddles, and short cable-assisted summit rock before opening onto a 360-degree panorama directly above Veliko Škrčko Jezero and stretching on clear mornings all the way to Prokletije and the Adriatic horizon.",
        "location": "Sedlo Pass & Bobotov Kuk, Durmitor NP",
        "bestTimeToVisit": "Late June through September when upper snowfields melt and morning skies stay stable",
        "insiderTip": "Start from Sedlo Pass no later than 07:30 to beat midday cumulus build-up and exposed ridge heat; proper ankle-support hiking boots, windproof shell, and 2 liters of water are essential, and a certified local guide is strongly advised for the exposed summit scramble."
      },
      "sr": {
        "title": "Bobotov kuk — vođeni planinarski uspon na vrh Durmitora (2.523 m)",
        "shortDescription": "Uspon sa licenciranim planinskim vodičem na čuveni vrh Durmitora (2.523 m), sa spektakularnim pogledom na Škrčka jezera i dinarske masive.",
        "longDescription": "Sa 2.523 metra nadmorske visine u srcu Nacionalnog parka Durmitor, Bobotov kuk predstavlja najprepoznatljiviji planinarski vrh Crne Gore. Polazeći sa prevoja Sedlo (1.907 m) u pratnji licenciranog planinskog vodiča, staza prelazi preko glečerskih cirkova, Zelenog vira i završnog osiguranog stenovitog grebena, nagrađujući planinare pogledom pravo na smaragdno Veliko Škrčko jezero i čitav dinarski horizont.",
        "location": "Prevoj Sedlo i Bobotov kuk, NP Durmitor",
        "bestTimeToVisit": "Kraj juna do septembra kada se povuku snežnici i jutra budu stabilna",
        "insiderTip": "Krenite sa prevoja Sedlo najkasnije u 07:30 pre popodnevnih oblaka; čvrste planinarske cipele, vetrovka i 2 litra vode su obavezni, a za završni eksponirani uspon preporučuje se licencirani lokalni vodič."
      },
      "hu": {
        "title": "Bobotov Kuk vezetett magashegyi csúcstúra (2523 m)",
        "shortDescription": "Vezetett túra a Durmitor 2523 méteres mészkőpiramisára, lenyűgöző panorámával a smaragdzöld Škrčko-tóra.",
        "longDescription": "Az UNESCO-listás Durmitor Nemzeti Park szívében magasodó 2523 méteres Bobotov Kuk Montenegró legikonikusabb hegycsúcsa. Az 1907 méteres Sedlo-hágóból indulva, képzett hegyivezetővel gleccserkatlanokon és biztosított sziklás csúcsszakaszon át jutunk fel a Veliko Škrčko-tó fölé emelkedő 360 fokos kilátásra.",
        "location": "Sedlo-hágó és Bobotov Kuk, Durmitor NP",
        "bestTimeToVisit": "Június végétől szeptemberig, stabil reggeli időjárásban",
        "insiderTip": "Induljon a Sedlo-hágóról legkésőbb 07:30-kor; bokát tartó túrabakancs, szélkabát, 2 liter víz és a kitett csúcsgerinchez helyi hegyivezető erősen ajánlott."
      },
      "de": {
        "title": "Geführte Alpinbesteigung des Bobotov Kuk (2.523 m)",
        "shortDescription": "Besteigen Sie mit einem zertifizierten Bergführer die 2.523 Meter hohe Kalkpyramide des Durmitor mit Tiefblick auf den smaragdgrünen Škrčko-See.",
        "longDescription": "Im Herzen des UNESCO-Nationalparks Durmitor erhebt sich der 2.523 Meter hohe Bobotov Kuk als bedeutendster Alpingipfel Montenegros. Vom 1.907 Meter hohen Sedlo-Pass führt die Tour über Gletscherkare und kurze drahtseilversicherte Felspassagen zu einem weiten Rundblick über den Veliko Škrčko Jezero bis zu den Prokletije-Bergen.",
        "location": "Sedlo-Pass & Bobotov Kuk, NP Durmitor",
        "bestTimeToVisit": "Ende Juni bis September bei schneefreien Hochlagen und stabilen Morgenstunden",
        "insiderTip": "Starten Sie spätestens um 07:30 Uhr am Sedlo-Pass; knöchelhohe Bergschuhe, Windschutz, 2 Liter Wasser und ein lokaler Bergführer für den exponierten Gipfelgrat sind unerlässlich."
      },
      "es": {
        "title": "Ascensión alpina guiada al Bobotov Kuk (2.523 m)",
        "shortDescription": "Corona la pirámide caliza de 2.523 metros del Durmitor junto a un guía acreditado y contempla el lago glaciar Škrčko bajo tus pies.",
        "longDescription": "Alzándose a 2.523 metros en el corazón del Parque Nacional Durmitor (UNESCO), el Bobotov Kuk es la cumbre alpina por excelencia de Montenegro. Partiendo del paso de Sedlo (1.907 m) con guía titulado, la ruta atraviesa circos glaciares y un tramo final equipado con cable hasta una panorámica de 360 grados sobre el lago Veliko Škrčko.",
        "location": "Paso de Sedlo y Bobotov Kuk, PN Durmitor",
        "bestTimeToVisit": "Finales de junio a septiembre, con senderos sin nieve y mañanas despejadas",
        "insiderTip": "Sal desde el paso de Sedlo antes de las 07:30; botas de caña alta, cortavientos, 2 litros de agua y guía local titulado son esenciales para la cresta final."
      },
      "ru": {
        "title": "Восхождение с гидом на Боботов Кук (2 523 м)",
        "shortDescription": "Подъём с аккредитованным горным гидом на главную известняковую вершину Дурмитора (2 523 м) с видом прямо на изумрудное Шкрчское озеро.",
        "longDescription": "Возвышаясь на 2 523 метра в самом сердце национального парка Дурмитор (ЮНЕСКО), Боботов Кук является главной альпийской вершиной Черногории. Маршрут от перевала Седло (1 907 м) с опытным гидом проходит через ледниковые цирки и короткий страховочный скальный участок, открывая панораму на Большое Шкрчское озеро и хребты Проклетие.",
        "location": "Перевал Седло и Боботов Кук, НП Дурмитор",
        "bestTimeToVisit": "С конца июня по сентябрь при ясной утренней погоде без снежников",
        "insiderTip": "Выходите с перевала Седло не позднее 07:30; обязательны треккинговые ботинки, ветровка, 2 литра воды и сопровождение сертифицированного гида на скальном гребне."
      },
      "zh": {
        "title": "博博托夫库克峰向导高山攀登（2,523 米）",
        "shortDescription": "随持证高山向导登临杜米托尔国家公园 2,523 米石灰岩主峰，俯瞰深嵌冰斗的翡翠什克尔奇科高山湖。",
        "longDescription": "矗立于联合国教科文组织世界遗产杜米托尔国家公园腹地的博博托夫库克峰（2,523 米），是黑山最具代表性的阿尔卑斯式峰顶。从海拔 1,907 米的塞德洛山口出发，随持证向导穿越冰川槽谷、碎石鞍部及短段铁索辅助岩脊，登顶即可 360 度俯瞰碧绿的大什克尔奇科湖与辽阔迪纳拉群峰。",
        "location": "塞德洛山口与博博托夫库克峰，杜米托尔国家公园",
        "bestTimeToVisit": "6 月底至 9 月高海拔积雪消融、清晨天晴少云时",
        "insiderTip": "请最晚于 07:30 从塞德洛山口出发以避开午后积云；务必穿着高帮登山鞋、备齐防风层与至少 2 升水，顶峰暴露岩脊强烈建议由当地持证向导带领。"
      }
    }'::jsonb
  ),

  -- ---------------------------------------------------------------------------
  -- ME-NEW-05 -> me-ulcinj-06: Velika Plaža Dawn Walk & Kitesurfing — Ulcinj
  -- ---------------------------------------------------------------------------
  (
    'me-ulcinj-06',
    'Ulcinj & Bar Coast',
    'Velika Plaža Dawn Walk & Adriatic Kitesurfing',
    'Velika plaža u Ulcinju — jutarnja šetnja i kajtsurfing',
    'Wellbeing',
    'Walk miles of uncrowded mineral-rich dark sand at sunrise along Montenegro’s 13-kilometer shoreline, then catch reliable afternoon Maestral winds for kitesurfing.',
    'Kilometri mirnog tamnog peska u svitanje duž najduže plaže Jadrana, a popodne savršen maestral za kajtsurfing kod Ušća Bojane.',
    'Stretching thirteen uninterrupted kilometers from Ulcinj to the mouth of the Bojana River, Velika Plaža is the longest continuous sandy beach on the Adriatic—prized for its ultra-fine dark volcanic-mineral sand and wide, shallow horizon. Arrive at sunrise for solitary barefoot walking along empty surf with zero resort congestion; by early afternoon, steady thermal Maestral breezes turn the southern kitesurfing zones near Ada Bojana into one of Europe’s premier wind-sports coasts.',
    'Prostirući se čak trinaest neprekidnih kilometara od Ulcinja do ušća Bojane, Velika plaža je najduža peščana plaža na Jadranu, čuvena po finom tamnom mineralnom pesku i prostranom plićaku. U ranim jutarnjim satima obala pripada tišini i dugim šetnjama pored talasa, dok od ranog popodneva stabilan maestral pretvara južni deo ka Adi Bojani u jedan od najboljih kajtsurfing centara Evrope.',
    '/assets/countries/montenegro/me-ulcinj-06.webp',
    '3.5 hours',
    '~1h 15m from Podgorica',
    74,
    'Velika Plaža, Ulcinj Coast',
    'Velika plaža, Ulcinj',
    'Free walk / €60–€90 kite lesson',
    'Car / Taxi',
    41.8942,
    19.2994,
    '06:30–09:00 for serene empty shoreline walks; 13:30–18:00 (May–September) for Maestral kitesurfing',
    '06:30–09:00 za mirne jutarnje šetnje bez gužve; 13:30–18:00 (maj–septembar) za kajtsurfing na maestralu',
    'Head toward the southernmost kilometer near the Bojana River mouth for the widest wild-dune stretches, and pair an afternoon kitesurfing session with sunset grilled fish on Ada Bojana’s stilt decks.',
    'Krenite ka južnom kraju plaže bliže ušću Bojane za najšire prirodne dine, a popodnevni kajtsurfing zaokružite večerom na drvenim sojenicama Ade Bojane.',
    ARRAY['Sea', 'Wellness', 'Active', 'Bohemian'],
    93,
    2.6,
    -3.7,
    '{
      "regionSlug": "ulcinj-bar-coast",
      "equivalents": {"en": "Tarifa (Spain) & Comporta Endless Sand Horizon"},
      "energy": 6.0,
      "social": 5.0,
      "luxury": 4.5,
      "urbanity": 1.5,
      "nature": 9.3,
      "seasonality": "spring-fall",
      "budgetLevel": "low",
      "recommendedVisitDuration": 210,
      "website": "https://ulcinj.travel",
      "mediaReviewStatus": "HUMAN_APPROVED",
      "mediaApprovedBy": "Creator (office@idemo.group)",
      "mediaApprovedAt": "2026-12-17",
      "mediaApprovedCode": "ME-NEW-05-A",
      "mediaAttribution": "Mladifilozof / Wikimedia Commons (CC BY-SA 4.0) — File:Ada bojana plaza.jpg"
    }'::jsonb,
    '{
      "en": {
        "title": "Velika Plaža Dawn Walk & Adriatic Kitesurfing",
        "shortDescription": "Walk miles of uncrowded mineral-rich dark sand at sunrise along Montenegro’s 13-kilometer shoreline, then catch reliable afternoon Maestral winds for kitesurfing.",
        "longDescription": "Stretching thirteen uninterrupted kilometers from Ulcinj to the mouth of the Bojana River, Velika Plaža is the longest continuous sandy beach on the Adriatic—prized for its ultra-fine dark volcanic-mineral sand and wide, shallow horizon. Arrive at sunrise for solitary barefoot walking along empty surf with zero resort congestion; by early afternoon, steady thermal Maestral breezes turn the southern kitesurfing zones near Ada Bojana into one of Europe’s premier wind-sports coasts.",
        "location": "Velika Plaža, Ulcinj Coast",
        "bestTimeToVisit": "06:30–09:00 for serene empty shoreline walks; 13:30–18:00 (May–September) for Maestral kitesurfing",
        "insiderTip": "Head toward the southernmost kilometer near the Bojana River mouth for the widest wild-dune stretches, and pair an afternoon kitesurfing session with sunset grilled fish on Ada Bojana’s stilt decks."
      },
      "sr": {
        "title": "Velika plaža u Ulcinju — jutarnja šetnja i kajtsurfing",
        "shortDescription": "Kilometri mirnog tamnog peska u svitanje duž najduže plaže Jadrana, a popodne savršen maestral za kajtsurfing kod Ušća Bojane.",
        "longDescription": "Prostirući se čak trinaest neprekidnih kilometara od Ulcinja do ušća Bojane, Velika plaža je najduža peščana plaža na Jadranu, čuvena po finom tamnom mineralnom pesku i prostranom plićaku. U ranim jutarnjim satima obala pripada tišini i dugim šetnjama pored talasa, dok od ranog popodneva stabilan maestral pretvara južni deo ka Adi Bojani u jedan od najboljih kajtsurfing centara Evrope.",
        "location": "Velika plaža, Ulcinj",
        "bestTimeToVisit": "06:30–09:00 za mirne jutarnje šetnje bez gužve; 13:30–18:00 (maj–septembar) za kajtsurfing na maestralu",
        "insiderTip": "Krenite ka južnom kraju plaže bliže ušću Bojane za najšire prirodne dine, a popodnevni kajtsurfing zaokružite večerom na drvenim sojenicama Ade Bojane."
      },
      "hu": {
        "title": "Velika Plaža — Hajnali séta és kitesurfing Ulcinjban",
        "shortDescription": "Kilométereken át tartó csendes, sötét ásványi homokos part napkeltekor, délután pedig megbízható maestrál szél kitesurfinghez.",
        "longDescription": "Az Ulcinjtól a Bojana folyó torkolatáig tizenhárom kilométeren át húzódó Velika Plaža az Adria leghosszabb homokos partja. Napkeltekor zavartalan tengerparti sétákat kínál, kora délutántól pedig az egyenletes maestrál szél Európa egyik legkedveltebb kitesurfing helyszínévé varázsolja a déli szakaszt.",
        "location": "Velika Plaža, Ulcinj partvidék",
        "bestTimeToVisit": "06:30–09:00 csendes sétához; 13:30–18:00 (május–szeptember) kitesurfinghez",
        "insiderTip": "Válassza a Bojana torkolatához közeli déli dűnéket a legnagyobb nyugalomért, a délutáni csúszást pedig zárja naplementés halvacsorával Ada Bojana cölöpházain."
      },
      "de": {
        "title": "Velika Plaža — Morgenspaziergang & Kitesurfen bei Ulcinj",
        "shortDescription": "Kilometerlanger, ruhiger dunkler Mineralsand im Morgenlicht entlang Montenegros 13-Kilometer-Küste und zuverlässiger Maestral zum Kitesurfen.",
        "longDescription": "Über dreizehn ununterbrochene Kilometer von Ulcinj bis zur Bojana-Mündung erstreckt sich Velika Plaža als längster Sandstrand der Adria. Im ersten Morgenlicht gehört der feine dunkle Sand stillen Barfußspaziergängen; ab dem frühen Nachmittag macht der konstante Maestral den Südabschnitt nahe Ada Bojana zu einem erstklassigen Kitesurf-Revier.",
        "location": "Velika Plaža, Küste von Ulcinj",
        "bestTimeToVisit": "06:30–09:00 Uhr für ruhige Spaziergänge; 13:30–18:00 Uhr (Mai–September) zum Kitesurfen",
        "insiderTip": "Wählen Sie den südlichsten Strandabschnitt nahe der Bojana-Mündung für weite Naturdünen und verbinden Sie den Nachmittag mit frischem Fisch bei Sonnenuntergang auf Ada Bojana."
      },
      "es": {
        "title": "Velika Plaža — Paseo al amanecer y kitesurf en Ulcinj",
        "shortDescription": "Recorre kilómetros de arena oscura mineral sin multitudes al alba y aprovecha el viento Maestral vespertino para practicar kitesurf.",
        "longDescription": "Con trece kilómetros ininterrumpidos entre Ulcinj y la desembocadura del río Bojana, Velika Plaža es la playa de arena más larga del Adriático. Al amanecer ofrece caminatas solitarias junto al oleaje, mientras que por la tarde la brisa térmica del Maestral convierte su tramo sur junto a Ada Bojana en un referente europeo del kitesurf.",
        "location": "Velika Plaža, costa de Ulcinj",
        "bestTimeToVisit": "06:30–09:00 para caminar en calma; 13:30–18:00 (mayo–septiembre) para kitesurf",
        "insiderTip": "Acércate al extremo sur junto a la desembocadura del Bojana para disfrutar de dunas abiertas y termina el día cenando pescado a la brasa sobre el río en Ada Bojana."
      },
      "ru": {
        "title": "Велика-Плажа в Улцине — рассветная прогулка и кайтсёрфинг",
        "shortDescription": "Километры пустынного тёмного минерального песка на рассвете и ровный дневной ветер мистраль для кайтсёрфинга у устья Бояны.",
        "longDescription": "Протянувшись на тринадцать километров от Улциня до устья реки Бояна, Велика-Плажа является самым длинным песчаным пляжем Адриатики. На рассвете здесь царит полная тишина для неспешных прогулок вдоль прибоя, а после полудня устойчивый термальный мистраль превращает южную часть у Ада-Бояны в один из лучших центров кайтсёрфинга Европы.",
        "location": "Велика-Плажа, побережье Улциня",
        "bestTimeToVisit": "06:30–09:00 для уединённых прогулок; 13:30–18:00 (май–сентябрь) для кайтсёрфинга",
        "insiderTip": "Отправляйтесь к южной оконечности ближе к устью Бояны ради широких природных дюн, а после дневной сессии поужинайте свежей рыбой на террасах Ада-Бояны."
      },
      "zh": {
        "title": "乌尔齐尼大沙滩 — 晨曦漫步与亚得里亚风筝冲浪",
        "shortDescription": "清晨独享黑山 13 公里富含矿物质的深色细沙滩，午后乘稳定西北季风在博亚纳河口畅享风筝冲浪。",
        "longDescription": "从乌尔齐尼绵延十三公里直抵博亚纳河入海口的大沙滩，是亚得里亚海最长的连续天然沙滩。黎明时分海岸空阔宁静，极宜赤足漫步观海；午后起稳定吹拂的马埃斯特拉尔海风则让靠近阿达博亚纳的南端海域化身欧洲一流风筝冲浪胜地。",
        "location": "大沙滩，乌尔齐尼海岸",
        "bestTimeToVisit": "06:30–09:00 适合静谧晨步；5 月–9 月 13:30–18:00 适合风筝冲浪",
        "insiderTip": "前往靠近博亚纳河口的最南端可享开阔原生沙丘；午后冲浪结束后，不妨在阿达博亚纳河畔高脚木屋享用日落碳烤海鱼。"
      }
    }'::jsonb
  )
)
INSERT INTO public.recommendations (
  source_id,
  country_code,
  service_area_id,
  title_en,
  title_sr,
  category,
  short_description_en,
  short_description_sr,
  long_description_en,
  long_description_sr,
  image_url,
  duration,
  travel_time,
  travel_time_minutes,
  location_en,
  location_sr,
  estimated_cost,
  preferred_transport,
  latitude,
  longitude,
  best_time_to_visit_en,
  best_time_to_visit_sr,
  insider_tip_en,
  insider_tip_sr,
  moods,
  ranking_score,
  coordinate_x,
  coordinate_y,
  metadata,
  translations,
  is_published
)
SELECT
  s.source_id,
  'ME',
  (
    SELECT sa.id
    FROM public.service_areas sa
    WHERE sa.name_en = s.area_name_en
      AND sa.country_code = 'ME'
    LIMIT 1
  ),
  s.title_en,
  s.title_sr,
  s.category,
  s.short_description_en,
  s.short_description_sr,
  s.long_description_en,
  s.long_description_sr,
  s.image_url,
  s.duration,
  s.travel_time,
  s.travel_time_minutes,
  s.location_en,
  s.location_sr,
  s.estimated_cost,
  s.preferred_transport,
  s.latitude,
  s.longitude,
  s.best_time_to_visit_en,
  s.best_time_to_visit_sr,
  s.insider_tip_en,
  s.insider_tip_sr,
  s.moods,
  s.ranking_score,
  s.coordinate_x,
  s.coordinate_y,
  s.metadata,
  s.translations,
  FALSE -- Strictly UNPUBLISHED DRAFT until Creator Gate 5 publication (Principle 30)
FROM me_phase3_drafts s
ON CONFLICT (source_id) DO UPDATE SET
  country_code = EXCLUDED.country_code,
  service_area_id = COALESCE(EXCLUDED.service_area_id, public.recommendations.service_area_id),
  title_en = EXCLUDED.title_en,
  title_sr = EXCLUDED.title_sr,
  category = EXCLUDED.category,
  short_description_en = EXCLUDED.short_description_en,
  short_description_sr = EXCLUDED.short_description_sr,
  long_description_en = EXCLUDED.long_description_en,
  long_description_sr = EXCLUDED.long_description_sr,
  image_url = EXCLUDED.image_url,
  duration = EXCLUDED.duration,
  travel_time = EXCLUDED.travel_time,
  travel_time_minutes = EXCLUDED.travel_time_minutes,
  location_en = EXCLUDED.location_en,
  location_sr = EXCLUDED.location_sr,
  estimated_cost = EXCLUDED.estimated_cost,
  preferred_transport = EXCLUDED.preferred_transport,
  latitude = EXCLUDED.latitude,
  longitude = EXCLUDED.longitude,
  best_time_to_visit_en = EXCLUDED.best_time_to_visit_en,
  best_time_to_visit_sr = EXCLUDED.best_time_to_visit_sr,
  insider_tip_en = EXCLUDED.insider_tip_en,
  insider_tip_sr = EXCLUDED.insider_tip_sr,
  moods = EXCLUDED.moods,
  ranking_score = EXCLUDED.ranking_score,
  coordinate_x = EXCLUDED.coordinate_x,
  coordinate_y = EXCLUDED.coordinate_y,
  metadata = COALESCE(public.recommendations.metadata, '{}'::jsonb) || EXCLUDED.metadata,
  translations = EXCLUDED.translations,
  is_published = public.recommendations.is_published;

-- -----------------------------------------------------------------------------
-- 3. EDITORIAL TEXT ENRICHMENTS ONLY ON 5 EXISTING MONTENEGRO RECOMMENDATIONS
--    STRICT PRINCIPLE 40 LOCK: image_url & is_published ARE NEVER MODIFIED!
-- -----------------------------------------------------------------------------

-- 3A. me-skadar-01 (Pavlova Strana & Rijeka Crnojevića — enhanced vantage & historic context)
UPDATE public.recommendations
SET
  long_description_en = 'At Pavlova Strana overlook, the Crnojević River curls around a pine-covered karst hill in a dramatic emerald horseshoe curve that defines Montenegro’s interior beauty. Descend to the nineteenth-century stone town below—once home to the Balkans’ earliest Cyrillic printing press at Obod—for a quiet wooden boat cruise through lotus carpets toward open Lake Skadar.',
  long_description_sr = 'Sa vidikovca Pavlova strana pruža se najpoznatiji pogled na smaragdnu potkovicu Rijeke Crnojevića, simbol unutrašnjosti Crne Gore. Spustite se potom do starog kamenog gradića ispod Oboda—mesta prve ćirilične štamparije na Balkanu—i zaplovite tradicionalnim drvenim čunom kroz polja lokvanja ka prostranstvu Skadarskog jezera.',
  insider_tip_en = 'Stop at the Pavlova Strana roadside stone terrace first in morning mist before descending to Danilo’s Stone Bridge pier; ask your local skipper to cut the engine inside the lily channels.',
  insider_tip_sr = 'Prvo zastanite na kamenoj terasi vidikovca Pavlova strana u jutarnjoj izmaglici, pa se spustite do Danilovog mosta i zamolite čamdžiju da ugasi motor u kanalima lokvanja.',
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'editorialEnrichmentPhase3', '2026-12-17',
    'editorialEnrichmentApprovedBy', 'Creator (office@idemo.group)',
    'imageLock', 'KEEP_CURRENT'
  )
WHERE source_id = 'me-skadar-01'
  AND country_code = 'ME';

-- 3B. me-durmitor-01 (Crno Jezero — seasonal water-link & quiet dawn rhythm)
UPDATE public.recommendations
SET
  long_description_en = 'The jewel of UNESCO-listed Durmitor National Park, Crno Jezero consists of two connected glacial lakes—Veliko and Malo Jezero—fed by snowmelt waterfalls cascading down Medjed Peak. In late summer the narrow isthmus emerges dry enough to cross on foot, while early morning light mirrors black pine forests and towering alpine rock walls across glassy emerald water.',
  long_description_sr = 'Dragulj Nacionalnog parka Durmitor pod zaštitom UNESCO-a, Crno jezero čine Veliko i Malo jezero koje napajaju planinski potoci sa Međeda. Krajem leta prevlaka između dva jezera presuši pa se može preći pešice, dok u jutarnjem svetlu crna borova šuma i strmi vrhovi stvaraju savršen odraz na smaragdnoj vodi.',
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'editorialEnrichmentPhase3', '2026-12-17',
    'editorialEnrichmentApprovedBy', 'Creator (office@idemo.group)',
    'imageLock', 'KEEP_CURRENT'
  )
WHERE source_id = 'me-durmitor-01'
  AND country_code = 'ME';

-- 3C. me-boka-01 (Perast & Boka Kotorska — cruise-ship timing guidance)
UPDATE public.recommendations
SET
  insider_tip_en = 'Park at the eastern entrance outside Perast, arrive before 09:30 or after 16:30 to avoid midday Kotor cruise-ship day-trippers, and cross to Our Lady of the Rocks in a small wooden barka.',
  insider_tip_sr = 'Parkirajte na istočnom ulazu u Perast, dođite pre 09:30 ili posle 16:30 kada se povuku podnevne gužve sa kruzera iz Kotora, i pređite na Gospu od Škrpjela malom drvenom barkom.',
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'editorialEnrichmentPhase3', '2026-12-17',
    'editorialEnrichmentApprovedBy', 'Creator (office@idemo.group)',
    'imageLock', 'KEEP_CURRENT'
  )
WHERE source_id = 'me-boka-01'
  AND country_code = 'ME';

-- 3D. me-durmitor-02 (Đurđevića Tara Bridge — 1940 engineering & autumn golden-hour note)
UPDATE public.recommendations
SET
  long_description_en = 'Plunging 1,300 meters through virgin black-pine cliffs, the Tara River Canyon is nicknamed the Tear of Europe for water pure enough to drink straight from the stream. Pair an adrenaline-rich guided raft descent with a slow architectural walk across the 1940 five-arch concrete Đurđevića Tara Bridge—once Europe’s largest vehicular concrete arch span, suspended 172 meters above the gorge and celebrated for engineer Lazar Jauković’s wartime sacrifice.',
  long_description_sr = 'Dubok 1.300 metara između litica i crnog bora, kanjon Tare nosi ime Suza Evrope zbog vode toliko čiste da je pitka celim tokom. Spojite vođeni rafting sa šetnjom preko čuvenog petolučnog betonskog mosta na Đurđevića Tari iz 1940. godine—nekada najvećeg drumskog betonskog lučnog mosta u Evropi, uzdignutog 172 metra nad kanjonom i čuvenog po priči inženjera Lazara Jaukovića.',
  insider_tip_en = 'Choose a certified Durmitor skipper for the Splavište-to-Žugića Luka section to pass directly beneath the arches, and pause on the south rim pull-out at morning golden hour (especially in October autumn colors) for the cleanest bridge-and-canyon view.',
  insider_tip_sr = 'Odaberite licenciranog skipera na ruti Splavište–Žugića Luka kako biste prošli direktno ispod lukova, a za najbolju fotografiju mosta i jesenjeg kanjona zastanite na južnom vidikovcu u jutarnjem zlatnom satu.',
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'editorialEnrichmentPhase3', '2026-12-17',
    'editorialEnrichmentApprovedBy', 'Creator (office@idemo.group)',
    'imageLock', 'KEEP_CURRENT'
  )
WHERE source_id = 'me-durmitor-02'
  AND country_code = 'ME';

-- 3E. me-durmitor-03 (Durmitor Ring — Macanska Poljana scenic spruce-avenue stop integration)
UPDATE public.recommendations
SET
  long_description_en = 'Widely ranked among Europe’s finest scenic drives, the Durmitor Ring loops from Žabljak past the unmistakable straight spruce-lined meadow corridor of Macanska Poljana, over the 1,907-meter Sedlo Pass, down past the dramatic canyon of Sušica and the Piva plateau, and across Mala Crna Gora. Expect grazing sheep, glacier-carved rock ribs, and highland silence broken only by alpine wind.',
  long_description_sr = 'S pravom uvršten među najlepše panoramske puteve Evrope, Durmitorski prsten kreće sa Žabljaka pored prepoznatljivog pravog puta oivičenog smrčama na Macanskoj poljani, prelazi prevoj Sedlo (1.907 m) i nastavlja pored kanjona Sušice, Pivske visoravni i sela Mala Crna Gora. Na svakoj krivini smenjuju se planinski pašnjaci i strme krečnjačke litice.',
  insider_tip_en = 'Drive clockwise from Žabljak through Trsa for the easiest uphill sightlines, pause briefly on the wide meadow shoulder at Macanska Poljana just outside Žabljak for the classic pine-avenue photograph (never stop in the live carriageway), and fill your tank before leaving town.',
  insider_tip_sr = 'Vozite u smeru kazaljke na satu preko Trse radi preglednijih uspona, napravite kratku pauzu van kolovoza kod Macanske poljane nadomak Žabljaka za prepoznatljivu fotografiju planinskog drvoreda i napunite rezervoar pre polaska.',
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'editorialEnrichmentPhase3', '2026-12-17',
    'editorialEnrichmentApprovedBy', 'Creator (office@idemo.group)',
    'macanskaPoljanaIntegrated', true,
    'imageLock', 'KEEP_CURRENT'
  )
WHERE source_id = 'me-durmitor-03'
  AND country_code = 'ME';

-- -----------------------------------------------------------------------------
-- 4. SEED MONTENEGRO FLAGSHIP EDITORIAL COLLECTION: ME-EC-001 ("BEYOND THE ADRIATIC")
--    STRICT PRINCIPLE 30: UNPUBLISHED DRAFT (is_published = FALSE)
-- -----------------------------------------------------------------------------
INSERT INTO public.editorial_collections (
  id,
  country_code,
  slug,
  category,
  presentation_mode,
  sort_order,
  hero_image,
  gallery,
  recommendation_ids,
  visitor_profile,
  recommended_season,
  translations,
  is_published
)
VALUES (
  'ME-EC-001',
  'ME',
  'beyond-the-adriatic',
  'Nature & Trails',
  'curated_selection',
  10,
  '/assets/countries/montenegro/me-ec-001-beyond-the-adriatic-hero.webp',
  ARRAY[
    '/assets/countries/montenegro/me-durmitor-06.webp',
    '/assets/countries/montenegro/me-durmitor-07.webp',
    '/assets/countries/montenegro/me-durmitor-08.webp',
    '/assets/countries/montenegro/me-durmitor-09.webp'
  ],
  ARRAY[
    'me-durmitor-06',
    'me-durmitor-07',
    'me-durmitor-08',
    'me-durmitor-09',
    'me-skadar-01'
  ],
  ARRAY[
    'Independent Slow Travelers',
    'Alpine & Canyon Photographers',
    'Nature & Heritage Explorers'
  ],
  ARRAY['Spring', 'Summer', 'Autumn'],
  '{
    "en": {
      "title": "Beyond the Adriatic — Montenegro’s Wild Interior",
      "subtitle": "Emerald river meanders, Dolomite-like Prokletije valleys, turquoise canyon fjords, and alpine karst summits far from coastal crowds",
      "introduction": "Most travelers know Montenegro by a single postcard of coastal bays and sunlit beaches—yet barely two hours inland rises one of Europe’s most dramatic limestone wildernesses. From the quiet autumn horseshoe of Meandri Ćehotine near Pljevlja and the sheer glacial walls of Grebaje Valley in Prokletije, to the turquoise canyon fjord of Piva Lake, the 2,523-meter summit of Bobotov Kuk, and the misty lily bends of Pavlova Strana, this curated collection reveals the untamed highland heart of Montenegro.",
      "visitorTakeaway": "Practical guidance: mountain weather across Durmitor, Piva, and Prokletije shifts rapidly even in summer. Start early, check national park trail notices before high-altitude routes such as Bobotov Kuk, carry Euro cash for family katuns, and book certified local mountain guides or private drivers through IDEMO Concierge for remote highland links.",
      "estimatedDuration": "2 – 5 days",
      "estimatedBudget": "€45 – €380 (indicative stays, boats & guides)",
      "recommendedSeasonLabel": "May – October (peak foliage mid-October)",
      "geographicScope": "Pljevlja, Prokletije (Grebaje), Nature Park Piva, Durmitor & Rijeka Crnojevića",
      "journeyRationale": {
        "me-durmitor-06": "Montenegro’s quietest autumn signature—an emerald limestone horseshoe bend carved by the Ćehotina far off coastal tourist itineraries.",
        "me-durmitor-07": "Glacial Dolomite-like amphitheatre inside Prokletije National Park pairing gentle meadow walks or guided ridge hikes with northern katun hospitality.",
        "me-durmitor-08": "Forty-five kilometers of electric-turquoise canyon fjord in Nature Park Piva alongside the 16th-century Piva Monastery relocated stone by stone.",
        "me-durmitor-09": "Durmitor’s iconic 2,523-meter limestone summit with a licensed alpine guide looking directly down onto emerald Veliko Škrčko Lake.",
        "me-skadar-01": "The classic interior bridge between mountains and coast—Pavlova Strana’s misty emerald bend and a wooden skiff glide through Rijeka Crnojevića."
      }
    },
    "sr": {
      "title": "Iza Jadrana — Divlja unutrašnjost Crne Gore",
      "subtitle": "Smaragdni meandri, glečerske doline Prokletija, tirkizni kanjon Pive i planinski vrhovi daleko od primorskih gužvi",
      "introduction": "Većina putnika poznaje Crnu Goru po jadranskoj obali, a tek dva sata ka unutrašnjosti uzdiže se jedan od najdramatičnijih krečnjačkih planinskih svetova Evrope. Od tihih jesenjih meandara Ćehotine kod Pljevalja i vertikalnih litica doline Grebaje na Prokletijama, preko tirkiznog fjorda Pivskog jezera i vrha Bobotov kuk (2.523 m) do jutarnje izmaglice nad Pavlovom stranom, ova kolekcija otkriva autentično planinsko srce Crne Gore.",
      "visitorTakeaway": "Praktična napomena: planinsko vreme na Durmitoru, Pivi i Prokletijama brzo se menja i leti. Krenite rano, proverite stanje staza u nacionalnim parkovima pre visokogorskih uspona poput Bobotovog kuka, ponesite gotovinu u evrima za porodične katune i rezervišite licencirane vodiče ili privatnog vozača putem IDEMO konsijerža.",
      "estimatedDuration": "2 – 5 dana",
      "estimatedBudget": "€45 – €380 (okvirno za boravak, čamce i vodiče)",
      "recommendedSeasonLabel": "Maj – Oktobar (vrhunac jesenjih boja sredinom oktobra)",
      "geographicScope": "Pljevlja, Prokletije (Grebaje), Park prirode Piva, Durmitor i Rijeka Crnojevića",
      "journeyRationale": {
        "me-durmitor-06": "Najtiši jesenji dragulj severa — smaragdna potkovica Ćehotine daleko od uobičajenih turističkih ruta.",
        "me-durmitor-07": "Glečerski amfiteatar Nacionalnog parka Prokletije gde se šetnje pod stenama Karanfila spajaju sa toplim katunskim ručkom.",
        "me-durmitor-08": "Četrdeset pet kilometara tirkiznog kanjonskog fjorda u Parku prirode Piva uz čuveni Manastir Piva prenet kamen po kamen.",
        "me-durmitor-09": "Najprepoznatljiviji vrh Durmitora (2.523 m) u pratnji licenciranog vodiča, sa pogledom pravo na Veliko Škrčko jezero.",
        "me-skadar-01": "Prirodna veza planina i obale — potkovica Pavlove strane i tiha vožnja drvenim čunom kroz lokvanje Rijeke Crnojevića."
      }
    },
    "hu": {
      "title": "Az Adrián túl — Montenegró vad belső világa",
      "subtitle": "Smaragd folyókanyarulatok, dolomit-szerű Prokletije-völgyek, türkiz kanyonfjord és magashegyi mészkőcsúcsok a tengerparti tömegtől távol",
      "introduction": "A legtöbb utazó a tengerpartról ismeri Montenegrót, pedig alig két órányira a szárazföld belseje felé Európa egyik legvadregényesebb karsztvilága emelkedik. A csendes őszi Ćehotina-kanyarulatoktól és a Prokletije Grebaje-völgyétől a türkiz Piva-tó fjordján és a 2523 méteres Bobotov Kuk csúcsán át a Pavlova Strana vízililiomos kanyarulatáig ez a válogatás Montenegró érintetlen szívét tárja fel.",
      "visitorTakeaway": "Gyakorlati tanács: a Durmitor, a Piva és a Prokletije hegyvidékén nyáron is gyorsan változik az időjárás. Induljon korán, ellenőrizze a nemzeti parki túraútvonalakat, vigyen euró készpénzt a családi katunokba, a magashegyi útvonalakhoz pedig vegye igénybe az IDEMO Concierge által egyeztetett helyi hegyivezetőket.",
      "estimatedDuration": "2 – 5 nap",
      "estimatedBudget": "€45 – €380 (tájékoztató szállás, hajó és vezetés)",
      "recommendedSeasonLabel": "Május – Október (őszi lombkorona október közepén)",
      "geographicScope": "Pljevlja, Prokletije (Grebaje), Piva Natúrpark, Durmitor és Rijeka Crnojevića",
      "journeyRationale": {
        "me-durmitor-06": "Montenegró legcsendesebb őszi látványossága — a Ćehotina smaragdzöld mészkőpatkója a tengerparti tömegtől távol.",
        "me-durmitor-07": "Gleccservölgy a Prokletije Nemzeti Parkban, ahol a meredek sziklafalak alatti séta házias hegyi ebéddel zárul.",
        "me-durmitor-08": "Negyvenöt kilométeres türkiz kanyonfjord a Piva Natúrparkban és a XVI. századi, kőről kőre áthelyezett Piva-kolostor.",
        "me-durmitor-09": "A Durmitor 2523 méteres főcsúcsa engedéllyel rendelkező hegyivezetővel, kilátással a Veliko Škrčko-tóra.",
        "me-skadar-01": "Kapocs a hegyek és a partvidék között: Pavlova Strana kanyarulata és csendes facsónakázás a Rijeka Crnojevićán."
      }
    },
    "de": {
      "title": "Jenseits der Adria — Montenegros wildes Landesinnere",
      "subtitle": "Smaragdgrüne Flussschleifen, dolomitenhafte Prokletije-Täler, türkiser Canyon-Fjord und alpine Karstgipfel fern der Küste",
      "introduction": "Viele Reisende verbinden Montenegro vor allem mit Küstenbuchten — dabei erhebt sich kaum zwei Stunden landeinwärts eine der eindrucksvollsten Kalksteinwildnisse Europas. Von den herbstlichen Ćehotina-Mäandern bei Pljevlja und dem Gletschertal Grebaje im Prokletije über den türkisen Piva-Stausee und den 2.523 Meter hohen Bobotov Kuk bis zur Flussschleife von Pavlova Strana erschließt diese Kollektion das ursprüngliche Bergland Montenegros.",
      "visitorTakeaway": "Praktischer Hinweis: Das Bergwetter in Durmitor, Piva und Prokletije kann selbst im Sommer rasch umschlagen. Starten Sie früh, prüfen Sie aktuelle Park- und Wegehinweise vor alpinen Touren wie dem Bobotov Kuk, führen Sie Euro-Bargeld für familiäre Katuns mit und nutzen Sie den IDEMO Concierge für lizenzierte Bergführer und Fahrer.",
      "estimatedDuration": "2 – 5 Tage",
      "estimatedBudget": "€45 – €380 (Richtwert Unterkunft, Boote & Führungen)",
      "recommendedSeasonLabel": "Mai – Oktober (Herbstfärbung Mitte Oktober)",
      "geographicScope": "Pljevlja, Prokletije (Grebaje), Naturpark Piva, Durmitor & Rijeka Crnojevića",
      "journeyRationale": {
        "me-durmitor-06": "Montenegros stillstes Herbstmotiv — ein enges smaragdgrünes Kalkstein-Hufeisen der Ćehotina fernab touristischer Routen.",
        "me-durmitor-07": "Gletscher-Amphitheater im Nationalpark Prokletije, das Talwanderungen mit nordmontenegrinischer Katun-Küche verbindet.",
        "me-durmitor-08": "45 Kilometer leuchtend türkiser Canyon-Fjord im Naturpark Piva samt dem Stein für Stein versetzten Kloster Piva.",
        "me-durmitor-09": "Geführte Besteigung des 2.523 Meter hohen Bobotov Kuk mit direktem Tiefblick auf den smaragdgrünen Veliko Škrčko Jezero.",
        "me-skadar-01": "Die klassische Verbindung zwischen Bergland und Küste: Pavlova Strana und eine ruhige Holzbootfahrt auf der Rijeka Crnojevića."
      }
    },
    "es": {
      "title": "Más allá del Adriático — El interior salvaje de Montenegro",
      "subtitle": "Meandros esmeralda, valles alpinos de Prokletije, fiordos kársticos turquesa y cumbres calizas lejos de la costa",
      "introduction": "Muchos viajeros asocian Montenegro únicamente con su costa, pero a apenas dos horas hacia el interior se eleva uno de los territorios kársticos más imponentes de Europa. Desde los meandros otoñales del Ćehotina junto a Pljevlja y el circo glaciar de Grebaje en Prokletije, hasta el fiordo turquesa del lago Piva, la cumbre de 2.523 metros del Bobotov Kuk y la curva fluvial de Pavlova Strana, esta colección revela el corazón montañoso de Montenegro.",
      "visitorTakeaway": "Guía práctica: el tiempo de montaña en Durmitor, Piva y Prokletije cambia con rapidez incluso en verano. Sal temprano, comprueba el estado oficial de senderos antes de ascensiones como Bobotov Kuk, lleva euros en efectivo para katuns familiares y coordina guías titulados o conductores privados con IDEMO Concierge.",
      "estimatedDuration": "2 – 5 días",
      "estimatedBudget": "€45 – €380 (estancias, barcas y guías orientativos)",
      "recommendedSeasonLabel": "Mayo – Octubre (máximo color otoñal a mediados de octubre)",
      "geographicScope": "Pljevlja, Prokletije (Grebaje), Parque Natural Piva, Durmitor y Rijeka Crnojevića",
      "journeyRationale": {
        "me-durmitor-06": "El secreto otoñal más sereno del norte: la herradura esmeralda del Ćehotina lejos de las rutas masificadas.",
        "me-durmitor-07": "Anfiteatro glaciar en el Parque Nacional Prokletije que une senderismo bajo paredes calizas con cocina tradicional de katun.",
        "me-durmitor-08": "Cuarenta y cinco kilómetros de fiordo turquesa en el Parque Natural Piva junto al monasterio del siglo XVI trasladado piedra a piedra.",
        "me-durmitor-09": "La cumbre emblemática del Durmitor (2.523 m) con guía titulado y vistas directas al lago glaciar Veliko Škrčko.",
        "me-skadar-01": "El enlace natural entre montaña y costa: el mirador de Pavlova Strana y un paseo silencioso en barca por Rijeka Crnojevića."
      }
    },
    "ru": {
      "title": "За пределами Адриатики — Дикое сердце Черногории",
      "subtitle": "Изумрудные меандры, ледниковые долины Проклетие, бирюзовый фьорд Пивы и альпийские вершины вдали от побережья",
      "introduction": "Большинство путешественников знает Черногорию по приморским бухтам, но всего в двух часах вглубь страны открывается один из самых впечатляющих горных карстовых миров Европы. От тихой осенней подковы меандров Чехотины близ Плевли и отвесных стен долины Гребае в Проклетие до бирюзового фьорда Пивского озера, вершины Боботов Кук (2 523 м) и речного изгиба Павлова Страна — эта коллекция раскрывает подлинный горный характер страны.",
      "visitorTakeaway": "Практическая заметка: погода в горах Дурмитора, Пивы и Проклетие быстро меняется даже летом. Выходите рано утром, проверяйте актуальное состояние троп перед восхождением на Боботов Кук, имейте при себе наличные евро для семейных катунов и бронируйте лицензированных гидов через IDEMO Concierge.",
      "estimatedDuration": "2 – 5 дней",
      "estimatedBudget": "€45 – €380 (ориентировочно за проживание, лодки и гидов)",
      "recommendedSeasonLabel": "Май – Октябрь (пик осенних красок в середине октября)",
      "geographicScope": "Плевля, Проклетие (Гребае), Природный парк Пива, Дурмитор и Риека Црноевича",
      "journeyRationale": {
        "me-durmitor-06": "Самый тихий осенний пейзаж севера — изумрудная подкова Чехотины вдали от туристических потоков.",
        "me-durmitor-07": "Ледниковый амфитеатр национального парка Проклетие с прогулками под отвесными пиками и обедом в горном катуне.",
        "me-durmitor-08": "Сорок пять километров бирюзового каньонного фьорда в парке Пива и монастырь XVI века, перенесённый камень за камнем.",
        "me-durmitor-09": "Главная вершина Дурмитора (2 523 м) с лицензированным гидом и панорамой на Большое Шкрчское озеро.",
        "me-skadar-01": "Мост между горами и побережьем: смотровая Павлова Страна и тихая прогулка на деревянной лодке по Риеке Црноевича."
      }
    },
    "zh": {
      "title": "亚得里亚之外 — 黑山野性内陆秘境",
      "subtitle": "翡翠河曲、普罗克莱蒂耶冰川谷地、松石蓝峡湾与阿尔卑斯式喀斯特峰顶，远离海岸喧嚣",
      "introduction": "多数旅人眼中的黑山止步于海湾与海岸，但只需向内陆行进两小时，欧洲最震撼的喀斯特山地秘境便豁然展开。从普列夫利亚静谧秋色的切霍蒂纳河曲、普罗克莱蒂耶堪比多洛米蒂的格雷巴耶冰川谷，到松石蓝的皮瓦湖峡湾、2,523 米的博博托夫库克主峰，以及晨雾缭绕的帕夫洛娃斯特拉纳马蹄河湾，本精选合集带您深入黑山未受雕琢的高山腹地。",
      "visitorTakeaway": "实用提示：杜米托尔、皮瓦与普罗克莱蒂耶山区即使在盛夏亦天气多变。建议清晨出发，攀登博博托夫库克等高海拔路线前先向国家公园核实步道实况；偏远山地农庄多仅收欧元现金，可通过 IDEMO 礼宾服务预约当地持证高山向导与专车。",
      "estimatedDuration": "2 – 5 天",
      "estimatedBudget": "€45 – €380（参考住宿、游船与向导费用）",
      "recommendedSeasonLabel": "5 月 – 10 月（十月中旬秋叶最佳）",
      "geographicScope": "普列夫利亚、普罗克莱蒂耶（格雷巴耶）、皮瓦自然公园、杜米托尔与采尔诺耶维奇河",
      "journeyRationale": {
        "me-durmitor-06": "黑山北部最静谧的秋日秘境——远离海岸游客的切霍蒂纳翡翠马蹄河曲。",
        "me-durmitor-07": "普罗克莱蒂耶国家公园的冰川谷地剧场，在绝壁草甸漫步后享地道山地农家款待。",
        "me-durmitor-08": "皮瓦自然公园绵延四十五公里的松石蓝峡湾，与逐石迁建的十六世纪皮瓦修道院相映成趣。",
        "me-durmitor-09": "随持证向导登临杜米托尔 2,523 米主峰，直俯冰斗深处的翡翠大什克尔奇科湖。",
        "me-skadar-01": "连接高山与海岸的经典驿站——帕夫洛娃斯特拉纳晨雾河湾与采尔诺耶维奇河睡莲木舟巡游。"
      }
    }
  }'::jsonb,
  FALSE -- Strictly UNPUBLISHED DRAFT until Creator Gate 5 publication (Principle 30)
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.editorial_collection_pillars (collection_id, pillar_code)
VALUES
  ('ME-EC-001', 'nature_wellbeing'),
  ('ME-EC-001', 'roots')
ON CONFLICT (collection_id, pillar_code) DO NOTHING;

COMMIT;
