-- ============================================================================
-- IDEMO STAGE 2 — GENUINE FISHING & HUNTING HERITAGE DRAFT RECOMMENDATIONS
-- Migration: 20261216010000_stage2_fishing_hunting_draft_recommendations.sql
--
-- Scope:
--   Seeds 8 genuinely distinct, verified Serbian recommendations as strictly
--   UNPUBLISHED DRAFTS (is_published = FALSE) pending Creator review & approval:
--     * Wild Waters (EC-009):       WW-01, WW-02, WW-03, WW-04
--     * Forest Traditions (EC-010): FT-01, FT-02, FT-03, FT-04
--
-- Governance & Safety Invariants:
--   - Principle 30: Strictly UNPUBLISHED DRAFTS (is_published = FALSE).
--     Does NOT modify live EC-009 or EC-010 recommendation_ids until approved.
--   - Principle 36: Supabase is the Single Source of Truth (SSOT).
--   - Principle 40: Human-Only Media Change Authority. Uses ONLY existing
--     human-approved Serbian canonical asset paths flagged as
--     REUSED_APPROVED_PLACEHOLDER_PENDING_HUMAN_PHOTO until Creator approves
--     dedicated imagery.
--   - Safety & Factual Boundaries:
--       * Zero weapons, firearms, ammunition, or ballistics guidance.
--       * Zero fabricated operators, partner availability, prices, or permissions.
--       * Protected-area status never implies automatic fishing/hunting permission.
--       * Complete 7-language translations: en, sr, hu, de, es, ru, zh.
--   - Idempotent: ON CONFLICT (source_id) DO UPDATE (preserving is_published = FALSE).
-- ============================================================================

BEGIN;

ALTER TABLE public.recommendations
  ADD COLUMN IF NOT EXISTS coordinate_x DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS coordinate_y DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS translations JSONB DEFAULT '{}'::jsonb;

