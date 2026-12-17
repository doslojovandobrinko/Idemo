/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EditorialCollection, EditorialCollectionCategory } from '../types';

export const BELGRADE_PILOT_COLLECTION_ID = 'EC-BELGRADE-4H';

/**
 * Unpublished candidate Editorial Collections for Studio preview ONLY.
 * All entries strictly remain `isPublished: false` (Principle 30) and are
 * NEVER exposed to signed-out public visitors or written to public caches.
 * When live Supabase `public.editorial_collections` responds authoritatively,
 * Supabase publication state takes precedence over local pilot drafts.
 */
export const UNPUBLISHED_PILOT_COLLECTIONS: EditorialCollection[] = [
  {
    id: BELGRADE_PILOT_COLLECTION_ID,
    countryCode: 'RS',
    slug: 'four-hours-central-belgrade',
    pillarCodes: ['roots', 'craft_table'],
    presentationMode: 'ordered_journey',
    titleEn: 'Four Hours in Central Belgrade',
    titleSr: 'Četiri sata u centru Beograda',
    titleZh: '贝尔格莱德市中心四小时精选',
    subtitleEn: 'Three curated stops for a compact cultural and tasting afternoon',
    subtitleSr: 'Tri odabrane stanice za sažeto kulturno i gastro popodne',
    subtitleZh: '三处精选地标，串联紧凑而从容的城市文化与风味午后',
    introductionEn:
      'A suggested three-stop central Belgrade sequence (~4 hours total) pairing Vračar’s monumental sacred architecture, Serbia’s scientific heritage, and an intimate local tasting stop. Practical venue details remain pending field verification before public release.',
    introductionSr:
      'Predloženi niz od tri stanice u centru Beograda (oko 4 sata ukupno) koji spaja sakralnu arhitekturu Vračara, naučno nasleđe i lokalno mesto za degustaciju. Praktični detalji lokacija čekaju terensku proveru pre javne objave.',
    introductionZh:
      '面向商务访客与同行伙伴的贝尔格莱德市中心三站建议顺序（约 4 小时），涵盖弗拉查尔地标教堂、科学遗产博物馆与本地风味小馆。具体开放与通行细节待实地核实后公开发布。',
    heroImage: '/src/assets/images/saint_sava_temple_interior_1778845911761.webp',
    category: EditorialCollectionCategory.URBAN_MODERN,
    estimatedDuration: '~4 hours',
    geographicScope: 'Central Belgrade (Vračar & Old Town)',
    recommendationIds: ['54', '7', '10'],
    recommendedOrder: [1, 2, 3],
    translations: {
      hu: {
        title: 'Négy óra Belgrád központjában',
        subtitle: 'Három válogatott megálló egy tartalmas kulturális és kóstoló délutánhoz',
        introduction:
          'Belgrád belvárosának három válogatott állomása (~4 óra): a vracari Szent Száva-templom, a tudományos örökség és egy helyi kóstolóhely.',
        estimatedDuration: '~4 óra',
        geographicScope: 'Belgrád központja (Vračar és Óváros)',
      },
      de: {
        title: 'Vier Stunden im Zentrum Belgrads',
        subtitle: 'Drei kuratierte Stationen für einen kompakten Kultur- und Genussnachmittag',
        introduction:
          'Eine vorgeschlagene Route mit drei Stationen im Zentrum Belgrads (ca. 4 Stunden insgesamt): monumentale Sakralarchitektur in Vračar, wissenschaftliches Erbe und ein lokaler Verkostungsstopp. Praktische Details werden vor der Veröffentlichung vor Ort geprüft.',
        estimatedDuration: 'Ca. 4 Stunden',
        geographicScope: 'Zentrum Belgrad (Vračar & Altstadt)',
      },
      es: {
        title: 'Cuatro horas en el centro de Belgrado',
        subtitle: 'Tres paradas curadas para una tarde cultural y de degustación',
        introduction:
          'Secuencia sugerida de tres paradas en el centro de Belgrado (~4 horas en total) que combina arquitectura sacra en Vračar, legado científico y una parada local de degustación. Los detalles prácticos están pendientes de verificación en terreno antes de su publicación.',
        estimatedDuration: '~4 horas',
        geographicScope: 'Centro de Belgrado (Vračar y Casco Antiguo)',
      },
      ru: {
        title: 'Четыре часа в центре Белграда',
        subtitle: 'Три отобранные остановки для насыщенной культурной и гастрономической прогулки',
        introduction:
          'Предлагаемый маршрут из трёх точек в центре Белграда (около 4 часов): монументальная архитектура Врачара, научное наследие и камерное место для локальной дегустации. Практические детали площадок ожидают проверки на месте перед публикацией.',
        estimatedDuration: 'Около 4 часов',
        geographicScope: 'Центр Белграда (Врачар и Старый город)',
      },
      sr: {
        title: 'Četiri sata u centru Beograda',
        subtitle: 'Tri odabrane stanice za sažeto kulturno i gastro popodne',
        introduction:
          'Predloženi niz od tri stanice u centru Beograda (oko 4 sata ukupno) koji spaja sakralnu arhitekturu Vračara, naučno nasleđe i lokalno mesto za degustaciju. Praktični detalji lokacija čekaju terensku proveru pre javne objave.',
        estimatedDuration: 'Oko 4 sata',
        geographicScope: 'Centar Beograda (Vračar i Stari grad)',
      },
      zh: {
        title: '贝尔格莱德市中心四小时精选',
        subtitle: '三处精选地标，串联紧凑而从容的城市文化与风味午后',
        introduction:
          '面向商务访客与同行伙伴的贝尔格莱德市中心三站建议顺序（约 4 小时），涵盖弗拉查尔地标教堂、科学遗产博物馆与本地风味小馆。具体开放与通行细节待实地核实后公开发布。',
        estimatedDuration: '约 4 小时',
        geographicScope: '贝尔格莱德市中心（弗拉查尔与老城区）',
      },
    },
    isPublished: false,
  },
  {
    id: 'EC-006',
    countryCode: 'RS',
    slug: 'sacred-serbia',
    pillarCodes: ['roots'],
    presentationMode: 'curated_selection',
    sortOrder: 60,
    titleEn: 'Sacred Serbia — A Journey Through Centuries',
    titleSr: 'Sveta Srbija — Putovanje kroz vekove',
    titleZh: '神圣塞尔维亚 — 穿越世纪的静谧之旅',
    subtitleEn: 'Medieval frescoes, fortified monasteries, and quiet spiritual landscapes across Serbia',
    subtitleSr: 'Srednjovekovne freske, utvrđeni manastiri i tihi duhovni predeli širom Srbije',
    subtitleZh: '中世纪壁画、堡垒修道院与宁静的宗教人文地貌',
    introductionEn:
      'Across river valleys, forested hills, and quiet mountain clearings, Serbia’s monastic heritage preserves centuries of medieval architecture, fresco painting, and literary continuity. From the early stone foundations of Old Ras and fortified Manasija to Fruška Gora and Tara’s woodland manuscript trail, each sanctuary stands in its own region and rewards an unhurried visit.',
    introductionSr:
      'Duž rečnih dolina, šumovitih obronaka i planinskih proplanaka, manastirsko nasleđe Srbije čuva vekove srednjovekovne arhitekture, freskoslikarstva i pisane tradicije. Od kamenih temelja Starog Rasa i utvrđene Manasije do Fruške gore i šumskih staza Tare, svaka celina stoji u svom regionu i nagrađuje lagano otkrivanje.',
    heroImage: '/src/assets/images/st_peters_church_old_ras.webp',
    gallery: [
      '/src/assets/images/manasija_monastery_1778841065960.webp',
      '/media/serbia-curated/rs_ec_006_gal2_novo_hopovo_p2b.webp',
    ],
    category: EditorialCollectionCategory.SPIRITUAL_CULTURE,
    estimatedDuration: 'Half day – Weekend',
    estimatedBudget: 'Free – €100',
    recommendedSeason: ['Spring', 'Summer', 'Autumn'],
    geographicScope: 'Raška Valley, Novi Pazar, Pomoravlje, Fruška Gora & Tara',
    recommendationIds: ['121', '122', '2', '128', '116'],
    visitorTakeawayEn:
      'Each sanctuary reveals a distinct chapter of Serbian sacred art, stone craft, and quiet hospitality. Whether visited individually during a regional stay or woven together across several days, these monasteries reward unhurried reflection.',
    visitorTakeawaySr:
      'Svaka od ovih svetinja otvara posebno poglavlje srpske sakralne umetnosti, kamenoreza i tihog gostoprimstva. Bilo da posetite jedno mesto ili povežete više njih kroz nekoliko dana, svaki manastir nagrađuje miran i posvećen boravak.',
    visitorTakeawayZh:
      '每一座修道院都承载着塞尔维亚宗教艺术、石构建筑与静谧待客之道的独特篇章。无论单独造访，还是串联成数日从容之旅，都值得放慢脚步细细体会。',
    journeyRationale: {
      '121': 'Royal medieval foundations along the Ibar and Raška valleys, celebrated for Byzantine frescoes and mountain stillness.',
      '122': 'UNESCO-listed early medieval core of Old Ras paired with Serbia’s oldest intact stone church.',
      '2': 'Fortified 15th-century monastic citadel renowned for its Morava School frescoes and Resava scriptorium.',
      '128': 'Forested hills of Fruška Gora sheltering historic Orthodox monasteries and peaceful courtyards.',
      '116': 'Rača Monastery in Tara National Park, where forested paths recall centuries of quiet manuscript preservation.',
    },
    translations: {
      en: {
        title: 'Sacred Serbia — A Journey Through Centuries',
        subtitle: 'Medieval frescoes, fortified monasteries, and quiet spiritual landscapes across Serbia',
        introduction:
          'Across river valleys, forested hills, and quiet mountain clearings, Serbia’s monastic heritage preserves centuries of medieval architecture, fresco painting, and literary continuity. From the early stone foundations of Old Ras and fortified Manasija to Fruška Gora and Tara’s woodland manuscript trail, each sanctuary stands in its own region and rewards an unhurried visit.',
        visitorTakeaway:
          'Each sanctuary reveals a distinct chapter of Serbian sacred art, stone craft, and quiet hospitality. Whether visited individually during a regional stay or woven together across several days, these monasteries reward unhurried reflection.',
        estimatedDuration: 'Half day – Weekend',
        estimatedBudget: 'Free – €100',
        recommendedSeasonLabel: 'Spring – Autumn',
        geographicScope: 'Raška Valley, Novi Pazar, Pomoravlje, Fruška Gora & Tara',
        journeyRationale: {
          '121': 'Royal medieval foundations along the Ibar and Raška valleys, celebrated for Byzantine frescoes and mountain stillness.',
          '122': 'UNESCO-listed early medieval core of Old Ras paired with Serbia’s oldest intact stone church.',
          '2': 'Fortified 15th-century monastic citadel renowned for its Morava School frescoes and Resava scriptorium.',
          '128': 'Forested hills of Fruška Gora sheltering historic Orthodox monasteries and peaceful courtyards.',
          '116': 'Rača Monastery in Tara National Park, where forested paths recall centuries of quiet manuscript preservation.',
        },
      },
      sr: {
        title: 'Sveta Srbija — Putovanje kroz vekove',
        subtitle: 'Srednjovekovne freske, utvrđeni manastiri i tihi duhovni predeli širom Srbije',
        introduction:
          'Duž rečnih dolina, šumovitih obronaka i planinskih proplanaka, manastirsko nasleđe Srbije čuva vekove srednjovekovne arhitekture, freskoslikarstva i pisane tradicije. Od kamenih temelja Starog Rasa i utvrđene Manasije do Fruške gore i šumskih staza Tare, svaka celina stoji u svom regionu i nagrađuje lagano otkrivanje.',
        visitorTakeaway:
          'Svaka od ovih svetinja otvara posebno poglavlje srpske sakralne umetnosti, kamenoreza i tihog gostoprimstva. Bilo da posetite jedno mesto ili povežete više njih kroz nekoliko dana, svaki manastir nagrađuje miran i posvećen boravak.',
        estimatedDuration: 'Pola dana – Vikend',
        estimatedBudget: 'Besplatno – €100',
        recommendedSeasonLabel: 'Proleće – Jesen',
        geographicScope: 'Dolina Raške, Novi Pazar, Pomoravlje, Fruška gora i Tara',
        journeyRationale: {
          '121': 'Kraljevske srednjovekovne zadužbine duž Ibra i Raške, čuvene po vizantijskim freskama i planinskom miru.',
          '122': 'Ranosrednjovekovno jezgro Starog Rasa pod zaštitom UNESCO-a i najstarija očuvana crkva u Srbiji.',
          '2': 'Utvrđena manastirska celina iz 15. veka, poznata po freskama moravske škole i Resavskoj prepisivačkoj školi.',
          '128': 'Šumoviti brežuljci Fruške gore koji čuvaju istorijske pravoslavne manastire i tiha dvorišta.',
          '116': 'Manastir Rača u Nacionalnom parku Tara, gde šumske staze čuvaju sećanje na vekove prepisivanja rukopisa.',
        },
      },
      hu: {
        title: 'Szakrális Szerbia — Utazás az évszázadokon át',
        subtitle: 'Középkori freskók, erődített kolostorok és csendes szellemi tájak Szerbia szerte',
        introduction:
          'Folyóvölgyekben, erdős dombokon és hegyi tisztásokon Szerbia kolostori öröksége évszázados építészetet, freskóművészetet és írásbeliséget őriz. Stari Ras kőalapjaitól és az erődített Manasijától a Fruška Gorán át a Tara erdei ösvényéig minden helyszín nyugodt elmélyülést kínál.',
        visitorTakeaway:
          'Mindegyik kolostor a szerb szakrális művészet és a csendes vendégszeretet egy-egy külön fejezetét tárja fel. Egyéni látogatásként és többnapos körútként egyaránt időtlen élményt adnak.',
        estimatedDuration: 'Fél nap – Hétvége',
        estimatedBudget: 'Ingyenes – €100',
        recommendedSeasonLabel: 'Tavasz – Ősz',
        geographicScope: 'Raška-völgy, Novi Pazar, Pomoravlje, Fruška Gora és Tara',
        journeyRationale: {
          '121': 'Királyi középkori alapítások az Ibar és a Raška völgyében, világhírű freskókkal és hegyi csenddel.',
          '122': 'Az UNESCO-védett Stari Ras kora középkori központja és Szerbia legrégebbi fennmaradt kőtemploma.',
          '2': 'Tizenegy toronnyal erődített 15. századi kolostor a moravai iskola freskóival és a resavai másolóműhellyel.',
          '128': 'A Fruška Gora erdős lankái között megbúvó történelmi ortodox kolostorok és békés udvarok.',
          '116': 'A Tara Nemzeti Parkban álló Rača kolostor, ahol az erdei ösvények évszázados kéziratos hagyományt őriznek.',
        },
      },
      de: {
        title: 'Sakrales Serbien — Eine Reise durch Jahrhunderte',
        subtitle: 'Mittelalterliche Fresken, befestigte Klöster und ruhige Kulturlandschaften',
        introduction:
          'In stillen Flusstälern, bewaldeten Hügeln und abgeschiedenen Berglandschaften bewahrt Serbiens Klostererbe Jahrhunderte mittelalterlicher Baukunst, Freskenmalerei und Schriftkultur. Von den frühen Steinfundamenten von Stari Ras und dem befestigten Kloster Manasija bis zur Fruška Gora und den Wäldern des Tara-Gebirges entfaltet jeder Ort seinen eigenen ruhigen Charakter.',
        visitorTakeaway:
          'Jedes dieser Klöster öffnet ein eigenes Kapitel serbischer Sakralkunst, Steinarchitektur und stiller Gastfreundschaft. Ob als einzelner Abstecher oder über mehrere Tage verbunden — diese Orte belohnen ein entschleunigtes Reisen.',
        estimatedDuration: 'Halbtag – Wochenende',
        estimatedBudget: 'Kostenlos – €100',
        recommendedSeasonLabel: 'Frühling – Herbst',
        geographicScope: 'Raška-Tal, Novi Pazar, Pomoravlje, Fruška Gora & Tara',
        journeyRationale: {
          '121': 'Mittelalterliche Königsstiftungen entlang der Täler von Ibar und Raška, berühmt für byzantinische Fresken und stille Berglandschaft.',
          '122': 'UNESCO-geschützte frühmittelalterliche Wurzeln von Stari Ras zusammen mit der ältesten erhaltenen Steinkirche Serbiens.',
          '2': 'Befestigte Klosteranlage aus dem 15. Jahrhundert mit bedeutenden Fresken der Morava-Schule und der Schreibschule von Resava.',
          '128': 'Bewaldete Hügel der Fruška Gora mit historischen orthodoxen Klöstern, barocken Glockentürmen und ruhigen Innenhöfen.',
          '116': 'Das Kloster Rača im Nationalpark Tara, wo stille Waldwege an Jahrhunderte bewahrter Handschriftenkunst erinnern.',
        },
      },
      es: {
        title: 'Serbia Sagrada — Un viaje a través de los siglos',
        subtitle: 'Frescos medievales, monasterios fortificados y paisajes espirituales serenos',
        introduction:
          'Entre valles fluviales, colinas boscosas y claros de montaña, el patrimonio monástico de Serbia conserva siglos de arquitectura medieval, pintura mural y tradición literaria. Desde los cimientos de Stari Ras y la fortaleza de Manasija hasta Fruška Gora y los bosques de Tara, cada santuario invita a una visita pausada.',
        visitorTakeaway:
          'Cada santuario revela un capítulo distinto del arte sacro y la hospitalidad serena de Serbia. Ya sea en una visita puntual o a lo largo de varios días, estos monasterios recompensan un ritmo tranquilo.',
        estimatedDuration: 'Medio día – Fin de semana',
        estimatedBudget: 'Gratis – €100',
        recommendedSeasonLabel: 'Primavera – Otoño',
        geographicScope: 'Valle de Raška, Novi Pazar, Pomoravlje, Fruška Gora y Tara',
        journeyRationale: {
          '121': 'Fundaciones reales medievales en los valles del Ibar y Raška, célebres por sus frescos bizantinos y la calma serrana.',
          '122': 'Núcleo altomedieval de Stari Ras, Patrimonio de la UNESCO, junto a la iglesia de piedra más antigua conservada en Serbia.',
          '2': 'Monasterio fortificado del siglo XV, célebre por sus frescos de la escuela de Morava y el escritorio de Resava.',
          '128': 'Colinas boscosas de Fruška Gora que resguardan monasterios ortodoxos históricos y patios de sereno silencio.',
          '116': 'El monasterio de Rača en el Parque Nacional Tara, rodeado de bosques ligados a siglos de manuscritos.',
        },
      },
      ru: {
        title: 'Сакральная Сербия — Путешествие сквозь века',
        subtitle: 'Средневековые фрески, укреплённые монастыри и тихие духовные ландшафты',
        introduction:
          'В речных долинах, лесистых предгорьях и уединённых горных урочищах монастырское наследие Сербии хранит многовековую архитектуру, фресковую живопись и книжную традицию. От древнего Стари-Раса и укреплённой Манасии до Фрушка-Горы и лесных троп Тары каждая обитель открывает свой особый мир.',
        visitorTakeaway:
          'Каждая святыня раскрывает отдельную главу сербского сакрального искусства и сдержанного гостеприимства. Эти места одинаково глубоко впечатляют как в коротком визите, так и в неспешном многодневном маршруте.',
        estimatedDuration: 'Полдня – Выходные',
        estimatedBudget: 'Бесплатно – €100',
        recommendedSeasonLabel: 'Весна – Осень',
        geographicScope: 'Долина Рашки, Нови-Пазар, Поморавье, Фрушка-Гора и Тара',
        journeyRationale: {
          '121': 'Королевские средневековые обители в долинах Ибара и Рашки с выдающимися фресками и горной тишиной.',
          '122': 'Раннесредневековый Стари-Рас из списка ЮНЕСКО и древнейшая сохранившаяся каменная церковь Сербии.',
          '2': 'Укреплённый монастырь XV века, знаменитый фресками моравской школы и ресавской книжной традицией.',
          '128': 'Лесные склоны Фрушка-Горы, скрывающие исторические православные монастыри и тихие дворики.',
          '116': 'Монастырь Рача в национальном парке Тара, где лесные тропы хранят память о веках переписки рукописей.',
        },
      },
      zh: {
        title: '神圣塞尔维亚 — 穿越世纪的静谧之旅',
        subtitle: '中世纪壁画、堡垒修道院与宁静的宗教人文地貌',
        introduction:
          '在河谷、林丘与静谧山间，塞尔维亚的修道院遗产保存着数世纪的中世纪建筑、湿壁画与抄本传统。从老拉斯的石构遗迹与坚固的马纳西亚修道院，到弗鲁什卡山与塔拉林间古道，每一处圣地都各具风骨，值得从容探访。',
        visitorTakeaway:
          '每一座修道院都承载着塞尔维亚宗教艺术、石构建筑与静谧待客之道的独特篇章。无论单独造访，还是串联成数日从容之旅，都值得放慢脚步细细体会。',
        estimatedDuration: '半日 – 周末',
        estimatedBudget: '免费 – €100',
        recommendedSeasonLabel: '春季 – 秋季',
        geographicScope: '拉什卡谷地、诺维帕扎尔、摩拉瓦河谷、弗鲁什卡山与塔拉',
        journeyRationale: {
          '121': '隐于伊巴尔与拉什卡河谷的中世纪王室修道院，以拜占庭湿壁画与群山静谧闻名。',
          '122': '列入世界遗产的老拉斯早期遗址，毗邻塞尔维亚现存最古老的石建教堂。',
          '2': '十五世纪堡垒式修道院建筑群，以摩拉瓦画派湿壁画与雷萨瓦抄经室著称。',
          '128': '掩映在弗鲁什卡山林海间的历史东正教修道院群，庭院清幽静谧。',
          '116': '位于塔拉国家公园深处的拉查修道院，林间小径延续着数百年手抄古卷的记忆。',
        },
      },
    },
    isPublished: false,
  },
  {
    id: 'EC-007',
    countryCode: 'RS',
    slug: 'wild-herbs-honey',
    pillarCodes: ['nature_wellbeing', 'craft_table'],
    presentationMode: 'curated_selection',
    sortOrder: 70,
    titleEn: 'Wild Herbs & Mountain Honey',
    titleSr: 'Divlje bilje i planinski med',
    titleZh: '山野草本与高山蜂蜜',
    subtitleEn: 'Monastic herbal apothecaries, Rtanj mountain flora, apiary wellness, and highland forest air',
    subtitleSr: 'Manastirske biljne apoteke, flora Rtnja, apiterapija i šumski vazduh planinskih predela',
    subtitleZh: '修道院草本药房、尔坦山野茶、蜂房疗愈与高山林地空气',
    introductionEn:
      'From monastic herbal apothecaries on the wooded slopes of Fruška Gora to the aromatic mountain savory of Rtanj, quiet rural apiaries, and the deep spruce forests of Golija, Serbia’s botanical and honey traditions still follow the rhythm of the seasons. Each place belongs to its own landscape and can be enjoyed on its own or woven into a slower journey through the countryside.',
    introductionSr:
      'Od manastirskih biljnih apoteka na padinama Fruške gore do mirisnog rtanjskog čaja, mirnih seoskih pčelinjaka i gustih četinarskih šuma Golije, biljarske i pčelarske tradicije Srbije i dalje prate ritam godišnjih doba. Svako od ovih mesta živi u sopstvenom predelu i lako se uklapa u sporiji boravak u prirodi.',
    heroImage: '/media/serbia-curated/rs_ec_007_hero_stara_planina_p2b.webp',
    gallery: [
      '/src/assets/images/rtanj_mountain_sokobanja_1778843487063.webp',
      '/media/serbia-curated/rs_ec_007_gal2_divcibare_trail_p2b.webp',
    ],
    category: EditorialCollectionCategory.NATURE_TRAILS,
    estimatedDuration: '1–2 hours – Multi-day',
    estimatedBudget: '€20 – €240',
    recommendedSeason: ['Spring', 'Summer', 'Autumn'],
    geographicScope: 'Fruška Gora, Rtanj, Sokobanja & Golija',
    recommendationIds: ['73', '28', '53', '90', '111'],
    visitorTakeawayEn:
      'Because botanical harvests, blossom periods, and rural apiary openings shift gently with the seasons, timing shapes every visit. Whether you seek a quiet two-hour stop near Novi Sad or an unhurried retreat in the highlands, our Concierge can help align seasonal timing and local hosts.',
    visitorTakeawaySr:
      'Kako berba bilja, cvetanje livada i otvorenost seoskih pčelinjaka prate godišnja doba, pravi trenutak daje posebnu vrednost svakoj poseti. Bilo da planirate kratak predah nadomak Novog Sada ili višednevni boravak na planini, naš konsijerž pomaže da uskladite sezonu i lokalne domaćine.',
    visitorTakeawayZh:
      '山野草木的花期与乡村蜂场的接待节奏随季节更迭，选择合适的时节会让旅程格外动人。无论是诺维萨德近郊的静谧半日，还是高山林间的数日慢居，我们的礼宾团队皆可协助您衔接时令与在地主人。',
    journeyRationale: {
      '73': 'Historic monastic apothecaries preserving centuries-old herbal tinctures, wildflower honey, and traditional tea blends.',
      '28': 'The limestone pyramid of Mount Rtanj and Sokobanja, celebrated for wild endemic mountain tea and crisp highland air.',
      '53': 'Peaceful rural apiaries where visitors experience the natural aroma of active beehives and raw mountain honey traditions.',
      '90': 'Multi-day thermal and respiratory recovery stays set beneath Mount Rtanj in Sokobanja’s gentle mountain climate.',
      '111': 'Deeply forested Golija UNESCO Biosphere Reserve—quiet highland meadows, spruce woods, and unhurried village rhythm.',
    },
    translations: {
      en: {
        title: 'Wild Herbs & Mountain Honey',
        subtitle: 'Monastic herbal apothecaries, Rtanj mountain flora, apiary wellness, and highland forest air',
        introduction:
          'From monastic herbal apothecaries on the wooded slopes of Fruška Gora to the aromatic mountain savory of Rtanj, quiet rural apiaries, and the deep spruce forests of Golija, Serbia’s botanical and honey traditions still follow the rhythm of the seasons. Each place belongs to its own landscape and can be enjoyed on its own or woven into a slower journey through the countryside.',
        visitorTakeaway:
          'Because botanical harvests, blossom periods, and rural apiary openings shift gently with the seasons, timing shapes every visit. Whether you seek a quiet two-hour stop near Novi Sad or an unhurried retreat in the highlands, our Concierge can help align seasonal timing and local hosts.',
        estimatedDuration: '1–2 hours – Multi-day',
        estimatedBudget: '€20 – €240',
        recommendedSeasonLabel: 'May – October',
        geographicScope: 'Fruška Gora, Rtanj, Sokobanja & Golija',
        journeyRationale: {
          '73': 'Historic monastic apothecaries preserving centuries-old herbal tinctures, wildflower honey, and traditional tea blends.',
          '28': 'The limestone pyramid of Mount Rtanj and Sokobanja, celebrated for wild endemic mountain tea and crisp highland air.',
          '53': 'Peaceful rural apiaries where visitors experience the natural aroma of active beehives and raw mountain honey traditions.',
          '90': 'Multi-day thermal and respiratory recovery stays set beneath Mount Rtanj in Sokobanja’s gentle mountain climate.',
          '111': 'Deeply forested Golija UNESCO Biosphere Reserve—quiet highland meadows, spruce woods, and unhurried village rhythm.',
        },
      },
      sr: {
        title: 'Divlje bilje i planinski med',
        subtitle: 'Manastirske biljne apoteke, flora Rtnja, apiterapija i šumski vazduh planinskih predela',
        introduction:
          'Od manastirskih biljnih apoteka na padinama Fruške gore do mirisnog rtanjskog čaja, mirnih seoskih pčelinjaka i gustih četinarskih šuma Golije, biljarske i pčelarske tradicije Srbije i dalje prate ritam godišnjih doba. Svako od ovih mesta živi u sopstvenom predelu i lako se uklapa u sporiji boravak u prirodi.',
        visitorTakeaway:
          'Kako berba bilja, cvetanje livada i otvorenost seoskih pčelinjaka prate godišnja doba, pravi trenutak daje posebnu vrednost svakoj poseti. Bilo da planirate kratak predah nadomak Novog Sada ili višednevni boravak na planini, naš konsijerž pomaže da uskladite sezonu i lokalne domaćine.',
        estimatedDuration: '1–2 sata – Više dana',
        estimatedBudget: '€20 – €240',
        recommendedSeasonLabel: 'Maj – Oktobar',
        geographicScope: 'Fruška gora, Rtanj, Sokobanja i Golija',
        journeyRationale: {
          '73': 'Istorijske manastirske biljne apoteke koje čuvaju stare recepte za tinkture, manastirski med i lekovite čajeve.',
          '28': 'Krečnjačka piramida Rtnja i Sokobanja, poznati po endemskom rtanjskom čaju i čistom planinskom vazduhu.',
          '53': 'Mirni seoski pčelinjaci u kojima se doživljava prirodna aroma aktivnih košnica i tradicija sirovog meda.',
          '90': 'Višednevni programi respiratornog oporavka i biljne nege u blagoj planinskoj klimi Sokobanje podno Rtnja.',
          '111': 'Šumoviti UNESCO rezervat biosfere Golija — tihi planinski proplanci, četinarske šume i miran ritam sela.',
        },
      },
      hu: {
        title: 'Vadgyógynövények és hegyi méz',
        subtitle: 'Kolostori gyógynövénytárak, a Rtanj-hegy flórája, apiterápia és hegyvidéki erdei levegő',
        introduction:
          'A Fruška Gora kolostori gyógynövény-hagyományaitól a Rtanj illatos hegyi teáján és a csendes vidéki méhészeteken át a Golija bioszféra-rezervátum fenyveseiig Szerbia természeti és méhészeti kultúrája ma is az évszakok ritmusát követi.',
        visitorTakeaway:
          'Mivel a gyógynövények virágzása és a vidéki méhészetek nyitvatartása az évszakokhoz igazodik, a jól megválasztott időpont különleges értéket ad az utazásnak. Concierge csapatunk segít a szezonális ütemezés és a helyi házigazdák összehangolásában.',
        estimatedDuration: '1–2 óra – Több nap',
        estimatedBudget: '€20 – €240',
        recommendedSeasonLabel: 'Május – Október',
        geographicScope: 'Fruška Gora, Rtanj, Sokobanja és Golija',
        journeyRationale: {
          '73': 'Történelmi kolostori gyógynövénytárak évszázados tinktúrákkal, kolostori mézzel és gyógytea-keverékekkel.',
          '28': 'A Rtanj-hegy mészkőpiramisa és Sokobanja, az endemikus hegyi tea és a tiszta hegyvidéki levegő hazája.',
          '53': 'Békés vidéki méhészetek, ahol az aktív kaptárak természetes aromája és a nyers hegyi méz hagyománya vár.',
          '90': 'Többnapos légúti és gyógynövényes regeneráló tartózkodások Sokobanja enyhe hegyvidéki klímájában.',
          '111': 'A sűrű erdőkkel borított Golija UNESCO bioszféra-rezervátum — csendes magashegyi rétek és lassú falusi ritmus.',
        },
      },
      de: {
        title: 'Wildkräuter & Berghonig',
        subtitle: 'Klösterliche Kräuterapotheken, Rtanj-Bergflora, Bienenstockluft und Hochwald-Refugien',
        introduction:
          'Von klösterlichen Kräuterapotheken an den bewaldeten Hängen der Fruška Gora über den aromatischen wilden Bergtee am Rtanj und ruhige ländliche Imkereien bis in die tiefen Fichtenwälder der Golija folgen Serbiens Kräuter- und Honigtraditionen bis heute dem Rhythmus der Jahreszeiten. Jeder Ort ruht in seiner eigenen Landschaft und lässt sich einzeln oder als entschleunigte Naturreise erleben.',
        visitorTakeaway:
          'Da Blütezeiten, Kräuterernte und ländliche Imkereien sanft dem Jahreslauf folgen, prägt der richtige Zeitpunkt jedes Erlebnis. Ob ein ruhiger zweistündiger Abstecher nahe Novi Sad oder mehrere stille Tage im Gebirge — unser Concierge stimmt Saison und Gastgeber gerne auf Ihre Pläne ab.',
        estimatedDuration: '1–2 Stunden – Mehrtägig',
        estimatedBudget: '€20 – €240',
        recommendedSeasonLabel: 'Mai – Oktober',
        geographicScope: 'Fruška Gora, Rtanj, Sokobanja & Golija',
        journeyRationale: {
          '73': 'Historische Klosterapotheken, die jahrhundertealte Kräutertinkturen, Klosterhonig und traditionelle Teemischungen bewahren.',
          '28': 'Die markante Kalksteinpyramide des Rtanj und der Luftkurort Sokobanja — bekannt für endemischen Bergtee und klare Höhenluft.',
          '53': 'Ruhige ländliche Imkereien, in denen Reisende das natürliche Aroma aktiver Bienenstöcke und ursprüngliche Honigtradition erleben.',
          '90': 'Mehrtägige Kur- und Atemwegsaufenthalte im milden Bergklima von Sokobanja zu Füßen des Rtanj-Gebirges.',
          '111': 'Das tief bewaldete UNESCO-Biosphärenreservat Golija mit stillen Bergwiesen, Fichtenwäldern und entschleunigtem Dorfleben.',
        },
      },
      es: {
        title: 'Hierbas silvestres y miel de montaña',
        subtitle: 'Boticas herbales monásticas, flora del monte Rtanj, apiterapia y aire de alta montaña',
        introduction:
          'Desde las boticas herbales monásticas de Fruška Gora hasta el aromático té silvestre del monte Rtanj, los colmenares rurales y los bosques de abetos de Golija, la cultura botánica y apícola de Serbia sigue marcada por el pulso de las estaciones.',
        visitorTakeaway:
          'Dado que las floraciones, las cosechas silvestres y las visitas a colmenares varían según la estación, elegir bien el momento enriquece cada encuentro. Nuestro Concierge puede ayudarte a coordinar fechas de temporada y anfitriones locales.',
        estimatedDuration: '1–2 horas – Varios días',
        estimatedBudget: '€20 – €240',
        recommendedSeasonLabel: 'Mayo – Octubre',
        geographicScope: 'Fruška Gora, Rtanj, Sokobanja y Golija',
        journeyRationale: {
          '73': 'Boticas monásticas históricas que conservan tinturas herbales centenarias, miel de monasterio e infusiones tradicionales.',
          '28': 'La silueta caliza del monte Rtanj y Sokobanja, célebres por su té endémico de montaña y su aire limpio.',
          '53': 'Colmenares rurales tranquilos donde respirar el microclima natural de las colmenas y conocer la miel cruda serrana.',
          '90': 'Estancias de varios días dedicadas a la recuperación respiratoria y herbal en el clima suave de Sokobanja.',
          '111': 'La reserva de la biosfera de Golija: praderas silenciosas, bosques profundos de abetos y vida rural pausada.',
        },
      },
      ru: {
        title: 'Дикие травы и горный мёд',
        subtitle: 'Монастырские травяные аптеки, флора горы Ртань, апитерапия и горный воздух',
        introduction:
          'От монастырских травяных аптек на склонах Фрушка-Горы и ароматного горного чая с горы Ртань до тихих сельских пасек и хвойных лесов Голии — ботанические и пчеловодческие традиции Сербии до сих пор живут в ритме времён года.',
        visitorTakeaway:
          'Поскольку цветение лугов, сбор диких трав и работа сельских пасек зависят от сезона, удачно выбранное время делает визит особенно насыщенным. Консьерж поможет согласовать сезонность и встречи с местными хозяевами.',
        estimatedDuration: '1–2 часа – Несколько дней',
        estimatedBudget: '€20 – €240',
        recommendedSeasonLabel: 'Май – Октябрь',
        geographicScope: 'Фрушка-Гора, Ртань, Сокобаня и Голия',
        journeyRationale: {
          '73': 'Исторические монастырские аптеки, бережно хранящие многовековые травяные настойки, монастырский мёд и сборы.',
          '28': 'Известняковая пирамида горы Ртань и курорт Сокобаня, прославленные эндемичным горным чаем и чистым воздухом.',
          '53': 'Тихие сельские пасеки с природным микроклиматом живых ульев и традицией натурального горного мёда.',
          '90': 'Многодневные программы дыхательного восстановления и траволечения в мягком горном климате Сокобани.',
          '111': 'Биосферный заповедник ЮНЕСКО Голия — густые еловые леса, горные луга и неспешный уклад деревень.',
        },
      },
      zh: {
        title: '山野草本与高山蜂蜜',
        subtitle: '修道院草本药房、尔坦山野茶、蜂房疗愈与高山林地空气',
        introduction:
          '从弗鲁什卡山林间的修道院草本药房、尔坦山芬芳的高山野茶与静谧乡村蜂场，到戈利亚深邃的云杉林海，塞尔维亚的草木与采蜜传统依然遵循着四季节律。每一处风景都自成天地，既可单独造访，也适合融入一场从容的自然慢旅。',
        visitorTakeaway:
          '山野草木的花期与乡村蜂场的接待节奏随季节更迭，选择合适的时节会让旅程格外动人。无论是诺维萨德近郊的静谧半日，还是高山林间的数日慢居，我们的礼宾团队皆可协助您衔接时令与在地主人。',
        estimatedDuration: '1–2 小时 – 多日',
        estimatedBudget: '€20 – €240',
        recommendedSeasonLabel: '5 月 – 10 月',
        geographicScope: '弗鲁什卡山、尔坦山、索科巴尼亚与戈利亚',
        journeyRationale: {
          '73': '历史悠久的修道院草本药房，延续数百年草本酊剂、修道院蜂蜜与天然草药茶配方。',
          '28': '石灰岩金字塔般的尔坦山与索科巴尼亚，以特有高山野茶与清冽山谷空气著称。',
          '53': '静谧的乡村蜂场体验，呼吸活态蜂箱的天然芳香并走近原生态高山蜂蜜传统。',
          '90': '坐落于尔坦山麓索科巴尼亚温和山谷气候中的多日呼吸调理与草本疗愈之旅。',
          '111': '森林葱郁的戈利亚联合国生物圈保护区，拥有高山草甸、冷杉密林与宁静村落。',
        },
      },
    },
    isPublished: false,
  },
  {
    id: 'EC-008',
    countryCode: 'RS',
    slug: 'behind-closed-doors',
    pillarCodes: ['craft_table', 'roots'],
    presentationMode: 'curated_selection',
    sortOrder: 80,
    titleEn: 'Behind Closed Doors — Serbia’s Living Traditions',
    titleSr: 'Iza zatvorenih vrata — Žive tradicije Srbije',
    titleZh: '推开匠人之门 — 塞尔维亚的活态传统',
    subtitleEn: 'Working family ateliers, UNESCO-recognized crafts, and historic stone wine cellars across Serbia',
    subtitleSr: 'Porodični ateljei, zanati pod zaštitom UNESCO-a i kameni vinski podrumi širom Srbije',
    subtitleZh: '家族手作工坊、世界非遗工艺与石砌酒窖村落',
    introductionEn:
      'Some of Serbia’s most memorable encounters unfold inside working studios rather than museums: hand-wheel clay pottery in Zlakusa, upright kilim looms in Pirot, naïve art studios in Kovačica, tamburica lutherie in Sombor, silver filigree in Niš, and the hillside stone wine cellars of Rajac. Each atelier lives inside its own community and welcomes visitors into a living craft.',
    introductionSr:
      'Najautentičniji susreti u Srbiji često se odvijaju u živim radionicama, a ne u muzejima: grnčarija u Zlakusi, pirotski ćilimi, ateljei naivnog slikarstva u Kovačici, gradnja tambura u Somboru, niški filigran i kamene Rajačke pimnice. Svaka radionica živi u svom kraju i otvara vrata živom zanatu.',
    heroImage: '/src/assets/images/zlakusa_pottery_craft_1778841163739.webp',
    gallery: [
      '/src/assets/images/pirot_kilim_weaving_craft_1778847353764.webp',
      '/media/serbia-curated/rs_ec_008_gal2_rajacke_doorway_p2b.webp',
    ],
    category: EditorialCollectionCategory.SPECIAL_JOURNEY,
    estimatedDuration: '1.5 – 4 hours',
    estimatedBudget: '€20 – €60',
    recommendedSeason: ['Spring', 'Summer', 'Autumn', 'Winter'],
    geographicScope: 'Zlakusa, Pirot, Kovačica, Sombor, Niš & Rajac',
    recommendationIds: ['G-01', 'G-02', 'G-03', 'G-04', 'G-07', '132'],
    visitorTakeawayEn:
      'These are active family workshops and working cellars rather than staged showrooms, so every visit is shaped by the artisan’s own rhythm. Arranging times in advance ensures an unhurried, personal welcome.',
    visitorTakeawaySr:
      'Ovo su aktivne porodične radionice i živi vinski podrumi, a ne izložbeni prostori, pa svaka poseta prati ritam samih majstora. Pravovremeni dogovor donosi ličan i nenametljiv susret.',
    visitorTakeawayZh:
      '这些都是仍在日常运转的家族工坊与石砌酒窖，而非舞台化的陈列馆，每一次造访都与匠人真实的工作节奏相伴。提前预约能为您换来从容而真诚的面对面交流。',
    journeyRationale: {
      'G-01': 'UNESCO-inscribed hand-wheel clay and calcite pottery crafted in Zlakusa village workshops.',
      'G-02': 'Double-sided flat-woven wool kilims produced on traditional vertical looms in Pirot.',
      'G-03': 'Living naïve painting studios in the Slovak-heritage Banat town of Kovačica.',
      'G-04': 'Master luthier workshops shaping traditional acoustic tamburica instruments in Sombor.',
      'G-07': 'Delicate hand-twisted silver filigree craftsmanship maintained in Niš master ateliers.',
      '132': 'Historic hillside village of stone wine cellars in eastern Serbia, active since the 18th century.',
    },
    translations: {
      en: {
        title: 'Behind Closed Doors — Serbia’s Living Traditions',
        subtitle: 'Working family ateliers, UNESCO-recognized crafts, and historic stone wine cellars across Serbia',
        introduction:
          'Some of Serbia’s most memorable encounters unfold inside working studios rather than museums: hand-wheel clay pottery in Zlakusa, upright kilim looms in Pirot, naïve art studios in Kovačica, tamburica lutherie in Sombor, silver filigree in Niš, and the hillside stone wine cellars of Rajac. Each atelier lives inside its own community and welcomes visitors into a living craft.',
        visitorTakeaway:
          'These are active family workshops and working cellars rather than staged showrooms, so every visit is shaped by the artisan’s own rhythm. Arranging times in advance ensures an unhurried, personal welcome.',
        estimatedDuration: '1.5 – 4 hours',
        estimatedBudget: '€20 – €60',
        recommendedSeasonLabel: 'Year-round (Rajac: Spring – Autumn)',
        geographicScope: 'Zlakusa, Pirot, Kovačica, Sombor, Niš & Rajac',
        journeyRationale: {
          'G-01': 'UNESCO-inscribed hand-wheel clay and calcite pottery crafted in Zlakusa village workshops.',
          'G-02': 'Double-sided flat-woven wool kilims produced on traditional vertical looms in Pirot.',
          'G-03': 'Living naïve painting studios in the Slovak-heritage Banat town of Kovačica.',
          'G-04': 'Master luthier workshops shaping traditional acoustic tamburica instruments in Sombor.',
          'G-07': 'Delicate hand-twisted silver filigree craftsmanship maintained in Niš master ateliers.',
          '132': 'Historic hillside village of stone wine cellars in eastern Serbia, active since the 18th century.',
        },
      },
      sr: {
        title: 'Iza zatvorenih vrata — Žive tradicije Srbije',
        subtitle: 'Porodični ateljei, zanati pod zaštitom UNESCO-a i kameni vinski podrumi širom Srbije',
        introduction:
          'Najautentičniji susreti u Srbiji često se odvijaju u živim radionicama, a ne u muzejima: grnčarija u Zlakusi, pirotski ćilimi, ateljei naivnog slikarstva u Kovačici, gradnja tambura u Somboru, niški filigran i kamene Rajačke pimnice. Svaka radionica živi u svom kraju i otvara vrata živom zanatu.',
        visitorTakeaway:
          'Ovo su aktivne porodične radionice i živi vinski podrumi, a ne izložbeni prostori, pa svaka poseta prati ritam samih majstora. Pravovremeni dogovor donosi ličan i nenametljiv susret.',
        estimatedDuration: '1,5 – 4 sata',
        estimatedBudget: '€20 – €60',
        recommendedSeasonLabel: 'Cele godine (Rajac: proleće – jesen)',
        geographicScope: 'Zlakusa, Pirot, Kovačica, Sombor, Niš i Rajac',
        journeyRationale: {
          'G-01': 'Ručno rađena grnčarija od gline i kalcita u selu Zlakusa, upisana na UNESCO listu nematerijalnog nasleđa.',
          'G-02': 'Dvostrani vuneni pirotski ćilimi tkani ručno na tradicionalnim vertikalnim razbojima.',
          'G-03': 'Živi ateljei naivnog slikarstva u banatskoj Kovačici, prepoznatljivi po bogatim uljima na platnu.',
          'G-04': 'Majstorske radionice u Somboru u kojima se ručno grade tradicionalne vojvođanske tambure.',
          'G-07': 'Fini ručno upleteni srebrni filigran očuvan u majstorskim radionicama Niša.',
          '132': 'Istorijsko selo kamenih vinskih podruma u istočnoj Srbiji, živo još od 18. veka.',
        },
      },
      hu: {
        title: 'Zárt ajtók mögött — Szerbia élő hagyományai',
        subtitle: 'Működő családi műhelyek, UNESCO-örökségi kézművesség és kő borospincék',
        introduction:
          'Szerbia legemlékezetesebb találkozásai gyakran működő műhelyekben zajlanak: zlakusai fazekasság, piroti szőnyegszövés, kovačicai naiv festészet, zombori tamburakészítés, niši ezüstfiligrán és a rajaci kő borospincék. Minden műhely saját közösségében őrzi az élő mesterséget.',
        visitorTakeaway:
          'Ezek valódi, működő családi műhelyek és borospincék, nem kiállítótermek, ezért minden látogatás a mesterek mindennapi ritmusához igazodik. Az előzetes egyeztetés személyes, nyugodt fogadtatást biztosít.',
        estimatedDuration: '1,5 – 4 óra',
        estimatedBudget: '€20 – €60',
        recommendedSeasonLabel: 'Egész évben (Rajac: tavasz – ősz)',
        geographicScope: 'Zlakusa, Pirot, Kovačica, Zombor, Niš és Rajac',
        journeyRationale: {
          'G-01': 'UNESCO-védett kézi korongos agyag- és kalcitfazekasság Zlakusa falusi műhelyeiben.',
          'G-02': 'Kétoldalas, kézzel szőtt gyapjúkelimek hagyományos függőleges szövőszékeken Pirotban.',
          'G-03': 'Élő naiv festőműhelyek a bánáti szlovák hagyományairól ismert Kovačicában.',
          'G-04': 'Hangszerkészítő mesterműhelyek Zomborban, ahol kézzel készülnek a hagyományos tamburák.',
          'G-07': 'Finom, kézzel sodort ezüstfiligrán ötvösművészet niši mesterműhelyekben.',
          '132': 'A 18. század óta élő kelet-szerbiai kő borospince-falu alkonyati borkóstolókkal.',
        },
      },
      de: {
        title: 'Hinter verschlossenen Türen — Serbiens lebendige Traditionen',
        subtitle: 'Aktive Familienwerkstätten, UNESCO-Handwerk und historische Steinkeller',
        introduction:
          'Einige der eindrücklichsten Begegnungen Serbiens entstehen nicht in Museen, sondern in aktiven Werkstätten: Handtöpferei in Zlakusa, Kelimwebstühle in Pirot, Ateliers naiver Malerei in Kovačica, Tamburica-Instrumentenbau in Sombor, Silberfiligran in Niš und die historischen Steinkeller von Rajac. Jede Werkstatt verwurzelt ihr Handwerk tief in der eigenen Region.',
        visitorTakeaway:
          'Diese Orte sind echte Familienwerkstätten und arbeitende Weinkeller statt inszenierter Schauräume — jeder Besuch folgt dem Rhythmus der Meisterinnen und Meister. Eine rechtzeitige Abstimmung ermöglicht eine ruhige, persönliche Begegnung.',
        estimatedDuration: '1,5 – 4 Stunden',
        estimatedBudget: '€20 – €60',
        recommendedSeasonLabel: 'Ganzjährig (Rajac: Frühling – Herbst)',
        geographicScope: 'Zlakusa, Pirot, Kovačica, Sombor, Niš & Rajac',
        journeyRationale: {
          'G-01': 'UNESCO-geschützte Töpferei aus Ton und Kalzit auf Handscheiben in den Familienwerkstätten von Zlakusa.',
          'G-02': 'Beidseitig handgewebte Wollkelims an traditionellen stehenden Webstühlen in Pirot.',
          'G-03': 'Lebendige Ateliers slowakischer naiver Malerei im Banater Ort Kovačica.',
          'G-04': 'Meisterwerkstätten in Sombor, in denen traditionelle Tamburica-Saiteninstrumente von Hand entstehen.',
          'G-07': 'Feine, von Hand gedrehte Silberfiligrankunst in traditionsreichen Meisterateliers von Niš.',
          '132': 'Historisches Dorf aus Kalkstein-Weinkellern im Osten Serbiens, lebendig seit dem 18. Jahrhundert.',
        },
      },
      es: {
        title: 'Tras puertas cerradas — Tradiciones vivas de Serbia',
        subtitle: 'Talleres familiares activos, oficios reconocidos por la UNESCO y bodegas de piedra',
        introduction:
          'Algunos de los encuentros más memorables de Serbia ocurren en talleres activos más que en museos: cerámica de Zlakusa, telares de Pirot, pintura naíf en Kovačica, lutería de tamburica en Sombor, filigrana de plata en Niš y las bodegas de piedra de Rajac.',
        visitorTakeaway:
          'Se trata de talleres familiares y bodegas en pleno funcionamiento, no de salas montadas para turistas, por lo que cada visita sigue el pulso del artesano. Coordinar con antelación garantiza una acogida cercana y sin prisas.',
        estimatedDuration: '1,5 – 4 horas',
        estimatedBudget: '€20 – €60',
        recommendedSeasonLabel: 'Todo el año (Rajac: primavera – otoño)',
        geographicScope: 'Zlakusa, Pirot, Kovačica, Sombor, Niš y Rajac',
        journeyRationale: {
          'G-01': 'Alfarería manual de arcilla y calcita en Zlakusa, reconocida por la UNESCO como patrimonio vivo.',
          'G-02': 'Kilims de lana tejidos a mano por ambas caras en telares verticales tradicionales de Pirot.',
          'G-03': 'Estudios vivos de pintura naíf en Kovačica, corazón artístico de herencia eslovaca en el Banato.',
          'G-04': 'Talleres de maestros lutieres en Sombor dedicados a construir a mano instrumentos de tamburica.',
          'G-07': 'Delicada filigrana de plata trabajada a mano en talleres maestros de Niš.',
          '132': 'Histórica aldea de bodegas excavadas en piedra caliza en el este de Serbia, activa desde el siglo XVIII.',
        },
      },
      ru: {
        title: 'За закрытыми дверями — Живые традиции Сербии',
        subtitle: 'Действующие семейные мастерские, ремёсла ЮНЕСКО и каменные винные погреба',
        introduction:
          'Самые запоминающиеся встречи в Сербии происходят не в музеях, а в действующих мастерских: гончарное дело Злакусы, пиротские килимы, наивная живопись Ковачицы, изготовление тамбуриц в Сомборе, серебряная филигрань Ниша и каменные погреба Раяца.',
        visitorTakeaway:
          'Это живые семейные мастерские и действующие погреба, а не выставочные залы, поэтому каждый визит следует ритму самих мастеров. Предварительное согласование подарит личный и неспешный приём.',
        estimatedDuration: '1,5 – 4 часа',
        estimatedBudget: '€20 – €60',
        recommendedSeasonLabel: 'Круглый год (Раяц: весна – осень)',
        geographicScope: 'Злакуса, Пирот, Ковачица, Сомбор, Ниш и Раяц',
        journeyRationale: {
          'G-01': 'Гончарное искусство Злакусы из глины и кальцита на ручном круге, включённое в список ЮНЕСКО.',
          'G-02': 'Двусторонние шерстяные пиротские килимы ручного ткачества на вертикальных станках.',
          'G-03': 'Действующие мастерские наивной живописи в Ковачице — центре словацкой традиции Баната.',
          'G-04': 'Мастерские лютьеров в Сомборе, где вручную создают традиционные струнные тамбурицы.',
          'G-07': 'Тончайшая ручная серебряная филигрань, сохраняемая в мастерских Ниша.',
          '132': 'Историческая деревня каменных винных погребов на востоке Сербии, живая с XVIII века.',
        },
      },
      zh: {
        title: '推开匠人之门 — 塞尔维亚的活态传统',
        subtitle: '家族手作工坊、世界非遗工艺与石砌酒窖村落',
        introduction:
          '塞尔维亚最难忘的文化相遇往往藏在仍在运转的匠人工坊里：兹拉库萨手工制陶、皮罗特竖机挂毯、科瓦契察素人画坊、松博尔坦布里察制琴、尼什银丝工艺与拉亚茨石砌酒窖村。每一处工坊都扎根于本土生活，向访客敞开活态传统之门。',
        visitorTakeaway:
          '这些都是仍在日常运转的家族工坊与石砌酒窖，而非舞台化的陈列馆，每一次造访都与匠人真实的工作节奏相伴。提前预约能为您换来从容而真诚的面对面交流。',
        estimatedDuration: '1.5 – 4 小时',
        estimatedBudget: '€20 – €60',
        recommendedSeasonLabel: '全年皆宜（拉亚茨推荐春秋）',
        geographicScope: '兹拉库萨、皮罗特、科瓦契察、松博尔、尼什与拉亚茨',
        journeyRationale: {
          'G-01': '兹拉库萨村落工坊中延续的世界非遗手工陶土与方解石拉坯工艺。',
          'G-02': '皮罗特传统竖式织机上手工织就的正反同纹羊毛基里姆挂毯。',
          'G-03': '巴纳特斯洛伐克文化小镇科瓦契察仍在创作中的素人画派家庭工作室。',
          'G-04': '松博尔制琴大师工坊，手工雕琢伏伊伏丁那传统拨弦乐器坦布里察。',
          'G-07': '尼什大师工坊中代代相传的精巧手工银丝花丝工艺。',
          '132': '始建于18世纪、至今仍在酿酒的塞尔维亚东部山坡石砌酒窖村落。',
        },
      },
    },
    isPublished: false,
  },
  {
    id: 'EC-009',
    countryCode: 'RS',
    slug: 'wild-waters',
    pillarCodes: ['nature_wellbeing', 'craft_table'],
    presentationMode: 'curated_selection',
    sortOrder: 90,
    titleEn: 'Wild Waters — Serbia’s Fishing Heritage',
    titleSr: 'Divlje vode — Ribolovačko nasleđe Srbije',
    titleZh: '野水之韵 — 塞尔维亚垂钓与河流遗产',
    subtitleEn: 'Emerald karst rivers, Danube gorges, conservation stewardship, riverside lodges, and local fish tables',
    subtitleSr: 'Smaragdne kraške reke, dunavska klisura, očuvanje voda, rečni konaci i lokalna riblja trpeza',
    subtitleZh: '翡翠喀斯特清流、多瑙河铁门峡谷、生态护渔、河畔旅宿与地道河鲜风味',
    introductionEn:
      'From the cold, crystal-clear karst canyon of the Gradac River—Serbia’s benchmark strict catch-and-release wild trout stream—to the emerald sweep of the Drina, the dramatic Danube corridor of Đerdap National Park, and the quiet Pannonian backwaters of Carska Bara, Serbia’s waters carry a deep heritage of river stewardship and angling craft. Public fishery managers and sport fishing associations oversee statutory permits, fish-stock conservation, and river-bailiff patrols, while riverside lodges and traditional taverns welcome travelers with slow-simmered fish stews (riblja čorba) and unhurried countryside hospitality.',
    introductionSr:
      'Od hladnog, kristalno bistrog kraškog kanjona reke Gradac — uzora strogog „uhvati i pusti“ očuvanja divlje pastrmke u Srbiji — preko smaragdne Drine i dunavskog toka kroz Nacionalni park Đerdap do mirnih panonskih mrtvaja Carske bare, vode Srbije nose bogato nasleđe rečne kulture i sportskog ribolova. Javni upravljači ribarskih područja i ribolovački savezi brinu o zakonskim dozvolama, poribljavanju i ribočuvarskoj službi, dok rečni konaci i čarde dočekuju goste uz domaću riblju čorbu i mirno gostoprimstvo.',
    introductionZh:
      '从塞尔维亚野生鳟鱼严格钓获放流典范——清冽澄澈的格拉达茨喀斯特峡谷河，到翡翠般蜿蜒的德里纳河、多瑙河铁门国家公园的恢弘河谷，再到静谧的查尔斯卡巴拉潘诺尼亚湿地，塞尔维亚的江河承载着深厚的垂钓传统与水系守护文化。公共渔业管理机构与垂钓协会负责法定许可、鱼类增殖与巡河保护，而河畔木屋旅宿与传统酒馆则以慢炖河鲜鱼汤和从容乡野款待迎接远道而来的旅人。',
    heroImage: '/media/serbia-curated/rs_ec_009_hero_nature_trails.webp',
    gallery: [
      '/media/serbia-curated/rs_ec_009_gal1_banjska_stena_p2b.webp',
      '/src/assets/images/djerdap_gorge_danube_1778842863362.webp',
    ],
    category: EditorialCollectionCategory.NATURE_TRAILS,
    estimatedDuration: 'Half day – 3 days',
    estimatedBudget: '€20 – €300 (indicative stay/visit; statutory permits separate)',
    recommendedSeason: ['Spring', 'Summer', 'Autumn'],
    visitorProfile: [
      'Conservation-Minded Anglers',
      'River & Wetland Nature Travelers',
      'Countryside Gastronomy Enthusiasts',
    ],
    geographicScope: 'Gradac Gorge, Drina River Valley, Đerdap Gorge & Carska Bara',
    recommendationIds: ['108', '76', '157', '18', '62'],
    visitorTakeawayEn:
      'Practical note: recreational fishing in Serbia requires a statutory daily, multi-day, or annual license issued by the authorized manager of each fishery area (such as JP Srbijašume, Vode Vojvodine, or national park authorities), and seasonal closed periods, size limits, and barbless catch-and-release rules apply on protected salmonid rivers. Even without casting a line, every stop rewards visitors with clear-water canyon walks, riverside lodging, and authentic regional fish cuisine. Our Concierge can assist with regional hospitality and check whether specialist local guides are currently available.',
    visitorTakeawaySr:
      'Praktična napomena: rekreativni ribolov u Srbiji zahteva zakonsku dnevnu, višednevnu ili godišnju dozvolu koju izdaje ovlašćeni upravljač ribarskog područja (kao što su JP Srbijašume, Vode Vojvodine ili nacionalni parkovi), uz poštovanje lovostaja, minimalnih mera i režima „uhvati i pusti“ na zaštićenim salmonidnim rekama. I bez ribolova, svaka stanica pruža šetnje kraj bistrih reka, boravak u rečnim konacima i autentičnu riblju gastronomiju. Naš konsijerž može pomoći oko smeštaja i proveriti da li su specijalizovani lokalni vodiči trenutno dostupni.',
    visitorTakeawayZh:
      '实用提示：在塞尔维亚进行休闲垂钓须向各水域法定管理机构（如塞尔维亚国家林业局、伏伊伏丁那水利局或国家公园管理处）办理日票、多日票或年票许可，并严格遵守禁渔期、体长限制以及野生鳟鱼河段的无倒刺钩钓获放流规定。即使不垂钓，沿途每一站皆可收获清流峡谷徒步、河畔木屋住宿与地道河鲜美食；我们的礼宾团队可协助安排乡野住宿，并核实当前是否有专业本地向导可供预约。',
    journeyRationale: {
      '108': 'Protected karst canyon of the Gradac River near Valjevo—Serbia’s benchmark strict catch-and-release wild brown trout stream with pure spring water and quiet riverside trails.',
      '76': 'Emerald Drina River valley, renowned across Europe for huchen (Danube salmon), grayling, and timber riverside lodges framed by forested slopes.',
      '157': 'Traditional riverside hospitality and ethno-village lodging on the banks of the Drina, pairing unhurried accommodation with local fish stews and countryside dishes.',
      '18': 'Danube Iron Gates inside Đerdap National Park—historic migratory sturgeon corridor and big-water habitat for Danube wels catfish and zander, complemented by river gastronomy.',
      '62': 'Pannonian wetland reserve of Carska Bara in Banat—quiet oxbow waters, ecological stewardship, birdlife observation, and traditional Vojvodina riverside dining.',
    },
    translations: {
      en: {
        title: 'Wild Waters — Serbia’s Fishing Heritage',
        subtitle: 'Emerald karst rivers, Danube gorges, conservation stewardship, riverside lodges, and local fish tables',
        introduction:
          'From the cold, crystal-clear karst canyon of the Gradac River—Serbia’s benchmark strict catch-and-release wild trout stream—to the emerald sweep of the Drina, the dramatic Danube corridor of Đerdap National Park, and the quiet Pannonian backwaters of Carska Bara, Serbia’s waters carry a deep heritage of river stewardship and angling craft. Public fishery managers and sport fishing associations oversee statutory permits, fish-stock conservation, and river-bailiff patrols, while riverside lodges and traditional taverns welcome travelers with slow-simmered fish stews (riblja čorba) and unhurried countryside hospitality.',
        visitorTakeaway:
          'Practical note: recreational fishing in Serbia requires a statutory daily, multi-day, or annual license issued by the authorized manager of each fishery area (such as JP Srbijašume, Vode Vojvodine, or national park authorities), and seasonal closed periods, size limits, and barbless catch-and-release rules apply on protected salmonid rivers. Even without casting a line, every stop rewards visitors with clear-water canyon walks, riverside lodging, and authentic regional fish cuisine. Our Concierge can assist with regional hospitality and check whether specialist local guides are currently available.',
        estimatedDuration: 'Half day – 3 days',
        estimatedBudget: '€20 – €300 (indicative stay/visit; statutory permits separate)',
        recommendedSeasonLabel: 'April – October',
        geographicScope: 'Gradac Gorge, Drina River Valley, Đerdap Gorge & Carska Bara',
        journeyRationale: {
          '108': 'Protected karst canyon of the Gradac River near Valjevo—Serbia’s benchmark strict catch-and-release wild brown trout stream with pure spring water and quiet riverside trails.',
          '76': 'Emerald Drina River valley, renowned across Europe for huchen (Danube salmon), grayling, and timber riverside lodges framed by forested slopes.',
          '157': 'Traditional riverside hospitality and ethno-village lodging on the banks of the Drina, pairing unhurried accommodation with local fish stews and countryside dishes.',
          '18': 'Danube Iron Gates inside Đerdap National Park—historic migratory sturgeon corridor and big-water habitat for Danube wels catfish and zander, complemented by river gastronomy.',
          '62': 'Pannonian wetland reserve of Carska Bara in Banat—quiet oxbow waters, ecological stewardship, birdlife observation, and traditional Vojvodina riverside dining.',
        },
      },
      sr: {
        title: 'Divlje vode — Ribolovačko nasleđe Srbije',
        subtitle: 'Smaragdne kraške reke, dunavska klisura, očuvanje voda, rečni konaci i lokalna riblja trpeza',
        introduction:
          'Od hladnog, kristalno bistrog kraškog kanjona reke Gradac — uzora strogog „uhvati i pusti“ očuvanja divlje pastrmke u Srbiji — preko smaragdne Drine i dunavskog toka kroz Nacionalni park Đerdap do mirnih panonskih mrtvaja Carske bare, vode Srbije nose bogato nasleđe rečne kulture i sportskog ribolova. Javni upravljači ribarskih područja i ribolovački savezi brinu o zakonskim dozvolama, poribljavanju i ribočuvarskoj službi, dok rečni konaci i čarde dočekuju goste uz domaću riblju čorbu i mirno gostoprimstvo.',
        visitorTakeaway:
          'Praktična napomena: rekreativni ribolov u Srbiji zahteva zakonsku dnevnu, višednevnu ili godišnju dozvolu koju izdaje ovlašćeni upravljač ribarskog područja (kao što su JP Srbijašume, Vode Vojvodine ili nacionalni parkovi), uz poštovanje lovostaja, minimalnih mera i režima „uhvati i pusti“ na zaštićenim salmonidnim rekama. I bez ribolova, svaka stanica pruža šetnje kraj bistrih reka, boravak u rečnim konacima i autentičnu riblju gastronomiju. Naš konsijerž može pomoći oko smeštaja i proveriti da li su specijalizovani lokalni vodiči trenutno dostupni.',
        estimatedDuration: 'Pola dana – 3 dana',
        estimatedBudget: '€20 – €300 (okvirno za boravak/posetu; zakonske dozvole posebno)',
        recommendedSeasonLabel: 'April – Oktobar',
        geographicScope: 'Klisura Gradca, dolina Drine, Đerdapska klisura i Carska bara',
        journeyRationale: {
          '108': 'Zaštićeni kraški kanjon reke Gradac kod Valjeva — uzor strogog „uhvati i pusti“ očuvanja divlje potočne pastrmke, sa hladnom izvorskom vodom i tihim stazama.',
          '76': 'Smaragdna dolina Drine, poznata širom Evrope po mladici, lipljenu i drvenim rečnim konacima okruženim šumovitim padinama.',
          '157': 'Tradicionalno rečno gostoprimstvo i etno-smeštaj na samoj obali Drine, gde se miran odmor spaja sa ribljom čorbom i domaćom kuhinjom.',
          '18': 'Dunavska Đerdapska klisura u Nacionalnom parku Đerdap — istorijski put jesetri i veliko stanište dunavskog soma i smuđa uz lokalnu rečnu gastronomiju.',
          '62': 'Panonski rezervat Carska bara u Banatu — mirne mrtvaje, očuvanje vlažnih staništa, posmatranje ptica i tradicionalna vojvođanska čarda.',
        },
      },
      hu: {
        title: 'Vad vizek — Szerbia horgászati öröksége',
        subtitle: 'Smaragdzöld karsztfolyók, a Duna-szoros, vízi természetvédelem, folyóparti vendégházak és halételek',
        introduction:
          'A Valjevo melletti Gradac folyó kristálytiszta karsztkanyonjától — Szerbia szigorú „fogd meg és engedd vissza” sebespisztráng-mintavizétől — a smaragdzöld Drinán és a Đerdap Nemzeti Park hatalmas Duna-szorosán át a bánáti Carska Bara csendes holtágaiig Szerbia vizei gazdag folyómenti örökséget hordoznak. Az állami halászati kezelők és horgászszövetségek felügyelik a törvényes engedélyeket, a halállomány védelmét és a halőri szolgálatot, míg a part menti vendégházak és csárdák lassan főzött halászlével és vidéki vendégszeretettel várják az utazókat.',
        visitorTakeaway:
          'Gyakorlati tudnivaló: a sporthorgászathoz Szerbiában az adott vízterület hivatalos kezelője (például a Srbijašume, a Vode Vojvodine vagy a nemzeti parkok) által kiadott napi, többnapos vagy éves állami engedély szükséges, a védett pisztrángos folyókon pedig tilalmi idők, méretkorlátok és szakáll nélküli horoggal történő visszaengedés érvényesek. Horgászat nélkül is minden állomás tiszta vizű kanyonsétát, folyóparti szállást és hiteles helyi halgasztronómiát nyújt.',
        estimatedDuration: 'Fél nap – 3 nap',
        estimatedBudget: '€20 – €300 (tájékoztató szállás/látogatás; az állami engedélyek külön)',
        recommendedSeasonLabel: 'Április – Október',
        geographicScope: 'Gradac-kanyon, Drina-völgy, Đerdap-szoros és Carska Bara',
        journeyRationale: {
          '108': 'A Valjevo melletti védett Gradac karsztkanyon — Szerbia legismertebb szigorú catch-and-release sebespisztrángos patakja, kristálytiszta forrásvízzel.',
          '76': 'A smaragdzöld Drina völgye, amely Európa-szerte híres galócájáról, pénzes pérjéről és erdős part menti faházairól.',
          '157': 'Hagyományos folyóparti vendégszeretet és etno-szállás közvetlenül a Drina partján, helyi halászlével és házias konyhával.',
          '18': 'A Duna Vaskapu-szorosa a Đerdap Nemzeti Parkban — történelmi tokhal-vándorlási útvonal, valamint a dunai harcsa és süllő nagyvizes élőhelye.',
          '62': 'A bánáti Carska Bara vizes élőhely-rezervátum — csendes holtágak, természetvédelem, madármegfigyelés és hagyományos vajdasági halcsárda.',
        },
      },
      de: {
        title: 'Wilde Wasser — Serbiens Fischereierbe',
        subtitle: 'Smaragdgrüne Karstflüsse, Donauschlucht, Gewässerschutz, Flusslodges und regionale Fischküche',
        introduction:
          'Vom klaren, kühlen Karstcanyon des Gradac — Serbiens Vorbild für streng geschütztes Catch-and-Release-Fliegenfischen auf wilde Bachforellen — über die smaragdgrüne Drina und das Eiserne Tor im Nationalpark Đerdap bis zu den stillen pannonischen Altarmen von Carska Bara bewahren Serbiens Gewässer eine tiefe Kultur der Flusshege. Öffentliche Gewässerbewirtschafter und Sportfischerverbände überwachen gesetzliche Erlaubnisscheine, Fischbesatz und Fischereiaufsicht, während Flusslodges und traditionelle Čardas mit langsam gekochter Fischsuppe (Riblja čorba) und ruhiger Gastfreundschaft empfangen.',
        visitorTakeaway:
          'Praktischer Hinweis: Für das Freizeitangeln in Serbien ist eine gesetzliche Tages-, Mehrtages- oder Jahreslizenz des jeweiligen autorisierten Gewässerbewirtschafters (z. B. JP Srbijašume, Vode Vojvodine oder Nationalparkverwaltungen) erforderlich; in geschützten Salmonidengewässern gelten Schonzeiten, Mindestmaße und schonhakenbasierte Catch-and-Release-Regeln. Auch ohne Angelrute belohnt jede Station mit klaren Canyonwegen, Flussunterkünften und authentischer regionaler Fischküche.',
        estimatedDuration: 'Halbtag – 3 Tage',
        estimatedBudget: '€20 – €300 (Richtwert Aufenthalt/Besuch; gesetzliche Lizenzen separat)',
        recommendedSeasonLabel: 'April – Oktober',
        geographicScope: 'Gradac-Schlucht, Drina-Tal, Đerdap-Schlucht & Carska Bara',
        journeyRationale: {
          '108': 'Geschützte Karstschlucht des Gradac bei Valjevo — Serbiens Maßstab für strenges Catch-and-Release-Wildforellengewässer mit kristallklarem Quellwasser.',
          '76': 'Smaragdgrünes Drina-Tal, europaweit bekannt für Huchen (Donaulachs), Äschen und hölzerne Flusslodges zwischen bewaldeten Hängen.',
          '157': 'Traditionelle Flussgastfreundschaft und Ethno-Unterkünfte direkt am Ufer der Drina, verbunden mit regionaler Fischsuppe und Landküche.',
          '18': 'Das Eiserne Tor der Donau im Nationalpark Đerdap — historischer Wanderkorridor der Störe sowie Großgewässer für Donauwels und Zander.',
          '62': 'Pannonisches Feuchtgebietsreservat Carska Bara im Banat — ruhige Altarme, ökologische Pflege, Vogelbeobachtung und traditionelle Vojvodina-Fischküche.',
        },
      },
      es: {
        title: 'Aguas Bravas — El legado pesquero de Serbia',
        subtitle: 'Ríos kársticos esmeralda, gargantas del Danubio, conservación fluvial, cabañas ribereñas y cocina de río',
        introduction:
          'Desde el frío y cristalino cañón kárstico del río Gradac —referente en Serbia de la pesca sin muerte estricta de trucha salvaje— hasta el curso esmeralda del Drina, las Puertas de Hierro en el Parque Nacional Đerdap y los tranquilos meandros panónicos de Carska Bara, las aguas serbias guardan una profunda cultura de cuidado fluvial. Gestores públicos de pesca y federaciones deportivas regulan las licencias oficiales, la repoblación y la vigilancia de los cauces, mientras alojamientos ribereños y tabernas tradicionales ofrecen sopas de pescado a fuego lento (riblja čorba) y hospitalidad rural pausada.',
        visitorTakeaway:
          'Nota práctica: la pesca recreativa en Serbia exige licencia oficial diaria, de varios días o anual expedida por el gestor autorizado de cada zona pesquera (como JP Srbijašume, Vode Vojvodine o parques nacionales), respetando vedas estacionales, tallas mínimas y normas de captura y suelta sin muerte en ríos salmónidos protegidos. Incluso sin pescar, cada parada ofrece senderos junto a aguas limpias, hospedaje ribereño y gastronomía fluvial auténtica.',
        estimatedDuration: 'Medio día – 3 días',
        estimatedBudget: '€20 – €300 (estancia/visita orientativa; licencias oficiales aparte)',
        recommendedSeasonLabel: 'Abril – Octubre',
        geographicScope: 'Cañón del Gradac, valle del Drina, garganta de Đerdap y Carska Bara',
        journeyRationale: {
          '108': 'Cañón kárstico protegido del río Gradac junto a Valjevo: referente serbio de captura y suelta estricta para trucha común salvaje en aguas de manantial.',
          '76': 'Valle esmeralda del río Drina, célebre en Europa por el salmón del Danubio (hucho), el tímalo y las cabañas de madera junto a la orilla.',
          '157': 'Hospitalidad ribereña tradicional y alojamiento rural a orillas del Drina, combinando descanso pausado con guisos de pescado y cocina regional.',
          '18': 'Las Puertas de Hierro del Danubio en el Parque Nacional Đerdap: corredor histórico del esturión y gran hábitat de siluro y lucioperca con cocina danubiana.',
          '62': 'Reserva de humedales de Carska Bara en el Banato: aguas serenas de meandro, conservación ecológica, avistamiento de aves y mesa tradicional de Voivodina.',
        },
      },
      ru: {
        title: 'Дикие воды — Рыболовное наследие Сербии',
        subtitle: 'Изумрудные карстовые реки, ущелье Дуная, охрана водоёмов, речные дома и местная рыбная кухня',
        introduction:
          'От прохладного кристально чистого карстового каньона реки Градац — эталона строгого бережного режима «поймал — отпустил» для дикой форели в Сербии — через изумрудную Дрину и величественное Джердапское ущелье Дуная к тихим паннонским старицам Царска-Бары: реки Сербии бережно хранят культуру водоохранного рыболовства. Государственные управляющие рыболовными угодьями и федерации контролируют официальные лицензии, зарыбление и охрану рек, а прибрежные усадьбы и чарды встречают гостей ароматной ухой (рибля чорба) и спокойным деревенским гостеприимством.',
        visitorTakeaway:
          'Практическая заметка: любительская рыбалка в Сербии требует официальной суточной, многодневной или годовой лицензии от уполномоченного управляющего конкретным водоёмом (например, JP Srbijašume, Vode Vojvodine или национальных парков), а на охраняемых форелевых реках действуют сезонные запреты, ограничения по размеру и безбородые крючки в режиме «поймал — отпустил». Даже без удочки каждая точка дарит прогулки у чистой воды, речные усадьбы и подлинную рыбную кухню.',
        estimatedDuration: 'Полдня – 3 дня',
        estimatedBudget: '€20 – €300 (ориентировочно за визит/проживание; лицензии отдельно)',
        recommendedSeasonLabel: 'Апрель – Октябрь',
        geographicScope: 'Каньон Градаца, долина Дрины, ущелье Джердап и Царска-Бара',
        journeyRationale: {
          '108': 'Охраняемый карстовый каньон реки Градац близ Валева — эталонная форелевая река Сербии со строгим режимом «поймал — отпустил» и родниковой водой.',
          '76': 'Изумрудная долина Дрины, известная в Европе дунайским лососем (младицей), хариусом и уютными деревянными домами у воды.',
          '157': 'Традиционное прибрежное гостеприимство и этно-комплекс прямо на берегу Дрины с неспешным отдыхом и домашней рыбной ухой.',
          '18': 'Железные ворота Дуная в национальном парке Джердап — исторический путь осетровых и богатые воды дунайского сома и судака.',
          '62': 'Паннонский водно-болотный заповедник Царска-Бара в Банате — тихие старицы, охрана природы, наблюдение за птицами и традиционная воеводинская чарда.',
        },
      },
      zh: {
        title: '野水之韵 — 塞尔维亚垂钓与河流遗产',
        subtitle: '翡翠喀斯特清流、多瑙河铁门峡谷、生态护渔、河畔旅宿与地道河鲜风味',
        introduction:
          '从塞尔维亚野生鳟鱼严格钓获放流典范——清冽澄澈的格拉达茨喀斯特峡谷河，到翡翠般蜿蜒的德里纳河、多瑙河铁门国家公园的恢弘河谷，再到静谧的查尔斯卡巴拉潘诺尼亚湿地，塞尔维亚的江河承载着深厚的垂钓传统与水系守护文化。公共渔业管理机构与垂钓协会负责法定许可、鱼类增殖与巡河保护，而河畔木屋旅宿与传统酒馆则以慢炖河鲜鱼汤和从容乡野款待迎接远道而来的旅人。',
        visitorTakeaway:
          '实用提示：在塞尔维亚进行休闲垂钓须向各水域法定管理机构（如塞尔维亚国家林业局、伏伊伏丁那水利局或国家公园管理处）办理日票、多日票或年票许可，并严格遵守禁渔期、体长限制以及野生鳟鱼河段的无倒刺钩钓获放流规定。即使不垂钓，沿途每一站皆可收获清流峡谷徒步、河畔木屋住宿与地道河鲜美食；我们的礼宾团队可协助安排乡野住宿，并核实当前是否有专业本地向导可供预约。',
        estimatedDuration: '半日 – 3 天',
        estimatedBudget: '€20 – €300（参考住宿与游览范围；法定垂钓许可另计）',
        recommendedSeasonLabel: '4 月 – 10 月',
        geographicScope: '格拉达茨峡谷、德里纳河谷、多瑙河铁门峡谷与查尔斯卡巴拉',
        journeyRationale: {
          '108': '瓦列沃近郊受保护的格拉达茨喀斯特峡谷——塞尔维亚野生褐鳟严格钓获放流标杆溪流，泉水清冽且步道静谧。',
          '76': '翡翠色德里纳河谷，以哲罗鲑（多瑙河鲑）、茴鱼及林荫木质河畔旅宿享誉欧洲。',
          '157': '坐落于德里纳河畔的传统乡野民俗驿站，将从容河岸住宿与慢炖河鲜鱼汤、山谷风味融为一体。',
          '18': '多瑙河铁门国家公园壮阔河谷——历史上的黑海鲟鱼洄游通道，也是多瑙河大鲶鱼与梭鲈的经典大水域栖息地。',
          '62': '巴纳特地区的查尔斯卡巴拉潘诺尼亚湿地保护区——静谧牛轭湖水道、生态护育、观鸟体验与传统伏伊伏丁那河鲜酒馆。',
        },
      },
    },
    isPublished: false,
  },
  {
    id: 'EC-010',
    countryCode: 'RS',
    slug: 'forest-traditions',
    pillarCodes: ['nature_wellbeing', 'craft_table'],
    presentationMode: 'curated_selection',
    sortOrder: 100,
    titleEn: 'Forest Traditions — Serbia’s Hunting Heritage',
    titleSr: 'Šumske tradicije — Lovačko nasleđe Srbije',
    titleZh: '林莽遗风 — 塞尔维亚森林与狩猎文化遗产',
    subtitleEn: 'Historic woodland stewardship, conservation reserves, countryside lodges, game gastronomy, and quiet highland hospitality',
    subtitleSr: 'Istorijsko šumarstvo, rezervati divljači, lovački konaci, gastronomija divljači i mirno planinsko gostoprimstvo',
    subtitleZh: '百年林地生态守护、自然保护区、乡野森林木屋、传统野味餐桌与山地款待',
    introductionEn:
      'Long before modern eco-tourism, Serbia’s historic forestry and wildlife stewardship laid the foundations for many of the country’s treasured nature reserves—from Obedska Bara, protected since 1874 along the Sava floodplains, and the steppe-woodland dunes of Deliblato Sands cared for by Vojvodinašume, to the deep spruce-and-beech massifs of Tara and Stara Planina stewarded by Srbijašume. This collection explores that living woodland heritage through conservation landscapes, traditional forest lodges and ethno-villages, seasonal slow-cooked game and forest-mushroom gastronomy, Fruška Gora wines, and unhurried rural stays.',
    introductionSr:
      'Mnogo pre savremenog eko-turizma, istorijsko šumarstvo i briga o divljači postavili su temelje brojnih prirodnih rezervata Srbije — od Obedske bare, zaštićene još 1874. godine u savskim ritovima, i peščarskih staništa Deliblatske peščare pod staranjem Vojvodinašuma, do dubokih šuma Tare i Stare planine kojima upravljaju Srbijašume. Ova kolekcija predstavlja živo šumsko nasleđe kroz očuvane predele, tradicionalne lovačke konake i etno-sela, sezonsku kuhinju od divljači i šumskih pečuraka, fruškogorska vina i miran boravak u prirodi.',
    introductionZh:
      '早在现代生态旅行兴起之前，塞尔维亚悠久的林业管理与野生动物护育传统便奠定了诸多珍贵自然保护区的基石——从 1874 年起受保护的萨瓦河湿地奥贝德斯卡巴拉、由伏伊伏丁那林业局悉心修复的代利布拉托沙丘草原林地，到由塞尔维亚国家林业局守护的塔拉山与老山深林。本合集聚焦生态保育地貌、传统林间木屋与民俗山庄、时令慢炖乡野风味、弗鲁什卡戈拉葡萄酒与从容乡村旅居，带您读懂这片森林绵延至今的在地文化。',
    heroImage: '/src/assets/images/tara_national_park_forest_1778843961956.webp',
    gallery: [
      '/media/serbia-curated/rs_ec_010_gal1_zagajicka_hills_p2c_cb.webp',
      '/src/assets/images/stara_planina_landscape_1778843454764.webp',
    ],
    category: EditorialCollectionCategory.NATURE_TRAILS,
    estimatedDuration: 'Half day – 3 days',
    estimatedBudget: 'Free – €300 (indicative stay/visit; regulated wildlife activities separate)',
    recommendedSeason: ['Spring', 'Autumn', 'Winter'],
    visitorProfile: [
      'Forest & Wildlife Conservation Travelers',
      'Countryside Lodge & Heritage Guests',
      'Regional Gastronomy & Wine Enthusiasts',
    ],
    geographicScope: 'Obedska Bara, Deliblato Sands, Fruška Gora, Tara & Stara Planina',
    recommendationIds: ['114', '112', '162', '32', '160'],
    visitorTakeawayEn:
      'Practical guidance: Serbian forest and wildlife reserves operate under strict seasonal conservation calendars overseen by public forestry managers (JP Vojvodinašume and JP Srbijašume) and national park authorities. Visitors should stay on marked trails, respect quiet wildlife breeding and winter-feeding periods, and enjoy regional game stews, smoked specialties, and local wines at licensed countryside estates and ethno-villages. Any regulated specialist wildlife or heritage activity is subject to official statutory regulations and separate authorization; our Concierge can assist with countryside lodging and dining and check whether approved local partners are available.',
    visitorTakeawaySr:
      'Praktična napomena: šumski i lovni rezervati Srbije funkcionišu prema strogim sezonskim kalendarima zaštite koje sprovode javna šumarska preduzeća (JP Vojvodinašume i JP Srbijašume) i uprave nacionalnih parkova. Posetiocima se preporučuje kretanje obeleženim stazama, poštovanje perioda mira u prirodi i uživanje u tradicionalnim jelima od divljači, domaćim proizvodima i lokalnim vinima u licenciranim seoskim domaćinstvima i etno-selima. Sve zakonski uređene aktivnosti u prirodi podležu propisima nadležnih institucija; naš konsijerž pomaže oko smeštaja i trpeze i proverava dostupnost odobrenih lokalnih partnera.',
    visitorTakeawayZh:
      '实用指南：塞尔维亚的森林与野生动物保护区均遵循由伏伊伏丁那林业局、塞尔维亚国家林业局及国家公园管理机构制定的严格季节性保育规范。建议旅人沿标识步道静步穿行，尊重野生动物繁殖与冬季补饲期，并在合规乡村庄园与民俗山庄品尝传统炖菜、林产菌菇与地方葡萄酒。任何受法规约束的专项生态或传统活动均须遵循官方审批规定；我们的礼宾团队可为您协助安排乡野木屋与在地风味体验，并核实合规本地伙伴的当前可预约情况。',
    journeyRationale: {
      '114': 'Protected since 1874 along an oxbow of the Sava—originally a historic royal hunting and wildlife reserve, today a quiet sanctuary showcasing lowland forest and wetland conservation.',
      '112': 'Special Nature Reserve Deliblato Sands, stewarded by Vojvodinašume with grassland-steppe revitalization, raptor conservation, and rolling Pannonian dune trails.',
      '162': 'Countryside timber hospitality on forested Fruška Gora, celebrating traditional slow-cooked game stews, orchard brandies, and historic Srem wines including Bermet.',
      '32': 'Deep Dinaric mountain forests of Tara National Park—landmark habitat conservation for brown bears, chamois, and red deer alongside serene woodland walks and mountain lodges.',
      '160': 'Highland ethno-village hospitality beneath Stara Planina, offering traditional stone-and-timber lodging, rustic mountain gastronomy, and access to unspoiled eastern forest ridges.',
    },
    translations: {
      en: {
        title: 'Forest Traditions — Serbia’s Hunting Heritage',
        subtitle: 'Historic woodland stewardship, conservation reserves, countryside lodges, game gastronomy, and quiet highland hospitality',
        introduction:
          'Long before modern eco-tourism, Serbia’s historic forestry and wildlife stewardship laid the foundations for many of the country’s treasured nature reserves—from Obedska Bara, protected since 1874 along the Sava floodplains, and the steppe-woodland dunes of Deliblato Sands cared for by Vojvodinašume, to the deep spruce-and-beech massifs of Tara and Stara Planina stewarded by Srbijašume. This collection explores that living woodland heritage through conservation landscapes, traditional forest lodges and ethno-villages, seasonal slow-cooked game and forest-mushroom gastronomy, Fruška Gora wines, and unhurried rural stays.',
        visitorTakeaway:
          'Practical guidance: Serbian forest and wildlife reserves operate under strict seasonal conservation calendars overseen by public forestry managers (JP Vojvodinašume and JP Srbijašume) and national park authorities. Visitors should stay on marked trails, respect quiet wildlife breeding and winter-feeding periods, and enjoy regional game stews, smoked specialties, and local wines at licensed countryside estates and ethno-villages. Any regulated specialist wildlife or heritage activity is subject to official statutory regulations and separate authorization; our Concierge can assist with countryside lodging and dining and check whether approved local partners are available.',
        estimatedDuration: 'Half day – 3 days',
        estimatedBudget: 'Free – €300 (indicative stay/visit; regulated wildlife activities separate)',
        recommendedSeasonLabel: 'Spring, Autumn & Winter',
        geographicScope: 'Obedska Bara, Deliblato Sands, Fruška Gora, Tara & Stara Planina',
        journeyRationale: {
          '114': 'Protected since 1874 along an oxbow of the Sava—originally a historic royal hunting and wildlife reserve, today a quiet sanctuary showcasing lowland forest and wetland conservation.',
          '112': 'Special Nature Reserve Deliblato Sands, stewarded by Vojvodinašume with grassland-steppe revitalization, raptor conservation, and rolling Pannonian dune trails.',
          '162': 'Countryside timber hospitality on forested Fruška Gora, celebrating traditional slow-cooked game stews, orchard brandies, and historic Srem wines including Bermet.',
          '32': 'Deep Dinaric mountain forests of Tara National Park—landmark habitat conservation for brown bears, chamois, and red deer alongside serene woodland walks and mountain lodges.',
          '160': 'Highland ethno-village hospitality beneath Stara Planina, offering traditional stone-and-timber lodging, rustic mountain gastronomy, and access to unspoiled eastern forest ridges.',
        },
      },
      sr: {
        title: 'Šumske tradicije — Lovačko nasleđe Srbije',
        subtitle: 'Istorijsko šumarstvo, rezervati divljači, lovački konaci, gastronomija divljači i mirno planinsko gostoprimstvo',
        introduction:
          'Mnogo pre savremenog eko-turizma, istorijsko šumarstvo i briga o divljači postavili su temelje brojnih prirodnih rezervata Srbije — od Obedske bare, zaštićene još 1874. godine u savskim ritovima, i peščarskih staništa Deliblatske peščare pod staranjem Vojvodinašuma, do dubokih šuma Tare i Stare planine kojima upravljaju Srbijašume. Ova kolekcija predstavlja živo šumsko nasleđe kroz očuvane predele, tradicionalne lovačke konake i etno-sela, sezonsku kuhinju od divljači i šumskih pečuraka, fruškogorska vina i miran boravak u prirodi.',
        visitorTakeaway:
          'Praktična napomena: šumski i lovni rezervati Srbije funkcionišu prema strogim sezonskim kalendarima zaštite koje sprovode javna šumarska preduzeća (JP Vojvodinašume i JP Srbijašume) i uprave nacionalnih parkova. Posetiocima se preporučuje kretanje obeleženim stazama, poštovanje perioda mira u prirodi i uživanje u tradicionalnim jelima od divljači, domaćim proizvodima i lokalnim vinima u licenciranim seoskim domaćinstvima i etno-selima. Sve zakonski uređene aktivnosti u prirodi podležu propisima nadležnih institucija; naš konsijerž pomaže oko smeštaja i trpeze i proverava dostupnost odobrenih lokalnih partnera.',
        estimatedDuration: 'Pola dana – 3 dana',
        estimatedBudget: 'Besplatno – €300 (okvirno za boravak/posetu; regulisane aktivnosti posebno)',
        recommendedSeasonLabel: 'Proleće, Jesen i Zima',
        geographicScope: 'Obedska bara, Deliblatska peščara, Fruška gora, Tara i Stara planina',
        journeyRationale: {
          '114': 'Zaštićena još 1874. godine uz savsku mrtvaju — nekadašnji istorijski rezervat divljači, a danas tiho utočište nizijskih šuma i močvarnih staništa.',
          '112': 'Specijalni rezervat prirode Deliblatska peščara pod upravom Vojvodinašuma, poznat po obnovi stepskih staništa, zaštiti ptica grabljivica i blagim dinama.',
          '162': 'Seosko drveno gostoprimstvo na šumovitoj Fruškoj gori, uz sporo kuvana jela od divljači, voćne rakije i istorijska sremska vina poput bermeta.',
          '32': 'Duboke dinarske šume Nacionalnog parka Tara — ključno područje očuvanja mrkog medveda, divokoze i jelena uz mirne šumske staze i planinske konake.',
          '160': 'Planinsko etno-gostoprimstvo podno Stare planine sa tradicionalnim smeštajem od kamena i drveta, krepkom kuhinjom i netaknutim šumskim grebenima.',
        },
      },
      hu: {
        title: 'Erdei hagyományok — Szerbia vadászati öröksége',
        subtitle: 'Történelmi erdőgazdálkodás, természetvédelmi rezervátumok, erdei vendégházak, vadgasztronómia és hegyi vendégszeretet',
        introduction:
          'Jóval a modern ökoturizmus előtt Szerbia történelmi erdészete és vadgazdálkodása teremtette meg az ország számos kiemelkedő természetvédelmi területének alapjait — az 1874 óta védett Száva-menti Obedska Barától és a Vojvodinašume által gondozott Delibláti-homokpusztától a Srbijašume kezelésében álló Tara és Stara Planina mély hegyi erdőségeiig. Ez a gyűjtemény a természetvédelmi tájakon, hagyományos erdei házakon és etno-falvakon, szezonális vad- és erdeigomba-ételeken, valamint szerémségi borokon keresztül mutatja be ezt az élő örökséget.',
        visitorTakeaway:
          'Gyakorlati útmutató: Szerbia erdei és vadrezervátumai szigorú szezonális természetvédelmi rend szerint működnek az állami erdőgazdaságok (Vojvodinašume, Srbijašume) és a nemzeti parkok felügyelete alatt. A látogatókat jelzett ösvények, a nyugodt szaporodási és téli etetési időszakok tisztelete, valamint engedélyezett vidéki vendégházak szezonális vadragui és helyi borai várják. Minden szabályozott szakmai tevékenység külön hivatalos engedélyhez kötött; Concierge csapatunk segít a vidéki szállásokban és ellenőrzi az elérhető helyi partnereket.',
        estimatedDuration: 'Fél nap – 3 nap',
        estimatedBudget: 'Ingyenes – €300 (tájékoztató szállás/látogatás; szabályozott programok külön)',
        recommendedSeasonLabel: 'Tavasz, Ősz és Tél',
        geographicScope: 'Obedska Bara, Delibláti-homokpuszta, Fruška Gora, Tara és Stara Planina',
        journeyRationale: {
          '114': '1874 óta védett Száva-holtág — egykori történelmi királyi vadrezervátum, ma csendes ártéri erdő- és madárvédelmi menedék.',
          '112': 'A Vojvodinašume által gondozott Delibláti-homokpuszta Természetvédelmi Terület — sztyeppe-helyreállítás, ragadozómadár-védelem és hullámzó homokbuckák.',
          '162': 'Fából épült vidéki vendégházak az erdős Fruška Gorán, lassan főtt vadételekkel és hagyományos szerémségi borokkal, köztük a bermettel.',
          '32': 'A Tara Nemzeti Park mély dinári fenyvesei és bükkerdei — a barna medve, zerge és gímszarvas élőhelyének védelme békés erdei ösvényekkel.',
          '160': 'Hegyvidéki etno-falu vendégszeretet a Stara Planina lábánál, hagyományos kő- és faszállással, kiadós hegyi konyhával és érintetlen erdőkkel.',
        },
      },
      de: {
        title: 'Waldtraditionen — Serbiens Jagd- und Forsterbe',
        subtitle: 'Historische Waldhege, Naturschutzgebiete, Forsthäuser, Wildküche und ruhige Berg-Gastfreundschaft',
        introduction:
          'Lange vor dem modernen Ökotourismus legten Serbiens historische Forst- und Wildhege die Grundlagen vieler geschätzter Naturreservate — von der seit 1874 geschützten Obedska Bara in den Save-Auen und den Steppendünen der Deliblater Sandwüste unter Pflege von Vojvodinašume bis zu den tiefen Fichten- und Buchenwäldern von Tara und Stara Planina unter Obhut von Srbijašume. Diese Sammlung erschließt dieses lebendige Walderbe über Schutzlandschaften, traditionelle Forsthäuser und Ethno-Dörfer, saisonale Wild- und Waldpilzküche, Weine der Fruška Gora sowie ruhige Landaufenthalte.',
        visitorTakeaway:
          'Praktischer Hinweis: Serbiens Wald- und Wildschutzgebiete unterliegen strengen saisonalen Schutz- und Ruhezeiten unter Aufsicht der öffentlichen Forstbetriebe (JP Vojvodinašume und JP Srbijašume) sowie der Nationalparkverwaltungen. Bleiben Sie auf markierten Wegen, achten Sie Brut- und Winterruhezeiten und genießen Sie regionale Wildragouts, Räucherspezialitäten und lokale Weine in lizenzierten Landgütern und Ethno-Dörfern. Etwaige behördlich regulierte Fachaktivitäten erfordern gesonderte gesetzliche Genehmigungen; unser Concierge unterstützt bei Unterkünften und prüft die aktuelle Verfügbarkeit zugelassener Partner.',
        estimatedDuration: 'Halbtag – 3 Tage',
        estimatedBudget: 'Kostenlos – €300 (Richtwert Aufenthalt/Besuch; regulierte Programme separat)',
        recommendedSeasonLabel: 'Frühling, Herbst & Winter',
        geographicScope: 'Obedska Bara, Deliblater Sandwüste, Fruška Gora, Tara & Stara Planina',
        journeyRationale: {
          '114': 'Seit 1874 entlang eines Save-Altarms geschützt — einst historisches kaiserliches Wildreservat, heute ein ruhiges Refugium für Auwald- und Feuchtgebietsschutz.',
          '112': 'Besonderes Naturreservat Deliblater Sandwüste unter Pflege von Vojvodinašume mit Steppenrenaturierung, Greifvogelschutz und weiten Dünenpfaden.',
          '162': 'Ländliche Holzhaus-Gastfreundschaft in der bewaldeten Fruška Gora mit langsam geschmorten Wildgerichten und historischen Srem-Weinen samt Bermet.',
          '32': 'Tiefe dinarische Bergwälder im Nationalpark Tara — bedeutender Lebensraumschutz für Braunbären, Gämsen und Rotwild neben stillen Waldpfaden.',
          '160': 'Bergdorf-Gastfreundschaft am Fuß der Stara Planina mit traditionellen Stein- und Holzunterkünften, kräftiger Landküche und ursprünglichen Höhenwäldern.',
        },
      },
      es: {
        title: 'Tradiciones del Bosque — El legado cinegético y forestal de Serbia',
        subtitle: 'Gestión forestal histórica, reservas naturales, albergues rurales, cocina de caza y hospitalidad de montaña',
        introduction:
          'Mucho antes del ecoturismo moderno, la histórica gestión forestal y de fauna de Serbia sentó las bases de numerosas reservas naturales del país: desde Obedska Bara, protegida desde 1874 en las riberas del Sava, y las dunas esteparias de Deliblato cuidadas por Vojvodinašume, hasta los profundos bosques de abetos y hayas de Tara y Stara Planina gestionados por Srbijašume. Esta colección recorre ese patrimonio forestal vivo a través de paisajes de conservación, casas rurales y aldeas etnográficas, guisos de temporada con caza y setas silvestres, vinos de Fruška Gora y estancias tranquilas en el campo.',
        visitorTakeaway:
          'Guía práctica: las reservas forestales y de fauna de Serbia siguen estrictos calendarios estacionales de conservación supervisados por gestores forestales públicos (JP Vojvodinašume y JP Srbijašume) y parques nacionales. Se recomienda permanecer en senderos señalizados, respetar los periodos de cría y alimentación invernal y disfrutar de estofados tradicionales de caza y vinos locales en casas rurales y aldeas etnográficas autorizadas. Toda actividad especializada regulada está sujeta a normativa oficial y permisos independientes; nuestro Concierge ayuda con alojamientos y comprueba la disponibilidad de socios locales aprobados.',
        estimatedDuration: 'Medio día – 3 días',
        estimatedBudget: 'Gratis – €300 (estancia/visita orientativa; actividades reguladas aparte)',
        recommendedSeasonLabel: 'Primavera, Otoño e Invierno',
        geographicScope: 'Obedska Bara, Arenas de Deliblato, Fruška Gora, Tara y Stara Planina',
        journeyRationale: {
          '114': 'Protegida desde 1874 junto a un meandro del Sava: antigua reserva histórica de fauna imperial y hoy sereno santuario de bosque ribereño y humedal.',
          '112': 'Reserva Natural Especial de las Arenas de Deliblato, cuidada por Vojvodinašume con restauración esteparia, protección de rapaces y senderos sobre dunas.',
          '162': 'Hospitalidad rural en madera en la boscosa Fruška Gora, celebrando estofados lentos de caza, aguardientes de fruta y vinos históricos de Srem como el Bermet.',
          '32': 'Profundos bosques dináricos del Parque Nacional Tara: referencia en conservación de oso pardo, rebeco y ciervo junto a serenos senderos y refugios de montaña.',
          '160': 'Hospitalidad serrana al pie de Stara Planina con alojamiento tradicional de piedra y madera, cocina de montaña y acceso a crestas forestales vírgenes.',
        },
      },
      ru: {
        title: 'Лесные традиции — Охотничье и лесное наследие Сербии',
        subtitle: 'Историческое лесоводство, заповедники, загородные дома, сезонная кухня из дичи и горное гостеприимство',
        introduction:
          'Задолго до появления современного экотуризма историческое лесное хозяйство и бережное отношение к дикой природе заложили основу многих заповедников Сербии — от Обедской бары в пойме Савы, охраняемой с 1874 года, и степных дюн Делиблатских песков под опекой Vojvodinašume до густых елово-буковых массивов Тары и Стара-Планины под управлением Srbijašume. Эта коллекция раскрывает живое лесное наследие через природоохранные ландшафты, традиционные лесные усадьбы и этно-сёла, сезонные блюда из дичи и лесных грибов, вина Фрушка-Горы и спокойный загородный отдых.',
        visitorTakeaway:
          'Практические рекомендации: лесные и природные резерваты Сербии действуют по строгим сезонным правилам охраны природы под контролем государственных лесных хозяйств (JP Vojvodinašume и JP Srbijašume) и администраций национальных парков. Придерживайтесь размеченных троп, уважайте периоды тишины и зимней подкормки животных, а традиционные тушёные блюда из дичи и местные вина пробуйте в лицензированных этно-сёлах и сельских усадьбах. Любая регулируемая профильная деятельность подчиняется официальным нормам; наш консьерж поможет с размещением и проверит доступность аккредитованных локальных партнёров.',
        estimatedDuration: 'Полдня – 3 дня',
        estimatedBudget: 'Бесплатно – €300 (ориентировочно за визит/проживание; спецпрограммы отдельно)',
        recommendedSeasonLabel: 'Весна, Осень и Зима',
        geographicScope: 'Обедская бара, Делиблатские пески, Фрушка-Гора, Тара и Стара-Планина',
        journeyRationale: {
          '114': 'Охраняемая с 1874 года старица Савы — бывший исторический заказник, а сегодня тихое убежище пойменных лесов и водно-болотных птиц.',
          '112': 'Специальный природный резерват Делиблатские пески под опекой Vojvodinašume: восстановление степей, охрана хищных птиц и маршруты по паннонским дюнам.',
          '162': 'Деревянная загородная усадьба на лесистых склонах Фрушка-Горы с томлёными блюдами из дичи и историческими сремскими винами, включая бермет.',
          '32': 'Глубокие динарские леса национального парка Тара — ключевой регион охраны бурого медведя, серны и благородного оленя с тихими тропами и горными домами.',
          '160': 'Высокогорное этно-гостеприимство у подножия Стара-Планины: традиционные дома из камня и дерева, сытная горная кухня и нетронутые лесные хребты.',
        },
      },
      zh: {
        title: '林莽遗风 — 塞尔维亚森林与狩猎文化遗产',
        subtitle: '百年林地生态守护、自然保护区、乡野森林木屋、传统野味餐桌与山地款待',
        introduction:
          '早在现代生态旅行兴起之前，塞尔维亚悠久的林业管理与野生动物护育传统便奠定了诸多珍贵自然保护区的基石——从 1874 年起受保护的萨瓦河湿地奥贝德斯卡巴拉、由伏伊伏丁那林业局悉心修复的代利布拉托沙丘草原林地，到由塞尔维亚国家林业局守护的塔拉山与老山深林。本合集聚焦生态保育地貌、传统林间木屋与民俗山庄、时令慢炖乡野风味、弗鲁什卡戈拉葡萄酒与从容乡村旅居，带您读懂这片森林绵延至今的在地文化。',
        visitorTakeaway:
          '实用指南：塞尔维亚的森林与野生动物保护区均遵循由伏伊伏丁那林业局、塞尔维亚国家林业局及国家公园管理机构制定的严格季节性保育规范。建议旅人沿标识步道静步穿行，尊重野生动物繁殖与冬季补饲期，并在合规乡村庄园与民俗山庄品尝传统炖菜、林产菌菇与地方葡萄酒。任何受法规约束的专项生态或传统活动均须遵循官方审批规定；我们的礼宾团队可为您协助安排乡野木屋与在地风味体验，并核实合规本地伙伴的当前可预约情况。',
        estimatedDuration: '半日 – 3 天',
        estimatedBudget: '免费 – €300（参考住宿与游览范围；合规专项活动另计）',
        recommendedSeasonLabel: '春、秋、冬季',
        geographicScope: '奥贝德斯卡巴拉、代利布拉托沙丘、弗鲁什卡戈拉、塔拉山与老山',
        journeyRationale: {
          '114': '1874 年起受保护的萨瓦河牛轭湖湿地——昔日历史王家林野保护地，如今是展示低地森林与湿地生态保育的静谧圣地。',
          '112': '由伏伊伏丁那林业局守护的代利布拉托沙丘特别自然保护区，汇聚草原生态修复、猛禽保护与起伏潘诺尼亚沙丘步道。',
          '162': '坐落于弗鲁什卡戈拉林间的传统木屋乡野庄园，呈现慢炖传统乡野炖菜、果酒与贝尔梅特等斯雷姆历史名酒。',
          '32': '塔拉国家公园深邃的迪纳拉针阔混交林——棕熊、岩羚羊与马鹿的重要栖息保育地，兼得幽静林间步道与高山木屋。',
          '160': '老山脚下的高山民俗山庄，以传统石木建筑旅宿、质朴山野餐桌与原生态东部森林山脊迎接旅人。',
        },
      },
    },
    isPublished: false,
  },
];

