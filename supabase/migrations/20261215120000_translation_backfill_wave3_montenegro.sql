-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 3, BATCH 3-ME: MONTENEGRO (ME) — 30 RECOMMENDATIONS (DE, ES, HU, RU, ZH)
-- Migration: 20261215120000_translation_backfill_wave3_montenegro.sql
--
-- Scope: 30 published explicit-ME recommendations (900 missing fields).
-- Safeguards:
--   - Atomic (BEGIN ... COMMIT), pg_advisory_xact_lock(2026121512).
--   - Shared private RLS-locked provenance table:
--       public.translation_backfill_wave3_sync_backup_20261215 (batch_id = '3-ME').
--   - Blank/null/missing-only: preserves ALL existing translations (titles, locations, HU Wave 1, SR/EN).
--   - Strict explicit country isolation: UPPER(BTRIM(country_code)) = 'ME' AND is_published = TRUE.
--   - Zero mutations to imagery, publication flags, coordinates, or other countries.
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.translation_backfill_wave3_sync_backup_20261215 (
  batch_id TEXT NOT NULL CHECK (batch_id IN ('4C-1B', '3-ME', '3-HR', '3-HU')),
  target_table TEXT NOT NULL CHECK (target_table = 'recommendations'),
  target_row_id TEXT NOT NULL CHECK (BTRIM(target_row_id) <> ''),
  country_code VARCHAR(2) NOT NULL CHECK (country_code IN ('RS', 'ME', 'HR', 'HU')),
  locale TEXT NOT NULL CHECK (locale IN ('sr', 'hu', 'de', 'es', 'ru', 'zh')),
  target_storage TEXT NOT NULL CHECK (target_storage IN ('jsonb', 'column')),
  field_path TEXT NOT NULL CHECK (BTRIM(field_path) <> ''),
  operation_kind TEXT NOT NULL CHECK (operation_kind IN ('missing_fill', 'sr_col_sync')),
  row_translations_was_null BOOLEAN NOT NULL DEFAULT FALSE,
  locale_existed_before BOOLEAN NOT NULL DEFAULT FALSE,
  field_existed_before BOOLEAN NOT NULL,
  previous_value JSONB,
  promoted_value TEXT NOT NULL CHECK (BTRIM(promoted_value) <> ''),
  migrated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (batch_id, target_table, target_row_id, locale, target_storage, field_path),
  CONSTRAINT chk_wave3_sync_backup_prev_consistency CHECK (
    (field_existed_before = FALSE AND previous_value IS NULL)
    OR (field_existed_before = TRUE AND previous_value IS NOT NULL)
  )
);

ALTER TABLE public.translation_backfill_wave3_sync_backup_20261215 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.translation_backfill_wave3_sync_backup_20261215 FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.translation_backfill_wave3_sync_backup_20261215 TO service_role;