WITH heritage_drafts (
  source_id,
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
    -- ========================================================================
    -- WW-01: GRADAC FLY-FISHING RESERVE & RIVER GUARDIANS (EC-009)
    -- ========================================================================
    (
      'WW-01',
      'Gradac Fly-Fishing Reserve & River Guardians',
      'Mušičarski revir reke Gradac i čuvari reke',
      'Nature',
      'One of Europe’s cleanest karst trout rivers, governed by strict barbless catch-and-release stewardship and local river guardians.',
      'Jedna od najčistijih kraških pastrmskih reka u Evropi, čuvana strogim režimom „uhvati i pusti“ i dugogodišnjim radom lokalnih čuvara reke.',
      'Rising from deep limestone springs near Valjevo, the Gradac River has become a landmark of conservation-led angling in Southeastern Europe. Managed as a Protected Area of Outstanding Features by Ekološko društvo Gradac, its designated fly-fishing stretch operates under strict single-barbless catch-and-release rules that preserve wild brown trout populations and crystal-clear water quality. Visitors come not only for technical sight-fishing along shaded travertine pools, but also to experience riverside stone watermills, unhurried country hospitality, and the culture of community-led river stewardship. Protected-area status does not automatically permit fishing: a dedicated daily permit and adherence to current seasonal regulations must always be confirmed directly with Ekološko društvo Gradac before entering the water.',
      'Izvirući iz dubokih kraških vrela kod Valjeva, reka Gradac postala je simbol očuvanog i odgovornog mušičarenja u jugoistočnoj Evropi. Pod upravom Ekološkog društva Gradac kao predeo izuzetnih odlika, njen zaštićeni revir funkcioniše po strogom režimu „uhvati i pusti“ bez kontra-kuke, čime se čuvaju divlja potočna pastrmka i izuzetna bistrina vode. Posetioci dolaze ne samo zbog zahtevnog mušičarenja u senovitim bukovima, već i zbog starih vodenica, mirnih seoskih domaćinstava i kulture zajedničkog čuvanja reke. Status zaštićenog područja ne znači automatsku dozvolu za ribolov — posebnu dnevnu dozvolu i važeći režim uvek proverite direktno kod Ekološkog društva Gradac.',
      '/src/assets/images/gradac_river_canyon.jpg',
      'Full day',
      '1h 45m from Belgrade',
      105,
      'Gradac Gorge, Valjevo',
      'Klisura reke Gradac, Valjevo',
      'Permit & local stay vary by season',
      'car',
      44.2369,
      19.8981,
      'April to October (check official trout closed season)',
      'Od aprila do oktobra (proveriti zvanični lovostaj za pastrmku)',
      'Confirm daily permit rules and water levels directly via rekagradac.org before travel; quiet riverside inns near Ćelije Monastery make calm bases.',
      'Proverite pravila dnevnih dozvola i vodostaj direktno na rekagradac.org pre polaska; mirna seoska domaćinstva kod manastira Ćelije idealna su baza.',
      ARRAY['Nature', 'Calm', 'Authentic'],
      91,
      -0.65,
      -0.45,
      '{
        "website": "https://rekagradac.org",
        "collectionTarget": "EC-009",
        "heritageDomain": "wild_waters_fishing_heritage",
        "mediaReviewStatus": "REUSED_APPROVED_PLACEHOLDER_PENDING_HUMAN_PHOTO",
        "regulatoryNote": "Protected area; dedicated fly-fishing permit and barbless catch-and-release rules verified directly with Ekološko društvo Gradac.",
        "seasonality": "spring-fall",
        "budgetLevel": "moderate",
        "recommendedVisitDuration": 480
      }'::jsonb,
      '{
        "en": {
          "title": "Gradac Fly-Fishing Reserve & River Guardians",
          "shortDescription": "One of Europe’s cleanest karst trout rivers, governed by strict barbless catch-and-release stewardship and local river guardians.",
          "longDescription": "Rising from deep limestone springs near Valjevo, the Gradac River has become a landmark of conservation-led angling in Southeastern Europe. Managed as a Protected Area of Outstanding Features by Ekološko društvo Gradac, its designated fly-fishing stretch operates under strict single-barbless catch-and-release rules that preserve wild brown trout populations and crystal-clear water quality. Visitors come not only for technical sight-fishing along shaded travertine pools, but also to experience riverside stone watermills, unhurried country hospitality, and the culture of community-led river stewardship. Protected-area status does not automatically permit fishing: a dedicated daily permit and adherence to current seasonal regulations must always be confirmed directly with Ekološko društvo Gradac before entering the water.",
          "location": "Gradac Gorge, Valjevo",
          "bestTimeToVisit": "April to October (check official trout closed season)",
          "insiderTip": "Confirm daily permit rules and water levels directly via rekagradac.org before travel; quiet riverside inns near Ćelije Monastery make calm bases."
        },
        "sr": {
          "title": "Mušičarski revir reke Gradac i čuvari reke",
          "shortDescription": "Jedna od najčistijih kraških pastrmskih reka u Evropi, čuvana strogim režimom „uhvati i pusti“ i dugogodišnjim radom lokalnih čuvara reke.",
          "longDescription": "Izvirući iz dubokih kraških vrela kod Valjeva, reka Gradac postala je simbol očuvanog i odgovornog mušičarenja u jugoistočnoj Evropi. Pod upravom Ekološkog društva Gradac kao predeo izuzetnih odlika, njen zaštićeni revir funkcioniše po strogom režimu „uhvati i pusti“ bez kontra-kuke, čime se čuvaju divlja potočna pastrmka i izuzetna bistrina vode. Posetioci dolaze ne samo zbog zahtevnog mušičarenja u senovitim bukovima, već i zbog starih vodenica, mirnih seoskih domaćinstava i kulture zajedničkog čuvanja reke. Status zaštićenog područja ne znači automatsku dozvolu za ribolov — posebnu dnevnu dozvolu i važeći režim uvek proverite direktno kod Ekološkog društva Gradac.",
          "location": "Klisura reke Gradac, Valjevo",
          "bestTimeToVisit": "Od aprila do oktobra (proveriti zvanični lovostaj za pastrmku)",
          "insiderTip": "Proverite pravila dnevnih dozvola i vodostaj direktno na rekagradac.org pre polaska; mirna seoska domaćinstva kod manastira Ćelije idealna su baza."
        },
        "hu": {
          "title": "Gradac legyező horgászrevír és folyóőr hagyomány",
          "shortDescription": "Európa egyik legtisztább karsztos pisztrángos folyója, szigorú „fogd meg és engedd vissza” természetvédelemmel és helyi folyóőrökkel.",
          "longDescription": "A Valjevo melletti mészkőforrásokból eredő Gradac folyó a természetvédő szemléletű legyező horgászat jelképe Délkelet-Európában. Az Ekološko društvo Gradac kezelésében álló védett szurdok kijelölt szakasza szigorú szakáll nélküli „fogd meg és engedd vissza” szabályzat mellett óvja a vad sebes pisztráng állományát. A látogatókat az árnyas karsztmedencék, a régi vízimalmok és a csendes folyóparti vendégszeretet egyaránt vonzza. A védett státusz nem jelent automatikus horgászengedélyt: az aktuális napijegyet és tilalmi időszakokat mindig közvetlenül a kezelőnél kell ellenőrizni.",
          "location": "Gradac-szurdok, Valjevo",
          "bestTimeToVisit": "Áprilistól októberig (a hivatalos tilalmi időszak ellenőrzésével)",
          "insiderTip": "Utazás előtt ellenőrizze a napijegy-szabályokat és a vízállást a rekagradac.org oldalon; a Ćelije kolostor környéki vendégházak nyugodt bázist adnak."
        },
        "de": {
          "title": "Fliegenfischer-Revier Gradac & Flusswächter-Tradition",
          "shortDescription": "Einer der klarsten Karst-Forellenflüsse Europas, geprägt von strengem Catch-and-Release-Schutz und lokalen Flusswächtern.",
          "longDescription": "Aus tiefen Kalksteinquellen nahe Valjevo entspringend, zählt der Fluss Gradac zu den bekanntesten Beispielen naturschutzorientierter Fischerei in Südosteuropa. Das von der Ekološko društvo Gradac verwaltete Schutzgebiet betreibt eine ausgewiesene Fliegenfischerstrecke mit strenger Schonhaken- und Catch-and-Release-Regelung zum Erhalt wilder Bachforellen. Neben der kristallklaren Schlucht prägen alte Wassermühlen und ruhige Gasthöfe das Erlebnis. Der Schutzgebietsstatus erlaubt das Angeln nicht automatisch: Tageskarten und Schonzeiten sind stets direkt bei der Ekološko društvo Gradac zu klären.",
          "location": "Gradac-Schlucht, Valjevo",
          "bestTimeToVisit": "April bis Oktober (offizielle Forellenschonzeit beachten)",
          "insiderTip": "Genehmigungen und Wasserstand vorab direkt über rekagradac.org prüfen; ruhige Landgasthöfe nahe dem Kloster Ćelije bieten eine passende Basis."
        },
        "es": {
          "title": "Reserva de pesca con mosca del Gradac y guardianes del río",
          "shortDescription": "Uno de los ríos kársticos de trucha más limpios de Europa, regido por captura y suelta sin muerte y custodia local del río.",
          "longDescription": "Nacido en profundos manantiales calizos cerca de Valjevo, el río Gradac es un referente de pesca recreativa orientada a la conservación en el sudeste europeo. Gestionado como Área Protegida por Ekološko društvo Gradac, su tramo acotado aplica normas estrictas de pesca con mosca sin muerte para proteger la trucha común silvestre y la pureza del agua. A ello se suman antiguos molinos de piedra y una hospitalidad ribereña serena. La condición de área protegida no autoriza automáticamente la pesca: verifique siempre permisos diarios y vedas directamente con Ekološko društvo Gradac.",
          "location": "Garganta del Gradac, Valjevo",
          "bestTimeToVisit": "Abril a octubre (verificar veda oficial de la trucha)",
          "insiderTip": "Consulte permisos diarios y caudal directamente en rekagradac.org antes de viajar; las posadas rurales cerca del monasterio de Ćelije son una base tranquila."
        },
        "ru": {
          "title": "Нахлыстовый участок реки Градац и хранители реки",
          "shortDescription": "Одна из самых чистых карстовых форелевых рек Европы со строгим режимом «поймал — отпусти» и локальной охраной водоёма.",
          "longDescription": "Берущая начало в глубоких карстовых источниках близ Валево, река Градац стала символом бережного нахлыста в Юго-Восточной Европе. Охраняемый участок под управлением Ekološko društvo Gradac действует по строгим правилам ловли на безбородый крючок по принципу «поймал — отпусти», сохраняя дикую ручьевую форель и чистоту воды. Поездка объединяет карстовые плёсы, старые водяные мельницы и спокойное сельское гостеприимство. Статус охраняемой территории не даёт автоматического права на рыбалку: дневное разрешение и сроки запрета необходимо уточнять напрямую в Ekološko društvo Gradac.",
          "location": "Ущелье Градац, Валево",
          "bestTimeToVisit": "С апреля по октябрь (с учётом официального нерестового запрета)",
          "insiderTip": "Уточните правила дневных разрешений и уровень воды на rekagradac.org заранее; тихие усадьбы у монастыря Челие подойдут для ночлега."
        },
        "zh": {
          "title": "格拉达茨河飞蝇钓保护段与护河传统",
          "shortDescription": "欧洲最清澈的喀斯特鳟鱼河之一，实行严格无倒刺钓获放流与社区护河机制。",
          "longDescription": "发源于瓦列沃附近深层石灰岩泉眼的格拉达茨河，是东南欧以生态保护为核心的飞蝇钓典范。该保护区由格拉达茨生态协会（Ekološko društvo Gradac）管理，指定河段执行严格的无倒刺单钩钓获放流规定，以守护野生褐鳟与清澈水质。除河谷生态体验外，沿河石磨坊与宁静乡村民宿亦展现地道待客之道。自然保护区并不自动允许垂钓：出行前务必直接向格拉达茨生态协会核实当日许可与禁渔期规定。",
          "location": "瓦列沃 · 格拉达茨峡谷",
          "bestTimeToVisit": "4月至10月（须核实官方鳟鱼禁渔期）",
          "insiderTip": "出发前请直接通过 rekagradac.org 核实许可与水位信息；切利耶修道院周边的河畔乡宿环境清幽。"
        }
      }'::jsonb
    ),

    -- ========================================================================
    -- WW-02: GORNJE PODUNAVLJE, APATIN & BEZDAN ČARDA FISHING CULTURE (EC-009)
    -- ========================================================================
    (
      'WW-02',
      'Gornje Podunavlje, Apatin & Bezdan Čarda Fishing Culture',
      'Gornje Podunavlje, Apatin i ribarska tradicija bezdanskih čardi',
      'Gastronomy, Nature',
      'UNESCO Danube floodplain spawning marshes paired with historic Pannonian angler communities and open-fire fiš-paprikaš čardas.',
      'UNESCO poplavne šume i rukavci Gornjeg Podunavlja spojeni sa vekovnom dunavskom ribarskom tradicijom i čardama poznatim po fiš-paprikašu.',
      'Where the Danube enters Serbia in northwestern Bačka, the Special Nature Reserve Gornje Podunavlje forms one of the river’s last vast intact floodplain mosaics—part of the UNESCO Bačko Podunavlje Biosphere Reserve. For generations, the backwaters around Apatin, Bezdan, and Monoštor have nurtured both native carp, pike, and catfish spawning habitats and a distinct riverside way of life anchored by wooden čardas (river taverns) where kettle-cooked fiš-paprikaš is still prepared over willow wood. Managed by JP Vojvodinašume with regional recreational fishing oversight across Vojvodina’s waterways, this region rewards visitors who pair slow boat observation or legal river angling with authentic Danube gastronomy. Protected-reserve zoning strictly regulates where fishing is allowed; always confirm current permits and open zones with JP Vojvodinašume and JVP Vode Vojvodine.',
      'Na mestu gde Dunav ulazi u Srbiju na severozapadu Bačke, Specijalni rezervat prirode Gornje Podunavlje čuva jedan od poslednjih velikih očuvanih ritova i plavnih šuma Dunava, u okviru UNESCO rezervata biosfere Bačko Podunavlje. Rukavci oko Apatina, Bezdana i Monoštora generacijama čuvaju prirodna mrestilišta šarana, štuke i soma, kao i prepoznatljivu dunavsku kulturu drvenih čardi u kojima se fiš-paprikaš i dalje kuva u kotliću na vrbinim drvima. Područjem upravlja JP Vojvodinašume uz regionalni nadzor rekreativnog ribolova u Vojvodini. Zaštićene zone rezervata imaju stroga pravila — važeće dozvole i dozvoljene sektore uvek proverite kod JP Vojvodinašume i JVP Vode Vojvodine.',
      '/src/assets/images/carska_bara_wetlands_birds_aerial_1778846483752.webp',
      'Full day',
      '2h 30m from Belgrade',
      150,
      'Apatin & Bezdan, Gornje Podunavlje',
      'Apatin i Bezdan, Gornje Podunavlje',
      'Permit & riverside dining vary by season',
      'car',
      45.6716,
      18.9847,
      'May to October (when Danube water levels stabilize)',
      'Od maja do oktobra (kada je vodostaj Dunava stabilan)',
      'Reserve a late-afternoon table at a traditional Bezdan or Apatin čarda and verify reserve zoning and recreational permits via vojvodinasume.rs and vodevojvodine.com.',
      'Rezervišite kasno popodnevni sto u tradicionalnoj čardi kod Bezdana ili Apatina, a zone rezervata i dozvole proverite na vojvodinasume.rs i vodevojvodine.com.',
      ARRAY['Gastronomy', 'Nature', 'Heritage'],
      90,
      -0.40,
      -0.30,
      '{
        "website": "https://www.vojvodinasume.rs",
        "collectionTarget": "EC-009",
        "heritageDomain": "wild_waters_fishing_heritage",
        "mediaReviewStatus": "REUSED_APPROVED_PLACEHOLDER_PENDING_HUMAN_PHOTO",
        "regulatoryNote": "UNESCO Biosphere Reserve & Special Nature Reserve; fishing strictly limited to officially designated zones with valid permits via JP Vojvodinašume / JVP Vode Vojvodine.",
        "seasonality": "spring-fall",
        "budgetLevel": "moderate",
        "recommendedVisitDuration": 420
      }'::jsonb,
      '{
        "en": {
          "title": "Gornje Podunavlje, Apatin & Bezdan Čarda Fishing Culture",
          "shortDescription": "UNESCO Danube floodplain spawning marshes paired with historic Pannonian angler communities and open-fire fiš-paprikaš čardas.",
          "longDescription": "Where the Danube enters Serbia in northwestern Bačka, the Special Nature Reserve Gornje Podunavlje forms one of the river’s last vast intact floodplain mosaics—part of the UNESCO Bačko Podunavlje Biosphere Reserve. For generations, the backwaters around Apatin, Bezdan, and Monoštor have nurtured both native carp, pike, and catfish spawning habitats and a distinct riverside way of life anchored by wooden čardas (river taverns) where kettle-cooked fiš-paprikaš is still prepared over willow wood. Managed by JP Vojvodinašume with regional recreational fishing oversight across Vojvodina’s waterways, this region rewards visitors who pair slow boat observation or legal river angling with authentic Danube gastronomy. Protected-reserve zoning strictly regulates where fishing is allowed; always confirm current permits and open zones with JP Vojvodinašume and JVP Vode Vojvodine.",
          "location": "Apatin & Bezdan, Gornje Podunavlje",
          "bestTimeToVisit": "May to October (when Danube water levels stabilize)",
          "insiderTip": "Reserve a late-afternoon table at a traditional Bezdan or Apatin čarda and verify reserve zoning and recreational permits via vojvodinasume.rs and vodevojvodine.com."
        },
        "sr": {
          "title": "Gornje Podunavlje, Apatin i ribarska tradicija bezdanskih čardi",
          "shortDescription": "UNESCO poplavne šume i rukavci Gornjeg Podunavlja spojeni sa vekovnom dunavskom ribarskom tradicijom i čardama poznatim po fiš-paprikašu.",
          "longDescription": "Na mestu gde Dunav ulazi u Srbiju na severozapadu Bačke, Specijalni rezervat prirode Gornje Podunavlje čuva jedan od poslednjih velikih očuvanih ritova i plavnih šuma Dunava, u okviru UNESCO rezervata biosfere Bačko Podunavlje. Rukavci oko Apatina, Bezdana i Monoštora generacijama čuvaju prirodna mrestilišta šarana, štuke i soma, kao i prepoznatljivu dunavsku kulturu drvenih čardi u kojima se fiš-paprikaš i dalje kuva u kotliću na vrbinim drvima. Područjem upravlja JP Vojvodinašume uz regionalni nadzor rekreativnog ribolova u Vojvodini. Zaštićene zone rezervata imaju stroga pravila — važeće dozvole i dozvoljene sektore uvek proverite kod JP Vojvodinašume i JVP Vode Vojvodine.",
          "location": "Apatin i Bezdan, Gornje Podunavlje",
          "bestTimeToVisit": "Od maja do oktobra (kada je vodostaj Dunava stabilan)",
          "insiderTip": "Rezervišite kasno popodnevni sto u tradicionalnoj čardi kod Bezdana ili Apatina, a zone rezervata i dozvole proverite na vojvodinasume.rs i vodevojvodine.com."
        },
        "hu": {
          "title": "Felső-Duna-vidék, Apatin és a bezdáni csárdák halászhagyománya",
          "shortDescription": "UNESCO dunai ártéri ívóhelyek, történelmi pannon halászközösségek és fűzfán főzött halászlé-csárdák.",
          "longDescription": "Ahol a Duna Szerbiába lép, a Felső-Duna-vidéki Különleges Természetvédelmi Terület az UNESCO Bácskai Duna-vidék Bioszféra-rezervátum részeként megőrizte az ősi ártéri holtágakat. Apatin, Bezdán és Monostorszeg vizei generációk óta adnak otthont az őshonos ponty-, csuka- és harcsaállománynak, valamint a vízparti csárdák kultúrájának, ahol ma is bográcsban fő a halászlé. A védett övezetek szigorúan szabályozzák, hol engedélyezett a horgászat; az aktuális engedélyeket és nyitott szakaszokat mindig a JP Vojvodinašume és a JVP Vode Vojvodine oldalain ellenőrizze.",
          "location": "Apatin és Bezdán, Felső-Duna-vidék",
          "bestTimeToVisit": "Májustól októberig (stabil dunai vízállás idején)",
          "insiderTip": "Foglaljon késő délutáni asztalt egy hagyományos bezdáni vagy apatini csárdában, a horgászati zónákat pedig ellenőrizze a vojvodinasume.rs és vodevojvodine.com oldalakon."
        },
        "de": {
          "title": "Gornje Podunavlje, Apatin & Donau-Čarda-Fischereikultur",
          "shortDescription": "UNESCO-Donauauen und Laichgewässer vereint mit pannonischer Anglertradition und urigen Fischsuppen-Čardas.",
          "longDescription": "Wo die Donau im Nordwesten der Bačka nach Serbien eintritt, bewahrt das Sondernaturreservat Gornje Podunavlje als Teil des UNESCO-Biosphärenreservats Bačko Podunavlje weitläufige Altarm- und Auenlandschaften. Rund um Apatin und Bezdan verbinden sich natürliche Laichgebiete für Karpfen, Hecht und Wels mit der traditionsreichen Kultur hölzerner Donau-Čardas, in denen Fiš-Paprikaš über offenem Feuer gekocht wird. Der Reservatsstatus erlaubt Angeln nicht überall automatisch: Prüfen Sie gültige Genehmigungen und freigegebene Zonen stets direkt bei JP Vojvodinašume und JVP Vode Vojvodine.",
          "location": "Apatin & Bezdan, Gornje Podunavlje",
          "bestTimeToVisit": "Mai bis Oktober (bei stabilem Donau-Wasserstand)",
          "insiderTip": "Reservieren Sie am späten Nachmittag in einer traditionellen Čarda bei Bezdan oder Apatin und prüfen Sie Zonen sowie Angelkarten auf vojvodinasume.rs und vodevojvodine.com."
        },
        "es": {
          "title": "Gornje Podunavlje, Apatin y cultura pesquera de las čardas de Bezdan",
          "shortDescription": "Humedales del Danubio protegidos por la UNESCO, comunidades pescadoras panónicas y tabernas ribereñas de fiš-paprikaš.",
          "longDescription": "Donde el Danubio entra en Serbia por el noroeste de Bačka, la Reserva Natural Especial de Gornje Podunavlje integra la Reserva de la Biosfera UNESCO Bačko Podunavlje. Sus brazos fluviales en torno a Apatin y Bezdan sostienen zonas naturales de desove y la arraigada cultura de las čardas de madera, donde el guiso de pescado de río se cocina lentamente en caldero sobre fuego de leña. La categoría de reserva regula estrictamente dónde se permite pescar: confirme siempre permisos vigentes y sectores autorizados con JP Vojvodinašume y JVP Vode Vojvodine.",
          "location": "Apatin y Bezdan, Gornje Podunavlje",
          "bestTimeToVisit": "Mayo a octubre (con caudal estable del Danubio)",
          "insiderTip": "Reserve mesa al atardecer en una čarda tradicional de Bezdan o Apatin y verifique zonificación y permisos en vojvodinasume.rs y vodevojvodine.com."
        },
        "ru": {
          "title": "Горне-Подунавье, Апатин и рыболовная культура дунайских чард",
          "shortDescription": "Пойменные угодья Дуная под защитой ЮНЕСКО, традиции придунайских рыболовов и знаменитые чарды с фиш-паприкашем.",
          "longDescription": "Там, где Дунай входит в Сербию на северо-западе Бачки, природный резерват Горне-Подунавье (часть биосферного резервата ЮНЕСКО) сохраняет обширные пойменные леса и старицы. Вокруг Апатина и Бездана веками складывалась самобытная дунайская рыболовная культура и традиция деревянных чард, где уху фиш-паприкаш готовят в котелке на открытом огне. Режим заповедника строго ограничивает зоны ловли: актуальные разрешения и открытые участки всегда уточняйте в JP Vojvodinašume и JVP Vode Vojvodine.",
          "location": "Апатин и Бездан, Горне-Подунавье",
          "bestTimeToVisit": "С мая по октябрь (при стабильном уровне воды в Дунае)",
          "insiderTip": "Забронируйте столик на закате в традиционной чарде у Бездана или Апатина и заранее уточните зонирование и лицензии на vojvodinasume.rs и vodevojvodine.com."
        },
        "zh": {
          "title": "上多瑙河湿地、阿帕丁与贝兹丹河畔鱼馆传统",
          "shortDescription": "联合国教科文组织多瑙河洪泛生态区，融合潘诺尼亚渔村文化与柴火鱼汤木屋餐馆。",
          "longDescription": "多瑙河在巴奇卡西北部流入塞尔维亚，上多瑙河特别自然保护区作为联合国教科文组织巴奇卡多瑙河生物圈保护区的一部分，保留了广袤的河汊与天然鱼类产卵湿地。阿帕丁与贝兹丹沿岸世代延续着多瑙河垂钓与木屋河畔鱼馆（čarda）文化，以柴火铁锅慢炖多瑙河鱼汤闻名。保护区对垂钓区域实行严格分区管理，出行前请务必直接向 JP Vojvodinašume 与 JVP Vode Vojvodine 核实最新许可与开放水域。",
          "location": "阿帕丁与贝兹丹 · 上多瑙河",
          "bestTimeToVisit": "5月至10月（多瑙河水位平稳期）",
          "insiderTip": "建议预订贝兹丹或阿帕丁传统河畔鱼馆的傍晚餐位，并通过 vojvodinasume.rs 与 vodevojvodine.com 提前核实保护区垂钓规定。"
        }
      }'::jsonb
    ),

    -- ========================================================================
    -- WW-03: DRINA HUCHEN (MLADICA) HERITAGE & BAJINA BAŠTA ANGLING (EC-009)
    -- ========================================================================
    (
      'WW-03',
      'Drina Huchen (Mladica) Heritage & Bajina Bašta Angling',
      'Tradicija lova na drinsku mladicu i ribolovna kultura Bajine Bašte',
      'Nature',
      'Europe’s storied Danube salmon river, where deep emerald eddies meet strict conservation seasons and riverside timber lodges.',
      'Čuvena reka drinske mladice, gde se smaragdni virovi spajaju sa strogim režimom zaštite ribljeg fonda i mirnim brvnarama uz obalu.',
      'Along the broad emerald bends of the Drina River near Bajina Bašta, Serbia holds one of Europe’s most respected freshwater angling traditions: the conservation and ethical pursuit of the Danube salmon (huchen, locally called mladica), alongside grayling and nase along fast gravel runs. Because the Drina is a transboundary river with strictly protected spawning windows and size/catch limits, local river-bailiff stewardship and angler clubs emphasize patience, seasonal restraint, and respect for cold hydro-regulated currents. Even visitors who come without rods find an atmospheric river heritage of wooden riverside lodges, hand-carved wooden boats, and fresh river-bank hospitality at the foot of Tara. Always verify current regional fishing permits, closed seasons, and border-river regulations directly with official state fisheries authorities before fishing.',
      'Duž širokih smaragdnih meandara Drine kod Bajine Bašte čuva se jedna od najuglednijih slatkovodnih ribolovnih tradicija u Evropi — očuvanje i odgovoran odnos prema drinskoj mladici, uz lipljena i skobalja u brzim šljunkovitim tokovima. Kako je Drina pogranična reka sa strogo zaštićenim periodima mresta i ograničenjima ulova, lokalna ribočuvarska praksa naglašava strpljenje, poštovanje lovostaja i oprez zbog promenljivog vodostaja. I posetioci koji ne pecaju otkrivaju autentičnu kulturu drvenih kuća uz reku, tradicionalnih čamaca i mirnog podrinjskog gostoprimstva podno Tare. Važeće dozvole, lovostaj i pravila za pograničnu reku uvek proverite direktno kod zvaničnih nadležnih institucija.',
      '/src/assets/images/drina_soft_rafting_river_1778848188991.webp',
      'Full day',
      '2h 45m from Belgrade',
      165,
      'Bajina Bašta, Drina River',
      'Bajina Bašta, reka Drina',
      'Permit & riverside lodge vary by season',
      'car',
      43.9718,
      19.5672,
      'June to November (strict spring spawning closures apply; verify official calendar)',
      'Od juna do novembra (strogi prolećni lovostaj; proveriti zvanični kalendar)',
      'Drina water levels fluctuate with upstream hydro releases; verify official permit rules via srbijasume.rs and stay in a calm wooden lodge above the riverbanks.',
      'Vodostaj Drine menja se usled rada hidroelektrane; proverite zvanične dozvole putem srbijasume.rs i birajte mirne brvnare uz obalu.',
      ARRAY['Nature', 'Heritage', 'Calm'],
      92,
      -0.75,
      -0.25,
      '{
        "website": "https://www.srbijasume.rs",
        "collectionTarget": "EC-009",
        "heritageDomain": "wild_waters_fishing_heritage",
        "mediaReviewStatus": "REUSED_APPROVED_PLACEHOLDER_PENDING_HUMAN_PHOTO",
        "regulatoryNote": "Transboundary river with strict huchen (mladica) spawning closures and permit rules; verify directly with official fisheries authorities.",
        "seasonality": "summer-fall",
        "budgetLevel": "moderate",
        "recommendedVisitDuration": 480
      }'::jsonb,
      '{
        "en": {
          "title": "Drina Huchen (Mladica) Heritage & Bajina Bašta Angling",
          "shortDescription": "Europe’s storied Danube salmon river, where deep emerald eddies meet strict conservation seasons and riverside timber lodges.",
          "longDescription": "Along the broad emerald bends of the Drina River near Bajina Bašta, Serbia holds one of Europe’s most respected freshwater angling traditions: the conservation and ethical pursuit of the Danube salmon (huchen, locally called mladica), alongside grayling and nase along fast gravel runs. Because the Drina is a transboundary river with strictly protected spawning windows and size/catch limits, local river-bailiff stewardship and angler clubs emphasize patience, seasonal restraint, and respect for cold hydro-regulated currents. Even visitors who come without rods find an atmospheric river heritage of wooden riverside lodges, hand-carved wooden boats, and fresh river-bank hospitality at the foot of Tara. Always verify current regional fishing permits, closed seasons, and border-river regulations directly with official state fisheries authorities before fishing.",
          "location": "Bajina Bašta, Drina River",
          "bestTimeToVisit": "June to November (strict spring spawning closures apply; verify official calendar)",
          "insiderTip": "Drina water levels fluctuate with upstream hydro releases; verify official permit rules via srbijasume.rs and stay in a calm wooden lodge above the riverbanks."
        },
        "sr": {
          "title": "Tradicija lova na drinsku mladicu i ribolovna kultura Bajine Bašte",
          "shortDescription": "Čuvena reka drinske mladice, gde se smaragdni virovi spajaju sa strogim režimom zaštite ribljeg fonda i mirnim brvnarama uz obalu.",
          "longDescription": "Duž širokih smaragdnih meandara Drine kod Bajine Bašte čuva se jedna od najuglednijih slatkovodnih ribolovnih tradicija u Evropi — očuvanje i odgovoran odnos prema drinskoj mladici, uz lipljena i skobalja u brzim šljunkovitim tokovima. Kako je Drina pogranična reka sa strogo zaštićenim periodima mresta i ograničenjima ulova, lokalna ribočuvarska praksa naglašava strpljenje, poštovanje lovostaja i oprez zbog promenljivog vodostaja. I posetioci koji ne pecaju otkrivaju autentičnu kulturu drvenih kuća uz reku, tradicionalnih čamaca i mirnog podrinjskog gostoprimstva podno Tare. Važeće dozvole, lovostaj i pravila za pograničnu reku uvek proverite direktno kod zvaničnih nadležnih institucija.",
          "location": "Bajina Bašta, reka Drina",
          "bestTimeToVisit": "Od juna do novembra (strogi prolećni lovostaj; proveriti zvanični kalendar)",
          "insiderTip": "Vodostaj Drine menja se usled rada hidroelektrane; proverite zvanične dozvole putem srbijasume.rs i birajte mirne brvnare uz obalu."
        },
        "hu": {
          "title": "Drina dunai galóca (mladica) örökség és Bajina Bašta horgászkultúrája",
          "shortDescription": "Európa legendás galócás folyója, ahol smaragdzöld örvények, szigorú ívási tilalmak és vízparti faházak találkoznak.",
          "longDescription": "A Bajina Bašta melletti Drina kanyarulatai Európa egyik legismertebb édesvízi horgászhagyományát őrzik: a dunai galóca (mladica), valamint a pénzes pér védelmét és felelős horgászatát. Határfolyóként a Drinán szigorú ívási tilalmak és vízállás-változások érvényesek, ezért a helyi halőrök a szezonális mértékletességet hangsúlyozzák. A folyóparti faházak és a Tara alatti vendégszeretet a horgászbot nélkül érkezőket is lenyűgözi. Horgászat előtt mindig ellenőrizze a hatályos engedélyeket és tilalmi időszakokat a hivatalos hatóságoknál.",
          "location": "Bajina Bašta, Drina folyó",
          "bestTimeToVisit": "Júniustól novemberig (szigorú tavaszi ívási tilalommal)",
          "insiderTip": "A Drina vízállása a vízerőmű működése miatt változhat; az engedélyeket ellenőrizze a srbijasume.rs oldalon."
        },
        "de": {
          "title": "Drina-Huchen-Erbe (Mladica) & Anglertradition in Bajina Bašta",
          "shortDescription": "Europas berühmter Huchenfluss, an dem smaragdgrüne Gumpen auf strenge Schonzeiten und ruhige Holz-Lodges treffen.",
          "longDescription": "Entlang der smaragdgrünen Schleifen der Drina bei Bajina Bašta pflegt Serbien eine der angesehensten Süßwassertraditionen Europas: den Schutz und die verantwortungsvolle Fischerei rund um den Donaulachs (Huchen/Mladica) sowie Äschen. Als Grenzfluss unterliegt die Drina strengen Laichschonzeiten und wasserstandsbedingten Regeln. Auch ohne Angel bietet die Region eine besondere Flusskultur mit Holzhütten und Gastfreundschaft am Fuße der Tara. Prüfen Sie aktuelle Genehmigungen, Schonzeiten und Grenzflussregeln stets direkt bei den zuständigen Behörden.",
          "location": "Bajina Bašta, Fluss Drina",
          "bestTimeToVisit": "Juni bis November (strenge Frühjahrsschonzeiten beachten)",
          "insiderTip": "Der Wasserstand der Drina schwankt durch Wasserkraftwerke; informieren Sie sich über Genehmigungen direkt auf srbijasume.rs."
        },
        "es": {
          "title": "Legado del hucho del Drina (Mladica) y tradición pesquera de Bajina Bašta",
          "shortDescription": "El célebre río europeo del salmón del Danubio, donde pozas esmeralda se unen a vedas estrictas y cabañas ribereñas.",
          "longDescription": "En los meandros esmeralda del río Drina cerca de Bajina Bašta perdura una de las tradiciones de pesca fluvial más respetadas de Europa: la conservación del hucho o salmón del Danubio (mladica) y del tímalo. Al ser un río fronterizo con periodos de desove estrictamente protegidos, los clubes locales y guardas fluviales priorizan la pesca ética y la prudencia ante cambios de caudal. Incluso sin caña, las cabañas de madera junto al agua y la hospitalidad al pie de Tara ofrecen una estancia serena. Verifique siempre permisos y vedas oficiales antes de pescar.",
          "location": "Bajina Bašta, río Drina",
          "bestTimeToVisit": "Junio a noviembre (con estrictas vedas primaverales de desove)",
          "insiderTip": "El nivel del Drina varía por las presas aguas arriba; consulte normativa de permisos directamente en srbijasume.rs."
        },
        "ru": {
          "title": "Наследие дринского тайменя (младицы) и рыбалка у Баины-Башты",
          "shortDescription": "Знаменитая река дунайского лосося, где изумрудные омуты сочетаются со строгими сезонами охраны и деревянными домиками у воды.",
          "longDescription": "На изумрудных излучинах Дрины близ Баины-Башты сохраняется одна из самых уважаемых речных традиций Европы — охрана и ответственная ловля дунайского тайменя (младицы), а также хариуса. Дрина является пограничной рекой со строгими нерестовыми запретами и правилами охраны рыбных запасов, а местная речная культура объединяет деревянные домики у воды и спокойное гостеприимство у подножия Тары. Перед рыбалкой всегда уточняйте действующие разрешения и сроки запретов у официальных органов.",
          "location": "Баина-Башта, река Дрина",
          "bestTimeToVisit": "С июня по ноябрь (действуют строгие весенние нерестовые запреты)",
          "insiderTip": "Уровень воды в Дрине меняется из-за работы ГЭС; актуальные правила и лицензии проверяйте на srbijasume.rs."
        },
        "zh": {
          "title": "德里纳河哲罗鲑传承与巴伊纳巴什塔垂钓文化",
          "shortDescription": "欧洲闻名的多瑙河哲罗鲑栖息河段，融合严格禁渔期保护与河畔木屋旅居传统。",
          "longDescription": "在巴伊纳巴什塔附近的翠绿德里纳河湾，延续着欧洲备受推崇的淡水垂钓传统——对多瑙河哲罗鲑（当地称 mladica）及茴鱼的保护与自律垂钓。作为跨境河流，德里纳河实行严格的产卵季禁渔与规格限制，沿河护渔与木屋待客文化同样值得细品。垂钓前请务必直接向官方渔业管理机构核实最新许可、禁渔日历与跨境水域规定。",
          "location": "巴伊纳巴什塔 · 德里纳河",
          "bestTimeToVisit": "6月至11月（春季产卵期严格禁渔，须核实官方日历）",
          "insiderTip": "德里纳河水位受上游水电站调度影响，请提前通过 srbijasume.rs 核实垂钓许可与安全须知。"
        }
      }'::jsonb
    ),

    -- ========================================================================
    -- WW-04: VLASINA LAKE HIGHLAND ANGLING & PEAT-ISLAND WATERS (EC-009)
    -- ========================================================================
    (
      'WW-04',
      'Vlasina Lake Highland Angling & Peat-Island Waters',
      'Vlasinsko jezero — planinski ribolov i plutajuća tresetna ostrva',
      'Nature',
      'Serbia’s highest mountain lake at 1,200 metres, known for drifting peat islands, cool birch shores, and unhurried highland angling.',
      'Najviše planinsko jezero Srbije na 1.200 metara nadmorske visine, poznato po plutajućim tresetnim ostrvima, brezovim obalama i mirnom planinskom ribolovu.',
      'Set across a cool southeastern mountain plateau at roughly 1,200 metres above sea level, Vlasina Lake is protected as a Landscape of Outstanding Features famed for its drifting peat islands, birch forests, and pure mountain feeder streams. Unlike lowland reservoirs, Vlasina offers crisp summer air and a quiet highland fishing culture centred on perch, chub, carp, and cold-water mountain species, paired with small family guesthouses and hearty southern Serbian mountain fare. Because the lake’s peat-island ecosystem and birdlife are ecologically sensitive, shoreline access, boat rules, and fishing permits are strictly regulated—confirm current recreational fishing regulations and protected-zone boundaries with the official reserve manager and state authorities before planning any water activity.',
      'Smešteno na svežoj jugoistočnoj planinskoj visoravni na oko 1.200 metara nadmorske visine, Vlasinsko jezero je zaštićeni predeo izuzetnih odlika poznat po plutajućim tresetnim ostrvima, brezovim šumama i hladnim planinskim pritokama. Za razliku od ravničarskih akumulacija, Vlasina pruža prijatnu letnju svežinu i mirnu planinsku ribolovnu tradiciju, uz porodične pansione i tradicionalnu kuhinju juga Srbije. Zbog osetljivosti tresetnih ostrva i ptičjeg sveta, pristup obali, korišćenje čamaca i ribolovne dozvole su strogo uređeni — važeća pravila uvek proverite kod zvaničnog upravljača zaštićenog područja pre dolaska.',
      '/src/assets/images/uvac_meanders_1778841048759.png',
      'Full day or weekend',
      '4h from Belgrade',
      240,
      'Vlasina Plateau, Surdulica',
      'Vlasinska visoravan, Surdulica',
      'Permit & mountain guesthouse vary by season',
      'car',
      42.7042,
      22.3414,
      'June to September (cool alpine evenings even in midsummer)',
      'Od juna do septembra (sveže planinske večeri i usred leta)',
      'Pack warm evening layers even in July and confirm current lake fishing permits and protected peat-island zones directly with official authorities via srbijasume.rs.',
      'Ponesite topliju garderobu za večeri i usred jula, a važeće dozvole i zaštićene zone tresetnih ostrva proverite kod nadležnih institucija i putem srbijasume.rs.',
      ARRAY['Nature', 'Calm', 'Authentic'],
      89,
      -0.80,
      -0.55,
      '{
        "website": "https://www.srbijasume.rs",
        "collectionTarget": "EC-009",
        "heritageDomain": "wild_waters_fishing_heritage",
        "mediaReviewStatus": "REUSED_APPROVED_PLACEHOLDER_PENDING_HUMAN_PHOTO",
        "regulatoryNote": "Landscape of Outstanding Features; verify current fishing permits, boat rules, and protected peat-island boundaries directly with the managing authority.",
        "seasonality": "summer-fall",
        "budgetLevel": "low",
        "recommendedVisitDuration": 480
      }'::jsonb,
      '{
        "en": {
          "title": "Vlasina Lake Highland Angling & Peat-Island Waters",
          "shortDescription": "Serbia’s highest mountain lake at 1,200 metres, known for drifting peat islands, cool birch shores, and unhurried highland angling.",
          "longDescription": "Set across a cool southeastern mountain plateau at roughly 1,200 metres above sea level, Vlasina Lake is protected as a Landscape of Outstanding Features famed for its drifting peat islands, birch forests, and pure mountain feeder streams. Unlike lowland reservoirs, Vlasina offers crisp summer air and a quiet highland fishing culture centred on perch, chub, carp, and cold-water mountain species, paired with small family guesthouses and hearty southern Serbian mountain fare. Because the lake’s peat-island ecosystem and birdlife are ecologically sensitive, shoreline access, boat rules, and fishing permits are strictly regulated—confirm current recreational fishing regulations and protected-zone boundaries with the official reserve manager and state authorities before planning any water activity.",
          "location": "Vlasina Plateau, Surdulica",
          "bestTimeToVisit": "June to September (cool alpine evenings even in midsummer)",
          "insiderTip": "Pack warm evening layers even in July and confirm current lake fishing permits and protected peat-island zones directly with official authorities via srbijasume.rs."
        },
        "sr": {
          "title": "Vlasinsko jezero — planinski ribolov i plutajuća tresetna ostrva",
          "shortDescription": "Najviše planinsko jezero Srbije na 1.200 metara nadmorske visine, poznato po plutajućim tresetnim ostrvima, brezovim obalama i mirnom planinskom ribolovu.",
          "longDescription": "Smešteno na svežoj jugoistočnoj planinskoj visoravni na oko 1.200 metara nadmorske visine, Vlasinsko jezero je zaštićeni predeo izuzetnih odlika poznat po plutajućim tresetnim ostrvima, brezovim šumama i hladnim planinskim pritokama. Za razliku od ravničarskih akumulacija, Vlasina pruža prijatnu letnju svežinu i mirnu planinsku ribolovnu tradiciju, uz porodične pansione i tradicionalnu kuhinju juga Srbije. Zbog osetljivosti tresetnih ostrva i ptičjeg sveta, pristup obali, korišćenje čamaca i ribolovne dozvole su strogo uređeni — važeća pravila uvek proverite kod zvaničnog upravljača zaštićenog područja pre dolaska.",
          "location": "Vlasinska visoravan, Surdulica",
          "bestTimeToVisit": "Od juna do septembra (sveže planinske večeri i usred leta)",
          "insiderTip": "Ponesite topliju garderobu za večeri i usred jula, a važeće dozvole i zaštićene zone tresetnih ostrva proverite kod nadležnih institucija i putem srbijasume.rs."
        },
        "hu": {
          "title": "Vlasina-tó — magashegyi horgászat és úszó tőzegszigetek",
          "shortDescription": "Szerbia legmagasabban fekvő, 1200 méteres hegyi tava úszó tőzegszigetekkel, nyírfás partokkal és nyugodt horgászkultúrával.",
          "longDescription": "A délkelet-szerbiai magasföldön, 1200 méter tengerszint feletti magasságban fekvő Vlasina-tó kiemelt természeti tájvédelmi terület, amely úszó tőzegszigeteiről és tiszta hegyi patakjairól ismert. Hűvös nyári levegője és csendes hegyi vendégházai különleges élményt nyújtanak. A tőzegszigetek ökoszisztémája érzékeny: a horgászengedélyeket és a védett övezetek határait mindig közvetlenül a hivatalos kezelőnél ellenőrizze.",
          "location": "Vlasina-fennsík, Surdulica",
          "bestTimeToVisit": "Júniustól szeptemberig (nyáron is hűvös hegyi esték)",
          "insiderTip": "Vigyen meleg ruhát az estékre még júliusban is, és ellenőrizze a helyi horgászati szabályokat a srbijasume.rs oldalon."
        },
        "de": {
          "title": "Vlasina-See — Hochland-Angeln & schwimmende Torfinseln",
          "shortDescription": "Serbiens höchstgelegener Bergsee auf 1.200 Metern, bekannt für schwimmende Torfinseln, Birkenufer und ruhige Hochland-Tradition.",
          "longDescription": "Auf einer kühlen Hochebene im Südosten Serbiens auf rund 1.200 Metern gelegen, steht der Vlasina-See als Landschaft von herausragender Bedeutung unter Schutz. Schwimmende Torfinseln, Birkenwälder und klare Gebirgszuflüsse prägen eine ruhige Hochlandkultur mit kleinen Familienpensionen. Da das Torfinsel-Ökosystem empfindlich ist, sind Angelgenehmigungen, Bootsregeln und Schutzzonen strikt geregelt — prüfen Sie aktuelle Vorschriften stets direkt bei der zuständigen Verwaltung.",
          "location": "Vlasina-Plateau, Surdulica",
          "bestTimeToVisit": "Juni bis September (auch im Hochsommer frische Abende)",
          "insiderTip": "Nehmen Sie selbst im Juli warme Kleidung für den Abend mit und prüfen Sie Angelregeln vorab über srbijasume.rs."
        },
        "es": {
          "title": "Lago Vlasina — pesca de montaña e islas flotantes de turba",
          "shortDescription": "El lago de montaña más alto de Serbia a 1.200 metros, famoso por sus islas flotantes de turba y su serena cultura de altura.",
          "longDescription": "Ubicado en una meseta del sureste serbio a unos 1.200 metros de altitud, el lago Vlasina es un Paisaje de Características Sobresalientes célebre por sus islas flotantes de turba, bosques de abedules y aguas frescas de montaña. Pequeñas casas rurales y la cocina tradicional del sur completan la visita. Debido a la fragilidad del ecosistema, los permisos de pesca y zonas protegidas están estrictamente regulados: verifique siempre las normas vigentes con la autoridad gestora.",
          "location": "Meseta de Vlasina, Surdulica",
          "bestTimeToVisit": "Junio a septiembre (noches frescas de montaña incluso en pleno verano)",
          "insiderTip": "Lleve ropa de abrigo para la tarde-noche incluso en julio y confirme permisos de pesca a través de srbijasume.rs."
        },
        "ru": {
          "title": "Озеро Власина — высокогорная рыбалка и плавучие торфяные острова",
          "shortDescription": "Самое высокогорное озеро Сербии на высоте 1200 метров, известное плавучими торфяными островами и тихим горным укладом.",
          "longDescription": "Расположенное на прохладном юго-восточном плато на высоте около 1200 метров, озеро Власина охраняется как ландшафт исключительных качеств благодаря плавучим торфяным островам, берёзовым берегам и чистым горным ручьям. Здесь ценят неспешную атмосферу, семейные гостевые дома и традиционную кухню юга Сербии. Из-за уязвимости экосистемы правила рыбалки, пользования лодками и границы охранных зон строго регламентированы — уточняйте их у официальной администрации.",
          "location": "Плато Власина, Сурдулица",
          "bestTimeToVisit": "С июня по сентябрь (прохладные горные вечера даже летом)",
          "insiderTip": "Возьмите тёплую одежду на вечер даже в июле и уточните правила рыболовных разрешений через srbijasume.rs."
        },
        "zh": {
          "title": "弗拉西纳湖高山垂钓与漂浮泥炭岛水域",
          "shortDescription": "塞尔维亚海拔最高的高山湖泊（1200米），以漂浮泥炭岛、白桦林岸与宁静山地垂钓闻名。",
          "longDescription": "位于塞尔维亚东南部海拔约1200米高原上的弗拉西纳湖，是受保护的杰出自然风景区，以随风缓移的漂浮泥炭岛、白桦林与清冽山泉入湖口著称。当地延续着安静的高山湖畔垂钓传统与家庭式山地民宿文化。由于泥炭岛湿地生态脆弱，垂钓许可、船只使用及禁入区均有严格规定，规划水上活动前请务必向官方管理机构核实。",
          "location": "苏尔杜利察 · 弗拉西纳高原",
          "bestTimeToVisit": "6月至9月（盛夏傍晚亦十分清凉）",
          "insiderTip": "即使7月出行也请备好保暖外套，并通过 srbijasume.rs 提前核实湖区许可与保护边界。"
        }
      }'::jsonb
    ),

    -- ========================================================================
    -- FT-01: KARAĐORĐEVO HISTORIC ESTATE & DANUBE ALLUVIAL HERITAGE (EC-010)
    -- ========================================================================
    (
      'FT-01',
      'Karađorđevo Historic Estate & Danube Alluvial Heritage',
      'Istorijsko imanje Karađorđevo i dunavsko šumsko nasleđe',
      'History, Nature',
      'Established in 1885 along Danube floodplains, pairing historic royal hunting-estate heritage, oak wetlands, and a storied stud farm.',
      'Osnovano 1885. godine uz dunavske ritove, gde se spajaju istorijsko nasleđe nekadašnjeg kraljevskog lovišta, hrastove šume i čuvena ergela.',
      'Founded in 1885 near Bačka Palanka, Karađorđevo is one of Serbia’s most historically significant lowland forest estates. Stretching across Danube alluvial oak-and-poplar woodlands and wetlands, it evolved over more than a century from an Austro-Hungarian state stud farm into a renowned royal and diplomatic hunting retreat, wildlife conservation estate, and equestrian heritage site. Today, its surrounding Special Nature Reserve preserves marshland birdlife alongside red deer, fallow deer, and wild boar habitats, while nearby Vojvodina villages offer calm country hospitality and traditional regional cooking. Visitors interested in Serbia’s historic estate traditions and wildlife stewardship should note that protected-reserve status and active estate boundaries are strictly regulated: independent access, guided heritage visits, and any wildlife-management regulations must always be verified directly with the official managing authorities (including JP Vojvodinašume for regional forestry context).',
      'Osnovano 1885. godine nadomak Bačke Palanke, Karađorđevo je jedno od najznačajnijih istorijskih ravničarskih šumskih imanja u Srbiji. Prostirući se duž dunavskih plavnih hrastovih i topolovih šuma i ritova, više od jednog veka razvijalo se od državne ergele u čuveno istorijsko lovačko i diplomatsko imanje, prostor očuvanja divljači i konjičkog nasleđa. Okolni Specijalni rezervat prirode čuva močvarne ptice, jelensku divljač i očuvane ritove, dok obližnja bačka sela nude miran seoski odmor i tradicionalnu kuhinju. Pristup pojedinim delovima imanja i rezervata je strogo regulisan — pravila posete i zvanične informacije uvek proverite unapred kod nadležnih upravljača i putem JP Vojvodinašume.',
      '/src/assets/images/zasavica_reserve_1778841114905.webp',
      'Half to full day',
      '1h 45m from Belgrade',
      105,
      'Karađorđevo, Bačka Palanka',
      'Karađorđevo, Bačka Palanka',
      'Entry & regional dining vary by season',
      'car',
      45.2886,
      19.3075,
      'April to June and September to October',
      'Od aprila do juna i od septembra do oktobra',
      'Combine a visit to the historic Karađorđevo stud farm and museum with Danube-side dining in Bačka Palanka; verify reserve rules via vojvodinasume.rs.',
      'Spojite obilazak istorijske ergele i muzeja u Karađorđevu sa ručkom uz Dunav u Bačkoj Palanci; pravila rezervata proverite na vojvodinasume.rs.',
      ARRAY['Heritage', 'Nature', 'Calm'],
      90,
      -0.35,
      -0.40,
      '{
        "website": "https://www.vojvodinasume.rs",
        "collectionTarget": "EC-010",
        "heritageDomain": "forest_traditions_hunting_heritage",
        "mediaReviewStatus": "REUSED_APPROVED_PLACEHOLDER_PENDING_HUMAN_PHOTO",
        "regulatoryNote": "Historic estate and Special Nature Reserve; protected status does not permit unauthorized entry or hunting. Verify official visitor and regulatory rules directly.",
        "seasonality": "spring-fall",
        "budgetLevel": "moderate",
        "recommendedVisitDuration": 300
      }'::jsonb,
      '{
        "en": {
          "title": "Karađorđevo Historic Estate & Danube Alluvial Heritage",
          "shortDescription": "Established in 1885 along Danube floodplains, pairing historic royal hunting-estate heritage, oak wetlands, and a storied stud farm.",
          "longDescription": "Founded in 1885 near Bačka Palanka, Karađorđevo is one of Serbia’s most historically significant lowland forest estates. Stretching across Danube alluvial oak-and-poplar woodlands and wetlands, it evolved over more than a century from an Austro-Hungarian state stud farm into a renowned royal and diplomatic hunting retreat, wildlife conservation estate, and equestrian heritage site. Today, its surrounding Special Nature Reserve preserves marshland birdlife alongside red deer, fallow deer, and wild boar habitats, while nearby Vojvodina villages offer calm country hospitality and traditional regional cooking. Visitors interested in Serbia’s historic estate traditions and wildlife stewardship should note that protected-reserve status and active estate boundaries are strictly regulated: independent access, guided heritage visits, and any wildlife-management regulations must always be verified directly with the official managing authorities (including JP Vojvodinašume for regional forestry context).",
          "location": "Karađorđevo, Bačka Palanka",
          "bestTimeToVisit": "April to June and September to October",
          "insiderTip": "Combine a visit to the historic Karađorđevo stud farm and museum with Danube-side dining in Bačka Palanka; verify reserve rules via vojvodinasume.rs."
        },
        "sr": {
          "title": "Istorijsko imanje Karađorđevo i dunavsko šumsko nasleđe",
          "shortDescription": "Osnovano 1885. godine uz dunavske ritove, gde se spajaju istorijsko nasleđe nekadašnjeg kraljevskog lovišta, hrastove šume i čuvena ergela.",
          "longDescription": "Osnovano 1885. godine nadomak Bačke Palanke, Karađorđevo je jedno od najznačajnijih istorijskih ravničarskih šumskih imanja u Srbiji. Prostirući se duž dunavskih plavnih hrastovih i topolovih šuma i ritova, više od jednog veka razvijalo se od državne ergele u čuveno istorijsko lovačko i diplomatsko imanje, prostor očuvanja divljači i konjičkog nasleđa. Okolni Specijalni rezervat prirode čuva močvarne ptice, jelensku divljač i očuvane ritove, dok obližnja bačka sela nude miran seoski odmor i tradicionalnu kuhinju. Pristup pojedinim delovima imanja i rezervata je strogo regulisan — pravila posete i zvanične informacije uvek proverite unapred kod nadležnih upravljača i putem JP Vojvodinašume.",
          "location": "Karađorđevo, Bačka Palanka",
          "bestTimeToVisit": "Od aprila do juna i od septembra do oktobra",
          "insiderTip": "Spojite obilazak istorijske ergele i muzeja u Karađorđevu sa ručkom uz Dunav u Bačkoj Palanci; pravila rezervata proverite na vojvodinasume.rs."
        },
        "hu": {
          "title": "Karađorđevo történelmi birtok és dunai ártéri örökség",
          "shortDescription": "1885-ben alapított dunai ártéri birtok történelmi vadászkastély-örökséggel, tölgyesekkel és híres ménesgazdasággal.",
          "longDescription": "A Bácspalánka közelében 1885-ben alapított Karađorđevo Szerbia egyik legjelentősebb történelmi síkvidéki erdőbirtoka. A dunai ártéri tölgyesek és rétek vidékén az egykori állami ménesből királyi és diplomáciai vadászbirtok, valamint természetvédelmi terület alakult ki, amely gímszarvas-, dámszarvas- és madárélőhelyeket őriz. A védett területi státusz szigorúan szabályozott: a látogatási rendet és hatósági előírásokat mindig előzetesen ellenőrizze a hivatalos kezelőknél.",
          "location": "Karađorđevo, Bácspalánka",
          "bestTimeToVisit": "Áprilistól júniusig és szeptembertől októberig",
          "insiderTip": "Kapcsolja össze a történelmi ménes és múzeum megtekintését egy dunai ebéddel Bácspalánkán; a természetvédelmi szabályokat ellenőrizze a vojvodinasume.rs oldalon."
        },
        "de": {
          "title": "Historisches Gut Karađorđevo & Donau-Auenwald-Erbe",
          "shortDescription": "1885 an den Donauauen gegründet, verbindet es historische Jagdgut-Tradition, Eichenwälder und ein traditionsreiches Gestüt.",
          "longDescription": "Das 1885 bei Bačka Palanka gegründete Karađorđevo zählt zu den bedeutendsten historischen Waldgütern Serbiens. In den Eichen- und Pappelauen der Donau entwickelte es sich vom Staatsgestüt zu einem traditionsreichen königlichen und diplomatischen Jagd- und Wildschutzgut. Das umliegende Sondernaturreservat schützt Lebensräume von Rot- und Damwild sowie Wasservögeln. Zugang und Schutzbestimmungen sind streng geregelt: Besucherregeln und offizielle Vorgaben stets vorab direkt bei den zuständigen Behörden prüfen.",
          "location": "Karađorđevo, Bačka Palanka",
          "bestTimeToVisit": "April bis Juni und September bis Oktober",
          "insiderTip": "Verbinden Sie das historische Gestüt und Museum mit ländlicher Donauküche in Bačka Palanka; Reservatsregeln über vojvodinasume.rs prüfen."
        },
        "es": {
          "title": "Finca histórica de Karađorđevo y patrimonio aluvial del Danubio",
          "shortDescription": "Fundada en 1885 junto a las llanuras del Danubio, une legado histórico de finca forestal, robledales y célebre yeguada.",
          "longDescription": "Fundada en 1885 cerca de Bačka Palanka, Karađorđevo es una de las fincas forestales históricas más relevantes de Serbia. Entre bosques aluviales de roble y humedales del Danubio, evolucionó de yeguada estatal a retiro histórico de caza y conservación de fauna, hoy rodeado por una Reserva Natural Especial con ciervo rojo, gamo y avifauna. El acceso y la normativa están estrictamente regulados: verifique siempre normas de visita y regulación oficial con las autoridades gestoras.",
          "location": "Karađorđevo, Bačka Palanka",
          "bestTimeToVisit": "Abril a junio y septiembre a octubre",
          "insiderTip": "Combine la visita a la yeguada histórica y el museo con gastronomía ribereña en Bačka Palanka; consulte información regional en vojvodinasume.rs."
        },
        "ru": {
          "title": "Историческое поместье Караджорджево и дунайские дубравы",
          "shortDescription": "Основанное в 1885 году в пойме Дуная поместье с историческим охотничьим наследием, дубовыми рощами и знаменитым конным заводом.",
          "longDescription": "Основанное в 1885 году близ Бачка-Паланки, Караджорджево является одним из самых значимых исторических лесных поместий Сербии. В пойменных дубравах Дуная оно прошло путь от государственного конного завода до знаменитого королевского и дипломатического угодья. Окружающий природный резерват хранит места обитания благородного оленя, лани и водоплавающих птиц. Доступ и охранный режим строго регулируются — актуальные правила всегда уточняйте заранее у официальных органов.",
          "location": "Караджорджево, Бачка-Паланка",
          "bestTimeToVisit": "С апреля по июнь и с сентября по октябрь",
          "insiderTip": "Совместите посещение исторического конного завода и музея с обедом у Дуная в Бачка-Паланке; правила заповедников уточняйте на vojvodinasume.rs."
        },
        "zh": {
          "title": "卡拉乔尔杰沃历史庄园与多瑙河冲积林遗产",
          "shortDescription": "始建于1885年的多瑙河洪泛区历史庄园，融合传统林苑、橡树湿地与百年马场遗产。",
          "longDescription": "始建于1885年、毗邻巴奇卡帕兰卡的卡拉乔尔杰沃，是塞尔维亚最具历史底蕴的平原森林庄园之一。庄园横跨多瑙河冲积橡树林与湿地，历经百年从国有马场演变为历史林苑与野生动物保护地，周边特别自然保护区栖息着马鹿、黇鹿及丰富湿地鸟类。保护区与庄园准入均有严格规定，参观或了解生态管理制度前请务必直接向官方管理机构核实。",
          "location": "巴奇卡帕兰卡 · 卡拉乔尔杰沃",
          "bestTimeToVisit": "4月至6月及9月至10月",
          "insiderTip": "可将历史马场与博物馆参访同巴奇卡帕兰卡多瑙河畔餐饮结合，区域林业与保护区须知可查阅 vojvodinasume.rs。"
        }
      }'::jsonb
    ),

    -- ========================================================================
    -- FT-02: MOROVIĆ & BOSUT ANCIENT OAK FOREST HERITAGE (EC-010)
    -- ========================================================================
    (
      'FT-02',
      'Morović & Bosut Ancient Oak Forest Heritage',
      'Morović i vekovne hrastove šume Bosuta',
      'Nature, Gastronomy',
      'Centuries-old Slavonian oak woodlands along the Bosut River, preserving Srem forestry stewardship, woodland lodges, and slow-cooked countryside gastronomy.',
      'Vekovne ravničarske hrastove šume duž reke Bosut, koje čuvaju sremačku tradiciju šumarstva, šumske kuće i bogatu seosku kuhinju.',
      'In western Srem where the Studva meets the Bosut River, the village of Morović stands beside one of Serbia’s finest stretches of lowland pedunculate oak forest. Managed under long-term forestry and wildlife-stewardship plans by JP Vojvodinašume, the Bosut woodlands have long been celebrated for their towering oaks, quiet river bends, rich biodiversity, and historic hunting-lodge heritage. Visitors experience the calm rhythm of Srem forest life—strolling quiet woodland lanes, visiting the medieval Morović fortress remnants and wooden church heritage, and lingering over hearty Srem rural dishes such as slow-cooked game stews and local wines. Protected forestry compartments and managed wildlife areas require strict compliance with official regulations; verify visitor trails, seasonal access, and any regulatory questions directly with JP Vojvodinašume.',
      'U zapadnom Sremu, na ušću Studve u Bosut, selo Morović leži uz neke od najlepših ravničarskih šuma hrasta lužnjaka u Srbiji. Pod dugoročnim gazdovanjem JP Vojvodinašume, bosutske šume decenijama čuvaju visoka stabla hrasta, mirne rečne tokove, bogat biljni i životinjski svet i tradiciju šumskih lovačkih kuća. Posetioci ovde doživljavaju tihi ritam sremačkog kraja — šetnje kroz stare šume, obilazak srednjovekovnih ostataka u Moroviću i tradicionalne sremačke specijalitete poput lagano kuvanih lovačkih paprikaša. Zaštićeni šumski odseci i lovno-šumska područja podležu jasnim propisima — pravila kretanja i sezonski pristup uvek proverite direktno kod JP Vojvodinašume.',
      '/src/assets/images/fruska_gora_monastery_vineyard_1778842911981.webp',
      'Half to full day',
      '1h 20m from Belgrade',
      80,
      'Morović & Bosut Forests, Šid',
      'Morović i Bosutske šume, Šid',
      'Rural dining & stay vary by season',
      'car',
      45.0044,
      19.2206,
      'April to June and September to November (autumn oak colours)',
      'Od aprila do juna i od septembra do novembra (jesenje boje hrastovih šuma)',
      'Autumn transforms the Bosut oak canopy into deep bronze; confirm forestry access and regional nature-reserve guidance directly via vojvodinasume.rs.',
      'Jesen boji bosutske hrastove šume u duboke bakarne tonove; pravila kretanja i informacije o šumskim područjima proverite direktno na vojvodinasume.rs.',
      ARRAY['Nature', 'Gastronomy', 'Heritage'],
      90,
      -0.50,
      -0.35,
      '{
        "website": "https://www.vojvodinasume.rs",
        "collectionTarget": "EC-010",
        "heritageDomain": "forest_traditions_hunting_heritage",
        "mediaReviewStatus": "REUSED_APPROVED_PLACEHOLDER_PENDING_HUMAN_PHOTO",
        "regulatoryNote": "Managed lowland oak woodlands under JP Vojvodinašume; verify official visitor access, wildlife quiet periods, and regulations directly.",
        "seasonality": "spring-fall",
        "budgetLevel": "low",
        "recommendedVisitDuration": 300
      }'::jsonb,
      '{
        "en": {
          "title": "Morović & Bosut Ancient Oak Forest Heritage",
          "shortDescription": "Centuries-old Slavonian oak woodlands along the Bosut River, preserving Srem forestry stewardship, woodland lodges, and slow-cooked countryside gastronomy.",
          "longDescription": "In western Srem where the Studva meets the Bosut River, the village of Morović stands beside one of Serbia’s finest stretches of lowland pedunculate oak forest. Managed under long-term forestry and wildlife-stewardship plans by JP Vojvodinašume, the Bosut woodlands have long been celebrated for their towering oaks, quiet river bends, rich biodiversity, and historic hunting-lodge heritage. Visitors experience the calm rhythm of Srem forest life—strolling quiet woodland lanes, visiting the medieval Morović fortress remnants and wooden church heritage, and lingering over hearty Srem rural dishes such as slow-cooked game stews and local wines. Protected forestry compartments and managed wildlife areas require strict compliance with official regulations; verify visitor trails, seasonal access, and any regulatory questions directly with JP Vojvodinašume.",
          "location": "Morović & Bosut Forests, Šid",
          "bestTimeToVisit": "April to June and September to November (autumn oak colours)",
          "insiderTip": "Autumn transforms the Bosut oak canopy into deep bronze; confirm forestry access and regional nature-reserve guidance directly via vojvodinasume.rs."
        },
        "sr": {
          "title": "Morović i vekovne hrastove šume Bosuta",
          "shortDescription": "Vekovne ravničarske hrastove šume duž reke Bosut, koje čuvaju sremačku tradiciju šumarstva, šumske kuće i bogatu seosku kuhinju.",
          "longDescription": "U zapadnom Sremu, na ušću Studve u Bosut, selo Morović leži uz neke od najlepših ravničarskih šuma hrasta lužnjaka u Srbiji. Pod dugoročnim gazdovanjem JP Vojvodinašume, bosutske šume decenijama čuvaju visoka stabla hrasta, mirne rečne tokove, bogat biljni i životinjski svet i tradiciju šumskih lovačkih kuća. Posetioci ovde doživljavaju tihi ritam sremačkog kraja — šetnje kroz stare šume, obilazak srednjovekovnih ostataka u Moroviću i tradicionalne sremačke specijalitete poput lagano kuvanih lovačkih paprikaša. Zaštićeni šumski odseci i lovno-šumska područja podležu jasnim propisima — pravila kretanja i sezonski pristup uvek proverite direktno kod JP Vojvodinašume.",
          "location": "Morović i Bosutske šume, Šid",
          "bestTimeToVisit": "Od aprila do juna i od septembra do novembra (jesenje boje hrastovih šuma)",
          "insiderTip": "Jesen boji bosutske hrastove šume u duboke bakarne tonove; pravila kretanja i informacije o šumskim područjima proverite direktno na vojvodinasume.rs."
        },
        "hu": {
          "title": "Morović és a Bosut ősi tölgyerdőinek öröksége",
          "shortDescription": "Évszázados síkvidéki tölgyesek a Bosut mentén, szerémségi erdőgazdálkodási hagyománnyal és vidéki vendéglátással.",
          "longDescription": "Nyugat-Szerémségben, a Bosut és a Studva találkozásánál fekvő Morović Szerbia egyik legszebb kocsányos tölgyese mellett áll. A JP Vojvodinašume hosszú távú erdő- és vadgazdálkodása alatt megőrzött bosuti erdők gazdag élővilágukról, csendes erdei útjaikról és hagyományos erdei házaikról ismertek, amelyeket a szerémségi vidék lassan főzött vadas ételei egészítenek ki. A látogatási és természetvédelmi előírásokat mindig közvetlenül a JP Vojvodinašume oldalán ellenőrizze.",
          "location": "Morović és Bosut-erdők, Šid",
          "bestTimeToVisit": "Áprilistól júniusig és szeptembertől novemberig (őszi tölgyerdő-színek)",
          "insiderTip": "Ősszel bronzszínbe borulnak a bosuti tölgyesek; az erdei látogatási szabályokat ellenőrizze a vojvodinasume.rs oldalon."
        },
        "de": {
          "title": "Morović & die alten Eichenwälder am Bosut",
          "shortDescription": "Jahrhundertealte Stieleichenwälder entlang des Bosut mit syrmischer Forstkultur, Waldhäusern und ländlicher Küche.",
          "longDescription": "Im westlichen Syrmien, wo die Studva in den Bosut mündet, grenzt das Dorf Morović an einige der eindrucksvollsten Tiefland-Eichenwälder Serbiens. Die von JP Vojvodinašume langfristig bewirtschafteten Bosut-Wälder verbinden mächtige Eichenbestände, historische Forst- und Jagdhauskultur sowie bodenständige syrmische Küche mit langsam geschmorten Wildgerichten. Beachten Sie stets die örtlichen Forst- und Schutzregeln und prüfen Sie aktuelle Hinweise direkt über JP Vojvodinašume.",
          "location": "Morović & Bosut-Wälder, Šid",
          "bestTimeToVisit": "April bis Juni und September bis November (Herbstlaub der Eichen)",
          "insiderTip": "Im Herbst färben sich die Bosut-Eichen tief bronzen; prüfen Sie Zugangs- und Forsthinweise direkt auf vojvodinasume.rs."
        },
        "es": {
          "title": "Morović y el patrimonio de los robledales centenarios del Bosut",
          "shortDescription": "Robledales centenarios junto al río Bosut que preservan la silvicultura de Srem, casas forestales y cocina rural lenta.",
          "longDescription": "En el oeste de Srem, donde el Studva confluye con el río Bosut, la aldea de Morović se abre a uno de los robledales de llanura más notables de Serbia. Gestionados por JP Vojvodinašume, los bosques del Bosut conservan robles majestuosos, serenos meandros fluviales, tradición de casas forestales y una gastronomía rural pausada de guisos de caza y vinos locales. Verifique siempre rutas autorizadas y normativa forestal directamente con JP Vojvodinašume.",
          "location": "Morović y bosques del Bosut, Šid",
          "bestTimeToVisit": "Abril a junio y septiembre a noviembre (colores otoñales del roble)",
          "insiderTip": "El otoño tiñe los robledales del Bosut de tonos bronce; confirme accesos forestales y normas en vojvodinasume.rs."
        },
        "ru": {
          "title": "Морович и вековые дубравы Босута",
          "shortDescription": "Столетние равнинные дубравы вдоль реки Босут, традиции сремского лесоводства, лесные усадьбы и неспешная сельская кухня.",
          "longDescription": "На западе Срема, у слияния Студвы и Босута, село Морович соседствует с одними из лучших равнинных дубрав Сербии. Управляемые JP Vojvodinašume, босутские леса берегут вековые дубы, спокойные речные берега, традиции лесных домов и сытную сремскую кухню с томлёными блюдами из дичи. Режим посещения лесных участков и правила охраны природы всегда уточняйте напрямую в JP Vojvodinašume.",
          "location": "Морович и босутские леса, Шид",
          "bestTimeToVisit": "С апреля по июнь и с сентября по ноябрь (осенняя листва дубов)",
          "insiderTip": "Осенью дубравы Босута окрашиваются в глубокую бронзу; правила посещения лесных территорий проверяйте на vojvodinasume.rs."
        },
        "zh": {
          "title": "莫罗维奇与博苏特河百年橡树林传承",
          "shortDescription": "博苏特河畔绵延数百年的平原橡树林，延续斯雷姆林业守护、林间木屋与慢炖乡野风味。",
          "longDescription": "在斯雷姆西部的莫罗维奇村外，绵延着塞尔维亚最具代表性的平原橡树林带。在 JP Vojvodinašume 长期林业与野生动物生态管理下，博苏特森林保留了高大古橡、静谧河湾、林屋文化以及斯雷姆传统的慢炖乡野佳肴。林区与生态保护分区均有明确出入规范，出行前请直接向 JP Vojvodinašume 核实步道与季节准入信息。",
          "location": "希德 · 莫罗维奇与博苏特林区",
          "bestTimeToVisit": "4月至6月及9月至11月（秋季橡林金红）",
          "insiderTip": "深秋橡树林层林尽染；林区步道与生态规范请提前在 vojvodinasume.rs 核实。"
        }
      }'::jsonb
    ),

    -- ========================================================================
    -- FT-03: DELIBLATO SANDS RED DEER RESERVE & BANAT FORESTRY (EC-010)
    -- ========================================================================
    (
      'FT-03',
      'Deliblato Sands Red Deer Reserve & Banat Forestry',
      'Deliblatska peščara — stanište jelena i banatsko šumarstvo',
      'Nature',
      'Europe’s continental dune-steppe forest, shaped by 19th-century afforestation and renowned for autumn red-deer conservation stewardship.',
      'Jedinstveni evropski peščani šumsko-stepski predeo, oblikovan pošumljavanjem od 19. veka i čuven po zaštiti jelenske divljači.',
      'Spanning over 30,000 hectares across southern Banat, the Special Nature Reserve Deliblato Sands (Deliblatska peščara) represents one of Europe’s most remarkable achievements in historical forestry: two centuries of systematic afforestation that stabilized shifting Pannonian dunes into a rich mosaic of black pine, acacia, oak, and steppe glades. Managed by JP Vojvodinašume, the reserve is an essential sanctuary for red deer, roe deer, steppe birds, and rare flora. Every September, the resonance of the autumn red-deer rut draws wildlife observers who respect strict quiet-period boundaries, while Banat villages on the reserve’s edge welcome guests with honey, rural inns, and slow-paced hospitality. Protected-reserve status strictly governs access and never implies automatic hunting permission—confirm current visitor zones, seasonal quiet periods, and official rules directly with JP Vojvodinašume.',
      'Prostirući se na više od 30.000 hektara u južnom Banatu, Specijalni rezervat prirode Deliblatska peščara predstavlja jedno od najznačajnijih istorijskih dostignuća evropskog šumarstva — dva veka planskog pošumljavanja kojim su pokretni peskovi pretvoreni u bogat mozaik borovih, bagremovih, hrastovih šuma i stepskih proplanaka. Pod upravom JP Vojvodinašume, rezervat je ključno stanište jelenske divljači, srna i retke stepske flore. Tokom jesenje rike jelena posebno je važno poštovanje mirnih zona, dok obližnja banatska sela pružaju topao seoski smeštaj i medarsku tradiciju. Status rezervata strogo uređuje pristup i ne podrazumeva automatsko pravo lova — važeća pravila uvek proverite direktno kod JP Vojvodinašume.',
      '/src/assets/images/zagajicka_hills.jpg',
      'Half to full day',
      '1h 15m from Belgrade',
      75,
      'Deliblato & Čardak, South Banat',
      'Deliblato i Čardak, južni Banat',
      'Reserve entry & Banat stays vary by season',
      'car',
      44.8928,
      21.0844,
      'April to June and September to October (respect autumn deer rut quiet zones)',
      'Od aprila do juna i od septembra do oktobra (poštovati mirne zone tokom jesenje rike jelena)',
      'Start at the Čardak educational forestry centre for marked trail maps and verify seasonal wildlife-protection notices directly on vojvodinasume.rs.',
      'Započnite obilazak u edukativnom centru Čardak radi mapa obeleženih staza i proverite sezonska obaveštenja rezervata na vojvodinasume.rs.',
      ARRAY['Nature', 'Calm', 'Authentic'],
      91,
      -0.60,
      -0.45,
      '{
        "website": "https://www.vojvodinasume.rs",
        "collectionTarget": "EC-010",
        "heritageDomain": "forest_traditions_hunting_heritage",
        "mediaReviewStatus": "REUSED_APPROVED_PLACEHOLDER_PENDING_HUMAN_PHOTO",
        "regulatoryNote": "Special Nature Reserve managed by JP Vojvodinašume; respect fire-prevention and wildlife quiet-period rules. Protected status does not authorize hunting.",
        "seasonality": "spring-fall",
        "budgetLevel": "low",
        "recommendedVisitDuration": 360
      }'::jsonb,
      '{
        "en": {
          "title": "Deliblato Sands Red Deer Reserve & Banat Forestry",
          "shortDescription": "Europe’s continental dune-steppe forest, shaped by 19th-century afforestation and renowned for autumn red-deer conservation stewardship.",
          "longDescription": "Spanning over 30,000 hectares across southern Banat, the Special Nature Reserve Deliblato Sands (Deliblatska peščara) represents one of Europe’s most remarkable achievements in historical forestry: two centuries of systematic afforestation that stabilized shifting Pannonian dunes into a rich mosaic of black pine, acacia, oak, and steppe glades. Managed by JP Vojvodinašume, the reserve is an essential sanctuary for red deer, roe deer, steppe birds, and rare flora. Every September, the resonance of the autumn red-deer rut draws wildlife observers who respect strict quiet-period boundaries, while Banat villages on the reserve’s edge welcome guests with honey, rural inns, and slow-paced hospitality. Protected-reserve status strictly governs access and never implies automatic hunting permission—confirm current visitor zones, seasonal quiet periods, and official rules directly with JP Vojvodinašume.",
          "location": "Deliblato & Čardak, South Banat",
          "bestTimeToVisit": "April to June and September to October (respect autumn deer rut quiet zones)",
          "insiderTip": "Start at the Čardak educational forestry centre for marked trail maps and verify seasonal wildlife-protection notices directly on vojvodinasume.rs."
        },
        "sr": {
          "title": "Deliblatska peščara — stanište jelena i banatsko šumarstvo",
          "shortDescription": "Jedinstveni evropski peščani šumsko-stepski predeo, oblikovan pošumljavanjem od 19. veka i čuven po zaštiti jelenske divljači.",
          "longDescription": "Prostirući se na više od 30.000 hektara u južnom Banatu, Specijalni rezervat prirode Deliblatska peščara predstavlja jedno od najznačajnijih istorijskih dostignuća evropskog šumarstva — dva veka planskog pošumljavanja kojim su pokretni peskovi pretvoreni u bogat mozaik borovih, bagremovih, hrastovih šuma i stepskih proplanaka. Pod upravom JP Vojvodinašume, rezervat je ključno stanište jelenske divljači, srna i retke stepske flore. Tokom jesenje rike jelena posebno je važno poštovanje mirnih zona, dok obližnja banatska sela pružaju topao seoski smeštaj i medarsku tradiciju. Status rezervata strogo uređuje pristup i ne podrazumeva automatsko pravo lova — važeća pravila uvek proverite direktno kod JP Vojvodinašume.",
          "location": "Deliblato i Čardak, južni Banat",
          "bestTimeToVisit": "Od aprila do juna i od septembra do oktobra (poštovati mirne zone tokom jesenje rike jelena)",
          "insiderTip": "Započnite obilazak u edukativnom centru Čardak radi mapa obeleženih staza i proverite sezonska obaveštenja rezervata na vojvodinasume.rs."
        },
        "hu": {
          "title": "Delibláti-homokpuszta gímszarvas-rezervátum és bánáti erdészet",
          "shortDescription": "Európa kontinentális homokdűnés erdősztyeppje, amelyet 19. századi erdősítés formált és híres az őszi szarvasbőgés védelméről.",
          "longDescription": "A Dél-Bánátban több mint 30 000 hektáron elterülő Delibláti-homokpuszta Különleges Természetvédelmi Terület az európai erdészet két évszázados homokmegkötő munkájának emléke. A JP Vojvodinašume kezelésében álló terület fontos élőhelye a gímszarvasnak, az őznek és a sztyeppei madárvilágnak. A védett státusz szigorúan szabályozza a látogatást és nem jelent vadászati engedélyt: az aktuális övezeteket és csendes időszakokat mindig a JP Vojvodinašume oldalán ellenőrizze.",
          "location": "Deliblát és Csardak, Dél-Bánát",
          "bestTimeToVisit": "Áprilistól júniusig és szeptembertől októberig (szarvasbőgés csendes zónáinak tiszteletével)",
          "insiderTip": "Kezdje a Csardak erdészeti oktatóközpontnál a jelölt térképekért, és ellenőrizze a szezonális szabályokat a vojvodinasume.rs oldalon."
        },
        "de": {
          "title": "Deliblato-Sanddünen — Rotwild-Reservat & Banater Forstkultur",
          "shortDescription": "Europas kontinentale Dünen-Waldsteppe, geprägt von Aufforstungen seit dem 19. Jahrhundert und verantwortungsvollem Rotwildschutz.",
          "longDescription": "Auf über 30.000 Hektar im Südbanat dokumentiert das Sondernaturreservat Deliblatska peščara zwei Jahrhunderte forstlicher Sandbefestigung mit Kiefern-, Akazien- und Eichenbeständen. Unter der Verwaltung von JP Vojvodinašume schützt es bedeutende Lebensräume für Rot- und Rehwild sowie seltene Steppenflora. Der Reservatsstatus regelt den Zugang streng und erlaubt keine automatische Jagd: Prüfen Sie Wege, Ruhezeiten während der Hirschbrunft und offizielle Vorgaben direkt über JP Vojvodinašume.",
          "location": "Deliblato & Čardak, Südbanat",
          "bestTimeToVisit": "April bis Juni und September bis Oktober (Ruhezonen zur Hirschbrunft beachten)",
          "insiderTip": "Starten Sie am Forst-Infozentrum Čardak für markierte Wegkarten und prüfen Sie aktuelle Schutzhinweise auf vojvodinasume.rs."
        },
        "es": {
          "title": "Arenas de Deliblato — Reserva del ciervo rojo y silvicultura del Banato",
          "shortDescription": "Bosque continental de dunas moldeado por dos siglos de reforestación y reconocido por la protección otoñal del ciervo rojo.",
          "longDescription": "Con más de 30.000 hectáreas en el sur del Banato, la Reserva Natural Especial de Deliblatska peščara refleja dos siglos de silvicultura histórica que estabilizaron dunas móviles en un mosaico de pinos, robles y claros esteparios. Gestionada por JP Vojvodinašume, protege hábitats clave de ciervo rojo y corzo. El estatus de reserva regula estrictamente el acceso y no autoriza la caza automáticamente: verifique zonas de visita y periodos de tranquilidad directamente con JP Vojvodinašume.",
          "location": "Deliblato y Čardak, Banato Sur",
          "bestTimeToVisit": "Abril a junio y septiembre a octubre (respetar zonas tranquilas de berrea)",
          "insiderTip": "Comience en el centro forestal Čardak para obtener mapas señalizados y consulte avisos estacionales en vojvodinasume.rs."
        },
        "ru": {
          "title": "Делиблатские пески — олений резерват и банатское лесоводство",
          "shortDescription": "Континентальная дюнная лесостепь Европы, сформированная лесопосадками XIX века и известная охраной благородного оленя.",
          "longDescription": "Занимая более 30 000 гектаров на юге Баната, природный резерват Делиблатские пески хранит двухвековую историю закрепления песков сосновыми, акациевыми и дубовыми лесами. Под управлением JP Vojvodinašume он служит важнейшим убежищем для благородного оленя, косули и степной фауны. Статус заповедника строго регламентирует посещение и не означает автоматического разрешения на охоту: актуальные зоны и периоды тишины уточняйте в JP Vojvodinašume.",
          "location": "Делиблато и Чардак, Южный Банат",
          "bestTimeToVisit": "С апреля по июнь и с сентября по октябрь (соблюдая зоны тишины во время рёва оленей)",
          "insiderTip": "Начните с лесного центра Чардак для получения карт маршрутов и уточняйте сезонные правила на vojvodinasume.rs."
        },
        "zh": {
          "title": "代利布拉托沙地马鹿栖息区与巴纳特林业传承",
          "shortDescription": "始于19世纪固沙造林的欧洲大陆沙丘森林草原，以秋季马鹿生态守护闻名。",
          "longDescription": "横跨南巴纳特三万余公顷的代利布拉托沙地特别自然保护区，凝聚了两个世纪防风固沙造林的历史智慧，形成了松林、槐林、橡林与草原交错的生态画卷。在 JP Vojvodinašume 管理下，这里是马鹿、狍及草原鸟类的重要栖息地。自然保护区实行严格准入规定且并不自动允许狩猎，出行前请务必查阅官方访客区域与静默保护期公告。",
          "location": "南巴纳特 · 代利布拉托与查尔达克",
          "bestTimeToVisit": "4月至6月及9月至10月（秋季鹿鸣季请遵守静默区规定）",
          "insiderTip": "建议从查尔达克林业科普中心获取合规步道图，并在 vojvodinasume.rs 核实季节性保护公告。"
        }
      }'::jsonb
    ),

    -- ========================================================================
    -- FT-04: JASTREBAC MOUNTAIN FORESTRY & UPLAND WILDLIFE TRADITIONS (EC-010)
    -- ========================================================================
    (
      'FT-04',
      'Jastrebac Mountain Forestry & Upland Wildlife Traditions',
      'Planina Jastrebac — šumarska tradicija i planinska divljač',
      'Nature, Gastronomy',
      'One of Serbia’s most densely forested mountain massifs, known for beech-and-birch canopies, upland wildlife stewardship, and traditional mountain lodges.',
      'Jedna od najšumovitijih planina Srbije, poznata po gustim bukovim i brezovim šumama, očuvanju planinske divljači i tradicionalnim planinskim kućama.',
      'Rising smoothly above the Morava valley near Kruševac, Mount Jastrebac (Veliki Jastrebac) is celebrated as one of the most densely forested mountains in the Balkans, cloaked in sweeping beech, oak, and white-birch stands managed by JP Srbijašume. Long associated with central Serbia’s upland forestry culture, wildlife conservation, and quiet mountain retreats, Jastrebac rewards travelers seeking deep woodland shade, clear springs, mushroom-foraging seasons, and honest mountain-lodge dining featuring slow-braised regional dishes and forest produce. Because upland forests encompass both managed forestry compartments and protected natural habitats, visitors should stay on marked trails, respect wildlife quiet periods, and consult JP Srbijašume and Lovački savez Srbije for official regulatory and seasonal guidance.',
      'Uzdižući se iznad doline Morave kod Kruševca, planina Veliki Jastrebac važi za jednu od najšumovitijih planina na Balkanu, prekrivenu gustim bukovim, hrastovim i brezovim šumama kojima gazduje JP Srbijašume. Decenijama povezan sa šumarskom tradicijom centralne Srbije, očuvanjem planinske divljači i mirnim planinskim odmaralištima, Jastrebac pruža dubok hlad, bistre izvore, sezonu šumskih pečuraka i domaću planinsku kuhinju. Kako planinski šumski kompleksi obuhvataju i zaštićena staništa i planski uređena šumska područja, krećite se obeleženim stazama i zvanične informacije uvek proveravajte kod JP Srbijašume i Lovačkog saveza Srbije.',
      '/src/assets/images/tara_national_park_forest_1778843961956.webp',
      'Full day',
      '2h 30m from Belgrade',
      150,
      'Mount Jastrebac, Kruševac',
      'Planina Jastrebac, Kruševac',
      'Mountain lodge dining & stay vary by season',
      'car',
      43.4092,
      21.3917,
      'May to October (cool beech shade in summer; crisp golden foliage in October)',
      'Od maja do oktobra (svež hlad bukovih šuma leti i zlatno lišće u oktobru)',
      'Pair a morning woodland walk around Lake Jastrebac with traditional Rasina-district mountain hospitality; verify forestry and wildlife rules via srbijasume.rs and lovackisavezsrbije.rs.',
      'Spojite jutarnju šetnju šumama oko Jastrebačkog jezera sa tradicionalnom kuhinjom rasinskog kraja; zvanične informacije proverite na srbijasume.rs i lovackisavezsrbije.rs.',
      ARRAY['Nature', 'Calm', 'Gastronomy'],
      89,
      -0.70,
      -0.50,
      '{
        "website": "https://www.srbijasume.rs",
        "collectionTarget": "EC-010",
        "heritageDomain": "forest_traditions_hunting_heritage",
        "mediaReviewStatus": "REUSED_APPROVED_PLACEHOLDER_PENDING_HUMAN_PHOTO",
        "regulatoryNote": "Managed upland forest massif under JP Srbijašume; verify official trail, seasonal wildlife-protection, and regulatory information directly.",
        "seasonality": "spring-fall",
        "budgetLevel": "low",
        "recommendedVisitDuration": 420
      }'::jsonb,
      '{
        "en": {
          "title": "Jastrebac Mountain Forestry & Upland Wildlife Traditions",
          "shortDescription": "One of Serbia’s most densely forested mountain massifs, known for beech-and-birch canopies, upland wildlife stewardship, and traditional mountain lodges.",
          "longDescription": "Rising smoothly above the Morava valley near Kruševac, Mount Jastrebac (Veliki Jastrebac) is celebrated as one of the most densely forested mountains in the Balkans, cloaked in sweeping beech, oak, and white-birch stands managed by JP Srbijašume. Long associated with central Serbia’s upland forestry culture, wildlife conservation, and quiet mountain retreats, Jastrebac rewards travelers seeking deep woodland shade, clear springs, mushroom-foraging seasons, and honest mountain-lodge dining featuring slow-braised regional dishes and forest produce. Because upland forests encompass both managed forestry compartments and protected natural habitats, visitors should stay on marked trails, respect wildlife quiet periods, and consult JP Srbijašume and Lovački savez Srbije for official regulatory and seasonal guidance.",
          "location": "Mount Jastrebac, Kruševac",
          "bestTimeToVisit": "May to October (cool beech shade in summer; crisp golden foliage in October)",
          "insiderTip": "Pair a morning woodland walk around Lake Jastrebac with traditional Rasina-district mountain hospitality; verify forestry and wildlife rules via srbijasume.rs and lovackisavezsrbije.rs."
        },
        "sr": {
          "title": "Planina Jastrebac — šumarska tradicija i planinska divljač",
          "shortDescription": "Jedna od najšumovitijih planina Srbije, poznata po gustim bukovim i brezovim šumama, očuvanju planinske divljači i tradicionalnim planinskim kućama.",
          "longDescription": "Uzdižući se iznad doline Morave kod Kruševca, planina Veliki Jastrebac važi za jednu od najšumovitijih planina na Balkanu, prekrivenu gustim bukovim, hrastovim i brezovim šumama kojima gazduje JP Srbijašume. Decenijama povezan sa šumarskom tradicijom centralne Srbije, očuvanjem planinske divljači i mirnim planinskim odmaralištima, Jastrebac pruža dubok hlad, bistre izvore, sezonu šumskih pečuraka i domaću planinsku kuhinju. Kako planinski šumski kompleksi obuhvataju i zaštićena staništa i planski uređena šumska područja, krećite se obeleženim stazama i zvanične informacije uvek proveravajte kod JP Srbijašume i Lovačkog saveza Srbije.",
          "location": "Planina Jastrebac, Kruševac",
          "bestTimeToVisit": "Od maja do oktobra (svež hlad bukovih šuma leti i zlatno lišće u oktobru)",
          "insiderTip": "Spojite jutarnju šetnju šumama oko Jastrebačkog jezera sa tradicionalnom kuhinjom rasinskog kraja; zvanične informacije proverite na srbijasume.rs i lovackisavezsrbije.rs."
        },
        "hu": {
          "title": "Jastrebac-hegység — erdészeti hagyomány és hegyvidéki vadvilág",
          "shortDescription": "Szerbia egyik legsűrűbben erdősült hegysége bükkösökkel, hegyvidéki vadgazdálkodási hagyománnyal és erdei vendégházakkal.",
          "longDescription": "A Kruševac fölé magasodó Jastrebac a Balkán egyik legdúsabb erdővel borított hegysége, ahol a JP Srbijašume gondozásában kiterjedt bükk-, tölgy- és nyírerdők húzódnak. A térség a közép-szerbiai hegyi erdészet, a vadvédelem és az őszinte hegyi konyha nyugodt központja. Maradjon a kijelölt ösvényeken, és a hivatalos erdészeti szabályokat mindig a JP Srbijašume oldalán ellenőrizze.",
          "location": "Jastrebac-hegység, Kruševac",
          "bestTimeToVisit": "Májustól októberig (nyáron hűs bükkösök, ősszel aranyló lomb)",
          "insiderTip": "Kapcsolja össze a Jastrebac-tó körüli reggeli sétát a Rasina-vidék hegyi konyhájával; információk: srbijasume.rs és lovackisavezsrbije.rs."
        },
        "de": {
          "title": "Jastrebac-Gebirge — Forstkultur & Bergwild-Traditionen",
          "shortDescription": "Eines der waldreichsten Gebirge Serbiens mit Buchen- und Birkenwäldern, Wildtierpflege und ruhigen Berghäusern.",
          "longDescription": "Oberhalb des Morava-Tals bei Kruševac zählt das Jastrebac-Massiv zu den dichtesten Waldgebirgen des Balkans, bewirtschaftet von JP Srbijašume. Es steht für zentralserbische Bergforstkultur, Wildtierschutz, Pilzsaison und bodenständige Waldhausküche. Bleiben Sie auf markierten Wegen und prüfen Sie offizielle Schutz- und Saisonhinweise direkt bei JP Srbijašume und dem Jagdverband Serbiens.",
          "location": "Jastrebac-Gebirge, Kruševac",
          "bestTimeToVisit": "Mai bis Oktober (kühler Buchenschatten im Sommer, Herbstlaub im Oktober)",
          "insiderTip": "Verbinden Sie einen Waldspaziergang am Jastrebac-See mit regionaler Bergküche; offizielle Hinweise unter srbijasume.rs und lovackisavezsrbije.rs."
        },
        "es": {
          "title": "Monte Jastrebac — silvicultura de montaña y fauna serrana",
          "shortDescription": "Uno de los macizos más boscosos de Serbia, conocido por hayedos, gestión de fauna de montaña y refugios tradicionales.",
          "longDescription": "Elevándose sobre el valle del Morava cerca de Kruševac, el monte Jastrebac es uno de los macizos más densamente arbolados de los Balcanes, gestionado por JP Srbijašume. Reúne tradición forestal del centro de Serbia, conservación de fauna, temporada de setas y hospitalidad serrana. Siga siempre senderos señalizados y consulte normativa oficial en JP Srbijašume y Lovački savez Srbije.",
          "location": "Monte Jastrebac, Kruševac",
          "bestTimeToVisit": "Mayo a octubre (hayedos frescos en verano y follaje dorado en octubre)",
          "insiderTip": "Combine un paseo matinal junto al lago Jastrebac con la cocina regional de Rasina; consulte normas en srbijasume.rs y lovackisavezsrbije.rs."
        },
        "ru": {
          "title": "Гора Ястребац — горное лесоводство и традиции охраны дикой природы",
          "shortDescription": "Один из самых лесистых горных массивов Сербии с буковыми и берёзовыми лесами, охраной горной фауны и уютными горными домами.",
          "longDescription": "Возвышающаяся над долиной Моравы близ Крушеваца гора Ястребац славится густыми буковыми, дубовыми и берёзовыми лесами под управлением JP Srbijašume. Здесь сохраняются традиции центральносербского горного лесоводства, бережного отношения к дикой природе и спокойного отдыха в лесных домах. Придерживайтесь маркированных троп и уточняйте официальные правила через JP Srbijašume и Охотничий союз Сербии.",
          "location": "Гора Ястребац, Крушевац",
          "bestTimeToVisit": "С мая по октябрь (прохлада буковых лесов летом и золотая осень в октябре)",
          "insiderTip": "Совместите утреннюю прогулку у озера Ястребац с традиционной кухней региона Расина; официальные сведения на srbijasume.rs и lovackisavezsrbije.rs."
        },
        "zh": {
          "title": "亚斯特雷巴茨山山地林业与野生动物守护传统",
          "shortDescription": "塞尔维亚森林覆盖率最高的山地之一，以山毛榉与白桦林海、山地生态守护和山间木屋闻名。",
          "longDescription": "矗立于克鲁舍瓦茨莫拉瓦河谷之上的亚斯特雷巴茨山，是巴尔干地区森林最为茂密的山体之一，由 JP Srbijašume 负责大面积山毛榉、橡树与白桦林带的可持续管理。这里延续着塞尔维亚中部的山地林业守护传统与淳朴山居餐饮文化。请沿合规步道游览并尊重野生动物静默期，官方规范可查阅 srbijasume.rs 与 lovackisavezsrbije.rs。",
          "location": "克鲁舍瓦茨 · 亚斯特雷巴茨山",
          "bestTimeToVisit": "5月至10月（盛夏林荫清凉，十月秋色明朗）",
          "insiderTip": "可将亚斯特雷巴茨湖晨间林道漫步与拉西纳地区传统山地美食结合，林区须知见 srbijasume.rs 与 lovackisavezsrbije.rs。"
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
  d.source_id,
  'RS',
  NULL,
  d.title_en,
  d.title_sr,
  d.category,
  d.short_description_en,
  d.short_description_sr,
  d.long_description_en,
  d.long_description_sr,
  d.image_url,
  d.duration,
  d.travel_time,
  d.travel_time_minutes,
  d.location_en,
  d.location_sr,
  d.estimated_cost,
  d.preferred_transport,
  d.latitude,
  d.longitude,
  d.best_time_to_visit_en,
  d.best_time_to_visit_sr,
  d.insider_tip_en,
  d.insider_tip_sr,
  d.moods,
  d.ranking_score,
  d.coordinate_x,
  d.coordinate_y,
  d.metadata,
  d.translations,
  FALSE -- Strictly UNPUBLISHED DRAFT pending explicit Creator approval & photo review
FROM heritage_drafts d
ON CONFLICT (source_id) DO UPDATE SET
  country_code = EXCLUDED.country_code,
  title_en = EXCLUDED.title_en,
  title_sr = EXCLUDED.title_sr,
  category = EXCLUDED.category,
  short_description_en = EXCLUDED.short_description_en,
  short_description_sr = EXCLUDED.short_description_sr,
  long_description_en = EXCLUDED.long_description_en,
  long_description_sr = EXCLUDED.long_description_sr,
  image_url = COALESCE(NULLIF(public.recommendations.image_url, ''), EXCLUDED.image_url),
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
  metadata = EXCLUDED.metadata,
  translations = EXCLUDED.translations,
  is_published = public.recommendations.is_published; -- Never auto-publish on re-run

COMMIT;

-- ============================================================================
-- POST-APPROVAL REFERENCE (DO NOT EXECUTE UNTIL CREATOR APPROVES DRAFTS & PHOTOS):
-- Once WW-01..WW-04 and FT-01..FT-04 are reviewed and explicitly approved by
-- the Creator, a separate Creator-authorized migration can publish them and
-- attach them alongside the complementary stops in EC-009 and EC-010:
--   EC-009 (Wild Waters):       ARRAY['WW-01','WW-02','WW-03','WW-04','108','76','18','62']
--   EC-010 (Forest Traditions): ARRAY['FT-01','FT-02','FT-03','FT-04','112','162','32','160']
-- ============================================================================