export interface CollectionPreviewAccessContext {
  isDevBuild: boolean;
  isAdmin: boolean;
  hasAuthorizedStudioSession: boolean;
  isSuperAdmin?: boolean;
  authorizedCountries?: string[];
  targetCountryCode?: string;
  hasPreviewParam: boolean;
}

/**
 * Fail-closed, country-scoped gate for previewing unpublished Editorial Collections.
 * - Production signed-out visitors with `?preview=true` alone NEVER gain draft access.
 * - ONLY the existing global Super Admin (`isSuperAdmin === true`) may preview across countries.
 * - Every other Studio role MUST also hold explicit authorization for `targetCountryCode`.
 */
export function canPreviewUnpublishedCollection(ctx: CollectionPreviewAccessContext): boolean {
  if (ctx.isDevBuild && (ctx.hasPreviewParam || ctx.isAdmin)) {
    return true;
  }
  if (!ctx.hasAuthorizedStudioSession || !(ctx.hasPreviewParam || ctx.isAdmin)) {
    return false;
  }
  if (ctx.isSuperAdmin === true) {
    return true;
  }
  const hasCountryScopeContext =
    ctx.isSuperAdmin === false ||
    ctx.authorizedCountries !== undefined ||
    ctx.targetCountryCode !== undefined;

  if (hasCountryScopeContext) {
    const target = String(ctx.targetCountryCode || '').trim().toUpperCase();
    if (!target || !Array.isArray(ctx.authorizedCountries) || ctx.authorizedCountries.length === 0) {
      return false;
    }
    return ctx.authorizedCountries.map((c) => String(c || '').trim().toUpperCase()).includes(target);
  }

  return true;
}

