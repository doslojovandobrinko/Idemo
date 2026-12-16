-- =============================================================================
-- IDEMO Stage 2 Post-Preview Refinement — Optional Draft Pilot Localization Update
-- Migration: 20261215030000_stage2_pilot_editorial_translations_refinement.sql
--
-- STATUS: PREPARED FOR CREATOR REVIEW — DO NOT EXECUTE WITHOUT EXPLICIT APPROVAL
-- SCOPE: Updates ONLY the `translations` JSONB of the three UNPUBLISHED Serbian
--        pilot collections (EC-006, EC-007, EC-008) where `is_published = FALSE`.
--        Preserves `is_published = FALSE`, preserves EC-001..EC-005 untouched,
--        preserves all approved photography and recommendation_ids untouched.
-- =============================================================================

BEGIN;

-- 1. EC-006: Sacred Serbia — A Journey Through Centuries (is_published = FALSE)
UPDATE public.editorial_collections
SET translations = '{
  "en": {
    "title": "Sacred Serbia — A Journey Through Centuries",
    "subtitle": "Medieval frescoes, fortified monasteries, and quiet spiritual landscapes across Serbia",
    "introduction": "Across river valleys, forested hills, and quiet mountain clearings, Serbia’s monastic heritage preserves centuries of medieval architecture, fresco painting, and literary continuity. From the early stone foundations of Old Ras and fortified Manasija to Fruška Gora and Tara’s woodland manuscript trail, each sanctuary stands in its own region and rewards an unhurried visit.",
    "visitorTakeaway": "Each sanctuary reveals a distinct chapter of Serbian sacred art, stone craft, and quiet hospitality. Whether visited individually during a regional stay or woven together across several days, these monasteries reward unhurried reflection.",
    "estimatedDuration": "Half day – Weekend",
    "estimatedBudget": "Free – €100",
    "recommendedSeasonLabel": "Spring – Autumn",
    "geographicScope": "Raška Valley, Novi Pazar, Pomoravlje, Fruška Gora & Tara",
    "journeyRationale": {
      "121": "Royal medieval foundations along the Ibar and Raška valleys, celebrated for Byzantine frescoes and mountain stillness.",
      "122": "UNESCO-listed early medieval core of Old Ras paired with Serbia’s oldest intact stone church.",
      "2": "Fortified 15th-century monastic citadel renowned for its Morava School frescoes and Resava scriptorium.",
      "128": "Forested hills of Fruška Gora sheltering historic Orthodox monasteries and peaceful courtyards.",
      "116": "Rača Monastery in Tara National Park, where forested paths recall centuries of quiet manuscript preservation."
    }
  },
  "sr": {
    "title": "Sveta Srbija — Putovanje kroz vekove",
    "subtitle": "Srednjovekovne freske, utvrđeni manastiri i tihi duhovni predeli širom Srbije",
    "introduction": "Duž rečnih dolina, šumovitih obronaka i planinskih proplanaka, manastirsko nasleđe Srbije čuva vekove srednjovekovne arhitekture, freskoslikarstva i pisane tradicije. Od kamenih temelja Starog Rasa i utvrđene Manasije do Fruške gore i šumskih staza Tare, svaka celina stoji u svom regionu i nagrađuje lagano otkrivanje.",
    "visitorTakeaway": "Svaka od ovih svetinja otvara posebno poglavlje srpske sakralne umetnosti, kamenoreza i tihog gostoprimstva. Bilo da posetite jedno mesto ili povežete više njih kroz nekoliko dana, svaki manastir nagrađuje miran i posvećen boravak.",
    "estimatedDuration": "Pola dana – Vikend",
    "estimatedBudget": "Besplatno – €100",
    "recommendedSeasonLabel": "Proleće – Jesen",
    "geographicScope": "Dolina Raške, Novi Pazar, Pomoravlje, Fruška gora i Tara",
    "journeyRationale": {
      "121": "Kraljevske srednjovekovne zadužbine duž Ibra i Raške, čuvene po vizantijskim freskama i planinskom miru.",
      "122": "Ranosrednjovekovno jezgro Starog Rasa pod zaštitom UNESCO-a i najstarija očuvana crkva u Srbiji.",
      "2": "Utvrđena manastirska celina iz 15. veka, poznata po freskama moravske škole i Resavskoj prepisivačkoj školi.",
      "128": "Šumoviti brežuljci Fruške gore koji čuvaju istorijske pravoslavne manastire i tiha dvorišta.",
      "116": "Manastir Rača u Nacionalnom parku Tara, gde šumske staze čuvaju sećanje na vekove prepisivanja rukopisa."
    }
  },
  "hu": {
    "title": "Szakrális Szerbia — Utazás az évszázadokon át",
    "subtitle": "Középkori freskók, erődített kolostorok és csendes szellemi tájak Szerbia szerte",
    "introduction": "Folyóvölgyekben, erdős dombokon és hegyi tisztásokon Szerbia kolostori öröksége évszázados építészetet, freskóművészetet és írásbeliséget őriz. Stari Ras kőalapjaitól és az erődített Manasijától a Fruška Gorán át a Tara erdei ösvényéig minden helyszín nyugodt elmélyülést kínál.",
    "visitorTakeaway": "Mindegyik kolostor a szerb szakrális művészet és a csendes vendégszeretet egy-egy külön fejezetét tárja fel. Egyéni látogatásként és többnapos körútként egyaránt időtlen élményt adnak.",
    "estimatedDuration": "Fél nap – Hétvége",
    "estimatedBudget": "Ingyenes – €100",
    "recommendedSeasonLabel": "Tavasz – Ősz",
    "geographicScope": "Raška-völgy, Novi Pazar, Pomoravlje, Fruška Gora és Tara",
    "journeyRationale": {
      "121": "Királyi középkori alapítások az Ibar és a Raška völgyében, világhírű freskókkal és hegyi csenddel.",
      "122": "Az UNESCO-védett Stari Ras kora középkori központja és Szerbia legrégebbi fennmaradt kőtemploma.",
      "2": "Tizenegy toronnyal erődített 15. századi kolostor a moravai iskola freskóival és a resavai másolóműhellyel.",
      "128": "A Fruška Gora erdős lankái között megbúvó történelmi ortodox kolostorok és békés udvarok.",
      "116": "A Tara Nemzeti Parkban álló Rača kolostor, ahol az erdei ösvények évszázados kéziratos hagyományt őriznek."
    }
  },
  "de": {
    "title": "Sakrales Serbien — Eine Reise durch Jahrhunderte",
    "subtitle": "Mittelalterliche Fresken, befestigte Klöster und ruhige Kulturlandschaften",
    "introduction": "In stillen Flusstälern, bewaldeten Hügeln und abgeschiedenen Berglandschaften bewahrt Serbiens Klostererbe Jahrhunderte mittelalterlicher Baukunst, Freskenmalerei und Schriftkultur. Von den frühen Steinfundamenten von Stari Ras und dem befestigten Kloster Manasija bis zur Fruška Gora und den Wäldern des Tara-Gebirges entfaltet jeder Ort seinen eigenen ruhigen Charakter.",
    "visitorTakeaway": "Jedes dieser Klöster öffnet ein eigenes Kapitel serbischer Sakralkunst, Steinarchitektur und stiller Gastfreundschaft. Ob als einzelner Abstecher oder über mehrere Tage verbunden — diese Orte belohnen ein entschleunigtes Reisen.",
    "estimatedDuration": "Halbtag – Wochenende",
    "estimatedBudget": "Kostenlos – €100",
    "recommendedSeasonLabel": "Frühling – Herbst",
    "geographicScope": "Raška-Tal, Novi Pazar, Pomoravlje, Fruška Gora & Tara",
    "journeyRationale": {
      "121": "Mittelalterliche Königsstiftungen entlang der Täler von Ibar und Raška, berühmt für byzantinische Fresken und stille Berglandschaft.",
      "122": "UNESCO-geschützte frühmittelalterliche Wurzeln von Stari Ras zusammen mit der ältesten erhaltenen Steinkirche Serbiens.",
      "2": "Befestigte Klosteranlage aus dem 15. Jahrhundert mit bedeutenden Fresken der Morava-Schule und der Schreibschule von Resava.",
      "128": "Bewaldete Hügel der Fruška Gora mit historischen orthodoxen Klöstern, barocken Glockentürmen und ruhigen Innenhöfen.",
      "116": "Das Kloster Rača im Nationalpark Tara, wo stille Waldwege an Jahrhunderte bewahrter Handschriftenkunst erinnern."
    }
  },
  "es": {
    "title": "Serbia Sagrada — Un viaje a través de los siglos",
    "subtitle": "Frescos medievales, monasterios fortificados y paisajes espirituales serenos",
    "introduction": "Entre valles fluviales, colinas boscosas y claros de montaña, el patrimonio monástico de Serbia conserva siglos de arquitectura medieval, pintura mural y tradición literaria. Desde los cimientos de Stari Ras y la fortaleza de Manasija hasta Fruška Gora y los bosques de Tara, cada santuario invita a una visita pausada.",
    "visitorTakeaway": "Cada santuario revela un capítulo distinto del arte sacro y la hospitalidad serena de Serbia. Ya sea en una visita puntual o a lo largo de varios días, estos monasterios recompensan un ritmo tranquilo.",
    "estimatedDuration": "Medio día – Fin de semana",
    "estimatedBudget": "Gratis – €100",
    "recommendedSeasonLabel": "Primavera – Otoño",
    "geographicScope": "Valle de Raška, Novi Pazar, Pomoravlje, Fruška Gora y Tara",
    "journeyRationale": {
      "121": "Fundaciones reales medievales en los valles del Ibar y Raška, célebres por sus frescos bizantinos y la calma serrana.",
      "122": "Núcleo altomedieval de Stari Ras, Patrimonio de la UNESCO, junto a la iglesia de piedra más antigua conservada en Serbia.",
      "2": "Monasterio fortificado del siglo XV, célebre por sus frescos de la escuela de Morava y el escritorio de Resava.",
      "128": "Colinas boscosas de Fruška Gora que resguardan monasterios ortodoxos históricos y patios de sereno silencio.",
      "116": "El monasterio de Rača en el Parque Nacional Tara, rodeado de bosques ligados a siglos de manuscritos."
    }
  },
  "ru": {
    "title": "Сакральная Сербия — Путешествие сквозь века",
    "subtitle": "Средневековые фрески, укреплённые монастыри и тихие духовные ландшафты",
    "introduction": "В речных долинах, лесистых предгорьях и уединённых горных урочищах монастырское наследие Сербии хранит многовековую архитектуру, фресковую живопись и книжную традицию. От древнего Стари-Раса и укреплённой Манасии до Фрушка-Горы и лесных троп Тары каждая обитель открывает свой особый мир.",
    "visitorTakeaway": "Каждая святыня раскрывает отдельную главу сербского сакрального искусства и сдержанного гостеприимства. Эти места одинаково глубоко впечатляют как в коротком визите, так и в неспешном многодневном маршруте.",
    "estimatedDuration": "Полдня – Выходные",
    "estimatedBudget": "Бесплатно – €100",
    "recommendedSeasonLabel": "Весна – Осень",
    "geographicScope": "Долина Рашки, Нови-Пазар, Поморавье, Фрушка-Гора и Тара",
    "journeyRationale": {
      "121": "Королевские средневековые обители в долинах Ибара и Рашки с выдающимися фресками и горной тишиной.",
      "122": "Раннесредневековый Стари-Рас из списка ЮНЕСКО и древнейшая сохранившаяся каменная церковь Сербии.",
      "2": "Укреплённый монастырь XV века, знаменитый фресками моравской школы и ресавской книжной традицией.",
      "128": "Лесные склоны Фрушка-Горы, скрывающие исторические православные монастыри и тихие дворики.",
      "116": "Монастырь Рача в национальном парке Тара, где лесные тропы хранят память о веках переписки рукописей."
    }
  },
  "zh": {
    "title": "神圣塞尔维亚 — 穿越世纪的静谧之旅",
    "subtitle": "中世纪壁画、堡垒修道院与宁静的宗教人文地貌",
    "introduction": "在河谷、林丘与静谧山间，塞尔维亚的修道院遗产保存着数世纪的中世纪建筑、湿壁画与抄本传统。从老拉斯的石构遗迹与坚固的马纳西亚修道院，到弗鲁什卡山与塔拉林间古道，每一处圣地都各具风骨，值得从容探访。",
    "visitorTakeaway": "每一座修道院都承载着塞尔维亚宗教艺术、石构建筑与静谧待客之道的独特篇章。无论单独造访，还是串联成数日从容之旅，都值得放慢脚步细细体会。",
    "estimatedDuration": "半日 – 周末",
    "estimatedBudget": "免费 – €100",
    "recommendedSeasonLabel": "春季 – 秋季",
    "geographicScope": "拉什卡谷地、诺维帕扎尔、摩拉瓦河谷、弗鲁什卡山与塔拉",
    "journeyRationale": {
      "121": "隐于伊巴尔与拉什卡河谷的中世纪王室修道院，以拜占庭湿壁画与群山静谧闻名。",
      "122": "列入世界遗产的老拉斯早期遗址，毗邻塞尔维亚现存最古老的石建教堂。",
      "2": "十五世纪堡垒式修道院建筑群，以摩拉瓦画派湿壁画与雷萨瓦抄经室著称。",
      "128": "掩映在弗鲁什卡山林海间的历史东正教修道院群，庭院清幽静谧。",
      "116": "位于塔拉国家公园深处的拉查修道院，林间小径延续着数百年手抄古卷的记忆。"
    }
  }
}'::jsonb
WHERE id = 'EC-006' AND country_code = 'RS' AND is_published = FALSE;

