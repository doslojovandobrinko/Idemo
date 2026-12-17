-- =============================================================================
-- IDEMO — SERBIA TRANSLATION ID MISALIGNMENT REPAIR (SSOT + LEGACY SR COLUMNS)
-- Migration: 20261217020000_serbia_translation_id_misalignment_repair_ssot.sql
--
-- Root Cause Resolved:
--   Legacy WP-09 / Phase 2B / Phase 2C translations (20261205100100 &
--   20261205100200) assigned wrong-entity translations to 48 Serbia numeric IDs
--   (47 IDs across sr/zh/de/ru/es + ID '2' across de/ru/es), plus 2 ZH stutter
--   typos (IDs '41' & '83'). Batch 4C-1B (20261215065000) then mirrored the
--   corrupted translations->'sr' into top-level title_sr/short_description_sr/
--   long_description_sr/location_sr columns, causing the published iOS app in
--   SR mode to pair valid canonical photos (e.g., Stara Planina, Via Ferrata
--   Kablar, Tara River Rafting) with completely unrelated Serbian text
--   ("Pirotski ćilim", "Homoljski med", "Vršac vinski putevi").
--
-- Scope (50 explicit-RS source_ids total):
--   - 47 RS rows: repair translations->{sr,zh,de,ru,es} AND top-level
--     title_sr, short_description_sr, long_description_sr, location_sr.
--   - 1 RS row ('2' Manasija Monastery): repair translations->{de,ru,es}
--     (sr, zh, hu already aligned).
--   - 2 RS rows ('41', '83'): clean ZH title stutter typos.
--
-- Governance & Safety:
--   - Principle 36 (Supabase SSOT), Principle 40 (ZERO image_url / mediaApproval
--     mutations — all canonical imagery remains 100% untouched).
--   - Atomic transaction (BEGIN ... COMMIT) with pg_advisory_xact_lock.
--   - Explicit country isolation: UPPER(BTRIM(country_code)) = 'RS'.
--   - Preserves all unrelated locales (en, hu, etc.) and nested keys
--     (bestTimeToVisit, insiderTip).
--   - Exact reversible pre-repair snapshot stored in private RLS-locked table:
--       public.translation_misalignment_repair_backup_20261217
--   - Paired Rollback:
--       supabase/migrations/rollbacks/20261217020000_serbia_translation_id_misalignment_repair_ssot_rollback.sql
--   - Approved By: Creator (office@idemo.group)
-- =============================================================================

BEGIN;