export interface CollectionResolutionResult {
  collection: EditorialCollection | null;
  blockedAsUnpublished: boolean;
}

export interface ResolvePublicCollectionOptions {
  countryCode?: string;
  isLiveAuthoritative?: boolean;
}

function matchesCollectionIdentifier(collection: EditorialCollection, normalizedIdOrSlug: string): boolean {
  const idMatch = String(collection.id || '').trim().toLowerCase() === normalizedIdOrSlug;
  const slugMatch =
    typeof collection.slug === 'string' &&
    collection.slug.trim().toLowerCase() === normalizedIdOrSlug;
  return idMatch || slugMatch;
}

function matchesCountryIfScoped(collection: EditorialCollection, countryCode?: string): boolean {
  if (!countryCode) return true;
  const target = String(countryCode).trim().toUpperCase();
  const recordCountry = String(collection.countryCode || 'RS').trim().toUpperCase();
  return recordCountry === target;
}

/**
 * Resolves a collection by slug or ID for the public `?collection=<slug-or-id>` entry point.
 * Enforces Principle 30 (Everything Is Draft Until Published) and country isolation.
 * When `isLiveAuthoritative` is true (Supabase responded successfully), intentionally
 * unpublished collections are NEVER resurrected from local fallback arrays.
 */
export function resolvePublicCollectionById(
  collectionIdOrSlug: string,
  loadedCollections: EditorialCollection[],
  allowPreview: boolean,
  options?: ResolvePublicCollectionOptions
): CollectionResolutionResult {
  const normalized = String(collectionIdOrSlug || '').trim().toLowerCase();
  if (!normalized) {
    return { collection: null, blockedAsUnpublished: false };
  }

  const targetCountry = options?.countryCode ? String(options.countryCode).trim().toUpperCase() : undefined;

  const fromLoaded = (loadedCollections || []).find(
    (c) => matchesCollectionIdentifier(c, normalized) && matchesCountryIfScoped(c, targetCountry)
  );
  if (fromLoaded) {
    if (fromLoaded.isPublished === false && !allowPreview) {
      return { collection: null, blockedAsUnpublished: true };
    }
    return { collection: fromLoaded, blockedAsUnpublished: false };
  }

  const fromPilot = UNPUBLISHED_PILOT_COLLECTIONS.find(
    (c) => matchesCollectionIdentifier(c, normalized) && matchesCountryIfScoped(c, targetCountry)
  );
  if (fromPilot) {
    if (!allowPreview && fromPilot.isPublished !== true) {
      return { collection: null, blockedAsUnpublished: true };
    }
    // When Supabase responded authoritatively and did NOT return this draft (e.g. unauthorized
    // cross-country RLS filter), do NOT resurrect it unless it is the local-only EC-BELGRADE-4H candidate.
    if (options?.isLiveAuthoritative && fromPilot.id !== BELGRADE_PILOT_COLLECTION_ID) {
      return { collection: null, blockedAsUnpublished: true };
    }
    return { collection: fromPilot, blockedAsUnpublished: false };
  }

  return { collection: null, blockedAsUnpublished: false };
}

/**
 * Builds the plain public Editorial Collection QR URL with zero hotel attribution parameters.
 */
export function buildPlainCollectionQrUrl(baseOrigin: string, collectionId: string): string {
  const cleanOrigin = String(baseOrigin || '').replace(/\/+$/, '');
  return `${cleanOrigin}/?collection=${encodeURIComponent(collectionId)}`;
}