-- 2. EC-007: Wild Herbs & Mountain Honey (is_published = FALSE)
UPDATE public.editorial_collections
SET translations = '{
  "en": {
    "title": "Wild Herbs & Mountain Honey",
    "subtitle": "Monastic herbal apothecaries, Rtanj mountain flora, apiary wellness, and highland forest air",
    "introduction": "From monastic herbal apothecaries on the wooded slopes of Fruška Gora to the aromatic mountain savory of Rtanj, quiet rural apiaries, and the deep spruce forests of Golija, Serbia’s botanical and honey traditions still follow the rhythm of the seasons. Each place belongs to its own landscape and can be enjoyed on its own or woven into a slower journey through the countryside.",
    "visitorTakeaway": "Because botanical harvests, blossom periods, and rural apiary openings shift gently with the seasons, timing shapes every visit. Whether you seek a quiet two-hour stop near Novi Sad or an unhurried retreat in the highlands, our Concierge can help align seasonal timing and local hosts.",
    "estimatedDuration": "1–2 hours – Multi-day",
    "estimatedBudget": "€20 – €240",
    "recommendedSeasonLabel": "May – October",
    "geographicScope": "Fruška Gora, Rtanj, Sokobanja & Golija",
    "journeyRationale": {
      "73": "Historic monastic apothecaries preserving centuries-old herbal tinctures, wildflower honey, and traditional tea blends.",
      "28": "The limestone pyramid of Mount Rtanj and Sokobanja, celebrated for wild endemic mountain tea and crisp highland air.",
      "53": "Peaceful rural apiaries where visitors experience the natural aroma of active beehives and raw mountain honey traditions.",
      "90": "Multi-day thermal and respiratory recovery stays set beneath Mount Rtanj in Sokobanja’s gentle mountain climate.",
      "111": "Deeply forested Golija UNESCO Biosphere Reserve—quiet highland meadows, spruce woods, and unhurried village rhythm."
    }
  },
  "sr": {
    "title": "Divlje bilje i planinski med",
    "subtitle": "Manastirske biljne apoteke, flora Rtnja, apiterapija i šumski vazduh planinskih predela",
    "introduction": "Od manastirskih biljnih apoteka na padinama Fruške gore do mirisnog rtanjskog čaja, mirnih seoskih pčelinjaka i gustih četinarskih šuma Golije, biljarske i pčelarske tradicije Srbije i dalje prate ritam godišnjih doba. Svako od ovih mesta živi u sopstvenom predelu i lako se uklapa u sporiji boravak u prirodi.",
    "visitorTakeaway": "Kako berba bilja, cvetanje livada i otvorenost seoskih pčelinjaka prate godišnja doba, pravi trenutak daje posebnu vrednost svakoj poseti. Bilo da planirate kratak predah nadomak Novog Sada ili višednevni boravak na planini, naš konsijerž pomaže da uskladite sezonu i lokalne domaćine.",
    "estimatedDuration": "1–2 sata – Više dana",
    "estimatedBudget": "€20 – €240",
    "recommendedSeasonLabel": "Maj – Oktobar",
    "geographicScope": "Fruška gora, Rtanj, Sokobanja i Golija",
    "journeyRationale": {
      "73": "Istorijske manastirske biljne apoteke koje čuvaju stare recepte za tinkture, manastirski med i lekovite čajeve.",
      "28": "Krečnjačka piramida Rtnja i Sokobanja, poznati po endemskom rtanjskom čaju i čistom planinskom vazduhu.",
      "53": "Mirni seoski pčelinjaci u kojima se doživljava prirodna aroma aktivnih košnica i tradicija sirovog meda.",
      "90": "Višednevni programi respiratornog oporavka i biljne nege u blagoj planinskoj klimi Sokobanje podno Rtnja.",
      "111": "Šumoviti UNESCO rezervat biosfere Golija — tihi planinski proplanci, četinarske šume i miran ritam sela."
    }
  },
  "hu": {
    "title": "Vadgyógynövények és hegyi méz",
    "subtitle": "Kolostori gyógynövénytárak, a Rtanj-hegy flórája, apiterápia és hegyvidéki erdei levegő",
    "introduction": "A Fruška Gora kolostori gyógynövény-hagyományaitól a Rtanj illatos hegyi teáján és a csendes vidéki méhészeteken át a Golija bioszféra-rezervátum fenyveseiig Szerbia természeti és méhészeti kultúrája ma is az évszakok ritmusát követi.",
    "visitorTakeaway": "Mivel a gyógynövények virágzása és a vidéki méhészetek nyitvatartása az évszakokhoz igazodik, a jól megválasztott időpont különleges értéket ad az utazásnak. Concierge csapatunk segít a szezonális ütemezés és a helyi házigazdák összehangolásában.",
    "estimatedDuration": "1–2 óra – Több nap",
    "estimatedBudget": "€20 – €240",
    "recommendedSeasonLabel": "Május – Október",
    "geographicScope": "Fruška Gora, Rtanj, Sokobanja és Golija",
    "journeyRationale": {
      "73": "Történelmi kolostori gyógynövénytárak évszázados tinktúrákkal, kolostori mézzel és gyógytea-keverékekkel.",
      "28": "A Rtanj-hegy mészkőpiramisa és Sokobanja, az endemikus hegyi tea és a tiszta hegyvidéki levegő hazája.",
      "53": "Békés vidéki méhészetek, ahol az aktív kaptárak természetes aromája és a nyers hegyi méz hagyománya vár.",
      "90": "Többnapos légúti és gyógynövényes regeneráló tartózkodások Sokobanja enyhe hegyvidéki klímájában.",
      "111": "A sűrű erdőkkel borított Golija UNESCO bioszféra-rezervátum — csendes magashegyi rétek és lassú falusi ritmus."
    }
  },
  "de": {
    "title": "Wildkräuter & Berghonig",
    "subtitle": "Klösterliche Kräuterapotheken, Rtanj-Bergflora, Bienenstockluft und Hochwald-Refugien",
    "introduction": "Von klösterlichen Kräuterapotheken an den bewaldeten Hängen der Fruška Gora über den aromatischen wilden Bergtee am Rtanj und ruhige ländliche Imkereien bis in die tiefen Fichtenwälder der Golija folgen Serbiens Kräuter- und Honigtraditionen bis heute dem Rhythmus der Jahreszeiten. Jeder Ort ruht in seiner eigenen Landschaft und lässt sich einzeln oder als entschleunigte Naturreise erleben.",
    "visitorTakeaway": "Da Blütezeiten, Kräuterernte und ländliche Imkereien sanft dem Jahreslauf folgen, prägt der richtige Zeitpunkt jedes Erlebnis. Ob ein ruhiger zweistündiger Abstecher nahe Novi Sad oder mehrere stille Tage im Gebirge — unser Concierge stimmt Saison und Gastgeber gerne auf Ihre Pläne ab.",
    "estimatedDuration": "1–2 Stunden – Mehrtägig",
    "estimatedBudget": "€20 – €240",
    "recommendedSeasonLabel": "Mai – Oktober",
    "geographicScope": "Fruška Gora, Rtanj, Sokobanja & Golija",
    "journeyRationale": {
      "73": "Historische Klosterapotheken, die jahrhundertealte Kräutertinkturen, Klosterhonig und traditionelle Teemischungen bewahren.",
      "28": "Die markante Kalksteinpyramide des Rtanj und der Luftkurort Sokobanja — bekannt für endemischen Bergtee und klare Höhenluft.",
      "53": "Ruhige ländliche Imkereien, in denen Reisende das natürliche Aroma aktiver Bienenstöcke und ursprüngliche Honigtradition erleben.",
      "90": "Mehrtägige Kur- und Atemwegsaufenthalte im milden Bergklima von Sokobanja zu Füßen des Rtanj-Gebirges.",
      "111": "Das tief bewaldete UNESCO-Biosphärenreservat Golija mit stillen Bergwiesen, Fichtenwäldern und entschleunigtem Dorfleben."
    }
  },
  "es": {
    "title": "Hierbas silvestres y miel de montaña",
    "subtitle": "Boticas herbales monásticas, flora del monte Rtanj, apiterapia y aire de alta montaña",
    "introduction": "Desde las boticas herbales monásticas de Fruška Gora hasta el aromático té silvestre del monte Rtanj, los colmenares rurales y los bosques de abetos de Golija, la cultura botánica y apícola de Serbia sigue marcada por el pulso de las estaciones.",
    "visitorTakeaway": "Dado que las floraciones, las cosechas silvestres y las visitas a colmenares varían según la estación, elegir bien el momento enriquece cada encuentro. Nuestro Concierge puede ayudarte a coordinar fechas de temporada y anfitriones locales.",
    "estimatedDuration": "1–2 horas – Varios días",
    "estimatedBudget": "€20 – €240",
    "recommendedSeasonLabel": "Mayo – Octubre",
    "geographicScope": "Fruška Gora, Rtanj, Sokobanja y Golija",
    "journeyRationale": {
      "73": "Boticas monásticas históricas que conservan tinturas herbales centenarias, miel de monasterio e infusiones tradicionales.",
      "28": "La silueta caliza del monte Rtanj y Sokobanja, célebres por su té endémico de montaña y su aire limpio.",
      "53": "Colmenares rurales tranquilos donde respirar el microclima natural de las colmenas y conocer la miel cruda serrana.",
      "90": "Estancias de varios días dedicadas a la recuperación respiratoria y herbal en el clima suave de Sokobanja.",
      "111": "La reserva de la biosfera de Golija: praderas silenciosas, bosques profundos de abetos y vida rural pausada."
    }
  },
  "ru": {
    "title": "Дикие травы и горный мёд",
    "subtitle": "Монастырские травяные аптеки, флора горы Ртань, апитерапия и горный воздух",
    "introduction": "От монастырских травяных аптек на склонах Фрушка-Горы и ароматного горного чая с горы Ртань до тихих сельских пасек и хвойных лесов Голии — ботанические и пчеловодческие традиции Сербии до сих пор живут в ритме времён года.",
    "visitorTakeaway": "Поскольку цветение лугов, сбор диких трав и работа сельских пасек зависят от сезона, удачно выбранное время делает визит особенно насыщенным. Консьерж поможет согласовать сезонность и встречи с местными хозяевами.",
    "estimatedDuration": "1–2 часа – Несколько дней",
    "estimatedBudget": "€20 – €240",
    "recommendedSeasonLabel": "Май – Октябрь",
    "geographicScope": "Фрушка-Гора, Ртань, Сокобаня и Голия",
    "journeyRationale": {
      "73": "Исторические монастырские аптеки, бережно хранящие многовековые травяные настойки, монастырский мёд и сборы.",
      "28": "Известняковая пирамида горы Ртань и курорт Сокобаня, прославленные эндемичным горным чаем и чистым воздухом.",
      "53": "Тихие сельские пасеки с природным микроклиматом живых ульев и традицией натурального горного мёда.",
      "90": "Многодневные программы дыхательного восстановления и траволечения в мягком горном климате Сокобани.",
      "111": "Биосферный заповедник ЮНЕСКО Голия — густые еловые леса, горные луга и неспешный уклад деревень."
    }
  },
  "zh": {
    "title": "山野草本与高山蜂蜜",
    "subtitle": "修道院草本药房、尔坦山野茶、蜂房疗愈与高山林地空气",
    "introduction": "从弗鲁什卡山林间的修道院草本药房、尔坦山芬芳的高山野茶与静谧乡村蜂场，到戈利亚深邃的云杉林海，塞尔维亚的草木与采蜜传统依然遵循着四季节律。每一处风景都自成天地，既可单独造访，也适合融入一场从容的自然慢旅。",
    "visitorTakeaway": "山野草木的花期与乡村蜂场的接待节奏随季节更迭，选择合适的时节会让旅程格外动人。无论是诺维萨德近郊的静谧半日，还是高山林间的数日慢居，我们的礼宾团队皆可协助您衔接时令与在地主人。",
    "estimatedDuration": "1–2 小时 – 多日",
    "estimatedBudget": "€20 – €240",
    "recommendedSeasonLabel": "5 月 – 10 月",
    "geographicScope": "弗鲁什卡山、尔坦山、索科巴尼亚与戈利亚",
    "journeyRationale": {
      "73": "历史悠久的修道院草本药房，延续数百年草本酊剂、修道院蜂蜜与天然草药茶配方。",
      "28": "石灰岩金字塔般的尔坦山与索科巴尼亚，以特有高山野茶与清冽山谷空气著称。",
      "53": "静谧的乡村蜂场体验，呼吸活态蜂箱的天然芳香并走近原生态高山蜂蜜传统。",
      "90": "坐落于尔坦山麓索科巴尼亚温和山谷气候中的多日呼吸调理与草本疗愈之旅。",
      "111": "森林葱郁的戈利亚联合国生物圈保护区，拥有高山草甸、冷杉密林与宁静村落。"
    }
  }
}'::jsonb
WHERE id = 'EC-007' AND country_code = 'RS' AND is_published = FALSE;

