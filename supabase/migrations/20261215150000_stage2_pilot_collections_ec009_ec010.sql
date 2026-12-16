-- ============================================================================
-- IDEMO STAGE 2 FINAL SIGNATURE COLLECTIONS: EC-009 (WILD WATERS) & EC-010 (FOREST TRADITIONS)
-- Migration: 20261215150000_stage2_pilot_collections_ec009_ec010.sql
--
-- Governance & Design Invariants:
--   - Principle 30: Strictly UNPUBLISHED DRAFTS (is_published = FALSE) for Super Admin preview.
--   - Principle 36: Supabase is the Single Source of Truth (SSOT).
--   - Principle 40: Uses ONLY existing human-approved Serbian recommendation imagery.
--   - Safety & Factual Boundaries: Zero fabricated operators/prices/permissions;
--     zero weapons/firearms guidance in EC-010.
--   - Non-destructive & Idempotent: ON CONFLICT DO NOTHING; EC-001..EC-008 untouched.
-- ============================================================================

BEGIN;

-- Precondition: Verify linked published Serbian recommendations exist before seeding drafts
DO $$
DECLARE
    v_missing TEXT[];
BEGIN
    SELECT ARRAY_AGG(req_id ORDER BY req_id)
      INTO v_missing
      FROM UNNEST(ARRAY['108','76','157','18','62','114','112','162','32','160']) AS req_id
     WHERE NOT EXISTS (
         SELECT 1
           FROM public.recommendations r
          WHERE r.source_id = req_id
            AND r.country_code = 'RS'
            AND r.is_published = TRUE
     );

    IF v_missing IS NOT NULL AND array_length(v_missing, 1) > 0 THEN
        RAISE EXCEPTION 'EC-009/EC-010 SEED ABORTED: Missing published RS recommendations: %', v_missing;
    END IF;
END
$$;