-- 1. Private service_role-only backup table for exact 1-step rollback
CREATE TABLE IF NOT EXISTS public.translation_misalignment_repair_backup_20261217 (
  recommendation_id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL,
  previous_translations JSONB,
  previous_title_sr TEXT,
  previous_short_description_sr TEXT,
  previous_long_description_sr TEXT,
  previous_location_sr TEXT,
  backed_up_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.translation_misalignment_repair_backup_20261217 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.translation_misalignment_repair_backup_20261217 FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.translation_misalignment_repair_backup_20261217 TO service_role;

DO $repair_serbia_translations_20261217$
DECLARE
  v_payload CONSTANT JSONB := $repair_payload_20261217$
{
  "2": {
    "de": {
      "title": "Kloster Manasija",
      "shortDescription": "Wehrhafte Klosteranlage aus dem frühen 15. Jahrhundert mit elf mächtigen Türmen, berühmt für die Resava-Schreibschule und mittelalterliche Fresken.",
      "longDescription": "Zwischen 1407 und 1418 von Despot Stefan Lazarević gegründet, bildet Manasija (Resava) den Höhepunkt der Morava-Architekturschule. Elf massive Wehrtürme umgeben die Dreifaltigkeitskirche mit ihren herausragenden Fresken der Heiligen Krieger. Jahrzehntelang bewahrte die Resava-Schreibschule hier bedeutende Handschriften als geistiges Zentrum des Balkans.",
      "location": "Despotovac"
    },
    "ru": {
      "title": "Монастырь Манасия",
      "shortDescription": "Укреплённый монастырский комплекс начала XV века с 11 мощными башнями — центр Ресавской книжной школы и шедевр средневековых фресок.",
      "longDescription": "Основанный деспотом Стефаном Лазаревичем в 1407–1418 годах, монастырь Манасия (Ресава) является вершиной моравского зодчества. Одиннадцать оборонительных башен окружают Троицкую церковь со знаменитыми фресками «Святых воинов», а Ресавская школа десятилетиями сохраняла рукописное наследие Балкан.",
      "location": "Деспотовац"
    },
    "es": {
      "title": "Monasterio de Manasija",
      "shortDescription": "Conjunto monástico fortificado de principios del siglo XV rodeado por 11 imponentes torres, célebre por sus frescos y su escuela literaria.",
      "longDescription": "Fundado por el déspota Stefan Lazarević entre 1407 y 1418, Manasija (Resava) es la cumbre de la escuela arquitectónica de Morava. Sus once torres defensivas protegen la iglesia de la Santísima Trinidad y sus extraordinarios frescos de los Santos Guerreros, además del célebre scriptorium de Resava.",
      "location": "Despotovac"
    }
  },
  "12": {
    "sr": {
      "title": "Vidikovac Banjska stena",
      "shortDescription": "Najdramatičnija panorama u Srbiji iznad smaragdnog kanjona reke Drine u Nacionalnom parku Tara.",
      "longDescription": "Smešten na 1.065 metara nadmorske visine, vidikovac Banjska stena pruža najupečatljiviji pogled na kanjon reke Drine dubok 1.000 metara i smaragdno jezero Perućac. Staza prolazi kroz guste šume endemske Pančićeve omorike, živog fosila iz tercijara, a u svitanje igra planinske magle i krečnjačkih litica stvara prizor netaknute evropske divljine.",
      "location": "Nacionalni park Tara"
    },
    "zh": {
      "title": "巴尼斯卡岩观景台 (Banjska Stena)",
      "shortDescription": "在塔拉国家公园俯瞰翡翠般德里纳河峡谷的塞尔维亚最壮丽全景。",
      "longDescription": "海拔1,065米的巴尼斯卡岩观景台提供俯瞰深达1,000米的德里纳河峡谷与佩鲁查茨湖的震撼视角。步道穿越第三纪活化石——塞尔维亚云杉的茂密森林，清晨山雾与石灰岩绝壁交织出欧洲最纯净的荒野画卷。",
      "location": "塔拉国家公园"
    },
    "de": {
      "title": "Aussichtspunkt Banjska Stena",
      "shortDescription": "Serbiens dramatischstes Panorama hoch über der smaragdgrünen Drina-Schlucht im Nationalpark Tara.",
      "longDescription": "Auf 1.065 Metern Höhe eröffnet Banjska Stena einen atemberaubenden Tiefblick in den bis zu 1.000 Meter tiefen Drina-Canyon und auf den Perućac-See. Der Weg führt durch dichte Wälder der endemischen Pančić-Fichte, eines lebenden Fossils aus dem Tertiär.",
      "location": "Nationalpark Tara"
    },
    "ru": {
      "title": "Смотровая площадка Баньска-Стена",
      "shortDescription": "Самая впечатляющая панорама Сербии над изумрудным каньоном реки Дрины в национальном парке Тара.",
      "longDescription": "Расположенная на высоте 1 065 метров площадка Баньска-Стена открывает захватывающий вид на километровый каньон Дрины и озеро Перучац. Тропа проходит через густые леса эндемичной сербской ели (ели Панчича) — живого ископаемого третичного периода.",
      "location": "Национальный парк Тара"
    },
    "es": {
      "title": "Mirador Banjska Stena",
      "shortDescription": "La panorámica más impresionante de Serbia sobre el cañón esmeralda del río Drina en el Parque Nacional Tara.",
      "longDescription": "A 1.065 metros de altitud, Banjska Stena ofrece una perspectiva vertiginosa sobre el cañón del Drina, de 1.000 metros de profundidad, y el lago Perućac. El sendero atraviesa bosques de pícea de Serbia (Picea omorika), un fósil viviente del Terciario.",
      "location": "Parque Nacional Tara"
    }
  },
  "13": {
    "sr": {
      "title": "Đavolja Varoš",
      "shortDescription": "Prirodni fenomen od preko 200 kamenih figura nastalih erozijom, obavijen starim lokalnim legendama.",
      "longDescription": "Đavolja Varoš je geološka retkost sastavljena od 202 andezitske kule visine od 2 do 15 metara, nastale hiljadugodišnjom erozijom vulkanskog tufa. Lokalitet obuhvata i dva izrazito kisela mineralna izvora — Đavolju vodu i Crveno vrelo (pH 1,5), spajajući retku geološku pojavu sa dubokim balkanskim predanjima o okamenjenim svatovima.",
      "location": "Kuršumlija"
    },
    "zh": {
      "title": "魔鬼城 (Đavolja Varoš)",
      "shortDescription": "由二百余座风化奇石柱组成的自然奇观，萦绕着古老的民间传说。",
      "longDescription": "魔鬼城由202座高2至15米的安山岩土柱构成，历经数千年火山凝灰岩选择性侵蚀而成。景区内还有两处pH值低至1.5的强酸性矿泉“魔鬼之水”与“红泉”，将罕见地质奇观与巴尔干古老传说融为一体。",
      "location": "库尔舒姆利亚"
    },
    "de": {
      "title": "Đavolja Varoš (Teufelsstadt)",
      "shortDescription": "Ein Naturwunder aus über 200 durch Erosion geformten Erd- und Steinpyramiden, umwoben von alten Legenden.",
      "longDescription": "Đavolja Varoš umfasst 202 bis zu 15 Meter hohe Andesit-Pfeiler, die durch Jahrtausende selektiver Erosion vulkanischen Tuffs entstanden sind. Zwei extrem saure Mineralquellen (pH 1,5) und die Sage der versteinerten Hochzeitsgäste machen diesen Ort zu einem einzigartigen geologischen Erlebnis.",
      "location": "Kuršumlija"
    },
    "ru": {
      "title": "Джаволя-Варош (Город Дьявола)",
      "shortDescription": "Уникальный памятник природы из более чем 200 каменных столбов, созданных эрозией и окутанных древними легендами.",
      "longDescription": "Джаволя-Варош насчитывает 202 андезитовые фигуры высотой от 2 до 15 метров, сформированные тысячелетней эрозией вулканического туфа. Два высококислотных минеральных источника (pH 1,5) и предания об окаменевших свадебных гостях объединяют редкую геологию с балканским фольклором.",
      "location": "Куршумлия"
    },
    "es": {
      "title": "Đavolja Varoš (Ciudad del Diablo)",
      "shortDescription": "Maravilla natural de más de 200 pilares de piedra esculpidos por la erosión y envueltos en antiguas leyendas locales.",
      "longDescription": "Đavolja Varoš reúne 202 columnas de andesita de entre 2 y 15 metros modeladas por milenios de erosión volcánica. Dos manantiales minerales extremadamente ácidos (pH 1,5) y la leyenda de los invitados petrificados fusionan ciencia geológica y folclore balcánico.",
      "location": "Kuršumlija"
    }
  },
  "16": {
    "sr": {
      "title": "Feliks Romulijana (Gamzigrad)",
      "shortDescription": "Carska palata imperatora Galerija pod zaštitom UNESCO-a sa izuzetnim rimskim podnim mozaicima.",
      "longDescription": "Feliks Romulijana u Gamzigradu bila je carska rezidencija rimskog imperatora Galerija (293–311), podignuta u čast njegove majke Romule. Ovaj UNESCO spomenik obuhvata moćne bedeme sa 20 kula, ostatke dva hrama i vrhunske kasnoantičke mozaike — među kojima se izdvajaju Dionis i Venatori.",
      "location": "Gamzigrad, Zaječar"
    },
    "zh": {
      "title": "菲利克斯·罗慕利亚纳 (Gamzigrad)",
      "shortDescription": "罗马皇帝伽列里乌斯兴建的联合国教科文组织世界遗产宫殿，以精美马赛克闻名。",
      "longDescription": "位于加姆齐格勒的菲利克斯·罗慕利亚纳是罗马皇帝伽列里乌斯（293–311年）为其退隐所建、并以母亲罗慕拉命名的皇宫遗址。宏伟的20座防御塔楼与《狄俄尼索斯》等地面马赛克展现了罗马帝国晚期工艺的巅峰。",
      "location": "加姆齐格勒，扎耶查尔"
    },
    "de": {
      "title": "Felix Romuliana (Gamzigrad)",
      "shortDescription": "UNESCO-geschützter Kaiserpalast des römischen Imperators Galerius mit meisterhaften Bodenmosaiken.",
      "longDescription": "Felix Romuliana diente Kaiser Galerius (293–311 n. Chr.) als Altersresidenz und trägt den Namen seiner Mutter Romula. Die mächtige Festungsanlage mit 20 Türmen, zwei Tempeln und herausragenden spätantiken Mosaiken wie dem Dionysos-Mosaik zählt zu den bedeutendsten Römerstätten Europas.",
      "location": "Gamzigrad, Zaječar"
    },
    "ru": {
      "title": "Феликс Ромулиана (Гамзиград)",
      "shortDescription": "Включённый в список ЮНЕСКО императорский дворец Галерия с выдающимися римскими напольными мозаиками.",
      "longDescription": "Феликс Ромулиана в Гамзиграде была парадной резиденцией римского императора Галерия (293–311 гг.), названной в честь его матери Ромулы. Мощные укрепления с 20 башнями, остатки двух храмов и мозаики «Дионис» и «Охотники» отражают расцвет позднеантичного искусства.",
      "location": "Гамзиград, Заечар"
    },
    "es": {
      "title": "Felix Romuliana (Gamzigrad)",
      "shortDescription": "Palacio imperial romano declarado Patrimonio de la Humanidad por la UNESCO, célebre por sus exquisitos mosaicos.",
      "longDescription": "Construido por el emperador Galerio (293–311 d. C.) como residencia de retiro en honor a su madre Rómula, Felix Romuliana conserva murallas con 20 torres, dos templos y excepcionales mosaicos tardorromanos como los de Dioniso y los Cazadores.",
      "location": "Gamzigrad, Zaječar"
    }
  },
  "17": {
    "sr": {
      "title": "Arheološki park Viminacijum",
      "shortDescription": "Antička prestonica rimske provincije sa očuvanim rimskim brodovima i skeletom mamuta starim milionima godina.",
      "longDescription": "Viminacijum je bio glavni grad rimske provincije Gornja Mezija i važan vojni logor Sedme Klaudijeve legije koji je na vrhuncu imao oko 40.000 stanovnika. Kompleks obuhvata amfiteatar, terme sa podnim grejanjem, mauzolej i jedinstveni Mamut park sa skeletom mamutice Vike pronađenim 27 metara pod zemljom.",
      "location": "Kostolac, Požarevac"
    },
    "zh": {
      "title": "维米纳西姆考古公园 (Viminacium)",
      "shortDescription": "古罗马行省首府遗址，珍藏古罗马沉船与百万年前的猛犸象化石。",
      "longDescription": "维米纳西姆曾是罗马帝国上默西亚行省首府及第七克劳狄军团驻地，鼎盛时期人口达四万。园区完整呈现古罗马圆形剧场、地暖浴场、陵墓，以及出土于地下27米处的“维卡”猛犸象化石公园。",
      "location": "科斯托拉茨，波扎雷瓦茨"
    },
    "de": {
      "title": "Archäologischer Park Viminacium",
      "shortDescription": "Antike römische Provinzhauptstadt mit erhaltenen Flussschiffen und einem Millionen Jahre alten Mammutskelett.",
      "longDescription": "Viminacium war Hauptstadt der römischen Provinz Moesia Superior und Legionslager der Legio VII Claudia mit einst 40.000 Einwohnern. Neben Amphitheater, Thermen und Mausoleum begeistert der Mammut-Park mit dem in 27 Metern Tiefe entdeckten Skelett des Mammuts Vika.",
      "location": "Kostolac, Požarevac"
    },
    "ru": {
      "title": "Археологический парк Виминациум",
      "shortDescription": "Античная столица римской провинции с сохранившимися римскими судами и скелетом мамонта возрастом в миллионы лет.",
      "longDescription": "Виминациум был столицей римской провинции Верхняя Мёзия и лагерем VII Клавдиева легиона с населением до 40 000 человек. Комплекс включает амфитеатр, термы с подогревом полов, мавзолей и уникальный Парк мамонтов со скелетом мамонтихи Вики, найденным на глубине 27 метров.",
      "location": "Костолац, Пожаревац"
    },
    "es": {
      "title": "Parque Arqueológico de Viminacium",
      "shortDescription": "Antigua capital provincial romana con barcos preservados y el esqueleto de un mamut de millones de años.",
      "longDescription": "Viminacium fue la capital de Moesia Superior y campamento de la Legio VII Claudia, llegando a albergar 40.000 habitantes. El recinto exhibe un anfiteatro, termas con calefacción subterránea, mausoleo y el Parque del Mamut con el esqueleto «Vika», hallado a 27 metros de profundidad.",
      "location": "Kostolac, Požarevac"
    }
  },
  "18": {
    "sr": {
      "title": "Đerdapska klisura",
      "shortDescription": "Najduža rečna klisura u Evropi i grandiozna granica carstava gde Dunav prolazi kroz Gvozdenu kapiju.",
      "longDescription": "Đerdapska klisura predstavlja najveći rečni proboj u Evropi, gde Dunav seče Karpate i Balkanske planine kroz četiri klisure i tri kotline. Nekadašnji rimski Limes čuva Trajanovu tablu iz 100. godine, a na najužem delu Kazana reka se sužava na svega 150 metara uz dubinu do 90 metara.",
      "location": "Golubac – Donji Milanovac"
    },
    "zh": {
      "title": "铁门峡谷 (Đerdap Gorge)",
      "shortDescription": "欧洲最长的河流大峡谷，多瑙河冲破山脉、交汇罗马遗迹与壮阔山河的天然门户。",
      "longDescription": "铁门峡谷是多瑙河切穿喀尔巴阡山脉与巴尔干山脉形成的欧洲最大河谷，包含四段峡谷与三座盆地。这里曾是罗马帝国边墙，崖壁保留着公元100年的图拉真铭牌，最窄处河面仅150米而水深达90米。",
      "location": "戈卢巴茨 – 多尼米拉诺瓦茨"
    },
    "de": {
      "title": "Đerdap-Schlucht (Eisernes Tor)",
      "shortDescription": "Europas längster Flussdurchbruch — eine gewaltige Natur- und Kulturlandschaft zwischen Römischem Limes und Donau.",
      "longDescription": "In der Đerdap-Schlucht bricht sich die Donau ihren Weg zwischen Karpaten und Balkangebirge durch vier Schluchten und drei Becken. Die in den Fels gemeißelte Tabula Traiana (100 n. Chr.) erinnert an die römische Reichsgrenze, während der Fluss sich am Kessel auf 150 Meter verengt und 90 Meter Tiefe erreicht.",
      "location": "Golubac – Donji Milanovac"
    },
    "ru": {
      "title": "Джердапское ущелье (Железные Ворота)",
      "shortDescription": "Самый длинный речной каньон Европы — величественный рубеж империй, где Дунай прорывается сквозь горы.",
      "longDescription": "Джердапское ущелье — крупнейшее речное ущелье Европы, состоящее из четырёх теснин и трёх котловин. Здесь проходил римский Лимес, отмеченный высеченной в скале Таблицей Траяна (100 г. н. э.), а в районе Казана русло сужается до 150 метров при глубине до 90 метров.",
      "location": "Голубац – Дони-Милановац"
    },
    "es": {
      "title": "Garganta de Đerdap (Puertas de Hierro)",
      "shortDescription": "El cañón fluvial más largo de Europa — frontera milenaria entre imperios donde el Danubio esculpe las Puertas de Hierro.",
      "longDescription": "La garganta de Đerdap es el mayor desfiladero fluvial de Europa, donde el Danubio abre paso entre los Cárpatos y los Balcanes. Antiguo Limes romano señalado por la Tabula Traiana (año 100 d. C.), el río llega a estrecharse a 150 metros con 90 metros de profundidad.",
      "location": "Golubac – Donji Milanovac"
    }
  },
  "19": {
    "sr": {
      "title": "Golubačka tvrđava",
      "shortDescription": "Jedno od najlepših srednjovekovnih utvrđenja na Dunavu, čuvar ulaza u Đerdapsku klisuru.",
      "longDescription": "Podignuta na samom ulazu u Gvozdenu kapiju, Golubačka tvrđava iz 14. veka broji deset kula povezanih masivnim bedemima. Kroz vekove su je branili Srbi, Ugari i Osmanlije, a despot Stefan Lazarević značajno ju je proširio 1403. godine. Nakon temeljite obnove 2019. godine, danas je prvoklasan istorijski kompleks nad Dunavom.",
      "location": "Golubac"
    },
    "zh": {
      "title": "戈卢巴茨要塞 (Golubac Fortress)",
      "shortDescription": "扼守多瑙河铁门入口的巴尔干最雄伟中世纪河防城堡之一。",
      "longDescription": "始建于14世纪的戈卢巴茨要塞矗立在铁门峡谷咽喉，由十座石塔与巍峨城墙相连，曾为塞尔维亚、匈牙利与奥斯曼帝国反复争夺。经2019年全面修缮后，已成为俯瞰多瑙河历史的典范级文化公园。",
      "location": "戈卢巴茨"
    },
    "de": {
      "title": "Festung Golubac",
      "shortDescription": "Eine der eindrucksvollsten mittelalterlichen Flussfestungen des Balkans am Eingang zum Eisernen Tor.",
      "longDescription": "Die aus dem 14. Jahrhundert stammende Festung Golubac wacht mit zehn durch wuchtige Mauern verbundenen Türmen über die Donau. Jahrhundertelang zwischen Serben, Ungarn und Osmanen umkämpft und 2019 umfassend restauriert, bildet sie heute einen erstklassigen historischen Park.",
      "location": "Golubac"
    },
    "ru": {
      "title": "Голубацкая крепость",
      "shortDescription": "Одна из самых впечатляющих средневековых крепостей на Дунае, охраняющая вход в Железные Ворота.",
      "longDescription": "Возведённая в XIV веке у входа в Джердапское ущелье, крепость состоит из десяти башен, соединённых массивными стенами. За неё веками боролись сербы, венгры и османы, а после масштабной реставрации 2019 года она превратилась в первоклассный исторический парк над Дунаем.",
      "location": "Голубац"
    },
    "es": {
      "title": "Fortaleza de Golubac",
      "shortDescription": "Una de las fortificaciones fluviales medievales más majestuosas de los Balcanes, guardiana de las Puertas de Hierro.",
      "longDescription": "Alzada en el siglo XIV a la entrada del desfiladero de Đerdap, la fortaleza de Golubac enlaza diez torres mediante recias murallas sobre el Danubio. Disputada por serbios, húngaros y otomanos y restaurada por completo en 2019, es hoy un parque histórico de primer nivel.",
      "location": "Golubac"
    }
  },
  "20": {
    "sr": {
      "title": "Lepenski Vir",
      "shortDescription": "Najznačajnije mezolitsko arheološko nalazište Evrope staro više od 8.000 godina sa jedinstvenim praistorijskim skulpturama.",
      "longDescription": "Lepenski Vir, koji je 1967. otkrio Dragoslav Srejović, najstarije je planski građeno naselje na svetu (9500–6000. p. n. e.). Kultura je čuvena po trapezastim osnovama kuća i prvim monumentalnim skulpturama Evrope sa ribolikim ljudskim licima. Savremeni muzej štiti izvorno nalazište i pripoveda o rađanju prve rečne civilizacije na Dunavu.",
      "location": "Blizu Donjeg Milanovca"
    },
    "zh": {
      "title": "勒潘斯基维尔遗址 (Lepenski Vir)",
      "shortDescription": "距今8,000余年的欧洲最重要中石器时代考古遗址，拥有神秘的鱼面人像石雕。",
      "longDescription": "1967年由考古学家德拉戈斯拉夫·斯雷约维奇发现，勒潘斯基维尔是世界上最古老的规划聚落之一（公元前9500–6000年）。梯形房屋基址与欧洲最早的纪念性砂岩人面鱼身雕像在现代化玻璃展馆中诉说着多瑙河史前文明的起源。",
      "location": "多尼米拉诺瓦茨附近"
    },
    "de": {
      "title": "Lepenski Vir",
      "shortDescription": "Europas bedeutendste mesolithische Ausgrabungsstätte mit 8.000 Jahre alten Siedlungsstrukturen und rätselhaften Steinskulpturen.",
      "longDescription": "Die 1967 von Dragoslav Srejović entdeckte Kultur von Lepenski Vir (9500–6000 v. Chr.) gilt als älteste geplante Siedlung der Welt. Trapezförmige Hausgrundrisse und monumentale fischähnliche Sandsteinskulpturen werden in einem lichtdurchfluteten modernen Museum direkt über der Originalstätte bewahrt.",
      "location": "Nahe Donji Milanovac"
    },
    "ru": {
      "title": "Лепенски-Вир",
      "shortDescription": "Важнейший мезолитический археологический памятник Европы возрастом более 8 000 лет с загадочными каменными скульптурами.",
      "longDescription": "Открытое в 1967 году Драгославом Срейовичем поселение Лепенски-Вир (9500–6000 гг. до н. э.) считается древнейшим плановым поселением мира. Трапециевидные жилища и древнейшие в Европе монументальные рыбоподобные скульптуры бережно сохранены под крышей современного музея на берегу Дуная.",
      "location": "Рядом с Дони-Милановацем"
    },
    "es": {
      "title": "Lepenski Vir",
      "shortDescription": "El yacimiento mesolítico más importante de Europa, con más de 8.000 años de historia y enigmáticas esculturas prehistóricas.",
      "longDescription": "Descubierto en 1967 por Dragoslav Srejović, Lepenski Vir (9500–6000 a. C.) es el asentamiento planificado más antiguo del mundo. Sus viviendas trapezoidales y las primeras esculturas monumentales de arenisca de Europa se exhiben en un luminoso museo moderno sobre el propio sitio.",
      "location": "Cerca de Donji Milanovac"
    }
  },
  "21": {
    "sr": {
      "title": "Fruška gora",
      "shortDescription": "Vojvođanska „Sveta gora” koja spaja šumski mir sa 16 pravoslavnih manastira i vrhunskim vinarijama.",
      "longDescription": "Fruška gora je kulturno i prirodno utočište severne Srbije, poznato po srednjovekovnim manastirima koji su vekovima čuvali srpski identitet. Danas spaja butik vinarije, uređene šumske staze i manastirski med, pružajući idealan beg od 1 do 3 dana u znaku tišine, biljne tradicije i lagane seoske gastronomije.",
      "location": "Nacionalni park Fruška gora"
    },
    "zh": {
      "title": "弗鲁什格拉山 (Fruška Gora)",
      "shortDescription": "伏伊伏丁那的“圣山”，融合静谧森林疗愈、16座东正教修道院与精品酒庄。",
      "longDescription": "弗鲁什格拉山是塞尔维亚北部的自然与精神圣地，山间隐藏着自奥斯曼时期守护民族记忆的16座修道院。如今这里荟萃精品酒庄、森林徒步小径与修道院蜂蜜，是1至3日静心度假的优雅之选。",
      "location": "弗鲁什格拉国家公园"
    },
    "de": {
      "title": "Fruška Gora",
      "shortDescription": "Der „Heilige Berg“ der Vojvodina verbindet erholsame Wälder mit 16 orthodoxen Klöstern und feinen Weingütern.",
      "longDescription": "Die Fruška Gora im Norden Serbiens bewahrte über Jahrhunderte durch ihre Klöster das serbische Kulturerbe. Heute lädt das grüne Mittelgebirge mit Boutique-Weingütern, ruhigen Waldwegen und Klosterhonig zu entspannten 1- bis 3-tägigen Auszeiten ein.",
      "location": "Nationalpark Fruška Gora"
    },
    "ru": {
      "title": "Фрушка-Гора",
      "shortDescription": "«Святая гора» Воеводины, объединяющая лесную тишину, 16 православных монастырей и бутик-винодельни.",
      "longDescription": "Фрушка-Гора — природный и духовный заповедник северной Сербии, чьи монастыри веками берегли сербскую культуру. Сегодня это идеальное место для 1–3-дневного спокойного отдыха среди лесных троп, монастырского мёда и изысканных локальных виноделен.",
      "location": "Национальный парк Фрушка-Гора"
    },
    "es": {
      "title": "Fruška Gora",
      "shortDescription": "La «Montaña Sagrada» de Voivodina combina bienestar forestal con 16 monasterios ortodoxos y bodegas de autor.",
      "longDescription": "Fruška Gora es un refugio natural y espiritual en el norte de Serbia, célebre por sus monasterios medievales. Hoy ofrece bodegas boutique, senderos tranquilos entre bosques y miel monástica para escapadas serenas de uno a tres días.",
      "location": "Parque Nacional Fruška Gora"
    }
  },
  "22": {
    "sr": {
      "title": "Mokra Gora",
      "shortDescription": "Najfilmskiji planinski kraj Srbije, dom legendarne muzejske železnice Šarganska osmica i tradicionalne drvene arhitekture.",
      "longDescription": "Mokra Gora donosi nostalgično putovanje kroz zapadnu Srbiju čije je srce Šarganska osmica — inženjersko remek-delo uskotračne pruge koja u obliku broja osam prolazi kroz tunele i planinske useke. Kraj povezan sa rediteljem Emirom Kusturicom spaja planinsku tradiciju, industrijsko nasleđe i prepoznatljivu estetiku Drvengrada.",
      "location": "Zlatiborski okrug"
    },
    "zh": {
      "title": "莫克拉戈拉 (Mokra Gora)",
      "shortDescription": "塞尔维亚最具电影感的山谷胜地，传奇“萨尔干8字铁路”与传统木屋建筑所在地。",
      "longDescription": "莫克拉戈拉带来穿越巴尔干群山的怀旧旅程。其核心是呈“8”字形盘山穿隧的窄轨蒸汽火车“萨尔干8字铁路”，与著名导演埃米尔·库斯图里卡打造的木头村共同构筑起山野文化与工业遗产交融的独特风景。",
      "location": "兹拉蒂博尔地区"
    },
    "de": {
      "title": "Mokra Gora",
      "shortDescription": "Serbiens filmreifste Gebirgslandschaft mit der legendären Museumsbahn Šargan-Acht und traditioneller Holzarchitektur.",
      "longDescription": "Mokra Gora entführt auf eine nostalgische Reise durch die westserbischen Berge. Herzstück ist die Schmalspurbahn Šarganska osmica, die sich in Form einer Acht durch Tunnel und steile Hänge windet — ergänzt durch die unverwechselbare Holzarchitektur des Dorfes Drvengrad.",
      "location": "Bezirk Zlatibor"
    },
    "ru": {
      "title": "Мокра-Гора",
      "shortDescription": "Самый кинематографичный горный край Сербии — родина легендарной узкоколейки «Шарганская восьмёрка» и деревянного зодчества.",
      "longDescription": "Мокра-Гора дарит ностальгическое путешествие по горам западной Сербии. Её главное сокровище — историческая железная дорога «Шарганская восьмёрка», петляющая сквозь туннели и ущелья, гармонично дополненная самобытной эстетикой деревни Дрвенград.",
      "location": "Златиборский округ"
    },
    "es": {
      "title": "Mokra Gora",
      "shortDescription": "El paisaje montañoso más cinematográfico de Serbia, hogar del legendario tren histórico Šargan Ocho y la arquitectura en madera.",
      "longDescription": "Mokra Gora ofrece un viaje nostálgico por las montañas balcánicas con el ferrocarril de vía estrecha Šargan Ocho como emblema, trazando un bucle en forma de ocho entre túneles y bosques junto a la singular aldea de madera impulsada por Emir Kusturica.",
      "location": "Distrito de Zlatibor"
    }
  },
  "25": {
    "sr": {
      "title": "Rajačke pimnice",
      "shortDescription": "Jedinstveno vinsko selo sa preko 270 kamenih podruma iz 18. veka i autentičnom vinskom tradicijom istočne Srbije.",
      "longDescription": "Rajačke pimnice predstavljaju neponovljivu celinu kamenih vinskih podruma građenih od sredine 18. do početka 20. veka isključivo za odležavanje vina. Uz obližnje staro groblje sa kamenim spomenicima solarnih motiva, kraj je čuven po retkoj autohtonoj sorti Crna tamjanika i iskrenom teroaru Negotinske Krajine.",
      "location": "Blizu Negotina"
    },
    "zh": {
      "title": "拉雅茨石砌酒窖村 (Rajačke Pimnice)",
      "shortDescription": "塞尔维亚东部由270余座18世纪石头酒窖组成的独特葡萄酒文化遗产村落。",
      "longDescription": "拉雅茨酒窖村建于18世纪中叶至20世纪初，当地村民以砂岩与橡木专筑石屋用于陈酿美酒。毗邻刻有太阳图腾的古老石墓，此地以珍稀本土品种黑香葡萄（Crna Tamjanika）展现最纯正的巴尔干风土。",
      "location": "内戈廷附近"
    },
    "de": {
      "title": "Rajačke Pimnice (Steinkellerdorf)",
      "shortDescription": "Einzigartiges Weindorf aus über 270 Steinkellern des 18. Jahrhunderts mit ursprünglicher Weintradition in Ostserbien.",
      "longDescription": "Die Rajačke Pimnice wurden vom 18. bis frühen 20. Jahrhundert ausschließlich zur Weinreifung aus lokalem Sandstein und Eichenholz errichtet. Gemeinsam mit dem historischen Friedhof voller Sonnensymbole und der seltenen Rebsorte Crna Tamjanika bieten sie ein unverfälschtes Weinerlebnis.",
      "location": "Nahe Negotin"
    },
    "ru": {
      "title": "Раяцкие пимницы",
      "shortDescription": "Уникальная винная деревня из более чем 270 каменных погребов XVIII века в восточной Сербии.",
      "longDescription": "Раяцкие пимницы — неповторимый ансамбль каменных винных погребов XVIII — начала XX века, построенных жителями Раяца исключительно для выдержки вина. Рядом сохранилось старинное кладбище с солнечными символами, а главной гордостью края остаётся редкий сорт Чёрная Тамьяника.",
      "location": "Рядом с Неготином"
    },
    "es": {
      "title": "Rajačke Pimnice",
      "shortDescription": "Singular aldea vinícola del siglo XVIII con más de 270 bodegas de piedra y una profunda tradición enológica en el este de Serbia.",
      "longDescription": "Construidas entre mediados del siglo XVIII y principios del XX en piedra arenisca y roble exclusivamente para criar vino, las Rajačke Pimnice conforman un conjunto irrepetible junto al antiguo cementerio de motivos solares y la rara variedad autóctona Crna Tamjanika.",
      "location": "Cerca de Negotin"
    }
  },
  "26": {
    "sr": {
      "title": "Stara planina",
      "shortDescription": "Jedan od najmanje urbanizovanih planinskih masiva Srbije sa netaknutom divljinom, vodopadima i starim stočarskim tradicijama.",
      "longDescription": "Stara planina čuva najviši vrh uže Srbije, Midžor (2.169 m), kameno selo Gostušu i čuvene vodopade poput Tupavice (25 m), koja se zimi pretvara u ledenu zavesu. Za istinske ljubitelje prirode pruža susret sa starim pastirskim životom pirotskog kraja, planinskim sirevima, lekovitim biljem i dubokom tišinom daleko od gradske vreve.",
      "location": "Jugoistočna Srbija"
    },
    "zh": {
      "title": "斯塔拉山脉 (Stara Planina)",
      "shortDescription": "塞尔维亚保存最原始的高山秘境之一，拥有苍茫荒野、飞瀑奇观与古老牧羊传统。",
      "longDescription": "斯塔拉山脉坐拥塞尔维亚最高峰米乔尔峰（2,169米）、石头村戈斯图沙与冬日凝成冰墙的图帕维察瀑布（25米）。远离喧嚣的群山保留着皮罗特高原的牧羊文化、高山奶酪与草药采摘传统，是真正的静谧荒野。",
      "location": "塞尔维亚东南部"
    },
    "de": {
      "title": "Stara Planina (Balkangebirge)",
      "shortDescription": "Eines der ursprünglichsten Gebirge Serbiens mit weiter Wildnis, Wasserfällen und lebendiger Hirtenkultur.",
      "longDescription": "Die Stara Planina beherbergt den Midžor (2.169 m), das Steindorf Gostuša und eindrucksvolle Wasserfälle wie Tupavica (25 m). Abseits städtischer Hektik bietet das Gebirge unverfälschte Natur, Bergkäse aus der Region Pirot, Wildkräuter und tiefe Stille.",
      "location": "Südostserbien"
    },
    "ru": {
      "title": "Стара-Планина",
      "shortDescription": "Один из наименее урбанизированных горных массивов Сербии с первозданной природой, водопадами и пастушескими традициями.",
      "longDescription": "Стара-Планина хранит высшую точку центральной Сербии Миджор (2 169 м), каменное село Гостуша и впечатляющий 25-метровый водопад Тупавица. Здесь сохранился подлинный уклад горных пастухов, выдержанные сыры, целебные травы и глубокая тишина вдалеке от мегаполисов.",
      "location": "Юго-Восточная Сербия"
    },
    "es": {
      "title": "Stara Planina",
      "shortDescription": "Uno de los macizos menos urbanizados de Serbia: naturaleza intacta, cascadas espectaculares y tradiciones pastoriles auténticas.",
      "longDescription": "Stara Planina alberga el pico Midžor (2.169 m), la aldea de piedra de Gostuša y cascadas como Tupavica (25 m). Lejos del bullicio urbano, invita a descubrir quesos de altura, hierbas medicinales y la profunda quietud de la alta montaña del sudeste serbio.",
      "location": "Sudeste de Serbia"
    }
  },
  "27": {
    "sr": {
      "title": "Restoran Homa",
      "shortDescription": "Pionir savremene visoke kuhinje u Beogradu — minimalistički prostor koji spaja domaće namirnice i moderne kulinarske tehnike.",
      "longDescription": "Homa na Dorćolu, pod vođstvom šefa Filipa Ćirića, intelektualni je predvodnik beogradske fine-dining scene. Minimalistički beli ambijent usmerava pažnju na degustacione menije od 8 ili 12 sledova, gde domaći teroar — mangulica, šumski tartufi i sezonsko bilje — dobija savremenu evropsku interpretaciju prepoznatu i u Mišlenovom vodiču.",
      "location": "Dorćol, Beograd"
    },
    "zh": {
      "title": "Homa 餐厅",
      "shortDescription": "贝尔格莱德现代精致餐饮先驱，在极简雅致空间中以当代技法诠释本土风土。",
      "longDescription": "位于多尔乔尔街区的 Homa 由主厨菲利普·奇里奇掌舵，是米其林指南首批推荐的塞尔维亚餐厅之一。纯白极简美学将全部焦点留给8道或12道品鉴菜单，把曼加利察猪与森林松露等本土食材升华为精致现代佳肴。",
      "location": "贝尔格莱德，多尔乔尔"
    },
    "de": {
      "title": "Restaurant Homa",
      "shortDescription": "Belgrads Pionier der modernen Spitzenküche — minimalistisches Ambiente mit regionalen Produkten und zeitgenössischer Technik.",
      "longDescription": "Unter Küchenchef Filip Ćirić setzt das Homa im Viertel Dorćol Maßstäbe für die moderne serbische Gastronomie. In puristischem Weiß stehen 8- oder 12-Gänge-Menüs im Mittelpunkt, die Mangalica-Schwein und Waldtrüffel meisterhaft veredeln und früh vom Guide Michelin empfohlen wurden.",
      "location": "Dorćol, Belgrad"
    },
    "ru": {
      "title": "Ресторан Homa",
      "shortDescription": "Пионер современной высокой кухни Белграда — минималистичное пространство, объединяющее локальные продукты и передовые техники.",
      "longDescription": "Ресторан Homa на Дорчоле под руководством шефа Филипа Чирича — один из первых сербских ресторанов, рекомендованных гидом Мишлен. Лаконичный белый интерьер фокусирует внимание на дегустационных сетах из 8 или 12 перемен с мангалицей, лесными трюфелями и современным авторским почерком.",
      "location": "Дорчол, Белград"
    },
    "es": {
      "title": "Restaurante Homa",
      "shortDescription": "Pionero de la alta cocina contemporánea en Belgrado — espacio minimalista que une producto local y técnica de vanguardia.",
      "longDescription": "Dirigido por el chef Filip Ćirić en Dorćol, Homa es uno de los primeros restaurantes serbios recomendados por la Guía Michelin. Su estética blanca minimalista cede todo el protagonismo a menús degustación de 8 o 12 pases con cerdo mangalica y trufa de bosque.",
      "location": "Dorćol, Belgrado"
    }
  },
  "29": {
    "sr": {
      "title": "Kalemegdanska terasa",
      "shortDescription": "Večera u zalazak sunca i džez unutar zidina Beogradske tvrđave sa pogledom na ušće Save u Dunav.",
      "longDescription": "Smeštena kod Zindan kapije iz 15. veka na Beogradskoj tvrđavi, Kalemegdanska terasa decenijama je mesto susreta beogradske elegancije. Spaja francuski nadahnutu visoku kuhinju, pogled na Veliko ratno ostrvo i ušće dve reke, dok večeri uz džez prizivaju otmenost međuratnog Beograda.",
      "location": "Kalemegdan, Beograd"
    },
    "zh": {
      "title": "卡莱梅格丹露台餐厅 (Kalemegdanska Terasa)",
      "shortDescription": "在贝尔格莱德要塞古老城墙内，伴随日落、爵士乐与萨瓦河多瑙河交汇全景共进晚餐。",
      "longDescription": "坐落于15世纪津丹城门旁的卡莱梅格丹露台餐厅数十年来一直是贝尔格莱德优雅社交地标。法式精致料理、大战争岛与双河交汇的辽阔景致，以及入夜后的现场爵士乐，共同重现战间期贝尔格莱德的迷人风华。",
      "location": "贝尔格莱德，卡莱梅格丹"
    },
    "de": {
      "title": "Kalemegdanska Terasa",
      "shortDescription": "Abendessen bei Sonnenuntergang und Jazz inmitten der Belgrader Festung mit Blick auf den Zusammenfluss von Save und Donau.",
      "longDescription": "Nahe dem Zindan-Tor aus dem 15. Jahrhundert gelegen, verbindet die Kalemegdanska Terasa seit Jahrzehnten französisch inspirierte Küche mit dem Blick über die Große Kriegsinsel und das Wasserpanorama. Live-Jazz am Abend lässt die Eleganz des Belgrads der Zwischenkriegszeit aufleben.",
      "location": "Kalemegdan, Belgrad"
    },
    "ru": {
      "title": "Ресторан Kalemegdanska Terasa",
      "shortDescription": "Ужин на закате и живой джаз в стенах Белградской крепости с видом на слияние Савы и Дуная.",
      "longDescription": "Расположенная у ворот Зиндан XV века в Белградской крепости, Kalemegdanska Terasa десятилетиями объединяет высокую кухню с французским акцентом и панораму Большого Военного острова. Вечерний джаз воссоздаёт утончённую атмосферу межвоенного Белграда.",
      "location": "Калемегдан, Белград"
    },
    "es": {
      "title": "Kalemegdanska Terasa",
      "shortDescription": "Cenas al atardecer y jazz en vivo entre las murallas de la Fortaleza de Belgrado con vistas a la confluencia del Sava y el Danubio.",
      "longDescription": "Ubicada junto a la Puerta Zindan del siglo XV, Kalemegdanska Terasa combina cocina de inspiración francesa con vistas panorámicas a la Gran Isla de la Guerra y el encuentro de los dos ríos, evocando al caer la noche la elegancia del Belgrado de entreguerras.",
      "location": "Kalemegdan, Belgrado"
    }
  },
  "30": {
    "sr": {
      "title": "Drvengrad (Mećavnik)",
      "shortDescription": "Umetničko drveno planinsko selo reditelja Emira Kusturice — spoj tradicionalne arhitekture, filma i planinske kulture.",
      "longDescription": "Drvengrad na brdu Mećavnik, poznat i kao Küstendorf, umetnička je celina stvorena za film „Život je čudo” iz 2004. godine. Sve drvene građevine — uključujući crkvu Svetog Save i bioskop — prenete su sa starih seoskih imanja, a selo svake godine okuplja svetske filmske autore na festivalu Kustendorf.",
      "location": "Mokra Gora"
    },
    "zh": {
      "title": "木头村 (Drvengrad / Küstendorf)",
      "shortDescription": "导演埃米尔·库斯图里卡打造的艺术木屋山村，融合传统木构、怀旧情怀与电影文化。",
      "longDescription": "坐落于梅查夫尼克山丘的木头村最初为2004年电影《生命是个奇迹》而建。村中包括圣萨瓦教堂与精品影院在内的所有木结构建筑皆移建自古老农舍，每年举办的库斯图里卡国际电影节更吸引全球影人齐聚山间。",
      "location": "莫克拉戈拉"
    },
    "de": {
      "title": "Drvengrad (Küstendorf)",
      "shortDescription": "Das von Regisseur Emir Kusturica geschaffene künstlerische Holzdorf vereint ländliche Architektur, Kino und Gebirgskultur.",
      "longDescription": "Drvengrad auf dem Hügel Mećavnik entstand 2004 als Gesamtkunstwerk für den Film „Das Leben ist ein Wunder“. Sämtliche Holzhäuser, die Kirche und das Boutique-Kino wurden aus historischen Bauernhäusern gerettet und bilden alljährlich die Kulisse des internationalen Küstendorf-Filmfestivals.",
      "location": "Mokra Gora"
    },
    "ru": {
      "title": "Дрвенград (Кюстендорф)",
      "shortDescription": "Художественная деревянная горная деревня режиссёра Эмира Кустурицы — синтез традиционного зодчества и кино.",
      "longDescription": "Дрвенград на холме Мечавник был создан Эмиром Кустурицей в 2004 году для фильма «Жизнь как чудо». Все деревянные дома, церковь Святого Саввы и кинотеатр перенесены из старинных сёл, а сама деревня ежегодно принимает звёзд мирового кино на фестивале Кюстендорф.",
      "location": "Мокра-Гора"
    },
    "es": {
      "title": "Drvengrad (Küstendorf)",
      "shortDescription": "Aldea artística de madera creada por el cineasta Emir Kusturica — fusión de arquitectura tradicional, nostalgia y cultura de montaña.",
      "longDescription": "Situada en la colina de Mećavnik, Drvengrad nació para la película «La vida es un milagro» (2004). Todas sus construcciones de madera —incluidos la iglesia de San Sava y el cine— proceden de casas rurales rescatadas, y cada año acoge el festival internacional Küstendorf.",
      "location": "Mokra Gora"
    }
  },
  "32": {
    "sr": {
      "title": "Nacionalni park Tara",
      "shortDescription": "Najjača planinska destinacija Srbije za šumski oporavak i čist vazduh — guste četinarske šume, kanjon Drine i Banjska stena.",
      "longDescription": "Nacionalni park Tara dom je živog fosila Pančićeve omorike (Picea omorika), koju je 1875. otkrio Josif Pančić. Obuhvata visoke šumske visoravni, 1.000 metara dubok kanjon Drine i stanište mrkog medveda. Odsustvo masovnog turizma čini Taru istinskom riznicom evropskog biodiverziteta i mestom dubokog oporavka.",
      "location": "Zapadna Srbija"
    },
    "zh": {
      "title": "塔拉国家公园 (Tara National Park)",
      "shortDescription": "塞尔维亚首屈一指的森林疗愈与清新空气胜地，拥有苍翠松林、德里纳峡谷与巴尼斯卡岩。",
      "longDescription": "塔拉国家公园是植物学家潘契奇于1875年发现的“活化石”塞尔维亚云杉的故乡，涵盖深达千米的德里纳峡谷与棕熊栖息地。远离大众喧嚣的森林生态使这里成为欧洲生物多样性宝库与深度放松身心的理想之所。",
      "location": "塞尔维亚西部"
    },
    "de": {
      "title": "Nationalpark Tara",
      "shortDescription": "Serbiens führendes Wald- und Höhenziel für klare Luft, dichte Kiefernwälder, Drina-Canyon und Banjska Stena.",
      "longDescription": "Der Nationalpark Tara schützt die endemische Pančić-Fichte, 1.000 Meter tiefe Schluchten der Drina und ein wichtiges Rückzugsgebiet des Braunbären. Fernab vom Massentourismus bietet Tara reine Luft und einen nachhaltigen Rückzug in europäische Bergwildnis.",
      "location": "Westserbien"
    },
    "ru": {
      "title": "Национальный парк Тара",
      "shortDescription": "Главное горное направление Сербии для лесного восстановления — густые хвойные леса, каньон Дрины и Баньска-Стена.",
      "longDescription": "Национальный парк Тара — родина реликтовой сербской ели (Picea omorika), открытой Иосифом Панчичем в 1875 году, и заповедник бурого медведя. Глубокий каньон Дрины и отсутствие массового шума превращают Тару в идеальное место для перезагрузки среди первозданной природы.",
      "location": "Западная Сербия"
    },
    "es": {
      "title": "Parque Nacional Tara",
      "shortDescription": "El gran santuario montañoso de Serbia para sumergirse en bosques puros, aire limpio, el cañón del Drina y Banjska Stena.",
      "longDescription": "El Parque Nacional Tara protege la endémica pícea de Pančić, descubierta en 1875, el cañón del Drina de 1.000 metros de profundidad y el hábitat del oso pardo. Su calma lejos del turismo masivo lo convierte en un refugio privilegiado de biodiversidad europea.",
      "location": "Oeste de Serbia"
    }
  },
  "33": {
    "sr": {
      "title": "Tri šešira (Skadarlija)",
      "shortDescription": "Jedan od najstarijih i najprepoznatljivijih tradicionalnih restorana u Beogradu koji čuva duh boemske Skadarlije od 1864.",
      "longDescription": "Osnovana 1864. godine, kafana Tri šešira najstariji je restoran u kaldrmisanoj Skadarliji i čuvar beogradskih društvenih rituala 19. veka. Ugostila je svetske velikane i umetnike, a prepoznatljiva je po domaćim čorbama, specijalitetima sa roštilja i živoj starogradskoj muzici.",
      "location": "Skadarlija, Beograd"
    },
    "zh": {
      "title": "三帽酒馆 (Tri Šešira)",
      "shortDescription": "贝尔格莱德最古老、最具代表性的传统餐厅之一，自1864年起在波西米亚街区延续老城风韵。",
      "longDescription": "创立于1864年的三帽酒馆坐落于鹅卵石铺就的斯卡达利亚街，是老贝尔格莱德社交与美食仪式的守护者。在悠扬的传统弦乐伴奏下，奉上慢炖塞尔维亚浓汤与炭火烤肉，曾接待众多世界名流。",
      "location": "贝尔格莱德，斯卡达利亚"
    },
    "de": {
      "title": "Tri Šešira (Drei Hüte)",
      "shortDescription": "Eines der ältesten und bekanntesten Traditionslokale Belgrads im Bohème-Viertel Skadarlija seit 1864.",
      "longDescription": "Seit 1864 bewahrt das Tri Šešira im kopfsteingepflasterten Viertel Skadarlija die geselligen Tischrituale des alten Belgrad. Bei kräftigen Eintöpfen, Grillspezialitäten und akustischer Altstadtmusik (Starogradska) trafen sich hier Generationen von Künstlern und Staatsgästen.",
      "location": "Skadarlija, Belgrad"
    },
    "ru": {
      "title": "Ресторан Tri Šešira («Три шляпы»)",
      "shortDescription": "Один из старейших и самых узнаваемых традиционных ресторанов Белграда в богемной Скадарлии с 1864 года.",
      "longDescription": "Основанная в 1864 году кафана «Три шляпы» хранит дух и гастрономические ритуалы старого Белграда XIX века. Среди брусчатки Скадарлии под живую староградскую музыку здесь подают томлёные чорбы и классические блюда на гриле.",
      "location": "Скадарлия, Белград"
    },
    "es": {
      "title": "Tri Šešira (Tres Sombreros)",
      "shortDescription": "Uno de los restaurantes tradicionales más antiguos y emblemáticos de Belgrado, corazón del barrio bohemio de Skadarlija desde 1864.",
      "longDescription": "Fundado en 1864 en la calle adoquinada de Skadarlija, Tri Šešira conserva intactos los rituales gastronómicos del Belgrado del siglo XIX. Guisos tradicionales, carnes a la brasa y música acústica «starogradska» acompañan una velada llena de historia.",
      "location": "Skadarlija, Belgrado"
    }
  },
  "34": {
    "sr": {
      "title": "Subotica i Palić",
      "shortDescription": "Prefinjena srednjoevropska enklava čuvena po mađarskoj secesiji i istorijskom jezerskom odmaralištu sa olimpijskim nasleđem.",
      "longDescription": "Subotica je evropska prestonica mađarske secesije, predvođena Rajhlovom palatom (1904) i Gradskom kućom ukrašenom Žolnai keramikom. Obližnje jezero Palić bilo je otmeno austrougarsko letovalište koje je 1880. ugostilo Palićke sportske igre, dok peskoviti vinogradi rađaju čuvena vina sa peska.",
      "location": "Severna Vojvodina"
    },
    "zh": {
      "title": "苏博蒂察与帕利奇湖 (Subotica & Palić)",
      "shortDescription": "典雅的中欧风情重镇，以绚丽匈牙利新艺术建筑与历史悠久的湖畔度假胜地闻名。",
      "longDescription": "苏博蒂察是欧洲匈牙利新艺术（分离派）建筑之都，赖希勒宫与饰以乔尔奈陶瓷的市政厅美轮美奂。毗邻的帕利奇湖早在1880年便举办过帕利奇运动会，与当地“沙地之酒”共同演绎迷人的中欧多元文化。",
      "location": "伏伊伏丁那北部"
    },
    "de": {
      "title": "Subotica & Palić",
      "shortDescription": "Elegante mitteleuropäische Kulturlandschaft mit ungarischem Jugendstil und historischem Seebad.",
      "longDescription": "Subotica gilt als Zentrum ungarischer Sezessionsarchitektur mit dem Raichle-Palais (1904) und dem Rathaus mit Zsolnay-Keramik. Der nahe Palić-See war bereits 1880 Austragungsort der Palić-Sportspiele und rundet das Ensemble gemeinsam mit feinen Sandweinen ab.",
      "location": "Nord-Vojvodina"
    },
    "ru": {
      "title": "Суботица и Палич",
      "shortDescription": "Изысканный центральноевропейский анклав с шедеврами венгерского модерна и историческим озёрным курортом.",
      "longDescription": "Суботица славится архитектурой венгерского сецессиона — дворцом Райхля (1904) и Ратушей с керамикой Жолнаи. Соседнее озеро Палич принимало Паличские спортивные игры ещё в 1880 году, а северные виноградники рождают утончённые «вина с песков».",
      "location": "Северная Воеводина"
    },
    "es": {
      "title": "Subotica y Palić",
      "shortDescription": "Refinado enclave centroeuropeo célebre por su arquitectura modernista húngara y un histórico balneario lacustre.",
      "longDescription": "Subotica es capital europea de la Secesión húngara, encabezada por el Palacio Raichle (1904) y el Ayuntamiento adornado con cerámica Zsolnay. El cercano lago Palić acogió los Juegos Deportivos de Palić en 1880 y completa el conjunto junto a los minerales «Vinos de las Arenas».",
      "location": "Norte de Voivodina"
    }
  },
  "36": {
    "sr": {
      "title": "Naivno slikarstvo Kovačice",
      "shortDescription": "Međunarodno priznati umetnički pokret slovačke zajednice u Banatu — živopisni, sanjarski prikazi seoskog života.",
      "longDescription": "Kovačica je svetski kulturni fenomen u kome slovačka zajednica od 1940-ih neguje autentičnu školu naivnog slikarstva. Najpoznatija umetnica Zuzana Halupova (1925–2001) dobila je priznanje UNICEF-a, a slike jarkih boja i panonskih motiva čuvaju iskrenu vezu sa ruralnim nasleđem i danas privlače svetske kolekcionare.",
      "location": "Južni Banat"
    },
    "zh": {
      "title": "柯瓦奇察素人艺术 (Kovačica Naïve Art)",
      "shortDescription": "巴纳特斯洛伐克社群享誉国际的民间艺术流派，以绚丽梦幻的乡村画卷令藏家倾心。",
      "longDescription": "自20世纪40年代起，柯瓦奇察的斯洛伐克社群孕育了独树一帜的素人画派。代表画家苏珊娜·哈卢波娃曾获联合国儿童基金会嘉奖，明丽色彩与质朴田园叙事至今保持着真实纯粹的艺术生命力。",
      "location": "南巴纳特地区"
    },
    "de": {
      "title": "Naive Malerei von Kovačica",
      "shortDescription": "Weltweit geschätzte Volkskunstbewegung der slowakischen Gemeinschaft mit farbenfrohen, poetischen Dorfszenen.",
      "longDescription": "Seit den 1940er-Jahren pflegt die slowakische Minderheit in Kovačica eine unverwechselbare Schule der naiven Malerei. Ihre bekannteste Vertreterin Zuzana Halupova wurde von UNICEF gewürdigt; bis heute begeistern die leuchtenden Gemälde Sammler weltweit.",
      "location": "Südbanat"
    },
    "ru": {
      "title": "Наивное искусство Ковачицы",
      "shortDescription": "Всемирно признанная школа народной живописи словацкой общины Баната с яркими, сказочными сельскими сюжетами.",
      "longDescription": "С 1940-х годов словацкая община Ковачицы развивает уникальное направление наивного искусства. Работы знаменитой Зузаны Халуповой отмечены ЮНИСЕФ, а красочные полотна, отражающие душу паннонской деревни, высоко ценятся коллекционерами всего мира.",
      "location": "Южный Банат"
    },
    "es": {
      "title": "Arte Naíf de Kovačica",
      "shortDescription": "Movimiento artístico popular de fama internacional creado por la comunidad eslovaca del Banato con vibrantes escenas rurales.",
      "longDescription": "Desde los años 40, la minoría eslovaca de Kovačica ha cultivado una escuela singular de arte naíf. Su figura más célebre, Zuzana Halupova, fue distinguida por UNICEF, y sus lienzos llenos de color y vida campesina siguen cautivando a coleccionistas de todo el mundo.",
      "location": "Sur del Banato"
    }
  },
  "37": {
    "sr": {
      "title": "Restoran Ambar",
      "shortDescription": "Savremeni balkanski koncept malih tanjira na obali Save — moderan i otmen uvod u regionalne ukuse.",
      "longDescription": "Smešten u crvenim ciglenim magacinima Beton hale, Ambar spaja tradiciju i savremenu gastronomiju kroz koncept „balkanskih tapasa” za deljenje. Ajvar, kajmak, urnebes i specijaliteti sa roštilja prate probrana srpska vina i više od 40 vrhunskih domaćih rakija.",
      "location": "Beton hala, Beograd"
    },
    "zh": {
      "title": "Ambar 餐厅",
      "shortDescription": "萨瓦河畔的现代巴尔干小盘料理，以国际化精致手法呈现卡伊马克奶皮与创意烤肉等地域风味。",
      "longDescription": "位于历史悠久的红砖建筑群 Beton Hala 内，Ambar 凭借备受赞誉的“巴尔干塔帕斯”分享理念重新诠释阿伊瓦尔辣椒酱、卡伊马克与传统烤肉，并搭配精品塞尔维亚葡萄酒与40余款高端拉基亚果酒。",
      "location": "贝尔格莱德，Beton Hala"
    },
    "de": {
      "title": "Restaurant Ambar",
      "shortDescription": "Moderne Balkan-Küche im Small-Plate-Format am Save-Ufer — stilvoller Zugang zu regionalen Aromen.",
      "longDescription": "In den historischen Backsteinspeichern der Beton Hala interpretiert das preisgekrönte Ambar serbische Klassiker wie Ajvar, Kajmak und Grillspezialitäten als raffinierte „Balkan Tapas“ zum Teilen, begleitet von Boutique-Weinen und über 40 hochwertigen Rakijas.",
      "location": "Beton Hala, Belgrad"
    },
    "ru": {
      "title": "Ресторан Ambar",
      "shortDescription": "Современная балканская кухня в формате небольших блюд на набережной Савы — стильное знакомство с региональными вкусами.",
      "longDescription": "В исторических кирпичных складах Бетон-Халы ресторан Ambar переосмысливает сербские деликатесы — айвар, каймак, урнебес и авторский гриль — в концепции «балканских тапас», дополняя меню бутик-винами и более чем 40 сортами премиальной ракии.",
      "location": "Бетон-Хала, Белград"
    },
    "es": {
      "title": "Restaurante Ambar",
      "shortDescription": "Cocina balcánica contemporánea en formato de platos pequeños junto al río Sava — introducción cosmopolita a los sabores regionales.",
      "longDescription": "Situado en los históricos almacenes de ladrillo de Beton Hala, el premiado Ambar reinterpreta ajvar, kajmak y especialidades a la parrilla como sofisticadas «tapas balcánicas» para compartir, acompañadas de vinos boutique y más de 40 rakijas selectas.",
      "location": "Beton Hala, Belgrado"
    }
  },
  "41": {
    "zh": {
      "title": "Humska 雪茄品鉴俱乐部",
      "shortDescription": "坐落于静谧街区的私密高端会所，专供世界名贵雪茄与珍稀烈酒。",
      "longDescription": "位于贝尔格莱德优雅社区的私密雪茄酒廊，甄选全球顶级手工雪茄、陈年干邑与稀有威士忌，营造低调沉稳的高端社交体验。",
      "location": "贝尔格莱德，森雅克"
    }
  },
  "42": {
    "sr": {
      "title": "Salon 1905",
      "shortDescription": "Raskošno fine-dining iskustvo u istorijskom zdanju Geozavoda — spoj kraljevske estetike i vrhunskih evropskih kulinarskih tehnika.",
      "longDescription": "Salon 1905 nalazi se u čuvenoj zgradi Beogradske zadruge (Geozavod) iz 1907–1910. godine, remek-delu secesije i akademizma Nikole Nestorovića i Andre Stevanovića. Enterijer od mermera, bronze i zlatnih listića prati prefinjena kuhinja koja spaja domaće organske sastojke i klasične evropske tehnike u duhu beogradske Bel epoke.",
      "location": "Savamala, Beograd"
    },
    "zh": {
      "title": "Salon 1905 餐厅",
      "shortDescription": "坐落于历史地标 Geozavod 大楼的华美精致餐厅，将王室美学与经典欧陆厨艺融为一体。",
      "longDescription": "Salon 1905 位于建于1907–1910年的新艺术与学院派杰作贝尔格莱德合作社大楼内，大理石、青铜与金箔构筑出巴尔干最雍容的用餐殿堂。主厨以有机本土食材结合正统欧陆技法，重现20世纪初贝尔格莱德美好年代的自信风采。",
      "location": "贝尔格莱德，萨瓦马拉"
    },
    "de": {
      "title": "Salon 1905",
      "shortDescription": "Grandioses Fine Dining im historischen Geozavod-Gebäude — Belle-Époque-Glanz trifft klassische europäische Kochkunst.",
      "longDescription": "Der Salon 1905 residiert im monumentalen Gebäude der Belgrader Genossenschaft (1907–1910) inmitten von Marmor, Bronze und Blattgold. Die Küche verbindet regionale Bio-Zutaten mit klassischer europäischer Präzision zu einem unvergesslichen historischen Genussmoment.",
      "location": "Savamala, Belgrad"
    },
    "ru": {
      "title": "Ресторан Salon 1905",
      "shortDescription": "Парадная высокая кухня в историческом здании Геозавода — эстетика Белграда эпохи модерна и классические европейские техники.",
      "longDescription": "Salon 1905 разместился в шедевре архитектуры 1907–1910 годов — здании Белградского кооператива, поражающем отделкой из мрамора, бронзы и сусального золота. Кухня соединяет локальные органические продукты с высокой европейской классикой в духе Прекрасной эпохи.",
      "location": "Савамала, Белград"
    },
    "es": {
      "title": "Salon 1905",
      "shortDescription": "Gran experiencia de alta gastronomía en el histórico edificio Geozavod — estética regia y técnica culinaria europea clásica.",
      "longDescription": "Ubicado en la obra maestra de 1907–1910 de la Cooperativa de Belgrado, el Salon 1905 despliega un interior de mármol, bronce y pan de oro. Su cocina combina ingredientes orgánicos locales con técnicas europeas formales al estilo de la Belle Époque belgradense.",
      "location": "Savamala, Belgrado"
    }
  },
  "44": {
    "sr": {
      "title": "Muzej na otvorenom „Staro selo” Sirogojno",
      "shortDescription": "Autentično etno-selo koje čuva planinski život 19. veka i dom legendarne tradicije pletenja iz Sirogojna.",
      "longDescription": "Muzej „Staro selo” u Sirogojnu živi je prikaz dinarske planinske kulture sa preko 40 autentičnih drvenih brvnara starih i do 150 godina, prenetih iz zlatiborskih sela. Mesto je i kolevka čuvenog stila džempera iz Sirogojna koji je 1970-ih osvojio pariske modne piste, spajajući zanatstvo i nasleđe.",
      "location": "Zlatiborski kraj"
    },
    "zh": {
      "title": "斯罗格伊诺露天民俗博物馆 (Sirogojno)",
      "shortDescription": "真实保存19世纪山地乡村生活的露天民俗村，亦是传奇手工羊毛针织传统的发源地。",
      "longDescription": "斯罗格伊诺“老村”博物馆汇集40余座拥有约150年历史的原始迪纳拉式木屋，生动再现兹拉蒂博尔山地建筑与生活。此地同时诞生了20世纪70年代风靡巴黎时尚界的“斯罗格伊诺针织风格”，见证手工艺的绵延传承。",
      "location": "兹拉蒂博尔地区"
    },
    "de": {
      "title": "Freilichtmuseum Sirogojno („Staro Selo“)",
      "shortDescription": "Authentisches Bergdorf des 19. Jahrhunderts und Heimat der legendären Sirogojno-Stricktradition.",
      "longDescription": "Das Freilichtmuseum „Staro Selo“ bewahrt über 40 bis zu 150 Jahre alte Blockhäuser der dinarischen Bergkultur. Zugleich entstand hier in den 1970er-Jahren der weltbekannte Sirogojno-Strickstil, der handgefertigte Wollpullover bis auf Pariser Laufstege brachte.",
      "location": "Region Zlatibor"
    },
    "ru": {
      "title": "Музей под открытым небом Сирогойно («Старо Село»)",
      "shortDescription": "Аутентичная этнографическая деревня XIX века и родина легендарной школы ручного вязания Сирогойно.",
      "longDescription": "Музей «Старо Село» в Сирогойно объединяет свыше 40 подлинных деревянных срубов возрастом до 150 лет, отражающих быт динарского нагорья. Здесь же в 1970-х годах зародился знаменитый стиль шерстяных свитеров Сирогойно, покоривший подиумы Парижа.",
      "location": "Златиборский край"
    },
    "es": {
      "title": "Museo al Aire Libre de Sirogojno («Staro Selo»)",
      "shortDescription": "Aldea etnográfica auténtica que preserva la vida serrana del siglo XIX y cuna de los célebres tejidos de lana de Sirogojno.",
      "longDescription": "El museo «Staro Selo» reúne más de 40 cabañas originales de madera de hasta 150 años para preservar la arquitectura dinárica de Zlatibor. También es hogar del movimiento textil «Estilo Sirogojno», que alcanzó fama internacional en París en los años setenta.",
      "location": "Región de Zlatibor"
    }
  },
  "45": {
    "sr": {
      "title": "Niška tvrđava",
      "shortDescription": "Monumentalna osmanska tvrđava podignuta na rimskim temeljima u rodnom gradu cara Konstantina Velikog.",
      "longDescription": "Niška tvrđava je slojevito svedočanstvo balkanske istorije — sadašnje osmansko utvrđenje iz 1723. godine stoji iznad antičkog Naisa i vizantijskih ostataka. Unutar bedema nalaze se Bali-begova džamija iz 16. veka, rimski lapidarijum i stari hamam, a leti tvrđava postaje pozornica čuvenog Nišville džez festivala.",
      "location": "Niš, južna Srbija"
    },
    "zh": {
      "title": "尼什要塞 (Niš Fortress)",
      "shortDescription": "矗立于君士坦丁大帝故乡、建于古罗马遗址之上的传奇奥斯曼石砌城堡。",
      "longDescription": "现存1723年奥斯曼城墙建于古罗马奈苏斯与拜占庭遗迹之上，城内保留16世纪巴利贝格清真寺、古罗马碑铭廊与土耳其浴室。如今这座历史要塞每年夏季化身为国际知名的尼什维尔爵士音乐节舞台。",
      "location": "塞尔维亚南部，尼什"
    },
    "de": {
      "title": "Festung Niš",
      "shortDescription": "Bedeutende osmanische Festung auf römischen Fundamenten in der Geburtsstadt Kaiser Konstantins des Großen.",
      "longDescription": "Die heutige Anlage von 1723 erhebt sich über den Ruinen des antiken Naissus und byzantinischer Bauten. Im Inneren liegen die Bali-Beg-Moschee aus dem 16. Jahrhundert, ein römisches Lapidarium und das alte Hamam; im Sommer bildet sie die Kulisse des Nišville Jazz Festivals.",
      "location": "Niš, Südserbien"
    },
    "ru": {
      "title": "Нишская крепость",
      "shortDescription": "Величественная османская крепость на римском фундаменте в родном городе императора Константина Великого.",
      "longDescription": "Современная крепость 1723 года возвышается над руинами античного Наисса и византийских укреплений. Внутри сохранились мечеть Бали-бега XVI века, римский лапидарий и старинный хамам, а летом бастионы становятся сценой международного джазового фестиваля Nišville.",
      "location": "Ниш, Южная Сербия"
    },
    "es": {
      "title": "Fortaleza de Niš",
      "shortDescription": "Imponente fortaleza otomana levantada sobre cimientos romanos en la ciudad natal de Constantino el Grande.",
      "longDescription": "La fortaleza actual de 1723 descansa sobre los restos de la antigua Naissus romana y bizantina. En su interior conserva la mezquita Bali-beg (siglo XVI), un lapidario romano y un antiguo hammam, además de ser escenario estival del Festival Internacional de Jazz Nišville.",
      "location": "Niš, Sur de Serbia"
    }
  },
  "46": {
    "sr": {
      "title": "Resavska pećina",
      "shortDescription": "Jedan od najlepših uređenih pećinskih sistema Balkana sa dvoranama i kalcitnim nakitom starim milionima godina.",
      "longDescription": "Otkrivena 1962. godine, Resavska pećina duga je 4,5 km, od čega je 800 metara osvetljeno i uređeno za posetioce. Njene dvorane nastajale su 80 miliona godina i krase ih beli i crveni kalcitni stubovi uz stalnu temperaturu od 7 °C. U spoju sa obližnjim manastirom Manasija čini izuzetan celodnevni izlet.",
      "location": "Centralno-istočna Srbija"
    },
    "zh": {
      "title": "雷萨瓦洞穴 (Resava Cave)",
      "shortDescription": "巴尔干最精美且易于探访的溶洞系统之一，拥有历经数千万年形成的壮观方解石厅堂。",
      "longDescription": "1962年发现的雷萨瓦洞穴全长4.5公里，向游客开放800米灯光步道。历经8,000万年形成的红白方解石钟乳与恒温7°C的地下世界令人叹为观止，常与邻近的马纳西亚修道院组成极具深度的文化自然一日游。",
      "location": "塞尔维亚中东部"
    },
    "de": {
      "title": "Resava-Höhle",
      "shortDescription": "Eine der eindrucksvollsten Schauhöhlen des Balkans mit Millionen Jahre alten Kalzitformationen.",
      "longDescription": "Die 1962 entdeckte Resava-Höhle erstreckt sich über 4,5 Kilometer, wovon 800 Meter beleuchtet zugänglich sind. Bei konstanten 7 °C leuchten weiße und rote Kalzitsäulen in über 80 Millionen Jahre alten Hallen — ideal kombinierbar mit dem nahegelegenen Kloster Manasija.",
      "location": "Zentral-Ostserbien"
    },
    "ru": {
      "title": "Ресавская пещера",
      "shortDescription": "Одна из самых впечатляющих оборудованных пещер Балкан с кальцитовыми залами возрастом десятки миллионов лет.",
      "longDescription": "Открытая в 1962 году Ресавская пещера протянулась на 4,5 км, из которых 800 метров подсвечены и открыты для гостей. При постоянной температуре 7 °C в залах возрастом 80 миллионов лет сияют белые и красные кальцитовые образования; поездку идеально дополнить визитом в монастырь Манасия.",
      "location": "Центрально-Восточная Сербия"
    },
    "es": {
      "title": "Cueva de Resava",
      "shortDescription": "Uno de los sistemas subterráneos mejor acondicionados de los Balcanes, con salas y formaciones de calcita de millones de años.",
      "longDescription": "Descubierta en 1962, la cueva de Resava abarca 4,5 km, con 800 metros de pasarelas iluminadas a una temperatura constante de 7 °C. Sus galerías de calcita blanca y roja, moldeadas durante 80 millones de años, combinan a la perfección con el cercano monasterio de Manasija.",
      "location": "Centro-Este de Serbia"
    }
  },
  "47": {
    "sr": {
      "title": "Comunale Caffè e Cucina",
      "shortDescription": "Savremeni kosmopolitski duh Beograda na obali Save — mediteranska kuhinja i industrijski šik u Beton hali.",
      "longDescription": "Comunale u Beton hali pionir je industrijskog šika na beogradskom priobalju. Dug zajednički sto podstiče opušteni mediteranski ritual obedovanja uz precizne italijanske i jadranske ukuse, sporo fermentisane pice i svežu ribu u samom srcu oživljene rečne luke.",
      "location": "Beton hala, Beograd"
    },
    "zh": {
      "title": "Comunale 意式河畔餐厅",
      "shortDescription": "贝尔格莱德萨瓦河畔的都会活力地标，将地中海美食与 Beton Hala 工业美学融为一体。",
      "longDescription": "坐落于红砖河岸仓库 Beton Hala，Comunale 是贝尔格莱德工业风餐饮的开创者。长桌共享理念搭配精致意大利与亚得里亚海风味——慢发酵披萨与新鲜海鲜——成为城市创意与商界人士日落相聚的热门之选。",
      "location": "贝尔格莱德，Beton Hala"
    },
    "de": {
      "title": "Comunale Caffè e Cucina",
      "shortDescription": "Kosmopolitisches Flair an der Save: mediterrane Küche trifft Industrial Chic in der Beton Hala.",
      "longDescription": "Das Comunale in den alten Backsteinhallen der Beton Hala steht für gesellige lange Tafeln und präzise italienisch-adriatische Küche — von lang gereifter Pizza bis zu frischem Fisch — mitten im neu belebten Belgrader Flussviertel.",
      "location": "Beton Hala, Belgrad"
    },
    "ru": {
      "title": "Comunale Caffè e Cucina",
      "shortDescription": "Космополитичная атмосфера Белграда на берегу Савы — средиземноморская кухня и индустриальный шик в Бетон-Хале.",
      "longDescription": "Comunale в кирпичных портовых залах Бетон-Халы стал пионером индустриального шика на белградской набережной. Длинные общие столы располагают к неспешной трапезе с выверенной итальянской и адриатической кухней — от пиццы долгой ферментации до свежих морепродуктов.",
      "location": "Бетон-Хала, Белград"
    },
    "es": {
      "title": "Comunale Caffè e Cucina",
      "shortDescription": "Espíritu cosmopolita a orillas del Sava: cocina mediterránea y diseño industrial chic en Beton Hala.",
      "longDescription": "Comunale, en los almacenes portuarios de ladrillo de Beton Hala, fue pionero del estilo industrial en la ribera de Belgrado. Sus mesas compartidas celebran sabores italianos y adriáticos precisos, desde pizzas de fermentación lenta hasta pescado fresco al atardecer.",
      "location": "Beton Hala, Belgrado"
    }
  },
  "48": {
    "sr": {
      "title": "Lazarev kanjon",
      "shortDescription": "Jedan od najdivljijih i najdubljih kanjona Srbije — netaknute krečnjačke litice i šume za istinske ljubitelje divljine.",
      "longDescription": "Lazarev kanjon je najdublji i najduži kanjon istočne Srbije sa 4,5 km gotovo vertikalnih krečnjačkih stena i izuzetnim biodiverzitetom. Krije preko 70 pećina, uključujući čuvenu Lazarevu pećinu, nekadašnje utočište hajduka, i predstavlja surovu, nekomercijalizovanu divljinu idealnu za potpuni digitalni detoks.",
      "location": "Blizu Bora"
    },
    "zh": {
      "title": "拉扎列夫大峡谷 (Lazarev Canyon)",
      "shortDescription": "塞尔维亚最原始深邃的峡谷之一，以茂密森林与陡峭石灰岩绝壁吸引真正的荒野探索者。",
      "longDescription": "拉扎列夫大峡谷是塞尔维亚东部最深最长的峡谷，4.5公里近乎垂直的石灰岩崖壁间隐藏着70余座洞穴，包括奥斯曼时期义士避难的拉扎列娃洞穴。未经商业化的原始地貌带来彻底远离尘嚣的沉浸体验。",
      "location": "博尔附近"
    },
    "de": {
      "title": "Lazarev-Canyon",
      "shortDescription": "Eine der wildesten und tiefsten Schluchten Serbiens — ungezähmte Kalksteinwände und dichte Wälder.",
      "longDescription": "Mit 4,5 Kilometern steiler Kalkwände ist der Lazarev-Canyon die tiefste Schlucht Ostserbiens. Über 70 Höhlen, darunter die sagenumwobene Lazareva-Höhle, sowie eine unberührte Flora und Fauna bieten ein unverfälschtes Naturerlebnis fernab des Massentourismus.",
      "location": "Nahe Bor"
    },
    "ru": {
      "title": "Каньон Лазаря (Lazarev Canyon)",
      "shortDescription": "Один из самых диких и глубоких каньонов Сербии — первозданные известняковые скалы и леса для ценителей дикой природы.",
      "longDescription": "Каньон Лазаря — самый глубокий и протяжённый каньон восточной Сербии с 4,5 км почти отвесных известняковых стен. Более 70 пещер, включая знаменитую Лазареву пещеру, и нетронутая экосистема дарят редкий опыт подлинного уединения без коммерческого шума.",
      "location": "Рядом с Бором"
    },
    "es": {
      "title": "Cañón de Lazar (Lazarev Canyon)",
      "shortDescription": "Uno de los cañones más salvajes y profundos de Serbia — bosques densos y acantilados calizos para amantes de la naturaleza virgen.",
      "longDescription": "Con 4,5 km de paredes casi verticales de piedra caliza, el cañón de Lazar es el más profundo del este de Serbia. Alberga más de 70 cuevas —entre ellas la célebre cueva Lazareva— y una biodiversidad intacta que ofrece una desconexión total lejos de rutas masificadas.",
      "location": "Cerca de Bor"
    }
  },
  "52": {
    "sr": {
      "title": "Pirotska gastronomija",
      "shortDescription": "Duboko autentična planinska kuhinja jugoistočne Srbije — čuvena po kačkavalju, peglanoj kobasici, jagnjetini i tradiciji ćilima.",
      "longDescription": "Pirot spaja vekovnu tradiciju pirotskog ćilima sa vrhunskim balkanskim teroarom. Pirotska peglana kobasica i zreli pirotski kačkavalj nose oznaku geografskog porekla, dok sporo pečena staroplaninska jagnjetina zaokružuje iskrenu pastirsku kuhinju najvišeg zanatskog integriteta.",
      "location": "Jugoistočna Srbija"
    },
    "zh": {
      "title": "皮罗特山地美食 (Pirot Gastronomy)",
      "shortDescription": "塞尔维亚东南部纯正山地饮食传统，以陈年奶酪、慢烤羊肉与著名皮罗特挂毯文化闻名。",
      "longDescription": "皮罗特不仅孕育了列入联合国非遗的皮罗特手工地毯，更拥有受地理标志保护的“熨平香肠”（Peglana kobasica）与陈年卡奇卡瓦利奶酪。慢工细作的牧区风味展现出巴尔干风土最深厚的手工诚意。",
      "location": "塞尔维亚东南部"
    },
    "de": {
      "title": "Gastronomie von Pirot",
      "shortDescription": "Authentische Gebirgsküche Südostserbiens — berühmt für gereiften Kačkavalj, gebügelte Wurst und Lamm.",
      "longDescription": "Pirot vereint seine jahrhundertealte Kelim-Webkunst mit herausragendem Berg-Terroir. Die geografisch geschützte „Peglana kobasica“ (gebügelte Wurst), gereifter Kačkavalj-Käse und langsam gegartes Gebirgslamm stehen für höchste handwerkliche Qualität.",
      "location": "Südostserbien"
    },
    "ru": {
      "title": "Гастрономия Пирота",
      "shortDescription": "Самобытная горная кулинария юго-восточной Сербии — выдержанный качкаваль, глаженая колбаса и нежная ягнятина.",
      "longDescription": "Пирот объединяет знаменитое ковроткачество с выдающимся балканским терруаром. Защищённые по географическому происхождению «пеглана кобасица» и зрелый сыр качкаваль в сочетании с томлёной горной ягнятиной олицетворяют безупречную ремесленную кухню.",
      "location": "Юго-Восточная Сербия"
    },
    "es": {
      "title": "Gastronomía de Pirot",
      "shortDescription": "Auténtica cocina serrana del sudeste serbio, célebre por sus quesos curados, cordero asado lento y cultura del kilim.",
      "longDescription": "Pirot une su tradición milenaria del kilim con un terruño pastoral excepcional. La «Peglana kobasica» (salchicha prensada) y el queso curado Kačkavalj cuentan con indicación geográfica protegida, reflejando un saber artesanal profundamente arraigado.",
      "location": "Sudeste de Serbia"
    }
  },
  "54": {
    "sr": {
      "title": "Hram Svetog Save",
      "shortDescription": "Jedan od najvećih pravoslavnih hramova na svetu i snažan simbol savremenog srpskog identiteta sa zlatnim mozaicima.",
      "longDescription": "Hram Svetog Save na Vračaru dominira beogradskom panoramom kupolom visokom 70 metara. Unutrašnjost krasi 15.000 kvadratnih metara zlatnih mozaika po zamisli Nikolaja Muhina — jedan od najvećih mozaičkih poduhvata u hrišćanskoj istoriji — dok donji nivo čuva raskošnu Kriptu u mermeru i zlatu.",
      "location": "Vračar, Beograd"
    },
    "zh": {
      "title": "圣萨瓦大教堂 (Temple of Saint Sava)",
      "shortDescription": "世界最大的东正教教堂之一与现代塞尔维亚的精神象征，拥有震撼人心的金色马赛克穹顶。",
      "longDescription": "位于弗拉查尔高地的圣萨瓦大教堂中央穹顶高达70米。由尼古拉·穆欣主导完成的15,000平方米室内金色马赛克堪称基督教史上最宏大的镶嵌工程之一，地下圣殿亦以大理石与金箔熠熠生辉。",
      "location": "贝尔格莱德，弗拉查尔"
    },
    "de": {
      "title": "Dom des Heiligen Sava",
      "shortDescription": "Eines der größten orthodoxen Gotteshäuser der Welt und Wahrzeichen Belgrads mit prachtvollen Goldmosaiken.",
      "longDescription": "Die gewaltige Kuppel des Doms auf dem Vračar-Plateau ragt 70 Meter in den Himmel. Im Inneren bedecken 15.000 Quadratmeter goldglänzende Mosaike nach Entwürfen von Nikolaj Muchin Wände und Gewölbe, ergänzt durch die kunstvolle Krypta aus Marmor und Gold.",
      "location": "Vračar, Belgrad"
    },
    "ru": {
      "title": "Храм Святого Саввы",
      "shortDescription": "Один из крупнейших православных храмов мира и духовный символ Белграда с величественными золотыми мозаиками.",
      "longDescription": "Центральный купол Храма Святого Саввы на Врачаре возвышается на 70 метров. Интерьер украшают 15 000 квадратных метров золотой мозаики работы Николая Мухина — один из грандиознейших мозаичных ансамблей в истории христианства, дополненный роскошной криптой.",
      "location": "Врачар, Белград"
    },
    "es": {
      "title": "Templo de San Sava",
      "shortDescription": "Uno de los templos ortodoxos más grandes del mundo y símbolo de la identidad serbia, coronado por deslumbrantes mosaicos dorados.",
      "longDescription": "Erigido en la colina de Vračar con una cúpula de 70 metros, el Templo de San Sava deslumbra con 15.000 metros cuadrados de mosaicos dorados dirigidos por Nikolái Mujin, junto a una majestuosa cripta revestida de mármol y oro.",
      "location": "Vračar, Belgrado"
    }
  },
  "55": {
    "sr": {
      "title": "Vinski putevi Šumadije",
      "shortDescription": "Najambicioznija savremena vinska regija Srbije — valoviti brežuljci, butik vinarije i preporod autohtonih sorti.",
      "longDescription": "Šumadija, često nazivana „srpskom Toskanom”, središte je savremene vinske renesanse. Vinarije poput Aleksandrovića i Radovanovića oživele su kraljevsku vinsku tradiciju Oplenca iz 1920-ih, negujući sovinjon blan, rizling i autohtoni prokupac na krečnjačkim brdima centralne Srbije.",
      "location": "Centralna Srbija"
    },
    "zh": {
      "title": "舒马迪亚葡萄酒之路 (Wine Routes of Šumadija)",
      "shortDescription": "塞尔维亚最具活力的现代葡萄酒产区，连绵丘陵、精品酒庄与本土葡萄复兴交相辉映。",
      "longDescription": "素有“塞尔维亚托斯卡纳”之称的舒马迪亚正引领着精品酿酒复兴。亚历山德罗维奇与拉多瓦诺维奇等酒庄传承20世纪20年代奥普莱纳茨皇家酒窖传统，在石灰岩缓坡上酿造出众的长相思、雷司令与本土普罗库帕茨红酒。",
      "location": "塞尔维亚中部"
    },
    "de": {
      "title": "Weinstraßen der Šumadija",
      "shortDescription": "Serbiens dynamischste moderne Weinregion mit sanften Hügeln, Boutique-Weingütern und heimischen Rebsorten.",
      "longDescription": "Oft als „serbische Toskana“ bezeichnet, knüpft die Šumadija an die königliche Weintradition von Oplenac aus den 1920er-Jahren an. Weingüter wie Aleksandrović und Radovanović kultivieren auf Kalksteinhängen Sauvignon Blanc, Riesling und den autochthonen Prokupac.",
      "location": "Zentralserbien"
    },
    "ru": {
      "title": "Винные дороги Шумадии",
      "shortDescription": "Самый динамичный современный винодельческий регион Сербии — живописные холмы, бутик-винодельни и возрождение местных сортов.",
      "longDescription": "Шумадия, которую называют «сербской Тосканой», переживает настоящий винный ренессанс. Винодельни Александрович и Радованович возродили королевские традиции Опленца 1920-х годов, создавая элегантный Совиньон Блан, Рислинг и автохтонный Прокупац.",
      "location": "Центральная Сербия"
    },
    "es": {
      "title": "Rutas del Vino de Šumadija",
      "shortDescription": "La región vitivinícola moderna más ambiciosa de Serbia — colinas onduladas, bodegas boutique y renacimiento de uvas autóctonas.",
      "longDescription": "Conocida como la «Toscana serbia», Šumadija lidera un brillante renacimiento enológico. Bodegas como Aleksandrović y Radovanović han recuperado la herencia real de Oplenac con Sauvignon Blanc, Riesling y la variedad autóctona Prokupac.",
      "location": "Serbia Central"
    }
  },
  "56": {
    "sr": {
      "title": "Oplenac i Kraljevski mauzolej",
      "shortDescription": "Dinastičko srce moderne Srbije — crkva na brdu sa jednim od najraskošnijih mozaičkih enterijera u Evropi.",
      "longDescription": "Zadužbina kralja Petra I Karađorđevića na Oplencu obuhvata crkvu Svetog Đorđa i Kraljevski mauzolej. Unutrašnjost čini 725 mozaičkih kompozicija od preko 40 miliona staklenih kockica u 15.000 nijansi, koje verno prenose najlepše srpske srednjovekovne freske iz Studenice, Mileševe i Gračanice.",
      "location": "Topola, centralna Srbija"
    },
    "zh": {
      "title": "奥普莱纳茨与皇家陵寝 (Oplenac)",
      "shortDescription": "现代塞尔维亚的王朝之心，山顶白色大理石教堂内藏欧洲最恢弘的中世纪壁画马赛克殿堂。",
      "longDescription": "由国王彼得一世·卡拉乔尔杰维奇兴建的圣乔治教堂与皇家陵寝矗立于托波拉山顶。教堂内部由逾4,000万块15,000种色调的彩色玻璃马赛克拼成725幅画作，忠实再现塞尔维亚中世纪修道院最珍贵的湿壁画瑰宝。",
      "location": "塞尔维亚中部，托波拉"
    },
    "de": {
      "title": "Oplenac & Königliches Mausoleum",
      "shortDescription": "Das dynastische Herz des modernen Serbien mit einer der aufwendigsten Mosaikkirchen Europas.",
      "longDescription": "Die von König Peter I. Karađorđević gestiftete Kirche des Heiligen Georg auf dem Hügel Oplenac beherbergt das königliche Mausoleum. Über 40 Millionen Glasmosaiksteine in 15.000 Farbtönen bilden 725 Kompositionen nach den bedeutendsten mittelalterlichen Fresken Serbiens.",
      "location": "Topola, Zentralserbien"
    },
    "ru": {
      "title": "Опленац и Королевский мавзолей",
      "shortDescription": "Династическое сердце современной Сербии — храм на вершине холма с одним из самых богатых мозаичных интерьеров Европы.",
      "longDescription": "Церковь Святого Георгия и мавзолей династии Карагеоргиевичей основаны королём Петром I. Интерьер сложен из более чем 40 миллионов кусочков смальты 15 000 оттенков, образующих 725 композиций — точных копий лучших средневековых сербских фресок.",
      "location": "Топола, Центральная Сербия"
    },
    "es": {
      "title": "Oplenac y Mausoleo Real",
      "shortDescription": "El corazón dinástico de la Serbia moderna: iglesia en lo alto de la colina con uno de los interiores de mosaico más ricos de Europa.",
      "longDescription": "Fundada por el rey Pedro I Karađorđević, la iglesia de San Jorge en Oplenac alberga el Mausoleo Real. Más de 40 millones de teselas en 15.000 tonalidades componen 725 escenas que reproducen con fidelidad los frescos medievales más valiosos de Serbia.",
      "location": "Topola, Serbia Central"
    }
  },
  "57": {
    "sr": {
      "title": "Planinski centar Kopaonik",
      "shortDescription": "Vodeći visokoplaninski centar Srbije — celogodišnja destinacija za skijanje, planinarenje i luksuzni wellness na „Planini sunca”.",
      "longDescription": "Kopaonik je poznat kao „Planina sunca” zahvaljujući subalpskoj mikroklimi sa preko 160 sunčanih dana godišnje. Nekada srednjovekovno rudarsko središte, danas je vodeći skijaški i wellness centar Srbije sa vrhunskim hotelima, čistim vazduhom i endemskim vrstama Nacionalnog parka Kopaonik.",
      "location": "Južna Srbija"
    },
    "zh": {
      "title": "科帕奥尼克高山度假区 (Kopaonik)",
      "shortDescription": "塞尔维亚顶级高山度假胜地，“太阳之山”四季皆宜滑雪、徒步与高端康养。",
      "longDescription": "科帕奥尼克因年均160天晴朗日照而被称为“太阳之山”。这里曾是中世纪矿业重镇，如今汇聚高标准滑雪道、国家公园生态步道与精品度假酒店，将阿尔卑斯式度假品质与巴尔干热情美食完美融合。",
      "location": "塞尔维亚南部"
    },
    "de": {
      "title": "Bergresort Kopaonik",
      "shortDescription": "Serbiens führendes Hochgebirgsresort — Ganzjahresziel für Skisport, Wandern und alpinen Wellness am „Sonnenberg“.",
      "longDescription": "Kopaonik überzeugt mit subalpinem Klima und rund 160 Sonnentagen pro Jahr. Einst bedeutendes mittelalterliches Bergbauzentrum, verbindet der Nationalpark heute erstklassige Skihotels, klare Höhenluft und gepflegte regionale Gastronomie.",
      "location": "Südserbien"
    },
    "ru": {
      "title": "Горный курорт Копаоник",
      "shortDescription": "Главный высокогорный курорт Сербии — круглогодичное направление для лыж, треккинга и спа на «Горе солнца».",
      "longDescription": "Копаоник славится субальпийским климатом и 160 солнечными днями в году. Бывший средневековый горнорудный центр сегодня объединяет первоклассные отели, лыжные трассы, чистейший воздух национального парка и изысканную гастрономию.",
      "location": "Южная Сербия"
    },
    "es": {
      "title": "Estación de Montaña Kopaonik",
      "shortDescription": "El principal destino alpino de Serbia — esquí, senderismo y bienestar de alto nivel todo el año en la «Montaña del Sol».",
      "longDescription": "Kopaonik disfruta de un microclima subalpino con 160 días de sol anuales. Antiguo centro minero medieval, hoy ofrece hoteles de referencia, pistas de esquí, aire puro de montaña y excelente gastronomía balcánica.",
      "location": "Sur de Serbia"
    }
  },
  "58": {
    "sr": {
      "title": "Kafane starog Zemuna",
      "shortDescription": "Autentična rečna kultura obedovanja na Zemunskom keju — riblji restorani, srednjoevropska arhitektura i tamburaši.",
      "longDescription": "Stari Zemun čuva prepoznatljivi habzburški šarm, a njegove kafane duž Dunavskog keja decenijama neguju starogradsku muziku i vrhunsku riblju čorbu. Pod senkom Milenijumske kule na Gardošu iz 1896. godine, Zemun nudi lagani ritam reke i nezaboravne večeri uz tamburicu.",
      "location": "Zemun, Beograd"
    },
    "zh": {
      "title": "老泽蒙河畔酒馆 (Kafanas of Old Zemun)",
      "shortDescription": "在老泽蒙迷人的奥匈风情中体验地道多瑙河畔餐饮、传统鱼汤与坦布里察弦乐。",
      "longDescription": "老泽蒙保留着鲜明的哈布斯堡风貌，多瑙河堤岸的传统酒馆世代相传着老城民谣与地道多瑙河鱼汤。在1896年建成的加尔多什千年塔映衬下，落日微风与悠扬琴声勾勒出从容典雅的中欧—巴尔干河岸时光。",
      "location": "贝尔格莱德，泽蒙"
    },
    "de": {
      "title": "Kafanas von Alt-Zemun",
      "shortDescription": "Authentische Flussgastronomie im habsburgischen Charme Alt-Zemuns mit Fischsuppe und Tamburica-Musik.",
      "longDescription": "Alt-Zemun bewahrt ein eigenständiges mitteleuropäisches Flair entlang der Donau. In den historischen Ufer-Kafanas zu Füßen des Millenniumsturms Gardoš (1896) genießt man frische Donau-Fischsuppe und akustische Altstadtmusik bei Sonnenuntergang.",
      "location": "Zemun, Belgrad"
    },
    "ru": {
      "title": "Кафаны старого Земуна",
      "shortDescription": "Подлинная прибрежная гастрономия старого Земуна — рыбные рестораны, австро-венгерский колорит и тамбураши.",
      "longDescription": "Старый Земун сохранил неповторимое центральноевропейское очарование на набережной Дуная. В старинных кафанах у подножия башни Гардош (1896) подают ароматную дунайскую уху под неспешные мелодии староградской музыки на закате.",
      "location": "Земун, Белград"
    },
    "es": {
      "title": "Kafanas del Viejo Zemun",
      "shortDescription": "Auténtica cultura gastronómica junto al Danubio en el encantador Zemun — tabernas de pescado, arquitectura austrohúngara y tamburica.",
      "longDescription": "El Viejo Zemun conserva un distintivo espíritu centroeuropeo a orillas del Danubio. Sus kafanas ribereñas al pie de la Torre Gardoš (1896) mantienen viva la sopa tradicional de pescado y la música acústica «starogradska» al caer la tarde.",
      "location": "Zemun, Belgrado"
    }
  },
  "62": {
    "sr": {
      "title": "Specijalni rezervat prirode Carska bara",
      "shortDescription": "Jedan od najbogatijih močvarnih ekosistema Balkana — utočište za preko 250 vrsta ptica duž kanala Panonske nizije.",
      "longDescription": "Carska bara je ramsarsko močvarno područje na ušću Begeja u Tisu, satkano od tršćaka, vrbaka i panonskih stepa. Dom je preko 250 vrsta ptica, uključujući retku crvenu čaplju i orla belorepana, a tiha vožnja brodićem Starim Begejom donosi potpuni mir usred praistorijske ravnice.",
      "location": "Blizu Zrenjanina"
    },
    "zh": {
      "title": "沙皇沼泽湿地 (Carska Bara)",
      "shortDescription": "巴尔干最丰饶的湿地生态系统之一，潘诺尼亚平原水道间数百种珍稀鸟类的庇护所。",
      "longDescription": "位于贝盖伊河与蒂萨河交汇处的沙皇沼泽是《拉姆萨尔公约》保护湿地，栖息着逾250种鸟类，包括紫鹭与白尾海雕。乘船静静滑行于老贝盖伊河芦苇水道，在静谧自然节奏中彻底舒缓都市疲惫。",
      "location": "兹雷尼亚宁附近"
    },
    "de": {
      "title": "Feuchtgebiet Carska Bara",
      "shortDescription": "Eines der artenreichsten Feuchtgebiete des Balkans — Rückzugsort für über 250 Vogelarten in der Pannonischen Tiefebene.",
      "longDescription": "Das Ramsar-Schutzgebiet Carska Bara am Zusammenfluss von Begej und Theiß vereint Schilfgürtel, Auenwälder und Steppenreste. Bei einer ruhigen Bootsfahrt auf dem Alten Begej lassen sich Purpurreiher, Seeadler und die stille Weite der Ebene erleben.",
      "location": "Nahe Zrenjanin"
    },
    "ru": {
      "title": "Водно-болотный заповедник Царска-Бара",
      "shortDescription": "Одна из богатейших водных экосистем Балкан — приют более чем 250 видов птиц среди каналов Паннонской равнины.",
      "longDescription": "Охраняемый Рамсарской конвенцией заповедник Царска-Бара у слияния Бегея и Тисы объединяет тростниковые заросли, ивовые рощи и степь. Спокойная лодочная прогулка по Старому Бегею позволяет увидеть рыжую цаплю, орлана-белохвоста и обрести полную тишину.",
      "location": "Рядом с Зренянином"
    },
    "es": {
      "title": "Humedales de Carska Bara",
      "shortDescription": "Uno de los ecosistemas palustres más ricos de los Balcanes — santuario de más de 250 especies de aves en la llanura panónica.",
      "longDescription": "Protegida por el convenio Ramsar en la confluencia del Begej y el Tisza, Carska Bara entrelaza carrizales, sauces y estepas. Navegar en silencio por el canal Viejo Begej permite observar garzas imperiales y águilas pigargo en absoluta calma.",
      "location": "Cerca de Zrenjanin"
    }
  },
  "63": {
    "sr": {
      "title": "Butik destilerije rakije",
      "shortDescription": "Putovanje kroz srpski pokret zanatskih destilata — porodične destilerije posvećene teroaru šljive, dunje i kajsije.",
      "longDescription": "Pokret butik rakija predstavlja balkanski pandan svetu vrhunskih singl-malt viskija, sa porodičnim destilerijama koje prednost daju kvalitetu i teroaru. Autohtone sorte poput crvene ranke ili viljamovke odležavaju u srpskom hrastu, stvarajući slojevite arome koje otkrivaju alhemiju voća i ritual srpskog gostoprimstva.",
      "location": "Više regija Srbije"
    },
    "zh": {
      "title": "精品手工拉基亚酒厂 (Boutique Rakija)",
      "shortDescription": "探索塞尔维亚手工果酒复兴之旅，拜访专注风土的家族李子、榅桲与杏子蒸馏酒厂。",
      "longDescription": "塞尔维亚精品拉基亚运动宛如巴尔干的单一麦芽威士忌文化，家族酒厂甄选本土红兰卡李子与威廉姆斯梨，在塞尔维亚橡木桶中陈酿出层次丰富的矿物质与香草气息，展现水果炼金术般的待客之道。",
      "location": "塞尔维亚多地"
    },
    "de": {
      "title": "Boutique-Rakija-Brennereien",
      "shortDescription": "Entdeckungsreise durch Serbiens handwerkliche Edelbrandkultur — Familienbrennereien für Pflaume, Quitte und Aprikose.",
      "longDescription": "Serbiens Boutique-Brennereien widmen sich terroirgeprägten Obstbränden mit der Sorgfalt schottischer Single-Malt-Destillerien. Alte Sorten wie die Crvena-Ranka-Pflaume reifen in serbischer Eiche zu komplexen, fein ausbalancierten Destillaten.",
      "location": "Mehrere Regionen Serbiens"
    },
    "ru": {
      "title": "Бутик-винокурни ракии",
      "shortDescription": "Знакомство с ремесленным движением сербской ракии — семейные винокурни, создающие терруарные сливовые, айвовые и абрикосовые дистилляты.",
      "longDescription": "Движение бутик-ракии стало балканским аналогом культуры односолодового виски. Семейные хозяйства отбирают автохтонные сорта сливы Црвена Ранка и груши Вильямс и выдерживают их в сербском дубе, раскрывая утончённую алхимию фруктов и гостеприимства.",
      "location": "Разные регионы Сербии"
    },
    "es": {
      "title": "Destilerías Boutique de Rakija",
      "shortDescription": "Recorrido por el movimiento artesanal del aguardiente serbio — destilerías familiares dedicadas a ciruela, membrillo y albaricoque.",
      "longDescription": "Las destilerías boutique serbias aplican al aguardiente de fruta la misma devoción por el terruño que los mejores whiskies de malta. Variedades autóctonas como la ciruela Crvena Ranka envejecen en roble serbio logrando una complejidad elegante y aromática.",
      "location": "Varias regiones de Serbia"
    }
  },
  "67": {
    "sr": {
      "title": "Radionica pirotskog ćilima",
      "shortDescription": "Upisano na UNESCO listu nematerijalnog kulturnog nasleđa čovečanstva — ručno tkanje na vertikalnom razboju sa drevnim ornamentima.",
      "longDescription": "Pirotsko ćilimarstvo, upisano na UNESCO Reprezentativnu listu nematerijalnog kulturnog nasleđa čovečanstva, vekovna je tradicija dvostranog geometrijskog tkanja od staroplaninske vune sa 95 šara i 122 ornamenta. U radionicama poput „Damskog srca” nastaju tekstilna remek-dela koja su nekada darivana kraljevima i carevima.",
      "location": "Pirot, jugoistočna Srbija"
    },
    "zh": {
      "title": "皮罗特基里姆手工地毯工坊",
      "shortDescription": "入选联合国教科文组织人类非物质文化遗产——立式木织机手工编织的标志性几何挂毯。",
      "longDescription": "皮罗特基里姆采用当地高山羊毛与天然染料，在立式织机上以无背衬双面工艺织就95种经典纹样与122种寓意图腾。昔日曾作外交国礼赠予君王，如今在“女士之心”等工坊中续写巴尔干纺织艺术的辉煌。",
      "location": "塞尔维亚东南部，皮罗特"
    },
    "de": {
      "title": "Pirot-Kelim-Weberei",
      "shortDescription": "UNESCO-geschütztes immaterielles Kulturerbe — handgewebte beidseitige Kelims vom Hochwebstuhl mit geometrischer Symbolik.",
      "longDescription": "Die Pirot-Kelim-Weberei pflegt seit Jahrhunderten die Kunst des beidseitigen Flachgewebes aus regionaler Bergwolle mit 95 überlieferten Mustern und 122 Ornamenten. In Werkstätten wie „Damsko srce“ entstehen kostbare Textilien, die einst Königen als Staatsgeschenke überreicht wurden.",
      "location": "Pirot, Südostserbien"
    },
    "ru": {
      "title": "Мастерская пиротского килима",
      "shortDescription": "Объект нематериального наследия ЮНЕСКО — двустороннее ручное ткачество на вертикальном станке с древними геометрическими узорами.",
      "longDescription": "Пиротское ковроткачество хранит многовековую традицию создания двусторонних килимов из горной шерсти с 95 каноническими узорами и 122 орнаментами. В мастерских вроде «Дамско срце» рождаются текстильные шедевры, некогда служившие дипломатическими дарами монархам.",
      "location": "Пирот, Юго-Восточная Сербия"
    },
    "es": {
      "title": "Taller del Kilim de Pirot",
      "shortDescription": "Patrimonio Cultural Inmaterial de la Humanidad por la UNESCO — tejido a mano en telar vertical con icónica simbología geométrica.",
      "longDescription": "El kilim de Pirot conserva siglos de maestría en tejido plano reversible de lana serrana, con 95 motivos codificados y 122 ornamentos. Talleres como «Damsko srce» perpetúan un tesoro textil que antaño se ofrecía como regalo diplomático a reyes y zares.",
      "location": "Pirot, Sudeste de Serbia"
    }
  },
  "70": {
    "sr": {
      "title": "Sabor trubača u Guči",
      "shortDescription": "Najveći svetski skup duvačkih orkestara — sirova, snažna eksplozija balkanske energije i trubačke virtuoznosti.",
      "longDescription": "Guča je nezvanična svetska prestonica balkanske trube čiji koreni sežu u 19. vek, a izraz spaja narodnu tradiciju i emotivnu romsku virtuoznost. Sa stotinama hiljada posetilaca svakog leta, Dragačevski sabor trubača pruža neponovljivo zvučno i gastronomsko iskustvo juga i zapada Srbije.",
      "location": "Guča, jugozapadna Srbija"
    },
    "zh": {
      "title": "古恰小号音乐节圣地 (Guča)",
      "shortDescription": "全球规模最大的铜管乐队盛会，一场酣畅淋漓的巴尔干灵魂与小号炫技狂欢。",
      "longDescription": "古恰是巴尔干铜管乐的非官方世界之都，起源于19世纪军乐传统，融汇奔放深情的吉普赛即兴演奏。每年吸引逾五十万乐迷齐聚小镇，在炽热号声与传统美食中感受巴尔干最炽烈的生命力。",
      "location": "塞尔维亚西南部，古恰"
    },
    "de": {
      "title": "Trompetenfestival Guča",
      "shortDescription": "Das weltweit größte Treffen von Blaskapellen — pure balkanische Lebensfreude und mitreißende Blechbläser-Virtuosität.",
      "longDescription": "Guča ist die inoffizielle Welthauptstadt der Balkan-Blasmusik, hervorgegangen aus Militärkapellen des 19. Jahrhunderts und veredelt durch virtuose Roma-Orchester. Hunderttausende Besucher erleben hier jeden Sommer ein unvergleichliches akustisches und kulinarisches Spektakel.",
      "location": "Guča, Südwestserbien"
    },
    "ru": {
      "title": "Фестиваль трубачей в Гуче",
      "shortDescription": "Крупнейший в мире слёт духовых оркестров — неукротимая энергия балканской души и виртуозность медных труб.",
      "longDescription": "Гуча — неофициальная мировая столица балканской трубы, выросшая из военных оркестров XIX века и обогащённая темпераментной цыганской виртуозностью. Ежегодный праздник собирает сотни тысяч гостей ради живой музыки, традиционной кухни и подлинного веселья.",
      "location": "Гуча, Юго-Западная Сербия"
    },
    "es": {
      "title": "Festival de Trompetas de Guča",
      "shortDescription": "El mayor encuentro mundial de bandas de metales — una explosión vibrante de alma balcánica y virtuosismo musical.",
      "longDescription": "Guča es la capital mundial oficiosa de la trompeta balcánica, surgida de bandas militares del siglo XIX y transformada por el virtuosismo gitano. Cada verano congrega a cientos de miles de visitantes en una celebración irrepetible de música, hospitalidad y gastronomía.",
      "location": "Guča, Sudoeste de Serbia"
    }
  },
  "72": {
    "sr": {
      "title": "Vojvođanski salaši (etno-imanja)",
      "shortDescription": "Vrhunsko „Slow Food” iskustvo u Panonskoj niziji — višečasovni ručkovi na istorijskim imanjima iz 19. veka.",
      "longDescription": "Salaši su duhovni i gastronomski oslonac Vojvodine, a čuvena imanja poput Salaša 137 čuvaju ritam panonskog sela 19. veka. Sporo pečena pačetina sa makom, domaće štrudle, lokalna vina i tiha akustika tamburaša čine salaš savršenim utočištem daleko od gradske žurbe.",
      "location": "Okolina Novog Sada / Vojvodina"
    },
    "zh": {
      "title": "伏伊伏丁那传统农庄 (Vojvodina Salaš)",
      "shortDescription": "潘诺尼亚平原上的极致“慢食”体验，在19世纪历史农庄中享受数小时悠然盛宴。",
      "longDescription": "萨拉什农庄是伏伊伏丁那的精神与美食脊梁，如 Salaš 137 等经典庄园完整保留了19世纪平原乡村生活方式。慢烤罂粟籽鸭、手工果卷、佳酿与悠扬的坦布里察琴声交织出远离城市喧嚣的田园诗意。",
      "location": "诺维萨德周边 / 伏伊伏丁那"
    },
    "de": {
      "title": "Vojvodina-Salaš (Traditionelle Bauernhöfe)",
      "shortDescription": "Gelebte Slow-Food-Kultur in der Pannonischen Ebene — mehrstündige Tafelrunden auf historischen Höfen des 19. Jahrhunderts.",
      "longDescription": "Die historischen Salaš-Höfe rund um Novi Sad, etwa der bekannte Salaš 137, bewahren die ruhige ländliche Gastfreundschaft der Vojvodina. Langsam geschmorte Ente, hausgemachter Strudel, regionale Weine und leise Tamburica-Klänge laden zum genussvollen Entschleunigen ein.",
      "location": "Region Novi Sad / Vojvodina"
    },
    "ru": {
      "title": "Воеводинские салаши (этно-усадьбы)",
      "shortDescription": "Эталон культуры Slow Food на Паннонской равнине — неспешные многочасовые обеды в старинных усадьбах XIX века.",
      "longDescription": "Салаши, такие как знаменитый Salaš 137, составляют духовный и кулинарный стержень Воеводины. Томлёная утка с маком, домашний штрудель, локальные вина и мягкое звучание тамбурицы переносят гостей в размеренный ритм северной равнины.",
      "location": "Окрестности Нови-Сада / Воеводина"
    },
    "es": {
      "title": "Salaš de Voivodina (Granjas Tradicionales)",
      "shortDescription": "La máxima expresión del movimiento Slow Food en la llanura panónica — largas sobremesas en fincas históricas del siglo XIX.",
      "longDescription": "Las fincas «salaš», con referentes como Salaš 137, encarnan el alma rural y gastronómica de Voivodina. Pato asado lentamente con semillas de amapola, strudel casero, vinos locales y música de tamburica invitan a saborear el tiempo sin prisas.",
      "location": "Alrededores de Novi Sad / Voivodina"
    }
  },
  "75": {
    "sr": {
      "title": "Šumski oporavak na Tari i uspon na Banjsku stenu",
      "shortDescription": "Jedna od najblagotvornijih kratkih pešačkih tura na Balkanu — guste četinarske šume koje se iznenada otvaraju nad kanjonom Drine.",
      "longDescription": "Staza ka Banjskoj steni istinska je šumska terapija kroz šume endemske Pančićeve omorike. Završni vidikovac nad 1.000 metara dubokim kanjonom Drine pruža osećaj potpune prostranosti i mentalnog rasterećenja, dostupan i rekreativcima bez napornog alpskog uspona.",
      "location": "Nacionalni park Tara"
    },
    "zh": {
      "title": "塔拉森林疗愈与巴尼斯卡岩徒步",
      "shortDescription": "巴尔干最治愈的轻徒步路线之一，穿出茂密松林瞬间豁然俯瞰德里纳大峡谷。",
      "longDescription": "巴尼斯卡岩步道堪称“森林浴”典范，穿行于第三纪活化石塞尔维亚云杉林间，终点矗立于深达千米的德里纳河峡谷之上。路线平缓易行却拥有高山荒野般的宏阔视野，带来彻底的身心舒缓。",
      "location": "塔拉国家公园"
    },
    "de": {
      "title": "Waldauszeit im Tara-Gebirge & Wanderung Banjska Stena",
      "shortDescription": "Eine der erholsamsten Kurzwanderungen des Balkans — dichte Nadelwälder öffnen sich plötzlich über dem Drina-Canyon.",
      "longDescription": "Der Weg zur Banjska Stena ist ein Paradebeispiel für Waldbaden inmitten seltener Pančić-Fichten. Am Ende öffnet sich der 1.000 Meter tiefe Abgrund über der Drina — eine leicht zugängliche Route mit hochalpiner Dramatik und vollkommener Ruhe.",
      "location": "Nationalpark Tara"
    },
    "ru": {
      "title": "Лесная перезагрузка на Таре и поход к Баньска-Стене",
      "shortDescription": "Одна из самых восстановительных коротких троп на Балканах — густые хвойные леса внезапно раскрываются над каньоном Дрины.",
      "longDescription": "Маршрут к Баньска-Стене — подлинный сеанс лесной терапии среди реликтовых елей Панчича. Финальная точка над километровым обрывом Дрины сочетает доступность прогулки с масштабом высокогорной дикой природы.",
      "location": "Национальный парк Тара"
    },
    "es": {
      "title": "Bosques de Tara y Caminata a Banjska Stena",
      "shortDescription": "Una de las rutas cortas más revitalizantes de los Balcanes — densos pinares que se abren de pronto sobre el cañón del Drina.",
      "longDescription": "El sendero hacia Banjska Stena ofrece un auténtico baño de bosque entre píceas endémicas de Pančić hasta asomarse al abismo de 1.000 metros del Drina. Accesible y sereno, regala la grandiosidad visual de la alta montaña sin esfuerzo extremo.",
      "location": "Parque Nacional Tara"
    }
  },
  "76": {
    "sr": {
      "title": "Lagani rafting Drinom i rečne brvnare",
      "shortDescription": "Spust niskog intenziteta posvećen miru kanjona, smaragdnoj planinskoj vodi i odmoru na reci.",
      "longDescription": "Lagani rafting Drinom u prvi plan stavlja smaragdni spokoj reke umesto adrenalinske trke. Plovidba prolazi pored čuvene Kućice na steni iz 1968. godine, uz ručkove na drvenim splavovima sa svežom pastrmkom i domaćom rakijom u jednom od najčistijih rečnih ekosistema Evrope.",
      "location": "Zapadna Srbija / Drina"
    },
    "zh": {
      "title": "德里纳河舒缓漂流与河畔木屋",
      "shortDescription": "低强度轻柔漂流体验，沉浸于翡翠峡谷风光与清凉山泉河水之中。",
      "longDescription": "德里纳河轻漂流不追求惊险刺激，而专注于静享峡谷的翡翠宁静。沿途经过建于1968年的世界著名地标“岩石上的小屋”，在私人木筏上品尝烤河鳟与果酒，感受欧洲最纯净河流的从容慢时光。",
      "location": "塞尔维亚西部 / 德里纳河"
    },
    "de": {
      "title": "Sanftes Drina-Rafting & Flusslodges",
      "shortDescription": "Ruhige Flusstour mit Fokus auf smaragdgrüne Schluchtenlandschaften, klares Gebirgswasser und entspanntes Genießen.",
      "longDescription": "Beim Soft-Rafting auf der Drina steht ruhiges Gleiten statt Nervenkitzel im Mittelpunkt. Vorbei am weltberühmten „Haus auf dem Felsen“ (1968) genießen Gäste Mittagessen mit frischer Forelle und Rakija auf privaten Holzflößen in einem der reinsten Flüsse Europas.",
      "location": "Westserbien / Drina"
    },
    "ru": {
      "title": "Спокойный рафтинг по Дрине и прибрежные лоджи",
      "shortDescription": "Неспешный сплав, посвящённый созерцанию изумрудного каньона, прозрачной горной воды и отдыху на реке.",
      "longDescription": "Мягкий рафтинг по Дрине делает акцент на тишине и красоте, а не на экстриме. Маршрут проходит мимо знаменитого «Домика на скале» (1968), а обеды со свежей форелью и ракией на частных деревянных плотах открывают неспешную культуру реки.",
      "location": "Западная Сербия / Дрина"
    },
    "es": {
      "title": "Rafting Suave en el Río Drina y Cabañas Ribereñas",
      "shortDescription": "Descenso fluvial de baja intensidad centrado en la calma del cañón, el agua esmeralda y el disfrute pausado.",
      "longDescription": "El rafting suave por el Drina prioriza la serenidad sobre la adrenalina. La travesía pasa junto a la célebre «Casa sobre la Roca» (1968) e incluye almuerzos flotantes de trucha fresca y rakija en balsas privadas de madera por uno de los ríos más limpios de Europa.",
      "location": "Oeste de Serbia / Drina"
    }
  },
  "77": {
    "sr": {
      "title": "Planina Durmitor i Crno jezero (ekskurzija)",
      "shortDescription": "Lednička jezera, umereno planinarenje i krečnjački vrhovi u predelu pod zaštitom UNESCO-a.",
      "longDescription": "Nacionalni park Durmitor na severu Crne Gore prirodno zaokružuje putovanje po zapadnoj Srbiji. Krasi ga 18 ledničkih jezera poznatih kao „gorske oči”, sa čuvenim Crnim jezerom, dok grandiozni most na Đurđevića Tari iz 1940. spaja dve strane najdubljeg evropskog kanjona.",
      "location": "Severna Crna Gora"
    },
    "zh": {
      "title": "杜米托尔山与黑湖延伸之旅",
      "shortDescription": "联合国教科文组织保护地内的冰川湖泊、舒缓徒步与雄奇石灰岩群峰。",
      "longDescription": "位于黑山北部的杜米托尔国家公园与塞尔维亚西部行程相得益彰，拥有被誉为“山之眼”的18座冰川湖，其中黑湖最为标志性；跨越峡谷的1940年塔拉河拱桥更添建筑与历史震撼。",
      "location": "黑山北部"
    },
    "de": {
      "title": "Durmitor-Gebirge & Schwarzer See (Ausflug)",
      "shortDescription": "Gletscherseen, genussvolle Wanderungen und schroffe Kalkgipfel in einer UNESCO-geschützten Bergwelt.",
      "longDescription": "Der Nationalpark Durmitor im Norden Montenegros ergänzt Reisen durch Westserbien auf ideale Weise. Achtzehn als „Bergaugen“ bekannte Gletscherseen — allen voran der Schwarze See — und die kühne Tara-Brücke von 1940 prägen diese alpine Kulturlandschaft.",
      "location": "Nordmontenegro"
    },
    "ru": {
      "title": "Горы Дурмитор и Чёрное озеро (экскурсия)",
      "shortDescription": "Ледниковые озёра, умеренный треккинг и известняковые вершины в ландшафте под охраной ЮНЕСКО.",
      "longDescription": "Национальный парк Дурмитор на севере Черногории идеально дополняет маршрут по западной Сербии. Здесь сверкают 18 ледниковых озёр «Горные очи» во главе с Чёрным озером, а знаменитый мост Джурджевича Тара (1940) соединяет берега глубочайшего каньона.",
      "location": "Северная Черногория"
    },
    "es": {
      "title": "Monte Durmitor y Lago Negro (Extensión)",
      "shortDescription": "Lagos glaciares, senderismo moderado y cumbres calizas en un paisaje protegido por la UNESCO.",
      "longDescription": "El Parque Nacional Durmitor, en el norte de Montenegro, complementa a la perfección una ruta por el oeste de Serbia. Reúne 18 lagos glaciares conocidos como «Ojos de la Montaña», liderados por el Lago Negro, y el emblemático puente sobre el río Tara de 1940.",
      "location": "Norte de Montenegro"
    }
  },
  "78": {
    "sr": {
      "title": "E-bajk vinske rute Fruške gore",
      "shortDescription": "Lagana vožnja električnim biciklom kroz šumske puteve, vinograde, manastire i butik vinarije.",
      "longDescription": "E-bajk rute kroz Frušku goru spajaju umerenu fizičku aktivnost, kulturu i enogastronomiju. Kružne trase povezuju fruškogorske manastire sa butik vinarijama oko Iriga i Sremskih Karlovaca, čuvenim po aromatičnom bermetu, po asfaltiranim šumskim i vinogradarskim putevima.",
      "location": "Fruška gora"
    },
    "zh": {
      "title": "弗鲁什格拉山电动单车葡萄酒之路",
      "shortDescription": "骑行于林荫小道与葡萄园之间，将轻松户外运动与修道院、葡萄酒文化优雅结合。",
      "longDescription": "电动单车路线串联弗鲁什格拉“圣山”的16座修道院与以传奇香料酒贝尔梅特闻名的精品酒庄。平整的森林道路与葡萄园小径让旅人在轻松骑行中尽享北塞尔维亚最精致的户外美酒与历史之旅。",
      "location": "弗鲁什格拉地区"
    },
    "de": {
      "title": "E-Bike-Weinrouten der Fruška Gora",
      "shortDescription": "Sanfte Bewegung kombiniert mit Weinkultur und Gastronomie über Waldstraßen und sonnige Weinberge.",
      "longDescription": "Die E-Bike-Routen durch die Fruška Gora verbinden 16 historische Klöster mit Boutique-Weingütern rund um Irig, der Heimat des legendären Gewürzweins Bermet. Befestigte Wald- und Weinbergwege machen diese Tour zur stilvollsten Outdoor-Genussroute Nordserbiens.",
      "location": "Region Fruška Gora"
    },
    "ru": {
      "title": "Винные маршруты на электровелосипедах по Фрушка-Горе",
      "shortDescription": "Лёгкая физическая активность в сочетании с гастрономией и винной культурой среди лесных дорог и виноградников.",
      "longDescription": "Маршруты на электровелосипедах по «Святой горе» Фрушка-Гора соединяют 16 монастырей и бутик-винодельни вокруг Ирига, прославленные пряным вином Бермет. Удобные лесные и виноградные дороги делают поездку самым утончённым активным гастромаршрутом севера Сербии.",
      "location": "Фрушка-Гора"
    },
    "es": {
      "title": "Rutas del Vino en Bicicleta Eléctrica por Fruška Gora",
      "shortDescription": "Actividad suave combinada con gastronomía y cultura vinícola entre caminos forestales y viñedos.",
      "longDescription": "Los recorridos en bicicleta eléctrica por la «Montaña Sagrada» de Fruška Gora enlazan 16 monasterios históricos con bodegas boutique en torno a Irig, famosa por su vino especiado Bermet, sobre carreteras forestales y senderos entre viñedos.",
      "location": "Región de Fruška Gora"
    }
  },
  "79": {
    "sr": {
      "title": "Privatna Drinska regata",
      "shortDescription": "Kurirani privatni spust drvenim splavovima kroz smaragdni kanjon sa kupanjem i ručkom na vodi.",
      "longDescription": "Privatno iskustvo Drinske regate pretvara plovidbu kroz kanjon Drine u intimni rečni ritual. Daleko od gužve masovne manifestacije, privatni drveni splavovi sa kuhinjom na vodi, osvežavajućim stajankama za plivanje i dubokim zelenilom obala nude potpuni mir i opuštanje.",
      "location": "Bajina Bašta / Drina"
    },
    "zh": {
      "title": "德里纳河私人漂流盛宴",
      "shortDescription": "定制私人木筏穿梭于翡翠大峡谷，尽享清凉河泳与水上现烹午餐。",
      "longDescription": "区别于热闹的公共节庆，私人德里纳河木筏体验在深达千米的峡谷中营造纯粹静谧的水上时光。配备漂浮厨房与碧水畅游停靠点，在满目苍翠中远离都市快节奏。",
      "location": "巴伊纳巴什塔 / 德里纳河"
    },
    "de": {
      "title": "Private Drina-Regatta — Exklusive Flusstour",
      "shortDescription": "Kuratierte private Floßfahrt durch smaragdgrüne Schluchten mit Badestopps und schwimmendem Mittagessen.",
      "longDescription": "Fernab des Trubels der öffentlichen Regatta gleiten private Holzflöße gemächlich durch den 1.000 Meter tiefen Drina-Canyon. Mit Bordküche, erfrischenden Badepausen im kristallklaren Wasser und tiefgrünen Wäldern bietet diese Tour vollkommene Privatsphäre.",
      "location": "Bajina Bašta / Drina"
    },
    "ru": {
      "title": "Частная Дринская регата",
      "shortDescription": "Индивидуальный сплав на деревянных плотах по изумрудному каньону с купанием и обедом на воде.",
      "longDescription": "В отличие от массового фестиваля, частный сплав на деревянных плотах по километровому каньону Дрины посвящён тишине и уединению. Плавучая кухня, остановки для купания в прохладной воде и густые зелёные склоны создают совершенный контраст мегаполису.",
      "location": "Байина-Башта / Дрина"
    },
    "es": {
      "title": "Regata del Drina — Experiencia Fluvial Privada",
      "shortDescription": "Navegación curada en balsas privadas por cañones esmeralda con baños en aguas cristalinas y almuerzo a bordo.",
      "longDescription": "Lejos de la multitud del evento público, estas balsas privadas de madera recorren el cañón del Drina de 1.000 metros de profundidad con cocina flotante y paradas de baño en total privacidad, rodeadas de bosque virgen.",
      "location": "Bajina Bašta / Drina"
    }
  },
  "80": {
    "sr": {
      "title": "Ada Ciganlija — aktivni život na vodi",
      "shortDescription": "Beogradska zona kretanja na otvorenom: biciklizam, kajak, veslanje na dasci i šetnja šumom u samom gradu.",
      "longDescription": "Ada Ciganlija, „beogradsko more”, poluostrvo je sa Plavom zastavicom na reci Savi, sedam kilometara dugim jezerom, devet kilometara plaža i gustim šumskim i biciklističkim stazama. Predstavlja najbrži gradski beg za kajak, veslanje i aktivan odmor na vodi.",
      "location": "Beograd"
    },
    "zh": {
      "title": "阿达齐甘利亚湖畔户外生活",
      "shortDescription": "贝尔格莱德的城市户外运动绿洲：环湖骑行、皮划艇、桨板与林间漫步。",
      "longDescription": "被誉为“贝尔格莱德之海”的阿达齐甘利亚是萨瓦河畔的蓝旗半岛，拥有7公里人工湖、9公里沙滩与茂密林荫步道。无论是晨间皮划艇还是林间慢跑，都能在市中心即刻开启焕活身心的自然时光。",
      "location": "贝尔格莱德"
    },
    "de": {
      "title": "Ada Ciganlija — Aktiv am Wasser in Belgrad",
      "shortDescription": "Belgrads grüne Bewegungszone mitten in der Stadt: Radfahren, Kajak, Stand-Up-Paddling und Waldwege.",
      "longDescription": "Die als „Belgrader Meer“ bekannte Halbinsel Ada Ciganlija an der Save bietet einen sieben Kilometer langen See mit Blauer Flagge, neun Kilometer Strände sowie schattige Lauf- und Radwege — ideal für eine spontane Kajak- oder Sportauszeit.",
      "location": "Belgrad"
    },
    "ru": {
      "title": "Ада-Циганлия — активный отдых у воды",
      "shortDescription": "Главная городская зона движения Белграда: велосипеды, каяки, сапборды и лесные тропы в черте города.",
      "longDescription": "Ада-Циганлия, «Белградское море», — полуостров на реке Саве с Голубым флагом, семикилометровым озером, девятью километрами пляжей и сетью лесных и велодорожек. Самый быстрый способ переключиться на спорт и природу, не покидая столицу.",
      "location": "Белград"
    },
    "es": {
      "title": "Ada Ciganlija — Vida Activa en el Agua",
      "shortDescription": "La gran zona deportiva al aire libre de Belgrado: ciclismo, kayak, paddleboard y paseos por el bosque sin salir de la ciudad.",
      "longDescription": "Conocida como el «Mar de Belgrado», la península de Ada Ciganlija sobre el río Sava cuenta con Bandera Azul, un lago de 7 km, 9 km de playas y extensas sendas arboladas para disfrutar de kayak, ciclismo y aire puro en minutos.",
      "location": "Belgrado"
    }
  },
  "81": {
    "sr": {
      "title": "Via Ferrata Kablar — lagana vertikalna avantura",
      "shortDescription": "Obezbeđene penjačke rute prilagođene početnicima sa spektakularnim panoramama Ovčarsko-kablarske klisure.",
      "longDescription": "Via Ferrata Kablar je osigurana penjačka staza na krečnjačkim liticama planine Kablar iznad meandara Zapadne Morave i deset srednjovekovnih manastira „srpske Svete gore”. Osmišljena je za aktivne putnike koji žele bezbedan vertikalni izazov i savršeno se dopunjuje opuštanjem u termalnim vodama obližnje Ovčar Banje.",
      "location": "Ovčarsko-kablarska klisura"
    },
    "zh": {
      "title": "卡布拉尔铁道攀登 — 轻度垂直探险",
      "shortDescription": "适合初学者的安全铁索攀岩路线，饱览奥夫查尔—卡布拉尔峡谷的壮阔全景。",
      "longDescription": "卡布拉尔铁道攀登沿着“塞尔维亚圣山”石灰岩峭壁铺设，俯瞰西摩拉瓦河蜿蜒曲流与峡谷间十座中世纪修道院。可控的垂直挑战兼具历史人文与自然壮景，结束后正宜前往邻近奥夫查尔温泉舒缓身心。",
      "location": "奥夫查尔—卡布拉尔峡谷"
    },
    "de": {
      "title": "Via Ferrata Kablar — Sanftes Vertikalabenteuer",
      "shortDescription": "Einsteigerfreundlicher gesicherter Klettersteig mit weitem Panoramablick über die Ovčar-Kablar-Schlucht.",
      "longDescription": "Der Klettersteig am Berg Kablar führt gesichert über Kalkfelsen hoch über den Schleifen der Westlichen Morava und den zehn mittelalterlichen Klöstern der „Serbischen Heiligen Berge“. Das kontrollierte Abenteuer lässt sich perfekt mit den nahen Thermalquellen von Ovčar Banja verbinden.",
      "location": "Ovčar-Kablar-Schlucht"
    },
    "ru": {
      "title": "Виа феррата Каблар — мягкое вертикальное приключение",
      "shortDescription": "Оборудованные скальные маршруты для начинающих с захватывающими панорамами Овчарско-Кабларского ущелья.",
      "longDescription": "Виа феррата Каблар проходит по известняковым утесам над меандрами Западной Моравы и десятью средневековыми монастырями «Сербской Святой Горы». Безопасный вертикальный маршрут дарит круговую панораму и идеально сочетается с термальными источниками Овчар-Бани.",
      "location": "Овчарско-Кабларское ущелье"
    },
    "es": {
      "title": "Vía Ferrata Kablar — Aventura Vertical Suave",
      "shortDescription": "Rutas equipadas aptas para principiantes con vistas panorámicas espectaculares de la garganta de Ovčar-Kablar.",
      "longDescription": "La Vía Ferrata Kablar ofrece un desafío vertical seguro en los riscos calizos del monte Kablar, sobre los meandros del Morava Occidental y los diez monasterios de la «Montaña Sagrada Serbia», combinable con las aguas termales de Ovčar Banja.",
      "location": "Garganta de Ovčar-Kablar"
    }
  },
  "82": {
    "sr": {
      "title": "Jahanje na zlatiborskim visoravnima",
      "shortDescription": "Kurirane ture jahanja preko talasastih planinskih pašnjaka, borovih šuma i mirnih seoskih staza.",
      "longDescription": "Zlatiborska visoravan (900–1.100 m) čuva dugu konjičku tradiciju stvorenu za blage pašnjake i borove šume zapadne Srbije. Vođene ture prate stare seoske staze daleko od komercijalnog centra, spajajući lagano kretanje i blagotvornu mikroklimu vazdušne banje.",
      "location": "Zlatiborski kraj"
    },
    "zh": {
      "title": "兹拉蒂博尔高原骑马体验",
      "shortDescription": "策马漫步于连绵高山牧场、苍翠松林与宁静乡间古道。",
      "longDescription": "海拔900至1,100米的兹拉蒂博尔高原拥有悠久马术传统。定制骑马路线避开商业中心，沿着历史村落小径穿梭于开阔草甸与松林之间，在“天然氧吧”微气候中感受舒缓优雅的山地风情。",
      "location": "兹拉蒂博尔地区"
    },
    "de": {
      "title": "Reiten im Zlatibor-Hochland",
      "shortDescription": "Kuratierte Ausritte über sanfte Bergweiden, durch Kiefernwälder und ruhige Dorfpfade.",
      "longDescription": "Auf 900 bis 1.100 Metern Höhe pflegt das Zlatibor-Hochland eine lange Reittradition. Geführte Ausritte folgen historischen Dorfwegen abseits des Zentrums und verbinden sanfte Bewegung mit der erholsamen Höhenluft Westserbiens.",
      "location": "Region Zlatibor"
    },
    "ru": {
      "title": "Конные прогулки по плато Златибор",
      "shortDescription": "Кураторские конные маршруты по мягким горным пастбищам, сосновым лесам и тихим сельским тропам.",
      "longDescription": "Высокогорное плато Златибор (900–1 100 м) славится богатой конной традицией. Прогулки проходят по историческим тропам вдали от туристического центра, сочетая спокойный ритм верховой езды и целебный воздух горного курорта.",
      "location": "Златиборский край"
    },
    "es": {
      "title": "Equitación en las Tierras Altas de Zlatibor",
      "shortDescription": "Paseos a caballo curados por praderas onduladas, bosques de pinos y tranquilos senderos rurales.",
      "longDescription": "Entre 900 y 1.100 metros de altitud, la meseta de Zlatibor conserva una arraigada tradición ecuestre. Las rutas guiadas recorren antiguos caminos aldeanos lejos del bullicio, uniendo serenidad, aire puro de montaña y paisajes del oeste serbio.",
      "location": "Región de Zlatibor"
    }
  },
  "83": {
    "zh": {
      "title": "铁门多瑙河骑行路线",
      "shortDescription": "沿多瑙河骑行穿越塞尔维亚境内的 EuroVelo 6 壮观河谷路段。",
      "longDescription": "路线途经中世纪城堡、史前考古遗址与沿河绝壁隧道，全景式领略欧洲最雄伟多瑙河峡谷的地理奇观。",
      "location": "铁门走廊"
    }
  },
  "84": {
    "sr": {
      "title": "Kajaking u zalazak sunca pod Beogradskom tvrđavom",
      "shortDescription": "Meditativno veslanje na ušću Save u Dunav sa pogledom na zidine Kalemegdana, splavove i Pobednika sa vode.",
      "longDescription": "Kajaking na ušću Save u Dunav otkriva dvomilenijumsku istoriju Beograda iz potpuno drugačijeg ugla. Veslajući pod austrougarskim i osmanskim bedemima Beogradske tvrđave u suton, posetioci doživljavaju smirujući kontrast između veličine reka, osvetljenog Pobednika i gradske panorame.",
      "location": "Ušće, Beograd"
    },
    "zh": {
      "title": "贝尔格莱德要塞日落皮划艇",
      "shortDescription": "在水面静心划行，仰望双河交汇、水上俱乐部与古老要塞城墙的日落余晖。",
      "longDescription": "在萨瓦河与多瑙河交汇处划皮划艇，以独特视角仰望贝尔格莱德两千年历史。穿行于18世纪卡莱梅格丹城墙与亮灯的胜利者雕像之下，在波光与暮色中享受城市里难得的冥想式宁静。",
      "location": "贝尔格莱德，双河交汇处"
    },
    "de": {
      "title": "Sonnenuntergangs-Kajak unter der Belgrader Festung",
      "shortDescription": "Meditatives Paddeln am Zusammenfluss von Save und Donau mit Blick auf Kalemegdan und beleuchtete Mauern.",
      "longDescription": "Vom Wasser aus offenbart sich die 2.000-jährige Geschichte Belgrads aus neuer Perspektive. Unterhalb der Festungsmauern des 18. Jahrhunderts und des beleuchteten Sieger-Denkmals entsteht bei Sonnenuntergang eine ruhige, unvergessliche Großstadt-Auszeit.",
      "location": "Zusammenfluss, Belgrad"
    },
    "ru": {
      "title": "Каякинг на закате у стен Белградской крепости",
      "shortDescription": "Медитативная водная прогулка на слиянии Савы и Дуная с видом на бастионы Калемегдана и вечерний город.",
      "longDescription": "Каякинг у слияния Савы и Дуная открывает двухтысячелетнюю историю Белграда с воды. Проходя под стенами крепости XVIII века и подсвеченным памятником Победителю в лучах заката, путешественник обретает редкую тишину в сердце столицы.",
      "location": "Слияние рек, Белград"
    },
    "es": {
      "title": "Kayak al Atardecer Bajo la Fortaleza de Belgrado",
      "shortDescription": "Travesía urbana meditativa contemplando desde el agua la confluencia fluvial, los clubes flotantes y las murallas de Kalemegdan.",
      "longDescription": "Remar en kayak en la confluencia del Sava y el Danubio ofrece una perspectiva única de los 2.000 años de historia de Belgrado. Al atardecer, bajo las murallas del siglo XVIII y el monumento iluminado del Vencedor, la ciudad se transforma en un remanso sereno.",
      "location": "Confluencia fluvial, Belgrado"
    }
  },
  "85": {
    "sr": {
      "title": "Splavarenje Tarom — rafting kanjonom Tare",
      "shortDescription": "Rafting i splavarenje kroz najdublji kanjon Evrope — uranjanje u tišinu, borove šume i tirkiznu reku.",
      "longDescription": "Rafting rekom Tarom kroz kanjon dubok do 1.333 metra predstavlja susret sa UNESCO zaštićenom divljinom. Stara tradicija splavarenja prerasla je u vrhunsku ekološku avanturu gde kristalna tirkizna voda i visoke krečnjačke litice donose potpuni digitalni detoks i povratak ritmu prirode.",
      "location": "Kanjon Tare"
    },
    "zh": {
      "title": "塔拉河大峡谷漂流 (Splavarenje Tarom)",
      "shortDescription": "在欧洲最深峡谷中体验漂流与放排，步入静谧松林与绿松石般的澄澈河水。",
      "longDescription": "在深达1,333米的联合国教科文组织保护峡谷中顺塔拉河而下，源自古老放木传统的“Splavarenje”已化身为顶级生态探险。绿松石般的清澈河水与巍峨石灰岩峭壁带来彻底远离数字喧嚣的纯净洗礼。",
      "location": "塔拉大峡谷地区"
    },
    "de": {
      "title": "Splavarenje Tarom — Rafting in der Tara-Schlucht",
      "shortDescription": "Rafting und Floßfahrten in Europas tiefster Schlucht — Stille, Urwälder und türkisfarbenes Wasser.",
      "longDescription": "Eine Fahrt durch die bis zu 1.333 Meter tiefe, UNESCO-geschützte Tara-Schlucht knüpft an die historische Tradition der Holzflößer an. Kristallklares türkises Wasser, hochaufragende Kalkwände und urwüchsige Kiefernwälder schenken vollkommenen Abstand vom Alltag.",
      "location": "Region Tara-Schlucht"
    },
    "ru": {
      "title": "Сплав по реке Тара (Splavarenje Tarom)",
      "shortDescription": "Рафтинг и сплав по самому глубокому каньону Европы — погружение в тишину, сосновые леса и бирюзовую воду.",
      "longDescription": "Сплав по реке Тара в каньоне глубиной до 1 333 метров — встреча с дикой природой под охраной ЮНЕСКО. Древняя традиция лесосплава превратилась в изысканное экоприключение среди кристальной бирюзовой воды и величественных известняковых стен.",
      "location": "Каньон реки Тара"
    },
    "es": {
      "title": "Splavarenje Tarom — Rafting en el Río Tara",
      "shortDescription": "Rafting y descenso por el cañón más profundo de Europa — silencio, pinares centenarios y aguas turquesa.",
      "longDescription": "Descender el río Tara en un cañón de hasta 1.333 metros de profundidad es adentrarse en una naturaleza virgen protegida por la UNESCO. La antigua tradición maderera del «Splavarenje» es hoy una expedición ecológica de aguas turquesa y paredes calizas monumentales.",
      "location": "Región del Cañón del Tara"
    }
  },
  "101": {
    "sr": {
      "title": "Nišville džez festival",
      "shortDescription": "Vrhunski svetski džez u spoju sa najboljom južnosrpskom kuhinjom i vinima unutar osmanske tvrđave.",
      "longDescription": "Nišville je prestižni međunarodni džez festival koji spaja svetske muzičare sa bogatom gastronomijom i vinarstvom juga Srbije. Održava se među kamenim bedemima Niške tvrđave, nudeći opuštenu, otmenu letnju atmosferu pod otvorenim nebom za ljubitelje muzike, kulture i dobre trpeze.",
      "location": "Niška tvrđava"
    },
    "zh": {
      "title": "尼什维尔爵士音乐节 (Nišville)",
      "shortDescription": "在奥斯曼古堡石墙之间，品味世界级现场爵士乐与塞尔维亚南部精致佳肴美酒。",
      "longDescription": "尼什维尔爵士音乐节将国际顶尖爵士演出与塞尔维亚南部浓郁美食及葡萄酒文化巧妙结合。在尼什要塞温暖灯光与古老城墙环抱中，带来从容优雅、令人难忘的夏夜艺术与味蕾盛宴。",
      "location": "尼什要塞"
    },
    "de": {
      "title": "Nišville Jazz Festival",
      "shortDescription": "Erstklassiger Live-Jazz trifft auf südserbische Küche und erlesene Weine innerhalb einer osmanischen Festung.",
      "longDescription": "Das Nišville Jazz Festival verbindet internationale Jazz-Größen mit der aromatischen Gastronomie und Weinkultur Südserbiens. Zwischen den historischen Steinmauern der Festung Niš genießen Kulturliebhaber laue Sommerabende mit exzellenter Musik und regionalen Jahrgängen.",
      "location": "Festung Niš"
    },
    "ru": {
      "title": "Джазовый фестиваль Nišville",
      "shortDescription": "Изысканный живой джаз в сочетании с лучшей кухней и винами южной Сербии внутри османской крепости.",
      "longDescription": "Nišville объединяет выступления мировых звёзд джаза с пряной гастрономией и виноделием юга Сербии. В тёплом свете фонарей среди каменных стен Нишской крепости царит неспешная, утончённая атмосфера летнего музыкального праздника.",
      "location": "Нишская крепость"
    },
    "es": {
      "title": "Festival de Jazz Nišville",
      "shortDescription": "Sofisticado jazz en directo junto a lo mejor de la gastronomía y los vinos del sur de Serbia dentro de una fortaleza otomana.",
      "longDescription": "El Festival Nišville reúne a figuras internacionales del jazz con la cocina especiada y la tradición vinícola del sur serbio. Bajo cálidos faroles entre los muros históricos de la Fortaleza de Niš, brinda veladas culturales elegantes y memorables.",
      "location": "Fortaleza de Niš"
    }
  }
}
$repair_payload_20261217$::jsonb;
  v_source_id TEXT;
  v_locale_bundle JSONB;
  v_locale TEXT;
  v_locale_entry JSONB;
  v_rec RECORD;
  v_merged_translations JSONB;
  v_existing_locale JSONB;
  v_sr_entry JSONB;
  v_updated_rows INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(2026121702);

  FOR v_source_id, v_locale_bundle IN
    SELECT key, value FROM jsonb_each(v_payload)
  LOOP
    FOR v_rec IN
      SELECT
        id,
        source_id,
        translations,
        title_sr,
        short_description_sr,
        long_description_sr,
        location_sr
      FROM public.recommendations
      WHERE source_id = v_source_id
        AND UPPER(BTRIM(COALESCE(country_code, ''))) = 'RS'
    LOOP
      -- Snapshot original state once (idempotent on re-run)
      INSERT INTO public.translation_misalignment_repair_backup_20261217 (
        recommendation_id,
        source_id,
        previous_translations,
        previous_title_sr,
        previous_short_description_sr,
        previous_long_description_sr,
        previous_location_sr
      )
      VALUES (
        v_rec.id::text,
        v_rec.source_id,
        v_rec.translations,
        v_rec.title_sr,
        v_rec.short_description_sr,
        v_rec.long_description_sr,
        v_rec.location_sr
      )
      ON CONFLICT (recommendation_id) DO NOTHING;

      v_merged_translations := COALESCE(v_rec.translations, '{}'::jsonb);

      FOR v_locale, v_locale_entry IN
        SELECT key, value FROM jsonb_each(v_locale_bundle)
      LOOP
        v_existing_locale := CASE
          WHEN jsonb_typeof(v_merged_translations -> v_locale) = 'object'
            THEN v_merged_translations -> v_locale
          ELSE '{}'::jsonb
        END;

        v_merged_translations := jsonb_set(
          v_merged_translations,
          ARRAY[v_locale],
          v_existing_locale || v_locale_entry,
          true
        );
      END LOOP;

      v_sr_entry := v_locale_bundle -> 'sr';

      UPDATE public.recommendations
      SET
        translations = v_merged_translations,
        title_sr = CASE
          WHEN v_sr_entry IS NOT NULL THEN v_sr_entry ->> 'title'
          ELSE title_sr
        END,
        short_description_sr = CASE
          WHEN v_sr_entry IS NOT NULL THEN v_sr_entry ->> 'shortDescription'
          ELSE short_description_sr
        END,
        long_description_sr = CASE
          WHEN v_sr_entry IS NOT NULL THEN v_sr_entry ->> 'longDescription'
          ELSE long_description_sr
        END,
        location_sr = CASE
          WHEN v_sr_entry IS NOT NULL THEN v_sr_entry ->> 'location'
          ELSE location_sr
        END
      WHERE id = v_rec.id;

      v_updated_rows := v_updated_rows + 1;
    END LOOP;
  END LOOP;

  RAISE NOTICE '[IDEMO 20261217020000] Repaired % Serbia recommendation row(s) cleanly with zero image mutations.', v_updated_rows;
END
$repair_serbia_translations_20261217$;

COMMIT;

-- Post-Execution Verification Query (confirm EN, SR, DE, ZH & image_url alignment)
SELECT
  source_id,
  title_en,
  title_sr,
  translations -> 'de' ->> 'title' AS title_de,
  translations -> 'zh' ->> 'title' AS title_zh,
  RIGHT(image_url, 48) AS image_tail
FROM public.recommendations
WHERE UPPER(BTRIM(COALESCE(country_code, ''))) = 'RS'
  AND source_id IN ('2', '12', '13', '16', '17', '18', '19', '20', '21', '22', '25', '26', '27', '29', '30', '32', '33', '34', '36', '37', '41', '42', '44', '45', '46', '47', '48', '52', '54', '55', '56', '57', '58', '62', '63', '67', '70', '72', '75', '76', '77', '78', '79', '80', '81', '82', '83', '84', '85', '101')
ORDER BY CASE WHEN source_id ~ '^[0-9]+$' THEN source_id::integer ELSE 99999 END, source_id;