-- 3. EC-008: Behind Closed Doors — Serbia’s Living Traditions (is_published = FALSE)
UPDATE public.editorial_collections
SET translations = '{
  "en": {
    "title": "Behind Closed Doors — Serbia’s Living Traditions",
    "subtitle": "Working family ateliers, UNESCO-recognized crafts, and historic stone wine cellars across Serbia",
    "introduction": "Some of Serbia’s most memorable encounters unfold inside working studios rather than museums: hand-wheel clay pottery in Zlakusa, upright kilim looms in Pirot, naïve art studios in Kovačica, tamburica lutherie in Sombor, silver filigree in Niš, and the hillside stone wine cellars of Rajac. Each atelier lives inside its own community and welcomes visitors into a living craft.",
    "visitorTakeaway": "These are active family workshops and working cellars rather than staged showrooms, so every visit is shaped by the artisan’s own rhythm. Arranging times in advance ensures an unhurried, personal welcome.",
    "estimatedDuration": "1.5 – 4 hours",
    "estimatedBudget": "€20 – €60",
    "recommendedSeasonLabel": "Year-round (Rajac: Spring – Autumn)",
    "geographicScope": "Zlakusa, Pirot, Kovačica, Sombor, Niš & Rajac",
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
    "introduction": "Najautentičniji susreti u Srbiji često se odvijaju u živim radionicama, a ne u muzejima: grnčarija u Zlakusi, pirotski ćilimi, ateljei naivnog slikarstva u Kovačici, gradnja tambura u Somboru, niški filigran i kamene Rajačke pimnice. Svaka radionica živi u svom kraju i otvara vrata živom zanatu.",
    "visitorTakeaway": "Ovo su aktivne porodične radionice i živi vinski podrumi, a ne izložbeni prostori, pa svaka poseta prati ritam samih majstora. Pravovremeni dogovor donosi ličan i nenametljiv susret.",
    "estimatedDuration": "1,5 – 4 sata",
    "estimatedBudget": "€20 – €60",
    "recommendedSeasonLabel": "Cele godine (Rajac: proleće – jesen)",
    "geographicScope": "Zlakusa, Pirot, Kovačica, Sombor, Niš i Rajac",
    "journeyRationale": {
      "G-01": "Ručno rađena grnčarija od gline i kalcita u selu Zlakusa, upisana na UNESCO listu nematerijalnog nasleđa.",
      "G-02": "Dvostrani vuneni pirotski ćilimi tkani ručno na tradicionalnim vertikalnim razbojima.",
      "G-03": "Živi ateljei naivnog slikarstva u banatskoj Kovačici, prepoznatljivi po bogatim uljima na platnu.",
      "G-04": "Majstorske radionice u Somboru u kojima se ručno grade tradicionalne vojvođanske tambure.",
      "G-07": "Fini ručno upleteni srebrni filigran očuvan u majstorskim radionicama Niša.",
      "132": "Istorijsko selo kamenih vinskih podruma u istočnoj Srbiji, živo još od 18. veka."
    }
  },
  "hu": {
    "title": "Zárt ajtók mögött — Szerbia élő hagyományai",
    "subtitle": "Működő családi műhelyek, UNESCO-örökségi kézművesség és kő borospincék",
    "introduction": "Szerbia legemlékezetesebb találkozásai gyakran működő műhelyekben zajlanak: zlakusai fazekasság, piroti szőnyegszövés, kovačicai naiv festészet, zombori tamburakészítés, niši ezüstfiligrán és a rajaci kő borospincék. Minden műhely saját közösségében őrzi az élő mesterséget.",
    "visitorTakeaway": "Ezek valódi, működő családi műhelyek és borospincék, nem kiállítótermek, ezért minden látogatás a mesterek mindennapi ritmusához igazodik. Az előzetes egyeztetés személyes, nyugodt fogadtatást biztosít.",
    "estimatedDuration": "1,5 – 4 óra",
    "estimatedBudget": "€20 – €60",
    "recommendedSeasonLabel": "Egész évben (Rajac: tavasz – ősz)",
    "geographicScope": "Zlakusa, Pirot, Kovačica, Zombor, Niš és Rajac",
    "journeyRationale": {
      "G-01": "UNESCO-védett kézi korongos agyag- és kalcitfazekasság Zlakusa falusi műhelyeiben.",
      "G-02": "Kétoldalas, kézzel szőtt gyapjúkelimek hagyományos függőleges szövőszékeken Pirotban.",
      "G-03": "Élő naiv festőműhelyek a bánáti szlovák hagyományairól ismert Kovačicában.",
      "G-04": "Hangszerkészítő mesterműhelyek Zomborban, ahol kézzel készülnek a hagyományos tamburák.",
      "G-07": "Finom, kézzel sodort ezüstfiligrán ötvösművészet niši mesterműhelyekben.",
      "132": "A 18. század óta élő kelet-szerbiai kő borospince-falu alkonyati borkóstolókkal."
    }
  },
  "de": {
    "title": "Hinter verschlossenen Türen — Serbiens lebendige Traditionen",
    "subtitle": "Aktive Familienwerkstätten, UNESCO-Handwerk und historische Steinkeller",
    "introduction": "Einige der eindrücklichsten Begegnungen Serbiens entstehen nicht in Museen, sondern in aktiven Werkstätten: Handtöpferei in Zlakusa, Kelimwebstühle in Pirot, Ateliers naiver Malerei in Kovačica, Tamburica-Instrumentenbau in Sombor, Silberfiligran in Niš und die historischen Steinkeller von Rajac. Jede Werkstatt verwurzelt ihr Handwerk tief in der eigenen Region.",
    "visitorTakeaway": "Diese Orte sind echte Familienwerkstätten und arbeitende Weinkeller statt inszenierter Schauräume — jeder Besuch folgt dem Rhythmus der Meisterinnen und Meister. Eine rechtzeitige Abstimmung ermöglicht eine ruhige, persönliche Begegnung.",
    "estimatedDuration": "1,5 – 4 Stunden",
    "estimatedBudget": "€20 – €60",
    "recommendedSeasonLabel": "Ganzjährig (Rajac: Frühling – Herbst)",
    "geographicScope": "Zlakusa, Pirot, Kovačica, Sombor, Niš & Rajac",
    "journeyRationale": {
      "G-01": "UNESCO-geschützte Töpferei aus Ton und Kalzit auf Handscheiben in den Familienwerkstätten von Zlakusa.",
      "G-02": "Beidseitig handgewebte Wollkelims an traditionellen stehenden Webstühlen in Pirot.",
      "G-03": "Lebendige Ateliers slowakischer naiver Malerei im Banater Ort Kovačica.",
      "G-04": "Meisterwerkstätten in Sombor, in denen traditionelle Tamburica-Saiteninstrumente von Hand entstehen.",
      "G-07": "Feine, von Hand gedrehte Silberfiligrankunst in traditionsreichen Meisterateliers von Niš.",
      "132": "Historisches Dorf aus Kalkstein-Weinkellern im Osten Serbiens, lebendig seit dem 18. Jahrhundert."
    }
  },
  "es": {
    "title": "Tras puertas cerradas — Tradiciones vivas de Serbia",
    "subtitle": "Talleres familiares activos, oficios reconocidos por la UNESCO y bodegas de piedra",
    "introduction": "Algunos de los encuentros más memorables de Serbia ocurren en talleres activos más que en museos: cerámica de Zlakusa, telares de Pirot, pintura naíf en Kovačica, lutería de tamburica en Sombor, filigrana de plata en Niš y las bodegas de piedra de Rajac.",
    "visitorTakeaway": "Se trata de talleres familiares y bodegas en pleno funcionamiento, no de salas montadas para turistas, por lo que cada visita sigue el pulso del artesano. Coordinar con antelación garantiza una acogida cercana y sin prisas.",
    "estimatedDuration": "1,5 – 4 horas",
    "estimatedBudget": "€20 – €60",
    "recommendedSeasonLabel": "Todo el año (Rajac: primavera – otoño)",
    "geographicScope": "Zlakusa, Pirot, Kovačica, Sombor, Niš y Rajac",
    "journeyRationale": {
      "G-01": "Alfarería manual de arcilla y calcita en Zlakusa, reconocida por la UNESCO como patrimonio vivo.",
      "G-02": "Kilims de lana tejidos a mano por ambas caras en telares verticales tradicionales de Pirot.",
      "G-03": "Estudios vivos de pintura naíf en Kovačica, corazón artístico de herencia eslovaca en el Banato.",
      "G-04": "Talleres de maestros lutieres en Sombor dedicados a construir a mano instrumentos de tamburica.",
      "G-07": "Delicada filigrana de plata trabajada a mano en talleres maestros de Niš.",
      "132": "Histórica aldea de bodegas excavadas en piedra caliza en el este de Serbia, activa desde el siglo XVIII."
    }
  },
  "ru": {
    "title": "За закрытыми дверями — Живые традиции Сербии",
    "subtitle": "Действующие семейные мастерские, ремёсла ЮНЕСКО и каменные винные погреба",
    "introduction": "Самые запоминающиеся встречи в Сербии происходят не в музеях, а в действующих мастерских: гончарное дело Злакусы, пиротские килимы, наивная живопись Ковачицы, изготовление тамбуриц в Сомборе, серебряная филигрань Ниша и каменные погреба Раяца.",
    "visitorTakeaway": "Это живые семейные мастерские и действующие погреба, а не выставочные залы, поэтому каждый визит следует ритму самих мастеров. Предварительное согласование подарит личный и неспешный приём.",
    "estimatedDuration": "1,5 – 4 часа",
    "estimatedBudget": "€20 – €60",
    "recommendedSeasonLabel": "Круглый год (Раяц: весна – осень)",
    "geographicScope": "Злакуса, Пирот, Ковачица, Сомбор, Ниш и Раяц",
    "journeyRationale": {
      "G-01": "Гончарное искусство Злакусы из глины и кальцита на ручном круге, включённое в список ЮНЕСКО.",
      "G-02": "Двусторонние шерстяные пиротские килимы ручного ткачества на вертикальных станках.",
      "G-03": "Действующие мастерские наивной живописи в Ковачице — центре словацкой традиции Баната.",
      "G-04": "Мастерские лютьеров в Сомборе, где вручную создают традиционные струнные тамбурицы.",
      "G-07": "Тончайшая ручная серебряная филигрань, сохраняемая в мастерских Ниша.",
      "132": "Историческая деревня каменных винных погребов на востоке Сербии, живая с XVIII века."
    }
  },
  "zh": {
    "title": "推开匠人之门 — 塞尔维亚的活态传统",
    "subtitle": "家族手作工坊、世界非遗工艺与石砌酒窖村落",
    "introduction": "塞尔维亚最难忘的文化相遇往往藏在仍在运转的匠人工坊里：兹拉库萨手工制陶、皮罗特竖机挂毯、科瓦契察素人画坊、松博尔坦布里察制琴、尼什银丝工艺与拉亚茨石砌酒窖村。每一处工坊都扎根于本土生活，向访客敞开活态传统之门。",
    "visitorTakeaway": "这些都是仍在日常运转的家族工坊与石砌酒窖，而非舞台化的陈列馆，每一次造访都与匠人真实的工作节奏相伴。提前预约能为您换来从容而真诚的面对面交流。",
    "estimatedDuration": "1.5 – 4 小时",
    "estimatedBudget": "€20 – €60",
    "recommendedSeasonLabel": "全年皆宜（拉亚茨推荐春秋）",
    "geographicScope": "兹拉库萨、皮罗特、科瓦契察、松博尔、尼什与拉亚茨",
    "journeyRationale": {
      "G-01": "兹拉库萨村落工坊中延续的世界非遗手工陶土与方解石拉坯工艺。",
      "G-02": "皮罗特传统竖式织机上手工织就的正反同纹羊毛基里姆挂毯。",
      "G-03": "巴纳特斯洛伐克文化小镇科瓦契察仍在创作中的素人画派家庭工作室。",
      "G-04": "松博尔制琴大师工坊，手工雕琢伏伊伏丁那传统拨弦乐器坦布里察。",
      "G-07": "尼什大师工坊中代代相传的精巧手工银丝花丝工艺。",
      "132": "始建于18世纪、至今仍在酿酒的塞尔维亚东部山坡石砌酒窖村落。"
    }
  }
}'::jsonb
WHERE id = 'EC-008' AND country_code = 'RS' AND is_published = FALSE;

COMMIT;