INSERT INTO public.editorial_collections (
    id, country_code, slug, category, presentation_mode, sort_order,
    hero_image, gallery, recommendation_ids, visitor_profile, recommended_season,
    translations, is_published
)
VALUES
(
    'EC-009',
    'RS',
    'wild-waters',
    'Nature & Trails',
    'curated_selection',
    90,
    '/src/assets/images/gradac_river_canyon.jpg',
    ARRAY['/src/assets/images/drina_soft_rafting_river_1778848188991.webp', '/src/assets/images/djerdap_gorge_danube_1778842863362.webp'],
    ARRAY['108', '76', '157', '18', '62'],
    ARRAY['Conservation-Minded Anglers', 'River & Wetland Nature Travelers', 'Countryside Gastronomy Enthusiasts'],
    ARRAY['Spring', 'Summer', 'Autumn'],
    '{
  "en": {
    "title": "Wild Waters — Serbia’s Fishing Heritage",
    "subtitle": "Emerald karst rivers, Danube gorges, conservation stewardship, riverside lodges, and local fish tables",
    "introduction": "From the cold, crystal-clear karst canyon of the Gradac River—Serbia’s benchmark strict catch-and-release wild trout stream—to the emerald sweep of the Drina, the dramatic Danube corridor of Đerdap National Park, and the quiet Pannonian backwaters of Carska Bara, Serbia’s waters carry a deep heritage of river stewardship and angling craft. Public fishery managers and sport fishing associations oversee statutory permits, fish-stock conservation, and river-bailiff patrols, while riverside lodges and traditional taverns welcome travelers with slow-simmered fish stews (riblja čorba) and unhurried countryside hospitality.",
    "visitorTakeaway": "Practical note: recreational fishing in Serbia requires a statutory daily, multi-day, or annual license issued by the authorized manager of each fishery area (such as JP Srbijašume, Vode Vojvodine, or national park authorities), and seasonal closed periods, size limits, and barbless catch-and-release rules apply on protected salmonid rivers. Even without casting a line, every stop rewards visitors with clear-water canyon walks, riverside lodging, and authentic regional fish cuisine. Our Concierge can assist with regional hospitality and check whether specialist local guides are currently available.",
    "estimatedDuration": "Half day – 3 days",
    "estimatedBudget": "€20 – €300 (indicative stay/visit; statutory permits separate)",
    "recommendedSeasonLabel": "April – October",
    "geographicScope": "Gradac Gorge, Drina River Valley, Đerdap Gorge & Carska Bara",
    "journeyRationale": {
      "18": "Danube Iron Gates inside Đerdap National Park—historic migratory sturgeon corridor and big-water habitat for Danube wels catfish and zander, complemented by river gastronomy.",
      "62": "Pannonian wetland reserve of Carska Bara in Banat—quiet oxbow waters, ecological stewardship, birdlife observation, and traditional Vojvodina riverside dining.",
      "76": "Emerald Drina River valley, renowned across Europe for huchen (Danube salmon), grayling, and timber riverside lodges framed by forested slopes.",
      "108": "Protected karst canyon of the Gradac River near Valjevo—Serbia’s benchmark strict catch-and-release wild brown trout stream with pure spring water and quiet riverside trails.",
      "157": "Traditional riverside hospitality and ethno-village lodging on the banks of the Drina, pairing unhurried accommodation with local fish stews and countryside dishes."
    }
  },
  "sr": {
    "title": "Divlje vode — Ribolovačko nasleđe Srbije",
    "subtitle": "Smaragdne kraške reke, dunavska klisura, očuvanje voda, rečni konaci i lokalna riblja trpeza",
    "introduction": "Od hladnog, kristalno bistrog kraškog kanjona reke Gradac — uzora strogog „uhvati i pusti“ očuvanja divlje pastrmke u Srbiji — preko smaragdne Drine i dunavskog toka kroz Nacionalni park Đerdap do mirnih panonskih mrtvaja Carske bare, vode Srbije nose bogato nasleđe rečne kulture i sportskog ribolova. Javni upravljači ribarskih područja i ribolovački savezi brinu o zakonskim dozvolama, poribljavanju i ribočuvarskoj službi, dok rečni konaci i čarde dočekuju goste uz domaću riblju čorbu i mirno gostoprimstvo.",
    "visitorTakeaway": "Praktična napomena: rekreativni ribolov u Srbiji zahteva zakonsku dnevnu, višednevnu ili godišnju dozvolu koju izdaje ovlašćeni upravljač ribarskog područja (kao što su JP Srbijašume, Vode Vojvodine ili nacionalni parkovi), uz poštovanje lovostaja, minimalnih mera i režima „uhvati i pusti“ na zaštićenim salmonidnim rekama. I bez ribolova, svaka stanica pruža šetnje kraj bistrih reka, boravak u rečnim konacima i autentičnu riblju gastronomiju. Naš konsijerž može pomoći oko smeštaja i proveriti da li su specijalizovani lokalni vodiči trenutno dostupni.",
    "estimatedDuration": "Pola dana – 3 dana",
    "estimatedBudget": "€20 – €300 (okvirno za boravak/posetu; zakonske dozvole posebno)",
    "recommendedSeasonLabel": "April – Oktobar",
    "geographicScope": "Klisura Gradca, dolina Drine, Đerdapska klisura i Carska bara",
    "journeyRationale": {
      "18": "Dunavska Đerdapska klisura u Nacionalnom parku Đerdap — istorijski put jesetri i veliko stanište dunavskog soma i smuđa uz lokalnu rečnu gastronomiju.",
      "62": "Panonski rezervat Carska bara u Banatu — mirne mrtvaje, očuvanje vlažnih staništa, posmatranje ptica i tradicionalna vojvođanska čarda.",
      "76": "Smaragdna dolina Drine, poznata širom Evrope po mladici, lipljenu i drvenim rečnim konacima okruženim šumovitim padinama.",
      "108": "Zaštićeni kraški kanjon reke Gradac kod Valjeva — uzor strogog „uhvati i pusti“ očuvanja divlje potočne pastrmke, sa hladnom izvorskom vodom i tihim stazama.",
      "157": "Tradicionalno rečno gostoprimstvo i etno-smeštaj na samoj obali Drine, gde se miran odmor spaja sa ribljom čorbom i domaćom kuhinjom."
    }
  },
  "hu": {
    "title": "Vad vizek — Szerbia horgászati öröksége",
    "subtitle": "Smaragdzöld karsztfolyók, a Duna-szoros, vízi természetvédelem, folyóparti vendégházak és halételek",
    "introduction": "A Valjevo melletti Gradac folyó kristálytiszta karsztkanyonjától — Szerbia szigorú „fogd meg és engedd vissza” sebespisztráng-mintavizétől — a smaragdzöld Drinán és a Đerdap Nemzeti Park hatalmas Duna-szorosán át a bánáti Carska Bara csendes holtágaiig Szerbia vizei gazdag folyómenti örökséget hordoznak. Az állami halászati kezelők és horgászszövetségek felügyelik a törvényes engedélyeket, a halállomány védelmét és a halőri szolgálatot, míg a part menti vendégházak és csárdák lassan főzött halászlével és vidéki vendégszeretettel várják az utazókat.",
    "visitorTakeaway": "Gyakorlati tudnivaló: a sporthorgászathoz Szerbiában az adott vízterület hivatalos kezelője (például a Srbijašume, a Vode Vojvodine vagy a nemzeti parkok) által kiadott napi, többnapos vagy éves állami engedély szükséges, a védett pisztrángos folyókon pedig tilalmi idők, méretkorlátok és szakáll nélküli horoggal történő visszaengedés érvényesek. Horgászat nélkül is minden állomás tiszta vizű kanyonsétát, folyóparti szállást és hiteles helyi halgasztronómiát nyújt.",
    "estimatedDuration": "Fél nap – 3 nap",
    "estimatedBudget": "€20 – €300 (tájékoztató szállás/látogatás; az állami engedélyek külön)",
    "recommendedSeasonLabel": "Április – Október",
    "geographicScope": "Gradac-kanyon, Drina-völgy, Đerdap-szoros és Carska Bara",
    "journeyRationale": {
      "18": "A Duna Vaskapu-szorosa a Đerdap Nemzeti Parkban — történelmi tokhal-vándorlási útvonal, valamint a dunai harcsa és süllő nagyvizes élőhelye.",
      "62": "A bánáti Carska Bara vizes élőhely-rezervátum — csendes holtágak, természetvédelem, madármegfigyelés és hagyományos vajdasági halcsárda.",
      "76": "A smaragdzöld Drina völgye, amely Európa-szerte híres galócájáról, pénzes pérjéről és erdős part menti faházairól.",
      "108": "A Valjevo melletti védett Gradac karsztkanyon — Szerbia legismertebb szigorú catch-and-release sebespisztrángos patakja, kristálytiszta forrásvízzel.",
      "157": "Hagyományos folyóparti vendégszeretet és etno-szállás közvetlenül a Drina partján, helyi halászlével és házias konyhával."
    }
  },
  "de": {
    "title": "Wilde Wasser — Serbiens Fischereierbe",
    "subtitle": "Smaragdgrüne Karstflüsse, Donauschlucht, Gewässerschutz, Flusslodges und regionale Fischküche",
    "introduction": "Vom klaren, kühlen Karstcanyon des Gradac — Serbiens Vorbild für streng geschütztes Catch-and-Release-Fliegenfischen auf wilde Bachforellen — über die smaragdgrüne Drina und das Eiserne Tor im Nationalpark Đerdap bis zu den stillen pannonischen Altarmen von Carska Bara bewahren Serbiens Gewässer eine tiefe Kultur der Flusshege. Öffentliche Gewässerbewirtschafter und Sportfischerverbände überwachen gesetzliche Erlaubnisscheine, Fischbesatz und Fischereiaufsicht, während Flusslodges und traditionelle Čardas mit langsam gekochter Fischsuppe (Riblja čorba) und ruhiger Gastfreundschaft empfangen.",
    "visitorTakeaway": "Praktischer Hinweis: Für das Freizeitangeln in Serbien ist eine gesetzliche Tages-, Mehrtages- oder Jahreslizenz des jeweiligen autorisierten Gewässerbewirtschafters (z. B. JP Srbijašume, Vode Vojvodine oder Nationalparkverwaltungen) erforderlich; in geschützten Salmonidengewässern gelten Schonzeiten, Mindestmaße und schonhakenbasierte Catch-and-Release-Regeln. Auch ohne Angelrute belohnt jede Station mit klaren Canyonwegen, Flussunterkünften und authentischer regionaler Fischküche.",
    "estimatedDuration": "Halbtag – 3 Tage",
    "estimatedBudget": "€20 – €300 (Richtwert Aufenthalt/Besuch; gesetzliche Lizenzen separat)",
    "recommendedSeasonLabel": "April – Oktober",
    "geographicScope": "Gradac-Schlucht, Drina-Tal, Đerdap-Schlucht & Carska Bara",
    "journeyRationale": {
      "18": "Das Eiserne Tor der Donau im Nationalpark Đerdap — historischer Wanderkorridor der Störe sowie Großgewässer für Donauwels und Zander.",
      "62": "Pannonisches Feuchtgebietsreservat Carska Bara im Banat — ruhige Altarme, ökologische Pflege, Vogelbeobachtung und traditionelle Vojvodina-Fischküche.",
      "76": "Smaragdgrünes Drina-Tal, europaweit bekannt für Huchen (Donaulachs), Äschen und hölzerne Flusslodges zwischen bewaldeten Hängen.",
      "108": "Geschützte Karstschlucht des Gradac bei Valjevo — Serbiens Maßstab für strenges Catch-and-Release-Wildforellengewässer mit kristallklarem Quellwasser.",
      "157": "Traditionelle Flussgastfreundschaft und Ethno-Unterkünfte direkt am Ufer der Drina, verbunden mit regionaler Fischsuppe und Landküche."
    }
  },
  "es": {
    "title": "Aguas Bravas — El legado pesquero de Serbia",
    "subtitle": "Ríos kársticos esmeralda, gargantas del Danubio, conservación fluvial, cabañas ribereñas y cocina de río",
    "introduction": "Desde el frío y cristalino cañón kárstico del río Gradac —referente en Serbia de la pesca sin muerte estricta de trucha salvaje— hasta el curso esmeralda del Drina, las Puertas de Hierro en el Parque Nacional Đerdap y los tranquilos meandros panónicos de Carska Bara, las aguas serbias guardan una profunda cultura de cuidado fluvial. Gestores públicos de pesca y federaciones deportivas regulan las licencias oficiales, la repoblación y la vigilancia de los cauces, mientras alojamientos ribereños y tabernas tradicionales ofrecen sopas de pescado a fuego lento (riblja čorba) y hospitalidad rural pausada.",
    "visitorTakeaway": "Nota práctica: la pesca recreativa en Serbia exige licencia oficial diaria, de varios días o anual expedida por el gestor autorizado de cada zona pesquera (como JP Srbijašume, Vode Vojvodine o parques nacionales), respetando vedas estacionales, tallas mínimas y normas de captura y suelta sin muerte en ríos salmónidos protegidos. Incluso sin pescar, cada parada ofrece senderos junto a aguas limpias, hospedaje ribereño y gastronomía fluvial auténtica.",
    "estimatedDuration": "Medio día – 3 días",
    "estimatedBudget": "€20 – €300 (estancia/visita orientativa; licencias oficiales aparte)",
    "recommendedSeasonLabel": "Abril – Octubre",
    "geographicScope": "Cañón del Gradac, valle del Drina, garganta de Đerdap y Carska Bara",
    "journeyRationale": {
      "18": "Las Puertas de Hierro del Danubio en el Parque Nacional Đerdap: corredor histórico del esturión y gran hábitat de siluro y lucioperca con cocina danubiana.",
      "62": "Reserva de humedales de Carska Bara en el Banato: aguas serenas de meandro, conservación ecológica, avistamiento de aves y mesa tradicional de Voivodina.",
      "76": "Valle esmeralda del río Drina, célebre en Europa por el salmón del Danubio (hucho), el tímalo y las cabañas de madera junto a la orilla.",
      "108": "Cañón kárstico protegido del río Gradac junto a Valjevo: referente serbio de captura y suelta estricta para trucha común salvaje en aguas de manantial.",
      "157": "Hospitalidad ribereña tradicional y alojamiento rural a orillas del Drina, combinando descanso pausado con guisos de pescado y cocina regional."
    }
  },
  "ru": {
    "title": "Дикие воды — Рыболовное наследие Сербии",
    "subtitle": "Изумрудные карстовые реки, ущелье Дуная, охрана водоёмов, речные дома и местная рыбная кухня",
    "introduction": "От прохладного кристально чистого карстового каньона реки Градац — эталона строгого бережного режима «поймал — отпустил» для дикой форели в Сербии — через изумрудную Дрину и величественное Джердапское ущелье Дуная к тихим паннонским старицам Царска-Бары: реки Сербии бережно хранят культуру водоохранного рыболовства. Государственные управляющие рыболовными угодьями и федерации контролируют официальные лицензии, зарыбление и охрану рек, а прибрежные усадьбы и чарды встречают гостей ароматной ухой (рибля чорба) и спокойным деревенским гостеприимством.",
    "visitorTakeaway": "Практическая заметка: любительская рыбалка в Сербии требует официальной суточной, многодневной или годовой лицензии от уполномоченного управляющего конкретным водоёмом (например, JP Srbijašume, Vode Vojvodine или национальных парков), а на охраняемых форелевых реках действуют сезонные запреты, ограничения по размеру и безбородые крючки в режиме «поймал — отпустил». Даже без удочки каждая точка дарит прогулки у чистой воды, речные усадьбы и подлинную рыбную кухню.",
    "estimatedDuration": "Полдня – 3 дня",
    "estimatedBudget": "€20 – €300 (ориентировочно за визит/проживание; лицензии отдельно)",
    "recommendedSeasonLabel": "Апрель – Октябрь",
    "geographicScope": "Каньон Градаца, долина Дрины, ущелье Джердап и Царска-Бара",
    "journeyRationale": {
      "18": "Железные ворота Дуная в национальном парке Джердап — исторический путь осетровых и богатые воды дунайского сома и судака.",
      "62": "Паннонский водно-болотный заповедник Царска-Бара в Банате — тихие старицы, охрана природы, наблюдение за птицами и традиционная воеводинская чарда.",
      "76": "Изумрудная долина Дрины, известная в Европе дунайским лососем (младицей), хариусом и уютными деревянными домами у воды.",
      "108": "Охраняемый карстовый каньон реки Градац близ Валева — эталонная форелевая река Сербии со строгим режимом «поймал — отпустил» и родниковой водой.",
      "157": "Традиционное прибрежное гостеприимство и этно-комплекс прямо на берегу Дрины с неспешным отдыхом и домашней рыбной ухой."
    }
  },
  "zh": {
    "title": "野水之韵 — 塞尔维亚垂钓与河流遗产",
    "subtitle": "翡翠喀斯特清流、多瑙河铁门峡谷、生态护渔、河畔旅宿与地道河鲜风味",
    "introduction": "从塞尔维亚野生鳟鱼严格钓获放流典范——清冽澄澈的格拉达茨喀斯特峡谷河，到翡翠般蜿蜒的德里纳河、多瑙河铁门国家公园的恢弘河谷，再到静谧的查尔斯卡巴拉潘诺尼亚湿地，塞尔维亚的江河承载着深厚的垂钓传统与水系守护文化。公共渔业管理机构与垂钓协会负责法定许可、鱼类增殖与巡河保护，而河畔木屋旅宿与传统酒馆则以慢炖河鲜鱼汤和从容乡野款待迎接远道而来的旅人。",
    "visitorTakeaway": "实用提示：在塞尔维亚进行休闲垂钓须向各水域法定管理机构（如塞尔维亚国家林业局、伏伊伏丁那水利局或国家公园管理处）办理日票、多日票或年票许可，并严格遵守禁渔期、体长限制以及野生鳟鱼河段的无倒刺钩钓获放流规定。即使不垂钓，沿途每一站皆可收获清流峡谷徒步、河畔木屋住宿与地道河鲜美食；我们的礼宾团队可协助安排乡野住宿，并核实当前是否有专业本地向导可供预约。",
    "estimatedDuration": "半日 – 3 天",
    "estimatedBudget": "€20 – €300（参考住宿与游览范围；法定垂钓许可另计）",
    "recommendedSeasonLabel": "4 月 – 10 月",
    "geographicScope": "格拉达茨峡谷、德里纳河谷、多瑙河铁门峡谷与查尔斯卡巴拉",
    "journeyRationale": {
      "18": "多瑙河铁门国家公园壮阔河谷——历史上的黑海鲟鱼洄游通道，也是多瑙河大鲶鱼与梭鲈的经典大水域栖息地。",
      "62": "巴纳特地区的查尔斯卡巴拉潘诺尼亚湿地保护区——静谧牛轭湖水道、生态护育、观鸟体验与传统伏伊伏丁那河鲜酒馆。",
      "76": "翡翠色德里纳河谷，以哲罗鲑（多瑙河鲑）、茴鱼及林荫木质河畔旅宿享誉欧洲。",
      "108": "瓦列沃近郊受保护的格拉达茨喀斯特峡谷——塞尔维亚野生褐鳟严格钓获放流标杆溪流，泉水清冽且步道静谧。",
      "157": "坐落于德里纳河畔的传统乡野民俗驿站，将从容河岸住宿与慢炖河鲜鱼汤、山谷风味融为一体。"
    }
  }
}'::jsonb,
    FALSE
),
(
    'EC-010',
    'RS',
    'forest-traditions',
    'Nature & Trails',
    'curated_selection',
    100,
    '/src/assets/images/tara_national_park_forest_1778843961956.webp',
    ARRAY['/src/assets/images/zagajicka_hills.jpg', '/src/assets/images/stara_planina_landscape_1778843454764.webp'],
    ARRAY['114', '112', '162', '32', '160'],
    ARRAY['Forest & Wildlife Conservation Travelers', 'Countryside Lodge & Heritage Guests', 'Regional Gastronomy & Wine Enthusiasts'],
    ARRAY['Spring', 'Autumn', 'Winter'],
    '{
  "en": {
    "title": "Forest Traditions — Serbia’s Hunting Heritage",
    "subtitle": "Historic woodland stewardship, conservation reserves, countryside lodges, game gastronomy, and quiet highland hospitality",
    "introduction": "Long before modern eco-tourism, Serbia’s historic forestry and wildlife stewardship laid the foundations for many of the country’s treasured nature reserves—from Obedska Bara, protected since 1874 along the Sava floodplains, and the steppe-woodland dunes of Deliblato Sands cared for by Vojvodinašume, to the deep spruce-and-beech massifs of Tara and Stara Planina stewarded by Srbijašume. This collection explores that living woodland heritage through conservation landscapes, traditional forest lodges and ethno-villages, seasonal slow-cooked game and forest-mushroom gastronomy, Fruška Gora wines, and unhurried rural stays.",
    "visitorTakeaway": "Practical guidance: Serbian forest and wildlife reserves operate under strict seasonal conservation calendars overseen by public forestry managers (JP Vojvodinašume and JP Srbijašume) and national park authorities. Visitors should stay on marked trails, respect quiet wildlife breeding and winter-feeding periods, and enjoy regional game stews, smoked specialties, and local wines at licensed countryside estates and ethno-villages. Any regulated specialist wildlife or heritage activity is subject to official statutory regulations and separate authorization; our Concierge can assist with countryside lodging and dining and check whether approved local partners are available.",
    "estimatedDuration": "Half day – 3 days",
    "estimatedBudget": "Free – €300 (indicative stay/visit; regulated wildlife activities separate)",
    "recommendedSeasonLabel": "Spring, Autumn & Winter",
    "geographicScope": "Obedska Bara, Deliblato Sands, Fruška Gora, Tara & Stara Planina",
    "journeyRationale": {
      "32": "Deep Dinaric mountain forests of Tara National Park—landmark habitat conservation for brown bears, chamois, and red deer alongside serene woodland walks and mountain lodges.",
      "112": "Special Nature Reserve Deliblato Sands, stewarded by Vojvodinašume with grassland-steppe revitalization, raptor conservation, and rolling Pannonian dune trails.",
      "114": "Protected since 1874 along an oxbow of the Sava—originally a historic royal hunting and wildlife reserve, today a quiet sanctuary showcasing lowland forest and wetland conservation.",
      "160": "Highland ethno-village hospitality beneath Stara Planina, offering traditional stone-and-timber lodging, rustic mountain gastronomy, and access to unspoiled eastern forest ridges.",
      "162": "Countryside timber hospitality on forested Fruška Gora, celebrating traditional slow-cooked game stews, orchard brandies, and historic Srem wines including Bermet."
    }
  },
  "sr": {
    "title": "Šumske tradicije — Lovačko nasleđe Srbije",
    "subtitle": "Istorijsko šumarstvo, rezervati divljači, lovački konaci, gastronomija divljači i mirno planinsko gostoprimstvo",
    "introduction": "Mnogo pre savremenog eko-turizma, istorijsko šumarstvo i briga o divljači postavili su temelje brojnih prirodnih rezervata Srbije — od Obedske bare, zaštićene još 1874. godine u savskim ritovima, i peščarskih staništa Deliblatske peščare pod staranjem Vojvodinašuma, do dubokih šuma Tare i Stare planine kojima upravljaju Srbijašume. Ova kolekcija predstavlja živo šumsko nasleđe kroz očuvane predele, tradicionalne lovačke konake i etno-sela, sezonsku kuhinju od divljači i šumskih pečuraka, fruškogorska vina i miran boravak u prirodi.",
    "visitorTakeaway": "Praktična napomena: šumski i lovni rezervati Srbije funkcionišu prema strogim sezonskim kalendarima zaštite koje sprovode javna šumarska preduzeća (JP Vojvodinašume i JP Srbijašume) i uprave nacionalnih parkova. Posetiocima se preporučuje kretanje obeleženim stazama, poštovanje perioda mira u prirodi i uživanje u tradicionalnim jelima od divljači, domaćim proizvodima i lokalnim vinima u licenciranim seoskim domaćinstvima i etno-selima. Sve zakonski uređene aktivnosti u prirodi podležu propisima nadležnih institucija; naš konsijerž pomaže oko smeštaja i trpeze i proverava dostupnost odobrenih lokalnih partnera.",
    "estimatedDuration": "Pola dana – 3 dana",
    "estimatedBudget": "Besplatno – €300 (okvirno za boravak/posetu; regulisane aktivnosti posebno)",
    "recommendedSeasonLabel": "Proleće, Jesen i Zima",
    "geographicScope": "Obedska bara, Deliblatska peščara, Fruška gora, Tara i Stara planina",
    "journeyRationale": {
      "32": "Duboke dinarske šume Nacionalnog parka Tara — ključno područje očuvanja mrkog medveda, divokoze i jelena uz mirne šumske staze i planinske konake.",
      "112": "Specijalni rezervat prirode Deliblatska peščara pod upravom Vojvodinašuma, poznat po obnovi stepskih staništa, zaštiti ptica grabljivica i blagim dinama.",
      "114": "Zaštićena još 1874. godine uz savsku mrtvaju — nekadašnji istorijski rezervat divljači, a danas tiho utočište nizijskih šuma i močvarnih staništa.",
      "160": "Planinsko etno-gostoprimstvo podno Stare planine sa tradicionalnim smeštajem od kamena i drveta, krepkom kuhinjom i netaknutim šumskim grebenima.",
      "162": "Seosko drveno gostoprimstvo na šumovitoj Fruškoj gori, uz sporo kuvana jela od divljači, voćne rakije i istorijska sremska vina poput bermeta."
    }
  },
  "hu": {
    "title": "Erdei hagyományok — Szerbia vadászati öröksége",
    "subtitle": "Történelmi erdőgazdálkodás, természetvédelmi rezervátumok, erdei vendégházak, vadgasztronómia és hegyi vendégszeretet",
    "introduction": "Jóval a modern ökoturizmus előtt Szerbia történelmi erdészete és vadgazdálkodása teremtette meg az ország számos kiemelkedő természetvédelmi területének alapjait — az 1874 óta védett Száva-menti Obedska Barától és a Vojvodinašume által gondozott Delibláti-homokpusztától a Srbijašume kezelésében álló Tara és Stara Planina mély hegyi erdőségeiig. Ez a gyűjtemény a természetvédelmi tájakon, hagyományos erdei házakon és etno-falvakon, szezonális vad- és erdeigomba-ételeken, valamint szerémségi borokon keresztül mutatja be ezt az élő örökséget.",
    "visitorTakeaway": "Gyakorlati útmutató: Szerbia erdei és vadrezervátumai szigorú szezonális természetvédelmi rend szerint működnek az állami erdőgazdaságok (Vojvodinašume, Srbijašume) és a nemzeti parkok felügyelete alatt. A látogatókat jelzett ösvények, a nyugodt szaporodási és téli etetési időszakok tisztelete, valamint engedélyezett vidéki vendégházak szezonális vadragui és helyi borai várják. Minden szabályozott szakmai tevékenység külön hivatalos engedélyhez kötött; Concierge csapatunk segít a vidéki szállásokban és ellenőrzi az elérhető helyi partnereket.",
    "estimatedDuration": "Fél nap – 3 nap",
    "estimatedBudget": "Ingyenes – €300 (tájékoztató szállás/látogatás; szabályozott programok külön)",
    "recommendedSeasonLabel": "Tavasz, Ősz és Tél",
    "geographicScope": "Obedska Bara, Delibláti-homokpuszta, Fruška Gora, Tara és Stara Planina",
    "journeyRationale": {
      "32": "A Tara Nemzeti Park mély dinári fenyvesei és bükkerdei — a barna medve, zerge és gímszarvas élőhelyének védelme békés erdei ösvényekkel.",
      "112": "A Vojvodinašume által gondozott Delibláti-homokpuszta Természetvédelmi Terület — sztyeppe-helyreállítás, ragadozómadár-védelem és hullámzó homokbuckák.",
      "114": "1874 óta védett Száva-holtág — egykori történelmi királyi vadrezervátum, ma csendes ártéri erdő- és madárvédelmi menedék.",
      "160": "Hegyvidéki etno-falu vendégszeretet a Stara Planina lábánál, hagyományos kő- és faszállással, kiadós hegyi konyhával és érintetlen erdőkkel.",
      "162": "Fából épült vidéki vendégházak az erdős Fruška Gorán, lassan főtt vadételekkel és hagyományos szerémségi borokkal, köztük a bermettel."
    }
  },
  "de": {
    "title": "Waldtraditionen — Serbiens Jagd- und Forsterbe",
    "subtitle": "Historische Waldhege, Naturschutzgebiete, Forsthäuser, Wildküche und ruhige Berg-Gastfreundschaft",
    "introduction": "Lange vor dem modernen Ökotourismus legten Serbiens historische Forst- und Wildhege die Grundlagen vieler geschätzter Naturreservate — von der seit 1874 geschützten Obedska Bara in den Save-Auen und den Steppendünen der Deliblater Sandwüste unter Pflege von Vojvodinašume bis zu den tiefen Fichten- und Buchenwäldern von Tara und Stara Planina unter Obhut von Srbijašume. Diese Sammlung erschließt dieses lebendige Walderbe über Schutzlandschaften, traditionelle Forsthäuser und Ethno-Dörfer, saisonale Wild- und Waldpilzküche, Weine der Fruška Gora sowie ruhige Landaufenthalte.",
    "visitorTakeaway": "Praktischer Hinweis: Serbiens Wald- und Wildschutzgebiete unterliegen strengen saisonalen Schutz- und Ruhezeiten unter Aufsicht der öffentlichen Forstbetriebe (JP Vojvodinašume und JP Srbijašume) sowie der Nationalparkverwaltungen. Bleiben Sie auf markierten Wegen, achten Sie Brut- und Winterruhezeiten und genießen Sie regionale Wildragouts, Räucherspezialitäten und lokale Weine in lizenzierten Landgütern und Ethno-Dörfern. Etwaige behördlich regulierte Fachaktivitäten erfordern gesonderte gesetzliche Genehmigungen; unser Concierge unterstützt bei Unterkünften und prüft die aktuelle Verfügbarkeit zugelassener Partner.",
    "estimatedDuration": "Halbtag – 3 Tage",
    "estimatedBudget": "Kostenlos – €300 (Richtwert Aufenthalt/Besuch; regulierte Programme separat)",
    "recommendedSeasonLabel": "Frühling, Herbst & Winter",
    "geographicScope": "Obedska Bara, Deliblater Sandwüste, Fruška Gora, Tara & Stara Planina",
    "journeyRationale": {
      "32": "Tiefe dinarische Bergwälder im Nationalpark Tara — bedeutender Lebensraumschutz für Braunbären, Gämsen und Rotwild neben stillen Waldpfaden.",
      "112": "Besonderes Naturreservat Deliblater Sandwüste unter Pflege von Vojvodinašume mit Steppenrenaturierung, Greifvogelschutz und weiten Dünenpfaden.",
      "114": "Seit 1874 entlang eines Save-Altarms geschützt — einst historisches kaiserliches Wildreservat, heute ein ruhiges Refugium für Auwald- und Feuchtgebietsschutz.",
      "160": "Bergdorf-Gastfreundschaft am Fuß der Stara Planina mit traditionellen Stein- und Holzunterkünften, kräftiger Landküche und ursprünglichen Höhenwäldern.",
      "162": "Ländliche Holzhaus-Gastfreundschaft in der bewaldeten Fruška Gora mit langsam geschmorten Wildgerichten und historischen Srem-Weinen samt Bermet."
    }
  },
  "es": {
    "title": "Tradiciones del Bosque — El legado cinegético y forestal de Serbia",
    "subtitle": "Gestión forestal histórica, reservas naturales, albergues rurales, cocina de caza y hospitalidad de montaña",
    "introduction": "Mucho antes del ecoturismo moderno, la histórica gestión forestal y de fauna de Serbia sentó las bases de numerosas reservas naturales del país: desde Obedska Bara, protegida desde 1874 en las riberas del Sava, y las dunas esteparias de Deliblato cuidadas por Vojvodinašume, hasta los profundos bosques de abetos y hayas de Tara y Stara Planina gestionados por Srbijašume. Esta colección recorre ese patrimonio forestal vivo a través de paisajes de conservación, casas rurales y aldeas etnográficas, guisos de temporada con caza y setas silvestres, vinos de Fruška Gora y estancias tranquilas en el campo.",
    "visitorTakeaway": "Guía práctica: las reservas forestales y de fauna de Serbia siguen estrictos calendarios estacionales de conservación supervisados por gestores forestales públicos (JP Vojvodinašume y JP Srbijašume) y parques nacionales. Se recomienda permanecer en senderos señalizados, respetar los periodos de cría y alimentación invernal y disfrutar de estofados tradicionales de caza y vinos locales en casas rurales y aldeas etnográficas autorizadas. Toda actividad especializada regulada está sujeta a normativa oficial y permisos independientes; nuestro Concierge ayuda con alojamientos y comprueba la disponibilidad de socios locales aprobados.",
    "estimatedDuration": "Medio día – 3 días",
    "estimatedBudget": "Gratis – €300 (estancia/visita orientativa; actividades reguladas aparte)",
    "recommendedSeasonLabel": "Primavera, Otoño e Invierno",
    "geographicScope": "Obedska Bara, Arenas de Deliblato, Fruška Gora, Tara y Stara Planina",
    "journeyRationale": {
      "32": "Profundos bosques dináricos del Parque Nacional Tara: referencia en conservación de oso pardo, rebeco y ciervo junto a serenos senderos y refugios de montaña.",
      "112": "Reserva Natural Especial de las Arenas de Deliblato, cuidada por Vojvodinašume con restauración esteparia, protección de rapaces y senderos sobre dunas.",
      "114": "Protegida desde 1874 junto a un meandro del Sava: antigua reserva histórica de fauna imperial y hoy sereno santuario de bosque ribereño y humedal.",
      "160": "Hospitalidad serrana al pie de Stara Planina con alojamiento tradicional de piedra y madera, cocina de montaña y acceso a crestas forestales vírgenes.",
      "162": "Hospitalidad rural en madera en la boscosa Fruška Gora, celebrando estofados lentos de caza, aguardientes de fruta y vinos históricos de Srem como el Bermet."
    }
  },
  "ru": {
    "title": "Лесные традиции — Охотничье и лесное наследие Сербии",
    "subtitle": "Историческое лесоводство, заповедники, загородные дома, сезонная кухня из дичи и горное гостеприимство",
    "introduction": "Задолго до появления современного экотуризма историческое лесное хозяйство и бережное отношение к дикой природе заложили основу многих заповедников Сербии — от Обедской бары в пойме Савы, охраняемой с 1874 года, и степных дюн Делиблатских песков под опекой Vojvodinašume до густых елово-буковых массивов Тары и Стара-Планины под управлением Srbijašume. Эта коллекция раскрывает живое лесное наследие через природоохранные ландшафты, традиционные лесные усадьбы и этно-сёла, сезонные блюда из дичи и лесных грибов, вина Фрушка-Горы и спокойный загородный отдых.",
    "visitorTakeaway": "Практические рекомендации: лесные и природные резерваты Сербии действуют по строгим сезонным правилам охраны природы под контролем государственных лесных хозяйств (JP Vojvodinašume и JP Srbijašume) и администраций национальных парков. Придерживайтесь размеченных троп, уважайте периоды тишины и зимней подкормки животных, а традиционные тушёные блюда из дичи и местные вина пробуйте в лицензированных этно-сёлах и сельских усадьбах. Любая регулируемая профильная деятельность подчиняется официальным нормам; наш консьерж поможет с размещением и проверит доступность аккредитованных локальных партнёров.",
    "estimatedDuration": "Полдня – 3 дня",
    "estimatedBudget": "Бесплатно – €300 (ориентировочно за визит/проживание; спецпрограммы отдельно)",
    "recommendedSeasonLabel": "Весна, Осень и Зима",
    "geographicScope": "Обедская бара, Делиблатские пески, Фрушка-Гора, Тара и Стара-Планина",
    "journeyRationale": {
      "32": "Глубокие динарские леса национального парка Тара — ключевой регион охраны бурого медведя, серны и благородного оленя с тихими тропами и горными домами.",
      "112": "Специальный природный резерват Делиблатские пески под опекой Vojvodinašume: восстановление степей, охрана хищных птиц и маршруты по паннонским дюнам.",
      "114": "Охраняемая с 1874 года старица Савы — бывший исторический заказник, а сегодня тихое убежище пойменных лесов и водно-болотных птиц.",
      "160": "Высокогорное этно-гостеприимство у подножия Стара-Планины: традиционные дома из камня и дерева, сытная горная кухня и нетронутые лесные хребты.",
      "162": "Деревянная загородная усадьба на лесистых склонах Фрушка-Горы с томлёными блюдами из дичи и историческими сремскими винами, включая бермет."
    }
  },
  "zh": {
    "title": "林莽遗风 — 塞尔维亚森林与狩猎文化遗产",
    "subtitle": "百年林地生态守护、自然保护区、乡野森林木屋、传统野味餐桌与山地款待",
    "introduction": "早在现代生态旅行兴起之前，塞尔维亚悠久的林业管理与野生动物护育传统便奠定了诸多珍贵自然保护区的基石——从 1874 年起受保护的萨瓦河湿地奥贝德斯卡巴拉、由伏伊伏丁那林业局悉心修复的代利布拉托沙丘草原林地，到由塞尔维亚国家林业局守护的塔拉山与老山深林。本合集聚焦生态保育地貌、传统林间木屋与民俗山庄、时令慢炖乡野风味、弗鲁什卡戈拉葡萄酒与从容乡村旅居，带您读懂这片森林绵延至今的在地文化。",
    "visitorTakeaway": "实用指南：塞尔维亚的森林与野生动物保护区均遵循由伏伊伏丁那林业局、塞尔维亚国家林业局及国家公园管理机构制定的严格季节性保育规范。建议旅人沿标识步道静步穿行，尊重野生动物繁殖与冬季补饲期，并在合规乡村庄园与民俗山庄品尝传统炖菜、林产菌菇与地方葡萄酒。任何受法规约束的专项生态或传统活动均须遵循官方审批规定；我们的礼宾团队可为您协助安排乡野木屋与在地风味体验，并核实合规本地伙伴的当前可预约情况。",
    "estimatedDuration": "半日 – 3 天",
    "estimatedBudget": "免费 – €300（参考住宿与游览范围；合规专项活动另计）",
    "recommendedSeasonLabel": "春、秋、冬季",
    "geographicScope": "奥贝德斯卡巴拉、代利布拉托沙丘、弗鲁什卡戈拉、塔拉山与老山",
    "journeyRationale": {
      "32": "塔拉国家公园深邃的迪纳拉针阔混交林——棕熊、岩羚羊与马鹿的重要栖息保育地，兼得幽静林间步道与高山木屋。",
      "112": "由伏伊伏丁那林业局守护的代利布拉托沙丘特别自然保护区，汇聚草原生态修复、猛禽保护与起伏潘诺尼亚沙丘步道。",
      "114": "1874 年起受保护的萨瓦河牛轭湖湿地——昔日历史王家林野保护地，如今是展示低地森林与湿地生态保育的静谧圣地。",
      "160": "老山脚下的高山民俗山庄，以传统石木建筑旅宿、质朴山野餐桌与原生态东部森林山脊迎接旅人。",
      "162": "坐落于弗鲁什卡戈拉林间的传统木屋乡野庄园，呈现慢炖传统乡野炖菜、果酒与贝尔梅特等斯雷姆历史名酒。"
    }
  }
}'::jsonb,
    FALSE
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.editorial_collection_pillars (collection_id, pillar_code)
VALUES
    ('EC-009', 'nature_wellbeing'),
    ('EC-009', 'craft_table'),
    ('EC-010', 'nature_wellbeing'),
    ('EC-010', 'craft_table')
ON CONFLICT (collection_id, pillar_code) DO NOTHING;

COMMIT;
