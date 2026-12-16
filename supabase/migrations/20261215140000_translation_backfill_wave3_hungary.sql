-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 3, BATCH 3-HU: HUNGARY (HU) — 30 RECOMMENDATIONS (DE/ES/RU/ZH MISSING FIELDS)
-- Migration: 20261215140000_translation_backfill_wave3_hungary.sql
--
-- Scope: 30 published explicit-HU recommendations (480 missing fields).
-- Safeguards:
--   - Atomic (BEGIN ... COMMIT), pg_advisory_xact_lock(2026121514).
--   - Shared private RLS-locked provenance table:
--       public.translation_backfill_wave3_sync_backup_20261215 (batch_id = '3-HU').
--   - Blank/null/missing-only: preserves ALL existing translations (titles, locations, HU Wave 1, SR/EN).
--   - Strict explicit country isolation: UPPER(BTRIM(country_code)) = 'HU' AND is_published = TRUE.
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

DO $wave3_3_hu_forward$
DECLARE
  v_batch_id CONSTANT TEXT := '3-HU';
  v_cc CONSTANT TEXT := 'HU';
  v_payload CONSTANT JSONB := $payload_3_hu$
{
  "hu-budapest-01": {
    "de": {
      "shortDescription": "Neoromanische Kalksteinterrassen, Zsolnay-Keramikdächer der Matthiaskirche und kopfsteingepflasterte mittelalterliche Gassen hoch über der Donau.",
      "longDescription": "Auf dem Burgberg am Budaer Ufer vereint das UNESCO-geschützte Burgviertel gotische Gewölbe, barocke Bürgerhäuser und die sieben weißen Kalksteintürmchen der Fischerbastei mit Blick auf das Parlament jenseits des Stroms.",
      "bestTimeToVisit": "Vor 08:30 Uhr für leere Steinbögen und sanftes Morgenlicht über dem Parlament",
      "insiderTip": "Die unteren Terrassen der Fischerbastei sind ganzjährig kostenlos, und Bus 16 ab Deák Ferenc tér erspart den steilen Aufstieg ohne Anstehen an der Standseilbahn."
    },
    "es": {
      "shortDescription": "Terrazas neorrománicas de piedra caliza, tejados de cerámica Zsolnay en la iglesia de Matías y callejuelas medievales sobre el Danubio.",
      "longDescription": "Coronando la Colina del Castillo en la orilla de Buda, el barrio del Palacio Real (UNESCO) reúne bóvedas góticas, casas barrocas y las siete torres blancas del Bastión de los Pescadores enmarcando el Parlamento húngaro al otro lado del río.",
      "bestTimeToVisit": "Antes de las 08:30 para disfrutar de los arcos vacíos y la suave luz del amanecer sobre el Parlamento",
      "insiderTip": "Las terrazas inferiores del bastión son gratuitas todo el año, y el autobús 16 desde Deák Ferenc tér ahorra la subida empinada sin hacer cola en el funicular."
    },
    "ru": {
      "shortDescription": "Неороманские известняковые террасы, черепичная крыша Жолнаи церкви Матьяша и мощёные средневековые улочки высоко над Дунаем.",
      "longDescription": "Венчающий Крепостную гору на стороне Буды квартал Королевского дворца (ЮНЕСКО) объединяет готические своды, барочные бюргерские дома и семь белых башенок Рыбацкого бастиона, обрамляющих здание Парламента на другом берегу.",
      "bestTimeToVisit": "До 08:30 ради пустых каменных арок и мягкого рассветного света над Парламентом",
      "insiderTip": "Нижние террасы бастиона бесплатны круглый год, а автобус № 16 от площади Деака Ференца избавит от крутого подъёма и очереди на фуникулёр."
    },
    "zh": {
      "shortDescription": "新罗马式白色石灰岩露台、马加什教堂若尔瑙伊彩瓦屋顶与高悬多瑙河之上的中世纪石板古巷。",
      "longDescription": "雄踞布达一侧城堡山顶的王宫历史区（世界遗产），融汇哥特式穹顶、巴洛克市民宅邸与渔人堡七座白色石塔，恰好将对岸的匈牙利国会大厦框入画中。",
      "bestTimeToVisit": "08:30 之前抵达，独享空旷石拱廊与洒在国会大厦上的柔和晨光",
      "insiderTip": "渔人堡下层露台全年免费开放；从戴阿克·费伦茨广场乘 16 路公交即可省去陡坡攀爬与缆车排队。"
    }
  },
  "hu-budapest-02": {
    "de": {
      "shortDescription": "Dampfende Mineralbecken von neobarocken gelben Innenhöfen im Stadtwäldchen bis zur achteckigen osmanischen Kuppel des 16. Jahrhunderts.",
      "longDescription": "Auf über hundert natürlichen Thermalquellen gelegen, pflegt Budapest das Thermalbaden als alltägliche Baukultur. Entspannen Sie im 38 °C warmen Außenhof des Széchenyi-Bads oder unter der osmanischen Steinkuppel von 1550 im Rudas-Bad samt Dach-Whirlpool über der Donau.",
      "bestTimeToVisit": "Werktags morgens um 08:00 Uhr oder an klaren Herbst- und Winterabenden",
      "insiderTip": "Bringen Sie eigene Badelatschen und ein Handtuch mit – Badeschuhe sind Pflicht, und das historische türkische Becken im Rudas wechselt zwischen Herren-, Damen- und gemischten Tagen."
    },
    "es": {
      "shortDescription": "Piscinas minerales humeantes que van desde patios neobarrocos amarillos en el Parque de la Ciudad hasta una cúpula octogonal otomana del siglo XVI.",
      "longDescription": "Asentada sobre más de cien manantiales termales naturales, Budapest vive el baño termal como arquitectura cívica cotidiana. Sumérjase al aire libre en el patio a 38 °C de Széchenyi o descienda bajo la cúpula otomana de 1550 en Rudas con su jacuzzi panorámico sobre el Danubio.",
      "bestTimeToVisit": "Mañanas laborables a las 08:00 o tardes frescas de otoño e invierno",
      "insiderTip": "Lleve sus propias chanclas y toalla —el calzado de piscina es obligatorio— y compruebe el calendario de Rudas, cuya cúpula turca alterna días de hombres, mujeres y mixtos."
    },
    "ru": {
      "shortDescription": "Парящие минеральные бассейны — от необарочных жёлтых дворов в парке Варошлигет до восьмиугольного османского купола XVI века.",
      "longDescription": "Стоящий более чем на сотне природных горячих источников Будапешт превратил термальные купальни в часть городской культуры. Окунитесь под открытым небом в 38-градусный бассейн Сеченьи или спуститесь под османский каменный купол 1550 года в Рудаше с джакузи на крыше над Дунаем.",
      "bestTimeToVisit": "Будние утра в 08:00 или свежие осенние и зимние вечера",
      "insiderTip": "Возьмите собственные шлёпанцы и полотенце — обувь у воды обязательна, а исторический турецкий зал Рудаша чередует мужские, женские и совместные дни."
    },
    "zh": {
      "shortDescription": "雾气氤氲的天然矿泉池群，横跨城市公园新巴洛克明黄庭院至十六世纪奥斯曼八角穹顶浴场。",
      "longDescription": "坐拥百余眼天然温泉的布达佩斯将泡汤融入日常城市建筑之中。既可在塞切尼温泉 38°C 露天庭院舒展身心，也可走进始建于 1550 年的鲁达什奥斯曼石砌穹顶浴池并登上俯瞰多瑙河的屋顶泡池。",
      "bestTimeToVisit": "工作日清晨 08:00，或清冽的秋冬傍晚",
      "insiderTip": "请自备拖鞋与浴巾——池畔必须穿拖鞋；鲁达什历史土耳其穹顶浴池按日期轮换男宾、女宾与男女共用时段。"
    }
  },
  "hu-budapest-03": {
    "de": {
      "shortDescription": "Imre Steindls neugotisches Wahrzeichen am Flussufer kombiniert mit einem Spaziergang zur goldenen Stunde entlang der beleuchteten Pester Promenade.",
      "longDescription": "1904 mit fast 700 Räumen und vierzig Kilogramm Blattgold im Prunktreppenhaus vollendet, prägt das ungarische Parlament das UNESCO-Donaupanorama. Verbinden Sie eine zeitgebundene Innenführung zur Heiligen Krone mit einer Abendfahrt der Straßenbahnlinie 2 entlang des leuchtenden Ufers.",
      "bestTimeToVisit": "Innenführung am späten Nachmittag gefolgt von der abendlichen Beleuchtung zur blauen Stunde",
      "insiderTip": "Buchen Sie Parlaments-Tickets Wochen im Voraus online über das offizielle Portal jegymester.hu – vor Ort sind kaum noch Plätze verfügbar."
    },
    "es": {
      "shortDescription": "El emblema neogótico de Imre Steindl junto al río combinado con un paseo a la hora dorada por la iluminada ribera de Pest.",
      "longDescription": "Terminado en 1904 con casi 700 estancias y cuarenta kilos de pan de oro en la Gran Escalera, el Parlamento húngaro define el panorama UNESCO del Danubio. Combine una visita guiada para ver la Santa Corona con un trayecto en el tranvía 2 junto al río al anochecer.",
      "bestTimeToVisit": "Visita interior a última hora de la tarde seguida de la iluminación en la hora azul",
      "insiderTip": "Reserve las entradas del Parlamento con semanas de antelación en el portal oficial jegymester.hu; rara vez quedan plazas el mismo día."
    },
    "ru": {
      "shortDescription": "Неоготический шедевр Имре Штейндля на берегу реки и прогулка в золотой час вдоль подсвеченной набережной Пешта.",
      "longDescription": "Завершённый в 1904 году с почти семьюстами залами и сорока килограммами сусального золота на Парадной лестнице, Венгерский парламент служит центром панорамы Дуная под охраной ЮНЕСКО. Совместите экскурсию к Святой Короне с вечерней поездкой на трамвае № 2 вдоль сияющего берега.",
      "bestTimeToVisit": "Экскурсия внутрь ближе к вечеру, а затем подсветка в синий час",
      "insiderTip": "Покупайте билеты внутрь Парламента онлайн за несколько недель на официальном портале jegymester.hu — в день визита мест почти не бывает."
    },
    "zh": {
      "shortDescription": "施泰因德尔·伊姆雷的新哥特式临河杰作，衔接金色时刻华灯初上的佩斯多瑙河堤漫步。",
      "longDescription": "落成于 1904 年、拥有近七百间厅室并在主楼梯饰以四十公斤金箔的匈牙利国会大厦，是世界遗产多瑙河岸全景的核心地标。将分时入内瞻仰圣王冠的导览与暮色中乘 2 路有轨电车巡游河岸完美结合。",
      "bestTimeToVisit": "傍晚前预约室内参观，出馆后衔接蓝调时刻河岸夜景",
      "insiderTip": "务必提前数周通过官方平台 jegymester.hu 在线预订国会内部门票，现场极少余票。"
    }
  },
  "hu-budapest-04": {
    "de": {
      "shortDescription": "Eine eisenüberwölbte Markthalle von 1897 voller geschützter Paprika und Mangalica-Spezialitäten, gepaart mit literarischen Kaffeehäusern.",
      "longDescription": "Gekrönt von farbenfrohen Zsolnay-Dachziegeln an der Freiheitsbrücke vereint Budapests Große Markthalle Bauern, Paprikahändler und Lángos-Bäcker unter einem imposanten Hallendach. Danach locken Dobos-Torte und Espresso in den Grand Cafés der Pester Belle Époque.",
      "bestTimeToVisit": "Dienstag bis Freitag vormittags (08:30–11:00 Uhr); sonntags geschlossen",
      "insiderTip": "Kaufen Sie an Ständen im Erdgeschoss abseits des Haupteingangs zu fairen lokalen Preisen versiegelte Dosen geschützter edelsüßer Paprika aus Kalocsa oder Szeged."
    },
    "es": {
      "shortDescription": "Un mercado abovedado en hierro de 1897 repleto de pimentón con DOP y embutidos de Mangalica, seguido por cafés literarios de mesas de mármol.",
      "longDescription": "Rematado con tejas cerámicas Zsolnay junto al Puente de la Libertad, el Mercado Central reúne a agricultores, vendedores de pimentón y hornos de lángos bajo una gran nave. Complete la degustación con tarta Dobos y café en los grandes cafés Belle Époque de Pest.",
      "bestTimeToVisit": "Mañanas de martes a viernes (08:30–11:00); cerrado los domingos",
      "insiderTip": "Compre en puestos de la planta baja alejados de la entrada principal para encontrar precios locales honestos en latas precintadas de pimentón dulce DOP de Kalocsa o Szeged."
    },
    "ru": {
      "shortDescription": "Железный сводчатый рынок 1897 года с защищённой паприкой и деликатесами из мангалицы в паре с литературными кофейнями Пешта.",
      "longDescription": "Увенчанный цветной керамической черепицей Жолнаи у моста Свободы, Центральный рынок собирает под одним высоким нефом фермеров, торговцев паприкой и пекарей лангоша. Продолжите дегустацию тортом Добош и эспрессо в гранд-кафе Прекрасной эпохи.",
      "bestTimeToVisit": "Утром со вторника по пятницу (08:30–11:00); по воскресеньям закрыто",
      "insiderTip": "Покупайте запечатанные банки сладкой паприки с защищённым происхождением из Калочи или Сегеда на первом этаже вдали от главного входа — там честные местные цены."
    },
    "zh": {
      "shortDescription": "1897 年铁构穹顶中央市场汇集原产地红椒与曼加利察腌肉，再续大理石桌面的佩斯文学咖啡馆时光。",
      "longDescription": "坐落于自由桥畔、覆以绚丽若尔瑙伊彩瓦的布达佩斯中央大市场，将农户、红椒商贩与兰戈什烘焙摊汇聚于高耸大厅之中。品尝市集风味后，不妨步入佩斯美好年代老牌咖啡馆享用多博什蛋糕与浓缩咖啡。",
      "bestTimeToVisit": "周二至周五上午（08:30–11:00）；周日休市",
      "insiderTip": "避开正门区域，在一层靠里摊位选购密封包装的考洛乔或塞格德原产地甜红椒粉，价格更地道实惠。"
    }
  },
  "hu-budapest-05": {
    "de": {
      "shortDescription": "Pastellfarbene Barockgassen, Galerien am Flussufer und eine königliche Höhenburg über der markanten Hufeisenbiegung des Donauknies.",
      "longDescription": "Nur vierzig Minuten nördlich von Budapest mit der Vorortbahn H5 bewahrt Szentendre mediterran gefärbte Barock-Kaufmannshäuser, orthodoxe Kirchtürme und Keramikateliers. Weiter stromaufwärts eröffnet die Zitadelle von Visegrád weite Ausblicke über Pilis- und Börzsöny-Gebirge.",
      "bestTimeToVisit": "April bis Oktober werktags für geöffnete Flussufer-Ateliers und klare Fernsicht im Tal",
      "insiderTip": "Nehmen Sie in den warmen Monaten eine Strecke per MAHART-Tragflügelboot oder Ausflugsschiff und kehren Sie mit der H5 zurück, um das Donauknie vom Wasser aus zu erleben."
    },
    "es": {
      "shortDescription": "Callejuelas barrocas en tonos pastel, galerías junto al río y una ciudadela real sobre la espectacular curva en herradura del Recodo del Danubio.",
      "longDescription": "A solo cuarenta minutos al norte de Budapest en el tren suburbano H5, Szentendre conserva casas barrocas de aire mediterráneo, campanarios ortodoxos y talleres de cerámica. Siga río arriba hasta la Ciudadela de Visegrád para contemplar el Danubio abrirse paso entre las colinas de Pilis y Börzsöny.",
      "bestTimeToVisit": "Días laborables de abril a octubre para estudios abiertos junto al río y cielos despejados",
      "insiderTip": "En los meses cálidos haga un trayecto en barco o hidroala MAHART y regrese en el tren H5 para contemplar el Recodo del Danubio desde el agua."
    },
    "ru": {
      "shortDescription": "Пастельные барочные улочки, прибрежные галереи и королевская цитадель на вершине над эффектной подковой Излучины Дуная.",
      "longDescription": "Всего в сорока минутах к северу от Будапешта по линии пригородного поезда H5 Сентендре бережёт средиземноморские оттенки купеческого барокко, православные колокольни и мастерские керамики. Выше по течению цитадель Вишеграда открывает панорамы холмов Пилиш и Бёржёнь.",
      "bestTimeToVisit": "Будни с апреля по октябрь ради открытых мастерских у реки и ясных видов долины",
      "insiderTip": "В тёплые месяцы проделайте один путь на судне на подводных крыльях или прогулочном теплоходе MAHART, а обратно вернитесь поездом H5, чтобы увидеть Излучину Дуная с воды."
    },
    "zh": {
      "shortDescription": "粉彩巴洛克石巷、河畔画廊与守护多瑙河壮丽马蹄弯道的山顶王家城堡。",
      "longDescription": "从布达佩斯乘 H5 城郊列车向北仅四十分钟，圣安德烈保留着地中海色调的巴洛克商宅、东正教堂尖顶与陶艺工坊。继续溯流前往维谢格拉德古堡，俯瞰多瑙河切穿皮利什与伯尔热尼群山的壮阔河湾。",
      "bestTimeToVisit": "4 月至 10 月工作日，河畔画室敞开且河谷视野通透",
      "insiderTip": "暖季建议单程搭乘 MAHART 客运水翼船或慢船，返程乘 H5 列车，从水面视角尽览多瑙河湾。"
    }
  },
  "hu-balaton-01": {
    "de": {
      "shortDescription": "Eine Doppelturm-Abtei des 11. Jahrhunderts auf einer vulkanischen Halbinsel mitten im Balaton, umgeben von duftenden Lavendelfeldern.",
      "longDescription": "1055 von König Andreas I. gegründet – dessen Gründungsurkunde die ältesten überlieferten ungarischen Schriftwörter enthält – blickt die Abtei Tihany über türkis schimmernde Flachwasser auf beiden Seiten des Sees. Spazieren Sie über die Promenade zum Krater-Binnensee und zu reetgedeckten Handwerkerhäusern.",
      "bestTimeToVisit": "Mitte Juni zur Lavendelblüte oder klare Septembermorgen",
      "insiderTip": "Besuchen Sie die ruhige romanische Unterkirche (Krypta von 1055) in der Abtei, bevor Sie die Pisky-Promenade hinunter zum Binnensee gehen."
    },
    "es": {
      "shortDescription": "Una abadía de torres gemelas del siglo XI sobre una península volcánica que divide el lago Balaton, rodeada de fragantes campos de lavanda.",
      "longDescription": "Fundada en 1055 por el rey Andrés I —cuya carta fundacional conserva las palabras escritas en húngaro más antiguas que existen—, la Abadía de Tihany domina aguas turquesas a ambos lados del lago. Pasee hasta el Lago Interior volcánico y las casitas artesanas con tejado de junco.",
      "bestTimeToVisit": "Mediados de junio para la floración de la lavanda o mañanas frescas de septiembre",
      "insiderTip": "Visite la serena cripta románica de 1055 dentro de la Abadía antes de caminar por el paseo Pisky hacia el Lago Interior."
    },
    "ru": {
      "shortDescription": "Аббатство XI века с двумя башнями на вулканическом полуострове, делящем Балатон, в окружении душистых лавандовых полей.",
      "longDescription": "Основанное в 1055 году королём Андрашем I — чья учредительная грамота хранит древнейшие письменные венгерские фразы, — аббатство Тихань возвышается над бирюзовыми мелководьями по обе стороны озера. Пройдитесь по променаду к кратерному Внутреннему озеру и домам под камышовыми крышами.",
      "bestTimeToVisit": "Середина июня во время цветения лаванды или ясные сентябрьские утра",
      "insiderTip": "Загляните в тихую романскую крипту 1055 года внутри аббатства перед прогулкой по променаду Пишки к Внутреннему озеру."
    },
    "zh": {
      "shortDescription": "矗立于分隔巴拉顿湖火山半岛之上的十一世纪双塔修道院，四周环绕芬芳薰衣草田。",
      "longDescription": "由安德烈一世建于 1055 年（其拉丁—匈牙利语建院宪章留存着现存最古老的书面匈牙利语词句），蒂豪尼修道院同时俯瞰半岛两侧碧蓝浅湖。沿石砌步道漫步至火山口内湖与芦苇顶手工艺小屋。",
      "bestTimeToVisit": "6 月中旬薰衣草盛放期，或秋高气爽的 9 月清晨",
      "insiderTip": "先探访修道院内幽静的 1055 年罗马式地下墓室，再沿皮什基步道下行前往内湖。"
    }
  },
  "hu-balaton-02": {
    "de": {
      "shortDescription": "Tafelbergartige Basalthügel am Nordufer des Balaton, Heimat mineralischer Olaszrizling- und seltener Kéknyelű-Weißweine.",
      "longDescription": "Von urzeitlichen Vulkanen geformt, speichern Badacsonys dunkle Basaltorgeln die Nachmittagssonne und strahlen Wärme über die Weinbergsterrassen aus. Wandern Sie zum Kisfaludy-Aussichtsturm und lassen Sie den Tag auf einer Weinterrasse mit dem raren autochthonen Kéknyelű ausklingen.",
      "bestTimeToVisit": "Später Nachmittag zur goldenen Stunde von Mai bis Oktober",
      "insiderTip": "Bestellen Sie einen gekühlten Fröccs (trockene Olaszrizling-Schorle) oder fragen Sie gezielt nach Kéknyelű – einer seltenen weißen Rebsorte, die fast nur an den Hängen von Badacsony gedeiht."
    },
    "es": {
      "shortDescription": "Cerros volcánicos de basalto en la orilla norte del Balaton, hogar de blancos minerales Olaszrizling y del escaso Kéknyelű.",
      "longDescription": "Modelados por antiguas erupciones, los órganos de basalto oscuro de Badacsony acumulan el sol de la tarde y lo irradian sobre viñedos en terrazas. Suba al mirador Kisfaludy antes de acomodarse en una terraza vinícola sirviendo el raro blanco autóctono Kéknyelű.",
      "bestTimeToVisit": "Hora dorada de última hora de la tarde de mayo a octubre",
      "insiderTip": "Pida un fröccs frío (vino seco Olaszrizling con soda) o pregunte específicamente por el Kéknyelű, una uva blanca singular cultivada casi exclusivamente en las laderas de Badacsony."
    },
    "ru": {
      "shortDescription": "Столовые базальтовые холмы северного берега Балатона — родина хрустящего минерального Оласрислинга и редкого белого Кекньелю.",
      "longDescription": "Сложенные древними вулканами тёмные базальтовые «органы» Бадачоня накапливают дневное тепло и отдают его террасным виноградникам. Поднимитесь к смотровой башне Кишфалуди, а затем отдохните на винной террасе с бокалом редкого автохтонного Кекньелю.",
      "bestTimeToVisit": "Предзакатный золотой час с мая по октябрь",
      "insiderTip": "Закажите охлаждённый фрёч (сухой Оласрислинг с газированной водой) или спросите именно Кекньелю — редкий белый сорт, выращиваемый почти исключительно на склонах Бадачоня."
    },
    "zh": {
      "shortDescription": "俯冲巴拉顿湖北岸的平顶火山玄武岩丘，孕育矿物感清爽的意大利雷司令与珍稀青茎白葡萄酒。",
      "longDescription": "远古火山喷发造就了巴达乔尼深色玄武岩柱群，午后蓄积阳光并将暖意回馈给临湖梯田葡萄园。先登基什法卢迪观景台远眺，再落座山坡酒庄露台细品罕见的本土青茎白葡萄酒。",
      "bestTimeToVisit": "5 月至 10 月傍晚金色时刻",
      "insiderTip": "来一杯冰镇白葡萄酒苏打，或指名品尝几乎只生长在巴达乔尼山坡上的珍稀本土白葡萄品种青茎酒。"
    }
  },
  "hu-balaton-03": {
    "de": {
      "shortDescription": "Europas größter biologisch aktiver natürlicher Thermalsee, in dem das ganze Jahr über karminrote Seerosen auf 24–38 °C warmem Wasser blühen.",
      "longDescription": "Gespeist von einer tiefen Karstkraterquelle, die den gesamten 4,4 Hektar großen See alle drei Tage vollständig erneuert, lässt Hévíz Badegäste unter hölzernen Jugendstil-Badehäusern schweben – selbst wenn Winterschnee auf den Baumkronen liegt.",
      "bestTimeToVisit": "Frühmorgendlicher Dampfnebel im Herbst und Winter oder ruhige Werktagsmorgen im Sommer",
      "insiderTip": "Leihen Sie am Eingang einen klassischen Schwimmring aus, um im tieferen Mittelbereich ganz mühelos im warmen Wasser zu treiben."
    },
    "es": {
      "shortDescription": "El mayor lago termal natural biológicamente activo de Europa, donde nenúfares carmesí florecen todo el año sobre aguas a 24–38 °C.",
      "longDescription": "Alimentado por un profundo cráter kárstico que renueva por completo sus 4,4 hectáreas cada tres días, Hévíz permite flotar suavemente bajo pabellones modernistas de madera incluso cuando la nieve invernal cubre los árboles circundantes.",
      "bestTimeToVisit": "Bruma de primera hora en otoño e invierno o mañanas laborables tranquilas en verano",
      "insiderTip": "Alquile un aro flotador clásico en la entrada para dejarse llevar sin esfuerzo en la zona central más profunda."
    },
    "ru": {
      "shortDescription": "Крупнейшее в Европе биологически активное природное термальное озеро, где алые кувшинки цветут над водой 24–38 °C круглый год.",
      "longDescription": "Питаемое глубоким карстовым кратерным источником, полностью обновляющим все 4,4 гектара озера за три дня, озеро Хевиз позволяет плавно держаться на воде под деревянными купальнями модерна даже когда зимний снег укрывает лес вокруг.",
      "bestTimeToVisit": "Ранний утренний туман осенью и зимой или спокойные будние утра летом",
      "insiderTip": "Возьмите на входе классический поролоновый круг, чтобы без усилий отдыхать в глубокой центральной части озера."
    },
    "zh": {
      "shortDescription": "欧洲最大的生物活性天然温泉湖，四季常年可见绯红睡莲盛开在 24–38°C 地热温水之上。",
      "longDescription": "深层喀斯特火山口泉眼每三天便将整座 4.4 公顷湖水彻底更新一次。即便冬雪轻覆四周树冠，泳客依然能在木质新艺术风格浴亭下悠然漂浮于温润泉水中。",
      "bestTimeToVisit": "秋冬清晨赏水雾缭绕，或夏季工作日清早享宁静湖面",
      "insiderTip": "在入口租一个经典泡沫浮圈，便可在较深的湖心水域轻松漂浮而不必费力踩水。"
    }
  },
  "hu-balaton-04": {
    "de": {
      "shortDescription": "Geschütztes Hirtental mit weiß getünchten Kalkstein-Bauernhäusern, vulkanischen Felsenmeeren und sonntäglichen Bauernmärkten.",
      "longDescription": "Knapp landeinwärts vom Nordufer gelegen, gilt das Káli-Becken oft als Ungarns Provence – es verbindet stille Steindörfer wie Köveskál, Mindszentkálla und das Sandstein-Felsenmeer von Szentbékkálla mit bodenständiger Hofküche.",
      "bestTimeToVisit": "Sonntagmorgen für den Liliomkert-Markt in Káptalantóti oder Radtouren von Frühling bis Herbst",
      "insiderTip": "Reservieren Sie für das Wochenende zwei Tage im Voraus ein Mittagessen in Köveskál und betreten Sie den schaukelnden Wackelstein „Ingókő“ in Szentbékkálla."
    },
    "es": {
      "shortDescription": "Valle pastoral protegido de casas calizas encaladas, mares de bloques volcánicos y mercados campesinos dominicales.",
      "longDescription": "Resguardada justo al interior de la ribera norte, la cuenca de Káli es llamada la Provenza húngara: une aldeas de piedra como Köveskál, Mindszentkálla y el mar de rocas de Szentbékkálla con cocinas rurales de producto local.",
      "bestTimeToVisit": "Domingos por la mañana para el mercado Liliomkert de Káptalantóti o rutas ciclistas en primavera y otoño",
      "insiderTip": "Reserve almuerzo en Köveskál con dos días de antelación en fines de semana y suba a la roca oscilante «Ingókő» en Szentbékkálla."
    },
    "ru": {
      "shortDescription": "Охраняемая пасторальная долина побелённых известняковых усадеб, вулканических каменных полей и воскресных фермерских рынков.",
      "longDescription": "Спрятанная чуть в глубине от северного берега котловина Кали — «венгерский Прованс» — соединяет тихие каменные деревни Кёвешкал, Миндсенткалла и «каменное море» Сентбеккаллы с деревенскими кухнями «с фермы на стол».",
      "bestTimeToVisit": "Воскресные утра ради рынка Лилиомкерт в Капталантоти или велопрогулки с весны до осени",
      "insiderTip": "В выходные бронируйте обед в Кёвешкале за два дня и обязательно встаньте на качающийся камень «Ингокё» в Сентбеккалле."
    },
    "zh": {
      "shortDescription": "受保护的田园山谷汇聚白墙石灰岩农舍、火山巨石阵与周日乡间农夫市集。",
      "longDescription": "藏身巴拉顿湖北岸内陆的卡利盆地常被誉为“匈牙利普罗旺斯”，将克韦什卡尔、明森特卡拉等幽静石村、圣贝卡拉砂岩奇石海与乡间农场餐桌串联一体。",
      "bestTimeToVisit": "周日上午逛卡普陶兰托蒂百花园市集，或春秋骑行游览",
      "insiderTip": "周末前往克韦什卡尔用餐请提前两天订位，并去圣贝卡拉亲身踏上会轻轻晃动的天然平衡巨石。"
    }
  },
  "hu-balaton-05": {
    "de": {
      "shortDescription": "Barocke Adelsresidenz mit Ungarns einziger unversehrt erhaltener Adelsbibliothek von über 80.000 ledergebundenen Bänden.",
      "longDescription": "Ab 1745 von der Familie Festetics am Westufer des Balaton erbaut, vereint das 101-Zimmer-Barockschloss einen Englischen Park, ein historisches Kutschenmuseum und die aus Eiche geschnitzte Helikon-Bibliothek, die den Zweiten Weltkrieg wie durch ein Wunder unversehrt überstand.",
      "bestTimeToVisit": "Ganzjähriges Highlight bei Regenwetter; am ruhigsten dienstags bis donnerstags vormittags",
      "insiderTip": "Kombinieren Sie die Prunksäle des Schlosses mit dem Palmenhaus-Gewächshaus und der historischen Kutschensammlung im hinteren Hof."
    },
    "es": {
      "shortDescription": "Residencia aristocrática barroca que alberga la única biblioteca nobiliaria intacta de Hungría, con más de 80.000 volúmenes encuadernados en piel.",
      "longDescription": "Levantado por la familia Festetics a partir de 1745 en el extremo occidental del Balaton, este palacio barroco de 101 salas rodea un parque inglés, un museo histórico de carruajes y la Biblioteca Helikon tallada en roble, salvada milagrosamente durante la Segunda Guerra Mundial.",
      "bestTimeToVisit": "Visita ideal todo el año en días lluviosos; más tranquila de martes a jueves por la mañana",
      "insiderTip": "Combine los salones principales del palacio con el invernadero de palmeras y la Colección Histórica de Carruajes en el patio trasero."
    },
    "ru": {
      "shortDescription": "Барочная аристократическая резиденция с единственной в Венгрии уцелевшей дворянской библиотекой на более чем 80 000 кожаных томов.",
      "longDescription": "Построенный родом Фештетичей с 1745 года у западной оконечности Балатона барочный дворец на 101 зал окружён английским парком, музеем исторических карет и резной дубовой библиотекой «Геликон», чудом уцелевшей в годы Второй мировой войны.",
      "bestTimeToVisit": "Круглый год отлично подходит для дождливого дня; тише всего со вторника по четверг утром",
      "insiderTip": "Дополните осмотр парадных залов оранжереей Пальмового дома и собранием исторических экипажей в заднем дворе."
    },
    "zh": {
      "shortDescription": "巴洛克贵族宫殿珍藏着匈牙利唯一完整留存至今、逾八万册精装皮面古籍的贵族图书馆。",
      "longDescription": "菲什特蒂奇家族自 1745 年起于巴拉顿湖西端兴建的 101 间厅室巴洛克宫殿，环绕英式园林、历史马车博物馆与二战期间奇迹般完好无损的橡木雕花赫利孔图书馆。",
      "bestTimeToVisit": "全年皆宜的雨天优选；周二至周四上午游人最少",
      "insiderTip": "参观主宫厅室之外，不妨一并游览后庭院的棕榈温室与历史马车珍藏馆。"
    }
  },
  "hu-tokaj-01": {
    "de": {
      "shortDescription": "Jahrhundertealte Rhyolithtuff-Weinlabyrinthe mit edlem Kellerschimmel, in denen trockener Furmint und goldener Tokaji Aszú ausgeschenkt werden.",
      "longDescription": "1737 per königlichem Erlass als weltweit erste abgegrenzte Weinregion klassifiziert, verdankt Tokaj-Hegyalja seine vibrierende Mineralität erloschenen Vulkanen und Herbstnebeln von Bodrog und Theiß. Steigen Sie in 12 °C kühle, kerzenbeleuchtete Gänge wie den historischen Rákóczi-Keller hinab.",
      "bestTimeToVisit": "Ganzjährig in den unterirdischen Vulkankellern; besonders atmosphärisch zur Lese im September–Oktober",
      "insiderTip": "Nehmen Sie selbst im Juli einen leichten Pullover mit – die Tuffsteinstollen halten konstant 11–12 °C und 90 % Luftfeuchtigkeit."
    },
    "es": {
      "shortDescription": "Laberintos centenarios excavados en toba riolítica cubiertos de moho noble que sirven Furmint seco y dorado Tokaji Aszú.",
      "longDescription": "Clasificada por decreto real en 1737 como la primera región vinícola delimitada del mundo, Tokaj-Hegyalja debe su mineralidad vibrante a volcanes extintos y nieblas otoñales de los ríos Bodrog y Tisza. Descienda a galerías a 12 °C a la luz de las velas como la histórica Bodega Rákóczi.",
      "bestTimeToVisit": "Bodegas volcánicas interiores todo el año; máximo ambiente durante la vendimia de septiembre y octubre",
      "insiderTip": "Lleve un jersey ligero incluso en julio: los túneles de toba riolítica mantienen 11–12 °C constantes y un 90 % de humedad."
    },
    "ru": {
      "shortDescription": "Многовековые винные лабиринты в риолитовом туфе под покровом благородной плесени, где наливают сухой Фурминт и золотой Токай Асу.",
      "longDescription": "Признанный королевским указом 1737 года первым в мире классифицированным винодельческим регионом, Токай-Хедьалья обязан яркой минеральностью потухшим вулканам и осенним туманам Бодрога и Тисы. Спуститесь при свечах в 12-градусные галереи вроде исторического погреба Ракоци.",
      "bestTimeToVisit": "Подземные вулканические погреба круглый год; особая атмосфера во время сбора урожая в сентябре–октябре",
      "insiderTip": "Возьмите лёгкий свитер даже в июле — в туфовых тоннелях постоянно держатся 11–12 °C и 90 % влажности."
    },
    "zh": {
      "shortDescription": "覆满高贵酒窖霉菌的百年流纹凝灰岩地下迷宫，呈上干型富尔民特与金色托卡伊贵腐甜酒。",
      "longDescription": "1737 年经王室敕令成为全球首个法定划界葡萄酒产区，托卡伊-海吉奥尧凭借死火山土壤与博德罗格河、蒂萨河秋雾成就凌厉矿物感。步入常年 12°C 烛光摇曳的拉科齐古窖体验向导品鉴。",
      "bestTimeToVisit": "地下火山酒窖全年宜访；9–10 月葡萄采收季氛围最盛",
      "insiderTip": "即便盛夏七月也要备件薄毛衣——凝灰岩酒窖常年保持 11–12°C 低温与 90% 湿度。"
    }
  },
  "hu-tokaj-02": {
    "de": {
      "shortDescription": "Spiegelglatte Altarme und Auwälder, wo der Bodrog am Fuß des vulkanischen Kopasz-Berges in die Theiß mündet.",
      "longDescription": "Gleiten Sie mit einem geführten Kanu durch weidengesäumte Wasserarme des Landschaftsschutzgebiets Bodrogzug – Heimat von Seeadlern, Reihern und Eisvögeln – und steigen Sie anschließend auf Tokajs terrassierten Hausberg für Panoramen über die Große Tiefebene.",
      "bestTimeToVisit": "Morgens von April bis Oktober für spiegelnde Wasseroberflächen und aktive Vogelwelt",
      "insiderTip": "Buchen Sie einen örtlichen Wassertourenführer in Tokaj – die stillen Flutkanäle wechseln saisonal ihre Tiefe und bergen nistende Vögel, die man am besten lautlos beobachtet."
    },
    "es": {
      "shortDescription": "Meandros como espejos y bosques de ribera donde el Bodrog se une al Tisza al pie del cono volcánico de la colina Kopasz.",
      "longDescription": "Reme en una canoa guiada por los canales bordeados de sauces del Área Protegida de Bodrogzug —hogar de pigargos europeos, garzas y martines pescadores— antes de subir a la colina aterrazada de Tokaj para divisar la Gran Llanura.",
      "bestTimeToVisit": "Mañanas de abril a octubre para reflejos en calma y fauna aviar activa",
      "insiderTip": "Contrate un guía local de rutas acuáticas en Tokaj: los canales inundados cambian de profundidad según la estación y albergan aves nidificantes que conviene observar en silencio."
    },
    "ru": {
      "shortDescription": "Зеркальные старицы и пойменные леса, где Бодрог вливается в Тису у подножия вулканического конуса холма Копас.",
      "longDescription": "Пройдите на каноэ с гидом по обрамлённым ивами протокам заказника Бодрогзуг — дому орланов-белохвостов, цапель и зимородков, — а затем поднимитесь на террасный холм Токая ради панорамы Большой равнины.",
      "bestTimeToVisit": "Утром с апреля по октябрь ради зеркальной воды и активных птиц",
      "insiderTip": "Закажите местного водного гида в Токае — глубина тихих проток меняется по сезонам, а гнездящихся птиц лучше наблюдать в полной тишине."
    },
    "zh": {
      "shortDescription": "在火山锥形科帕斯山脚，博德罗格河与蒂萨河交汇出镜面般宁静的牛轭湖水道与河漫滩森林。",
      "longDescription": "跟随向导划独木舟穿行柳树掩映的博德罗格祖格自然保护区湿地，寻访白尾海雕、苍鹭与翠鸟，随后登上托卡伊标志性梯田山坡俯瞰匈牙利大平原。",
      "bestTimeToVisit": "4 月至 10 月清晨，水面如镜且鸟类活跃",
      "insiderTip": "在托卡伊预约当地水上向导——幽静洪泛水道水深随季节变化，静默划行最利于观察筑巢水鸟。"
    }
  },
  "hu-tokaj-03": {
    "de": {
      "shortDescription": "Spätrenaissance-Flussburg der Fürsten von Siebenbürgen, verbunden mit einer der prächtigsten klassizistischen Bibliotheken Mitteleuropas.",
      "longDescription": "Mit dem markanten Roten Turm des 16. Jahrhunderts und der gemeißelten Perényi-Loggia direkt am Bodrog bildet Burg Sárospatak ein Kernstück der ungarischen Renaissance. Fünf Minuten entfernt bewahrt die 1531 gegründete Große Bibliothek des Reformierten Kollegiums seltene Wiegendrucke und Barockgloben.",
      "bestTimeToVisit": "Dienstag bis Sonntag ganzjährig; Morgenlicht betont das Mauerwerk des Roten Turms",
      "insiderTip": "Schließen Sie sich der kurzen Führung im Roten Turm an, um das Gewölbezimmer „Sub Rosa“ und den Blick über den Fluss zu erleben."
    },
    "es": {
      "shortDescription": "Fortaleza ribereña tardorrenacentista de los Príncipes de Transilvania junto a una de las bibliotecas neoclásicas más grandiosas de Europa Central.",
      "longDescription": "Conservando la emblemática Torre Roja del siglo XVI y la galería tallada Perényi junto al Bodrog, el Castillo de Sárospatak encarna el Renacimiento húngaro. A cinco minutos, la Gran Biblioteca pintada del Colegio Reformado (1531) custodia incunables y globos barrocos.",
      "bestTimeToVisit": "De martes a domingo todo el año; la luz matinal realza la cantería de la Torre Roja",
      "insiderTip": "Únase al breve recorrido guiado dentro de la Torre Roja para conocer la sala abovedada Sub Rosa y las vistas sobre el río."
    },
    "ru": {
      "shortDescription": "Позднеренессансная прибрежная крепость трансильванских князей и одна из величественнейших неоклассических библиотек Центральной Европы.",
      "longDescription": "Хранящий знаменитую Красную башню XVI века и резную лоджию Переньи на берегу Бодрога замок Шарошпатак стоит в центре истории венгерского Возрождения. В пяти минутах расписная Большая библиотека Реформатского коллегиума 1531 года хранит инкунабулы и барочные глобусы.",
      "bestTimeToVisit": "Со вторника по воскресенье круглый год; утренний свет подчёркивает кладку Красной башни",
      "insiderTip": "Присоединитесь к короткому подъёму с гидом в Красной башне ради сводчатого зала «Sub Rosa» и видов на реку."
    },
    "zh": {
      "shortDescription": "特兰西瓦尼亚亲王的晚期文艺复兴临河要塞，毗邻中欧最宏伟的新古典主义图书馆之一。",
      "longDescription": "博德罗格河畔的沙罗什帕塔克城堡完整保存着十六世纪标志性红塔与佩雷尼雕花凉廊，堪称匈牙利文艺复兴重镇。五分钟步程外，始建于 1531 年的归正会学院彩绘大图书馆珍藏稀世摇篮本古籍与巴洛克地球仪。",
      "bestTimeToVisit": "全年周二至周日开放；晨光最能映衬红塔石砌质感",
      "insiderTip": "参加红塔内的短程导览登楼，探访“玫瑰之下”穹顶密谋厅并俯瞰河景。"
    }
  },
  "hu-tokaj-04": {
    "de": {
      "shortDescription": "Vier übereinander gestaffelte Reihen dreieckiger Steinkellerportale in smaragdgrünen Grashügeln – eines der fotogensten Weindörfer Europas.",
      "longDescription": "Im 18. Jahrhundert von schwäbischen Winzern angelegt, umfassen die beiden UNESCO-Kellerdörfer Gombos-hegy und Kőporos bei Hercegkút fast 200 mehrstöckige Vulkantunnel unter moosbewachsenen Dreiecksgiebeln samt Kalvarienberg-Spazierweg.",
      "bestTimeToVisit": "Spätnachmittagssonne über dem grünen Hang; für Familienkeller-Verkostungen vorab anrufen",
      "insiderTip": "Gehen Sie den sanften Kreuzweg mit vierzehn Stationen hinter den Kellern von Gombos-hegy hinauf bis zum Aussichtspunkt über alle vier Terrassenreihen."
    },
    "es": {
      "shortDescription": "Cuatro hileras escalonadas de portales triangulares de piedra enclavados en verdes colinas herbosas: uno de los pueblos bodegueros más fotogénicos de Europa.",
      "longDescription": "Fundados por viticultores suabos en el siglo XVIII, los dos núcleos bodegueros UNESCO de Gombos-hegy y Kőporos en Hercegkút reúnen casi 200 túneles volcánicos en varios niveles rematados por portales triangulares cubiertos de musgo y un viacrucis en la ladera.",
      "bestTimeToVisit": "Sol de última hora de la tarde sobre la ladera verde; llame con antelación para catas familiares",
      "insiderTip": "Suba el suave sendero de las catorce estaciones detrás de los portales de Gombos-hegy hasta el mirador superior que encuadra las cuatro terrazas."
    },
    "ru": {
      "shortDescription": "Четыре яруса треугольных каменных порталов винных погребов в зелёных травяных холмах — одна из самых фотогеничных винных деревень Европы.",
      "longDescription": "Созданные швабскими виноделами в XVIII веке два охраняемых ЮНЕСКО погребных ансамбля Гомбош-хедь и Кёпорош в Херцегкуте объединяют почти 200 многоуровневых вулканических тоннелей под мшистыми треугольными порталами и тропой Кальварии.",
      "bestTimeToVisit": "Предзакатное солнце на зелёном склоне; для семейных дегустаций звоните заранее",
      "insiderTip": "Поднимитесь по пологой тропе из четырнадцати станций за порталами Гомбош-хедь к вершинной точке, откуда видны все четыре террасы сразу."
    },
    "zh": {
      "shortDescription": "四层阶梯状排列于翡翠草坡中的三角形石砌酒窖门廊，堪称欧洲最具画面感的酒庄古村之一。",
      "longDescription": "十八世纪由施瓦本酒农营建的赫尔采格库特双子世界遗产酒窖村（贡博什山与克波罗什），共包含近两百条多层火山岩地道，覆满青苔的三角石门上方更设有山坡苦路步道。",
      "bestTimeToVisit": "午后斜阳洒满绿坡时最佳；家庭酒窖品鉴请提前致电",
      "insiderTip": "沿贡博什山酒窖门廊后方的十四站缓坡步道登上山顶观景台，可将四层阶梯酒窖尽收一镜。"
    }
  },
  "hu-tokaj-05": {
    "de": {
      "shortDescription": "Grand-Cru-Vulkanlagen rund um ein ruhiges barockes Weindorf und eine der schönsten restaurierten Synagogen Ungarns von 1795.",
      "longDescription": "Seit Jahrhunderten das angesehene Herz der berühmtesten Einzellagen Tokajs wie Szent Tamás und Betsek, verbindet Mád stilvolle Weingut-Verkostungsräume mit der preisgekrönt restaurierten Barocksynagoge und dem benachbarten Rabbinerhaus.",
      "bestTimeToVisit": "Mittwoch bis Sonntag am späten Vormittag für die Synagogenführung mit anschließendem Mittagessen im Weingut",
      "insiderTip": "Verkosten Sie einen trockenen Lagen-Furmint aus Mád neben einem 6-Puttonyos-Aszú, um zu erleben, wie das vulkanische Zeolithgestein beide Stile prägt."
    },
    "es": {
      "shortDescription": "Viñedos volcánicos grand cru rodeando un sereno pueblo barroco y una de las sinagogas restauradas de 1795 más notables de Hungría.",
      "longDescription": "Corazón histórico de pagos célebres de Tokaj como Szent Tamás y Betsek, Mád combina salas de cata de fincas boutique con su premiada sinagoga barroca restaurada y la casa rabínica vecina.",
      "bestTimeToVisit": "Final de la mañana de miércoles a domingo para visitar la sinagoga antes de almorzar en bodega",
      "insiderTip": "Cate un Furmint seco de parcela única de Mád junto a un Aszú de 6 Puttonyos para apreciar cómo la roca volcánica zeolítica moldea ambos estilos."
    },
    "ru": {
      "shortDescription": "Вулканические виноградники гран крю вокруг спокойной барочной винной деревни и одной из лучших отреставрированных синагог Венгрии 1795 года.",
      "longDescription": "Издавна престижное сердце знаменитых отдельных виноградников Токая, таких как Сент Тамаш и Бечек, деревня Мад сочетает камерные дегустационные залы с отмеченной наградами барочной синагогой и соседним домом раввина.",
      "bestTimeToVisit": "Позднее утро со среды по воскресенье для осмотра синагоги с последующим обедом на винодельне",
      "insiderTip": "Попробуйте сухой Фурминт с одного участка Мада рядом с 6-путоньовым Асу, чтобы почувствовать влияние вулканических цеолитовых пород на оба стиля."
    },
    "zh": {
      "shortDescription": "特级火山葡萄园环抱幽静巴洛克酒村，以及匈牙利修复最精美的 1795 年犹太会堂之一。",
      "longDescription": "作为圣托马什、贝切克等托卡伊顶级单一园核心所在，马德村将精品庄园品酒室、屡获殊荣的巴洛克修复犹太会堂与邻近拉比故居和谐相融。",
      "bestTimeToVisit": "周三至周日上午晚些时候先参观会堂，再于酒窖享用午餐",
      "insiderTip": "不妨将马德单一园干型富尔民特与 6 篓贵腐酒同台品鉴，感受当地火山沸石如何同时塑造干甜两极风味。"
    }
  },
  "hu-eger-01": {
    "de": {
      "shortDescription": "Eine geschichtsträchtige Höhenburg über pastellfarbenen Barockplätzen, der monumentalen Lyzeumsbibliothek und Europas nördlichstem osmanischem Minarett.",
      "longDescription": "Berühmt für die Belagerung von 1552, überblickt die Burg Eger Terrakottadächer, den Dobó-István-Platz, die mächtige klassizistische Basilika und das schlanke, 40 Meter hohe Sandsteinminarett aus dem 17. Jahrhundert.",
      "bestTimeToVisit": "Morgens auf den Burgmauern, nachmittags in der Lyzeumsbibliothek und Camera Obscura",
      "insiderTip": "Steigen Sie bis ins oberste Stockwerk des Eszterházy-Lyzeums zur funktionierenden Camera Obscura aus dem 18. Jahrhundert, die Live-Panoramen von Eger projiziert."
    },
    "es": {
      "shortDescription": "Una célebre fortaleza sobre la colina dominando plazas barrocas pastel, la monumental Biblioteca del Liceo y el minarete otomano más septentrional de Europa.",
      "longDescription": "Famoso por el asedio de 1552 recordado en la literatura húngara, el Castillo de Eger domina tejados de terracota, la plaza Dobó István, la gran basílica y el esbelto minarete de arenisca de 40 metros conservado desde el siglo XVII.",
      "bestTimeToVisit": "Murallas del castillo por la mañana, seguidas de la Biblioteca del Liceo y la Camera Obscura por la tarde",
      "insiderTip": "Suba a la última planta del Liceo Eszterházy para ver en funcionamiento la Camera Obscura del siglo XVIII proyectando escenas en vivo de Eger."
    },
    "ru": {
      "shortDescription": "Легендарная крепость на холме над пастельными барочными площадями, монументальной библиотекой Лицея и самым северным османским минаретом Европы.",
      "longDescription": "Прославленная осадой 1552 года в венгерской литературе Эгерская крепость возвышается над терракотовыми крышами, площадью Добо Иштвана, величественной базиликой и стройным 40-метровым минаретом XVII века.",
      "bestTimeToVisit": "Утром крепостные стены, днём библиотека Лицея и камера-обскура",
      "insiderTip": "Поднимитесь на верхний этаж Лицея Эстерхази к действующей камере-обскуре XVIII века, проецирующей живые панорамы Эгера."
    },
    "zh": {
      "shortDescription": "传奇山顶要塞俯瞰粉彩巴洛克广场、宏伟学园图书馆与欧洲最北端的奥斯曼宣礼塔。",
      "longDescription": "因匈牙利文学铭记的 1552 年守城之战闻名遐迩，埃格尔城堡俯瞰红瓦老城、多博·伊什特万广场、恢弘大教堂与十七世纪留存至今的 40 米纤细砂岩宣礼塔。",
      "bestTimeToVisit": "上午漫步城堡城墙，午后参观学园图书馆与暗箱观景室",
      "insiderTip": "登上埃斯特哈齐学园顶楼，体验建于十八世纪至今仍可运转的光学暗箱，欣赏实时投影的埃格尔全景。"
    }
  },
  "hu-eger-02": {
    "de": {
      "shortDescription": "Ein hufeisenförmiges Tal mit fast zweihundert in Tuffstein gehauenen Weinkellern für samtigen Egri Bikavér und frischen Egri Csillag.",
      "longDescription": "Zwanzig Gehminuten vom Zentrum Egers bildet das Tal der Schönen Frauen ein geselliges Amphitheater familiengeführter Vulkankeller. Verkosten Sie Superior- und Grand-Superior-Cuvées des Egri Bikavér („Stierblut“) zu regionalen Käsen und langsam geschmorten Gerichten.",
      "bestTimeToVisit": "Ganzjährig vom späten Nachmittag bis zum frühen Abend; gemütliche Gewölbe im Winter",
      "insiderTip": "Lassen Sie süße Touristenkaraffen stehen und fragen Sie Familienwinzer nach trockenem, als Superior klassifiziertem Egri Bikavér oder holzgereiftem Egri Csillag."
    },
    "es": {
      "shortDescription": "Un valle en herradura horadado con casi doscientas bodegas en toba donde se sirven el aterciopelado Egri Bikavér y el fresco Egri Csillag.",
      "longDescription": "A veinte minutos a pie del centro de Eger, Szépasszony-völgy forma un animado anfiteatro de bodegas volcánicas familiares. Deguste mezclas Superior y Grand Superior de Egri Bikavér («Sangre de Toro») con quesos locales y guisos pausados.",
      "bestTimeToVisit": "De última hora de la tarde a primera de la noche todo el año; bóvedas acogedoras en invierno",
      "insiderTip": "Evite las jarras dulces turísticas y pida a los bodegueros familiares un Egri Bikavér seco con categoría Superior o un Egri Csillag criado en roble."
    },
    "ru": {
      "shortDescription": "Подковообразная долина, в туфовых склонах которой выбито почти двести винных погребов с бархатистым Эгри Бикавер и свежим Эгри Чиллаг.",
      "longDescription": "В двадцати минутах пешком от центра Эгера долина Красавиц образует радушный амфитеатр семейных вулканических погребов. Попробуйте купажи Superior и Grand Superior «Бычьей крови» (Egri Bikavér) с местными сырами и томлёными блюдами.",
      "bestTimeToVisit": "С позднего дня до раннего вечера круглый год; уютные сводчатые залы зимой",
      "insiderTip": "Не берите сладкие туристические графины — попросите у семейных виноделов сухой Эгри Бикавер категории Superior или выдержанный в дубе Эгри Чиллаг."
    },
    "zh": {
      "shortDescription": "马蹄形山谷凝灰岩壁中开凿着近两百座酒窖，斟满天鹅绒般醇厚的埃格尔公牛血与清爽埃格尔之星。",
      "longDescription": "距埃格尔市中心步行二十分钟，美人谷宛如一座热闹亲切的家族火山酒窖露天剧场。细品特级与超特级“公牛血”混酿红葡萄酒，搭配当地奶酪与慢炖风味菜肴。",
      "bestTimeToVisit": "全年皆宜于傍晚至初夜造访；冬日地下穹顶酒窖格外温暖惬意",
      "insiderTip": "避开偏甜的观光散装酒，向家族酿酒师点选干型特级认证的埃格尔公牛血或橡木桶陈酿埃格尔之星。"
    }
  },
  "hu-eger-03": {
    "de": {
      "shortDescription": "Hängende Kalksteingärten, ein märchenhaftes Neorenaissance-Schlosshotel über dem smaragdgrünen Hámori-See und Waldschmalspurbahnen.",
      "longDescription": "Tief im Bükk-Nationalpark eingebettet, vereint Lillafüred gepflegte Terrassengärten und Ungarns höchsten Wasserfall mit der Kalktuff-Annahöhle, Ruderbooten auf dem Hámori-See und Buchenwaldwegen durch das Karsthochland.",
      "bestTimeToVisit": "Mai bis Oktober für sattes Buchenlaub und kräftigen Wasserfall; goldenes Herbstlaub im Oktober",
      "insiderTip": "Steigen Sie durch die Hängenden Gärten direkt zum Eingang der Anna-Kalktuffhöhle hinab – einer von weltweit nur wenigen zugänglichen Pflanzenfossil-Travertinhöhlen."
    },
    "es": {
      "shortDescription": "Jardines colgantes calizos, un hotel palacio neorrenacentista sobre el lago esmeralda Hámori y trenes forestales de vía estrecha.",
      "longDescription": "Enclavado en el Parque Nacional de Bükk, Lillafüred combina jardines en terrazas y la cascada más alta de Hungría con la gruta de toba calcárea Anna, barcas de remos en el lago Hámori y senderos entre hayedos kársticos.",
      "bestTimeToVisit": "Mayo a octubre por el hayedo frondoso y el caudal de la cascada; follaje dorado en octubre",
      "insiderTip": "Baje por los jardines colgantes directamente hasta la entrada de la Cueva Anna, una de las pocas cuevas de travertino con fósiles vegetales visitables en el mundo."
    },
    "ru": {
      "shortDescription": "Висячие известняковые сады, сказочный дворец-отель неоренессанса над изумрудным озером Хамори и лесные узкоколейки.",
      "longDescription": "Укрытый в глубине национального парка Бюкк курорт Лиллафюред объединяет террасные сады и самый высокий водопад Венгрии с травертиновой пещерой Анны, лодками на озере Хамори и тропами в буковых лесах.",
      "bestTimeToVisit": "С мая по октябрь ради пышных буков и полноводного водопада; золотая листва в октябре",
      "insiderTip": "Спуститесь прямо через висячие сады ко входу в пещеру Анны — одну из немногих доступных в мире травертиновых пещер с окаменелыми отпечатками растений."
    },
    "zh": {
      "shortDescription": "石灰岩空中梯田花园、俯瞰翡翠哈莫里湖的童话新文艺复兴宫殿酒店与森林窄轨小火车。",
      "longDescription": "隐匿于比克国家公园深处的利洛菲赖德，将规整阶梯花园、匈牙利最高瀑布与钙华安娜溶洞、哈莫里湖手划木船及喀斯特山毛榉林步道融为一体。",
      "bestTimeToVisit": "5 月至 10 月林木葱郁、瀑布丰沛；10 月金秋红叶尤为迷人",
      "insiderTip": "穿过空中花园直接步入安娜钙华溶洞入口——全球极少数可供参观的植物化石钙华溶洞之一。"
    }
  },
  "hu-eger-04": {
    "de": {
      "shortDescription": "Europas größte zusammenhängende natürliche Grassteppe – ein UNESCO-Horizont mit Racka-Schafen, Ungarischem Grauvieh und Csikós-Pferdehirten.",
      "longDescription": "Östlich der Theiß bis zum ungebrochenen Horizont ausgebreitet, bewahrt der Nationalpark Hortobágy jahrhundertealte Hirtenkultur, die Neunbogige Steinbrücke von 1833, gewaltige Kranichzüge im Herbst und einen Internationalen Sternenpark.",
      "bestTimeToVisit": "April bis Oktober; Ende September–Oktober für Zehntausende ziehende Kraniche in der Abenddämmerung",
      "insiderTip": "Buchen Sie eine offizielle Nationalpark-Kranichbeobachtung bei Sonnenuntergang oder eine Puszta-Safari direkt über das Besucherzentrum Hortobágy."
    },
    "es": {
      "shortDescription": "La mayor pradera natural continua de Europa: un horizonte UNESCO de ovejas Racka, ganado Gris Húngaro y jinetes tradicionales csikós.",
      "longDescription": "Extendiéndose hasta un horizonte ininterrumpido al este del Tisza, el Parque Nacional de Hortobágy preserva cultura pastoril centenaria, el célebre Puente de Nueve Arcos de 1833, vastas migraciones otoñales de grullas y un Parque Internacional de Cielo Oscuro.",
      "bestTimeToVisit": "Abril a octubre; finales de septiembre y octubre para ver decenas de miles de grullas al atardecer",
      "insiderTip": "Reserve una salida oficial del Parque Nacional al atardecer para observar grullas o un safari por la Puszta directamente en el Centro de Visitantes de Hortobágy."
    },
    "ru": {
      "shortDescription": "Крупнейшая в Европе непрерывная природная степь — горизонт ЮНЕСКО с овцами рацка, венгерским серым скотом и всадниками чикошами.",
      "longDescription": "Простирающийся до ровного горизонта к востоку от Тисы национальный парк Хортобадь хранит вековую пастушескую культуру, знаменитый Девятиарочный каменный мост 1833 года, грандиозный осенний пролёт журавлей и Международный парк тёмного неба.",
      "bestTimeToVisit": "С апреля по октябрь; конец сентября–октябрь ради десятков тысяч журавлей на закате",
      "insiderTip": "Бронируйте официальный закатный выезд на наблюдение за журавлями или сафари по Пуште напрямую в визит-центре Хортобадь."
    },
    "zh": {
      "shortDescription": "欧洲最大的连片天然草原——汇聚螺旋角拉茨卡绵羊、匈牙利灰牛与传统牧马人的世界遗产天际线。",
      "longDescription": "在蒂萨河以东一望无际铺展的霍尔托巴吉国家公园，保存着百年游牧文化、1833 年标志性九孔石桥、金秋万鹤迁徙奇观以及国际暗夜星空保护区。",
      "bestTimeToVisit": "4 月至 10 月；9 月底至 10 月黄昏可赏数以万计迁徙灰鹤归巢",
      "insiderTip": "直接通过霍尔托巴吉游客中心预订官方国家公园日落观鹤或草原越野车/马车探索行程。"
    }
  },
  "hu-eger-05": {
    "de": {
      "shortDescription": "Ein lebendiges UNESCO-Welterbedorf am Hang mit 67 weiß getünchten Holzbalkon-Bauernhäusern unter einer mittelalterlichen Steinburg aus dem 13. Jahrhundert.",
      "longDescription": "Geborgen in den Cserhát-Hügeln zwischen Budapest und Eger bewahrt Hollókő authentische Palóc-Volksarchitektur, Handwebereien, die hölzerne Martinskirche und eine Höhenburg mit Blick über sanfte Eichentäler.",
      "bestTimeToVisit": "Wochenenden von Frühling bis Herbst für geöffnete Handwerkshäuser; legendäres Osterbrauchtum",
      "insiderTip": "Spazieren Sie zuerst den 15-minütigen Hangweg zur Burg Hollókő hinauf und bummeln Sie anschließend die Kossuth-Straße hinunter für Handgewebtes und Strudel."
    },
    "es": {
      "shortDescription": "Una aldea viva Patrimonio de la Humanidad UNESCO con 67 casitas encaladas de pórtico de madera bajo un castillo medieval del siglo XIII.",
      "longDescription": "Resguardada en las colinas de Cserhát entre Budapest y Eger, Hollókő mantiene viva la arquitectura popular palóc, telares artesanales, la iglesia de torre de madera de San Martín y un castillo sobre la colina rodeado de robledales.",
      "bestTimeToVisit": "Fines de semana de primavera a otoño para casas artesanales abiertas; icónica celebración folclórica de Pascua",
      "insiderTip": "Suba primero el sendero de 15 minutos hasta el castillo de Hollókő y baje después por la calle Kossuth entre tejidos a mano y strudel casero."
    },
    "ru": {
      "shortDescription": "Живая деревня Всемирного наследия ЮНЕСКО из 67 побелённых домиков с деревянными крылечками под каменной крепостью XIII века.",
      "longDescription": "Спрятанная в холмах Черхат между Будапештом и Эгером деревня Холлокё бережёт подлинную народную архитектуру палоцев, ткацкие мастерские, деревянную башню церкви Святого Мартина и средневековый замок над дубовыми долинами.",
      "bestTimeToVisit": "Выходные с весны до осени ради открытых ремесленных домов; знаменитые фольклорные пасхальные гулянья",
      "insiderTip": "Сначала пройдите 15-минутную тропу вверх к замку Холлокё, а затем спуститесь по улице Кошута за ручным ткачеством и домашним штруделем."
    },
    "zh": {
      "shortDescription": "矗立于十三世纪石堡脚下的活态世界遗产山村，保存着 67 座白墙木廊帕洛茨农舍。",
      "longDescription": "隐逸于布达佩斯与埃格尔之间切尔哈特丘陵中的霍洛克，完好承袭帕洛茨民间建筑、手工织布作坊、木塔圣马丁教堂以及俯瞰橡木山谷的中世纪山顶古堡。",
      "bestTimeToVisit": "春至秋周末手工艺作坊敞开迎客；复活节民俗盛会极具特色",
      "insiderTip": "先沿 15 分钟山坡小径登上霍洛克城堡，再沿科苏特街缓步下行选购手织布艺与乡村果馅卷。"
    }
  },
  "hu-pecs-01": {
    "de": {
      "shortDescription": "Ausgemalte frühchristliche Grabkammern des 4. Jahrhunderts unter einem sonnigen Platz mit mediterranem Flair und kupfergekuppelter Moschee-Kirche.",
      "longDescription": "Über zwei Jahrtausende vom römischen Sopianae über mittelalterliches Bistum und Osmanenzeit bis zur Donaumonarchie reichen Pécs’ UNESCO-Grabkammern Cella Septichora – nur Schritte von der Pascha-Gazi-Kassim-Moschee am Széchenyi-Platz, heute katholische Kirche mit islamischer Gebetsnische.",
      "bestTimeToVisit": "Ganzjährig; das milde südliche Mikroklima glänzt von März bis November",
      "insiderTip": "Kaufen Sie den kombinierten Pécs-Welterbepass für die unterirdischen Fresken der Cella Septichora, den viertürmigen Dom und das Vasarely-Museum."
    },
    "es": {
      "shortDescription": "Cámaras funerarias paleocristianas pintadas del siglo IV bajo una soleada plaza mediterránea coronada por una mezquita-iglesia de cúpula de cobre.",
      "longDescription": "Abarcando dos milenios desde la romana Sopianae hasta el periodo otomano y austrohúngaro, las cámaras UNESCO Cella Septichora de Pécs están a pasos de la Mezquita del Pachá Qasim en la plaza Széchenyi, hoy templo católico que conserva nichos mihrab islámicos.",
      "bestTimeToVisit": "Todo el año; su cálido microclima meridional luce de marzo a noviembre",
      "insiderTip": "Adquiera el pase combinado Pécs Heritage que cubre los frescos subterráneos de Cella Septichora, la Catedral de cuatro torres y el Museo Vasarely."
    },
    "ru": {
      "shortDescription": "Расписные раннехристианские усыпальницы IV века под солнечной площадью со средиземноморским настроением и мечетью-церковью с медным куполом.",
      "longDescription": "Объединяющий два тысячелетия от римской Сопианы до османского и австро-венгерского наследия комплекс ЮНЕСКО «Челла Септихора» в Пече лежит в шагах от мечети паши Гази Касима на площади Сеченьи — ныне католического храма с сохранившимися нишами михраба.",
      "bestTimeToVisit": "Круглый год; мягкий южный микроклимат особенно приятен с марта по ноябрь",
      "insiderTip": "Возьмите единый билет Pécs Heritage, включающий подземные фрески Челла Септихора, четырёхбашенный собор и музей Вазарели."
    },
    "zh": {
      "shortDescription": "四世纪古罗马彩绘早期基督教墓室静卧地下，上方是充满地中海暖意的阳光广场与铜顶清真寺教堂。",
      "longDescription": "横跨古罗马索皮亚奈、中世纪主教区、奥斯曼与奥匈帝国两千年历史，佩奇的世界遗产七瓣礼拜堂地下墓室距塞切尼广场卡西姆帕夏清真寺仅数步之遥——后者今为天主教堂，仍保留伊斯兰壁龛。",
      "bestTimeToVisit": "全年皆宜；温和的南部微气候在 3 月至 11 月尤为宜人",
      "insiderTip": "购买佩奇遗产联票，一次畅游地下壁画墓室、四塔大教堂与瓦萨雷里博物馆。"
    }
  },
  "hu-pecs-02": {
    "de": {
      "shortDescription": "Umgestaltetes Keramikfabrik-Areal des 19. Jahrhunderts mit irisierenden smaragdgoldenen Zsolnay-Eosin-Meisterwerken und Kunsthandwerksateliers.",
      "longDescription": "Auf fünf Hektar restaurierter Backsteinöfen, Pyrogranit-Dächer und schattiger Höfe beherbergt das Zsolnay-Kulturviertel die Gyugyi-Sammlung mit fast 700 Jugendstil-Keramiken sowie das Zsolnay-Familienmausoleum auf dem Hügel.",
      "bestTimeToVisit": "Dienstag bis Sonntag ganzjährig; Morgenlicht lässt die glasierten Dachziegel leuchten",
      "insiderTip": "Verpassen Sie nicht die Ausstellung „Goldenes Zeitalter“ der Gyugyi-Sammlung in der Sikorski-Villa – die irisierenden Eosin-Stücke wirken wie flüssiges Metall."
    },
    "es": {
      "shortDescription": "Antigua fábrica de cerámica del siglo XIX reconvertida en barrio cultural con piezas iridiscentes de eosina Zsolnay y talleres artesanos.",
      "longDescription": "Restaurado a lo largo de cinco hectáreas de hornos de ladrillo, tejados de pirogranito y patios arbolados, el Barrio Cultural Zsolnay reúne la Colección Gyugyi con casi 700 cerámicas modernistas y el Mausoleo Familiar Zsolnay en la colina.",
      "bestTimeToVisit": "De martes a domingo todo el año; la luz de la mañana hace brillar las tejas esmaltadas",
      "insiderTip": "No se pierda la exposición Edad de Oro de la Colección Gyugyi en la histórica Villa Sikorski: las piezas de eosina iridiscente parecen metal líquido."
    },
    "ru": {
      "shortDescription": "Преображённый керамический завод XIX века с переливающимися изумрудно-золотыми шедеврами эозина Жолнаи и мастерскими художников.",
      "longDescription": "Отреставрированный на пяти гектарах кирпичных печей, пирогранитных крыш и тенистых дворов Культурный квартал Жолнаи хранит коллекцию Дьюдьи почти из 700 керамических шедевров модерна и семейный мавзолей Жолнаи на холме.",
      "bestTimeToVisit": "Со вторника по воскресенье круглый год; в утреннем свете глазурованная черепица буквально сияет",
      "insiderTip": "Не пропустите выставку «Золотой век» коллекции Дьюдьи на исторической вилле Шикорски — радужная глазурь эозин выглядит как жидкий металл."
    },
    "zh": {
      "shortDescription": "十九世纪陶瓷老厂蜕变而成的文化街区，呈现泛着翡翠金光的若尔瑙伊曙光釉杰作与匠人工坊。",
      "longDescription": "在五公顷修复一新的红砖窑炉、耐火陶瓦屋顶与绿荫庭院之中，若尔瑙伊文化区珍藏着涵盖近七百件新艺术风格瓷器的久吉收藏，山顶则是若尔瑙伊家族陵墓。",
      "bestTimeToVisit": "全年周二至周日开放；晨光下釉面彩瓦熠熠生辉",
      "insiderTip": "千万别错过历史悠久的西科尔斯基别墅内久吉“黄金时代”展——流光溢彩的曙光釉瓷器宛若液态金属。"
    }
  },
  "hu-pecs-03": {
    "de": {
      "shortDescription": "Ungarns sonnigste südliche Rotweinstraße gesäumt von schwäbischen Gewölbekellern, berühmt für samtigen Cabernet Franc und Kékfrankos.",
      "longDescription": "Geschützt vor Nordwinden durch die Kalkhügel des Villányer Gebirges bringt dieses mediterran warme Tal Ungarns vollste Rotweine hervor – allen voran Villányi Franc – entlang reizvoller zweireihiger Kellergassen in Villány und Villánykövesd.",
      "bestTimeToVisit": "Ganzjährig Kellerverkostungen; spätsommerliche Wärme und Weinfeste im September–Oktober",
      "insiderTip": "Legen Sie fünf Minuten vor Villánys Hauptkellergasse einen Fotostopp im dreistöckigen pastellfarbenen Kellerdorf Villánykövesd ein."
    },
    "es": {
      "shortDescription": "La ruta de vinos tintos más soleada del sur de Hungría, flanqueada por bodegas abovedadas suabas célebres por su sedoso Cabernet Franc y Kékfrankos.",
      "longDescription": "Protegido de los vientos del norte por las colinas calizas de Villány, este valle de calidez mediterránea produce los tintos con más cuerpo de Hungría —especialmente Villányi Franc— junto a encantadoras calles de bodegas en Villány y Villánykövesd.",
      "bestTimeToVisit": "Catas en bodega todo el año; calidez otoñal y fiestas de la vendimia en septiembre y octubre",
      "insiderTip": "Haga una parada fotográfica en el poblado bodeguero de tres niveles en tonos pastel de Villánykövesd cinco minutos antes de entrar en la calle principal de Villány."
    },
    "ru": {
      "shortDescription": "Самая солнечная южная дорога красных вин Венгрии со швабскими сводчатыми погребами, прославленными бархатистым Каберне Фран и Кекфранкошем.",
      "longDescription": "Укрытая от северных ветров известняковыми холмами Виллань, эта тёплая долина рождает самые полнотелые красные вина Венгрии — прежде всего Вилланьи Фран — среди уютных двухрядных погребных улиц Вилланя и Вилланькёвешда.",
      "bestTimeToVisit": "Дегустации в погребах круглый год; тёплая осень и винные праздники в сентябре–октябре",
      "insiderTip": "Сделайте фотоостановку в трёхъярусной пастельной погребной деревушке Вилланькёвешд за пять минут до въезда на главную улицу Вилланя."
    },
    "zh": {
      "shortDescription": "匈牙利阳光最充沛的南部红酒之路，施瓦本拱顶酒窖成排而立，以丝绒质感品丽珠与蓝佛朗克著称。",
      "longDescription": "在石灰岩维拉尼丘陵遮挡北风的庇护下，这片洋溢地中海暖意的谷地出产匈牙利酒体最饱满的红葡萄酒——尤以维拉尼品丽珠为尊，串联维拉尼与维拉尼克韦什德迷人的双排酒窖老街。",
      "bestTimeToVisit": "全年皆宜酒窖品鉴；9–10 月暖秋与丰收酒节氛围最佳",
      "insiderTip": "驶入维拉尼主酒窖街前五分钟，不妨先在三层粉彩酒窖村维拉尼克韦什德停车留影。"
    }
  },
  "hu-pecs-04": {
    "de": {
      "shortDescription": "Kastanien- und Buchenhügel aus Kalkstein direkt oberhalb von Pécs, die zu stillen Süßwasserseen und einer historischen Wassermühle führen.",
      "longDescription": "Nur zwanzig Minuten über den Mecsek-Kamm hinter Pécs’ gepflasterten Plätzen öffnet sich das Orfű-Tal mit vier verbundenen Karstseen, Rundwanderwegen, Kajakbuchten und einer originalen Holzwassermühle, die historisches Getreide mahlt.",
      "bestTimeToVisit": "April bis Oktober zum Kajakfahren, Waldwandern und für offene Mühlenvorführungen",
      "insiderTip": "Verbinden Sie eine morgendliche Runde um den Pécsi-tó mit dem Mühlenmuseum Orfű und der dortigen Sauerteig-Handwerksbäckerei."
    },
    "es": {
      "shortDescription": "Colinas calizas de castaños y hayas que se alzan justo sobre Pécs hacia serenos lagos de agua dulce y un molino hidráulico histórico en funcionamiento.",
      "longDescription": "A solo veinte minutos tras cruzar la cresta de Mecsek desde las plazas de Pécs, el valle de Orfű despliega cuatro lagos kársticos comunicados, rutas de senderismo, calas para kayak y un auténtico molino de madera que muele cereales tradicionales.",
      "bestTimeToVisit": "Abril a octubre para kayak lacustre, paseos por el bosque y demostraciones en el molino",
      "insiderTip": "Combine una vuelta matinal alrededor del lago Pécsi-tó con el Museo del Molino de Orfű y su panadería artesanal de masa madre."
    },
    "ru": {
      "shortDescription": "Известняковые холмы с каштанами и буками сразу над Печем, ведущие к тихим пресным озёрам и действующей исторической водяной мельнице.",
      "longDescription": "Всего в двадцати минутах за хребтом Мечек от мощёных площадей Печа долина Орфю раскрывается четырьмя связанными карстовыми озёрами с пешими маршрутами, бухтами для каяков и подлинной деревянной мельницей.",
      "bestTimeToVisit": "С апреля по октябрь для прогулок на каяках, лесных троп и открытых показов работы мельницы",
      "insiderTip": "Совместите утренний круг вокруг озера Печи-то с музеем мельницы в Орфю и ремесленной пекарней на закваске."
    },
    "zh": {
      "shortDescription": "佩奇正上方板栗与山毛榉覆盖的石灰岩群山，通往静谧淡水喀斯特湖群与仍在运转的历史水磨坊。",
      "longDescription": "翻越梅切克山脊距佩奇广场仅二十分钟，奥尔菲山谷铺展出四座相连的喀斯特湖泊，环绕着徒步环线、皮划艇幽湾以及至今研磨传统谷物的木构水磨坊。",
      "bestTimeToVisit": "4 月至 10 月适合湖上划艇、林间漫步与水磨坊运转演示",
      "insiderTip": "将清晨环佩奇湖徒步与奥尔菲水磨坊博物馆及手作酸种面包坊串联成半日惬意行程。"
    }
  },
  "hu-pecs-05": {
    "de": {
      "shortDescription": "Zweihundert Jahre alter mineralreicher Schwefelthermalpark in Kombination mit einer der besterhaltenen mittelalterlichen Höhenburg-Anlagen Ungarns.",
      "longDescription": "1823 entdeckt, sprudelt Harkánys einzigartiges Carbonylsulfid-Heilwasser aus tiefen Kalkspalten inmitten eines schattigen 13,5-Hektar-Parks. Zehn Minuten östlich erhebt sich Burg Siklós mit gotischen Erkern, Zugbrücke und Weinkellern.",
      "bestTimeToVisit": "Ganzjährig Hallen-Thermalbecken; Frühling und Herbst harmonieren ideal mit Burg Siklós",
      "insiderTip": "Legen Sie Silberschmuck vor dem Betreten der Schwefelbecken in Harkány ab – die natürlichen Mineralien lassen Silber sofort anlaufen."
    },
    "es": {
      "shortDescription": "Parque termal sulfuroso bicentenario rico en minerales combinado con uno de los castillos medievales mejor conservados de Hungría.",
      "longDescription": "Descubiertas en 1823, las singulares aguas minerales de sulfuro de carbonilo de Harkány brotan de fisuras calizas bajo un sombreado parque de 13,5 hectáreas. Diez minutos al este, el Castillo de Siklós conserva ventanales góticos, puente levadizo y bodegas de cata.",
      "bestTimeToVisit": "Piscinas termales cubiertas todo el año; primavera y otoño combinan a la perfección con el Castillo de Siklós",
      "insiderTip": "Quítese las joyas de plata antes de entrar en las piscinas medicinales de azufre de Harkány: los minerales naturales ennegrecen la plata al instante."
    },
    "ru": {
      "shortDescription": "Двухсотлетний лечебный серный термальный парк в паре с одним из лучше всего сохранившихся средневековых замков Венгрии.",
      "longDescription": "Открытые в 1823 году уникальные минеральные воды Харканя с карбонилсульфидом бьют из глубоких известняковых разломов среди тенистого парка площадью 13,5 гектара. В десяти минутах восточнее возвышается цельный замок Шиклош с готическими эркерами, подъёмным мостом и винными погребами.",
      "bestTimeToVisit": "Крытые термальные бассейны круглый год; весна и осень идеально сочетаются с замком Шиклош",
      "insiderTip": "Снимите серебряные украшения перед входом в лечебные серные бассейны Харканя — природные минералы мгновенно темнят серебро."
    },
    "zh": {
      "shortDescription": "两百年历史的富矿硫磺疗愈温泉公园，与匈牙利保存最完好的中世纪山顶城堡之一相映成趣。",
      "longDescription": "发现于 1823 年的豪尔卡尼独特羰基硫矿物泉自深层石灰岩裂隙涌出，隐于 13.5 公顷绿荫公园之中。向东十分钟车程即是完好保存哥特式凸窗、吊桥与酒窖的希克洛什城堡。",
      "bestTimeToVisit": "室内温泉池全年开放；春秋气候最适合连游希克洛什城堡",
      "insiderTip": "步入豪尔卡尼硫磺疗愈温泉前务必摘下银饰——天然矿物质会瞬间令银器氧化变暗。"
    }
  },
  "hu-gyor-01": {
    "de": {
      "shortDescription": "Ein seit 996 n. Chr. lebendiges Benediktinerkloster auf dem Berg unter UNESCO-Schutz mit 400.000 alten Bänden und zeitloser Stille.",
      "longDescription": "996 auf dem Martinsberg gegründet und seit über einem Jahrtausend durchgehend von Benediktinermönchen bewohnt, vereint Pannonhalma einen gotischen Kreuzgang, einen erhabenen klassizistischen Bibliothekssaal, puristische Kirchenrestaurierung und ein weitläufiges Arboretum.",
      "bestTimeToVisit": "Dienstag bis Sonntag vormittags für stilles Kreuzganglicht und Audioguide-Zugang zur Bibliothek",
      "insiderTip": "Achten Sie in der aktiven Klosterbasilika auf bedeckte Schultern und Knie und planen Sie Zeit für den Baumwipfelpfad im Arboretum ein."
    },
    "es": {
      "shortDescription": "Un monasterio benedictino vivo desde el año 996 d. C., Patrimonio UNESCO en lo alto de la colina, custodio de 400.000 volúmenes antiguos y serena quietud.",
      "longDescription": "Fundada en la Colina de San Martín en 996 y habitada ininterrumpidamente por monjes benedictinos durante más de un milenio, Pannonhalma une un claustro gótico, una gran biblioteca clasicista, una basílica restaurada con sobriedad contemporánea y un amplio arboreto.",
      "bestTimeToVisit": "Mañanas de martes a domingo para la luz serena del claustro y la visita con audioguía a la biblioteca",
      "insiderTip": "Vista con hombros y rodillas cubiertos para la basílica monástica activa y reserve tiempo extra para la pasarela entre copas de árboles del arboreto."
    },
    "ru": {
      "shortDescription": "Живой бенедиктинский монастырь 996 года на вершине холма под защитой ЮНЕСКО, хранящий 400 000 древних томов и вневременную тишину.",
      "longDescription": "Основанное на горе Святого Мартина в 996 году и непрерывно населённое монахами-бенедиктинцами более тысячелетия, аббатство Паннонхальма соединяет готический клуатр, классицистическую библиотеку, лаконичную реставрацию базилики и просторный дендрарий.",
      "bestTimeToVisit": "Утром со вторника по воскресенье ради тихого света в клуатре и входа в библиотеку с аудиогидом",
      "insiderTip": "Для посещения действующей базилики прикройте плечи и колени и оставьте время на прогулку по тропе среди крон деревьев в дендрарии."
    },
    "zh": {
      "shortDescription": "始建于公元 996 年的活态世界遗产本笃会山顶大修道院，典藏四十万册古籍与跨越千年的静谧。",
      "longDescription": "公元 996 年立于圣马丁山并由本笃会修士连续居守逾千年，潘农豪尔毛将哥特式回廊、巍峨古典图书馆大厅、极简当代修复大教堂与辽阔植物园融为一体。",
      "bestTimeToVisit": "周二至周日上午，独享静谧回廊光线与图书馆语音导览时段",
      "insiderTip": "进入在用修道院大教堂请遮盖肩部与膝盖，并预留时间漫步山坡植物园树冠步道。"
    }
  },
  "hu-gyor-02": {
    "de": {
      "shortDescription": "Eine fußläufige „Stadt der Flüsse“, in der drei Wasserläufe unter pastellfarbenen Barock-Eckerkerhäusern und einer Domschatzkammer zusammenfließen.",
      "longDescription": "Auf halbem Weg zwischen Budapest und Wien, wo Mosoni-Donau, Raab und Rábca zusammenfließen, belohnt Győr entspannte Spaziergänge über den Széchenyi-Platz, den Kapitelhügel mit Bischofsburg und ruhige Flussufercafés ohne Großstadttrubel.",
      "bestTimeToVisit": "Ganzjährig; goldenes Nachmittagslicht auf den Raab-Fußgängerbrücken und dem Széchenyi-Platz",
      "insiderTip": "Besuchen Sie die Basilika auf dem Kapitelhügel für die vergoldete mittelalterliche Reliquienbüste König Ladislaus’ des Heiligen – eines der kostbarsten Goldschmiedewerke Ungarns."
    },
    "es": {
      "shortDescription": "Una «Ciudad de los Ríos» peatonal donde confluyen tres cauces bajo casas barrocas de balcones en esquina pastel y un tesoro catedralicio.",
      "longDescription": "Situada a medio camino entre Budapest y Viena donde se encuentran el Danubio de Moson, el Rába y el Rábca, Győr invita a pasear sin prisas por la plaza Széchenyi, el Castillo Episcopal en la Colina del Capítulo y cafés ribereños sin multitudes.",
      "bestTimeToVisit": "Todo el año; luz dorada de tarde en las pasarelas sobre el Rába y la plaza Széchenyi",
      "insiderTip": "Entre en la Basílica de la Colina del Capítulo para admirar el busto relicario medieval dorado del rey San Ladislao, una de las cumbres de la orfebrería húngara."
    },
    "ru": {
      "shortDescription": "Удобный для прогулок «Город рек», где три водных потока сходятся под пастельными барочными домами с угловыми эркерами и соборной ризницей.",
      "longDescription": "Расположенный на полпути между Будапештом и Веной у слияния Мошонского Дуная, Рабы и Рабцы, Дьёр располагает к неспешным прогулкам по площади Сеченьи, Епископскому замку на холме Капталан и прибрежным кафе без столичной суеты.",
      "bestTimeToVisit": "Круглый год; золотой послеполуденный свет на пешеходных мостах через Рабу и площади Сеченьи",
      "insiderTip": "Зайдите в базилику на холме Капталан, чтобы увидеть позолоченный средневековый бюст-реликварий короля Святого Ласло — вершину венгерского ювелирного искусства."
    },
    "zh": {
      "shortDescription": "步履从容的“河流之城”，三水交汇于粉彩巴洛克转角凸窗老宅与主教座堂珍宝馆之下。",
      "longDescription": "坐落于布达佩斯与维也纳中点、莫雄多瑙河、拉鲍河与拉布曹河交汇处的杰尔，以塞切尼广场、教士山主教城堡与远离大都市喧嚣的河畔咖啡座回馈慢旅者。",
      "bestTimeToVisit": "全年皆宜；午后金色阳光洒在拉鲍河人行桥与塞切尼广场上尤为动人",
      "insiderTip": "步入教士山大教堂，瞻仰匈牙利金匠艺术巅峰之作——中世纪鎏金圣拉斯洛国王圣骨半身像。"
    }
  },
  "hu-gyor-03": {
    "de": {
      "shortDescription": "Moderne Gravitations-Weinkeller der Abtei, violette Lavendelhänge und handwerkliche benediktinische Kräuterdestillate.",
      "longDescription": "Direkt unterhalb der Klostermauern von Pannonhalma verwandeln Kräutergarten und Destillerie der Abtei handgeernteten Lavendel und Heilkräuter in Tees, ätherische Öle und Liköre, während die benachbarte Abteikellerei feinen Rheinriesling und Pinot Noir keltert.",
      "bestTimeToVisit": "Mitte Juni bis Anfang Juli zur Lavendelernte; ganzjährig Verkostungen in der Kellerei",
      "insiderTip": "Buchen Sie die Kellerverkostung der Abteikellerei vorab und kehren Sie auf der Viator-Terrasse mit Blick über die Weinberge zu saisonaler transdanubischer Küche ein."
    },
    "es": {
      "shortDescription": "Modernas bodegas abaciales por gravedad, campos púrpuras de lavanda en la ladera y destilados botánicos benedictinos artesanales.",
      "longDescription": "Justo bajo las murallas monásticas de Pannonhalma, el jardín de hierbas y la destilería de la Abadía transforman lavanda cosechada a mano y plantas medicinales en infusiones, aceites esenciales y licores, mientras la vecina Bodega Abacial elabora frescos Riesling y Pinot Noir.",
      "bestTimeToVisit": "De mediados de junio a principios de julio para la cosecha de lavanda; catas en bodega todo el año",
      "insiderTip": "Reserve la cata en la Bodega de la Abadía con antelación y deténgase en la terraza Viator frente a los viñedos para degustar cocina de temporada de Transdanubia."
    },
    "ru": {
      "shortDescription": "Современные гравитационные погреба аббатства, лиловые лавандовые склоны и ремесленные бенедиктинские ботанические эликсиры.",
      "longDescription": "Прямо под стенами монастыря Паннонхальма травяной сад и дистиллерия аббатства превращают собранную вручную лаванду и лекарственные травы в чаи, эфирные масла и ликёры, а соседняя винодельня аббатства выпускает свежий Рейнский рислинг и Пино Нуар.",
      "bestTimeToVisit": "Середина июня — начало июля ради сбора лаванды; дегустации в винодельне круглый год",
      "insiderTip": "Забронируйте дегустацию на винодельне аббатства заранее и загляните на террасу Viator над виноградниками ради сезонной задунайской кухни."
    },
    "zh": {
      "shortDescription": "现代重力自流修道院酒窖、紫色山坡薰衣草花海与本笃会草本精酿蒸馏坊。",
      "longDescription": "就在潘农豪尔毛修道院高墙之下，药草园与蒸馏坊将手工采摘的薰衣草和药草化作花草茶、精油与利口酒，邻近的修道院酒庄则酿造清爽莱茵雷司令与黑皮诺。",
      "bestTimeToVisit": "6 月中旬至 7 月初薰衣草采收季；室内酒庄品鉴全年开放",
      "insiderTip": "提前预订修道院酒庄品鉴，并在俯瞰葡萄园的 Viator 露台餐厅享用外多瑙地区时令佳肴。"
    }
  },
  "hu-gyor-04": {
    "de": {
      "shortDescription": "Autofreie hufeisenförmige Altstadt auf römischen Mauern, gekrönt vom barocken Feuerturm und urigen gewölbten Buschenschank-Weinstuben.",
      "longDescription": "An der Grenze zu Österreich nahe den Alpenausläufern bewahrt Sopron gotische Innenhöfe, die Geißkirche, mittelalterliche Synagogen und traditionsreiche „Poncichter“-Weinstuben mit würzigem, kühlem Soproni Kékfrankos.",
      "bestTimeToVisit": "Ganzjährig; kühle Herbstabende passen perfekt zu Soprons kerzenbeleuchteten Kékfrankos-Kellern",
      "insiderTip": "Gehen Sie durch das Treuetor unter dem Feuerturm und suchen Sie am Hauptplatz das Storno-Haus-Museum auf."
    },
    "es": {
      "shortDescription": "Casco histórico peatonal en herradura levantado sobre murallas romanas, coronado por la barroca Torre del Fuego y acogedoras tabernas vinícolas abovedadas.",
      "longDescription": "Fronteriza con Austria al pie de los Alpes, Sopron preserva patios góticos, la Iglesia de la Cabra, sinagogas medievales y tabernas tradicionales «poncichter» que sirven el especiado Soproni Kékfrankos de clima fresco.",
      "bestTimeToVisit": "Todo el año; las tardes frescas de otoño armonizan con las bodegas a la luz de las velas de Sopron",
      "insiderTip": "Cruce la Puerta de la Lealtad bajo la Torre del Fuego y busque el museo Casa Storno en la Plaza Mayor."
    },
    "ru": {
      "shortDescription": "Пешеходный старый город в форме подковы на римских стенах, увенчанный барочной Пожарной башней и уютными сводчатыми винными погребками.",
      "longDescription": "Примыкающий к Австрии у предгорий Альп Шопрон бережёт готические дворики, Козью церковь, средневековые синагоги и традиционные таверны «понцихтеров», где подают пряный прохладноклиматический Шопрони Кекфранкош.",
      "bestTimeToVisit": "Круглый год; свежие осенние вечера особенно хороши в освещённых свечами погребах Кекфранкоша",
      "insiderTip": "Пройдите через Ворота Верности под Пожарной башней и найдите музей дома Шторно на Главной площади."
    },
    "zh": {
      "shortDescription": "筑于古罗马城墙之上的马蹄形无车老城，以巴洛克火警塔与温馨拱顶葡萄酒馆为灵魂。",
      "longDescription": "紧邻奥地利与阿尔卑斯山麓的肖普朗，保存着哥特式庭院、山羊教堂、中世纪犹太会堂以及斟满清冽微辛肖普朗蓝佛朗克红葡萄酒的传统酒馆。",
      "bestTimeToVisit": "全年皆宜；微凉秋夜与烛光摇曳的肖普朗蓝佛朗克酒窖最相配",
      "insiderTip": "穿过火警塔下的忠诚之门，别错过主广场上的什托尔诺之家博物馆。"
    }
  },
  "hu-gyor-05": {
    "de": {
      "shortDescription": "Rokoko-Prunksäle, in denen Joseph Haydn drei Jahrzehnte lang komponierte, verbunden mit UNESCO-Schilflandschaften und Radwegen am Neusiedler See.",
      "longDescription": "Oft das „ungarische Versailles“ genannt, glänzt das 126-Zimmer-Schloss Esterházy in Fertőd mit vergoldeten Rokoko-Musiksälen, Rosengärten und Konzertgeschichte. Wenige Minuten nördlich laden die UNESCO-Schilfgürtel des Neusiedler Sees (Fertő) zu flachem Radeln und Vogelbeobachtung ein.",
      "bestTimeToVisit": "Mai bis September für Rosengärten und klassische Konzerte; das Schlossinnere ist ganzjährig geöffnet",
      "insiderTip": "Prüfen Sie den Kammermusik-Spielplan von Schloss Esterházy – Haydn-Streichquartette genau in jenem Apollosaal zu hören, in dem er dirigierte, ist unvergesslich."
    },
    "es": {
      "shortDescription": "Salones ceremoniales rococó donde Joseph Haydn compuso durante tres décadas, combinados con cañaverales UNESCO y carriles bici en el lago Fertő.",
      "longDescription": "Conocido como el «Versalles húngaro», el Palacio Esterházy de 126 estancias en Fertőd deslumbra con salones de música rococó dorados, rosaledas formales y legado concertístico. A minutos al norte, los carrizales UNESCO del lago Fertő invitan al ciclismo llano y al avistamiento de aves.",
      "bestTimeToVisit": "Mayo a septiembre para rosaledas y conciertos clásicos; el interior del palacio abre todo el año",
      "insiderTip": "Consulte la programación de música de cámara del Palacio Esterházy: escuchar cuartetos de Haydn en la misma Sala de Apolo que él dirigió es inolvidable."
    },
    "ru": {
      "shortDescription": "Парадные залы рококо, где Йозеф Гайдн творил три десятилетия, в сочетании с охраняемыми ЮНЕСКО тростниками и велодорожками озера Фертё.",
      "longDescription": "Часто называемый «венгерским Версалем», 126-комнатный дворец Эстерхази в Фертёде ослепляет позолоченными музыкальными залами рококо, регулярными розариями и концертной традицией. В минутах к северу тростники озера Фертё приглашают к равнинным велопрогулкам и наблюдению за птицами.",
      "bestTimeToVisit": "С мая по сентябрь ради розариев и классических концертов; интерьеры дворца открыты круглый год",
      "insiderTip": "Проверьте афишу камерной музыки дворца Эстерхази — услышать струнные квартеты Гайдна именно в зале Аполлона, где он дирижировал, незабываемо."
    },
    "zh": {
      "shortDescription": "约瑟夫·海顿在此谱曲三十载的洛可可礼仪殿堂，衔接世界遗产费尔特湖芦苇湿地与平坦骑行道。",
      "longDescription": "常被誉为“匈牙利凡尔赛宫”的费尔特德埃斯特哈齐宫拥有 126 间厅室，以鎏金洛可可音乐厅、对称玫瑰园与音乐传承令人屏息。向北数分钟即可驶入世界遗产费尔特湖芦苇带骑行观鸟。",
      "bestTimeToVisit": "5 月至 9 月赏玫瑰园并听古典音乐会；宫殿室内全年开放",
      "insiderTip": "留意埃斯特哈齐宫室内乐演出表——就在海顿当年亲手指挥的阿波罗大厅聆听其弦乐四重奏，堪称难忘体验。"
    }
  }
}
$payload_3_hu$::jsonb;
  v_target_ids CONSTANT TEXT[] := ARRAY['hu-balaton-01','hu-balaton-02','hu-balaton-03','hu-balaton-04','hu-balaton-05','hu-budapest-01','hu-budapest-02','hu-budapest-03','hu-budapest-04','hu-budapest-05','hu-eger-01','hu-eger-02','hu-eger-03','hu-eger-04','hu-eger-05','hu-gyor-01','hu-gyor-02','hu-gyor-03','hu-gyor-04','hu-gyor-05','hu-pecs-01','hu-pecs-02','hu-pecs-03','hu-pecs-04','hu-pecs-05','hu-tokaj-01','hu-tokaj-02','hu-tokaj-03','hu-tokaj-04','hu-tokaj-05']::TEXT[];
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
  PERFORM pg_advisory_xact_lock(2026121514);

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
$wave3_3_hu_forward$;

COMMIT;