DO $wave3_3_me_forward$
DECLARE
  v_batch_id CONSTANT TEXT := '3-ME';
  v_cc CONSTANT TEXT := 'ME';
  v_payload CONSTANT JSONB := $payload_3_me$
{
  "me-boka-01": {
    "de": {
      "title": "Paläste von Perast & Insel Maria vom Felsen",
      "shortDescription": "Ein barockes Küstenstädtchen voller Kapitänspaläste aus Kalkstein und eine kurze Bootsfahrt zur künstlichen Klosterinsel.",
      "longDescription": "Perast säumt ein stilles Ufer der Bucht von Kotor mit sechzehn Barockpalästen und neunzehn Kirchen adriatischer Seekapitäne. Vom steinernen Kai setzen lokale Bootsführer in fünf Minuten zur Insel Maria vom Felsen über, die maritime Silbervotivtafeln und ein Heiligtum aus dem 17. Jahrhundert birgt.",
      "location": "Perast, Bucht von Kotor",
      "bestTimeToVisit": "Frühmorgens vor 09:30 Uhr oder im goldenen Spätnachmittagslicht",
      "insiderTip": "Parken Sie am östlichen Ortseingang außerhalb von Perast und wählen Sie eine kleine hölzerne Barka statt eines vollen Ausflugsboots."
    },
    "es": {
      "title": "Palacios de Perast y Nuestra Señora de las Rocas",
      "shortDescription": "Una villa marinera barroca de palacios en piedra caliza y una breve travesía en barca de madera hasta su islote santuario.",
      "longDescription": "Perast bordea un tramo sereno de la bahía de Kotor con dieciséis palacios barrocos y diecinueve iglesias erigidas por capitanes del Adriático. Desde su muelle de piedra, los barqueros cruzan en cinco minutos a Nuestra Señora de las Rocas, islote artificial con exvotos de plata y santuario del siglo XVII.",
      "location": "Perast, Bahía de Kotor",
      "bestTimeToVisit": "Temprano antes de las 09:30 o en la hora dorada de la tarde",
      "insiderTip": "Aparca en la entrada oriental fuera de Perast y toma una pequeña barca privada de madera en lugar de un barco turístico lleno."
    },
    "hu": {
      "title": "Perast palotái és a Szirti Madonna-sziget",
      "shortDescription": "Barokk tengerparti kisváros mészkő kapitánypalotákkal és rövid facsónakos átkeléssel a mesterséges kolostorszigetre.",
      "longDescription": "Perast a Kotori-öböl békés partján őrzi tengerészkapitányok tizenhat barokk palotáját és tizenkilenc templomát. A kőpartról helyi csónakosok öt perc alatt visznek át a Szirti Madonna mesterséges szigetére, ahol ezüst fogadalmi táblák és XVII. századi szentély várja a látogatót.",
      "location": "Perast, Kotori-öböl",
      "bestTimeToVisit": "Kora reggel 09:30 előtt vagy késő délutáni aranyórában",
      "insiderTip": "Parkoljon Perast keleti bejáratán kívül, és válasszon kis privát facsónakot a zsúfolt kirándulóhajó helyett."
    },
    "ru": {
      "title": "Дворцы Пераста и остров Богородицы на Рифе",
      "shortDescription": "Барочный приморский городок с каменными дворцами капитанов и короткая прогулка на деревянной лодке к рукотворному острову-святилищу.",
      "longDescription": "Пераст протянулся вдоль тихого берега Которского залива шестнадцатью барочными дворцами и девятнадцатью церквями адриатических капитанов. От набережной лодочники за пять минут переправляют на рукотворный остров Богородицы на Рифе с серебряными обетными табличками и храмом XVII века.",
      "location": "Пераст, Бока-Которска",
      "bestTimeToVisit": "Раннее утро до 09:30 или золотой час ближе к вечеру",
      "insiderTip": "Оставьте машину у восточного въезда в Пераст и выберите небольшую деревянную барку вместо переполненного катера."
    },
    "zh": {
      "title": "佩拉斯特贵族宫殿与岩上圣母岛",
      "shortDescription": "静谧的巴洛克海滨石镇与航海船长宫殿，乘木船片刻即达人工筑成的小岛圣堂。",
      "longDescription": "佩拉斯特静卧于科托尔湾一隅，沿岸矗立着十六座巴洛克宫殿与十九座由亚得里亚海船长兴建的教堂。从石砌码头乘当地船夫的木船五分钟即可抵达岩上圣母岛，岛上珍藏着航海银质还愿牌与十七世纪圣殿。",
      "location": "佩拉斯特，科托尔湾",
      "bestTimeToVisit": "清晨 09:30 前或傍晚金色时分",
      "insiderTip": "将车停在佩拉斯特东侧镇外入口，改乘私人小木船而非拥挤的观光快艇渡岛。"
    }
  },
  "me-boka-02": {
    "de": {
      "title": "Morgendlicher Aufstieg zur Festung San Giovanni",
      "shortDescription": "Ein 1.350 Stufen umfassender venezianischer Aufstieg über der Altstadt von Kotor mit weitem Panoramablick über die gesamte Bucht.",
      "longDescription": "Zwischen dem 9. und 19. Jahrhundert an steilen Karstfelsen erbaut, erhebt sich die Festung San Giovanni 280 Meter über Kotor. Wer im ersten Morgenlicht aufsteigt, entgeht der Mittagshitze und erlebt Terrakottadächer, schroffe Kalkgipfel und spiegelglattes Wasser.",
      "location": "Altstadt Kotor",
      "bestTimeToVisit": "06:30–08:30 Uhr, bevor die Sommersonne die Steinmauern aufheizt",
      "insiderTip": "Tragen Sie rutschfeste Schuhe, nehmen Sie mindestens 1,5 Liter Wasser mit und legen Sie auf halber Höhe an der Kirche Maria Hilf eine Pause ein."
    },
    "es": {
      "title": "Ascenso al amanecer a la Fortaleza de San Giovanni",
      "shortDescription": "Una subida veneciana de 1.350 escalones de piedra sobre el casco antiguo de Kotor premiada con panorámicas completas del fiordo.",
      "longDescription": "Construidas entre los siglos IX y XIX sobre riscos kársticos, las murallas de San Giovanni se elevan 280 metros sobre Kotor. Subir con la primera luz evita el calor del mediodía y descubre tejados de terracota, picos calizos y aguas tranquilas como un espejo.",
      "location": "Casco Antiguo de Kotor",
      "bestTimeToVisit": "De 06:30 a 08:30 antes de que el sol de verano caliente la muralla",
      "insiderTip": "Lleva calzado con buen agarre y al menos 1,5 litros de agua; haz una pausa a mitad de camino en la iglesia de Nuestra Señora del Remedio."
    },
    "hu": {
      "title": "Hajnali felkapaszkodás a San Giovanni-erődbe",
      "shortDescription": "1350 velencei kőlépcső Kotor óvárosa fölé, amely a korán kelőket az egész öböl panorámájával jutalmazza.",
      "longDescription": "A IX. és XIX. század között a meredek karsztsziklákra épített San Giovanni-erőd 280 méterrel magasodik Kotor fölé. Az első fényben indulva elkerülhető a déli hőség, miközben terrakotta tetők és tükörsima víz tárul a szemünk elé.",
      "location": "Kotor óváros",
      "bestTimeToVisit": "06:30–08:30 között, mielőtt a nyári nap felmelegíti a kőfalat",
      "insiderTip": "Viseljen jól tapadó cipőt, vigyen legalább 1,5 liter vizet, és pihenjen meg félúton a Segítő Szűzanya-templomnál."
    },
    "ru": {
      "title": "Рассветный подъём к крепости Сан-Джованни",
      "shortDescription": "1 350 венецианских каменных ступеней над Старым Котором, вознаграждающих ранних путников полной панорамой залива.",
      "longDescription": "Возведённые в IX–XIX веках на отвесных карстовых скалах укрепления Сан-Джованни поднимаются на 280 метров над Котором. Подъём на рассвете позволяет избежать полуденного зноя и увидеть черепичные крыши и зеркальную гладь залива.",
      "location": "Старый город Котор",
      "bestTimeToVisit": "06:30–08:30, пока летнее солнце не раскалило каменные стены",
      "insiderTip": "Наденьте нескользящую обувь, возьмите не менее 1,5 л воды и сделайте остановку на полпути у церкви Богородицы Здравия."
    },
    "zh": {
      "title": "圣乔瓦尼堡垒晨曦登高",
      "shortDescription": "沿威尼斯时代 1,350 级石灰岩台阶登临科托尔古城之上，饱览整座峡湾全景。",
      "longDescription": "圣乔瓦尼防御工事建于九至十九世纪，依险峻喀斯特峭壁盘旋而上，高出科托尔城 280 米。趁晨光初现登顶可避开正午酷热，将赤陶屋顶、陡峭山峰与如镜内湾尽收眼底。",
      "location": "科托尔古城",
      "bestTimeToVisit": "06:30–08:30，赶在夏日阳光晒热石墙之前",
      "insiderTip": "穿防滑徒步鞋并携带至少 1.5 升饮用水，半山腰可在救赎圣母教堂稍作歇脚。"
    }
  },
  "me-boka-03": {
    "de": {
      "title": "Austern- & Muschelverkostung am Steg in Ljuta",
      "shortDescription": "Frisch aus der Bucht von Kotor geerntete Muscheln und Austern direkt am Steinsteg mit gekühltem montenegrinischem Krstač-Weißwein.",
      "longDescription": "Wo kalte Karstquellen entlang des Dorfes Ljuta ins Salzwasser der Adria münden, züchten Familienbetriebe aromatische Miesmuscheln und feine flache Austern. Nur Zentimeter über dem Wasser genießt man Buzara-Muscheln, warmes Bauernbrot, Olivenöl und trockenen Weißwein.",
      "location": "Ljuta & Orahovac, Bucht von Kotor",
      "bestTimeToVisit": "Spätes Mittagessen zwischen 13:00 und 16:30 Uhr",
      "insiderTip": "Reservieren Sie einen Stegtisch einen Tag im Voraus und bestellen Sie klassische Weißwein-Buzara samt rohen Austern mit lokaler Zitrone."
    },
    "es": {
      "title": "Degustación de ostras y mejillones en el muelle de Ljuta",
      "shortDescription": "Mejillones y ostras recién recogidos de la bahía de Kotor servidos junto al mar con vino blanco local Krstač bien frío.",
      "longDescription": "Donde manantiales kársticos fríos se encuentran con el Adriático en Ljuta, granjas familiares cultivan mejillones dulces y delicadas ostras planas. A centímetros del agua se saborean a la buzara con pan crujiente, aceite de oliva y vino blanco montenegrino.",
      "location": "Ljuta y Orahovac, Bahía de Kotor",
      "bestTimeToVisit": "Almuerzo tardío entre las 13:00 y las 16:30",
      "insiderTip": "Reserva mesa en el muelle con un día de antelación y pide la buzara sencilla al vino blanco junto a ostras crudas con limón local."
    },
    "hu": {
      "title": "Osztriga- és kagylókóstoló Ljuta mólóján",
      "shortDescription": "Frissen szedett kotori kagyló és osztriga közvetlenül a kőmólón tálalva, behűtött helyi Krstač fehérborral.",
      "longDescription": "Ahol hideg karsztforrások találkoznak az Adria sós vizével Ljuta mentén, családi kagylófarmok nevelnek édes feketekagylót és finom lapos osztrigát. A víz fölött ülve kóstolható a fehérboros buzara, friss kenyér és olívaolaj.",
      "location": "Ljuta és Orahovac, Kotori-öböl",
      "bestTimeToVisit": "Késői ebéd 13:00 és 16:30 között",
      "insiderTip": "Foglaljon mólóasztalt egy nappal előre, és kérje az egyszerű fehérboros buzarát nyers osztrigával és helyi citrommal."
    },
    "ru": {
      "title": "Дегустация устриц и мидий на причале в Люте",
      "shortDescription": "Свежайшие мидии и устрицы из Бока-Которского залива, поданные прямо на каменном причале с охлаждённым белым вином Крстач.",
      "longDescription": "Там, где холодные карстовые источники встречаются с Адриатикой у деревни Люта, семейные фермы выращивают сладких мидий и нежных плоских устриц. Гости пробуют мидии в соусе бузара, тёплый хлеб и сухое черногорское вино в нескольких сантиметрах от воды.",
      "location": "Люта и Ораховац, Бока-Которска",
      "bestTimeToVisit": "Поздний обед с 13:00 до 16:30",
      "insiderTip": "Забронируйте столик на причале за день и закажите простую бузару на белом вине вместе со свежими устрицами и местным лимоном."
    },
    "zh": {
      "title": "柳塔石堤生蚝与青口船上品鉴",
      "shortDescription": "坐在科托尔湾石砌码头上，品尝现捞现开的鲜甜青口与生蚝，配冰镇本土克尔斯塔奇白葡萄酒。",
      "longDescription": "在柳塔村冷冽喀斯特泉水与亚得里亚海水交汇之处，家族贝类养殖场孕育出鲜嫩青口与细腻扁生蚝。宾客临水而坐，享用布扎拉风味贝类、温热脆皮面包、橄榄油与清爽黑山白葡萄酒。",
      "location": "柳塔与奥拉霍瓦茨，科托尔湾",
      "bestTimeToVisit": "13:00 至 16:30 之间的悠闲晚午时段",
      "insiderTip": "提前一天预订临水石堤餐位，点一份清淡白葡萄酒布扎拉青口，搭配滴上当地柠檬汁的鲜生蚝。"
    }
  },
  "me-boka-04": {
    "de": {
      "title": "Olivenmühlen der Halbinsel Luštica & Kajak zur Blauen Grotte",
      "shortDescription": "Eine stille mediterrane Halbinsel voller jahrhundertealter Olivenhaine, versteckter Buchten und leuchtender Meereshöhlen.",
      "longDescription": "Zwischen der Bucht von Kotor und der offenen Adria wirkt die Halbinsel Luštica weit entrückt vom Küstentrubel. Paddeln Sie im ruhigen Morgenlicht in die kobaltblau leuchtende Blaue Grotte und verweilen Sie anschließend in Steindörfern wie Klinci und Rose bei kaltgepresstem Olivenöl und wilden Feigen.",
      "location": "Halbinsel Luštica, Bucht von Kotor",
      "bestTimeToVisit": "Ruhige Morgenstunden auf See zwischen 08:30 und 11:30 Uhr",
      "insiderTip": "Verbinden Sie eine morgendliche Bootsfahrt ab Rose zur Blauen Grotte mit einem entspannten Mittagessen auf einer Steinterrasse in Klinci."
    },
    "es": {
      "title": "Almazara de la península de Luštica y kayak a la Cueva Azul",
      "shortDescription": "Una apacible península mediterránea de olivares centenarios, calas escondidas y aguas luminosas en cuevas marinas.",
      "longDescription": "Separando la bahía de Kotor del Adriático abierto, la península de Luštica parece detenida en el tiempo. Rema por la mañana hacia la bóveda cobalto de la Cueva Azul y detente después en aldeas de piedra como Klinci y Rose para probar aceite prensado en frío e higos silvestres.",
      "location": "Península de Luštica, Bahía de Kotor",
      "bestTimeToVisit": "Mar en calma por la mañana entre las 08:30 y las 11:30",
      "insiderTip": "Combina una salida matinal en barca desde Rose a la Cueva Azul con un almuerzo pausado en una terraza de piedra en Klinci."
    },
    "hu": {
      "title": "Luštica-félsziget olajmalmai és Kék-barlang kajaktúra",
      "shortDescription": "Csendes mediterrán félsziget ősi kőfalas olajfaligetekkel, rejtett öblökkel és fénylő tengeri barlanggal.",
      "longDescription": "A Kotori-öblöt a nyílt Adriától elválasztó Luštica-félsziget távol marad a nyüzsgő sétányoktól. Reggel evezzen be a kobaltkék fényben ragyogó Kék-barlangba, majd lassítson le Klinci és Rose kőfalvaiban hidegen sajtolt olívaolaj és füge mellett.",
      "location": "Luštica-félsziget, Kotori-öböl",
      "bestTimeToVisit": "Nyugodt reggeli tenger 08:30 és 11:30 között",
      "insiderTip": "Kösse össze a Rose faluból induló reggeli Kék-barlang hajózást egy ráérős kőteraszos ebéddel Klinciben."
    },
    "ru": {
      "title": "Оливковые маслобойни Луштицы и каяк к Голубой пещере",
      "shortDescription": "Тихий средиземноморский полуостров со старинными каменными оливковыми рощами, укромными бухтами и сияющим морским гротом.",
      "longDescription": "Отделяющий Боку от открытой Адриатики полуостров Луштица далёк от курортной суеты. Утром на тихой воде загляните на каяке в кобальтовый свод Голубой пещеры, а затем отдохните в каменных деревнях Клинци и Росе с маслом холодного отжима и инжиром.",
      "location": "Полуостров Луштица, Бока-Которска",
      "bestTimeToVisit": "Спокойное утреннее море с 08:30 до 11:30",
      "insiderTip": "Соедините утренний выход на лодке из Росе к Голубой пещере с неспешным обедом на каменной террасе в Клинци."
    },
    "zh": {
      "title": "卢什蒂察半岛古橄榄油坊与蓝洞皮划艇",
      "shortDescription": "远离喧嚣的地中海宁静半岛，串联古老石砌橄榄园、隐秘海湾与泛着幽蓝光芒的海蚀洞。",
      "longDescription": "卢什蒂察半岛将科托尔湾与开阔亚得里亚海相隔，保留着数十年前的慢节奏海岸风貌。清晨海面平静时划船探入泛着钴蓝微光的蓝洞，随后前往克林奇与罗塞等石村，品尝冷榨橄榄油与野生无花果酱。",
      "location": "卢什蒂察半岛，科托尔湾",
      "bestTimeToVisit": "08:30 至 11:30 海面风平浪静的清晨",
      "insiderTip": "上午从罗塞村乘船前往蓝洞，随后前往克林奇村的石砌露台悠然享用午餐。"
    }
  },
  "me-boka-05": {
    "de": {
      "title": "Maritime Promenade Porto Montenegro & Abend-Lounge",
      "shortDescription": "Elegante Superyacht-Promenade in Tivat mit Aperitivo-Terrassen zum Sonnenuntergang, Marinemuseum und stilvollem Abendleben.",
      "longDescription": "Auf dem historischen k.-u.-k.-Marinearsenal von Tivat gelegen, vereint Porto Montenegro helle Kalksteinkais mit ruhigen Gartenwegen, der U-Boot-Ausstellung des Marinemuseums und gehobenen Cocktailbars mit Blick auf das Lovćen-Massiv in der Abenddämmerung.",
      "location": "Tivat, Bucht von Kotor",
      "bestTimeToVisit": "18:30–23:30 Uhr für Aperitivo und Abendessen am Wasser",
      "insiderTip": "Besuchen Sie das Marinemuseum vor 18:00 Uhr und spazieren Sie vor den Abenddrinks nordwärts entlang der kieferngesäumten Uferpromenade von Seljanovo."
    },
    "es": {
      "title": "Paseo marítimo Porto Montenegro y velada frente al mar",
      "shortDescription": "Elegante paseo de superyates en Tivat con terrazas al atardecer, museo naval y refinada vida nocturna costera.",
      "longDescription": "Sobre el histórico arsenal naval austrohúngaro de Tivat, Porto Montenegro une muelles de piedra caliza con paseos botánicos, la exposición submarina del Museo Naval y coctelerías frente al monte Lovćen al anochecer.",
      "location": "Tivat, Bahía de Kotor",
      "bestTimeToVisit": "De 18:30 a 23:30 para aperitivo al atardecer y cena costera",
      "insiderTip": "Visita el Museo Naval antes de las 18:00 y pasea luego hacia el norte por el paseo arbolado de Seljanovo antes de los cócteles."
    },
    "hu": {
      "title": "Porto Montenegro tengerparti sétány és esti lounge",
      "shortDescription": "Elegáns szuperjacht-sétány Tivatban naplementés teraszokkal, tengerészeti múzeummal és kifinomult esti élettel.",
      "longDescription": "Tivat egykori osztrák–magyar haditengerészeti arzenálján épült Porto Montenegro fényes mészkő rakpartokat, zöld sétányokat, tengeralattjáró-kiállítást és a Lovćen hegyre néző esti koktélbárokat egyesít.",
      "location": "Tivat, Kotori-öböl",
      "bestTimeToVisit": "18:30–23:30 között naplementés aperitivóra és vacsorára",
      "insiderTip": "Látogassa meg a Tengerészeti Múzeumot 18:00 előtt, majd sétáljon észak felé a fenyőárnyékos Seljanovo parton."
    },
    "ru": {
      "title": "Набережная Порто Монтенегро и вечерний лаунж",
      "shortDescription": "Элегантный променад для суперъяхт в Тивате с террасами на закате, музеем морского наследия и утончённым вечером у воды.",
      "longDescription": "Созданный на месте исторического австро-венгерского арсенала Тивата, Порто Монтенегро объединяет светлые каменные набережные, зелёные аллеи, экспозицию подводных лодок и стильные коктейль-бары с видом на Ловчен в сумерках.",
      "location": "Тиват, Бока-Которска",
      "bestTimeToVisit": "18:30–23:30 для аперитива на закате и ужина у воды",
      "insiderTip": "Посетите Музей морского наследия до 18:00, а затем пройдитесь на север по сосновой набережной Селяново перед коктейлями."
    },
    "zh": {
      "title": "蒂瓦特黑山港海滨步道与暮色酒廊",
      "shortDescription": "雅致游艇码头步道汇聚日落餐前酒露台、海事遗产博物馆与细腻夜色氛围。",
      "longDescription": "黑山港建于蒂瓦特昔日奥匈帝国海军船厂旧址之上，将洁净石灰岩码头、静谧植物小径、海事遗产潜艇展馆与面朝洛夫琴山暮色的海滨鸡尾酒廊融为一体。",
      "location": "蒂瓦特，科托尔湾",
      "bestTimeToVisit": "18:30–23:30，适合落日餐前酒与海滨晚餐",
      "insiderTip": "在 18:00 前参观海事遗产博物馆，再沿松荫掩映的塞利亚诺沃海滨向北漫步，随后小酌晚间鸡尾酒。"
    }
  },
  "me-budva-01": {
    "de": {
      "title": "Königlicher Kiefernweg Sveti Stefan & Miločer",
      "shortDescription": "Ein duftender Küstenpfad unter Zedern und Aleppo-Kiefern zwischen Königinnenstrand, Miločer-Park und dem Blick auf die Insel Sveti Stefan.",
      "longDescription": "Einst Sommerresidenz der Königsfamilie, zählt das Küstengut Miločer zu den schönsten Spazierwegen der Adria. Der schattige Steinpfad führt vorbei an türkisblauen Kiesbuchten und uralten Olivenbäumen bis zum Aussichtspunkt auf die Terrakottadächer von Sveti Stefan.",
      "location": "Sveti Stefan & Miločer, Riviera von Budva",
      "bestTimeToVisit": "08:00–10:30 Uhr oder 17:30–19:30 Uhr bei sanftem Licht und Kiefernschatten",
      "insiderTip": "Starten Sie im Dorf Pržno und gehen Sie südwärts durch den Miločer-Park, damit Sveti Stefan die ganze Strecke über vor Ihnen liegt."
    },
    "es": {
      "title": "Paseo real entre pinos de Sveti Stefan y Miločer",
      "shortDescription": "Un aromático sendero costero de cedros y pinos que enlaza la Playa de la Reina, el parque Miločer y las vistas de Sveti Stefan.",
      "longDescription": "Antiguo retiro veraniego de la familia real, el parque costero de Miločer ofrece uno de los paseos más serenos del Adriático, bordeando calas turquesas y olivos centenarios hasta el mirador frente a los tejados de terracota del siglo XV de Sveti Stefan.",
      "location": "Sveti Stefan y Miločer, Riviera de Budva",
      "bestTimeToVisit": "08:00–10:30 o 17:30–19:30 cuando coinciden la sombra y la luz suave",
      "insiderTip": "Empieza en el pueblo de Pržno y camina hacia el sur por el parque Miločer para llevar siempre el islote de Sveti Stefan frente a ti."
    },
    "hu": {
      "title": "Sveti Stefan és Miločer királyi fenyősétány",
      "shortDescription": "Illatos cédrus- és fenyőparti ösvény a Királyné strandja, a Miločer-park és az ikonikus Sveti Stefan kilátója között.",
      "longDescription": "Az egykori királyi nyári rezidencia part menti birtoka az Adria egyik legbékésebb sétája: árnyas kőösvény vezet türkiz kavicsos öblök és évszázados olajfák mellett Sveti Stefan XV. századi terrakotta tetőihez.",
      "location": "Sveti Stefan és Miločer, Budvai Riviéra",
      "bestTimeToVisit": "08:00–10:30 vagy 17:30–19:30 között lágy fényben",
      "insiderTip": "Induljon Pržno faluból dél felé a Miločer-parkon át, így végig Ön előtt marad Sveti Stefan látképe."
    },
    "ru": {
      "title": "Королевская сосновая тропа Свети-Стефан и Милочер",
      "shortDescription": "Ароматная прибрежная тропа среди кедров и алеппских сосен от пляжа Королевы и парка Милочер к панораме острова Свети-Стефан.",
      "longDescription": "Бывшая летняя резиденция королевской семьи, прибрежный парк Милочер остаётся одной из лучших прогулок Адриатики: тенистая каменная дорожка ведёт мимо бирюзовых бухт и вековых олив к виду на черепичные крыши Свети-Стефана XV века.",
      "location": "Свети-Стефан и Милочер, Будванская ривьера",
      "bestTimeToVisit": "08:00–10:30 или 17:30–19:30 в мягком свете и тени сосен",
      "insiderTip": "Начните прогулку из Пржно на юг через парк Милочер, чтобы силуэт Свети-Стефана всё время оставался перед вами."
    },
    "zh": {
      "title": "圣斯特凡与米洛切尔皇家松林海滨步道",
      "shortDescription": "芬芳雪松与阿勒颇松林海滨小径，串起王后海滩、米洛切尔公园与圣斯特凡岛全景。",
      "longDescription": "曾为王室避暑行宫的米洛切尔海岸庄园，至今仍是亚得里亚海畔最舒缓优雅的漫步路线之一。沿林荫石道行经碧绿砾石湾与百年橄榄林，抵达正对圣斯特凡岛十五世纪赤陶屋群的观景台。",
      "location": "圣斯特凡与米洛切尔，布德瓦海岸",
      "bestTimeToVisit": "08:00–10:30 或 17:30–19:30，松荫与落日柔光相映",
      "insiderTip": "从普尔日诺村出发向南穿过米洛切尔公园走向圣斯特凡，全程小岛都在正前方视野中缓缓展开。"
    }
  },
  "me-budva-02": {
    "de": {
      "title": "Zitadelle von Budva & Venezianische Stadtmauern",
      "shortDescription": "Spazieren Sie über intakte Seemauern des 15. Jahrhunderts, entdecken Sie die maritime Bibliothek und lauschen Sie der Brandung unter der Akropolis.",
      "longDescription": "Auf einer felsigen Landzunge illyrischer, römischer und venezianischer Prägung belohnt Budvas Altstadt ruhige Entdecker abseits des Hauptplatzes. In der Zitadelle eröffnen antike Balkankarten, eine stille Bibliothek und die Wehrgänge weite Blicke auf die Insel Sveti Nikola.",
      "location": "Altstadt Budva",
      "bestTimeToVisit": "Morgens vor 10:30 Uhr oder in der Abenddämmerung nach 18:00 Uhr",
      "insiderTip": "Verlassen Sie die Zitadelle nach dem Bibliotheksbesuch durch das schmale Seetor direkt zur ruhigen Steinterrasse bei Ričardova Glava."
    },
    "es": {
      "title": "Ciudadela de Budva y murallas venecianas",
      "shortDescription": "Recorre murallas marinas intactas del siglo XV, visita una biblioteca marítima histórica y escucha el oleaje bajo la acrópolis.",
      "longDescription": "Alzada sobre un promontorio rocoso moldeado por ilirios, romanos y venecianos, la ciudad vieja de Budva recompensa el paseo pausado. En la Ciudadela aguardan mapas antiguos de los Balcanes, una biblioteca tranquila y miradores hacia la isla Sveti Nikola.",
      "location": "Casco Antiguo de Budva",
      "bestTimeToVisit": "Por la mañana antes de las 10:30 o al atardecer después de las 18:00",
      "insiderTip": "Tras visitar la biblioteca de la Ciudadela, sal por la estrecha puerta marítima directamente hacia la terraza de piedra de Ričardova Glava."
    },
    "hu": {
      "title": "Budvai Citadella és velencei várfalak",
      "shortDescription": "Séta XV. századi épen maradt tengeri bástyákon, hangulatos tengerészeti könyvtár és hullámtörés az ősi fellegvár alatt.",
      "longDescription": "Illír, római és velencei rétegekre épült félszigetén Budva óvárosa jutalmazza a lassú felfedezőket. A Citadellában régi balkáni térképek, csendes könyvtár és a Sveti Nikola-szigetre néző bástyák várnak.",
      "location": "Budva óváros",
      "bestTimeToVisit": "Reggel 10:30 előtt vagy alkonyatkor 18:00 után",
      "insiderTip": "A könyvtár után a szűk tengeri kapun lépjen ki közvetlenül a Ričardova Glava melletti nyugodt kőteraszra."
    },
    "ru": {
      "title": "Цитадель Будвы и венецианские стены",
      "shortDescription": "Прогуляйтесь по сохранившимся морским бастионам XV века, загляните в атмосферную библиотеку и послушайте прибой под древним акрополем.",
      "longDescription": "На скалистом мысу с иллирийским, римским и венецианским прошлым Старый город Будвы открывается в тишине за главной площадью. В Цитадели хранятся старинные карты Балкан, уютная библиотека и виды на остров Святого Николая.",
      "location": "Старый город Будва",
      "bestTimeToVisit": "Утром до 10:30 или в сумерках после 18:00",
      "insiderTip": "После библиотеки выйдите через узкие морские ворота прямо на спокойную каменную террасу у Ричардовой Главы."
    },
    "zh": {
      "title": "布德瓦城堡与威尼斯海防城墙漫步",
      "shortDescription": "漫步保存完好的十五世纪海防城墙，探访静谧海事图书馆，俯瞰古老卫城下的拍岸浪花。",
      "longDescription": "布德瓦古城雄踞于伊利里亚人、罗马人与威尼斯人先后修筑的岩石岬角上，值得放慢脚步细品主广场之外的巷弄。城堡内藏有巴尔干古地图、清幽海景图书馆及遥望圣尼古拉岛的城墙观景台。",
      "location": "布德瓦古城",
      "bestTimeToVisit": "10:30 前的清晨或 18:00 后的暮色时分",
      "insiderTip": "游览完城堡图书馆后，从狭窄海门直接走出，即可步入理查德海滩旁宁静的石砌海景露台。"
    }
  },
  "me-budva-03": {
    "de": {
      "title": "Kloster Reževići über den Klippen & Olivenpfad",
      "shortDescription": "Ein Heiligtum des 13. Jahrhunderts inmitten von Zypressen und uralten Olivenhainen hoch über der offenen Adria.",
      "longDescription": "Still abseits der Küstenstraße zwischen Sveti Stefan und Petrovac gelegen, bewahrt das Kloster Reževići mittelalterliche Fresken, steinerne Kreuzgänge und tiefe Ruhe über dem Meer. Ein alter Steinpfad schlängelt sich durch Olivenhaine hinab zu einsamen Buchten.",
      "location": "Reževići, Riviera von Budva",
      "bestTimeToVisit": "Vormittags oder in den stillen Stunden des Spätnachmittags",
      "insiderTip": "Nehmen Sie ein leichtes Tuch für die Freskenkapellen mit und fragen Sie im kleinen Klosterladen nach eigenem Olivenöl."
    },
    "es": {
      "title": "Monasterio de Reževići sobre el acantilado y sendero de olivos",
      "shortDescription": "Un santuario del siglo XIII rodeado de cipreses y olivos milenarios con vistas abiertas al Adriático.",
      "longDescription": "Apartado del bullicio costero entre Sveti Stefan y Petrovac, el monasterio de Reževići conserva frescos medievales, claustros de piedra y profunda paz sobre el mar, junto a un sendero de piedra que desciende entre olivares hacia calas tranquilas.",
      "location": "Reževići, Riviera de Budva",
      "bestTimeToVisit": "A media mañana o en las horas tranquilas del final de la tarde",
      "insiderTip": "Lleva un pañuelo ligero para cubrir hombros en las capillas de frescos y pregunta en la tiendecita por el aceite de oliva del monasterio."
    },
    "hu": {
      "title": "Reževići sziklakolostor és tengerparti olajfaösvény",
      "shortDescription": "XIII. századi sziklaszentély ciprusok és ősi olajfaligetek ölelésében a nyílt Adria fölött.",
      "longDescription": "A Sveti Stefan és Petrovac közötti part menti úttól csendesen félrehúzódó Reževići kolostor középkori freskókat, kőkerengőket és mély békét őriz a tenger fölött; a közeli ösvény rejtett öblök felé kanyarog.",
      "location": "Reževići, Budvai Riviéra",
      "bestTimeToVisit": "Délelőtt vagy a késő délután csendes óráiban",
      "insiderTip": "Vigyen könnyű kendőt a freskókápolnákhoz, és kérdezzen rá a kis kolostori boltban a saját sajtolású olívaolajra."
    },
    "ru": {
      "title": "Монастырь Режевичи на утёсе и оливковая тропа",
      "shortDescription": "Обитель XIII века среди кипарисов и древних оливковых рощ высоко над открытой Адриатикой.",
      "longDescription": "Укрывшийся в стороне от прибрежного шоссе между Свети-Стефаном и Петровацем, монастырь Режевичи хранит средневековые фрески, каменные галереи и глубокий покой над волнами, а рядом вьётся тропа среди олив к уединённым бухтам.",
      "location": "Режевичи, Будванская ривьера",
      "bestTimeToVisit": "Позднее утро или тихие часы ближе к вечеру",
      "insiderTip": "Возьмите лёгкую накидку для плеч в храмы с фресками и спросите в монастырской лавке местное оливковое масло."
    },
    "zh": {
      "title": "雷热维奇悬崖修道院与海岸橄榄古道",
      "shortDescription": "十三世纪悬崖修道院静立于柏树与百年橄榄林之间，俯瞰辽阔亚得里亚海。",
      "longDescription": "雷热维奇修道院隐匿于圣斯特凡与佩特罗瓦茨之间的海岸公路一侧，完好保存着中世纪壁画、石砌回廊与高悬涛声之上的宁静气场。一旁石径穿行橄榄梯田，通往幽静海湾。",
      "location": "雷热维奇，布德瓦海岸",
      "bestTimeToVisit": "上午中段或午后清幽时段",
      "insiderTip": "备一件轻薄披肩以便进入壁画小堂，并可在修道院小店询问院内自榨橄榄油。"
    }
  },
  "me-budva-04": {
    "de": {
      "title": "Traditionelle Konoba-Tafel in den Hügeln von Paštrovići",
      "shortDescription": "Küsten- und Bergküche am Steinherd oberhalb von Budva: Lamm unter der Glocke, handgemachte Pasta und weiter Meerblick.",
      "longDescription": "Nur zehn Minuten bergauf vom Trubel Budvas pflegen die historischen Steindörfer von Paštrovići Montenegros unverfälschte Küche. Unter Weinlaub genießt man handgerollte Paštrovići-Makaruli, langsam unter dem Sač gegarten Oktopus oder Lamm sowie wilden Granatapfelsirup.",
      "location": "Čelobrdo & Paštrovići-Hügel, Riviera von Budva",
      "bestTimeToVisit": "Abendessen zum Sonnenuntergang auf der Steinterrasse ab 18:30 Uhr",
      "insiderTip": "Reservieren Sie Lamm oder Kalb unter dem Sač vorab telefonisch – das langsame Garen in der Glut dauert rund drei Stunden."
    },
    "es": {
      "title": "Mesa tradicional en konoba de las colinas de Paštrovići",
      "shortDescription": "Cocina de costa y montaña a fuego lento en las colinas de Paštrovići: cordero bajo campana, pasta artesanal y vistas al mar.",
      "longDescription": "A solo diez minutos cuesta arriba desde Budva, las aldeas de piedra de Paštrovići resguardan la gastronomía más auténtica de Montenegro: makaruli hechos a mano, pulpo o cordero asado lentamente bajo sač y sirope de granada silvestre bajo emparrados.",
      "location": "Čelobrdo y colinas de Paštrovići, Riviera de Budva",
      "bestTimeToVisit": "Cena al atardecer en la terraza de piedra desde las 18:30",
      "insiderTip": "Llama con antelación si deseas cordero o ternera bajo sač, ya que requiere tres horas de cocción lenta sobre brasas."
    },
    "hu": {
      "title": "Hagyományos konoba asztal a Paštrovići dombokon",
      "shortDescription": "Kőtűzhelyes tengerparti-hegyi konyha Budva fölött: sač alatt párolt bárány, kézi tészta és tengeri kilátás.",
      "longDescription": "Mindössze tíz percnyi emelkedőre Budva forgatagától Paštrovići kőfalvai őrzik Montenegró hiteles konyháját: kézzel sodort makaruli, parázson sač alatt sült polip vagy bárány és vad gránátalmaszörp szőlőlugas alatt.",
      "location": "Čelobrdo és Paštrovići dombok, Budvai Riviéra",
      "bestTimeToVisit": "Naplementés vacsora a kőteraszon 18:30-tól",
      "insiderTip": "Telefonáljon előre, ha hagyományos sač alatt sült bárányt vagy borjút szeretne – elkészítése három órát igényel."
    },
    "ru": {
      "title": "Традиционная коноба в холмах Паштровичи",
      "shortDescription": "Кухня побережья и гор у каменного очага над Будвой: ягнёнок под сачем, домашняя паста и панорама моря.",
      "longDescription": "Всего в десяти минутах подъёма от суеты Будвы каменные селения Паштровичи бережно хранят подлинную черногорскую кухню: ручную пасту макарули, осьминога или ягнёнка под сачем и сироп дикого граната под виноградной беседкой.",
      "location": "Челобрдо и холмы Паштровичи, Будванская ривьера",
      "bestTimeToVisit": "Ужин на закате на каменной террасе с 18:30",
      "insiderTip": "Позвоните заранее, если хотите ягнёнка или телятину под сачем — томление на углях занимает около трёх часов."
    },
    "zh": {
      "title": "帕什特罗维奇山间传统酒馆餐桌",
      "shortDescription": "历史悠久的帕什特罗维奇山村石炉料理：铁钟慢焖羊肉、手作面食与山海远景。",
      "longDescription": "从喧闹的布德瓦海岸上山仅十分钟，帕什特罗维奇古老石村便呈现黑山最本真的风味传承。在葡萄藤棚下品尝手作帕什特罗维奇通心面、铁钟炭火慢烤章鱼或羊肉以及野生石榴糖浆。",
      "location": "切洛布尔多与帕什特罗维奇丘陵，布德瓦海岸",
      "bestTimeToVisit": "18:30 起的石砌露台日落晚餐",
      "insiderTip": "若想品尝传统铁钟慢烤羊肉或小牛肉，务必提前致电预订，需三小时炭火细焖。"
    }
  },
  "me-budva-05": {
    "de": {
      "title": "Rote-Klippen-Weg Petrovac & Sonnenuntergang vor Katič",
      "shortDescription": "Ein duftender Kiefern- und Felstunnelweg vom venezianischen Kastell Petrovac bis Perazića Do mit dramatischen Abendinseln.",
      "longDescription": "Am Südende der Riviera von Budva bewahrt Petrovac einen ruhigeren Rhythmus. Der in rotbraune Felsen geschlagene Küstenpfad führt durch kurze Steintunnel zu stillen Kiesbuchten und zurück zur venezianischen Bastion Kastio, wenn das Abendlicht die beiden vorgelagerten Inselchen erhellt.",
      "location": "Petrovac, Riviera von Budva",
      "bestTimeToVisit": "Spätnachmittags ab 16:30 Uhr bis zum Sonnenuntergang",
      "insiderTip": "Halten Sie eine Handylampe für die unbeleuchteten Fußgängertunnel im Felsen bereit."
    },
    "es": {
      "title": "Sendero de los acantilados rojos de Petrovac e islote Katič",
      "shortDescription": "Un paseo entre pinos y túneles excavados en roca rojiza desde el fuerte veneciano de Petrovac hasta Perazića Do al atardecer.",
      "longDescription": "En el extremo sur de la Riviera de Budva, Petrovac conserva un ritmo sereno. El sendero costero atraviesa acantilados rojizos y cortos túneles hasta playas tranquilas, regresando al bastión veneciano Kastio al iluminarse los dos islotes en el crepúsculo.",
      "location": "Petrovac, Riviera de Budva",
      "bestTimeToVisit": "Última hora de la tarde desde las 16:30 hasta el ocaso",
      "insiderTip": "Lleva la linterna del teléfono para cruzar los breves túneles peatonales sin iluminación del sendero costero."
    },
    "hu": {
      "title": "Petrovac vörös sziklasétánya és Katič-sziget naplemente",
      "shortDescription": "Illatos fenyők és vörös sziklaalagutak mentén vezető parti séta Petrovac velencei erődjétől Perazića Do öbléig.",
      "longDescription": "A Budvai Riviéra déli végén Petrovac nyugodtabb ritmust őriz. A rozsdavörös sziklákba vájt sétaút rövid alagutakon vezet csendes strandokhoz, majd visszatér a Kastio bástyához a két kis sziget alkonyi fényére.",
      "location": "Petrovac, Budvai Riviéra",
      "bestTimeToVisit": "Késő délután 16:30-tól naplementéig",
      "insiderTip": "Vigyen telefonos zseblámpát a parti sétaút kivilágítatlan gyalogos sziklaalagútjaihoz."
    },
    "ru": {
      "title": "Тропа красных скал Петроваца и закат у острова Катич",
      "shortDescription": "Живописная тропа через сосны и скальные тоннели от венецианской крепости Петроваца до Перазича-До с закатными островками.",
      "longDescription": "На юге Будванской ривьеры Петровац сохраняет спокойный семейный ритм. Каменная тропа через рыжие утёсы и короткие тоннели ведёт к тихим галечным бухтам и обратно к бастиону Кастио к закату над двумя островками.",
      "location": "Петровац, Будванская ривьера",
      "bestTimeToVisit": "С 16:30 до самого заката",
      "insiderTip": "Пригодится фонарик на телефоне для коротких неосвещённых пешеходных тоннелей в скале."
    },
    "zh": {
      "title": "佩特罗瓦茨红岩隧道步道与卡蒂奇礁岛日落",
      "shortDescription": "从威尼斯古堡沿芬芳松林与红岩隧道漫步至佩拉济察多，静赏海上双岛落日。",
      "longDescription": "位居布德瓦海岸南端的佩特罗瓦茨保留着舒缓亲切的滨海小镇节奏。沿凿穿锈红悬崖与短岩洞的海岸石径通往幽静砾石滩，傍晚回到威尼斯卡斯蒂奥堡垒看霞光点亮近海双岛。",
      "location": "佩特罗瓦茨，布德瓦海岸",
      "bestTimeToVisit": "16:30 起直至日落后的黄昏时段",
      "insiderTip": "随身带手机手电筒，方便照亮海岸悬崖步道上未设照明的步行岩洞。"
    }
  },
  "me-lovcen-01": {
    "de": {
      "title": "Njegoš-Mausoleum auf dem Jezerski-Gipfel",
      "shortDescription": "Montenegros monumentales Granitmausoleum auf 1.657 Metern, erreichbar über 461 Steinstufen mit 360-Grad-Blick von der Adria bis zu den Bergen.",
      "longDescription": "Hoch auf dem Kalksteinkamm des Lovćen-Gebirges krönt das von Ivan Meštrović aus dunklem Jablanica-Granit geschaffene Mausoleum des Dichterfürsten Petar II. Petrović-Njegoš den Gipfel. Vom runden steinernen Aussichtsplatz dahinter öffnet sich eines der grandiosesten Bergpanoramen Europas.",
      "location": "Nationalpark Lovćen",
      "bestTimeToVisit": "Klare Morgenstunden zwischen 09:00 und 11:30 Uhr vor aufziehendem Nebel",
      "insiderTip": "Packen Sie selbst im Juli eine winddichte Jacke ein – auf dem Gipfelgrat ist es oft 12 °C kühler und windiger als in Kotor."
    },
    "es": {
      "title": "Mausoleo de Njegoš en el pico Jezerski",
      "shortDescription": "Monumental mausoleo de granito a 1.657 metros, alcanzado tras 461 escalones de piedra con panorámicas de 360° del Adriático a las montañas.",
      "longDescription": "Coronando la cresta caliza del monte Lovćen, el mausoleo del príncipe poeta Petar II Petrović-Njegoš fue esculpido por Ivan Meštrović en granito oscuro de Jablanica. Tras el santuario, un mirador circular despliega uno de los panoramas más imponentes de Europa.",
      "location": "Parque Nacional Lovćen",
      "bestTimeToVisit": "Mañanas despejadas entre las 09:00 y las 11:30 antes de la bruma vespertina",
      "insiderTip": "Lleva chaqueta cortavientos incluso en julio: en la cumbre suele hacer 12 °C menos y más viento que en Kotor."
    },
    "hu": {
      "title": "Njegoš-mauzóleum a Jezerski-csúcson",
      "shortDescription": "Montenegró monumentális gránit mauzóleuma 1657 méteren, 461 kőlépcsővel és 360 fokos kilátással az Adriától a hegyekig.",
      "longDescription": "A Lovćen mészkőgerincén áll Ivan Meštrović sötét jablanicai gránitból faragott alkotása, II. Petar Petrović-Njegoš költő-fejedelem mauzóleuma; a mögötte fekvő kerek kőkilátó Európa egyik leglenyűgözőbb panorámáját kínálja.",
      "location": "Lovćen Nemzeti Park",
      "bestTimeToVisit": "Tiszta reggeleken 09:00 és 11:30 között a délutáni pára előtt",
      "insiderTip": "Júliusban is vigyen szélálló kabátot – a csúcsgerinc gyakran 12 °C-kal hűvösebb és szelesebb, mint Kotor."
    },
    "ru": {
      "title": "Мавзолей Негоша на вершине Езерски-Врх",
      "shortDescription": "Монументальный гранитный мавзолей на высоте 1 657 м, куда ведут 461 каменная ступень и круговая панорама от Адриатики до гор.",
      "longDescription": "Венчающий известняковый гребень горы Ловчен мавзолей поэта и правителя Петра II Петровича-Негоша создан Иваном Мештровичем из тёмного ябланицкого гранита. За святилищем открывается одна из самых грандиозных смотровых площадок Европы.",
      "location": "Национальный парк Ловчен",
      "bestTimeToVisit": "Ясным утром с 09:00 до 11:30 до появления послеобеденной дымки",
      "insiderTip": "Возьмите ветровку даже в июле — на гребне часто на 12 °C прохладнее и ветренее, чем в Которе."
    },
    "zh": {
      "title": "耶泽尔斯基峰涅戈什陵墓",
      "shortDescription": "海拔 1,657 米的花岗岩山巅陵墓，沿 461 级石阶登顶，360 度饱览亚得里亚海至群峰壮景。",
      "longDescription": "坐落于洛夫琴山险峻石灰岩峰巅，诗人君主彼得二世·彼得罗维奇-涅戈什陵墓由伊万·梅什特罗维奇以深色亚布拉尼察花岗岩雕琢而成。步出圣殿后的圆形石砌观景台，便见欧洲最恢弘的山海画卷之一。",
      "location": "洛夫琴国家公园",
      "bestTimeToVisit": "09:00 至 11:30 晴朗清晨，避开午后山雾",
      "insiderTip": "即便七月也要带防风外套，山脊气温常比山下科托尔低 12°C 且风势较大。"
    }
  },
  "me-lovcen-02": {
    "de": {
      "title": "Alte Königsstadt Cetinje & Botschaftenspaziergang",
      "shortDescription": "Flanieren Sie unter Lindenalleen vorbei an europäischen Botschaftsvillen des 19. Jahrhunderts, dem Palast König Nikolas und dem Kloster Cetinje.",
      "longDescription": "In einem kühlen Karsttal unterhalb des Lovćen diente Cetinje als historische Hauptstadt Montenegros. Die pastellfarbenen Straßen bewahren prachtvolle ehemalige Botschaften Frankreichs, Österreich-Ungarns und Italiens, bedeutende Nationalmuseen und schattige Straßencafés.",
      "location": "Alte Königsstadt Cetinje",
      "bestTimeToVisit": "Später Vormittag gefolgt von einer entspannten Kaffeepause unter den Linden",
      "insiderTip": "Fragen Sie im Palast König Nikolas nach dem Kombiticket der Nationalmuseen für Biljarda, Kunstmuseum und weitere Häuser."
    },
    "es": {
      "title": "Antigua capital real de Cetinje y paseo de las embajadas",
      "shortDescription": "Pasea por bulevares de tilos entre antiguas embajadas europeas del siglo XIX, el Palacio del Rey Nikola y el Monasterio de Cetinje.",
      "longDescription": "En un fresco valle kárstico bajo el monte Lovćen, Cetinje fue la histórica capital real montenegrina. Sus calles en tonos pastel conservan antiguas embajadas de Francia, Austria-Hungría e Italia, museos nacionales y tranquilas terrazas de café.",
      "location": "Antigua Capital Real de Cetinje",
      "bestTimeToVisit": "Final de la mañana seguido de un café sin prisas bajo los tilos",
      "insiderTip": "Solicita la entrada combinada de los Museos Nacionales en el Palacio del Rey Nikola para visitar Biljarda y el Museo de Arte."
    },
    "hu": {
      "title": "Cetinje történelmi királyi főváros és nagykövetségi séta",
      "shortDescription": "Sétáljon hársfasorok alatt XIX. századi európai követségi paloták, Nikola király palotája és a cetinjei kolostor mentén.",
      "longDescription": "A Lovćen alatti hűvös karsztvölgyben fekvő Cetinje Montenegró történelmi fővárosa volt. Pasztell utcái egykori francia, osztrák–magyar és olasz követségi villákat, nemzeti múzeumokat és árnyas kávézókat őriznek.",
      "location": "Cetinje, régi királyi főváros",
      "bestTimeToVisit": "Késő délelőtt, majd nyugodt kávészünet a hársfák alatt",
      "insiderTip": "Kérje a kombinált Nemzeti Múzeum belépőt Nikola király palotájában, amely több közeli kiállítóhelyre is érvényes."
    },
    "ru": {
      "title": "Старая королевская столица Цетине и прогулка у посольств",
      "shortDescription": "Прогуляйтесь по липовым бульварам мимо европейских посольств XIX века, дворца короля Николы и Цетинского монастыря.",
      "longDescription": "В прохладной карстовой долине у подножия Ловчена Цетине веками служил королевской столицей Черногории. Его пастельные улицы сохранили изящные здания бывших посольств Франции, Австро-Венгрии и Италии, национальные музеи и уютные кофейни.",
      "location": "Цетине, старая королевская столица",
      "bestTimeToVisit": "Позднее утро с неспешной паузой на кофе под липами",
      "insiderTip": "Спросите во дворце короля Николы единый билет в Национальные музеи, включающий Бильярду и Художественный музей."
    },
    "zh": {
      "title": "历史王都采蒂涅与旧使馆区漫步",
      "shortDescription": "漫步椴树成荫的优雅林荫道，探访十九世纪欧洲使馆旧址、尼古拉国王宫与采蒂涅修道院。",
      "longDescription": "静卧于洛夫琴山脚凉爽喀斯特谷地的采蒂涅，曾是黑山历史悠久的王室旧都。粉彩街巷精致紧凑，完好保存着十九世纪法国、奥匈帝国与意大利使馆别墅、国家博物馆群以及树荫下的咖啡露台。",
      "location": "采蒂涅旧王都",
      "bestTimeToVisit": "上午晚些时候漫步，随后在椴树咖啡座小憩",
      "insiderTip": "在尼古拉国王宫购买国家博物馆联票，可一并游览比利亚尔达宫、蓝宫外观及艺术博物馆。"
    }
  },
  "me-lovcen-03": {
    "de": {
      "title": "Räucherei & Pršut-Verkostung im Bergdorf Njeguši",
      "shortDescription": "Treten Sie ein in eine nach Buchenholz duftende Räucherei in Njeguši für luftgetrockneten Pršut, gereiften Bergkäse und Honigwein.",
      "longDescription": "Auf 900 Metern Höhe, wo klare Bergluft des Lovćen auf warme Adriawinde trifft, reift im Dorf Njeguši Montenegros berühmter Pršut-Schinken. In familiengeführten Räuchereien verkosten Besucher hauchdünn geschnittenen Schinken, in Öl gereiften Käse und traditionellen Met.",
      "location": "Dorf Njeguši, Lovćen",
      "bestTimeToVisit": "Mittagsstopp zwischen Kotor und dem Lovćen-Gipfel",
      "insiderTip": "Lassen Sie die ersten Stände an der Durchgangsstraße hinter sich und besuchen Sie die ruhigen Familienräuchereien im oberen Dorfteil."
    },
    "es": {
      "title": "Ahumadero artesanal y cata de pršut en Njeguši",
      "shortDescription": "Entra en un ahumadero serrano perfumado a madera de haya en Njeguši para degustar pršut curado al aire, queso de montaña e hidromiel.",
      "longDescription": "A 900 metros, donde el aire fresco de Lovćen se funde con la brisa marina del Adriático, la aldea de Njeguši cura el célebre jamón pršut montenegrino. En ahumaderos familiares se prueban lonchas finísimas, queso en aceite e hidromiel artesanal.",
      "location": "Aldea de Njeguši, Lovćen",
      "bestTimeToVisit": "Parada de almuerzo entre Kotor y la cima de Lovćen",
      "insiderTip": "Pasa de largo los primeros puestos de carretera y acércate a los tranquilos ahumaderos familiares del barrio alto del pueblo."
    },
    "hu": {
      "title": "Njeguši falusi füstölőház és pršut-kóstoló",
      "shortDescription": "Lépjen be egy bükkfaillatú hegyi füstölőházba Njegušiban levegőn érlelt pršutért, hegyi sajtért és mézborért.",
      "longDescription": "Kilencszáz méteres magasságban, ahol a Lovćen hegyi levegője találkozik az adriai tengeri széllel, tökéletes mikroklíma érleli Montenegró híres pršut sonkáját. Családi füstölőkben papírvékony sonka, olajos sajt és mézbor kóstolható.",
      "location": "Njeguši falu, Lovćen",
      "bestTimeToVisit": "Déli ebédmegálló Kotor és a Lovćen csúcsa között",
      "insiderTip": "Hagyja el az út menti első bódékat, és keresse fel a falu felső részének csendes, bükkfával füstölő családi házait."
    },
    "ru": {
      "title": "Коптильня и дегустация пршута в селе Негуши",
      "shortDescription": "Загляните в пахнущую буковым дымом горную коптильню Негушей ради вяленого пршута, выдержанного сыра и медовухи.",
      "longDescription": "На высоте 900 метров, где свежий горный воздух Ловчена смешивается с тёплым адриатическим бризом, рождается знаменитый черногорский пршут. В семейных коптильнях подают тончайшие ломтики окорока, сыр в масле и местный медовый напиток.",
      "location": "Село Негуши, Ловчен",
      "bestTimeToVisit": "Обеденная остановка по пути между Котором и вершиной Ловчена",
      "insiderTip": "Минуйте первые придорожные лотки и поднимитесь к тихим семейным коптильням в верхней части села, где коптят на чистом буке."
    },
    "zh": {
      "title": "涅古什山村熏肉坊与风干火腿品鉴",
      "shortDescription": "步入山毛榉木烟香萦绕的涅古什山村熏肉坊，品尝风干火腿、陈年山地奶酪与温热蜂蜜酒。",
      "longDescription": "海拔 900 米的涅古什村恰处洛夫琴清冽山风与亚得里亚暖湿海风交汇带，造就了风干黑山珍品火腿的天然微气候。走进四代传承的家族熏肉坊，品鉴薄如蝉翼的烟熏火腿、油浸奶酪与本地蜂蜜酒。",
      "location": "涅古什村，洛夫琴",
      "bestTimeToVisit": "科托尔与洛夫琴主峰之间的正午午餐停靠",
      "insiderTip": "绕开路边首批旅游摊位，深入静谧的上村老熏肉坊，那里仍坚持以纯山毛榉木慢熏火腿。"
    }
  },
  "me-lovcen-04": {
    "de": {
      "title": "Panoramaseilbahn Kotor–Lovćen & 25 Serpentinen",
      "shortDescription": "Schweben Sie in elf mühelosen Minuten 1.350 Höhenmeter vom Meeresspiegel hinauf zum Kuk-Plateau über den berühmten Serpentinen von Kotor.",
      "longDescription": "Die Panoramagondel verbindet die Talstation Dub nahe Kotor direkt mit dem Gebirgsgrat Kuk am Lovćen. Oben auf der Aussichtsterrasse breitet sich die gesamte Geometrie der Bucht von Kotor weit unter Ihren Füßen aus.",
      "location": "Dub – Kuk-Grat, Lovćen",
      "bestTimeToVisit": "Eine Stunde vor Sonnenuntergang für warmes Abendlicht über der Bucht",
      "insiderTip": "Fahren Sie am späten Nachmittag hinauf zur Goldenen Stunde und prüfen Sie an windigen Tagen vorab den Seilbahnbetrieb."
    },
    "es": {
      "title": "Teleférico panorámico Kotor–Lovćen y las 25 curvas",
      "shortDescription": "Asciende 1.350 metros verticales en once cómodos minutos desde el nivel del mar hasta la meseta de Kuk sobre las curvas de Kotor.",
      "longDescription": "Uniendo la estación de Dub junto a Kotor con la cresta alpina de Kuk en Lovćen, la telecabina eleva al viajero del calor adriático al aire serrano en once minutos, revelando desde arriba toda la geometría de la bahía de Kotor.",
      "location": "Dub – Cresta de Kuk, Lovćen",
      "bestTimeToVisit": "Una hora antes del atardecer para disfrutar la luz carmesí sobre la bahía",
      "insiderTip": "Sube al final de la tarde para la hora dorada y comprueba el estado del viento antes de ir en días borrascosos."
    },
    "hu": {
      "title": "Kotor–Lovćen panoráma felvonó és 25 szerpentin",
      "shortDescription": "Emelkedjen 1350 métert tizenegy könnyed perc alatt a tengerszinttől a Kuk-fennsíkra a híres kotori hajtűkanyarok fölött.",
      "longDescription": "A Kotor melletti Dub állomást a Lovćen Kuk-gerincével összekötő kabinos felvonó percek alatt repít a tengeri melegből a friss hegyi levegőre, ahonnan az egész Kotori-öböl geometriája feltárul.",
      "location": "Dub – Kuk-gerinc, Lovćen",
      "bestTimeToVisit": "Naplemente előtt egy órával a bíbor esti fényért",
      "insiderTip": "Menjen fel késő délután az aranyórára, és szeles napokon előre ellenőrizze a felvonó üzemidejét."
    },
    "ru": {
      "title": "Панорамная канатная дорога Котор–Ловчен и 25 серпантинов",
      "shortDescription": "Поднимитесь на 1 350 метров за одиннадцать плавных минут от моря к плато Кук над знаменитым которским серпантином.",
      "longDescription": "Соединяющая станцию Дуб у Котора с альпийским гребнем Кук на Ловчене канатная дорога за считанные минуты переносит из морского тепла в горную свежесть, открывая с верхней террасы всю геометрию Бока-Которского залива.",
      "location": "Дуб – гребень Кук, Ловчен",
      "bestTimeToVisit": "За час до заката ради багряного света над заливом",
      "insiderTip": "Поднимитесь ближе к вечеру на золотой час, а в ветреную погоду заранее проверьте статус работы канатной дороги."
    },
    "zh": {
      "title": "科托尔—洛夫琴全景缆车与二十五道盘山弯",
      "shortDescription": "十一分钟内从海平面轻松攀升 1,350 米直抵库克高原，凌空俯瞰科托尔盘山奇观。",
      "longDescription": "全景缆车将科托尔近郊的杜布站与洛夫琴山库克高山脊相连，十余分钟便将旅人从温暖海滨带入清朗山风之中。登上高处露台，整座科托尔湾的几何轮廓在脚下清晰铺展。",
      "location": "杜布—库克山脊，洛夫琴",
      "bestTimeToVisit": "日落前一小时，欣赏绯红晚霞洒满科托尔湾",
      "insiderTip": "傍晚乘缆车上山并在山脊观景台静候金色时刻；大风或暴风雨天气出行前先确认缆车运行状态。"
    }
  },
  "me-lovcen-05": {
    "de": {
      "title": "Geführte Karstexpedition in der Lipa-Höhle",
      "shortDescription": "Fahren Sie mit der offenen Bergbahn in 2,5 Kilometer geformter Kalksteinhallen, Stalaktiten und kühler unterirdischer Flussgalerien nahe Cetinje.",
      "longDescription": "Im 19. Jahrhundert entdeckt und schon von montenegrinischen Herrschern besucht, ist die Lipa-Höhle das bedeutendste erschlossene Karsthöhlensystem des Landes. Bei ganzjährig frischen 10 °C zeigen beleuchtete Wege kathedralengroße Säle nur zehn Minuten von Cetinje entfernt.",
      "location": "Lipa Dobrska, Cetinje",
      "bestTimeToVisit": "Heiße Sommernachmittage für eine wohltuende Abkühlung bei 10 °C",
      "insiderTip": "Bringen Sie geschlossene Schuhe und einen Pullover auch im August mit – in der Höhle herrschen konstant 8–12 °C."
    },
    "es": {
      "title": "Expedición guiada en la Cueva Kárstica de Lipa",
      "shortDescription": "Desciende en tren abierto hacia 2,5 kilómetros de salas calizas esculpidas, estalactitas y galerías fluviales frescas cerca de Cetinje.",
      "longDescription": "Descubierta en el siglo XIX, la Cueva de Lipa es el gran sistema kárstico visitable de Montenegro. Con una temperatura constante de 10 °C todo el año, sus pasarelas iluminadas revelan salas monumentales a diez minutos de Cetinje.",
      "location": "Lipa Dobrska, Cetinje",
      "bestTimeToVisit": "Tardes calurosas de verano para un respiro natural a 10 °C",
      "insiderTip": "Lleva calzado cerrado y suéter incluso en agosto: las galerías subterráneas permanecen frescas entre 8 y 12 °C."
    },
    "hu": {
      "title": "Lipa karsztbarlang vezetett föld alatti túra",
      "shortDescription": "Ereszkedjen le kisvonattal 2,5 kilométernyi mészkőcsarnok, cseppkő és hűvös föld alatti galéria világába Cetinje mellett.",
      "longDescription": "A XIX. században felfedezett Lipa-barlang Montenegró legjelentősebb kiépített karsztbarlangja. Egész évben állandó 10 °C-os hőmérsékleten, kivilágított ösvényeken mutatja be hatalmas csarnokait alig tíz percre Cetinjétől.",
      "location": "Lipa Dobrska, Cetinje",
      "bestTimeToVisit": "Forró nyári délutánokon frissítő 10 °C-os menedékként",
      "insiderTip": "Augusztusban is vigyen zárt cipőt és pulóvert – odalent állandó 8–12 °C uralkodik."
    },
    "ru": {
      "title": "Экскурсия в карстовую пещеру Липа",
      "shortDescription": "Спуститесь на открытом поезде в 2,5 километра скульптурных известняковых залов, сталактитов и прохладных галерей близ Цетине.",
      "longDescription": "Открытая в XIX веке пещера Липа — крупнейшая оборудованная карстовая система Черногории. При круглогодичной температуре 10 °C её освещённые тропы раскрывают величественные залы всего в десяти минутах от Цетине.",
      "location": "Липа-Добрска, Цетине",
      "bestTimeToVisit": "Жарким летним днём ради освежающей прохлады в 10 °C",
      "insiderTip": "Возьмите закрытую обувь и кофту даже в августе — в подземных залах стабильно 8–12 °C."
    },
    "zh": {
      "title": "利帕喀斯特溶洞向导地下探秘",
      "shortDescription": "乘敞篷山地小火车深入采蒂涅近郊 2.5 公里石灰岩溶洞群，领略钟乳石厅堂与清凉地下暗河。",
      "longDescription": "利帕溶洞发现于十九世纪并曾由黑山王室探访，是黑山最具代表性的喀斯特洞穴系统。洞内常年保持 10°C 自然恒温，距采蒂涅仅十分钟车程，灯光步道串起如大教堂般恢弘的岩厅与石幔奇观。",
      "location": "利帕多布尔斯卡，采蒂涅",
      "bestTimeToVisit": "炎热夏日午后，享受 10°C 天然清凉避暑体验",
      "insiderTip": "即使八月也要穿包头鞋并带毛衣，地下石灰岩廊道常年维持 8–12°C 的凉意。"
    }
  },
  "me-durmitor-01": {
    "de": {
      "title": "Waldrundweg am Schwarzen See (Crno Jezero)",
      "shortDescription": "Umrunden Sie auf einem flachen, nach Kiefern duftenden 3,5-km-Pfad die smaragdgrünen Gletscherseen unter den schroffen Gipfeln des Durmitor.",
      "longDescription": "Als Juwel des UNESCO-Weltnaturerbes Nationalpark Durmitor besteht der Schwarze See aus zwei verbundenen Gletscherseen unterhalb des Međed-Gipfels. Im frühen Morgenlicht spiegeln sich Schwarzkiefern und steile Felswände glasklar auf der ruhigen Wasseroberfläche.",
      "location": "Žabljak, Nationalpark Durmitor",
      "bestTimeToVisit": "07:30–10:00 Uhr für perfekte Spiegelungen und stille Wege",
      "insiderTip": "Gehen Sie gegen den Uhrzeigersinn über die stille Steinbrücke zwischen Großem und Kleinem See, bevor Sie am anderen Ufer ein Holzruderboot mieten."
    },
    "es": {
      "title": "Circuito forestal del Lago Negro (Crno Jezero)",
      "shortDescription": "Recorre un sendero llano de 3,5 km aromatizado a pino alrededor de dos lagos glaciares esmeralda bajo las cumbres del Durmitor.",
      "longDescription": "Joya del Parque Nacional Durmitor (UNESCO), Crno Jezero reúne dos lagos glaciares alimentados por cascadas de deshielo bajo el pico Međed. Al amanecer, pinos negros y paredes calizas se reflejan nítidamente en el agua inmóvil.",
      "location": "Žabljak, Parque Nacional Durmitor",
      "bestTimeToVisit": "07:30–10:00 para reflejos de espejo y senderos silenciosos",
      "insiderTip": "Camina en sentido antihorario para cruzar el tranquilo puente de piedra entre ambos lagos antes de alquilar un bote de madera."
    },
    "hu": {
      "title": "Fekete-tó (Crno Jezero) erdei körtúra",
      "shortDescription": "Sétáljon végig a fenyőillatú, sík 3,5 km-es tóparti ösvényen az iker smaragdzöld gleccsertavak körül a Durmitor csúcsai alatt.",
      "longDescription": "Az UNESCO-védett Durmitor Nemzeti Park ékköve, a Crno Jezero két összekapcsolt gleccsertóból áll a Međed csúcs alatt. Kora reggel a feketefenyők és meredek sziklafalak tükörsimán rajzolódnak ki a vízen.",
      "location": "Žabljak, Durmitor Nemzeti Park",
      "bestTimeToVisit": "07:30–10:00 között tükörfényes vízért és csendes ösvényekért",
      "insiderTip": "Induljon az óramutató járásával ellentétes irányban a két tó közötti csendes kőhídon át, majd béreljen fa evezőscsónakot."
    },
    "ru": {
      "title": "Лесной круговой маршрут вокруг Чёрного озера (Црно-Езеро)",
      "shortDescription": "Пройдите по ровной 3,5-километровой сосновой тропе вокруг двух изумрудных ледниковых озёр под скалами Дурмитора.",
      "longDescription": "Жемчужина национального парка Дурмитор (ЮНЕСКО), Црно-Езеро состоит из двух соединённых ледниковых озёр у подножия пика Меджед. Ранним утром чёрные сосны и отвесные пики идеально отражаются в изумрудной воде.",
      "location": "Жабляк, национальный парк Дурмитор",
      "bestTimeToVisit": "07:30–10:00 ради зеркальных отражений и тишины на тропе",
      "insiderTip": "Идите против часовой стрелки через тихий каменный мостик между Большим и Малым озером, а затем возьмите напрокат деревянную лодку."
    },
    "zh": {
      "title": "黑湖冰川森林环湖步道",
      "shortDescription": "漫步 3.5 公里平坦松香环湖路径，绕行杜米托尔锯齿石灰岩峰下的翡翠双生冰川湖。",
      "longDescription": "作为世界遗产杜米托尔国家公园的明珠，黑湖由两座相连冰川湖组成，由梅杰德峰飞泻而下的融雪瀑布滋养。清晨微光里，黑松林与巍峨岩壁清晰倒映在如镜翡翠湖面上。",
      "location": "扎布利亚克，杜米托尔国家公园",
      "bestTimeToVisit": "07:30–10:00，镜面倒影最佳且游人稀少",
      "insiderTip": "建议逆时针步行，先跨过连接大湖与小湖的静谧石桥，再在远岸租一艘木船慢划。"
    }
  },
  "me-durmitor-02": {
    "de": {
      "title": "Rafting im Tara-Canyon & Đurđevića-Tara-Brücke",
      "shortDescription": "Befahren Sie Europas tiefste Flussschlucht durch kristallklare smaragdgrüne Stromschnellen unter der fünfbogigen Betonbrücke.",
      "longDescription": "Bis zu 1.300 Meter tief schneidet sich der Tara-Canyon durch unberührte Schwarzkiefernwände – wegen seines trinkbaren Wassers „Träne Europas“ genannt. Verbinden Sie eine geführte Raftingtour mit einem Halt auf der 172 Meter hohen Đurđevića-Tara-Brücke von 1940.",
      "location": "Đurđevića Tara & Tara-Canyon",
      "bestTimeToVisit": "Mai–Juni für kräftige Stromschnellen; Juli–September für familienfreundliche Touren",
      "insiderTip": "Wählen Sie einen zertifizierten Durmitor-Skipper für den Abschnitt Splavište–Žugića Luka, um direkt unter den Bögen der Brücke hindurchzufahren."
    },
    "es": {
      "title": "Rafting en el Cañón del Tara y Puente Đurđevića",
      "shortDescription": "Navega por el cañón fluvial más profundo de Europa entre rápidos esmeralda cristalinos bajo el célebre puente de cinco arcos.",
      "longDescription": "Con hasta 1.300 metros de profundidad entre bosques de pino negro, el río Tara es llamado la «Lágrima de Europa» por la pureza de sus aguas. Combina un descenso guiado en balsa con una parada en el puente de 1940 suspendido 172 metros sobre el cañón.",
      "location": "Đurđevića Tara y Cañón del Tara",
      "bestTimeToVisit": "Mayo–junio para rápidos intensos; julio–septiembre para jornadas familiares",
      "insiderTip": "Elige un patrón certificado de Durmitor para el tramo Splavište–Žugića Luka y pasa justo debajo de los arcos del puente."
    },
    "hu": {
      "title": "Tara-kanyon rafting és Đurđevića-híd",
      "shortDescription": "Evezzen Európa legmélyebb folyami szurdokában kristálytiszta smaragdzöld zúgókon át az ötívű betonhíd alatt.",
      "longDescription": "Az 1300 méter mély, „Európa könnyeként” emlegetett Tara-kanyon vize ivóvíz-tisztaságú. Kösse össze a vezetett raftingot egy megállóval az 1940-ben épült, 172 méter magas Đurđevića Tara hídon.",
      "location": "Đurđevića Tara és Tara-kanyon",
      "bestTimeToVisit": "Május–június a nagy zúgókhoz; július–szeptember családbarát túrákhoz",
      "insiderTip": "Válasszon engedéllyel rendelkező túravezetőt a Splavište–Žugića Luka szakaszra, amely közvetlenül a híd ívei alatt halad át."
    },
    "ru": {
      "title": "Рафтинг в каньоне Тары и мост Джурджевича",
      "shortDescription": "Пройдите по глубочайшему речному каньону Европы через прозрачные изумрудные пороги под знаменитым пятиарочным мостом.",
      "longDescription": "Уходящий на 1 300 метров вглубь среди чёрных сосен каньон Тары называют «Слезой Европы» за кристальную чистоту воды. Сочетайте рафтинг с остановкой на мосту 1940 года, парящем на высоте 172 метра.",
      "location": "Джурджевича-Тара и каньон Тары",
      "bestTimeToVisit": "Май–июнь для бурных порогов; июль–сентябрь для спокойного семейного сплава",
      "insiderTip": "Выберите сертифицированного инструктора на участок Сплавиште–Жугича-Лука, чтобы пройти прямо под арками моста."
    },
    "zh": {
      "title": "塔拉河大峡谷漂流与久尔杰维查大桥",
      "shortDescription": "穿梭欧洲最深河谷的清澈翡翠激流，并仰望凌空跨越峡谷的五孔混凝土拱桥。",
      "longDescription": "塔拉河大峡谷深切原生黑松峭壁达 1,300 米，因河水澄澈可直饮而被誉为“欧洲之泪”。将酣畅淋漓的向导漂流与始建于 1940 年、距谷底 172 米的久尔杰维查塔拉大桥驻足观景融为一体。",
      "location": "久尔杰维查塔拉与塔拉峡谷",
      "bestTimeToVisit": "5–6 月水势澎湃适合漂流；7–9 月清凉舒缓适合亲子戏水",
      "insiderTip": "预订持证杜米托尔船长带队划行斯普拉维什特至茹吉查卢卡段，即可直接从久尔杰维查大桥拱洞下方穿行。"
    }
  },
  "me-durmitor-03": {
    "de": {
      "title": "Panoramastraße Durmitor-Ring & Sedlo-Pass",
      "shortDescription": "Eine unvergessliche 85 km lange Hochgebirgsroute rund um schroffe Gipfel, grüne Schluchten und Blumenweiden auf 1.907 Metern.",
      "longDescription": "Zu den schönsten Panoramastraßen Europas gezählt, führt der Durmitor-Ring ab Žabljak über den 1.907 m hohen Sedlo-Pass, vorbei an der Sušica-Schlucht, der Piva-Hochebene und Mala Crna Gora durch stille Almlandschaften.",
      "location": "Sedlo-Pass & Durmitor-Ring",
      "bestTimeToVisit": "Juni bis Oktober nach der Schneeschmelze am Sedlo-Pass",
      "insiderTip": "Fahren Sie im Uhrzeigersinn von Žabljak über Trsa für die angenehmste Sichtführung und tanken Sie vor der Abfahrt voll."
    },
    "es": {
      "title": "Ruta alpina del Anillo de Durmitor y paso Sedlo",
      "shortDescription": "Una inolvidable carretera de alta montaña de 85 km rodeando agujas rocosas, cañones esmeralda y praderas floridas a 1.907 metros.",
      "longDescription": "Entre las rutas panorámicas más bellas de Europa, el Anillo de Durmitor enlaza Žabljak, el paso Sedlo (1.907 m), el cañón de Sušica, la meseta de Piva y Mala Crna Gora entre rebaños y silencio alpino.",
      "location": "Paso Sedlo y Anillo de Durmitor",
      "bestTimeToVisit": "De junio a octubre, una vez despejada la nieve en Sedlo",
      "insiderTip": "Conduce en sentido horario desde Žabljak por Trsa para disfrutar las mejores perspectivas y llena el depósito antes de salir."
    },
    "hu": {
      "title": "Durmitor-gyűrű és Sedlo-hágó panorámaút",
      "shortDescription": "Felejthetetlen 85 km-es magashegyi körút csipkézett csúcsok, smaragdzöld kanyonok és 1907 méteres havasi rétek mentén.",
      "longDescription": "Európa legszebb autós útjai között számon tartott körút Žabljakból az 1907 m magas Sedlo-hágón, a Sušica-kanyonon és Mala Crna Gorán át vezet legelésző nyájak és alpesi csend kíséretében.",
      "location": "Sedlo-hágó és Durmitor-gyűrű",
      "bestTimeToVisit": "Júniustól októberig, miután elolvad a hó a hágón",
      "insiderTip": "Haladjon az óramutató járásával megegyező irányban Trsa felé, és indulás előtt tankoljon tele Žabljakban."
    },
    "ru": {
      "title": "Горное кольцо Дурмитора и перевал Седло",
      "shortDescription": "Незабываемое 85-километровое высокогорное кольцо среди скальных пиков, каньонов и цветущих лугов на высоте 1 907 метров.",
      "longDescription": "Признанное одним из красивейших автомаршрутов Европы, кольцо Дурмитора ведёт из Жабляка через перевал Седло (1 907 м), каньон Сушицы, Пивское плато и Мала-Црна-Гору среди тихих альпийских пастбищ.",
      "location": "Перевал Седло и кольцо Дурмитора",
      "bestTimeToVisit": "С июня по октябрь после схода снега на перевале",
      "insiderTip": "Езжайте по часовой стрелке через Трсу ради лучших ракурсов и обязательно заправьтесь перед выездом из Жабляка."
    },
    "zh": {
      "title": "杜米托尔环线与塞德洛垭口高山自驾",
      "shortDescription": "85 公里难忘高山风景环线，穿行海拔 1,907 米的险峻岩峰、翠绿峡谷与野花牧场。",
      "longDescription": "被公认为欧洲最壮丽自驾路线之一的杜米托尔环线，从扎布利亚克出发翻越 1,907 米的塞德洛垭口，下探苏希察大峡谷与皮瓦高原并绕经小黑山村。沿途羊群悠游，冰川雕琢的岩脊间唯有山风轻吟。",
      "location": "塞德洛垭口与杜米托尔环线",
      "bestTimeToVisit": "6 月至 10 月塞德洛垭口积雪消融后",
      "insiderTip": "从扎布利亚克经特尔萨顺时针驾驶，上坡视野最开阔；出发前务必在镇上加满油。"
    }
  },
  "me-durmitor-04": {
    "de": {
      "title": "Urwaldreservat Biogradska Gora",
      "shortDescription": "Wandeln Sie unter 500 Jahre alten Buchen und Tannen in einem der letzten drei Urwälder Europas rund um einen stillen smaragdgrünen Bergsee.",
      "longDescription": "Bereits 1878 unter königlichen Schutz gestellt, bewahrt Biogradska Gora bis zu 45 Meter hohe Baumriesen, moosbewachsenes Totholz und kristallklare Bergluft. Der Lehrpfad rund um den Biogradsko-See schenkt reines Waldbaden abseits der Küste.",
      "location": "Biogradska Gora, nördlich von Kolašin",
      "bestTimeToVisit": "Mai–Oktober; spektakuläre Herbstfärbung Mitte Oktober",
      "insiderTip": "Besuchen Sie den See im Herbst für leuchtende Buchenkronen oder im Sommer um 08:30 Uhr, wenn nur Vogelgesang zu hören ist."
    },
    "es": {
      "title": "Selva virgen del Parque Biogradska Gora",
      "shortDescription": "Camina bajo hayas y abetos de 500 años en uno de los tres últimos bosques primarios de Europa alrededor de un sereno lago esmeralda.",
      "longDescription": "Protegida desde 1878 por decreto real, Biogradska Gora preserva árboles monumentales de 45 metros, musgos y aire puro de montaña. La pasarela circular alrededor del lago Biogradsko regala un auténtico baño de bosque.",
      "location": "Biogradska Gora, norte de Kolašin",
      "bestTimeToVisit": "Mayo–octubre; follaje dorado extraordinario a mediados de octubre",
      "insiderTip": "Acude en otoño para los reflejos dorados de las hayas o a las 08:30 en verano para escuchar únicamente el canto de las aves."
    },
    "hu": {
      "title": "Biogradska Gora őserdő rezervátum",
      "shortDescription": "Sétáljon 500 éves bükk- és fenyőóriások alatt Európa három utolsó őserdejének egyikében egy smaragdzöld hegyi tó körül.",
      "longDescription": "Az 1878 óta királyi rendelettel védett Biogradska Gora 45 méteres faóriásokat, mohás kidőlt fatörzseket és tiszta hegyi levegőt őriz. A Biogradsko-tó körüli pallóút valódi erdőfürdőt kínál.",
      "location": "Biogradska Gora, Kolašintól északra",
      "bestTimeToVisit": "Május–október; káprázatos őszi lombszínek október közepén",
      "insiderTip": "Látogasson el ősszel az aranyló bükkösökért, vagy nyáron 08:30-ra érkezve hallgassa a teljes madárdalos csendet."
    },
    "ru": {
      "title": "Реликтовый лес заповедника Биоградска-Гора",
      "shortDescription": "Окажитесь под 500-летними буками и пихтами в одном из трёх последних первобытных лесов Европы вокруг тихого изумрудного озера.",
      "longDescription": "Охраняемая с 1878 года королевским указом Биоградска-Гора сберегла 45-метровые деревья-гиганты, мшистый валежник и чистейший горный воздух. Кольцевая тропа вокруг Биоградского озера дарит настоящее лесное уединение.",
      "location": "Биоградска-Гора, севернее Колашина",
      "bestTimeToVisit": "Май–октябрь; золотая листва в середине октября особенно впечатляет",
      "insiderTip": "Приезжайте осенью ради огненных отражений буков или летом к 08:30, чтобы слышать только пение птиц."
    },
    "zh": {
      "title": "比奥格拉德斯卡山原始森林保护区",
      "shortDescription": "步入欧洲仅存三片原始温带森林之一，在五百年古山毛榉与冷杉林中环行翡翠山湖。",
      "longDescription": "自 1878 年王室敕令保护至今，比奥格拉德斯卡山保存着高达 45 米的参天古木、苔藓覆盖的倒木与清冽山风。沿比奥格拉德湖科普木栈道缓步环行，远离海岸喧嚣，沉浸纯净森林浴。",
      "location": "比奥格拉德斯卡山，科拉欣北部",
      "bestTimeToVisit": "5–10 月；10 月中旬金秋层林尤为惊艳",
      "insiderTip": "深秋来访可赏湖面映照的火红山毛榉树冠，夏季则建议 08:30 抵达，独享满林鸟鸣。"
    }
  },
  "me-durmitor-05": {
    "de": {
      "title": "Katun-Bergtafel & Kačamak-Mahl am Durmitor",
      "shortDescription": "Erleben Sie sommerliche Hirtengastfreundschaft auf einer Hochalm mit holzgekochtem Kačamak, gereiftem Skorup-Rahm und wildem Heidelbeersaft.",
      "longDescription": "Jeden Sommer ziehen Familien Nordmontenegros mit ihren Herden in hölzerne Almsiedlungen (Katuns). Am rustikalen Tisch erwarten Gäste kräftiger Kartoffel-Mais-Kačamak mit Berg-Skorup, Lammbraten und aromatischer Bergkräutertee.",
      "location": "Durmitor-Plateau & Sinjajevina-Katuns",
      "bestTimeToVisit": "Herzhaftes Mittagessen nach einer Morgenwanderung (12:30–16:00 Uhr)",
      "insiderTip": "Nehmen Sie Euro-Bargeld mit – authentische Katuns arbeiten ohne Kartenterminal – und fragen Sie in der Saison nach wilden Heidelbeeren."
    },
    "es": {
      "title": "Mesa pastoril en un katun de Durmitor y festín de kačamak",
      "shortDescription": "Vive la hospitalidad veraniega de los pastores en una pradera alpina con kačamak a la leña, crema skorup y zumo de arándanos silvestres.",
      "longDescription": "Cada verano, familias del norte montenegrino suben con el ganado a aldeas de madera llamadas katuns. Comparte una mesa generosa de kačamak de patata y maíz con crema skorup, cordero serrano e infusiones silvestres.",
      "location": "Meseta de Durmitor y katuns de Sinjajevina",
      "bestTimeToVisit": "Almuerzo reparador tras una caminata matinal (12:30–16:00)",
      "insiderTip": "Lleva efectivo en euros —los katuns más auténticos no tienen datáfono— y pide arándanos silvestres frescos en temporada."
    },
    "hu": {
      "title": "Durmitori katun hegyi asztal és kačamak-lakoma",
      "shortDescription": "Nyári pásztor-vendégszeretet havasi legelőn: fatüzelésen főtt kačamak, érlelt skorup tejszín és vadáfonyalé.",
      "longDescription": "Minden nyáron észak-montenegrói családok hajtják fel nyájaikat a fából épült nyári pásztorszállásokra (katun). A kiadós asztalon krumplis-kukoricás kačamak, hegyi bárány és vad gyógytea vár.",
      "location": "Durmitor-fennsík és Sinjajevina katunok",
      "bestTimeToVisit": "Kiadós ebéd reggeli túra után (12:30–16:00)",
      "insiderTip": "Vigyen euró készpénzt – a legtöbb hiteles katunban nincs kártyaterminál – és kérjen friss vadáfonyát szezonban."
    },
    "ru": {
      "title": "Высокогорный катун Дурмитора и традиционный качамак",
      "shortDescription": "Ощутите летнее гостеприимство пастухов на альпийском лугу с качамаком на дровах, выдержанным скорупом и соком дикой черники.",
      "longDescription": "Каждое лето семьи севера Черногории перегоняют стада в деревянные горные посёлки — катуны. За щедрым столом подают сытный качамак из картофеля и кукурузной муки со сливками скоруп, запечённого ягнёнка и чай из диких трав.",
      "location": "Плато Дурмитор и катуны Синяевины",
      "bestTimeToVisit": "Сытный обед после утренней прогулки (12:30–16:00)",
      "insiderTip": "Возьмите наличные евро — в подлинных катунах нет терминалов — и в сезон закажите свежую дикую чернику."
    },
    "zh": {
      "title": "杜米托尔高山牧场卡顿与卡恰马克盛宴",
      "shortDescription": "走进夏季高山牧民木屋营地，品尝柴火熬制卡恰马克、陈年牧场浓奶皮与野生蓝莓汁。",
      "longDescription": "每逢盛夏，黑山北部牧民便将牲畜赶上名为“卡顿”的高山木屋牧场。围坐质朴长桌，享用土豆玉米糊拌浓郁高原浓奶皮的卡恰马克、炭烤高山羊肉与野生草本山茶。",
      "location": "杜米托尔高原与锡尼亚耶维纳牧场",
      "bestTimeToVisit": "上午徒步后的丰盛午餐时段（12:30–16:00）",
      "insiderTip": "随身备好欧元现金，地道高山牧场多无刷卡设备；时令期间别错过新鲜采摘的野生越橘。"
    }
  },
  "me-skadar-01": {
    "de": {
      "title": "Pavlova Strana & Holzbootfahrt ab Rijeka Crnojevića",
      "shortDescription": "Fotografieren Sie Montenegros berühmte smaragdgrüne Flussschleife und gleiten Sie im Holzboot durch Seerosenfelder und unter alten Steinbrücken hindurch.",
      "longDescription": "Vom Aussichtspunkt Pavlova Strana windet sich der Fluss Crnojević in einem dramatischen Hufeisen um einen kiefernbewachsenen Karsthügel. Im verschlafenen Flussdorf des 19. Jahrhunderts beginnt eine stille Holzbootfahrt durch Seerosenteppiche Richtung Skutarisee.",
      "location": "Rijeka Crnojevića, Skutarisee",
      "bestTimeToVisit": "Früher Morgennebel oder goldene Nachmittagsspiegelung",
      "insiderTip": "Mieten Sie ein kleines Holzboot direkt an der alten Steinbrücke und bitten Sie den Bootsführer, in den Seerosenkanälen den Motor abzustellen."
    },
    "es": {
      "title": "Pavlova Strana y paseo en barca por Rijeka Crnojevića",
      "shortDescription": "Fotografía la célebre curva en herradura esmeralda de Montenegro y deslízate en barca de madera entre nenúfares y puentes de piedra.",
      "longDescription": "Desde el mirador de Pavlova Strana, el río Crnojević rodea una colina kárstica en una curva icónica. Desciende luego al tranquilo pueblo ribereño del siglo XIX para navegar despacio entre alfombras de nenúfares hacia el lago Skadar.",
      "location": "Rijeka Crnojevića, Lago Skadar",
      "bestTimeToVisit": "Niebla matinal temprana o reflejo dorado de última hora de la tarde",
      "insiderTip": "Contrata una pequeña barca de madera junto al puente de piedra y pide al patrón que apague el motor en los canales de nenúfares."
    },
    "hu": {
      "title": "Pavlova Strana és facsónakos hajózás Rijeka Crnojevićán",
      "shortDescription": "Fotózza le Montenegró jelképes smaragdzöld patkókanyarulatát, majd sikljon facsónakon tavirózsák és kőhidak között.",
      "longDescription": "A Pavlova Strana kilátóról a Crnojević folyó látványos patkóívben ölel körbe egy fenyős karsztdombot. Lent, a XIX. századi faluból lassú facsónakos út indul tavirózsaszőnyegeken át a Skadari-tó felé.",
      "location": "Rijeka Crnojevića, Skadari-tó",
      "bestTimeToVisit": "Kora reggeli pára vagy késő délutáni arany tükörkép",
      "insiderTip": "Béreljen kis facsónakot közvetlenül a kőhíd mólójánál, és kérje meg a csónakost, hogy állítsa le a motort a tavirózsás csatornákban."
    },
    "ru": {
      "title": "Павлова-Страна и прогулка на деревянной лодке по Риеке-Црноевича",
      "shortDescription": "Сфотографируйте знаменитую изумрудную подкову реки и скользите на деревянной лодке среди кувшинок и старых каменных мостов.",
      "longDescription": "Со смотровой Павлова-Страна река Црноевич изгибается эффектной подковой вокруг соснового карстового холма. Спустившись в тихую речную деревню XIX века, отправьтесь в неспешное плавание сквозь ковры кувшинок к Скадарскому озеру.",
      "location": "Риека-Црноевича, Скадарское озеро",
      "bestTimeToVisit": "Утренний туман или золотое отражение на закате",
      "insiderTip": "Возьмите небольшую деревянную лодку прямо у каменного моста и попросите лодочника заглушить мотор в протоках с кувшинками."
    },
    "zh": {
      "title": "帕夫洛瓦斯特拉纳河湾与茨尔诺耶维奇河木船游",
      "shortDescription": "先俯拍黑山标志性的翡翠马蹄形河湾，再乘木船穿行睡莲水道与古石桥之间。",
      "longDescription": "在帕夫洛瓦斯特拉纳观景台，茨尔诺耶维奇河绕着松林覆盖的喀斯特山丘弯出经典马蹄弧线，成就黑山内陆最动人的风景。下至静谧的十九世纪河畔古村，乘小木船穿过荷花丛驶向开阔斯库台湖。",
      "location": "茨尔诺耶维奇河，斯库台湖",
      "bestTimeToVisit": "清晨薄雾或傍晚金色倒影时分",
      "insiderTip": "直接在茨尔诺耶维奇河石桥码头雇一艘安静的小木船，并请船夫进入睡莲水道后熄火慢滑。"
    }
  },
  "me-skadar-02": {
    "de": {
      "title": "Familienweingüter für Vranac in der Crmnica",
      "shortDescription": "Verkosten Sie tiefroten autochthonen Vranac und frischen Krstač direkt bei Winzern in fünfter Generation oberhalb von Virpazar.",
      "longDescription": "Die sonnenverwöhnten Terrassenhügel der Crmnica sind die Urheimat der montenegrinischen Leittraube Vranac. In stillen Steindörfern wie Godinje, Limljani und Dupilo laden Familienweingüter zu entspannten Fasskellerproben mit geräuchertem Karpfen, Ziegenkäse und wilden Feigen ein.",
      "location": "Virpazar & Godinje, Crmnica",
      "bestTimeToVisit": "Nachmittagsverkostungen zwischen 14:00 und 18:00 Uhr",
      "insiderTip": "Buchen Sie einen lokalen Fahrer ab Virpazar oder Podgorica, damit alle gereiften Vranac und hausgemachte Loza unbeschwert genießen können."
    },
    "es": {
      "title": "Bodegas familiares de vino Vranac en Crmnica",
      "shortDescription": "Cata tintos rubí de uva autóctona Vranac y blancos Krstač directamente con viticultores de quinta generación sobre Virpazar.",
      "longDescription": "Las laderas soleadas de Crmnica son la cuna ancestral de la uva Vranac. En aldeas de piedra como Godinje, Limljani y Dupilo, bodegas familiares reciben sin prisas con carpa ahumada, queso de cabra e higos silvestres.",
      "location": "Virpazar y Godinje, Crmnica",
      "bestTimeToVisit": "Catas de tarde entre las 14:00 y las 18:00",
      "insiderTip": "Reserva un conductor local desde Virpazar o Podgorica para disfrutar del Vranac reserva y la loza casera con total tranquilidad."
    },
    "hu": {
      "title": "Crmnica családi Vranac borospincéi",
      "shortDescription": "Kóstoljon mély rubin őshonos Vranac és friss Krstač borokat ötödik generációs borászoknál Virpazar feletti kőfalvakban.",
      "longDescription": "Crmnica napsütötte teraszos dombjai a Vranac szőlő őshazája. Godinje, Limljani és Dupilo kőfalvaiban családi pincék kínálnak nyugodt kóstolókat füstölt ponttyal, kecskesajttal és vad fügével.",
      "location": "Virpazar és Godinje, Crmnica",
      "bestTimeToVisit": "Délutáni borkóstolók 14:00 és 18:00 között",
      "insiderTip": "Foglaljon helyi sofőrt Virpazarból vagy Podgoricából, hogy mindenki gondtalanul élvezhesse az érlelt Vranacot és a házi lozát."
    },
    "ru": {
      "title": "Семейные винодельни Вранаца в Црмнице",
      "shortDescription": "Попробуйте глубокий рубиновый автохтонный Вранац и свежий Крстач у виноделов пятого поколения в каменных сёлах над Вирпазаром.",
      "longDescription": "Солнечные террасы Црмницы — исконная родина главного черногорского сорта Вранац. В тихих сёлах Годинье, Лимляни и Дупило семейные хозяйства проводят неспешные дегустации с копчёным карпом, козьим сыром и диким инжиром.",
      "location": "Вирпазар и Годинье, Црмница",
      "bestTimeToVisit": "Дневные дегустации с 14:00 до 18:00",
      "insiderTip": "Закажите местного водителя из Вирпазара или Подгорицы, чтобы спокойно оценить выдержанный Вранац и домашнюю лозу."
    },
    "zh": {
      "title": "茨尔姆尼察家族精品弗拉纳茨酒窖",
      "shortDescription": "在维尔帕扎尔上方石村与第五代酿酒师面对面，品鉴宝石红本土弗拉纳茨与清爽克尔斯塔奇佳酿。",
      "longDescription": "阳光充沛的茨尔姆尼察梯田山坡，是黑山旗舰红葡萄品种弗拉纳茨的发源地。在戈迪涅、利姆利亚尼与杜皮洛等幽静石村，家族酒庄会在酒桶间呈上陈酿品鉴，佐以熏鲤鱼、山羊奶酪与野生无花果。",
      "location": "维尔帕扎尔与戈迪涅，茨尔姆尼察",
      "bestTimeToVisit": "14:00 至 18:00 午后品酒时段",
      "insiderTip": "从维尔帕扎尔或波德戈里察预约当地包车司机，让同行旅伴都能安心品尝陈年弗拉纳茨与自酿葡萄白兰地。"
    }
  },
  "me-skadar-03": {
    "de": {
      "title": "Pelikan- & Inselkloster-Bootsfahrt am Skutarisee",
      "shortDescription": "Erkunden Sie Europas größtes Süßwasser-Vogelschutzgebiet per Boot, vorbei an seltenen Krauskopfpelikanen und Inselklöstern des 14. Jahrhunderts.",
      "longDescription": "Zwischen Karstbuchten, Schilfgürteln und Felseninseln bietet der Skutarisee über 270 Vogelarten Lebensraum, darunter dem seltenen Krauskopfpelikan. Leise Boote gleiten vorbei an Fischreusen zu den jahrhundertealten Inselklöstern Kom und Beška.",
      "location": "Virpazar, Nationalpark Skutarisee",
      "bestTimeToVisit": "07:30–11:00 Uhr für aktive Vogelwelt und ruhiges Wasser",
      "insiderTip": "Bringen Sie ein Fernglas mit, starten Sie vor 09:00 Uhr und wählen Sie einen lizenzierten Öko-Skipper, der die Schutzzonen der Pelikane achtet."
    },
    "es": {
      "title": "Crucero de pelícanos y monasterios insulares en el Lago Skadar",
      "shortDescription": "Explora en barca la mayor reserva de aves de agua dulce de Europa entre pelícanos ceñudos y monasterios isleños del siglo XIV.",
      "longDescription": "Entre calas kársticas, juncales e islotes rocosos, el lago Skadar acoge más de 270 especies de aves, incluido el escaso pelícano ceñudo. Navega en silencio hasta los antiguos monasterios insulares de Kom y Beška.",
      "location": "Virpazar, Parque Nacional Lago Skadar",
      "bestTimeToVisit": "07:30–11:00 para mayor actividad de aves y agua en calma",
      "insiderTip": "Lleva prismáticos, zarpa de Virpazar antes de las 09:00 y elige un patrón ecológico con licencia que respete las zonas de cría."
    },
    "hu": {
      "title": "Skadari-tó pelikán- és szigetkolostor-hajózás",
      "shortDescription": "Fedezze fel csónakkal Európa egyik legnagyobb édesvízi madárrezervátumát borzas pelikánokkal és XIV. századi szigetkolostorokkal.",
      "longDescription": "Karsztöblök és nádasok között a Skadari-tó több mint 270 madárfajnak, köztük a ritka borzas pelikánnak nyújt otthont, miközben a csónak elvisz a Kom és Beška ősi kőkolostoraihoz.",
      "location": "Virpazar, Skadari-tó Nemzeti Park",
      "bestTimeToVisit": "07:30–11:00 között aktív madárvilágért és nyugodt vízért",
      "insiderTip": "Vigyen távcsövet, induljon Virpazarból 09:00 előtt, és válasszon engedéllyel rendelkező, pelikán-védőzónát tiszteletben tartó csónakost."
    },
    "ru": {
      "title": "Круиз к пеликанам и островным монастырям Скадарского озера",
      "shortDescription": "Исследуйте на лодке крупнейший пресноводный птичий заповедник Европы с кудрявыми пеликанами и монастырями XIV века.",
      "longDescription": "Среди карстовых заливов, тростников и скалистых островков Скадарского озера обитает свыше 270 видов птиц, включая редкого кудрявого пеликана. Тихие лодки ведут к старинным островным обителям Ком и Бешка.",
      "location": "Вирпазар, национальный парк Скадарское озеро",
      "bestTimeToVisit": "07:30–11:00 ради активности птиц и гладкой воды",
      "insiderTip": "Возьмите бинокль, отплывайте из Вирпазара до 09:00 и выбирайте лицензированного эко-капитана, соблюдающего дистанцию у гнездовий."
    },
    "zh": {
      "title": "斯库台湖鹈鹕观鸟与湖心修道院巡游",
      "shortDescription": "乘船探访欧洲最大淡水鸟类保护区，寻踪珍稀卷羽鹈鹕与十四世纪湖心孤岛修道院。",
      "longDescription": "斯库台湖汇聚喀斯特湖湾、芦苇湿地与清幽岩岛，栖息着包括珍稀卷羽鹈鹕在内的 270 余种鸟类。乘舟悄然掠过渔网，探访静立于湖心小岛上的科姆与贝什卡中世纪石砌修道院。",
      "location": "维尔帕扎尔，斯库台湖国家公园",
      "bestTimeToVisit": "07:30–11:00，鸟类活跃且湖面平滑如镜",
      "insiderTip": "携带望远镜并于 09:00 前从维尔帕扎尔出发，选择遵守鹈鹕筑巢缓冲距离的持证生态船长。"
    }
  },
  "me-skadar-04": {
    "de": {
      "title": "Weinprobe im unterirdischen Felsenkeller Šipčanik",
      "shortDescription": "Steigen Sie 30 Meter unter die Weinberge von Ćemovsko Polje in einen 356 Meter langen Felstunnel mit zwei Millionen Litern reifendem Wein hinab.",
      "longDescription": "In einen Kalksteinhügel am Rand von Podgorica geschlagen und umgeben von Europas größtem zusammenhängenden Weinberg, hält der Keller Šipčanik ganzjährig ideale 17–19 °C. Geführte Proben widmen sich gereiften Jahrgängen des Vranac Pro Corde.",
      "location": "Ćemovsko Polje, Podgorica",
      "bestTimeToVisit": "Ganzjährig; idealer Mittagsstopp an warmen Sommertagen",
      "insiderTip": "Reservieren Sie mindestens 24 Stunden im Voraus und wählen Sie die Archiv-Vranac-Verkostung mit lokalem Njeguši-Käse."
    },
    "es": {
      "title": "Cata en la bodega subterránea de Šipčanik",
      "shortDescription": "Desciende 30 metros bajo los viñedos de Ćemovsko a un túnel de piedra de 356 metros que guarda dos millones de litros de vino.",
      "longDescription": "Excavada en una colina caliza junto a Podgorica y rodeada por el mayor viñedo continuo de Europa, la bodega subterránea Šipčanik mantiene de forma natural 17–19 °C para catas verticales de Vranac Pro Corde.",
      "location": "Ćemovsko Polje, Podgorica",
      "bestTimeToVisit": "Todo el año; parada perfecta a mediodía en días cálidos de verano",
      "insiderTip": "Reserva tu cata guiada al menos 24 horas antes y opta por la selección de añadas de archivo con quesos de Njeguši."
    },
    "hu": {
      "title": "Šipčanik föld alatti sziklapince borkóstoló",
      "shortDescription": "Ereszkedjen 30 méterrel a Ćemovsko szőlőhegy alá egy 356 méteres kőalagútba, ahol kétmillió liter bor érlelődik.",
      "longDescription": "Podgorica szélén, Európa legnagyobb összefüggő szőlőültetvénye alatt a Šipčanik sziklapince természetes 17–19 °C-on őrzi a Vranac Pro Corde érlelt évjáratait vezetett kóstolókon.",
      "location": "Ćemovsko Polje, Podgorica",
      "bestTimeToVisit": "Egész évben; ideális déli megálló meleg nyári napokon",
      "insiderTip": "Foglaljon időpontot legalább 24 órával előre, és válassza az archív Vranac sort helyi njeguši sajtokkal."
    },
    "ru": {
      "title": "Дегустация в подземном винном погребе Шипчаник",
      "shortDescription": "Спуститесь на 30 метров под виноградники Чемовско-Поле в 356-метровый каменный тоннель с двумя миллионами литров вина.",
      "longDescription": "Вырубленный в известняковом холме близ Подгорицы посреди крупнейшего цельного виноградника Европы, погреб Шипчаник естественно сохраняет 17–19 °C для вертикальных дегустаций Вранац Про Корде.",
      "location": "Чемовско-Поле, Подгорица",
      "bestTimeToVisit": "Круглый год; идеальная дневная остановка в летнюю жару",
      "insiderTip": "Забронируйте дегустацию минимум за 24 часа и выберите линейку архивных Вранацев с сырами из Негушей."
    },
    "zh": {
      "title": "希普查尼克地下酒窖隧道品鉴",
      "shortDescription": "深入切莫夫斯科葡萄园地下 30 米，走进全长 356 米、珍藏两百万升陈酿的壮观岩石酒窖。",
      "longDescription": "希普查尼克地下酒窖凿于波德戈里察近郊石灰岩山体之内，四周环绕着欧洲最大单片葡萄园，常年自然维持 17–19°C 恒温。在震撼的岩石穹顶下，跟随品酒师纵览不同年份黑山弗拉纳茨佳酿。",
      "location": "切莫夫斯科原野，波德戈里察",
      "bestTimeToVisit": "全年皆宜，尤其适合夏日正午清凉停靠",
      "insiderTip": "至少提前 24 小时预约导览品鉴场次，并升级品尝搭配涅古什奶酪的典藏弗拉纳茨酒单。"
    }
  },
  "me-skadar-05": {
    "de": {
      "title": "Felsenkloster Ostrog & Bjelopavlići-Tal",
      "shortDescription": "Bestaunen Sie das strahlend weiße Kloster des 17. Jahrhunderts, hoch oben direkt in eine senkrechte Kalksteinwand über dem Zeta-Tal gemeißelt.",
      "longDescription": "Rund 900 Meter über der fruchtbaren Bjelopavlići-Ebene zwischen Podgorica und Nikšić scheint das Obere Kloster Ostrog unmittelbar aus dem lebenden Fels zu wachsen. Seine Höhlenkapellen, stillen Terrassen und Gärten empfangen Besucher aller Konfessionen.",
      "location": "Ostroška Greda, Zeta-Tal",
      "bestTimeToVisit": "Früher Werktagsmorgen (07:30–09:30 Uhr) für ruhige Einkehr",
      "insiderTip": "Kleiden Sie sich angemessen (bedeckte Schultern und Knie) und nutzen Sie nach Möglichkeit den schattigen Waldweg zwischen Unterem und Oberem Kloster."
    },
    "es": {
      "title": "Monasterio rupestre de Ostrog y valle de Bjelopavlići",
      "shortDescription": "Admira un luminoso monasterio blanco del siglo XVII excavado en lo alto de un acantilado vertical sobre el valle del Zeta.",
      "longDescription": "A 900 metros sobre la verde llanura de Bjelopavlići entre Podgorica y Nikšić, el Monasterio Superior de Ostrog parece esculpido en la propia roca viva. Sus capillas rupestres y terrazas serenas acogen a visitantes de todos los credos.",
      "location": "Ostroška Greda, Valle del Zeta",
      "bestTimeToVisit": "Mañanas tempranas entre semana (07:30–09:30) para mayor serenidad",
      "insiderTip": "Viste con recato (hombros y rodillas cubiertos) y valora subir por el sendero boscoso sombreado entre ambos monasterios."
    },
    "hu": {
      "title": "Ostrog sziklakolostor és Bjelopavlići-völgy",
      "shortDescription": "Csodálja meg a XVII. századi hófehér kolostort, amelyet függőleges mészkőfalba vájtak magasan a Zeta-völgy fölött.",
      "longDescription": "A Podgorica és Nikšić közötti zöld síkság fölött 900 méterrel emelkedő Felső-Ostrog mintha magából az élő sziklából nőne ki; barlangkápolnái és békés teraszai minden felekezet látogatóját szeretettel fogadják.",
      "location": "Ostroška Greda, Zeta-völgy",
      "bestTimeToVisit": "Hétköznap kora reggel (07:30–09:30) a nyugodt elmélyülésért",
      "insiderTip": "Öltözzön visszafogottan (fedett váll és térd), és fontolja meg az árnyas erdei gyalogösvényt az Alsó- és Felső-kolostor között."
    },
    "ru": {
      "title": "Скальный монастырь Острог и долина Белопавличи",
      "shortDescription": "Увидеть ослепительно белый монастырь XVII века, высеченный высоко в отвесной известняковой стене над долиной Зеты.",
      "longDescription": "Возвышаясь на 900 метров над зелёной равниной между Подгорицей и Никшичем, Верхний Острог словно вырос из живой скалы. Его пещерные часовни и тихие террасы открыты для путников любой веры.",
      "location": "Острошка-Греда, долина Зеты",
      "bestTimeToVisit": "Раннее утро в будни (07:30–09:30) ради тишины и покоя",
      "insiderTip": "Оденьтесь скромно (закрытые плечи и колени) и рассмотрите тенистую лесную тропу между Нижним и Верхним монастырём."
    },
    "zh": {
      "title": "奥斯特罗格绝壁修道院与别洛帕夫利奇谷地",
      "shortDescription": "仰望高嵌于垂直白色石灰岩峭壁中的十七世纪圣殿，俯瞰翠绿泽塔河谷。",
      "longDescription": "高出波德戈里察与尼克希奇之间翠绿谷地 900 米，上奥斯特罗格修道院宛若直接雕凿于活岩之上。这座向各界旅人敞开的圣地，以岩洞礼拜堂、开阔露台与清幽下修道院花园带来沉静动人的体验。",
      "location": "奥斯特罗什卡格雷达，泽塔河谷",
      "bestTimeToVisit": "工作日清晨（07:30–09:30），氛围最清幽庄严",
      "insiderTip": "请着装端庄（遮盖肩部与膝盖），不妨沿林荫山道从下修道院步行至上修道院。"
    }
  },
  "me-ulcinj-01": {
    "de": {
      "title": "Zitadelle Stari Bar, Aquädukt & 2.200 Jahre alter Olivenbaum",
      "shortDescription": "Durchstreifen Sie die eindrucksvollen Ruinen einer verlassenen Festungsstadt unter dem Berg Rumija und besuchen Sie einen der ältesten Olivenbäume des Mittelmeers.",
      "longDescription": "Auf einem steilen Felssporn oberhalb von Bar vereint Stari Bar illyrische Fundamente, venezianische Bastionen, osmanische Hamams und ein hohes Steinaquädukt zu einem offenen Geschichtslabyrinth. Ganz in der Nähe in Mirovica trägt der über zweitausend Jahre alte Olivenbaum noch immer Früchte.",
      "location": "Stari Bar & Mirovica, Küste von Bar",
      "bestTimeToVisit": "Morgens oder am späten Nachmittag mit Granatapfelsaft in der Basargasse",
      "insiderTip": "Halten Sie in der gepflasterten Gasse vor dem Tor von Stari Bar für frisch gepressten wilden Granatapfelsaft und warmen Burek."
    },
    "es": {
      "title": "Ciudadela de Stari Bar, acueducto y olivo de 2.200 años",
      "shortDescription": "Recorre las evocadoras ruinas de una ciudad amurallada bajo el monte Rumija junto a uno de los olivos vivos más antiguos del Mediterráneo.",
      "longDescription": "Sobre un espolón rocoso tierra adentro junto a Bar, Stari Bar entrelaza cimientos ilirios, bastiones venecianos, hamams otomanos y un alto acueducto de piedra. Cerca, en Mirovica, el Viejo Olivo supera los dos milenios y sigue dando fruto.",
      "location": "Stari Bar y Mirovica, Costa de Bar",
      "bestTimeToVisit": "Mañana o final de la tarde seguido de zumo de granada en la calle empedrada",
      "insiderTip": "Detente en la calle adoquinada hacia la puerta de Stari Bar para probar zumo recién exprimido de granada silvestre y burek caliente."
    },
    "hu": {
      "title": "Stari Bar fellegvára, vízvezetéke és 2200 éves olajfája",
      "shortDescription": "Barangoljon a Rumija-hegy alatti elhagyatott falakkal övezett város romjai között, majd látogassa meg a Földközi-tenger egyik legidősebb olajfáját.",
      "longDescription": "Bar fölött sziklagerincen magasodó Stari Bar illír alapokat, velencei bástyákat, oszmán fürdőket és kő vízvezetéket egyesít szabadtéri labirintusban, közelében pedig Mirovicában áll a több mint kétezer éves, ma is termő Öreg Olajfa.",
      "location": "Stari Bar és Mirovica, Bari partvidék",
      "bestTimeToVisit": "Reggel vagy késő délután friss gránátalmalével a bazárutcán",
      "insiderTip": "Álljon meg a Stari Bar kapujához vezető macskaköves utcán frissen facsart vad gránátalmalére és meleg burekre."
    },
    "ru": {
      "title": "Цитадель Старого Бара, акведук и 2200-летняя олива",
      "shortDescription": "Побродите по атмосферным руинам заброшенного города-крепости под горой Румия и увидьте одну из древнейших олив Средиземноморья.",
      "longDescription": "На крутом скальном отроге над Баром Старый Бар соединяет иллирийские фундаменты, венецианские бастионы, османские хамамы и высокий каменный акведук, а рядом в Мировице до сих пор плодоносит Старая олива возрастом свыше двух тысячелетий.",
      "location": "Старый Бар и Мировица, побережье Бара",
      "bestTimeToVisit": "Утром или ближе к вечеру со свежевыжатым гранатовым соком на базарной улочке",
      "insiderTip": "Остановитесь на мощёной улочке перед воротами Старого Бара ради сока дикого граната и тёплого бурека."
    },
    "zh": {
      "title": "旧巴尔古城遗址、古水渠与两千两百年古橄榄树",
      "shortDescription": "漫步鲁米亚山脚荒废石城遗址，并探访地中海最古老的活体橄榄树之一。",
      "longDescription": "旧巴尔依陡峭山脊而建，将伊利里亚石基、威尼斯堡垒、奥斯曼浴场与凌空古水渠融成一座露天历史迷宫。不远处的米罗维察矗立着树龄逾两千年、至今依然结果的传奇古橄榄树。",
      "location": "旧巴尔与米罗维察，巴尔海岸",
      "bestTimeToVisit": "上午或午后游览，随后在鹅卵石集市街喝一杯鲜榨石榴汁",
      "insiderTip": "行经通往旧巴尔城门的鹅卵石老街时，停步品尝现榨野生石榴汁与刚出炉的传统肉馅酥饼。"
    }
  },
  "me-ulcinj-02": {
    "de": {
      "title": "Altstadt-Zitadelle von Ulcinj & Meeresbastionen",
      "shortDescription": "Entdecken Sie eine 2.500 Jahre alte Meeresfestung voller adriatischer Seefahrtslegenden, warmer Steingassen und weiter Sonnenuntergänge.",
      "longDescription": "Hoch auf einem Felskap über der südlichen Adria verbindet die Altstadt von Ulcinj illyrisches Zyklopenmauerwerk, Balšić-Wachtürme und lebendige mediterrane Gastfreundschaft bis hinauf zur oberen Zitadellenterrasse.",
      "location": "Altstadt Ulcinj",
      "bestTimeToVisit": "17:30–20:30 Uhr, wenn der Kalkstein im Abendlicht bernsteinfarben leuchtet",
      "insiderTip": "Betreten Sie die Altstadt durch das obere Nordtor für einen leichten Spaziergang bergab bis zum türkischen Kaffee am Meer."
    },
    "es": {
      "title": "Ciudadela del casco antiguo de Ulcinj y murallas sobre el mar",
      "shortDescription": "Explora un promontorio fortificado con 2.500 años de leyendas marítimas, cálidas callejuelas de piedra y atardeceres despejados.",
      "longDescription": "Erigida sobre un dramático cabo del Adriático sur, la ciudad antigua de Ulcinj combina muros ciclópeos ilirios, torres Balšić y hospitalidad mediterránea hasta la terraza superior abierta a la brisa marina.",
      "location": "Casco Antiguo de Ulcinj",
      "bestTimeToVisit": "17:30–20:30 cuando la caliza adquiere tonos ámbar al atardecer",
      "insiderTip": "Entra por la puerta norte superior para bajar cómodamente por la ciudadela y terminar con un café turco frente al mar."
    },
    "hu": {
      "title": "Ulcinj óvárosi citadella és tengeri bástyák",
      "shortDescription": "Fedezze fel a 2500 éves tengeri erőd-fokot adriai legendákkal, meleg kőutcákkal és nyílt tengeri naplementékkel.",
      "longDescription": "A dél-adriai sziklafokon álló Ulcinj óvárosa illír falazatot, Balšić-tornyokat és élő mediterrán vendéglátást ötvöz a tengeri szellő járta felső citadellateraszig.",
      "location": "Ulcinj óváros",
      "bestTimeToVisit": "17:30–20:30 között, amikor a mészkő borostyánszínben izzik",
      "insiderTip": "Lépjen be a felső északi kapun kényelmes lefelé sétához, és zárja a tengerparton egy török kávéval."
    },
    "ru": {
      "title": "Старый город Улциня и приморские бастионы",
      "shortDescription": "Исследуйте 2500-летний мыс-крепость, полный морских легенд Адриатики, тёплых каменных улочек и широких закатов.",
      "longDescription": "Выстроенный прямо на скалистом мысе южной Адриатики, Старый город Улциня сочетает иллирийскую кладку, башни Балшичей и живое средиземноморское гостеприимство до самой верхней террасы над морем.",
      "location": "Старый город Улцинь",
      "bestTimeToVisit": "17:30–20:30, когда известняк цитадели светится янтарём на закате",
      "insiderTip": "Войдите через верхние северные ворота для лёгкой прогулки вниз по крепости к турецкому кофе у моря."
    },
    "zh": {
      "title": "乌尔齐尼古城堡与海崖城墙漫步",
      "shortDescription": "探访拥有两千五百年历史的海岬古堡，穿梭温暖石巷，收获无遮挡亚得里亚海落日。",
      "longDescription": "雄踞南部亚得里亚海壮观岬角之上的乌尔齐尼古城，融汇伊利里亚巨石墙基、巴尔希奇瞭望塔与浓郁地中海风情。沿蜿蜒石巷登上高处城堡露台，迎着温暖海风极目远眺。",
      "location": "乌尔齐尼古城",
      "bestTimeToVisit": "17:30–20:30，日落时分石灰岩城堡泛起琥珀光芒",
      "insiderTip": "由北部上城门进入可一路轻松下行穿城，最后在海边喝一杯香浓土耳其咖啡作结。"
    }
  },
  "me-ulcinj-03": {
    "de": {
      "title": "Fischessen in den Pfahlhäusern von Ada Bojana",
      "shortDescription": "Genießen Sie morgens gefangenen Wolfsbarsch und Oktopus direkt über dem smaragdgrünen Fluss Bojana, wo das Delta auf die Velika Plaža trifft.",
      "longDescription": "An Montenegros Südspitze säumen hölzerne Fischerhäuser auf Stelzen (Sojenice) die dreieckige Flussinsel Ada Bojana. Fischer holen bei Tagesanbruch die Netze ein und grillen Dorade, Kalmar und Meerbarbe über Holzglut, während die Sonne über der Mündung versinkt.",
      "location": "Ada Bojana, Ulcinj",
      "bestTimeToVisit": "Abendessen zum Sonnenuntergang ab 18:00 Uhr direkt auf der Flussterrasse",
      "insiderTip": "Fragen Sie die Küche nach dem tagesfrischen Fang vom Morgenboot statt nach der Standardkarte und bleiben Sie bis zum Sonnenuntergang."
    },
    "es": {
      "title": "Cocina marinera en las casas sobre pilotes de Ada Bojana",
      "shortDescription": "Saborea lubina y pulpo recién pescados sobre el esmeralda río Bojana donde el delta se encuentra con Velika Plaža.",
      "longDescription": "En el extremo sur de Montenegro, la isla triangular de Ada Bojana se bordea de cabañas pesqueras de madera sobre pilotes (sojenice). Los pescadores recogen sus redes al alba y asan doradas, calamares y salmonetes sobre brasas al caer el sol.",
      "location": "Ada Bojana, Ulcinj",
      "bestTimeToVisit": "Cena al atardecer desde las 18:00 en la terraza sobre el río",
      "insiderTip": "Pregunta en cocina qué trajo la barca de la mañana en lugar de pedir de carta fija y quédate hasta el resplandor dorado del ocaso."
    },
    "hu": {
      "title": "Ada Bojana cölöpházas halvacsora a folyó torkolatánál",
      "shortDescription": "Kóstoljon reggel fogott tengeri sügért és polipot közvetlenül a smaragdzöld Bojana folyó fölött, ahol a delta találkozik a Velika Plažával.",
      "longDescription": "Montenegró legdélibb csücskén fából épült cölöpházak (sojenice) szegélyezik Ada Bojana szigetét, ahol a helyi halászok parázson sütik a hajnali fogást aranyló folyóparti naplementében.",
      "location": "Ada Bojana, Ulcinj",
      "bestTimeToVisit": "Naplementés vacsora 18:00-tól közvetlenül a folyó fölötti teraszon",
      "insiderTip": "Érdeklődjön a konyhán a reggeli hajó friss fogásáról a fix étlap helyett, és maradjon naplementéig."
    },
    "ru": {
      "title": "Рыбный ужин в домах на сваях Ада-Бояна",
      "shortDescription": "Отведайте утреннего сибаса и осьминога прямо над изумрудной рекой Бояна там, где дельта сливается с Велика-Плажа.",
      "longDescription": "На самой южной оконечности Черногории треугольный речной остров Ада-Бояна усыпан деревянными рыбацкими домиками на сваях (соенице), где утренний улов дорады, кальмаров и барабульки готовят на углях под золотой закат.",
      "location": "Ада-Бояна, Улцинь",
      "bestTimeToVisit": "Ужин на закате с 18:00 прямо на речной террасе",
      "insiderTip": "Спросите на кухне об улове утренней лодки вместо стандартного меню и останьтесь до золотого заката над рекой."
    },
    "zh": {
      "title": "阿达博亚纳吊脚木屋河海鲜鱼餐桌",
      "shortDescription": "在翡翠博亚纳河入海口高脚木屋露台上，享用晨捕亚得里亚海鲈与炭烤章鱼。",
      "longDescription": "黑山最南端的三角河岛阿达博亚纳，沿岸林立着架设在水面之上的渔民木屋。当地渔民拂晓收网，将鲜鲷鱼、鱿鱼与红鲻鱼直接放在明火木炭上烤制，伴随落日金晖洒满河口。",
      "location": "阿达博亚纳，乌尔齐尼",
      "bestTimeToVisit": "18:00 起的临河木露台日落晚餐",
      "insiderTip": "与其照固定菜单点菜，不如直接询问厨房今晨渔船刚送来的海获，并留至日落感受金色河光。"
    }
  },
  "me-ulcinj-04": {
    "de": {
      "title": "Naturspaziergang zu den Flamingos der Saline Ulcinj",
      "shortDescription": "Spazieren oder radeln Sie über flache Salinendämme durch ein weitläufiges Küstenfeuchtgebiet, berühmt für rosa Flamingos und Zugvögel.",
      "longDescription": "Auf fast 15 Quadratkilometern hinter der Velika Plaža haben sich die historischen Salzbecken von Ulcinj zu einem der wichtigsten Vogelschutzgebiete des Mittelmeers entwickelt. Flache Erdwege führen vorbei an schimmernden Lagunen mit Flamingos und Pelikanen.",
      "location": "Naturpark Saline Ulcinj",
      "bestTimeToVisit": "07:00–10:00 Uhr oder 17:00–19:00 Uhr bei aktivem Vogelzug und weichem Licht",
      "insiderTip": "Nehmen Sie Fernglas, Sonnenhut und Wasser mit – auf den Dämmen gibt es kaum Schatten, und Flamingos sammeln sich oft in den südlichen Becken."
    },
    "es": {
      "title": "Paseo natural por las salinas de Ulcinj y sus flamencos",
      "shortDescription": "Camina o pedalea por diques llanos a través de un extenso humedal costero famoso por sus flamencos rosados y aves migratorias.",
      "longDescription": "Con casi 15 km² tras Velika Plaža, las históricas salinas de Ulcinj forman uno de los santuarios de aves más valiosos del Mediterráneo. Sus caminos llanos bordean lagunas espejo pobladas de flamencos y pelícanos.",
      "location": "Parque Natural Salinas de Ulcinj",
      "bestTimeToVisit": "07:00–10:00 o 17:00–19:00 con bandadas activas y luz suave",
      "insiderTip": "Lleva prismáticos, sombrero y agua: apenas hay sombra en los diques y los flamencos suelen reunirse en las balsas del sur."
    },
    "hu": {
      "title": "Ulcinji Sópárló flamingólakó természetjárás",
      "shortDescription": "Sétáljon vagy kerékpározzon sík töltéseken át a rózsaszín flamingóiról és vonuló vízimadarairól híres hatalmas tengerparti vizes élőhelyen.",
      "longDescription": "A Velika Plaža mögött közel 15 km²-en elterülő történelmi ulcinji sópárló a Földközi-tenger egyik legfontosabb madárrezervátumává vált, ahol csillogó lagúnák mentén flamingók és pelikánok láthatók.",
      "location": "Ulcinji Sópárló Natúrpark",
      "bestTimeToVisit": "07:00–10:00 vagy 17:00–19:00 aktív madárrajokhoz és lágy fényhez",
      "insiderTip": "Vigyen távcsövet, kalapot és vizet – a gátakon kevés az árnyék, a flamingók pedig gyakran a déli medencékben gyülekeznek."
    },
    "ru": {
      "title": "Природная прогулка к фламинго на солеварне Улциня",
      "shortDescription": "Пройдите пешком или проедьте на велосипеде по ровным дамбам прибрежного заповедника, знаменитого розовыми фламинго.",
      "longDescription": "Занимая почти 15 км² за пляжем Велика-Плажа, исторические соляные пруды Улциня превратились в важнейший орнитологический заказник Средиземноморья с зеркальными лагунами, фламинго и пеликанами.",
      "location": "Природный парк Солана Улцинь",
      "bestTimeToVisit": "07:00–10:00 или 17:00–19:00 при мягком свете и активных стаях",
      "insiderTip": "Возьмите бинокль, головной убор и воду: на дамбах почти нет тени, а фламинго чаще держатся в южных бассейнах."
    },
    "zh": {
      "title": "乌尔齐尼盐田火烈鸟湿地自然漫步",
      "shortDescription": "沿平坦盐池堤道骑行或漫步，探访以粉色火烈鸟与亚得里亚候鸟闻名的辽阔滨海湿地。",
      "longDescription": "毗邻大沙滩、占地近 15 平方公里的乌尔齐尼古老盐田，已蜕变为地中海最重要的鸟类庇护所之一。平坦开阔的土堤适合轻松徒步与骑行，一路掠过点缀着火烈鸟与鹈鹕的镜面盐湖。",
      "location": "乌尔齐尼盐田自然公园",
      "bestTimeToVisit": "07:00–10:00 或 17:00–19:00，鸟群活跃且光线柔和",
      "insiderTip": "盐田堤道几乎没有遮荫，请带好望远镜、遮阳帽与饮水；火烈鸟多聚集在南侧盐池。"
    }
  },
  "me-ulcinj-05": {
    "de": {
      "title": "Bucht Valdanos, uralter Olivenhain & Kiesstrand",
      "shortDescription": "Schwimmen Sie in kristallklarem, geschütztem türkisfarbenem Wasser, umrahmt von 18.000 jahrhundertealten Olivenbäumen in einer unverbauten Hufeisenbucht.",
      "longDescription": "Nordwestlich von Ulcinj hinter einem grünen Amphitheater knorriger Olivenbäume gelegen, zählt Valdanos zu den stillsten Naturbuchten der südlichen Adria – frei von Hotelbauten, voller Rosmarinduft und klarem Wasser.",
      "location": "Bucht Valdanos, Küste von Ulcinj",
      "bestTimeToVisit": "Morgendliches Schwimmen ab 09:00 Uhr vor der Nachmittagsbrise",
      "insiderTip": "Bringen Sie Badeschuhe für die glatten Kieselsteine mit und halten Sie an der Zufahrtsstraße für die skulpturalen alten Olivenstämme."
    },
    "es": {
      "title": "Cala de Valdanos, olivar milenario y bahía de guijarros",
      "shortDescription": "Báñate en aguas turquesas transparentes y resguardadas entre 18.000 olivos plateados centenarios en una bahía virgen.",
      "longDescription": "Al noroeste de Ulcinj, resguardada por un anfiteatro de olivos retorcidos y centenarios, Valdanos es una de las calas más serenas del Adriático sur: sin grandes hoteles, con aguas claras y aroma a romero silvestre.",
      "location": "Bahía de Valdanos, Costa de Ulcinj",
      "bestTimeToVisit": "Baño matinal desde las 09:00 antes de la brisa de la tarde",
      "insiderTip": "Lleva escarpines para los guijarros pulidos de la orilla y detente en la carretera de acceso para admirar los troncos milenarios."
    },
    "hu": {
      "title": "Valdanos-öböl ősi olajfaligete és kavicsos partja",
      "shortDescription": "Ússzon kristálytiszta, védett türkiz vízben 18 000 évszázados ezüstös olajfa ölelésében egy érintetlen patkóöbölben.",
      "longDescription": "Ulcinjtól északnyugatra, göcsörtös ősi olajfák zöld amfiteátruma mögött rejtőzik Valdanos, a déli Adria egyik legcsendesebb természetes öble szállodatornyok nélkül, rozmaringillattal.",
      "location": "Valdanos-öböl, Ulcinji partvidék",
      "bestTimeToVisit": "Reggeli fürdőzés 09:00-tól a délutáni tengeri szellő előtt",
      "insiderTip": "Vigyen vízicipőt a sima kavicsokhoz, és álljon meg a bekötőúton megcsodálni a szoborszerű ősi olajfatörzseket."
    },
    "ru": {
      "title": "Бухта Валданос, древняя оливковая роща и галечный залив",
      "shortDescription": "Искупайтесь в кристально чистой защищённой бирюзовой воде среди 18 000 вековых серебристых олив в нетронутой бухте.",
      "longDescription": "К северо-западу от Улциня за зелёным амфитеатром узловатых древних олив скрыта Валданос — одна из самых тихих природных бухт южной Адриатики без многоэтажных отелей, наполненная ароматом дикого розмарина.",
      "location": "Бухта Валданос, побережье Улциня",
      "bestTimeToVisit": "Утреннее купание с 09:00 до полуденного морского бриза",
      "insiderTip": "Возьмите акваобувь для гладкой округлой гальки и остановитесь вдоль подъездной дороги полюбоваться древними стволами олив."
    },
    "zh": {
      "title": "瓦尔达诺斯湾古橄榄林与砾石清海",
      "shortDescription": "在被一万八千棵百年银叶橄榄树环抱的原生马蹄形海湾中，畅游清澈碧绿海水。",
      "longDescription": "隐匿于乌尔齐尼西北古橄榄树山谷背后的瓦尔达诺斯，是南亚得里亚海最幽静的天然海湾之一。这里没有高层度假村，唯有澄澈翡翠海水与野生迷迭香、橄榄叶气息，尽显从容海岸疗愈之美。",
      "location": "瓦尔达诺斯湾，乌尔齐尼海岸",
      "bestTimeToVisit": "09:00 起趁午后海风未起前下水畅游",
      "insiderTip": "带一双涉水鞋应对光滑圆润的海湾砾石，沿进湾小路不妨驻足细赏苍劲雕塑般的古橄榄树干。"
    }
  }
}
$payload_3_me$::jsonb;
  v_target_ids CONSTANT TEXT[] := ARRAY['me-boka-01','me-boka-02','me-boka-03','me-boka-04','me-boka-05','me-budva-01','me-budva-02','me-budva-03','me-budva-04','me-budva-05','me-durmitor-01','me-durmitor-02','me-durmitor-03','me-durmitor-04','me-durmitor-05','me-lovcen-01','me-lovcen-02','me-lovcen-03','me-lovcen-04','me-lovcen-05','me-skadar-01','me-skadar-02','me-skadar-03','me-skadar-04','me-skadar-05','me-ulcinj-01','me-ulcinj-02','me-ulcinj-03','me-ulcinj-04','me-ulcinj-05']::TEXT[];
  v_null_country_ids TEXT[];
  v_missing_ids TEXT[];
  v_rec RECORD;
  v_row_tr_was_null BOOLEAN;
  v_orig_tr JSONB;
  v_new_tr JSONB;
  v_row_payload JSONB;
  v_locale TEXT;
  v_locale_payload JSONB;
  v_locale_existed BOOLEAN;
  v_orig_lang JSONB;
  v_lang JSONB;
  v_field TEXT;
  v_new_val TEXT;
  v_field_existed BOOLEAN;
  v_existing_type TEXT;
  v_should_write BOOLEAN;
  v_prev_val JSONB;
  v_rows_updated INTEGER := 0;
  v_fields_written INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(2026121512);

  SELECT ARRAY_AGG(r.source_id ORDER BY r.source_id) INTO v_null_country_ids
  FROM public.recommendations r
  WHERE r.source_id = ANY(v_target_ids) AND (r.country_code IS NULL OR BTRIM(r.country_code) = '');
  IF COALESCE(array_length(v_null_country_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION 'WAVE 3 BATCH % ABORTED: NULL/blank country_code on: %', v_batch_id, v_null_country_ids;
  END IF;

  SELECT ARRAY_AGG(tid ORDER BY tid) INTO v_missing_ids
  FROM unnest(v_target_ids) AS tid
  WHERE NOT EXISTS (
    SELECT 1 FROM public.recommendations r
    WHERE UPPER(BTRIM(r.country_code)) = v_cc AND r.is_published = TRUE AND r.source_id = tid
  );
  IF COALESCE(array_length(v_missing_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION 'WAVE 3 BATCH % ABORTED: Missing published % rows: %', v_batch_id, v_cc, v_missing_ids;
  END IF;

  FOR v_rec IN
    SELECT id, source_id, translations
    FROM public.recommendations
    WHERE UPPER(BTRIM(country_code)) = v_cc AND is_published = TRUE AND source_id = ANY(v_target_ids)
    ORDER BY source_id
    FOR UPDATE
  LOOP
    v_row_tr_was_null := (v_rec.translations IS NULL);
    IF NOT v_row_tr_was_null AND jsonb_typeof(v_rec.translations) <> 'object' THEN
      RAISE EXCEPTION 'WAVE 3 BATCH % ABORTED: Non-object translations on %', v_batch_id, v_rec.source_id;
    END IF;

    v_orig_tr := COALESCE(v_rec.translations, '{}'::jsonb);
    v_new_tr := v_orig_tr;
    v_row_payload := v_payload -> v_rec.source_id;

    FOR v_locale IN SELECT jsonb_object_keys(v_row_payload)
    LOOP
      v_locale_payload := v_row_payload -> v_locale;
      v_locale_existed := (v_orig_tr ? v_locale);
      IF v_locale_existed AND jsonb_typeof(v_orig_tr -> v_locale) <> 'object' THEN
        RAISE EXCEPTION 'WAVE 3 BATCH % ABORTED: Non-object translations->% on %', v_batch_id, v_locale, v_rec.source_id;
      END IF;

      v_orig_lang := CASE WHEN v_locale_existed THEN v_orig_tr -> v_locale ELSE '{}'::jsonb END;
      v_lang := CASE WHEN v_new_tr ? v_locale THEN v_new_tr -> v_locale ELSE '{}'::jsonb END;

      FOREACH v_field IN ARRAY ARRAY['title', 'shortDescription', 'longDescription', 'location', 'bestTimeToVisit', 'insiderTip']
      LOOP
        IF NOT (v_locale_payload ? v_field) THEN CONTINUE; END IF;
        v_new_val := v_locale_payload ->> v_field;
        IF BTRIM(COALESCE(v_new_val, '')) = '' THEN CONTINUE; END IF;

        v_field_existed := (v_orig_lang ? v_field);
        v_should_write := FALSE;
        v_prev_val := NULL;

        IF NOT v_field_existed THEN
          v_should_write := TRUE;
        ELSE
          v_existing_type := jsonb_typeof(v_orig_lang -> v_field);
          IF v_existing_type = 'null' THEN
            v_should_write := TRUE;
            v_prev_val := 'null'::jsonb;
          ELSIF v_existing_type = 'string' THEN
            IF BTRIM(v_orig_lang ->> v_field) = '' THEN
              v_should_write := TRUE;
              v_prev_val := v_orig_lang -> v_field;
            END IF;
          ELSE
            RAISE EXCEPTION 'WAVE 3 BATCH % ABORTED: Non-string leaf on % (%->% = %)', v_batch_id, v_rec.source_id, v_locale, v_field, v_existing_type;
          END IF;
        END IF;

        IF v_should_write THEN
          v_lang := jsonb_set(v_lang, ARRAY[v_field], to_jsonb(v_new_val), TRUE);
          INSERT INTO public.translation_backfill_wave3_sync_backup_20261215 (
            batch_id, target_table, target_row_id, country_code, locale, target_storage,
            field_path, operation_kind, row_translations_was_null, locale_existed_before,
            field_existed_before, previous_value, promoted_value
          ) VALUES (
            v_batch_id, 'recommendations', v_rec.source_id, v_cc, v_locale, 'jsonb',
            v_field, 'missing_fill', v_row_tr_was_null, v_locale_existed,
            v_field_existed, v_prev_val, v_new_val
          ) ON CONFLICT DO NOTHING;
          v_fields_written := v_fields_written + 1;
        END IF;
      END LOOP;

      IF v_lang IS DISTINCT FROM v_orig_lang THEN
        v_new_tr := jsonb_set(v_new_tr, ARRAY[v_locale], v_lang, TRUE);
      END IF;
    END LOOP;

    IF v_new_tr IS DISTINCT FROM v_orig_tr THEN
      UPDATE public.recommendations
      SET translations = v_new_tr
      WHERE id = v_rec.id AND UPPER(BTRIM(country_code)) = v_cc AND is_published = TRUE;
      v_rows_updated := v_rows_updated + 1;
    END IF;
  END LOOP;

  RAISE NOTICE 'IDEMO Wave 3 Batch % (%) complete: rows_updated=%, fields_written=%', v_batch_id, v_cc, v_rows_updated, v_fields_written;
END;
$wave3_3_me_forward$;

COMMIT;
