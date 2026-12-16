-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 3, BATCH 3-HR: CROATIA (HR) — 30 RECOMMENDATIONS (HU + DE/ES/RU/ZH MISSING FIELDS)
-- Migration: 20261215130000_translation_backfill_wave3_croatia.sql
--
-- Scope: 30 published explicit-HR recommendations (660 missing fields).
-- Safeguards:
--   - Atomic (BEGIN ... COMMIT), pg_advisory_xact_lock(2026121513).
--   - Shared private RLS-locked provenance table:
--       public.translation_backfill_wave3_sync_backup_20261215 (batch_id = '3-HR').
--   - Blank/null/missing-only: preserves ALL existing translations (titles, locations, HU Wave 1, SR/EN).
--   - Strict explicit country isolation: UPPER(BTRIM(country_code)) = 'HR' AND is_published = TRUE.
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

DO $wave3_3_hr_forward$
DECLARE
  v_batch_id CONSTANT TEXT := '3-HR';
  v_cc CONSTANT TEXT := 'HR';
  v_payload CONSTANT JSONB := $payload_3_hr$
{
  "hr-dubrovnik-01": {
    "hu": {
      "title": "Dubrovnik városfalai és a Lovrijenac-erőd hajnali körsétája",
      "shortDescription": "Két kilométeres mészkő várfalséta terrakotta háztetők és a nyílt Adria felett még a déli hőség előtt.",
      "longDescription": "A 12–17. század között a Raguzai Tengeri Köztársaság védelmére épült városfalak megszakítás nélkül ölelik körbe Dubrovnik történelmi magját. Nyitáskor belépve csendes márványutcácskák, az északi Minčeta-torony és a Lovrijenac-erődre nyíló tágas panoráma tárul fel.",
      "location": "Dubrovnik óvárosa",
      "bestTimeToVisit": "Pontosan 08:00-kor nyitáskor vagy naplemente előtt 90 perccel",
      "insiderTip": "A forgalmas Pile-kapu helyett a csendesebb Ploče-kapunál lépjen fel, és őrizze meg a jegyét, mert a Lovrijenac-erődbe is érvényes."
    },
    "de": {
      "shortDescription": "Ein zwei Kilometer langer Rundgang über Kalkstein-Wehrmauern mit Terrakottadächern und weitem Adriablick vor der Mittagshitze.",
      "longDescription": "Zwischen dem 12. und 17. Jahrhundert zum Schutz der Seerepublik Ragusa errichtet, umschließen Dubrovniks geschlossene Festungsmauern den historischen Kern vollständig. Ein Start zur Öffnungszeit zeigt stille Marmorgassen, den Minčeta-Turm im Norden und weite Blicke bis zur Festung Lovrijenac.",
      "bestTimeToVisit": "Pünktlich zur Öffnung um 08:00 Uhr oder 90 Minuten vor Sonnenuntergang",
      "insiderTip": "Beginnen Sie am ruhigeren Ploče-Tor statt am Pile-Tor und bewahren Sie Ihr Ticket auf – es gilt auch für die Festung Lovrijenac."
    },
    "es": {
      "shortDescription": "Un recorrido de dos kilómetros sobre murallas de piedra caliza rodeando tejados de terracota y horizontes abiertos del Adriático antes del calor del mediodía.",
      "longDescription": "Construidas entre los siglos XII y XVII para proteger la República Marítima de Ragusa, las fortificaciones continuas de Dubrovnik envuelven por completo el casco histórico. Entrar a primera hora revela callejuelas de mármol en calma, la torre Minčeta al norte y amplias vistas hacia el Fuerte Lovrijenac.",
      "bestTimeToVisit": "A las 08:00 en punto en la apertura o 90 minutos antes del atardecer",
      "insiderTip": "Empiece por la puerta Ploče, mucho más tranquila que la puerta Pile, y guarde su entrada: también incluye el Fuerte Lovrijenac."
    },
    "ru": {
      "shortDescription": "Двухкилометровая прогулка по известняковым крепостным стенам над терракотовыми крышами и открытой Адриатикой до полуденной жары.",
      "longDescription": "Возведённые в XII–XVII веках для защиты Морской республики Рагуза, сплошные каменные стены полностью опоясывают исторический центр Дубровника. Выход к самому открытию подарит тихие мраморные переулки, башню Минчета на севере и широкие виды на крепость Ловриенац.",
      "bestTimeToVisit": "Ровно к открытию в 08:00 или за 90 минут до заката",
      "insiderTip": "Заходите через более спокойные ворота Плоче вместо ворот Пиле и сохраните билет — он также даёт вход в крепость Ловриенац."
    },
    "zh": {
      "shortDescription": "赶在正午烈日之前，沿两公里石灰岩古城墙环行，饱览赤陶屋顶与开阔亚得里亚海天际线。",
      "longDescription": "杜布罗夫尼克连贯完整的石砌城墙建于十二至十七世纪，用以守护拉古萨海上共和国。开园第一时间入内，可见静谧的大理石小巷、北侧明切塔塔楼以及望向洛夫里耶纳茨堡垒的辽阔视野。",
      "bestTimeToVisit": "08:00 开门准时入场，或日落前 90 分钟",
      "insiderTip": "建议从更清静的普洛切门而非皮莱门登墙，并保留门票——可一并参观洛夫里耶纳茨堡垒。"
    }
  },
  "hr-dubrovnik-02": {
    "hu": {
      "title": "Lokrum-sziget bencés kertjei és a Holt-tenger lagúna",
      "shortDescription": "Autómentes ciprus- és botanikus szentély tízpercnyi fahajózásra Dubrovnik régi kikötőjétől.",
      "longDescription": "A dubrovniki parttól mindössze hatszáz méterre fekvő Lokrum 11. századi bencés kolostorkerengőt, Miksa főherceg által telepített egzotikus botanikus teraszokat, szabadon sétáló pávákat és a helyiek által Holt-tengernek nevezett türkiz sós lagúnát rejt.",
      "location": "Lokrum-sziget, Dubrovnik",
      "bestTimeToVisit": "Májustól októberig délelőtt az árnyas fenyőösvények és a tiszta fürdővíz miatt",
      "insiderTip": "Vigyen vízicipőt a déli part sima mészkő fürdőszikláihoz, és előre nézze meg az utolsó visszainduló hajó idejét."
    },
    "de": {
      "shortDescription": "Ein autofreies Zypressen- und Botanik-Refugium nur zehn Minuten per Holzboot vom Alten Hafen Dubrovniks entfernt.",
      "longDescription": "Nur sechshundert Meter vor Dubrovnik gelegen, bewahrt Lokrum einen Benediktinerkreuzgang aus dem 11. Jahrhundert, von Erzherzog Maximilian angelegte botanische Terrassen, frei laufende Pfauen und eine geschützte türkisfarbene Salzwasserlagune namens Totes Meer.",
      "bestTimeToVisit": "Mai bis Oktober am Vormittag für schattige Kiefernwege und klares Badewasser",
      "insiderTip": "Nehmen Sie Badeschuhe für die glatten Kalkstein-Badefelsen im Süden mit und prüfen Sie die letzte Rückfahrtzeit des Bootes."
    },
    "es": {
      "shortDescription": "Un santuario sin coches de cipreses y jardines botánicos a diez minutos en barco de madera desde el Puerto Viejo de Dubrovnik.",
      "longDescription": "A apenas seiscientos metros de la costa de Dubrovnik, Lokrum conserva un claustro benedictino del siglo XI, terrazas botánicas plantadas por el archiduque Maximiliano, pavos reales en libertad y una laguna salada turquesa conocida localmente como el Mar Muerto.",
      "bestTimeToVisit": "Mañanas de mayo a octubre para caminar bajo pinos sombreados y nadar en aguas claras",
      "insiderTip": "Lleve escarpines para las lisas rocas calizas de baño en la costa sur y compruebe el horario del último barco de regreso."
    },
    "ru": {
      "shortDescription": "Остров-заповедник без автомобилей с кипарисами и ботаническими террасами в десяти минутах на деревянном катере от Старого порта Дубровника.",
      "longDescription": "Всего в шестистах метрах от берега Дубровника Локрум хранит бенедиктинский клуатр XI века, экзотические ботанические сады эрцгерцога Максимилиана, свободно гуляющих павлинов и укромную бирюзовую солёную лагуну, известную как Мёртвое море.",
      "bestTimeToVisit": "Утренние часы с мая по октябрь ради тенистых сосновых троп и прозрачного моря",
      "insiderTip": "Возьмите аквашузы для гладких известняковых скал южного берега и заранее проверьте время последнего обратного катера."
    },
    "zh": {
      "shortDescription": "距杜布罗夫尼克老港仅十分钟木船航程的无车柏树与植物天堂。",
      "longDescription": "洛克鲁姆岛距杜布罗夫尼克海岸仅六百米，保存着十一世纪本笃会修道院回廊、马克西米利安大公营建的植物梯田、悠游孔雀以及当地人称作“死海”的碧绿内陆咸水湖。",
      "bestTimeToVisit": "5 月至 10 月上午，林荫清凉且海水澄澈",
      "insiderTip": "南岸光滑石灰岩戏水台建议穿涉水鞋，上岛后先留意末班返程游船时刻。"
    }
  },
  "hr-dubrovnik-03": {
    "hu": {
      "title": "Ston középkori sólepárlói és Mali Ston osztrigakóstoló hajón",
      "shortDescription": "Frissen kiemelt európai lapos osztriga közvetlenül a Mali Ston-öbölből, Európa legrégebbi működő tengeri sólepárlói mellett.",
      "longDescription": "Ahol a Pelješac-félsziget elkeskenyedik, a Raguzai Köztársaság 5,5 kilométeres kőfallal védte Ston 14. századi sólepárlóit. A gerinc túloldalán, a védett Mali Ston-öbölben helyi kagylótenyésztő családok emelik ki az Ostrea edulis osztrigát, és fahajón, citrommal és hűtött Pošip borral kínálják.",
      "location": "Ston és Mali Ston, Pelješac",
      "bestTimeToVisit": "Délelőtti hajós kóstolók; márciusban Szent József napja körül van az osztrigaszezon csúcsa",
      "insiderTip": "Kérje meg a hajóst, hogy a friss Mali Ston-i osztriga mellé helyi buzara-módra készült kagylót és száraz korčulai Pošipot is kínáljon."
    },
    "de": {
      "shortDescription": "Europäische Flachaustern frisch aus der Bucht von Mali Ston neben den ältesten noch betriebenen Meersalzpfannen Europas.",
      "longDescription": "An der schmalsten Stelle der Halbinsel Pelješac erbaute die Republik Ragusa 5,5 Kilometer lange Mauern zum Schutz der Salinen aus dem 14. Jahrhundert. In der geschützten Bucht von Mali Ston ziehen lokale Familien Ostrea-edulis-Austern direkt aus dem Wasser und öffnen sie an Bord mit Zitrone und gekühltem Pošip.",
      "bestTimeToVisit": "Bootsverkostungen am späten Vormittag; März rund um den Josefstag ist Austern-Hauptsaison",
      "insiderTip": "Bitten Sie Ihren Skipper, frische Austern aus Mali Ston mit Miesmuscheln nach Buzara-Art und trockenem Pošip aus Korčula zu kombinieren."
    },
    "es": {
      "shortDescription": "Ostras planas europeas recién sacadas de la bahía de Mali Ston junto a las salinas marinas activas más antiguas de Europa.",
      "longDescription": "Donde se estrecha la península de Pelješac, la República de Ragusa levantó murallas de 5,5 kilómetros para custodiar las salinas de Ston del siglo XIV. Al otro lado, en la resguardada bahía de Mali Ston, familias marisqueras recogen ostras Ostrea edulis y las abren a bordo con limón y Pošip bien frío.",
      "bestTimeToVisit": "Degustaciones en barco a media mañana; marzo, en torno a San José, es el pico de temporada de ostras",
      "insiderTip": "Pida a su patrón acompañar las ostras frescas de Mali Ston con mejillones a la buzara y una copa de Pošip seco de Korčula."
    },
    "ru": {
      "shortDescription": "Европейские плоские устрицы прямо из залива Мали-Стон рядом со старейшими действующими морскими солеварнями Европы.",
      "longDescription": "В самом узком месте полуострова Пельешац Республика Рагуза возвела 5,5-километровые стены для охраны солеварен Стона XIV века. По ту сторону гребня, в тихом заливе Мали-Стон, семейные фермы достают устриц Ostrea edulis прямо из воды и открывают на деревянной лодке с лимоном и охлаждённым Пошипом.",
      "bestTimeToVisit": "Лодочные дегустации в середине утра; март около Дня святого Иосифа — пик устричного сезона",
      "insiderTip": "Попросите шкипера дополнить свежих устриц из Мали-Стона местными мидиями бузара и бокалом сухого Пошипа с Корчулы."
    },
    "zh": {
      "shortDescription": "毗邻欧洲最古老在用海盐田，在马利斯通湾现捞现品欧洲扁生蚝。",
      "longDescription": "在佩列沙茨半岛最窄处，拉古萨共和国修筑了 5.5 公里长石墙守护十四世纪的斯通盐田。翻过山脊来到风平浪静的马利斯通湾，当地贝类家族直接从富含矿物质的海水中捞起扁生蚝，在木船上配柠檬与冰镇波希普白葡萄酒现开品尝。",
      "bestTimeToVisit": "上午中段乘船品鉴；三月圣若瑟节前后为生蚝最佳赏味季",
      "insiderTip": "可请船长将新鲜马利斯通生蚝与当地布扎拉风味青口及干型科尔丘拉波希普白葡萄酒一同搭配。"
    }
  },
  "hr-dubrovnik-04": {
    "hu": {
      "title": "Pelješac Dingač meredek szőlői és kőpincés borkóstoló",
      "shortDescription": "Privát pincekóstoló a tengerbe szakadó napfényes mészkőlejtőkön érlelt karakteres Plavac Mali vörösborokból.",
      "longDescription": "Horvátország első eredetvédett borvidéke, Dingač 45 fokos, délre néző karsztlejtőkön kapaszkodik, amelyet kézzel vájt hegyi alagúton át lehet megközelíteni. Potomje és Borje családi kőpincéiben gazdag Plavac Mali évjáratokat töltenek érlelt juhsajt és vadfűszeres olívaolaj mellé.",
      "location": "Dingač és Potomje, Pelješac-félsziget",
      "bestTimeToVisit": "Egész évben délutáni előre egyeztetett pincekóstolók; szeptemberben szüret idején",
      "insiderTip": "Foglaljon privát sofőrt, hogy mindenki nyugodtan kóstolhasson érett Dingač és Postup évjáratokat két családi pincészetben."
    },
    "de": {
      "shortDescription": "Private Kellerverkostung kräftiger Plavac-Mali-Rotweine von sonnenverwöhnten Kalkhängen steil über dem Meer.",
      "longDescription": "Als erste geschützte Weinlage Kroatiens klammert sich Dingač an 45 Grad steile Südhänge, erreichbar durch einen handgeschlagenen Bergtunnel. Familiengeführte Steinkeller in Potomje und Borje schenken tiefgründige Plavac-Mali-Jahrgänge zu gereiftem Inselschafskäse und Wildkräuter-Olivenöl aus.",
      "bestTimeToVisit": "Ganzjährig nachmittags nach Voranmeldung; besonders eindrucksvoll zur Weinlese im September",
      "insiderTip": "Buchen Sie einen privaten Fahrer, damit alle entspannt gereifte Dingač- und Postup-Jahrgänge in zwei Familienkellern verkosten können."
    },
    "es": {
      "shortDescription": "Cata privada en bodega de tintos intensos Plavac Mali cultivados en laderas calizas soleadas que caen directamente al mar.",
      "longDescription": "Primera denominación protegida de Croacia, Dingač se aferra a pendientes kársticas de 45 grados orientadas al sur a las que se accede por un túnel excavado a mano. Las bodegas familiares de piedra en Potomje y Borje sirven añadas estructuradas de Plavac Mali junto a queso curado de oveja isleña y aceite aromático.",
      "bestTimeToVisit": "Citas de cata por la tarde todo el año; septiembre durante la vendimia",
      "insiderTip": "Contrate un conductor privado para que todos puedan catar con tranquilidad añadas maduras de Dingač y Postup en dos bodegas familiares."
    },
    "ru": {
      "shortDescription": "Частная дегустация в каменном погребе насыщенных красных вин Плавац Мали с крутых солнечных известняковых склонов над морем.",
      "longDescription": "Первый защищённый винодельческий аппелласьон Хорватии, Дингач цепляется за 45-градусные южные карстовые склоны, куда ведёт пробитый вручную горный тоннель. Семейные погреба в Потомье и Борье подают выдержанные винтажи Плавац Мали с овечьим сыром и ароматным оливковым маслом.",
      "bestTimeToVisit": "Дневные дегустации по записи круглый год; сентябрь во время сбора винограда",
      "insiderTip": "Закажите частного водителя, чтобы все могли без забот оценить зрелые винтажи Дингача и Поступа в двух семейных винодельнях."
    },
    "zh": {
      "shortDescription": "走进佩列沙茨石砌酒窖，私享生长于临海陡峭石灰岩阳坡上的醇厚普拉瓦茨红葡萄酒。",
      "longDescription": "作为克罗地亚首个法定保护产区，丁加奇葡萄园紧贴 45 度面海喀斯特陡坡，经人工开凿山洞抵达。波托姆耶与博尔耶的家族石窖呈上层次饱满的普拉瓦茨佳酿，佐以陈年海岛羊奶酪与野香草橄榄油。",
      "bestTimeToVisit": "全年午后均可预约品鉴；9 月葡萄采收季氛围尤佳",
      "insiderTip": "安排当地包车司机，让同行旅伴都能在两家家族酒窖安心品鉴陈年丁加奇与波斯图普佳酿。"
    }
  },
  "hr-dubrovnik-05": {
    "hu": {
      "title": "Korčula óvárosának kőutcái és a Moreška örökségséta",
      "shortDescription": "Szélvédett halszálka-utcarendszerre épült velencei szigeterőd a Pelješac-csatorna felett.",
      "longDescription": "A középkori korčulai kőfaragók úgy tájolták a szűk márványutcákat, hogy beengedjék a hűsítő nyári misztrált, miközben megtörik a téli bórát. Sétáljon el a Szent Márk-székesegyház, a velencei bástyák és a közeli Lumbardából származó őshonos Grk bort kínáló vízparti borbárok mentén.",
      "location": "Korčula óvárosa, Dél-Dalmácia",
      "bestTimeToVisit": "Késő délutántól naplementéig; nyáron hétfő és csütörtök esténként a Moreška kardtánc idején",
      "insiderTip": "Foglalja le a gyors reggeli katamaránt Dubrovnikból, vagy keljen át 15 perc alatt a pelješaci Orebićből."
    },
    "de": {
      "shortDescription": "Eine befestigte venezianische Inselzitadelle im windgeschützten Fischgrätenmuster hoch über dem Kanal von Pelješac.",
      "longDescription": "Die mittelalterlichen Steinmetze Korčulas richteten die engen Marmorgassen so aus, dass kühlende sommerliche Maestral-Brisen durchströmen, während die kalte Winter-Bura abgewehrt wird. Entdecken Sie die Markuskathedrale, venezianische Bastionen und feine Weinbars mit lokalem Grk aus Lumbarda.",
      "bestTimeToVisit": "Später Nachmittag bis Sonnenuntergang; im Sommer montags und donnerstags abends zum Schwerttanz Moreška",
      "insiderTip": "Nehmen Sie den schnellen Morgenkatamaran ab Dubrovnik oder setzen Sie in 15 Minuten von Orebić auf Pelješac über."
    },
    "es": {
      "shortDescription": "Una ciudadela isleña veneciana amurallada con trazado en espina de pez contra el viento frente al canal de Pelješac.",
      "longDescription": "Los maestros canteros de la Korčula medieval orientaron sus estrechas calles de mármol para dejar pasar la fresca brisa estival del maestral y frenar la gélida bura invernal. Recorra la catedral de San Marcos, las murallas venecianas y vinotecas junto al mar con Grk autóctono de Lumbarda.",
      "bestTimeToVisit": "Final de la tarde hasta el atardecer; lunes y jueves por la noche en verano para la danza de espadas Moreška",
      "insiderTip": "Reserve el catamarán rápido matinal desde Dubrovnik o cruce en 15 minutos desde Orebić en Pelješac."
    },
    "ru": {
      "shortDescription": "Укреплённая венецианская островная цитадель с защищённой от ветров планировкой «ёлочкой» над Пельешацким каналом.",
      "longDescription": "Средневековые каменотёсы Корчулы проложили узкие мраморные улочки так, чтобы впускать прохладный летний мистраль и ослаблять порывистую зимнюю буру. Прогуляйтесь от собора Святого Марка вдоль венецианских бастионов к камерным винным барам с автохтонным сортом Грк из Лумбарды.",
      "bestTimeToVisit": "Ближе к закату; по понедельникам и четвергам летом вечером проходит танец с мечами Морешка",
      "insiderTip": "Бронируйте утренний скоростной катамаран из Дубровника или переправьтесь за 15 минут из Оребича на Пельешаце."
    },
    "zh": {
      "shortDescription": "俯瞰佩列沙茨海峡的威尼斯海岛古堡，巧借鱼骨街巷格局挡风纳凉。",
      "longDescription": "中世纪科尔丘拉石匠巧妙规划狭窄大理石街巷，既能引入夏日清凉西北风，又可抵御冬日凛冽东北风。漫步圣马可大教堂、威尼斯城墙与临水小酒馆，细品邻近伦巴达的本土格尔克白葡萄酒。",
      "bestTimeToVisit": "傍晚至日落时分；夏季周一与周四晚可赏莫雷什卡剑舞",
      "insiderTip": "可预订清晨从杜布罗夫尼克出发的快速客轮，或从佩列沙茨半岛的奥雷比奇乘渡轮 15 分钟登岛。"
    }
  },
  "hr-split-01": {
    "hu": {
      "title": "Diocletianus-palota alépítményei és a Peristil hajnali sétája",
      "shortDescription": "Lépjen be egy élő, 1700 éves római császári rezidenciába, ahol boltozott kőpincék és gránitszfinxek fonódnak össze a dalmát mindennapokkal.",
      "longDescription": "A Kr. u. 305-ben Diocletianus római császár nyugalmazott erődjeként épült palota eredeti falai ma is Split történelmi magját alkotják. Sétáljon le a nyáron hűs, télen védett boltozott alépítményekbe, majd másszon fel a Szent Dujmo-harangtoronyba az oszlopos Peristil fölé.",
      "location": "Split óvárosa",
      "bestTimeToVisit": "07:30–09:30 között a csoportok érkezése előtt, vagy hangulatos estéken egész évben",
      "insiderTip": "Először a császári alépítményeket (Podrumi) keresse fel: teljesen fedettek, pontosan tükrözik az eltűnt felső császári termek alaprajzát, és esős napokon is nyugodtak."
    },
    "de": {
      "shortDescription": "Treten Sie in eine lebendige 1.700 Jahre alte römische Kaiserresidenz ein, in der Gewölbekeller und Granitsphingen den Alltag prägen.",
      "longDescription": "Im Jahr 305 n. Chr. als Alterssitz Kaiser Diokletians erbaut, beherbergen die originalen Palastmauern bis heute Splits Altstadt. Steigen Sie in die eindrucksvoll erhaltenen Gewölbekeller hinab – im Sommer kühl, im Winter geschützt – und erklimmen Sie den Glockenturm von St. Domnius über dem Peristyl.",
      "bestTimeToVisit": "07:30–09:30 Uhr vor den Tagesausflüglern oder stimmungsvoll am Abend das ganze Jahr über",
      "insiderTip": "Besuchen Sie zuerst die Kaiserlichen Kellergewölbe (Podrumi) – sie spiegeln exakt den Grundriss der verschwundenen oberen Kaisergemächer wider und sind auch bei Regen ruhig."
    },
    "es": {
      "shortDescription": "Adéntrese en una residencia imperial romana viva de 1.700 años donde sótanos abovedados y esfinges de granito enmarcan la vida diaria dálmata.",
      "longDescription": "Construido en el año 305 d. C. como fortaleza de retiro del emperador Diocleciano, el centro histórico de Split sigue habitando los muros originales del palacio. Descienda a las bóvedas subterráneas perfectamente conservadas —frescas en verano y resguardadas en invierno— y suba al campanario de San Domnio sobre el Peristilo.",
      "bestTimeToVisit": "07:30–09:30 antes de los grupos de excursión, o al anochecer durante todo el año",
      "insiderTip": "Visite primero los subterráneos imperiales (Podrumi): están completamente cubiertos, reproducen el plano exacto de las estancias superiores desaparecidas y son serenos incluso con lluvia."
    },
    "ru": {
      "shortDescription": "Войдите в живую 1700-летнюю резиденцию римского императора, где сводчатые подвалы и гранитные сфинксы вплетены в повседневную жизнь Далмации.",
      "longDescription": "Построенный в 305 году н. э. как укреплённая резиденция императора Диоклетиана, исторический центр Сплита до сих пор живёт внутри подлинных дворцовых стен. Спуститесь в прекрасно сохранившиеся сводчатые подвалы — прохладные летом и укрытые зимой — и поднимитесь на колокольню Святого Дуйма над Перистилем.",
      "bestTimeToVisit": "07:30–09:30 до прибытия экскурсионных групп или атмосферным вечером круглый год",
      "insiderTip": "Начните с императорских подвалов (Подруми) — они полностью крытые, точно повторяют планировку утраченных верхних покоев и спокойны даже в дождь."
    },
    "zh": {
      "shortDescription": "步入拥有一千七百年历史的活态罗马皇帝行宫，感受穹顶石窖、花岗岩狮身人面像与达尔马提亚日常相融。",
      "longDescription": "建于公元 305 年作为罗马皇帝戴克里先退隐堡垒的斯普利特古城，至今仍生息于原始宫墙之内。先下探保存完好、冬暖夏凉的穹顶地下大厅，再登上列柱中庭上方的圣杜耶钟楼俯瞰全城。",
      "bestTimeToVisit": "07:30–09:30 避开一日游团队，或全年傍晚漫步",
      "insiderTip": "建议先参观地下宫殿厅堂：全室内且完整对应已消失的上层皇宫格局，雨天亦十分清幽。"
    }
  },
  "hr-split-02": {
    "hu": {
      "title": "Trogir UNESCO-székesegyházi kapuzata és velencei sétánya",
      "shortDescription": "Kompakt szigetváros román kori kőfaragásokkal, reneszánsz loggiákkal és a szárazfölddel híddal összekötött márványutcácskákkal.",
      "longDescription": "A dalmát szárazföld és Čiovo között megbúvó apró szigeten fekvő Trogir Európa egyik legszebb román–gótikus együttesét őrzi. Radovan mester 1240-es kapuzata a Szent Lőrinc-székesegyházon faragott udvarok útvesztőjéből vezet ki a Kamerlengo-erődig.",
      "location": "Trogir, Közép-Dalmácia",
      "bestTimeToVisit": "Reggeli fények Radovan kapuzatánál vagy aranyóra a tengerparti sétányon",
      "insiderTip": "Álljon meg egy hagyományos óvárosi cukrászdában a helyi trogiri rafioliért — évszázados recept szerinti mandulás félhold sütemény."
    },
    "de": {
      "shortDescription": "Ein kompaktes Inselstädtchen voller romanischer Steinmetzkunst, Renaissance-Loggien und ruhiger Marmorgassen.",
      "longDescription": "Auf einer kleinen Insel zwischen dem dalmatinischen Festland und Čiovo gelegen, bewahrt Trogir eines der schönsten romanisch-gotischen Ensembles Europas. Meister Radovans Portal von 1240 an der Laurentiuskathedrale bildet das Herz eines Labyrinths geschnitzter Innenhöfe bis zur Festung Kamerlengo.",
      "bestTimeToVisit": "Morgenlicht am Radovan-Portal oder goldene Stunde entlang der Uferpromenade",
      "insiderTip": "Kehren Sie in eine traditionelle Altstadt-Konditorei für Trogirski rafioli ein – mit Mandeln gefülltes Gebäck nach jahrhundertealtem Rezept."
    },
    "es": {
      "shortDescription": "Una compacta ciudad-isla de esculturas románicas, logias renacentistas y tranquilas callejuelas de mármol unida por puente a tierra firme.",
      "longDescription": "Asentada en un pequeño islote entre la Dalmacia continental y Čiovo, Trogir conserva uno de los conjuntos románico-góticos más refinados de Europa. El portal esculpido por el maestro Radovan en 1240 en la catedral de San Lorenzo da paso a patios labrados hasta la fortaleza Kamerlengo.",
      "bestTimeToVisit": "Luz de mañana sobre el Portal de Radovan o la hora dorada en el paseo marítimo",
      "insiderTip": "Deténgase en una pastelería tradicional del casco antiguo para probar los Trogirski rafioli, medias lunas rellenas de almendra con receta centenaria."
    },
    "ru": {
      "shortDescription": "Компактный город-остров с романской резьбой по камню, ренессансными лоджиями и тихими мраморными улочками у моста на материк.",
      "longDescription": "Расположенный на крошечном островке между материковой Далмацией и Чиово, Трогир бережёт один из лучших романо-готических ансамблей Европы. Портал мастера Радована 1240 года у собора Святого Лаврентия открывает лабиринт резных двориков вплоть до крепости Камерленго.",
      "bestTimeToVisit": "Утренний свет на портале Радована или золотой час на набережной",
      "insiderTip": "Загляните в традиционную кондитерскую Старого города за трогирскими рафиоли — миндальными полумесяцами по столетнему рецепту."
    },
    "zh": {
      "shortDescription": "以石桥连接陆地的精致袖珍岛城，汇聚罗马式石雕、文艺复兴凉廊与静谧大理石小巷。",
      "longDescription": "静卧于达尔马提亚大陆与契奥沃岛之间的小岛上，特罗吉尔保存着欧洲最精湛的罗马式与哥特式建筑群之一。拉多万大师 1240 年雕琢的圣劳伦斯大教堂正门，引领旅人穿过雕花庭院通向卡梅伦戈堡垒。",
      "bestTimeToVisit": "清晨柔光洒在拉多万门廊时，或傍晚滨海大道金色时刻",
      "insiderTip": "在古城传统甜品店歇脚品尝特罗吉尔杏仁弯月酥，沿用百年家传配方。"
    }
  },
  "hr-split-03": {
    "hu": {
      "title": "Hvar Fortica erődje és a Pakleni-szigetek fahajós öblei",
      "shortDescription": "Kapaszkodjon fel a reneszánsz Hvar fölé magasodó 16. századi bástyákhoz, majd hajózzon el privát csónakkal fenyőszegélyezte türkiz öblökbe.",
      "longDescription": "Vadrozmaringtól és agávétól illatos dombtetőn magasodik Hvar Fortica (Španjola) erődje, alatta a vörös tetős kikötővel és a Pakleni-szigetcsoport smaragd füzérével. Töltse a délutánt horgonyon a csendes Vlaka vagy Mlini öblökben, távol a strandklubok zajától.",
      "location": "Hvar városa és a Pakleni-szigetek",
      "bestTimeToVisit": "Májustól szeptemberig; délelőtti várséta után délutáni hajós öbölfürdőzés",
      "insiderTip": "Kerülje el a zsúfolt Carpe Diem bulistrandot, és kérje a helyi hajóst, hogy Palmižana botanikus öblébe vagy a nyugodt Ždrilcába vigye."
    },
    "de": {
      "shortDescription": "Steigen Sie über das Renaissance-Städtchen Hvar zu Bastionen aus dem 16. Jahrhundert auf und gleiten Sie per Boot in türkise Kiefernbuchten.",
      "longDescription": "Auf einem nach wildem Rosmarin und Agaven duftenden Hügel rahmt die Festung Fortica (Španjola) den rotgedeckten Hafen und die smaragdgrüne Inselkette der Pakleni-Inseln ein. Verbringen Sie den Nachmittag vor Anker in stillen Buchten wie Vlaka oder Mlini fernab von Strandclubs.",
      "bestTimeToVisit": "Mai bis September; morgendlicher Festungsaufstieg gefolgt von nachmittäglichen Bootsbuchten",
      "insiderTip": "Lassen Sie den lebhaften Partystrand bei Carpe Diem aus und bitten Sie Ihren Skipper um die botanische Bucht Palmižana oder das ruhige Ždrilca."
    },
    "es": {
      "shortDescription": "Suba sobre la renacentista ciudad de Hvar hasta murallas del siglo XVI y navegue después en barco privado hacia calas turquesas entre pinos.",
      "longDescription": "Coronando una colina perfumada de romero silvestre y ágave, la fortaleza Fortica (Španjola) de Hvar enmarca el puerto de tejados rojos y el collar esmeralda de las islas Pakleni. Pase la tarde fondeado en calas serenas como Vlaka o Mlini lejos del bullicio de los clubes de playa.",
      "bestTimeToVisit": "De mayo a septiembre; subida matinal a la fortaleza seguida de calas en barco por la tarde",
      "insiderTip": "Evite la concurrida playa de fiesta de Carpe Diem y pida a su patrón local la bahía botánica de Palmižana o la tranquila Ždrilca."
    },
    "ru": {
      "shortDescription": "Поднимитесь над ренессансным Хваром к бастионам XVI века, а затем отправьтесь на частной лодке в тихие бирюзовые бухты среди сосен.",
      "longDescription": "Венчающая холм с ароматом дикого розмарина и агавы крепость Фортика (Шпаньола) открывает вид на гавань с красными крышами и изумрудное ожерелье Паклинских островов. Проведите день на якоре в спокойных бухтах Влака или Млини вдали от шумных пляжных клубов.",
      "bestTimeToVisit": "Май — сентябрь; утренний подъём к крепости и дневная прогулка по бухтам на лодке",
      "insiderTip": "Минуйте многолюдный пляж Carpe Diem и попросите местного капитана отвезти вас в ботаническую бухту Палмижана или тихую Ждрилцу."
    },
    "zh": {
      "shortDescription": "登临文艺复兴古城赫瓦尔之上的十六世纪堡垒，午后乘私船滑入松林环抱的碧绿海湾。",
      "longDescription": "赫瓦尔的福尔蒂察堡垒雄踞于野生迷迭香与龙舌兰飘香的山坡上，将红瓦海港与如翡翠项链般铺展的帕克莱尼群岛尽收眼底。午后在弗拉卡或姆利尼等幽静海湾下锚，远离喧闹沙滩派对。",
      "bestTimeToVisit": "5 月至 9 月；上午登古堡，午后乘船探幽静海湾",
      "insiderTip": "避开拥挤的派对海滩，请当地船长带您前往帕尔米扎纳植物海湾或宁静的日德里尔察湾。"
    }
  },
  "hr-split-04": {
    "hu": {
      "title": "Brač Pučišća kőfaragó iskolája és Škrip olívaolaj-malma",
      "shortDescription": "Nézze meg, hogyan faragják kézzel a hófehér brači mészkövet a fiatal mesterek, majd kóstoljon hidegen sajtolt Oblica olívaolajat a sziget legrégebbi falujában.",
      "longDescription": "Brač ragyogó fehér mészkövéből épült évszázadokon át a Diocletianus-palota és számos európai középület. Pučišća működő kőfaragó iskolájában a tanulók ma is kézi vésővel formálják a követ, ahonnan festői hegyi út vezet Škrip 19. századi kő olívapréséhez.",
      "location": "Pučišća és Škrip, Brač-sziget",
      "bestTimeToVisit": "Hétköznap délelőtt tanév idején (szept.–jún.), Škrip malma pedig egész évben látogatható",
      "insiderTip": "Nyári iskolai szünetben előre érdeklődjön a pučišćai műhely nyitvatartásáról; Škrip családi olívaolaj-múzeuma egész évben tart kóstolókat."
    },
    "de": {
      "shortDescription": "Beobachten Sie junge Steinmetze beim Bearbeiten leuchtend weißen Brač-Kalksteins und kosten Sie kaltgepresstes Oblica-Olivenöl im ältesten Dorf der Insel.",
      "longDescription": "Der helle Kalkstein von Brač formte den Diokletianpalast und europäische Repräsentationsbauten über Jahrhunderte. In der aktiven Steinmetzschule von Pučišća arbeiten Schüler noch mit Handmeißeln, bevor eine panoramareiche Fahrt zur historischen Steinmühle des 19. Jahrhunderts in Škrip führt.",
      "bestTimeToVisit": "Werktags vormittags während der Schulzeit (Sept.–Juni) oder ganzjährig für die Mühle in Škrip",
      "insiderTip": "Erkundigen Sie sich in den Sommerferien vorab nach den Öffnungszeiten der Werkstatt in Pučišća; das Familien-Olivenölmuseum in Škrip bietet ganzjährig Verkostungen."
    },
    "es": {
      "shortDescription": "Observe a jóvenes artesanos tallar a mano la luminosa piedra blanca de Brač y pruebe aceite virgen de oliva Oblica en la aldea más antigua de la isla.",
      "longDescription": "La luminosa caliza blanca de Brač levantó el Palacio de Diocleciano y grandes edificios cívicos europeos durante siglos. En la escuela activa de cantería de Pučišća los aprendices siguen labrando la piedra a cincel antes de subir hacia la prensa de piedra del siglo XIX en Škrip.",
      "bestTimeToVisit": "Mañanas laborables durante el curso escolar (sep.–jun.) o todo el año en el molino de Škrip",
      "insiderTip": "Llame con antelación durante las vacaciones escolares de verano para confirmar horarios del taller en Pučišća; el museo familiar del aceite en Škrip abre todo el año con catas."
    },
    "ru": {
      "shortDescription": "Посмотрите, как молодые мастера вручную тешут сияющий белый камень Брача, и попробуйте свежее оливковое масло Облица в старейшей деревне острова.",
      "longDescription": "Светлый известняк Брача веками служил материалом для дворца Диоклетиана и знаковых зданий Европы. В действующей каменотёсной школе Пучишчи ученики до сих пор работают ручными резцами, а затем живописная дорога ведёт к каменному оливковому прессу XIX века в Шкрипе.",
      "bestTimeToVisit": "Будние утра в учебном году (сентябрь–июнь) или круглый год для мельницы в Шкрипе",
      "insiderTip": "Во время летних школьных каникул уточняйте часы работы мастерской в Пучишче заранее; семейный музей оливкового масла в Шкрипе открыт круглый год с дегустациями."
    },
    "zh": {
      "shortDescription": "观看年轻工匠手工雕琢莹白布拉奇石灰岩，并在岛上最古老山村品尝冷榨奥布利察橄榄油。",
      "longDescription": "布拉奇岛洁白温润的石灰岩数百年来筑就了戴克里先宫与众多欧洲地标。在普契什察的石雕学校里，学徒仍以手工铁凿打磨石料，随后沿风景山路前往什克里普的十九世纪石磨橄榄油坊。",
      "bestTimeToVisit": "学期内工作日清晨（9–6 月），什克里普橄榄油坊全年开放",
      "insiderTip": "暑期放假期间请提前致电确认普契什察工坊开放时间；什克里普家族橄榄油博物馆全年提供品鉴。"
    }
  },
  "hr-split-05": {
    "hu": {
      "title": "Vis-sziget Stiniva-öble és családi konoba peka-vacsora",
      "shortDescription": "Fedezze fel Horvátország legtávolabbi lakott adriai szigetét — nappal amfiteátrumszerű sziklaöblök, alkonyatkor parázs alatt sült polip peka a belső szőlők között.",
      "longDescription": "Évtizedekig elzárva a külföldi látogatók elől, Vis megőrizte nyugodt halászsziget-lelkét, a keskeny tengeri kapuval keretezett Stiniva-öblöt, valamint Plisko Polje rusztikus kőkonobáit, ahol polip vagy szigeti bárány sül három órán át vasharang alatt, szőlővenyige parazsában.",
      "location": "Vis-sziget és Komiža",
      "bestTimeToVisit": "Májustól októberig; rendelje meg előre a pekát délig egy nyugodt naplementés vacsorához",
      "insiderTip": "A pekát legalább 4–6 órával előre le kell foglalni — párosítsa Vis őshonos, üde fehér Vugava borával."
    },
    "de": {
      "shortDescription": "Entdecken Sie Kroatiens abgelegenste bewohnte Adriainsel – tagsüber Felsamphitheater am Meer, abends langsam geschmorte Oktopus-Peka in den Weinbergen.",
      "longDescription": "Jahrzehntelang für ausländische Besucher gesperrt, bewahrte Vis seine ruhige Fischerinselseele, Felsbuchten wie Stiniva hinter schmalen Meerestoren und steinerne Konobas in Plisko Polje, wo Oktopus oder Insellamm drei Stunden unter der Eisenglocke in Reben-Glut schmoren.",
      "bestTimeToVisit": "Mai bis Oktober; Peka bis Mittag für ein entspanntes Sonnenuntergangs-Abendessen vorbestellen",
      "insiderTip": "Peka muss mindestens 4 bis 6 Stunden im Voraus bestellt werden – dazu passt ideal der frische, einheimische Weißwein Vugava von Vis."
    },
    "es": {
      "shortDescription": "Descubra la isla habitada más lejana del Adriático croata: acantilados en anfiteatro de día y pulpo a la peka cocinado lentamente entre viñedos al anochecer.",
      "longDescription": "Cerrada a visitantes extranjeros durante décadas, Vis preservó su serena alma marinera, calas calizas como Stiniva tras estrechas puertas de mar y rústicas konobas de piedra en Plisko Polje donde el pulpo o el cordero se asan tres horas bajo una campana de hierro cubierta de brasas de vid.",
      "bestTimeToVisit": "De mayo a octubre; encargue la peka antes del mediodía para una cena pausada al atardecer",
      "insiderTip": "La peka debe reservarse al menos con 4 a 6 horas de antelación; marídela con el fresco vino blanco autóctono Vugava de Vis."
    },
    "ru": {
      "shortDescription": "Откройте самый дальний обитаемый остров хорватской Адриатики: амфитеатры морских скал днём и томлёный осьминог под пекой среди виноградников на закате.",
      "longDescription": "Десятилетиями закрытый для иностранных гостей, Вис сохранил неспешный уклад рыбацкого острова, скалистые бухты вроде Стинивы за узкими морскими воротами и каменные конобы в Плиско-Полье, где осьминог или ягнёнок три часа томятся под чугунным колпаком в углях виноградной лозы.",
      "bestTimeToVisit": "Май — октябрь; закажите пеку до полудня для неспешного ужина на закате",
      "insiderTip": "Пеку нужно бронировать минимум за 4–6 часов — сочетайте её со свежим местным белым вином Вугава с острова Вис."
    },
    "zh": {
      "shortDescription": "探访克罗地亚最远离陆地的有人居住海岛：白日赏剧场般海蚀峭壁，暮色在山谷葡萄园享用铁钟慢焖章鱼。",
      "longDescription": "曾对外封闭数十年的维斯岛完好保留着从容渔岛气韵、藏于窄海门后的斯蒂尼瓦石灰岩湾，以及普利斯科波列质朴石砌酒馆——章鱼或海岛羊肉埋于葡萄藤余烬铁钟下慢焖三小时。",
      "bestTimeToVisit": "5 月至 10 月；正午前预订铁钟焖烤晚餐，从容赏日落",
      "insiderTip": "传统铁钟焖烤须至少提前 4–6 小时预订，配一杯维斯岛本土清爽武加瓦白葡萄酒最为相宜。"
    }
  },
  "hr-istria-01": {
    "hu": {
      "title": "Rovinj Szent Eufémia-harangtornya és a Batana-kikötő sétája",
      "shortDescription": "Sétáljon fel pasztell velencei macskaköves utcákon a dombtető harangtornyához, majd figyelje az alkonyi kikötőben sikló lapos fenekű batana fahajókat.",
      "longDescription": "Az 1763-ban Isztriához csatolt egykori tengerparti sziget, Rovinj okker és terrakotta homlokzatai szorosan ölelik a Szent Eufémia barokk bazilikát. A kikötőnél az UNESCO által elismert Batana Ökomúzeum őrzi az évszázados fahajóépítést és a tengerész bitinada dalokat.",
      "location": "Rovinj óvárosa, Isztria",
      "bestTimeToVisit": "Késő délutáni aranyórától szürkületig a Grisia utcán és a vízparton",
      "insiderTip": "Lépjen le a fő mólóról a Szent Eufémia alatti csendes sziklateraszokra a zavartalan naplementéért és egy pohár hűtött isztriai Malvazijáért."
    },
    "de": {
      "shortDescription": "Schlendern Sie durch pastellfarbene venezianische Kopfsteinpflastergassen zum Kirchturm und beobachten Sie flache Batana-Holzboote im Abendlicht.",
      "longDescription": "Einst eine Küsteninsel, die 1763 mit Istrien verbunden wurde, staffelt Rovinj ocker- und terrakottafarbene Fassaden eng um die Barockbasilika St. Euphemia. Am Hafen hält das UNESCO-anerkannte Batana-Ökomuseum jahrhundertealten Holzbootsbau und maritime Bitinada-Gesänge lebendig.",
      "bestTimeToVisit": "Später Nachmittag zur goldenen Stunde bis in die Dämmerung entlang der Grisia und am Hafen",
      "insiderTip": "Verlassen Sie die Hauptmole für die ruhigen Felsterrassen unterhalb von St. Euphemia – ungestörter Sonnenuntergang mit gekühltem istrischem Malvazija."
    },
    "es": {
      "shortDescription": "Recorra callejuelas venecianas adoquinadas en tonos pastel hasta el campanario y contemple las barcas de madera batana deslizarse al anochecer.",
      "longDescription": "Antigua isla costera unida a Istria en 1763, Rovinj apila fachadas ocres y terracota en torno a la basílica barroca de Santa Eufemia. En el puerto, el Ecomuseo Batana, reconocido por la UNESCO, mantiene viva la carpintería naval tradicional y los cantos marineros bitinada.",
      "bestTimeToVisit": "Hora dorada de última hora de la tarde hasta el crepúsculo por la calle Grisia y el puerto",
      "insiderTip": "Apártese del muelle principal hacia las tranquilas terrazas rocosas bajo Santa Eufemia para ver el atardecer sin obstáculos con una copa de Malvazija fría."
    },
    "ru": {
      "shortDescription": "Пройдитесь по пастельным венецианским мощёным улочкам к колокольне на холме и полюбуйтесь плоскодонными деревянными лодками батана в вечерней гавани.",
      "longDescription": "Бывший прибрежный остров, соединённый с Истрией в 1763 году, Ровинь плотно выстраивает охристые и терракотовые фасады вокруг барочной базилики Святой Евфимии. У набережной экомузей «Батана» под эгидой ЮНЕСКО бережёт вековые традиции судостроения и рыбацких песен битинада.",
      "bestTimeToVisit": "Предзакатный золотой час до сумерек вдоль улицы Грисия и набережной",
      "insiderTip": "Сойдите с главного пирса на тихие скальные террасы под церковью Святой Евфимии ради открытого заката и бокала охлаждённой истрийской Мальвазии."
    },
    "zh": {
      "shortDescription": "穿行粉彩威尼斯鹅卵石巷登上山顶钟楼，黄昏在港畔静看平底木船巴塔纳轻滑海面。",
      "longDescription": "曾为近海孤岛、1763 年与伊斯特拉相连的罗维尼，将赭黄与赤陶立面层层叠筑在巴洛克圣尤菲米娅大教堂周围。港畔获联合国教科文组织认可的巴塔纳生态博物馆延续着百年木船技艺与水手歌谣。",
      "bestTimeToVisit": "傍晚金色时刻至暮色降临，漫步格里西亚街与海滨码头",
      "insiderTip": "离开主码头，走进圣尤菲米娅教堂下方宁静的临海岩台，配一杯冰镇伊斯特拉马尔瓦齐亚欣赏无遮挡日落。"
    }
  },
  "hr-istria-02": {
    "hu": {
      "title": "Pula római amfiteátruma és a Sergius-diadalív örökségséta",
      "shortDescription": "Álljon a világ egyik legépebben fennmaradt első századi római amfiteátrumában az adriai hajógyárak felett.",
      "longDescription": "Vespasianus császár idején fehér isztriai mészkőből emelt pulai ellipszis alakú Aréna ma is teljes külső árkádgyűrűjével áll. Kövesse a történelmi utcát az Arénától Augustus temploma és a Sergius-diadalív domborművei felé.",
      "location": "Pula, Dél-Isztria",
      "bestTimeToVisit": "Kora reggeli fényekben vagy nyár esti koncerteken a kőgyűrű falai között",
      "insiderTip": "Ne hagyja ki az Aréna padlója alatti boltozott föld alatti kiállítást, ahol ókori isztriai olívaolajos és boros amforákat őriznek."
    },
    "de": {
      "shortDescription": "Stehen Sie in einem der weltweit besterhaltenen römischen Amphitheater des ersten Jahrhunderts mit Blick auf die Werften der Adria.",
      "longDescription": "Unter Kaiser Vespasian aus weißem istrischem Kalkstein errichtet, besitzt Pulas elliptische Arena noch heute ihren vollständig geschlossenen äußeren Arkadenring. Folgen Sie der historischen Straße vorbei am Augustustempel bis zu den Reliefs des Sergierbogens.",
      "bestTimeToVisit": "Frühes Morgenlicht oder sommerliche Abendkonzerte im offenen Steinrund",
      "insiderTip": "Verpassen Sie nicht die unterirdische Gewölbeausstellung unter der Arena mit römischen Olivenöl- und Weinamphoren aus dem antiken Istrien."
    },
    "es": {
      "shortDescription": "Entre en uno de los anfiteatros romanos del siglo I mejor conservados del mundo, con vistas a los astilleros del Adriático.",
      "longDescription": "Erigida en piedra caliza blanca de Istria bajo el emperador Vespasiano, la elíptica Arena de Pula conserva íntegro su anillo exterior de arcadas. Siga el eje histórico desde la Arena pasando por el Templo de Augusto hasta los relieves del Arco de los Sergios.",
      "bestTimeToVisit": "Luz de primera hora de la mañana o conciertos estivales nocturnos dentro del anillo de piedra",
      "insiderTip": "No se pierda la exposición subterránea abovedada bajo la pista de la Arena, con ánforas romanas de aceite y vino de la antigua Istria."
    },
    "ru": {
      "shortDescription": "Окажитесь внутри одного из лучших сохранившихся римских амфитеатров I века в мире с видом на адриатические верфи.",
      "longDescription": "Построенная из белого истрийского известняка при императоре Веспасиане, эллиптическая Арена Пулы сохранила полное внешнее кольцо аркад. Пройдите по исторической улице от Арены мимо храма Августа к резным рельефам Триумфальной арки Сергиев.",
      "bestTimeToVisit": "Ранний утренний свет или летние вечерние концерты внутри каменного кольца",
      "insiderTip": "Не пропустите сводчатую подземную экспозицию под ареной с римскими амфорами для оливкового масла и вина античной Истрии."
    },
    "zh": {
      "shortDescription": "步入全球保存最完好的公元一世纪罗马圆形剧场之一，远眺亚得里亚海造船厂天际线。",
      "longDescription": "韦斯帕芗皇帝时期以伊斯特拉白石灰岩兴建的普拉椭圆形竞技场，至今仍保有完整外圈拱廊。沿历史古街由竞技场行经奥古斯都神庙与塞尔吉乌斯凯旋门浮雕。",
      "bestTimeToVisit": "清晨柔光时段，或夏季晚间于石砌剧场内聆听音乐会",
      "insiderTip": "别错过竞技场地面之下的穹顶地下展厅，陈列着古伊斯特拉罗马橄榄油与葡萄酒双耳陶罐。"
    }
  },
  "hr-istria-03": {
    "hu": {
      "title": "Motovuni erdei szarvasgombavadászat és dombtetői konoba-ebéd",
      "shortDescription": "Kövesse a helyi szarvasgombászokat és Lagotto kutyáikat a tölgyerdőben, majd kóstoljon friss isztriai szarvasgombával megszórt kézi fuži tésztát.",
      "longDescription": "A középkori fallal övezett Motovun alatt nyúlik el a Mirna folyó völgyének párás tölgyerdeje, Európa egyik legjobb fehér- és feketeszarvasgomba-élőhelye. A családi erdei séta után térjen fel a várfalakhoz friss szarvasgombás fužira és Teran borra.",
      "location": "Motovun és a Mirna-völgy, Isztria",
      "bestTimeToVisit": "Ősszel (okt.–nov.) az értékes fehér szarvasgombáért; fekete szarvasgombára egész évben indulnak séták",
      "insiderTip": "Viseljen vízálló túracipőt a nyirkos völgytalajra — a gyűjtő családja a séta után rendszerint friss szarvasgombás fritaját is felszolgál."
    },
    "de": {
      "shortDescription": "Begleiten Sie lokale Trüffelsucher und Lagotto-Hunde durch Eichenwälder und genießen Sie handgerollte Fuži-Pasta mit frischem istrischem Trüffel.",
      "longDescription": "Unterhalb des mittelalterlichen Bergstädtchens Motovun erstreckt sich der feuchte Eichenwald des Mirna-Tals, eines der bedeutendsten Habitate für weißen und schwarzen Trüffel in Europa. Nach der Suche warten oben auf den Mauern frische Trüffel-Fuži und Teran.",
      "bestTimeToVisit": "Herbst (Okt.–Nov.) für kostbare weiße Trüffel; schwarze Trüffelsuchen finden ganzjährig statt",
      "insiderTip": "Tragen Sie wasserdichte Wanderschuhe für den feuchten Talboden – die Familie Ihres Trüffelsuchers serviert oft direkt danach warme Trüffel-Fritaja."
    },
    "es": {
      "shortDescription": "Siga a buscadores locales y perros Lagotto por robledales húmedos y disfrute después de pasta fuži hecha a mano con trufa fresca de Istria.",
      "longDescription": "Bajo la villa medieval amurallada de Motovun se extiende el robledal húmedo del valle del río Mirna, uno de los grandes hábitats europeos de trufa blanca y negra. Tras la salida familiar al bosque, suba a las murallas para degustar fuži con trufa fresca y vino Teran.",
      "bestTimeToVisit": "Otoño (oct.–nov.) para la preciada trufa blanca; las búsquedas de trufa negra se realizan todo el año",
      "insiderTip": "Lleve calzado impermeable para el suelo húmedo del valle; la familia del recolector suele ofrecer una fritaja tibia de trufa justo al terminar."
    },
    "ru": {
      "shortDescription": "Отправляйтесь с местными трюфельщиками и собаками лаготто в дубовый лес, а затем попробуйте домашнюю пасту фужи со свежим истрийским трюфелем.",
      "longDescription": "У подножия средневекового Мотовуна раскинулась влажная дубрава долины реки Мирны — одно из главных в Европе мест произрастания белого и чёрного трюфеля. После семейной прогулки по лесу поднимитесь к крепостным стенам ради трюфельных фужи и вина Теран.",
      "bestTimeToVisit": "Осень (октябрь–ноябрь) ради ценного белого трюфеля; охота на чёрный трюфель идёт круглый год",
      "insiderTip": "Наденьте непромокаемую трекинговую обувь для влажного дна долины — семья охотника обычно подаёт тёплую трюфельную фритаю сразу после прогулки."
    },
    "zh": {
      "shortDescription": "跟随当地松露猎人与拉戈托猎犬穿行橡树林，随后享用现刨伊斯特拉松露的手工卷面。",
      "longDescription": "中世纪古城莫托文脚下的米尔纳河谷湿润橡木林，是欧洲享誉盛名的白松露与黑松露栖息地。跟随家族猎人结束林间寻宝后，登上山顶城墙品尝新鲜松露手工面与特兰红葡萄酒。",
      "bestTimeToVisit": "秋季（10–11 月）寻珍稀白松露；黑松露寻访全年皆可",
      "insiderTip": "谷底林地湿润建议穿防水徒步鞋，返程后猎人家族通常会端上热腾腾的松露煎蛋卷。"
    }
  },
  "hr-istria-04": {
    "hu": {
      "title": "Grožnjan dombtetői művészfalu és Malvazija borospincék",
      "shortDescription": "Fedezze fel a kamarazenével és kerámiaműhelyekkel teli kőgalériás utcácskákat, bujei Malvazija- és olívaolaj-kóstolóval összekötve.",
      "longDescription": "Az 1960-as években zenészek és festők által újjáélesztett dombtetői Grožnjan több mint húsz meghitt műtermet fogad be teraszos szőlők és olajfaligetek felett. Tíz percre, Buje és Momjan környékén családi pincészetek kínálnak üde, ásványos Malvaziját és illatos Momjani Muskotályt.",
      "location": "Grožnjan és a bujei dombok, Isztria",
      "bestTimeToVisit": "Tavasctól őszig a nyitott műtermekért; a borospincék egész évben fogadnak előre egyeztetett vendégeket",
      "insiderTip": "A borkóstoló mellé foglaljon időpontot egy dűlőszelektált isztriai olívamalomba is a bujei gerincen — Észak-Isztria a világ élvonalába tartozó olajokat készít."
    },
    "de": {
      "shortDescription": "Entdecken Sie steinerne Galeriegassen voller Kammermusik und Keramik, verbunden mit Malvazija- und Olivenölverkostungen auf den Hügeln von Buje.",
      "longDescription": "In den 1960er Jahren von Musikern und Malern wiederbelebt, beherbergt das Bergdorf Grožnjan über zwanzig kleine Ateliers über terrassierten Weinbergen und Olivenhainen. Nur zehn Minuten entfernt rund um Buje und Momjan schenken Familienweingüter mineralischen Malvazija und duftenden Momjan-Muskat aus.",
      "bestTimeToVisit": "Frühling bis Herbst für geöffnete Ateliers; Weingüter empfangen ganzjährig nach Vereinbarung",
      "insiderTip": "Kombinieren Sie Ihren Weingutbesuch mit einer Verkostung in einer sortenreinen istrischen Ölmühle am Höhenzug von Buje – Nordistrien zählt zur Weltspitze."
    },
    "es": {
      "shortDescription": "Explore callejuelas de piedra llenas de música de cámara y cerámica, combinadas con catas de Malvazija y aceite de oliva en las colinas de Buje.",
      "longDescription": "Revivido por músicos y pintores en los años sesenta, el pueblo elevado de Grožnjan acoge más de veinte talleres íntimos sobre viñedos en terrazas y olivares. A diez minutos, en torno a Buje y Momjan, bodegas familiares sirven Malvazija mineral y aromático Momjan Muškat.",
      "bestTimeToVisit": "De primavera a otoño para estudios abiertos; las bodegas reciben con cita todo el año",
      "insiderTip": "Reserve una cata en una almazara de finca única en la cresta de Buje junto a su visita vinícola: el norte de Istria elabora algunos de los aceites más premiados del mundo."
    },
    "ru": {
      "shortDescription": "Исследуйте каменные галерейные улочки, наполненные камерной музыкой и керамикой, дополнив день дегустацией Мальвазии и оливкового масла на холмах Буе.",
      "longDescription": "Возрождённый музыкантами и художниками в 1960-х годах, холмистый Грожнян объединяет более двадцати камерных мастерских над террасными виноградниками и оливковыми рощами. Всего в десяти минутах вокруг Буе и Момьяна семейные винодельни наливают минеральную Мальвазию и ароматный Момьянский мускат.",
      "bestTimeToVisit": "С весны до осени ради открытых мастерских; винодельни принимают по записи круглый год",
      "insiderTip": "Забронируйте дегустацию на семейной маслобойне на гряде Буе вместе с визитом на винодельню — Северная Истрия выпускает одни из лучших масел мира."
    },
    "zh": {
      "shortDescription": "漫步回荡室内乐与陶艺气息的石砌画廊小巷，串联布耶山坡精品马尔瓦齐亚与橄榄油品鉴。",
      "longDescription": "二十世纪六十年代由音乐家与画家重焕生机的山顶小村格罗日尼扬，汇聚二十余间俯瞰葡萄梯田与橄榄林的雅致画室。十分钟车程外的布耶与莫姆扬周边，家族酒庄呈上清爽矿物感马尔瓦齐亚与馥郁莫姆扬麝香酒。",
      "bestTimeToVisit": "春至秋画室敞开迎客；周边酒庄全年接受预约",
      "insiderTip": "在布耶山脊的酒庄行程旁顺道预约单一庄园橄榄油坊品鉴，北伊斯特拉出产全球顶尖水准的橄榄油。"
    }
  },
  "hr-istria-05": {
    "hu": {
      "title": "Brijuni Nemzeti Park tengerparti kerékpározás és római villa",
      "shortDescription": "Tekerjen csendes, fenyőárnyékos ösvényeken első századi római tengerparti romok, egy 1600 éves olajfa és nyílt parti rétek mellett.",
      "longDescription": "Fažanából tizenöt perces kompátkeléssel érhető el Veliki Brijun, az egykori állami üdülőként zárt tizennégy tagú szigetcsoport. Ma autók helyett kerékpárok siklanak a türkiz öblök, bizánci castrumfalak, dinoszaurusz-lábnyomok és a Verige-öböl tágas római villája között.",
      "location": "Fažana és Brijuni-szigetek, Isztria",
      "bestTimeToVisit": "Áprilistól októberig reggeli kompokkal a hűs tengerparti kerékpározáshoz",
      "insiderTip": "Béreljen kerékpárt rögtön a Veliki Brijun mólón a kisvonat helyett, így saját tempójában időzhet a Verige római öbölben."
    },
    "de": {
      "shortDescription": "Radeln Sie auf ruhigen, kiefernbeschatteten Wegen vorbei an römischen Küstenruinen aus dem 1. Jahrhundert, einem 1.600 Jahre alten Olivenbaum und weiten Wiesen.",
      "longDescription": "In fünfzehn Minuten setzt die Fähre von Fažana nach Veliki Brijun über, einst ein abgeschirmter mediterraner Staatsrückzugsort aus vierzehn Inseln. Heute ersetzen Fahrräder Autos entlang türkiser Buchten, byzantinischer Mauern, Dinosaurierspuren und der weiten römischen Villa Rustica in der Verige-Bucht.",
      "bestTimeToVisit": "April bis Oktober mit den Morgenfähren für kühles Küstenradeln",
      "insiderTip": "Leihen Sie direkt am Anleger von Veliki Brijun Fahrräder statt des Touristenzugs, um in der römischen Verige-Bucht ganz nach eigenem Tempo zu verweilen."
    },
    "es": {
      "shortDescription": "Pedalee por senderos tranquilos bajo pinos entre ruinas romanas costeras del siglo I, un olivo de 1.600 años y praderas abiertas.",
      "longDescription": "Un ferri de quince minutos desde Fažana alcanza Veliki Brijun, archipiélago de catorce islas antaño reservado como retiro estatal mediterráneo. Hoy las bicicletas sustituyen a los coches entre bahías turquesas, muros bizantinos, huellas de dinosaurios y la amplia Villa Rustica romana de la bahía de Verige.",
      "bestTimeToVisit": "Ferris matinales de abril a octubre para pedalear con temperatura suave",
      "insiderTip": "Alquile bicicletas nada más desembarcar en el muelle de Veliki Brijun en lugar del tren turístico para detenerse a su ritmo en la bahía romana de Verige."
    },
    "ru": {
      "shortDescription": "Прокатитесь на велосипеде по тихим сосновым аллеям мимо римских прибрежных руин I века, 1600-летнего оливкового дерева и приморских лугов.",
      "longDescription": "Пятнадцать минут на пароме от Фажаны — и вы на Велики-Бриюне, архипелаге из четырнадцати островов, некогда закрытом как средиземноморская государственная резиденция. Сегодня автомобили здесь уступили место велосипедам среди бирюзовых бухт, византийских стен, следов динозавров и римской виллы в бухте Вериге.",
      "bestTimeToVisit": "Утренние паромы с апреля по октябрь ради прохладной велопрогулки вдоль берега",
      "insiderTip": "Возьмите велосипеды сразу у причала Велики-Бриюна вместо туристического поезда, чтобы неспешно задержаться в римской бухте Вериге."
    },
    "zh": {
      "shortDescription": "骑行松荫静谧小道，串联公元一世纪罗马海滨遗址、一千六百年古橄榄树与开阔草甸。",
      "longDescription": "从法扎纳乘渡轮十五分钟即抵大布里俄尼岛，这片由十四座岛屿组成的群岛曾为地中海国宾静养地。如今单车取代汽车穿行于碧蓝海湾、拜占庭古堡墙、恐龙足迹与韦里盖湾宏阔罗马海滨别墅之间。",
      "bestTimeToVisit": "4 月至 10 月早班渡轮，气候凉爽最宜海岸骑行",
      "insiderTip": "上岛后直接在大布里俄尼码头租借自行车而非乘坐观光小火车，便于按自己节奏细逛韦里盖罗马湾。"
    }
  },
  "hr-zagreb-01": {
    "hu": {
      "title": "Zágráb Felsővárosa (Gornji Grad), Szent Márk-templom és Dolac piac",
      "shortDescription": "Sétáljon gázlámpás középkori utcácskákon, a Szent Márk-templom címeres tetőcserepei és a Jelačić tér feletti piros ernyős termelői piac között.",
      "longDescription": "Zágráb két történelmi dombja, Gradec és Kaptol közép-európai eleganciát őriz emberléptékű sétaútvonalon. Induljon a Dolac piac piros šestinei ernyői alól, utazzon fel a 66 méteres történelmi siklóval a Lotrščak-toronyhoz, majd sétáljon el a Kőkapu gyertyaszentélye mellett a Szent Márk térre.",
      "location": "Zágráb Felsőváros (Gornji Grad)",
      "bestTimeToVisit": "Délelőtt 08:30–11:30 között, amíg a Dolac piac nyüzsög, vagy alkonyatkor a gázlámpagyújtás idején",
      "insiderTip": "Időzítse sétáját pontosan 12:00-ra a Lotrščak-torony közelébe, hogy hallja a Grič-ágyú déli lövését — 1877 óta élő zágrábi hagyomány."
    },
    "de": {
      "shortDescription": "Spazieren Sie durch gasbeleuchtete mittelalterliche Gassen, vorbei am Wappendach der Markuskirche und dem Bauernmarkt mit roten Schirmen über dem Jelačić-Platz.",
      "longDescription": "Zagrebs historische Zwillingshügel Gradec und Kaptol bewahren mitteleuropäische Eleganz im intimen Spaziermaßstab. Starten Sie unter den roten Šestine-Schirmen des Dolac-Markts, fahren Sie mit der 66 Meter kurzen Standseilbahn zum Lotrščak-Turm und spazieren Sie durch das Steinerne Tor zum Markusplatz.",
      "bestTimeToVisit": "Morgens 08:30–11:30 Uhr zum lebendigen Dolac-Markt oder in der Dämmerung, wenn die Gaslaternen entzündet werden",
      "insiderTip": "Planen Sie Ihren Weg nahe dem Lotrščak-Turm genau für 12:00 Uhr, um den täglichen Mittagsschuss der Grič-Kanone zu hören – eine Tradition seit 1877."
    },
    "es": {
      "shortDescription": "Pasee por calles medievales iluminadas con faroles de gas, el tejado heráldico de San Marcos y el mercado de paraguas rojos sobre la plaza Ban Jelačić.",
      "longDescription": "Las colinas históricas gemelas de Gradec y Kaptol preservan la elegancia centroeuropea a escala peatonal. Comience bajo los icónicos paraguas rojos de Šestine en el mercado Dolac, suba en el histórico funicular de 66 metros a la torre Lotrščak y cruce la Puerta de Piedra hacia la plaza de San Marcos.",
      "bestTimeToVisit": "Mañanas de 08:30 a 11:30 con el bullicio de Dolac, o al anochecer cuando encienden las farolas de gas",
      "insiderTip": "Sitúese cerca de la torre Lotrščak exactamente a las 12:00 para escuchar el disparo del cañón de Grič, tradición diaria de Zagreb desde 1877."
    },
    "ru": {
      "shortDescription": "Прогуляйтесь по средневековым улочкам с газовыми фонарями, к гербовой черепичной крыше церкви Святого Марка и рынку с красными зонтами над площадью бана Елачича.",
      "longDescription": "Два исторических холма Загреба — Градец и Каптол — хранят центральноевропейскую элегантность в уютном пешем масштабе. Начните под красными шестинскими зонтами рынка Долац, поднимитесь на 66-метровом фуникулёре к башне Лотршчак и пройдите через Каменные ворота к площади Святого Марка.",
      "bestTimeToVisit": "Утром 08:30–11:30, пока кипит рынок Долац, или в сумерках во время зажигания газовых фонарей",
      "insiderTip": "Подойдите к башне Лотршчак ровно в 12:00, чтобы услышать полуденный выстрел пушки Грич — ежедневную традицию Загреба с 1877 года."
    },
    "zh": {
      "shortDescription": "漫步燃气灯照亮的中世纪古街、圣马可教堂纹章彩瓦屋顶与耶拉契奇广场上方红伞农贸市场。",
      "longDescription": "萨格勒布格拉代茨与卡普托尔双历史山丘以亲切步行尺度保存着中欧优雅气质。从多拉茨市场标志性红色谢斯蒂内阳伞起步，乘 66 米百年缆车登上洛特尔什恰克塔，再经石门烛光圣龛走向圣马可广场。",
      "bestTimeToVisit": "清晨 08:30–11:30 逛热闹多拉茨市场，或黄昏看点灯人点燃燃气路灯",
      "insiderTip": "12:00 整停步洛特尔什恰克塔旁聆听格里奇正午鸣炮——自 1877 年延续至今的城市日常仪式。"
    }
  },
  "hr-zagreb-02": {
    "hu": {
      "title": "Megszakadt Kapcsolatok Múzeuma és alsóvárosi kávéházi szertartás",
      "shortDescription": "Nemzetközileg elismert, mélyen emberi kortárs múzeum egy barokk palotában, utána Zágráb ráérős kávéházi teraszhagyománya.",
      "longDescription": "A Felsőváros barokk Kulmer-palotájában működő Megszakadt Kapcsolatok Múzeuma a világ minden tájáról érkezett személyes emlékeket és megható történeteket mutat be. Utána sétáljon le a Habsburg Zöld Patkó parkjaiba egy nyugodt eszpresszóra és süteményre egy klasszikus kávéházban.",
      "location": "Zágráb Felső- és Alsóváros",
      "bestTimeToVisit": "Egész évben; ideális esős délutánokra vagy élénk szombat délelőtti Špica kávékultúrához",
      "insiderTip": "A múzeum után szombat délelőtt sétáljon le a Bogovićeva és a Cvjetni tér felé, hogy átélje Zágráb kedvelt Špica közösségi szertartását."
    },
    "de": {
      "shortDescription": "Ein preisgekröntes, zutiefst menschliches Gegenwartsmuseum in einem Barockpalais, gefolgt von Zagrebs entspannter Kaffeehaustradition.",
      "longDescription": "Im barocken Kulmer-Palais der Oberstadt kuratiert das Museum der zerbrochenen Beziehungen persönliche Erinnerungsstücke und bewegende Geschichten aus aller Welt. Anschließend laden Zagrebs habsburgische Parks des Grünen Hufeisens zu Espresso und Kuchen in traditionsreichen Cafés.",
      "bestTimeToVisit": "Ganzjährig; ideal für regnerische Nachmittage oder die lebhafte samstägliche Špica-Kaffeekultur",
      "insiderTip": "Spazieren Sie nach dem Museum an einem Samstagvormittag hinunter zur Bogovićeva und zum Cvjetni Trg, um Zagrebs geliebtes Špica-Ritual zu erleben."
    },
    "es": {
      "shortDescription": "Un aclamado y profundamente humano museo contemporáneo en un palacio barroco, seguido del pausado ritual de café en terraza de Zagreb.",
      "longDescription": "Instalado en el palacio barroco Kulmer de la Ciudad Alta, el Museo de las Relaciones Rotas reúne objetos personales e historias conmovedoras donadas desde todo el mundo. Descienda después a los parques habsbúrgicos de la Herradura Verde para un café sin prisas y repostería clásica.",
      "bestTimeToVisit": "Todo el año; ideal para tardes lluviosas o los animados sábados por la mañana de la cultura Špica",
      "insiderTip": "Tras el museo, baje el sábado por la mañana hacia Bogovićeva y Cvjetni Trg para vivir el querido ritual social zagrebí de la Špica."
    },
    "ru": {
      "shortDescription": "Признанный, глубоко человечный современный музей в барочном дворце и неспешный ритуал загребского кофе на террасе.",
      "longDescription": "Размещённый в барочном дворце Кульмер в Верхнем городе, Музей разорванных отношений собирает личные реликвии и трогательные истории со всего мира. Спуститесь затем в парки габсбургской «Зелёной подковы» за неспешным эспрессо и пирожным в классической кофейне.",
      "bestTimeToVisit": "Круглый год; идеально для дождливого дня или оживлённой субботней утренней традиции «Шпица»",
      "insiderTip": "После музея в субботу утром спуститесь по Боговичевой к Цветной площади, чтобы прочувствовать любимый городской ритуал Шпица."
    },
    "zh": {
      "shortDescription": "探访坐落于巴洛克宫殿内、备受赞誉且直击人心的当代博物馆，再融入萨格勒布悠闲露台咖啡文化。",
      "longDescription": "藏身于上城巴洛克库尔梅尔宫的失恋博物馆，汇集来自全球捐赠的私人信物与动人故事。随后步入下城哈布斯堡“绿马蹄”公园带，在典雅维也纳风情老咖啡馆细品意式浓缩与蛋糕。",
      "bestTimeToVisit": "全年皆宜；尤其适合细雨午后或周六清晨热闹的“什皮察”咖啡时光",
      "insiderTip": "参观后若逢周六上午，不妨沿博戈维切瓦街步行至鲜花广场，亲历萨格勒布珍视的周末社交传统。"
    }
  },
  "hr-zagreb-03": {
    "hu": {
      "title": "Trakošćan tóparti kastély és a Zagorje dombtetői szőlői",
      "shortDescription": "Erdős tó vizében tükröződő mesebeli 13. századi dombtetői várkastély, házias zagorjei štruklival és üde fehérborokkal.",
      "longDescription": "Zágrábtól északra, hullámzó smaragd dombok felett magasodik Trakošćan kastélya eredeti arisztokrata szalonokkal, fegyvergyűjteménnyel és ötkilométeres tóparti erdei parkkal. Kapcsolja össze a látogatást egy hagyományos zagorjei dombvidéki birtokkal, ahol sült túrós štruklit kínálnak.",
      "location": "Trakošćan, Hrvatsko Zagorje",
      "bestTimeToVisit": "Egész évben; aranyló őszi lombkorona és tiszta tavaszi reggelek különösen fotogének",
      "insiderTip": "Először tegye meg az árnyas tóparti körsétát a klasszikus vízben tükröződő kastélyképért, majd lépjen be a Drašković család termeibe."
    },
    "de": {
      "shortDescription": "Ein märchenhaftes Bergschloss des 13. Jahrhunderts, das sich im Waldsee spiegelt, kombiniert mit rustikalen Zagorje-Štrukli und frischen Weißweinen.",
      "longDescription": "Über sanften smaragdgrünen Hügeln nördlich von Zagreb bewahrt Schloss Trakošćan originale Adelssalons, eine historische Waffensammlung und einen fünf Kilometer langen See-Waldpark. Verbinden Sie den Besuch mit einem Landgut im Zagorje für überbackene Käse-Štrukli.",
      "bestTimeToVisit": "Ganzjährig; goldenes Herbstlaub und klare Frühlingsmorgen sind besonders fotogen",
      "insiderTip": "Gehen Sie zuerst die schattige Seerunde für die klassische gespiegelte Schlossansicht, bevor Sie die Säle der Familie Drašković besichtigen."
    },
    "es": {
      "shortDescription": "Un castillo de cuento del siglo XIII reflejado en un lago boscoso, acompañado de rústicos štrukli de Zagorje y vinos blancos frescos.",
      "longDescription": "Alzándose sobre suaves colinas esmeralda al norte de Zagreb, el castillo de Trakošćan conserva salones aristocráticos originales, colección de armería y un parque forestal lacustre de cinco kilómetros. Complete la visita en una finca de Zagorje con štrukli horneados de queso.",
      "bestTimeToVisit": "Todo el año; el follaje dorado de otoño y las mañanas frescas de primavera son especialmente fotogénicas",
      "insiderTip": "Recorra primero el sendero sombreado alrededor del lago para las vistas reflejadas del castillo antes de entrar en los salones de la familia Drašković."
    },
    "ru": {
      "shortDescription": "Сказочный замок XIII века на холме, отражающийся в лесном озере, в сочетании с домашними загорскими штруклями и свежими белыми винами.",
      "longDescription": "Возвышаясь над зелёными холмами к северу от Загреба, замок Тракошчан хранит подлинные аристократические салоны, оружейное собрание и пятикилометровый лесопарк вокруг озера. Дополните поездку визитом на загорскую усадьбу с запечёнными сырными штруклями.",
      "bestTimeToVisit": "Круглый год; золотая осенняя листва и ясные весенние утра особенно живописны",
      "insiderTip": "Сначала пройдите тенистую круговую тропу вокруг озера ради классических зеркальных отражений замка, а затем осмотрите залы семьи Драшкович."
    },
    "zh": {
      "shortDescription": "倒映于森林湖面的十三世纪童话山顶城堡，配以质朴扎戈列奶酪卷与清爽白葡萄酒。",
      "longDescription": "矗立于萨格勒布以北青翠丘陵之上的特拉科什钱城堡，完好保存贵族沙龙、兵器典藏与五公里环湖林园。将城堡游览与扎戈列山坡农庄的烤奶酪什特鲁克利和当地白酒完美衔接。",
      "bestTimeToVisit": "全年开放；金秋红叶与清朗春晨格外入画",
      "insiderTip": "先沿树荫环湖步道漫行，拍下经典城堡镜面倒影，再入内参观德拉什科维奇家族厅室。"
    }
  },
  "hr-zagreb-04": {
    "hu": {
      "title": "Samobor barokk főtere, krémese és a Plešivica pezsgőpincéi",
      "shortDescription": "Langyos vaníliakrémes kremšnita egy patakparti középkori kisvárosban, majd Horvátország legkiválóbb hagyományos érlelésű pezsgődombjai.",
      "longDescription": "Zágrábtól mindössze harminc percre nyugatra Samobor pasztell barokk homlokzatokkal, kézműves kristálycsiszolókkal és a főtérnél felszolgált langyos krémessel varázsol el. Tizenöt perccel feljebb Plešivica amfiteátrum-dombjain családi pincészetek kínálnak palackban érlelt pezsgőket és amforás borokat.",
      "location": "Samobor és a Plešivica borút",
      "bestTimeToVisit": "Egész évben délutáni kiruccanásra; a plešivicai pincekóstolókat 24 órával előre foglalja",
      "insiderTip": "Kóstoljon egy apró pohár helyi fűszeres bermet aperitifet Samoborban, mielőtt felindulna Plešivica domboldali pincéihez."
    },
    "de": {
      "shortDescription": "Warme Vanillecreme-Kremšnita in einem mittelalterlichen Bachstädtchen, gefolgt von Kroatiens führender Hügellandschaft für traditionellen Schaumwein.",
      "longDescription": "Nur dreißig Minuten westlich von Zagreb bezaubert Samobor mit pastellfarbenen Barockfassaden, Kristallschleifereien und ofenwarmer Kremšnita direkt am Hauptplatz. Fünfzehn Minuten weiter in den Hügeln von Plešivica – Kroatiens Champagne – schenken Familienweingüter flaschenvergorene Sekte und Amphorenweine aus.",
      "bestTimeToVisit": "Ganzjähriger Nachmittagsausflug; Weingutsbesuche in Plešivica 24 Stunden vorher anmelden",
      "insiderTip": "Probieren Sie in Samobor ein kleines Glas des örtlichen würzigen Bermet-Aperitifs, bevor es hinauf in die Hang-Keller von Plešivica geht."
    },
    "es": {
      "shortDescription": "Tibia kremšnita de crema de vainilla en una villa medieval junto al arroyo seguida por las mejores colinas de espumoso método tradicional de Croacia.",
      "longDescription": "A solo treinta minutos al oeste de Zagreb, Samobor seduce con fachadas barrocas pastel, talladores artesanales de cristal y kremšnita recién hecha en la plaza principal. Quince minutos hacia las colinas de Plešivica —la Champaña croata— bodegas familiares sirven espumosos de segunda fermentación en botella y vinos de ánfora.",
      "bestTimeToVisit": "Escapada de tarde todo el año; reserve las visitas a bodegas de Plešivica con 24 horas de antelación",
      "insiderTip": "Pruebe un vasito del aperitivo especiado local bermet en Samobor antes de subir a las bodegas de Plešivica."
    },
    "ru": {
      "shortDescription": "Тёплое ванильное пирожное кремшнита в средневековом городке у ручья и лучшие холмы Хорватии для игристых вин классического метода.",
      "longDescription": "Всего в тридцати минутах к западу от Загреба Самобор очаровывает пастельными барочными фасадами, мастерами хрусталя и тёплой кремшнитой прямо у главной площади. В пятнадцати минутах выше, на холмах Плешивицы — «хорватской Шампани», — семейные винодельни угощают бутылочными игристыми и янтарными винами из амфор.",
      "bestTimeToVisit": "Дневная поездка круглый год; визиты на винодельни Плешивицы бронируйте за 24 часа",
      "insiderTip": "Попробуйте в Самоборе небольшую рюмку местного пряного аперитива бермет перед поездкой в погреба Плешивицы."
    },
    "zh": {
      "shortDescription": "在溪畔中世纪小镇品尝温热香草卡仕达酥饼，随后探访克罗地亚首屈一指的传统法起泡酒丘陵。",
      "longDescription": "距萨格勒布以西仅半小时，萨莫博尔以粉彩巴洛克立面、手工水晶切割作坊与主广场新鲜出炉的温热奶油酥饼令人倾心。再驱车十五分钟驶入有“克罗地亚香槟区”之称的普莱希维察山丘，造访精品家族酒庄品鉴瓶中二次发酵起泡酒与陶罐橙酒。",
      "bestTimeToVisit": "全年午后短途皆宜；普莱希维察酒庄请提前 24 小时预约",
      "insiderTip": "离开萨莫博尔前往普莱希维察酒窖前，先小酌一小杯当地香料开胃酒贝尔梅特。"
    }
  },
  "hr-zagreb-05": {
    "hu": {
      "title": "Varasd barokk óvárosa és az Angyalok udvara séta",
      "shortDescription": "Horvátország egykori barokk fővárosa pasztell nemesi palotákkal, fehérre meszelt vizesárkos várral és virágos belső udvarokkal.",
      "longDescription": "A gyakran Kis Bécsnek nevezett Varasd Közép-Európa egyik legösszefüggőbb 18. századi barokk palota- és rokokó homlokzategyüttesét, valamint békés fehér vizesárkos várkastélyt őriz. Sétáljon a Stari Grad, a csendes ferences tér és a ciprusokkal szegélyezett varasdi temetőpark között.",
      "location": "Varasd óvárosa, Észak-Horvátország",
      "bestTimeToVisit": "Egész évben; szeptember végén rendezik a neves Varasdi Barokk Esték hangversenyeit",
      "insiderTip": "Kérjen frissen sült varaždinski klipičet (omlós helyi kiflit) egy reggeli pékségben a Korzón a Stari Grad múzeum előtt."
    },
    "de": {
      "shortDescription": "Kroatiens einstige Barockhauptstadt mit pastellfarbenen Adelspalais, weiß getünchter Wasserburg und stillen blumenreichen Innenhöfen.",
      "longDescription": "Oft als Klein-Wien bezeichnet, bewahrt Varaždin eines der geschlossensten Ensembles aus Barockpalais, Rokokofassaden und einer heiteren weißen Wasserburg des 18. Jahrhunderts. Schlendern Sie zwischen Stari Grad, dem Franziskanerplatz und dem zypressengesäumten Friedhofspark.",
      "bestTimeToVisit": "Ganzjährig; Ende September finden die renommierten Varaždiner Barockabende statt",
      "insiderTip": "Fragen Sie morgens in einer Bäckerei am Korzo nach frisch gebackenem Varaždinski klipič (blättriges Hörnchen), bevor Sie das Museum Stari Grad besuchen."
    },
    "es": {
      "shortDescription": "La antigua capital barroca de Croacia, llena de palacios nobiliarios en tonos pastel, una fortaleza blanca con foso y patios floridos.",
      "longDescription": "Conocida a menudo como la Pequeña Viena, Varaždin conserva uno de los conjuntos más cohesionados de palacios barrocos del siglo XVIII, fachadas rococó y una serena fortaleza encalada con foso. Pasee entre Stari Grad, la plaza franciscana y el cementerio-parque flanqueado por cipreses.",
      "bestTimeToVisit": "Todo el año; finales de septiembre celebra los prestigiosos Conciertos Barrocos de Varaždin",
      "insiderTip": "Pida un varaždinski klipič recién horneado (bollo hojaldrado local) en una panadería matinal del Korzo antes de visitar el museo Stari Grad."
    },
    "ru": {
      "shortDescription": "Бывшая барочная столица Хорватии с пастельными дворянскими дворцами, побелённой крепостью со рвом и тихими цветущими дворами.",
      "longDescription": "Часто называемый «Маленькой Веной», Вараждин сохранил один из самых цельных в Центральной Европе ансамблей барочных дворцов XVIII века, фасадов рококо и светлой крепости со рвом. Прогуляйтесь между Стари-Градом, тихой Францисканской площадью и парковым кладбищем среди кипарисов.",
      "bestTimeToVisit": "Круглый год; в конце сентября проходят знаменитые Вараждинские барочные вечера",
      "insiderTip": "Утром спросите в пекарне на Корзо свежеиспечённый вараждинский клипич (слоёный рогалик) перед походом в музей Стари-Града."
    },
    "zh": {
      "shortDescription": "克罗地亚昔日巴洛克故都，汇集粉彩贵族宫殿、白色护城河古堡与花木静谧的庭院。",
      "longDescription": "常被誉为“小维也纳”的瓦拉日丁保存着中欧最完整协调的十八世纪巴洛克宫殿、洛可可立面与素白护城河城堡群。悠闲漫步于老城堡、清幽方济各广场及柏树成荫的瓦拉日丁公墓园林之间。",
      "bestTimeToVisit": "全年皆宜；9 月下旬举办享誉盛名的瓦拉日丁巴洛克音乐节",
      "insiderTip": "参观老城堡博物馆前，先在科尔佐街清晨面包坊买一根刚出炉的当地酥脆牛角面包。"
    }
  },
  "hr-kvarner-01": {
    "hu": {
      "title": "Opatija osztrák–magyar Lungomare sétánya és a Villa Angiolina",
      "shortDescription": "Tizenkét kilométeres kő tengerparti sétány Habsburg századfordulós villák, kaméliakertek és a csillogó Kvarner-öböl mentén.",
      "longDescription": "Az 1840-es években a császári Osztrák Riviéra téli gyógyüdülőjeként kiépült Opatija a Villa Angiolina gondozott kaméliaparkjait ötvözi a Voloskótól Lovranig a sziklás tengerpartot követő kecses Lungomare sétánnyal.",
      "location": "Opatija, Kvarner-öböl",
      "bestTimeToVisit": "Egész évben; március–április kaméliavirágzása és az enyhe téli napfényes reggelek időtállóak",
      "insiderTip": "Sétáljon az északi Lungomare szakaszon Opatija Sirályos lány szobrától egészen Voloskóig egy halászhajók melletti ebédre."
    },
    "de": {
      "shortDescription": "Spazieren Sie auf der zwölf Kilometer langen Küstenpromenade zwischen Belle-Époque-Villen der Habsburgerzeit, Kameliengärten und glitzernder Kvarner-Bucht.",
      "longDescription": "In den 1840er Jahren als Winterkurort der österreichischen Riviera entstanden, verbindet Opatija gepflegte Kamelienparks rund um die Villa Angiolina mit dem eleganten Lungomare-Uferweg von Volosko bis Lovran.",
      "bestTimeToVisit": "Ganzjährig; Kamelienblüte im März–April und milde sonnige Wintermorgen sind zeitlos schön",
      "insiderTip": "Gehen Sie den nördlichen Abschnitt des Lungomare vom Mädchen mit der Möwe direkt nach Volosko zum Mittagessen neben den Fischerbooten."
    },
    "es": {
      "shortDescription": "Recorra un paseo marítimo de piedra de doce kilómetros bordeado de villas belle époque habsbúrgicas, jardines de camelias y la luminosa bahía de Kvarner.",
      "longDescription": "Desarrollada en la década de 1840 como balneario invernal de la Riviera Imperial Austriaca, Opatija une los cuidados parques de camelias de Villa Angiolina con el elegante sendero Lungomare que bordea el Adriático rocoso desde Volosko hasta Lovran.",
      "bestTimeToVisit": "Todo el año; la floración de camelias en marzo–abril y las mañanas soleadas de invierno suave son inolvidables",
      "insiderTip": "Recorra el tramo norte del Lungomare desde la Doncella con la Gaviota hasta Volosko para almorzar junto a las barcas de pesca."
    },
    "ru": {
      "shortDescription": "Двенадцатикилометровая каменная приморская набережная среди вилл эпохи габсбургской прекрасной эпохи, садов камелий и сияющего залива Кварнер.",
      "longDescription": "Созданная в 1840-х годах как зимний курорт Австрийской Ривьеры, Опатия объединяет ухоженные парки камелий вокруг виллы Анджолина с изящной тропой Лунгомаре, идущей вдоль скалистого берега Адриатики от Волоско до Ловрана.",
      "bestTimeToVisit": "Круглый год; цветение камелий в марте–апреле и мягкие солнечные зимние утра вне времени",
      "insiderTip": "Пройдите северный участок Лунгомаре от статуи Девушки с чайкой прямо до Волоско к обеду у рыбацких лодок."
    },
    "zh": {
      "shortDescription": "沿十二公里石砌海滨长廊漫步，串起哈布斯堡美好年代别墅、山茶花园与波光粼粼的克瓦内尔湾。",
      "longDescription": "始建于十九世纪四十年代作为奥地利里维埃拉冬日疗养胜地的奥帕蒂亚，将安焦利纳别墅修剪精致的山茶花公园与紧贴亚得里亚海岩岸、自沃洛斯科绵延至洛夫兰的优雅滨海步道融为一体。",
      "bestTimeToVisit": "全年皆宜；3–4 月山茶花季与温和晴朗的冬日清晨皆历久弥新",
      "insiderTip": "从奥帕蒂亚“海鸥少女”雕像沿北段海滨步道一路走向沃洛斯科，在渔船旁享用悠然午餐。"
    }
  },
  "hr-kvarner-02": {
    "hu": {
      "title": "Volosko halászkikötője és kvarneri scampi gasztronómia",
      "shortDescription": "Meghitt kő halászöböl Opatija mellett, amely Európa-szerte híres hideg vízi édes kvarneri scampijáról és kifinomult tengeri konyhájáról.",
      "longDescription": "A Lungomare kiindulópontjánál, patkó alakú kikötőben megbúvó Volosko viharvert halászbárkákat és Horvátország legelismertebb tengeri éttermeit ötvözi. A mély, hideg tenger alatti forrásokból fogott édes kvarneri scampi nyersen, roston vagy sáfrányos buzaraban ragyog.",
      "location": "Volosko, Opatija Riviéra",
      "bestTimeToVisit": "Egész évben ebédre vagy alkonyati vacsorára a mandrač kikötő mellett",
      "insiderTip": "Foglaljon előre vízparti asztalt, és kérjen kifejezetten frissen fogott kvarneri scampit (kvarnerski škampi) helyi krki Žlahtina borral."
    },
    "de": {
      "shortDescription": "Eine kleine steinerne Fischerbucht neben Opatija, europaweit berühmt für süße Kaltwasser-Kvarner-Scampi und feine Küstenküche.",
      "longDescription": "In einem hufeisenförmigen Hafen am Anfang des Lungomare vereint Volosko verwitterte Fischerboote mit einigen der angesehensten Fischrestaurants Kroatiens. Zarte Kvarner-Scampi aus kalten unterseeischen Quellen glänzen roh, gegrillt oder in Safran-Buzara.",
      "bestTimeToVisit": "Ganzjährig zum Mittagessen oder Abendessen in der Dämmerung am Mandrač-Hafen",
      "insiderTip": "Reservieren Sie vorab am Hafen und fragen Sie gezielt nach fangfrischen Kvarner-Scampi (kvarnerski škampi) mit lokalem Žlahtina von der Insel Krk."
    },
    "es": {
      "shortDescription": "Una íntima cala pesquera de piedra junto a Opatija célebre en toda Europa por sus dulces cigalas de aguas frías de Kvarner y su fina cocina marina.",
      "longDescription": "Resguardado en un puerto en herradura al inicio del Lungomare, Volosko combina barcas de pesca curtidas con algunos de los restaurantes marineros más respetados de Croacia. Las delicadas cigalas de Kvarner, capturadas junto a manantiales submarinos fríos, brillan crudas, a la brasa o en buzara de azafrán.",
      "bestTimeToVisit": "Almuerzo o cena al anochecer todo el año junto al puerto mandrač",
      "insiderTip": "Reserve mesa frente al puerto con antelación y pida específicamente cigalas vivas de Kvarner (kvarnerski škampi) con Žlahtina de la isla de Krk."
    },
    "ru": {
      "shortDescription": "Уютная каменная рыбацкая бухта рядом с Опатией, знаменитая на всю Европу сладкими холодноводными кварнерскими скампи и тонкой морской кухней.",
      "longDescription": "Спрятанная в подковообразной гавани у начала Лунгомаре, бухта Волоско соединяет старые рыбацкие баркасы с одними из лучших рыбных ресторанов Хорватии. Нежные кварнерские скампи из глубоких холодных подводных ключей подают сырыми, на гриле или в шафрановой бузаре.",
      "bestTimeToVisit": "Круглый год на обед или закатный ужин у гавани мандрач",
      "insiderTip": "Забронируйте столик у воды заранее и попросите именно живых кварнерских скампи (kvarnerski škampi) с местным вином Жлахтина с острова Крк."
    },
    "zh": {
      "shortDescription": "毗邻奥帕蒂亚的精致石砌渔港小湾，以冷水甜美克瓦内尔海螯虾与考究海鲜料理闻名欧洲。",
      "longDescription": "藏身于滨海步道起点马蹄形港湾的沃洛斯科，将斑驳渔船与克罗地亚最受推崇的海鲜餐厅集于一隅。采自冰冷海底泉眼附近的克瓦内尔海螯虾鲜甜细腻，无论刺身、炭烤还是藏红花布扎拉皆令人难忘。",
      "bestTimeToVisit": "全年适合于小渔港畔享用午餐或暮色晚餐",
      "insiderTip": "提前预订临港餐位，点单时指名鲜活克瓦内尔海螯虾，佐以克尔克岛本土日拉赫蒂纳白葡萄酒。"
    }
  },
  "hr-kvarner-03": {
    "hu": {
      "title": "Krk-sziget Vrbnik sziklatetői Žlahtina borospincéi",
      "shortDescription": "Ötven méterrel a tenger fölé emelkedő mészkőszirten fekvő Vrbnik az üde aranyszínű Žlahtina bor és a glagolita örökség ősi otthona.",
      "longDescription": "A szárazfölddel a Krk-hídon át összekötött középkori Vrbnik látványosan magasodik a Vinodol-csatorna fölé szűk kőutcácskáival — köztük a Klančićcsal, Európa egyik legkeskenyebb utcájával — és a Vrbnik-völgy Žlahtina szőlőire néző sziklaperemi kóstolótermeivel.",
      "location": "Vrbnik, Krk-sziget",
      "bestTimeToVisit": "Egész évben délutáni kóstolók; késő délutáni aranyfény a Vinodol-csatorna felett",
      "insiderTip": "Párosítson egy pohár Vrbnička Žlahtinát kézzel sodort šurlice tésztával és helyi krki juhsajttal (Krčki sir)."
    },
    "de": {
      "shortDescription": "Fünfzig Meter über dem Meer auf einer Kalkklippe gelegen, ist Vrbnik die Heimat des goldenen Žlahtina-Weins und der glagolitischen Schriftkultur.",
      "longDescription": "Über die Krk-Brücke mit dem Festland verbunden, thront das mittelalterliche Vrbnik eindrucksvoll über dem Vinodol-Kanal mit schmalen Gassen – darunter Klančić, eine der engsten Straßen Europas – und Verkostungsräumen hoch über den Žlahtina-Weinbergen im Tal.",
      "bestTimeToVisit": "Ganzjährig nachmittags; spätes goldenes Licht über dem Vinodol-Kanal",
      "insiderTip": "Kombinieren Sie ein Glas Vrbnička Žlahtina mit handgerollten Šurlice-Nudeln und gereiftem Krk-Schafskäse (Krčki sir)."
    },
    "es": {
      "shortDescription": "Encaramado cincuenta metros sobre el mar en un peñasco calizo, Vrbnik es la cuna del fresco vino dorado Žlahtina y del patrimonio glagolítico.",
      "longDescription": "Unida al continente por el puente de Krk, la villa medieval de Vrbnik se alza sobre el canal de Vinodol con callejuelas diminutas —entre ellas Klančić, una de las calles más estrechas de Europa— y salas de cata sobre el valle donde madura la uva autóctona Žlahtina.",
      "bestTimeToVisit": "Catas de tarde todo el año; luz dorada de última hora sobre el canal de Vinodol",
      "insiderTip": "Combine una copa de Vrbnička Žlahtina con pasta šurlice enrollada a mano y queso de oveja de la isla de Krk (Krčki sir)."
    },
    "ru": {
      "shortDescription": "Вознесённый на пятьдесят метров над морем на известняковом утёсе Врбник — родина свежего золотистого вина Жлахтина и глаголического наследия.",
      "longDescription": "Соединённый с материком мостом Крк, средневековый Врбник эффектно возвышается над Винодольским каналом с узкими каменными проулками — включая Кланчич, одну из самых узких улиц Европы, — и дегустационными залами над виноградниками долины Врбника.",
      "bestTimeToVisit": "Дневные дегустации круглый год; золотой предзакатный свет над Винодольским каналом",
      "insiderTip": "Сочетайте бокал Vrbnička Žlahtina с домашней пастой шурлице и местным овечьим сыром острова Крк (Krčki sir)."
    },
    "zh": {
      "shortDescription": "悬于海面五十米石灰岩崖顶的弗尔布尼克，是清爽金黄日拉赫蒂纳白葡萄酒与格拉哥里遗产的故乡。",
      "longDescription": "经克尔克大桥与陆地相连的中世纪小镇弗尔布尼克巍然俯瞰维诺多尔海峡，拥有欧洲最窄街道之一克兰契奇巷以及俯瞰山谷葡萄园的悬崖品酒室。",
      "bestTimeToVisit": "全年午后品酒皆宜；傍晚维诺多尔海峡上的金色余晖格外迷人",
      "insiderTip": "以一杯弗尔布尼克日拉赫蒂纳搭配手工搓制舒尔利采意面与本地克尔克羊奶酪。"
    }
  },
  "hr-kvarner-04": {
    "hu": {
      "title": "Lošinj gyógyfenyvesei és az Apoxüomenosz Múzeum",
      "shortDescription": "Lélegezze be a fenyő- és tengeri só illatú levegőt Horvátország híres klímagyógyító szigetén, a tengerfenékről kiemelt ókori bronz atlétaszobor otthonában.",
      "longDescription": "Az 1892-ben klimatikus gyógyhellyé nyilvánított Mali Lošinj kristálytiszta türkiz öbleit aleppói fenyők és több mint ezer illatos mediterrán gyógynövény öleli. A kikötőparton az építészeti remekműként megalkotott Apoxüomenosz Múzeum a közelben szinte épen talált 2000 éves görög bronzszobrot őrzi.",
      "location": "Mali Lošinj, Kvarner-szigetvilág",
      "bestTimeToVisit": "Egész évben; a tavaszi illatos virágzás és az enyhe ősz ideális sétákhoz",
      "insiderTip": "Foglaljon időpontos belépőt az Apoxüomenosz Múzeumba, majd kövesse a történelmi villákkal és fenyős öblökkel szegélyezett árnyas Čikat-öböl sétányát."
    },
    "de": {
      "shortDescription": "Atmen Sie Kiefern- und Meersalzluft auf Kroatiens berühmter Klimakur-Insel, gekrönt von einer außergewöhnlichen antiken Bronzestatue aus dem Meer.",
      "longDescription": "Bereits 1892 zum heilklimatischen Kurort erklärt, umgibt Mali Lošinj glasklare türkise Buchten mit Aleppo-Kiefern und über tausend duftenden Mittelmeerkräutern. Direkt am Hafen zeigt das architektonisch gefeierte Apoxyomenos-Museum eine 2.000 Jahre alte griechische Bronzestatue, die fast unversehrt vor der Küste geborgen wurde.",
      "bestTimeToVisit": "Ganzjährig; Frühlingsblüte und milder Herbst sind ideal für wohltuende Küstenspaziergänge",
      "insiderTip": "Buchen Sie zuerst ein Zeitfenster für das Apoxyomenos-Museum und folgen Sie danach der schattigen Promenade der Čikat-Bucht vorbei an historischen Villen."
    },
    "es": {
      "shortDescription": "Respire aire de pinos y sal marina en la célebre isla croata de clima curativo, junto a una extraordinaria estatua antigua de bronce rescatada del mar.",
      "longDescription": "Declarado santuario climático de salud en 1892, Mali Lošinj rodea bahías turquesas con pinos carrascos y más de mil hierbas aromáticas mediterráneas. Frente al puerto, el arquitectónico Museo de Apoxiómeno exhibe un atleta griego de bronce de 2.000 años hallado casi intacto bajo el mar cercano.",
      "bestTimeToVisit": "Todo el año; la floración aromática primaveral y el otoño templado son ideales para paseos de bienestar",
      "insiderTip": "Reserve primero la entrada con horario al Museo de Apoxiómeno y siga luego el paseo sombreado de la bahía de Čikat entre villas históricas y pinares."
    },
    "ru": {
      "shortDescription": "Вдохните воздух сосен и морской соли на знаменитом климатическом острове Хорватии, где хранится уникальная античная бронзовая статуя со дна моря.",
      "longDescription": "Объявленный климатическим курортом ещё в 1892 году, Мали-Лошинь окружает бирюзовые бухты алеппскими соснами и более чем тысячей душистых средиземноморских трав. На набережной архитектурный Музей Апоксиомена представляет 2000-летнюю греческую бронзовую статую, найденную почти нетронутой у берегов острова.",
      "bestTimeToVisit": "Круглый год; весеннее цветение трав и мягкая осень идеальны для оздоровительных прогулок",
      "insiderTip": "Сначала забронируйте вход по времени в Музей Апоксиомена, а затем прогуляйтесь по тенистой набережной бухты Чикат среди исторических вилл и сосен."
    },
    "zh": {
      "shortDescription": "在克罗地亚久负盛名的气候疗愈之岛呼吸松针与海盐气息，并邂逅自海底打捞的绝世古希腊青铜雕像。",
      "longDescription": "1892 年即获评气候疗养胜地的小洛希尼，将澄澈碧湾环抱于阿勒颇松林与千余种地中海芳香草木之间。港畔极具建筑美感的阿波克西奥梅诺斯博物馆，典藏着附近海底几乎完整出土的两千年古希腊青铜运动员像。",
      "bestTimeToVisit": "全年皆宜；春季芳香花期与温和秋季最适合疗愈海岸漫步",
      "insiderTip": "先预约阿波克西奥梅诺斯博物馆分时门票，再沿历史别墅与松林小湾相伴的契卡特湾林荫道漫步。"
    }
  },
  "hr-kvarner-05": {
    "hu": {
      "title": "Učka Natúrpark Vojak-csúcsa és a Kvarner-szigetek panorámája",
      "shortDescription": "Emelkedjen 1401 méterre közvetlenül az Adria fölé egy kő kilátótoronyhoz, ahonnan 360 fokos körpanoráma nyílik Isztriától az Alpokig.",
      "longDescription": "Közvetlenül Opatija villái mögött emelkedik az Učka-hegység, drámai mészkőfalként találkoztatva a bükkerdőket az adriai tengeri párával. A Poklon-hágótól jól jelzett erdei ösvény vezet fel az 1911-es Vojak csúcstoronyhoz, kilátással Cresre, Krkre, Isztriára és tiszta időben a Dolomitokra.",
      "location": "Učka Natúrpark, Kvarner",
      "bestTimeToVisit": "Májustól szeptemberig bóra utáni tiszta reggeleken akár 100 km-es látótávolsággal",
      "insiderTip": "Még ha Opatijában 28 °C van is, a Vojak-csúcs szeles és 12 °C-kal hűvösebb lehet — vigyen széldzsekit és térjen be a Poklon Látogatóközpontba."
    },
    "de": {
      "shortDescription": "Steigen Sie 1.401 Meter direkt über der Adria zu einem steinernen Aussichtsturm mit 360-Grad-Rundblick von Istrien bis zu den Alpen auf.",
      "longDescription": "Direkt hinter Opatijas Villen erhebt sich das Učka-Gebirge als markante Kalkbarriere zwischen Buchenwald und Adrianebleln. Vom Poklon-Pass führt ein gut markierter Waldweg zum historischen Vojak-Turm von 1911 mit Blick auf Cres, Krk, Istrien und an klaren Tagen bis zu den Dolomiten.",
      "bestTimeToVisit": "Mai bis September an klaren Morgen nach Bura-Wind für bis zu 100 km Fernsicht",
      "insiderTip": "Selbst bei 28 °C in Opatija kann es am Vojak-Gipfel windig und 12 °C kühler sein – Windjacke einpacken und am Besucherzentrum Poklon pausieren."
    },
    "es": {
      "shortDescription": "Ascienda 1.401 metros directamente sobre el Adriático hasta una torre de piedra con vistas de 360 grados desde Istria hasta los Alpes.",
      "longDescription": "Alzándose justo detrás de las villas de Opatija, el monte Učka forma una imponente barrera caliza donde el hayedo se encuentra con la bruma marina. Desde el puerto de Poklon, un sendero bien señalizado asciende a la torre histórica Vojak de 1911 con panoramas sobre Cres, Krk, Istria y, en días claros, los Dolomitas.",
      "bestTimeToVisit": "Mañanas despejadas de mayo a septiembre tras viento bura, con hasta 100 km de visibilidad",
      "insiderTip": "Aunque en Opatija haya 28 °C, la cumbre Vojak suele ser ventosa y 12 °C más fresca; lleve cortavientos y pare en el Centro de Visitantes de Poklon."
    },
    "ru": {
      "shortDescription": "Поднимитесь на 1401 метр прямо над Адриатикой к каменной смотровой башне с круговым обзором от Истрии до Альп.",
      "longDescription": "Вырастающая прямо за виллами Опатии гора Учка образует мощный известняковый рубеж, где буковый лес встречается с морской дымкой. От перевала Поклон хорошо размеченная лесная тропа ведёт к исторической башне Вояк 1911 года с видом на Црес, Крк, Истрию и в ясные дни на Доломиты.",
      "bestTimeToVisit": "Ясные утра с мая по сентябрь после ветра бура, когда видимость достигает 100 км",
      "insiderTip": "Даже если в Опатии +28 °C, на вершине Вояк бывает ветрено и на 12 °C прохладнее — возьмите ветровку и загляните в визит-центр Поклон."
    },
    "zh": {
      "shortDescription": "从亚得里亚海岸直登海拔 1,401 米的石砌瞭望塔，360 度饱览从伊斯特拉延伸至阿尔卑斯群峰的壮阔全景。",
      "longDescription": "拔地而起于奥帕蒂亚别墅群后方的乌奇卡山，是山毛榉林与亚得里亚海雾交汇的石灰岩屏障。自波克隆山口沿清晰林道登上 1911 年建成的沃亚克峰顶石塔，俯瞰茨雷斯岛、克尔克岛、伊斯特拉乃至晴日里的多洛米蒂群山。",
      "bestTimeToVisit": "5 月至 9 月东北干风过后的晴朗清晨，能见度可达百公里",
      "insiderTip": "即便奥帕蒂亚高达 28°C，沃亚克峰顶常多风且低 12°C——请备好防风外套并在波克隆游客中心小憩。"
    }
  },
  "hr-zadar-01": {
    "hu": {
      "title": "Plitvicei-tavak mésztufa vízesései és az Alsó-kanyon pallóútjai",
      "shortDescription": "Tizenhat teraszos smaragdzöld tó, kilencven vízesés és fapalló-ösvény Horvátország ikonikus UNESCO erdei kanyonjában.",
      "longDescription": "Horvátország legrégebbi nemzeti parkja élő geológiai színház, ahol ásványi anyagokban gazdag karsztpatakok folyamatosan építik a természetes mésztufa gátakat. Kövesse a kristálytiszta türkiz medencék feletti fahidakat a 78 méteres Nagy-vízeséshez, majd sikljon át hangtalanul elektromos hajóval a Kozjak-tavon.",
      "location": "Plitvicei-tavak Nemzeti Park, Lika",
      "bestTimeToVisit": "Májustól szeptemberig (07:00-s belépéssel) vagy lángoló októberi őszi lombszínben; télen jeges ösvények",
      "insiderTip": "Foglalja le online a 07:00-s vagy 08:00-s 1-es bejárati időpontot — így megelőzi a turistabuszokat a szűk Alsó-tavak pallóútjain."
    },
    "de": {
      "shortDescription": "Sechzehn terrassenförmige Smaragdseen, verbunden durch neunzig Wasserfälle und Holzstege in Kroatiens ikonischem UNESCO-Waldcanyon.",
      "longDescription": "Kroatiens ältester Nationalpark ist ein lebendiges geologisches Schauspiel, in dem mineralreiche Karstgewässer fortlaufend natürliche Travertinbarrieren formen. Folgen Sie den Holzstegen über glasklare Becken bis zum 78 Meter hohen Veliki Slap und gleiten Sie lautlos per Elektroboot über den Kozjak-See.",
      "bestTimeToVisit": "Mai bis September (Einlass 07:00 Uhr) oder leuchtendes Herbstlaub im Oktober; im Winter oft vereiste Wege",
      "insiderTip": "Buchen Sie online das Zeitfenster für 07:00 oder 08:00 Uhr am Eingang 1 – so sind Sie den Reisebussen auf den schmalen Stegen der Unteren Seen voraus."
    },
    "es": {
      "shortDescription": "Dieciséis lagos esmeralda en terrazas unidos por noventa cascadas y pasarelas de madera dentro del emblemático cañón boscoso UNESCO de Croacia.",
      "longDescription": "El parque nacional más antiguo de Croacia es un teatro geológico vivo donde arroyos kársticos ricos en minerales esculpen continuamente barreras naturales de travertino. Recorra las pasarelas sobre pozas turquesas hasta la cascada Veliki Slap de 78 metros y cruce en silencio el lago Kozjak en barco eléctrico.",
      "bestTimeToVisit": "Mayo a septiembre (entrada a las 07:00) o intenso follaje de octubre; senderos helados en invierno",
      "insiderTip": "Reserve en línea el turno de las 07:00 o 08:00 en la Entrada 1 para adelantarse a los autobuses turísticos en las pasarelas estrechas de los Lagos Inferiores."
    },
    "ru": {
      "shortDescription": "Шестнадцать террасных изумрудных озёр, соединённых девяноста водопадами и деревянными настилами в знаменитом лесном каньоне ЮНЕСКО.",
      "longDescription": "Старейший национальный парк Хорватии — живой геологический театр, где насыщенные минералами карстовые потоки непрерывно наращивают природные травертиновые плотины. Пройдите по деревянным мосткам над прозрачными озёрами к 78-метровому водопаду Велики-Слап и бесшумно пересеките озеро Козяк на электрокатере.",
      "bestTimeToVisit": "С мая по сентябрь (вход в 07:00) или яркая осенняя листва в октябре; зимой тропы бывают обледенелыми",
      "insiderTip": "Бронируйте онлайн вход на 07:00 или 08:00 через Вход 1 — ранний старт позволит опередить туристические автобусы на узких настилах Нижних озёр."
    },
    "zh": {
      "shortDescription": "十六座梯级翡翠湖泊、九十道飞瀑与蜿蜒木栈道，构成克罗地亚标志性的世界遗产森林峡谷。",
      "longDescription": "克罗地亚最古老的国家公园宛若一座活态地质剧场，富含矿物质的喀斯特溪流不断凝结出天然钙华堤坝。踏着清澈碧潭之上的木桥行至 78 米高的大瀑布，再乘静音电动船滑过科兹亚克湖。",
      "bestTimeToVisit": "5 月至 9 月（07:00 首场入园）或 10 月绚烂红叶季；冬季栈道偶有结冰",
      "insiderTip": "提前在线预订 1 号入口 07:00 或 08:00 时段门票，抢在旅游大巴抵达前独享清幽的下湖区窄栈道。"
    }
  },
  "hr-zadar-02": {
    "hu": {
      "title": "Zára Tengeri Orgonája, Nap Köszöntése és Római Fórum naplemente",
      "shortDescription": "Hallgassa, ahogy az Adria hullámai élő akkordokat komponálnak márványlépcsők alatt egy 9. századi körtemplom és római fórum szomszédságában.",
      "longDescription": "Zára márványfélszigetének nyugati csúcsán Nikola Bašić építész harmincöt víz alatti sípot hangolt a parti lépcsőkbe, így minden érkező hullám meditatív dallamot szólaltat meg. Pár lépésre áll a 9. századi Szent Donát-templom, a római fórum oszlopai és a napelemes Nap Köszöntése fénykör.",
      "location": "Zára óvárosi félszigete",
      "bestTimeToVisit": "Egész évben érkezzen 45 perccel naplemente előtt; az Ugljan-csatorna feletti aranyfény felejthetetlen",
      "insiderTip": "Üljön a Tengeri Orgona alsó lépcsőire éppen akkor, amikor egy komp elhalad a csatornában — a keltett hullámzás csalja elő a legmélyebb orgonahangokat."
    },
    "de": {
      "shortDescription": "Lauschen Sie, wie die Wellen der Adria unter weißen Marmorstufen harmonische Akkorde spielen – gleich neben einer Rotunde des 9. Jahrhunderts und dem Römischen Forum.",
      "longDescription": "An der Westspitze von Zadars Marmorhalbinsel stimmte Architekt Nikola Bašić fünfunddreißig Unterwasserpfeifen in die Uferstufen ein, sodass jede Welle meditative Klänge erzeugt. Nur Schritte entfernt liegen die runde Donatuskirche, römische Forumssäulen und der solarbetriebene Lichtkreis Gruß an die Sonne.",
      "bestTimeToVisit": "Ganzjährig 45 Minuten vor Sonnenuntergang eintreffen; das goldene Licht über dem Ugljan-Kanal ist unvergesslich",
      "insiderTip": "Setzen Sie sich auf die unteren Stufen der Meeresorgel, sobald eine Fähre den Kanal passiert – der sanfte Schwell erzeugt die tiefsten, vollsten Akkorde."
    },
    "es": {
      "shortDescription": "Escuche a las olas del Adriático componer acordes armónicos bajo escalones de mármol junto a una rotonda del siglo IX y el Foro Romano.",
      "longDescription": "En el extremo occidental de la península de mármol de Zadar, el arquitecto Nikola Bašić afinó treinta y cinco tubos submarinos bajo las gradas frente al mar para que cada ola interprete acordes meditativos. A pocos pasos se alzan la iglesia circular de San Donato, columnas romanas y el círculo solar Saludo al Sol.",
      "bestTimeToVisit": "Llegue 45 minutos antes del atardecer todo el año; la luz dorada sobre el canal de Ugljan es inolvidable",
      "insiderTip": "Siéntese en los peldaños inferiores del Órgano Marino justo cuando cruza un ferri por el canal: el suave oleaje despierta los acordes más profundos."
    },
    "ru": {
      "shortDescription": "Послушайте, как волны Адриатики рождают живые гармонии под мраморными ступенями рядом с ротондой IX века и Римским форумом.",
      "longDescription": "На западной оконечности мраморного полуострова Задара архитектор Никола Башич встроил тридцать пять подводных труб в ступени набережной, так что каждая волна играет медитативные аккорды. В нескольких шагах возвышаются круглая церковь Святого Доната, колонны форума и световой круг «Приветствие Солнцу».",
      "bestTimeToVisit": "Приходите за 45 минут до заката круглый год; золотой свет над проливом Углян незабываем",
      "insiderTip": "Сядьте на нижние ступени Морского органа, когда мимо по каналу проходит паром — мягкая волна пробуждает самые глубокие органные созвучия."
    },
    "zh": {
      "shortDescription": "坐在大理石海阶上聆听亚得里亚海浪谱写实时和弦，身旁即是九世纪圆形教堂与古罗马广场。",
      "longDescription": "在扎达尔大理石半岛西端，建筑师尼古拉·巴希奇将三十五根水下风琴管嵌入临海石阶，让每一阵海浪奏响沉静和声。几步之遥矗立着九世纪圣多纳图斯圆形教堂、古罗马广场石柱与太阳能“向太阳致敬”光影圆盘。",
      "bestTimeToVisit": "全年皆宜，请于日落前 45 分钟到达，乌格良海峡上的金色余晖令人难忘",
      "insiderTip": "当渡轮驶过海峡时坐在海风琴最下层石阶，柔和涌浪会激发出最深沉饱满的共鸣和弦。"
    }
  },
  "hr-zadar-03": {
    "hu": {
      "title": "Kornati-szigetvilág csendes mészkőszigeteinek vitorlásnapja",
      "shortDescription": "Vitorlázzon nyolcvankilenc lakatlan fehér karsztsziget, meredek tengeri sziklafalak és védett halászöblök között.",
      "longDescription": "A szél, a só és a juhlegeltetés által holdbéli sziluettekké formált Kornati Nemzeti Park Európa legsűrűbb mediterrán szigetcsoportja. Béreljen privát vitorlást vagy hajóst Zárából vagy Murterről, horgonyozzon a meredek Mana-sziklák alatt, és vacsorázzon egy csak tengeren megközelíthető családi kőkonobában.",
      "location": "Kornati Nemzeti Park, zárai szigetvilág",
      "bestTimeToVisit": "Májustól szeptemberig csendes tengerű napokon; kerülje az erős bórát jelző előrejelzéseket",
      "insiderTip": "Vigyen korallbarát naptejet, kalapot és euró készpénzt a távoli szigeti halászkonobákba, ahol a kártyatermináloknak gyakran nincs térerejük."
    },
    "de": {
      "shortDescription": "Segeln Sie durch neunundachtzig unbewohnte weiße Karstinseln, steile meerseitige Felsabbrüche und geschützte Fischerbuchten.",
      "longDescription": "Von Wind, Salz und Schafweiden zu kargen Mondsilhouetten vor tiefblauem Meer geformt, bildet der Kornati-Nationalpark Europas dichtesten Mittelmeer-Archipel. Chartern Sie ein privates Segelboot ab Zadar oder Murter, ankern Sie unter den steilen Mana-Klippen und kehren Sie in eine nur per Boot erreichbare Familien-Konoba ein.",
      "bestTimeToVisit": "Mai bis September an ruhigen Seetagen; starke Bura-Vorhersagen meiden",
      "insiderTip": "Nehmen Sie rifffreundliche Sonnencreme, Hut und Euro-Bargeld für abgelegene Insel-Konobas mit, wo Kartenterminals oft kein Netz haben."
    },
    "es": {
      "shortDescription": "Navegue entre ochenta y nueve islotes kársticos blancos deshabitados, espectaculares acantilados verticales y calas pesqueras protegidas.",
      "longDescription": "Esculpido por el viento, la sal y el pastoreo en siluetas lunares frente al azul zafiro, el Parque Nacional de Kornati es el archipiélago mediterráneo más denso de Europa. Alquile un velero privado con patrón desde Zadar o Murter para fondear bajo los acantilados de Mana y comer en una konoba familiar accesible solo por mar.",
      "bestTimeToVisit": "Días de mar en calma de mayo a septiembre; evite previsiones de bura fuerte",
      "insiderTip": "Lleve protector solar respetuoso con el mar, sombrero y efectivo en euros (€) para las konobas remotas donde los datáfonos suelen carecer de cobertura."
    },
    "ru": {
      "shortDescription": "Пройдите под парусом среди восьмидесяти девяти необитаемых белых карстовых островов, отвесных морских скал и тихих рыбацких бухт.",
      "longDescription": "Выточенные ветром, солью и выпасом овец в лаконичные лунные силуэты на фоне сапфировой воды, острова Корнати образуют самый плотный архипелаг Средиземноморья. Арендуйте частную яхту со шкипером из Задара или Муртера, чтобы встать на якорь у отвесных скал Мана и пообедать в семейной конобе, куда ведут только морские пути.",
      "bestTimeToVisit": "Спокойные дни на море с мая по сентябрь; избегайте прогнозов с сильной бурой",
      "insiderTip": "Возьмите безопасный для моря солнцезащитный крем, головной убор и наличные евро (€) для удалённых островных коноб, где терминалы часто не ловят сеть."
    },
    "zh": {
      "shortDescription": "扬帆穿行八十九座无人白色喀斯特海岛、巍峨临海悬崖与幽静渔民避风湾。",
      "longDescription": "经海风、海盐与牧羊雕琢成冷峻月球轮廓并映衬蓝宝石海面，科尔纳提国家公园是欧洲最密集的地中海群岛。从扎达尔或穆泰尔包租私人帆船与船长，在陡峭的马纳悬崖下抛锚，于仅通水路的家族石砌酒馆用餐。",
      "bestTimeToVisit": "5 月至 9 月风平浪静之日；避开强东北风预报天气",
      "insiderTip": "备好海洋友好型防晒霜、遮阳帽与欧元现金，偏远海岛渔民酒馆的刷卡机常无信号。"
    }
  },
  "hr-zadar-04": {
    "hu": {
      "title": "Šibenik Szent Jakab UNESCO-székesegyháza és a Szent Mihály-erőd",
      "shortDescription": "Csodálja meg a világ legnagyobb habarcs nélkül, kizárólag illesztett kőtömbökből épült templomát, hetvenegy faragott polgárportréval.",
      "longDescription": "A drámai Szent Antal-csatorna felett magasodó šibeniki UNESCO Szent Jakab-székesegyházat Juraj Dalmatinac a 15. században kizárólag brači és korčulai kőből, egyetlen csepp habarcs nélkül tervezte meg. Kapaszkodjon fel fölé a teraszos kőutcácskákon a Szent Mihály-erődhöz a szigetvilág panorámájáért.",
      "location": "Šibenik óvárosa, Dalmácia",
      "bestTimeToVisit": "Egész évben; reggeli fények a székesegyházon és nyár esti szabadtéri koncertek a Szent Mihály-erődben",
      "insiderTip": "Sétáljon lassan körbe a külső apszis körül, és figyelje meg a 15. századi šibeniki polgárokat ábrázoló hetvenegy kifejező kőfejet."
    },
    "de": {
      "shortDescription": "Bestaunen Sie die weltweit größte Kirche aus ineinandergreifenden Steinblöcken ganz ohne Mörtel, geschmückt von einundsiebzig gemeißelten Bürgerporträts.",
      "longDescription": "Über dem eindrucksvollen Kanal des Hl. Antonius errichtete Juraj Dalmatinac im 15. Jahrhundert Šibeniks UNESCO-Kathedrale St. Jakob ausschließlich aus Stein von Brač und Korčula ohne einen Tropfen Mörtel. Steigen Sie durch die Terrassengassen hinauf zur Festung St. Michael für weite Ausblicke über den Archipel.",
      "bestTimeToVisit": "Ganzjährig; Morgenlicht an der Kathedrale und sommerliche Open-Air-Konzerte auf der Festung St. Michael",
      "insiderTip": "Gehen Sie langsam um die äußere Apsis herum, um die einundsiebzig ausdrucksstarken Steinporträts gewöhnlicher Šibeniker Bürger aus dem 15. Jahrhundert zu studieren."
    },
    "es": {
      "shortDescription": "Admire la mayor iglesia del mundo construida únicamente con bloques de piedra ensamblados sin mortero, coronada por setenta y un retratos esculpidos de ciudadanos.",
      "longDescription": "Dominando el espectacular canal de San Antonio, la Catedral UNESCO de Santiago en Šibenik fue concebida en el siglo XV por Juraj Dalmatinac íntegramente en piedra de Brač y Korčula sin una gota de mortero. Suba por las callejuelas escalonadas hasta la Fortaleza de San Miguel para contemplar el archipiélago.",
      "bestTimeToVisit": "Todo el año; luz matinal en la catedral y conciertos estivales al aire libre en la Fortaleza de San Miguel",
      "insiderTip": "Rodee despacio el ábside exterior para observar los setenta y un expresivos retratos en piedra de habitantes corrientes de Šibenik del siglo XV."
    },
    "ru": {
      "shortDescription": "Полюбуйтесь крупнейшим в мире храмом, сложенным исключительно из пригнанных каменных блоков без раствора и украшенным семьюдесятью одним резным портретом горожан.",
      "longDescription": "Возвышающийся над проливом Святого Антония собор Святого Иакова в Шибенике (ЮНЕСКО) был создан в XV веке Юраем Далматинцем целиком из камня Брача и Корчулы без единой капли раствора. Поднимитесь выше по каменным лестницам к крепости Святого Михаила ради панорамы архипелага.",
      "bestTimeToVisit": "Круглый год; утренний свет на соборе и летние вечерние концерты под открытым небом в крепости Святого Михаила",
      "insiderTip": "Медленно обойдите внешнюю апсиду, чтобы рассмотреть семьдесят один выразительный каменный портрет обычных жителей Шибеника XV века."
    },
    "zh": {
      "shortDescription": "仰望全球最大完全以咬合石块干砌、未用一滴灰浆建成的教堂，以及环绕外墙的七十一尊市民石雕肖像。",
      "longDescription": "俯瞰壮观圣安东尼海峡的希贝尼克圣雅各布大教堂（世界遗产），由建筑大师尤拉伊·达尔马蒂纳茨于十五世纪全部采用布拉奇与科尔丘拉石材无灰浆筑成。沿石阶古巷向上攀至圣米迦勒堡垒，尽览群岛海景。",
      "bestTimeToVisit": "全年皆宜；清晨教堂采光极佳，夏季傍晚圣米迦勒堡垒常有露天音乐会",
      "insiderTip": "沿着教堂外侧后殿缓步绕行，细细端详七十一尊神态各异的十五世纪希贝尼克普通市民石雕头像。"
    }
  },
  "hr-zadar-05": {
    "hu": {
      "title": "Pag-sziget kőfalai, sómezői és családi Paški sir sajtüzem",
      "shortDescription": "Keljen át sós bóra szél járta kézzel rakott kőfalak holdbéli táján, és kóstolja meg Horvátország leghíresebb érlelt juhsajtját közvetlenül egy családi sajtüzemben.",
      "longDescription": "Az északi bóra finom adriai tengeri sóval vonja be a vadzsályát és szalmagyopárt Pag szigetén, megteremtve Európa-szerte híres, kristályos, diós ízű juhsajtját. Látogasson el egy hagyományos kolani családi sajtüzembe a fiatal és 24 hónapos Paški sir összehasonlító kóstolójára, Pag évszázados csipkeöröksége mellett.",
      "location": "Kolan és Pag városa, Pag-sziget",
      "bestTimeToVisit": "Egész évben beltéri sajtkóstolók; tavasszal zsenge aromás bárány és vadzsályavirágzás",
      "insiderTip": "Kérje együtt a 6 hónapos és a 18–24 hónapos érlelésű sajtok kóstolását — a kristályos sósság teljes egészében a szél sózta szigeti legelőkből fakad."
    },
    "de": {
      "shortDescription": "Durchqueren Sie eine vom salzigen Bura-Wind geprägte Mondlandschaft aus Trockensteinmauern und kosten Sie Kroatiens berühmtesten gereiften Schafskäse direkt ab Käserei.",
      "longDescription": "Nördliche Bura-Winde überziehen wilden Salbei und Immortelle auf der Insel Pag mit feinem Adriameersalz und prägen einen kristallinen, nussigen Schafskäse von Weltrang. Besuchen Sie eine Familienkäserei in Kolan für Verkostungen von jungem und 24 Monate gereiftem Paški sir neben Pags jahrhundertealter Nadelspitzentradition.",
      "bestTimeToVisit": "Ganzjährig Verkostungen in der Käserei; im Frühjahr für aromatisches Junglamm und Salbeiblüte",
      "insiderTip": "Probieren Sie 6 Monate und 18–24 Monate gereifte Käselaibe nebeneinander – die feine Salzigkeit stammt allein von den windgesalzenen Inselweiden."
    },
    "es": {
      "shortDescription": "Atraviese un paisaje lunar de muros de piedra seca barrido por la bura salina para probar el queso de oveja curado más célebre de Croacia directamente en una quesería familiar.",
      "longDescription": "Barrida por vientos del norte que cubren la salvia silvestre y la siempreviva con fina sal marina del Adriático, la isla de Pag elabora un queso de oveja cristalino y aromático famoso en toda Europa. Visite una quesería tradicional de Kolan para catar Paški sir joven y curado de 24 meses junto al encaje centenario de Pag.",
      "bestTimeToVisit": "Catas interiores todo el año; primavera para cordero aromático y floración de salvia silvestre",
      "insiderTip": "Pida catar juntas ruedas de 6 meses y de 18 a 24 meses: la salinidad cristalina proviene enteramente de los pastos isleños salados por el viento."
    },
    "ru": {
      "shortDescription": "Пересеките лунный пейзаж сухих каменных стен, овеянный солёной бурой, чтобы попробовать самый знаменитый выдержанный овечий сыр Хорватии прямо в семейной сыроварне.",
      "longDescription": "Северная бура покрывает дикий шалфей и бессмертник на острове Паг тончайшей морской солью, рождая кристаллический ореховый овечий сыр европейской славы. Посетите семейную сыроварню в Колане для сравнительной дегустации молодого и 24-месячного Paški sir рядом со столетней традицией пагского кружева.",
      "bestTimeToVisit": "Дегустации в сыроварне круглый год; весной ради ароматной молодой ягнятины и цветения дикого шалфея",
      "insiderTip": "Попросите сравнить головки 6-месячной и 18–24-месячной выдержки — тонкая кристаллическая солоноватость рождается исключительно благодаря солёным ветром пастбищам."
    },
    "zh": {
      "shortDescription": "穿越海盐东北风掠过的手砌干石墙月球地貌，在家族奶酪坊直品克罗地亚最具盛名的陈年羊奶酪。",
      "longDescription": "凛冽北风将细腻亚得里亚海盐吹拂在帕格岛野生鼠尾草与蜡菊上，造就了风靡欧洲、带结晶坚果香气的帕格羊奶酪。探访科兰传统家族奶酪坊，对比品鉴嫩熟与 24 个月陈年帕格奶酪，并领略百年帕格手工蕾丝技艺。",
      "bestTimeToVisit": "奶酪坊全年室内开放品鉴；春季可赏野鼠尾草花开并品尝风味小羔羊",
      "insiderTip": "不妨将 6 个月与 18–24 个月陈年帕格奶酪并排品尝，其细腻结晶咸香完全源自海风盐渍的海岛牧草。"
    }
  }
}
$payload_3_hr$::jsonb;
  v_target_ids CONSTANT TEXT[] := ARRAY['hr-dubrovnik-01','hr-dubrovnik-02','hr-dubrovnik-03','hr-dubrovnik-04','hr-dubrovnik-05','hr-istria-01','hr-istria-02','hr-istria-03','hr-istria-04','hr-istria-05','hr-kvarner-01','hr-kvarner-02','hr-kvarner-03','hr-kvarner-04','hr-kvarner-05','hr-split-01','hr-split-02','hr-split-03','hr-split-04','hr-split-05','hr-zadar-01','hr-zadar-02','hr-zadar-03','hr-zadar-04','hr-zadar-05','hr-zagreb-01','hr-zagreb-02','hr-zagreb-03','hr-zagreb-04','hr-zagreb-05']::TEXT[];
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
  PERFORM pg_advisory_xact_lock(2026121513);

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
$wave3_3_hr_forward$;

COMMIT;
