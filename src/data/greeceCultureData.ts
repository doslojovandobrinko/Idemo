/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Greece — Exclusive Cultural Briefings, Quiz, Local Wisdom,
 * Social Codes & Greek Expressions, and 12-Month Seasonal Calendar.
 *
 * Strictly Greece-only across all 7 canonical languages (en, sr, de, es, hu, ru, zh):
 * zero references to Serbia, Montenegro, Croatia, Hungary, Spain, Belgrade, RSD, HUF, or EXPO 2027.
 */

import type { UsefulTip, DidYouKnow } from '../types';
import type { QuizQuestion } from './culturalQuizData';
import type { SlangTerm } from '../components/SlangCrypt';
import selectorGreeceSantorini from '../assets/images/selector_opt/selector_greece.webp';

export interface GreeceMonthlyCalendarCard {
  id: string;
  monthIndex: number;
  setting: 'indoor' | 'coastal' | 'mountain' | 'indoor_coastal';
  title: string;
  subtitle: string;
  image: string;
  highlights: Array<{ label: string; linkId?: string }>;
  mood: string;
  translations: Record<string, { title: string; subtitle: string; mood: string }>;
}

// ============================================================================
// 1. GREECE CULTURAL QUIZ POOL (8 Questions across Greece's Heritage Regions)
// ============================================================================
export const GREECE_CULTURAL_QUIZ_POOL: QuizQuestion[] = [
  {
    id: 'gr-quiz-01-parthenon-entasis',
    category: 'Classical Architecture',
    question: {
      en: 'Why do the marble columns and steps of the Parthenon on Athens’ Acropolis curve subtly rather than forming mathematically straight lines?',
      sr: 'Zašto mermerni stubovi i stepenice Partenona na atinskom Akropolju imaju blagu zakrivljenost umesto potpuno pravih linija?',
      es: '¿Por qué las columnas y gradas de mármol del Partenón en la Acrópolis de Atenas tienen una sutil curvatura en lugar de líneas totalmente rectas?',
      de: 'Warum weisen die Marmorsäulen und Stufen des Parthenon auf der Athener Akropolis eine feine Krümmung statt streng gerader Linien auf?',
      hu: 'Miért görbülnek enyhén az athéni Akropoliszon álló Parthenón márványoszlopai és lépcsői a szigorúan egyenes vonalak helyett?',
      ru: 'Почему мраморные колонны и ступени Парфенона на афинском Акрополе имеют едва заметную кривизну вместо строго прямых линий?',
      zh: '为什么雅典卫城帕特农神庙的大理石柱和台阶带有微妙的弧度，而不是完全笔直的直线？',
    },
    options: {
      en: [
        'Optical refinements (entasis) counteract human visual illusion so the temple looks perfectly balanced and alive',
        'To channel winter rainwater toward underground marble cisterns',
        'Because Pentelic marble blocks warped during sea transport',
        'To align the roof tiles with the Aegean summer solstice wind',
      ],
      sr: [
        'Optičke korekcije (entazis) ispravljaju ljudsku vizuelnu varku kako bi hram delovao savršeno skladno i živo',
        'Da bi usmeravale zimsku kišnicu ka podzemnim mermernim cisternama',
        'Zato što su se blokovi penteličkog mermera iskrivili tokom morskog prevoza',
        'Radi usklađivanja krova sa letnjim egejskim vetrom',
      ],
      es: [
        'Refinamientos ópticos (éntasis) compensan la ilusión visual humana para que el templo parezca equilibrado y vivo',
        'Para dirigir el agua de lluvia hacia cisternas subterráneas de mármol',
        'Porque los bloques de mármol del Pentélico se deformaron por mar',
        'Para alinear el tejado con los vientos del solsticio del Egeo',
      ],
      de: [
        'Optische Verfeinerungen (Entasis) gleichen Sehillusionen aus, damit der Tempel vollkommen harmonisch und lebendig wirkt',
        'Um Winterregenwasser in unterirdische Marmorzisternen zu leiten',
        'Weil sich pentelischer Marmor beim Seetransport verzog',
        'Um die Dachziegel nach den Sommerwinden der Ägäis auszurichten',
      ],
      hu: [
        'Optikai finomítások (entázisz) ellensúlyozzák az emberi szem torzítását, így a templom tökéletesen harmonikusnak hat',
        'A téli esővíz föld alatti márványciszternákba vezetésére',
        'Mert a pentelikoni márványtömbök elvetemedtek a tengeri szállítás során',
        'A tetőcserepek nyári napfordulós szélirányba állítására',
      ],
      ru: [
        'Оптические поправки (энтазис) компенсируют искажения человеческого зрения, придавая храму живую гармонию',
        'Чтобы отводить зимнюю дождевую воду в подземные цистерны',
        'Из-за деформации блоков пентелийского мрамора при морской перевозке',
        'Чтобы выровнять кровлю по летним ветрам Эгейского моря',
      ],
      zh: [
        '通过视觉矫正（卷杀 entasis）抵消人眼错觉，使神庙显得匀称而富有生命力',
        '为了将冬季雨水引入地下大理石蓄水池',
        '因为彭特利大理石在海运过程中发生了弯曲',
        '为了使屋瓦顺应爱琴海夏至风向',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Architects Ictinus and Callicrates engineered gentle upward curves and slight inward column tilts so the eye perceives monumental poise rather than rigid heaviness.',
      sr: 'Arhitekte Iktin i Kalikrat ugradili su blage krivine i nagib stubova ka unutra kako bi oko doživelo monumentalnu lakoću umesto krutosti.',
      es: 'Ictino y Calícrates diseñaron curvas sutiles e inclinaciones interiores para que el ojo perciba serenidad monumental en lugar de rigidez.',
      de: 'Iktinos und Kallikrates berechneten feine Aufwärtskurven und leichte Säulenneigungen, damit das Bauwerk spannungsvoll statt starr wirkt.',
      hu: 'Iktinosz és Kallikratész finom íveket és befelé dőlő oszlopokat tervezett, hogy a templom könnyed és kiegyensúlyozott látványt nyújtson.',
      ru: 'Архитекторы Иктин и Калликрат рассчитали тонкие изгибы и лёгкий наклон колонн, благодаря чему храм воспринимается лёгким и гармоничным.',
      zh: '建筑师伊克提诺斯与卡利克拉底斯精心设计了微弧与柱身内倾，让神庙在人眼中呈现庄严而灵动的平衡。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'gr-quiz-02-epidaurus-acoustics',
    category: 'Peloponnese Heritage',
    question: {
      en: 'What allows a whisper or dropped coin at the centre of the 4th-century BCE Theatre of Epidaurus to be heard clearly from the 55th row?',
      sr: 'Šta omogućava da se šapat ili pad novčića u centru pozorišta u Epidauru iz 4. veka p. n. e. jasno čuje čak iz 55. reda?',
      es: '¿Qué permite que un susurro o una moneda al caer en el centro del teatro de Epidauro del siglo IV a. C. se escuche nítidamente en la fila 55?',
      de: 'Was ermöglicht es, ein Flüstern oder eine fallende Münze im Zentrum des Theaters von Epidauros aus dem 4. Jh. v. Chr. selbst in der 55. Reihe klar zu hören?',
      hu: 'Mi teszi lehetővé, hogy az i. e. 4. századi epidaurószi színház közepén egy suttogás vagy leeső érme az 55. sorból is tisztán hallható legyen?',
      ru: 'Благодаря чему шёпот или звук упавшей монеты в центре театра Эпидавра IV века до н. э. отчётливо слышны даже с 55-го ряда?',
      zh: '是什么让公元前4世纪埃皮达鲁斯古剧场中央的一声轻语或硬币落地声，在第55排依然清晰可闻？',
    },
    options: {
      en: [
        'Corrugated limestone seating rows act as an acoustic filter suppressing low-frequency wind and crowd murmur',
        'Hidden bronze bells buried beneath the orchestra floor',
        'A curved cedar roof that once enclosed the entire amphitheatre',
        'Underground springs running beneath the stone steps',
      ],
      sr: [
        'Stepenasti redovi krečnjačkih sedišta deluju kao akustični filter koji prigušuje šum vetra i publike',
        'Skrivena bronzana zvona zakopana ispod orkestre',
        'Zakrivljeni kedrov krov koji je nekada zatvarao celo pozorište',
        'Podzemni izvori koji teku ispod kamenih stepenica',
      ],
      es: [
        'Las gradas escalonadas de piedra caliza actúan como filtro acústico que suprime el ruido grave del viento y el murmullo',
        'Campanas de bronce ocultas bajo la orquesta',
        'Un techo curvo de cedro que cubría todo el teatro',
        'Manantiales subterráneos bajo los escalones de piedra',
      ],
      de: [
        'Die abgestuften Kalksteinreihen wirken als akustischer Filter, der tiefe Wind- und Hintergrundgeräusche dämpft',
        'Verborgene Bronzeglocken unter dem Boden der Orchestra',
        'Ein gewölbtes Zedernholzdach, das einst das Theater schloss',
        'Unterirdische Quellen unter den Steinstufen',
      ],
      hu: [
        'A lépcsőzetes mészkő üléssorok akusztikai szűrőként elnyelik az alacsony frekvenciájú szél- és háttérzajt',
        'Az orchestra alá rejtett bronzharangok',
        'Egy egykori ívelt cédrustető, amely lefedte a színházat',
        'A kőlépcsők alatt futó föld alatti források',
      ],
      ru: [
        'Ступенчатые ряды известняковых сидений работают как акустический фильтр, гасящий низкочастотный шум ветра и толпы',
        'Скрытые бронзовые колокола под полом орхестры',
        'Изогнутая кедровая крыша, некогда накрывавшая театр',
        'Подземные родники под каменными ступенями',
      ],
      zh: [
        '阶梯状石灰岩座椅构成天然声学滤波器，过滤低频风声与人声杂音，突出人声高频',
        '乐池地下埋藏的青铜共鸣钟',
        '昔日覆盖整座剧场的弧形雪松木屋顶',
        '石阶下方流淌的地下泉水',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Acoustic physicists confirmed that Polycleitus the Younger’s stepped limestone rows filter out low-frequency background noise under 500 Hz while reflecting human voice frequencies cleanly upward.',
      sr: 'Akustičari su potvrdili da stepenasti krečnjački redovi Polikleta Mlađeg filtriraju niskofrekventnu buku ispod 500 Hz, dok ljudski glas kristalno prenose nagore.',
      es: 'Estudios acústicos demostraron que las gradas calizas de Policleto el Joven filtran frecuencias bajas inferiores a 500 Hz y proyectan la voz con nitidez.',
      de: 'Akustikforscher belegten, dass die Kalksteinstufen des Polyklet tiefe Störgeräusche unter 500 Hz herausfiltern und die menschliche Stimme klar nach oben tragen.',
      hu: 'Akusztikai mérések igazolták, hogy az ifjabb Polükleitosz mészkősorai kiszűrik az 500 Hz alatti zajokat, miközben tisztán felerősítik az emberi hangot.',
      ru: 'Акустики доказали, что известняковые ступени Поликлета Младшего гасят фоновый шум ниже 500 Гц, чисто отражая человеческую речь вверх.',
      zh: '声学研究证实，小波利克莱托斯设计的阶梯石灰岩座位可滤除500赫兹以下的低频环境噪音，使人声清晰传至最高排。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'gr-quiz-03-santorini-kouloura',
    category: 'Aegean Viticulture',
    question: {
      en: 'Why do winegrowers on Santorini weave ancient Assyrtiko grapevines into low circular baskets called "kouloura" close to the volcanic soil?',
      sr: 'Zašto vinogradari na Santoriniju pletu stare čokote sorte Asirtiko u niske kružne korpe zvane „kulura“ tik uz vulkansko tlo?',
      es: '¿Por qué los viticultores de Santorini trenzan las vides antiguas de Assyrtiko en cestas bajas circulares llamadas "kouloura" junto al suelo volcánico?',
      de: 'Warum flechten Winzer auf Santorin alte Assyrtiko-Reben zu niedrigen runden Körben („Kouloura“) dicht über dem Vulkanboden?',
      hu: 'Miért fonják a szantorini borászok az ősi Assyrtiko szőlőtőkéket alacsony, kerek kosarakba („kouloura”) a vulkáni talaj közelében?',
      ru: 'Почему виноделы Санторини сплетают старые лозы Ассиртико в низкие круглые корзины «кулура» прямо у вулканической почвы?',
      zh: '为什么圣托里尼的酿酒农将古老的阿斯提可（Assyrtiko）葡萄藤编织成紧贴火山土壤的低矮圆篮状（kouloura）？',
    },
    options: {
      en: [
        'To shield grapes from fierce Meltemi winds, intense sun, and blowing volcanic pumice while trapping morning sea mist',
        'To keep mountain goats from reaching the leaves',
        'To make winter snow melt evenly across the vineyards',
        'To allow horses to step over the vines during harvest',
      ],
      sr: [
        'Da bi zaštitili grožđe od jakog vetra meltemi, snažnog sunca i vulkanskog peska, a zadržali jutarnju morsku vlagu',
        'Da planinske koze ne bi mogle da dohvate lišće',
        'Radi ravnomernog topljenja zimskog snega u vinogradima',
        'Kako bi konji mogli da prelaze preko čokota tokom berbe',
      ],
      es: [
        'Para proteger la uva del fuerte viento Meltemi, el sol intenso y la arena volcánica, atrapando además la bruma marina matinal',
        'Para evitar que las cabras montesas alcancen las hojas',
        'Para derretir la nieve invernal de manera uniforme',
        'Para permitir el paso de caballos durante la vendimia',
      ],
      de: [
        'Um die Trauben vor starkem Meltemi-Wind, greller Sonne und Vulkansand zu schützen und morgendlichen Meeresnebel einzufangen',
        'Um Bergziegen vom Laub fernzuhalten',
        'Damit Winterschnee gleichmäßig schmilzt',
        'Damit Pferde bei der Lese über die Reben steigen können',
      ],
      hu: [
        'Hogy megvédjék a fürtöket az erős Meltemi széltől, a tűző naptól és a vulkáni homoktól, miközben megkötik a reggeli tengeri párát',
        'Hogy a hegyi kecskék ne érjék el a leveleket',
        'A téli hó egyenletes olvadása miatt',
        'Hogy a lovak átléphessenek a tőkék felett szüretkor',
      ],
      ru: [
        'Чтобы защитить гроздья от сильного ветра Мельтеми, палящего солнца и вулканического песка, удерживая утреннюю морскую влагу',
        'Чтобы горные козы не достали до листьев',
        'Для равномерного таяния зимнего снега',
        'Чтобы лошади могли переступать через лозы во время сбора урожая',
      ],
      zh: [
        '保护葡萄免受强烈梅尔特米季风、烈日和火山浮石侵袭，同时留住清晨海雾水汽',
        '防止山羊啃食葡萄叶',
        '让冬季积雪在葡萄园均匀融化',
        '方便马匹在采收时跨过葡萄藤',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Santorini’s volcanic soil also resisted phylloxera, leaving some self-rooted Assyrtiko vines over 150 years old—producing razor-crisp, saline white wines.',
      sr: 'Vulkansko tlo Santorinija odolelo je filokseri, pa pojedini čokoti Asirtika na sopstvenom korenu imaju više od 150 godina i daju izrazito mineralna vina.',
      es: 'Además, el suelo volcánico de Santorini resistió la filoxera, conservando cepas en pie franco de más de 150 años que dan vinos blancos salinos y tensos.',
      de: 'Santorins Vulkanboden widerstand zudem der Reblaus, sodass manche wurzelechte Assyrtiko-Reben über 150 Jahre alt sind und salzig-mineralische Weißweine liefern.',
      hu: 'Szantorini vulkáni talaja a filoxérának is ellenállt, így több saját gyökerű Assyrtiko tőke 150 évnél idősebb, páratlanul ásványos fehérborokat adva.',
      ru: 'Вулканические почвы Санторини к тому же устояли перед филлоксерой: некоторым корнесобственным лозам Ассиртико более 150 лет.',
      zh: '圣托里尼的火山土还抵御了根瘤蚜病害，保留了树龄超150年的原生根阿斯提可老藤，酿出矿感清冽的海风白葡萄酒。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'gr-quiz-04-meteora-monasteries',
    category: 'Byzantine Heritage',
    question: {
      en: 'Before stone staircases were carved into the sandstone pillars of Meteora in the 20th century, how did monks and supplies reach the clifftop monasteries?',
      sr: 'Pre nego što su u 20. veku isklesane kamene stepenice u peščanim stubovima Meteora, kako su monasi i namirnice stizali do manastira na vrhovima litica?',
      es: 'Antes de tallar escaleras de piedra en los pilares de Meteora en el siglo XX, ¿cómo subían los monjes y provisiones a los monasterios en las cimas?',
      de: 'Wie gelangten Mönche und Vorräte vor dem Bau steinerner Treppen im 20. Jahrhundert auf die Sandsteinfelsen der Meteora-Klöster?',
      hu: 'Mielőtt a 20. században kőlépcsőket vájtak a Meteorák homokkőoszlopaiba, hogyan jutottak fel a szerzetesek és az ellátmány a sziklakolostorokba?',
      ru: 'Как монахи и припасы попадали в наскальные монастыри Метеоры до того, как в XX веке в песчанике высекли каменные лестницы?',
      zh: '在20世纪为迈泰奥拉砂岩巨柱开凿石阶之前，修士与物资是如何抵达悬崖顶端的修道院的？',
    },
    options: {
      en: [
        'By retractable wooden ladders and hand-winched rope nets hoisted from protruding timber towers',
        'Through spiral tunnels drilled up the centre of each rock pillar',
        'By wooden suspension bridges connecting every cliff to Kalabaka town',
        'On mountain mules climbing zigzag earthen ramps',
      ],
      sr: [
        'Pomoću drvenih merdevina na uvlačenje i mreža od užadi koje su se ručno podizale čekrkom sa drvenih balkona',
        'Kroz spiralne tunele probušene kroz sredinu svake stene',
        'Drvenim visećim mostovima koji su spajali svaku liticu sa Kalambakom',
        'Na planinskim mulama uz zemljane serpentine',
      ],
      es: [
        'Mediante escaleras de madera plegables y redes de cuerda izadas con torno manual desde torres salientes',
        'Por túneles en espiral excavados en el centro de cada pilar',
        'Mediante puentes colgantes que unían cada roca con Kalabaka',
        'En mulas por rampas zigzagueantes de tierra',
      ],
      de: [
        'Über einziehbare Holzleitern und handbetriebene Seilnetze, die von vorspringenden Holztürmen hochgezogen wurden',
        'Durch Wendeltunnel im Inneren jedes Felsens',
        'Über hölzerne Hängebrücken aus der Stadt Kalambaka',
        'Auf Maultieren über serpentinenförmige Erdrampen',
      ],
      hu: [
        'Behúzható falétrákon és kiugró fatornyokból kézi csörlővel felhúzott kötélhálókban',
        'A sziklaoszlopok belsejébe vájt csigalépcsős alagutakon',
        'Kalambakából induló függőhidakon',
        'Kacskaringós földsáncokon közlekedő öszvéreken',
      ],
      ru: [
        'По убирающимся деревянным лестницам и в верёвочных сетках, поднимаемых ручными лебёдками с выступающих башен',
        'Через винтовые тоннели внутри каждого скального столба',
        'По подвесным деревянным мостам прямо из города Каламбака',
        'На горных мулах по земляным серпантинам',
      ],
      zh: [
        '依靠可收放的木梯，以及从悬挑木塔用手动绞盘吊起的绳网',
        '穿过每根岩柱中心开凿的螺旋隧道',
        '经由连接每座岩峰与卡兰巴卡镇的木质吊桥',
        '骑骡子沿之字形土坡盘旋而上',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Founded from the 14th century onward as sanctuaries of quiet contemplation, six of Meteora’s monasteries remain active today above the Thessalian plain.',
      sr: 'Osnovani od 14. veka kao utočišta tihovanja, šest manastira Meteora i danas je aktivno iznad tesalske ravnice.',
      es: 'Fundados desde el siglo XIV como refugios de contemplación, seis monasterios de Meteora siguen activos hoy sobre la llanura de Tesalia.',
      de: 'Ab dem 14. Jahrhundert als Orte der Einkehr gegründet, sind sechs der Meteora-Klöster über der thessalischen Ebene bis heute aktiv.',
      hu: 'A 14. századtól az elmélyülés menedékeiként alapított kolostorok közül hat ma is működik a thesszáliai síkság felett.',
      ru: 'Основанные с XIV века как обители уединения, шесть монастырей Метеоры остаются действующими и сегодня над Фессалийской равниной.',
      zh: '自14世纪起作为静修圣地兴建，如今仍有六座迈泰奥拉修道院矗立在色萨利平原之上并持续运作。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'gr-quiz-05-crete-minoan-knossos',
    category: 'Cretan Heritage',
    question: {
      en: 'Which European Bronze Age civilisation built the multi-storey palace of Knossos on Crete with lightwells, vibrant dolphin frescoes, and terracotta plumbing?',
      sr: 'Koja evropska civilizacija bronzanog doba je na Kritu podigla višespratnu palatu u Knososu sa svetlarnicima, freskama delfina i terakotnim vodovodom?',
      es: '¿Qué civilización europea de la Edad del Bronce construyó en Creta el palacio de Cnosos con patios de luz, frescos de delfines y tuberías de terracota?',
      de: 'Welche europäische Bronzezeit-Zivilisation erbaute auf Kreta den mehrstöckigen Palast von Knossos mit Lichthöfen, Delfinfresken und Tonrohrleitungen?',
      hu: 'Melyik európai bronzkori civilizáció építette Krétán a többszintes knósszoszi palotát világítóudvarokkal, delfinfreskókkal és terrakotta vízvezetékkel?',
      ru: 'Какая европейская цивилизация бронзового века построила на Крите многоэтажный Кносский дворец со световыми колодцами, фресками дельфинов и терракотовым водопроводом?',
      zh: '哪支欧洲青铜时代文明在克里特岛建造了拥有采光井、海豚壁画与陶土排水系统的多层克诺索斯宫殿？',
    },
    options: {
      en: [
        'The Minoans, flourishing across Crete from around 2700 to 1450 BCE',
        'The Spartans during the Peloponnesian War',
        'The Venetians during the 15th century',
        'The Macedonians under Philip II',
      ],
      sr: [
        'Minojci, koji su na Kritu cvetali otprilike od 2700. do 1450. godine p. n. e.',
        'Spartanci tokom Peloponeskog rata',
        'Mlečani tokom 15. veka',
        'Makedonci pod Filipom II',
      ],
      es: [
        'Los minoicos, que florecieron en Creta aproximadamente entre 2700 y 1450 a. C.',
        'Los espartanos durante la guerra del Peloponeso',
        'Los venecianos en el siglo XV',
        'Los macedonios bajo Filipo II',
      ],
      de: [
        'Die Minoer, die zwischen etwa 2700 und 1450 v. Chr. auf Kreta blühten',
        'Die Spartaner während des Peloponnesischen Krieges',
        'Die Venezianer im 15. Jahrhundert',
        'Die Makedonen unter Philipp II.',
      ],
      hu: [
        'A minósziak, akik Krétán nagyjából i. e. 2700 és 1450 között virágoztak',
        'A spártaiak a peloponnészoszi háború idején',
        'A velenceiek a 15. században',
        'A makedónok II. Philipposz alatt',
      ],
      ru: [
        'Минойцы, чья культура расцветала на Крите примерно с 2700 по 1450 год до н. э.',
        'Спартанцы во время Пелопоннесской войны',
        'Венецианцы в XV веке',
        'Македоняне при Филиппе II',
      ],
      zh: [
        '米诺斯文明，约公元前2700年至公元前1450年在克里特岛繁盛一时',
        '伯罗奔尼撒战争时期的斯巴达人',
        '15世纪的威尼斯人',
        '腓力二世统治下的马其顿人',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Europe’s earliest literate maritime civilisation left behind Linear A tablets, palace workshops, and an enduring Cretan respect for sea trade and hospitality.',
      sr: 'Najstarija evropska pomorska civilizacija sa pismom ostavila je tablice linearnog pisma A, radionice i duboku kritsku tradiciju gostoprimstva.',
      es: 'La primera gran civilización marítima europea dejó tablillas en lineal A, talleres palaciegos y una honda cultura cretense ligada al mar.',
      de: 'Europas früheste maritime Hochkultur hinterließ Linear-A-Tafeln, Werkstätten und eine bis heute spürbare kretische Gastfreundschaft.',
      hu: 'Európa legkorábbi írásbeliséggel rendelkező tengeri civilizációja lineáris A táblákat, palotaműhelyeket és máig élő krétai vendégszeretetet hagyott ránk.',
      ru: 'Древнейшая морская цивилизация Европы оставила таблички линейного письма А, дворцовые мастерские и знаменитое критское гостеприимство.',
      zh: '这支欧洲最早的海洋文字文明留下了线形文字A泥板、宫廷作坊以及延续至今的克里特好客传统。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'gr-quiz-06-delphi-omphalos',
    category: 'Ancient Sanctuaries',
    question: {
      en: 'In ancient Greek cosmology, why was the mountain sanctuary of Delphi on the slopes of Mount Parnassus considered the "Omphalos" (navel of the world)?',
      sr: 'Zašto je u antičkoj grčkoj kosmologiji planinsko svetilište Delfi na padinama Parnasa smatrano „Omfalosom“ (pupkom sveta)?',
      es: 'En la cosmología griega antigua, ¿por qué el santuario de Delfos en el monte Parnaso era considerado el "Omphalos" (ombligo del mundo)?',
      de: 'Warum galt das Bergheiligtum Delphi an den Hängen des Parnass in der antiken griechischen Welt als „Omphalos“ (Nabel der Welt)?',
      hu: 'Az ókori görög világkép szerint miért tartották a Parnasszosz lejtőin fekvő delphoi szentélyt „Omphalosznak” (a világ köldökének)?',
      ru: 'Почему в древнегреческой космологии горное святилище Дельфы на склонах Парнаса считалось «Омфалом» (пупом земли)?',
      zh: '在古希腊宇宙观中，帕纳索斯山坡上的德尔菲圣地为何被称为“翁法洛斯”（世界之脐）？',
    },
    options: {
      en: [
        'Myth held that two eagles released by Zeus from opposite ends of the earth met precisely above Delphi',
        'It stood at the exact geographic midpoint of the Aegean Sea',
        'It was the highest snow-covered peak in mainland Greece',
        'All Olympic torch relays started from its bronze fountain',
      ],
      sr: [
        'Prema mitu, dva orla koja je Zevs pustio sa suprotnih krajeva zemlje srela su se tačno iznad Delfa',
        'Nalazilo se u tačnom geografskom središtu Egejskog mora',
        'Bilo je najviši snegom prekriven vrh kopnene Grčke',
        'Sve olimpijske štafete kretale su sa njegove bronzane fontane',
      ],
      es: [
        'Según el mito, dos águilas lanzadas por Zeus desde los extremos opuestos de la tierra se encontraron justo sobre Delfos',
        'Estaba en el centro geográfico exacto del mar Egeo',
        'Era la cumbre nevada más alta de la Grecia continental',
        'Todas las antorchas olímpicas partían de su fuente de bronce',
      ],
      de: [
        'Dem Mythos nach trafen sich dort zwei Adler, die Zeus von den entgegengesetzten Enden der Erde entsandt hatte',
        'Es lag genau im geografischen Mittelpunkt der Ägäis',
        'Es war der höchste schneebedeckte Gipfel des griechischen Festlands',
        'Alle olympischen Fackelläufe begannen an seinem Bronzebrunnen',
      ],
      hu: [
        'A mítosz szerint a Zeusz által a világ két ellentétes végéről elindított sasok pontosan Delphoi felett találkoztak',
        'Az Égei-tenger pontos földrajzi közepén állt',
        'Ez volt a kontinentális Görögország legmagasabb havas csúcsa',
        'Minden olimpiai fáklyafutás innen indult',
      ],
      ru: [
        'По мифу, два орла, выпущенные Зевсом с противоположных концов земли, встретились именно над Дельфами',
        'Оно находилось точно в географическом центре Эгейского моря',
        'Это была самая высокая заснеженная вершина материковой Греции',
        'От его бронзового источника начинались все олимпийские эстафеты',
      ],
      zh: [
        '神话传说宙斯从大地两端放飞的两只神鹰恰好在德尔菲上空相遇',
        '它恰好位于爱琴海的地理正中心',
        '它是希腊本土海拔最高的雪峰',
        '所有奥林匹克火炬接力都从这里的青铜泉出发',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'For over a thousand years, envoys from across the Mediterranean climbed the Sacred Way to consult Apollo’s oracle beneath the sheer Phaedriades cliffs.',
      sr: 'Više od hiljadu godina izaslanici iz celog Mediterana penjali su se Svetim putem da pitaju Apolonovo proročište pod strmim liticama Fedrijada.',
      es: 'Durante más de mil años, emisarios de todo el Mediterráneo ascendieron la Vía Sacra para consultar al oráculo de Apolo bajo los riscos Fedríades.',
      de: 'Über tausend Jahre lang stiegen Gesandte aus dem gesamten Mittelmeerraum die Heilige Straße hinauf, um unter den Phädriaden-Felsen das Orakel des Apollon zu befragen.',
      hu: 'Több mint ezer éven át érkeztek követek a Földközi-tenger minden részéről a Szent Úton Apollón jósdájához a Phaidriadesz-sziklák alá.',
      ru: 'Более тысячи лет послы со всего Средиземноморья поднимались по Священной дороге к оракулу Аполлона у скал Федриад.',
      zh: '千余年间，来自地中海各地的使节沿圣道攀登至悬崖之下，向阿波罗神谕求问吉凶。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'gr-quiz-07-chios-mastic',
    category: 'Aegean Craft & Gastronomy',
    question: {
      en: 'Which Greek island’s medieval fortified villages (Mastichochoria) are the only place on earth where aromatic mastic resin naturally "weeps" from Pistacia lentiscus trees?',
      sr: 'Na kom grčkom ostrvu srednjovekovna utvrđena sela (Mastihohorija) predstavljaju jedino mesto na svetu gde mirisna smola mastike prirodno „suzi“ iz drveća?',
      es: '¿En qué isla griega se encuentran los pueblos fortificados (Mastichochoria), único lugar del mundo donde la resina aromática de almáciga brota de forma natural?',
      de: 'Auf welcher griechischen Insel liegen die mittelalterlichen Wehrdörfer (Mastichochoria), der weltweit einzige Ort, an dem aromatisches Mastixharz natürlich gewonnen wird?',
      hu: 'Melyik görög sziget középkori erődített falvai (Masztihohória) az egyetlen hely a világon, ahol az aromás masztixgyanta természetesen kiválik a fákból?',
      ru: 'На каком греческом острове находятся средневековые укреплённые деревни (Мастихохория) — единственное место в мире, где естественно добывают ароматную смолу мастики?',
      zh: '哪座希腊岛屿的中世纪防御石村（Mastichochoria）是全球唯一天然产出芳香乳香脂（Mastic）的地方？',
    },
    options: {
      en: [
        'Southern Chios in the North Aegean',
        'Northern Corfu in the Ionian Sea',
        'Western Milos in the Cyclades',
        'Central Rhodes in the Dodecanese',
      ],
      sr: [
        'Južni Hios u severnom Egeju',
        'Severni Krf u Jonskom moru',
        'Zapadni Milos na Kikladima',
        'Centralni Rodos na Dodekanezu',
      ],
      es: [
        'El sur de Quíos, en el Egeo septentrional',
        'El norte de Corfú, en el mar Jónico',
        'El oeste de Milos, en las Cícladas',
        'El centro de Rodas, en el Dodecaneso',
      ],
      de: [
        'Süd-Chios in der Nordägäis',
        'Nord-Korfu im Ionischen Meer',
        'West-Milos in den Kykladen',
        'Zentral-Rhodos im Dodekanes',
      ],
      hu: [
        'Dél-Híosz az Észak-Égei-tengeren',
        'Észak-Korfu a Jón-tengeren',
        'Nyugat-Mílosz a Kükládokon',
        'Közép-Rodosz a Dodekanészoszon',
      ],
      ru: [
        'Южный Хиос в северной части Эгейского моря',
        'Северный Корфу в Ионическом море',
        'Западный Милос на Кикладах',
        'Центральный Родос на Додеканесе',
      ],
      zh: [
        '北爱琴海的希俄斯岛南部（Chios）',
        '爱奥尼亚海的科孚岛北部',
        '基克拉泽斯的米洛斯岛西部',
        '佐泽卡尼索斯的罗德岛中部',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'UNESCO-recognised mastic cultivation in villages such as Pyrgi and Mesta gives Greek desserts, liqueurs, and tsoureki brioche their unmistakable pine-and-cedar perfume.',
      sr: 'Uzgoj mastike pod zaštitom UNESCO-a u selima poput Pirgija i Meste daje grčkim poslasticama, likerima i curekiju prepoznatljivu aromu bora i kedra.',
      es: 'El cultivo de la almáciga reconocido por la UNESCO en Pyrgi y Mesta perfuma dulces griegos, licores y el brioche tsoureki con notas frescas de bosque.',
      de: 'Der UNESCO-geschützte Mastix-Anbau in Dörfern wie Pyrgi und Mesta verleiht griechischen Süßspeisen, Likören und Tsoureki ihr unverwechselbares Aroma.',
      hu: 'A Pürgihez és Mesztához hasonló falvak UNESCO-védett masztixkultúrája adja a görög likőrök és a tsoureki kalács jellegzetes, üde gyantaaromáját.',
      ru: 'Внесённое в список ЮНЕСКО выращивание мастики в Пирги и Месте придаёт греческим сладостям, ликёрам и сдобе цуреки неповторимый хвойный аромат.',
      zh: '皮尔吉和梅斯塔等村落的乳香栽培被列入联合国教科文组织非遗，为希腊甜点、利口酒和复活节甜面包赋予独特的松木清香。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'gr-quiz-08-zagori-stone-bridges',
    category: 'Epirus Mountains',
    question: {
      en: 'In the mountainous Zagori region of Epirus, what architectural landmarks link the 46 traditional slate-roofed stone villages across deep mountain gorges?',
      sr: 'U planinskoj oblasti Zagori u Epiru, koji arhitektonski spomenici povezuju 46 tradicionalnih kamenih sela preko dubokih planinskih klisura?',
      es: 'En la región montañosa de Zagori en Epiro, ¿qué joyas arquitectónicas conectan las 46 aldeas tradicionales de piedra sobre profundos desfiladeros?',
      de: 'Welche architektonischen Wahrzeichen verbinden im bergigen Zagori in Epirus die 46 traditionellen Steindörfer über tiefe Schluchten hinweg?',
      hu: 'Az epiruszi hegyvidéki Zagori régióban milyen építészeti emlékek kötik össze a 46 hagyományos kőfalut a mély szurdokok felett?',
      ru: 'Какие архитектурные памятники в горном районе Загори в Эпире соединяют 46 традиционных каменных деревень над глубокими ущельями?',
      zh: '在伊庇鲁斯山区的扎戈里（Zagori），哪类建筑瑰宝跨越深邃峡谷，将46座传统石板屋顶石村相连？',
    },
    options: {
      en: [
        'Graceful arched Ottoman-era stone bridges crafted by master Epirus stonemasons without mortar gaps',
        'Timber covered bridges painted in Aegean cobalt blue',
        'Roman brick viaducts dating from Emperor Hadrian',
        'Iron cable suspension footbridges built by silver miners',
      ],
      sr: [
        'Vitki lučni kameni mostovi iz 18. i 19. veka koje su gradili čuveni epirski majstori klesari',
        'Drveni natkriveni mostovi obojeni u egejsko plavu boju',
        'Rimski cigleni vijadukti iz doba cara Hadrijana',
        'Gvozdeni viseći mostovi koje su izgradili rudari srebra',
      ],
      es: [
        'Esbeltos puentes de piedra en arco construidos en los siglos XVIII y XIX por maestros canteros de Epiro',
        'Puentes cubiertos de madera pintados de azul cobalto',
        'Viaductos romanos de ladrillo de la época de Adriano',
        'Pasarelas colgantes de hierro construidas por mineros',
      ],
      de: [
        'Elegante steinerne Bogenbrücken aus dem 18. und 19. Jahrhundert, erbaut von berühmten Steinmetzen aus Epirus',
        'Überdachte Holzbrücken in Ägäis-Kobaltblau',
        'Römische Ziegelviadukte aus der Zeit Kaiser Hadrians',
        'Eiserne Hängestege ehemaliger Silberbergwerke',
      ],
      hu: [
        'Karcsú, 18–19. századi íves kőhidak, amelyeket az epiruszi kőfaragó mesterek emeltek',
        'Égei kékre festett fedett fahidak',
        'Hadrianus császár korából származó római téglaviaduktok',
        'Ezüstbányászok által épített vas függőhidak',
      ],
      ru: [
        'Изящные арочные каменные мосты XVIII–XIX веков, сложенные знаменитыми эпирскими мастерами-каменщиками',
        'Крытые деревянные мосты, выкрашенные в кобальтово-синий цвет',
        'Римские кирпичные виадуки времён императора Адриана',
        'Железные подвесные мостки серебряных рудников',
      ],
      zh: [
        '18至19世纪伊庇鲁斯石匠大师砌筑的优雅单孔及多孔石拱桥',
        '漆成爱琴海钴蓝色的木质廊桥',
        '哈德良皇帝时期的罗马砖石高架桥',
        '银矿工人修建的铁索吊桥',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Masterpiece spans like the three-arched Plakidas (Kalogeriko) and Kokkoris bridges frame the Vikos Gorge, one of the deepest limestone canyons in the world.',
      sr: 'Remek-dela poput trosvodnog mosta Plakidas (Kalogeriko) i mosta Kokoris uokviruju kanjon Vikos, jedan od najdubljih krečnjačkih kanjona na svetu.',
      es: 'Obras maestras como el puente de tres arcos de Plakidas (Kalogeriko) y el de Kokkoris enmarcan la garganta de Vikos, una de las más profundas del mundo.',
      de: 'Meisterwerke wie die dreibogige Plakidas-Brücke (Kalogeriko) und die Kokkoris-Brücke säumen die Vikos-Schlucht, eine der tiefsten Kalksteinschluchten der Erde.',
      hu: 'Olyan remekművek, mint a háromívű Plakidasz- (Kalogeriko-) és a Kokkorisz-híd, a világ egyik legmélyebb mészkőkanyonját, a Vikosz-szurdokot övezik.',
      ru: 'Шедевры вроде трёхарочного моста Плакидас (Калогерико) и моста Коккориса обрамляют ущелье Викос — один из самых глубоких каньонов мира.',
      zh: '三孔的普拉基达斯桥（Kalogeriko）和科科里斯石桥等杰作勾勒出世界最深石灰岩峡谷之一——维科斯峡谷的壮阔画卷。',
    },
    recommendedRecIds: [],
  },
];

// ============================================================================
// 2. GREECE USEFUL TIPS (6 Essential Insider Briefings, All 7 Languages)
// ============================================================================
export const GREECE_USEFUL_TIPS: UsefulTip[] = [
  {
    id: 'gr-tip-01-archaeological-timing',
    category: 'Heritage & Timing',
    title: 'Visit Major Sanctuaries at Opening Hour',
    description:
      'Timed-entry tickets are mandatory for the Acropolis of Athens. Book the 08:00 slot (or the final 90 minutes before sunset) to experience Pentelic marble in calm morning light before cruise crowds and midday heat arrive.',
    equivalentPhrases: '08:00 Entry · Hellenic Heritage App · Shaded Hat & Water',
    translations: {
      sr: {
        title: 'Posetite velika svetilišta odmah po otvaranju',
        description:
          'Ulaznice sa zakazanim terminom obavezne su za atinski Akropolj. Rezervišite termin u 08:00 ili poslednjih 90 minuta pred zalazak sunca radi mirnog svetla i izbegavanja podnevne vrućine.',
      },
      es: {
        title: 'Visita los grandes santuarios a primera hora',
        description:
          'La entrada con franja horaria es obligatoria en la Acrópolis de Atenas. Reserva a las 08:00 o en los últimos 90 minutos antes del atardecer para evitar el calor y los grupos.',
      },
      de: {
        title: 'Große Heiligtümer direkt zur Öffnung besuchen',
        description:
          'Für die Athener Akropolis sind Zeitfenster-Tickets verpflichtend. Buchen Sie 08:00 Uhr oder die letzten 90 Minuten vor Sonnenuntergang für klares Licht und Ruhe.',
      },
      hu: {
        title: 'A nagy szentélyeket nyitáskor látogasd meg',
        description:
          'Az athéni Akropoliszra időpontfoglalás kötelező. Foglalj 08:00 órára vagy naplemente előtti utolsó másfél órára a csendes fényekért és a déli hőség elkerüléséért.',
      },
      ru: {
        title: 'Посещайте главные святилища к открытию',
        description:
          'Для Акрополя в Афинах обязательны билеты по временным слотам. Бронируйте вход на 08:00 или за полтора часа до заката, чтобы застать мягкий свет и тишину.',
      },
      zh: {
        title: '开馆第一时间探访重要古圣地',
        description:
          '雅典卫城实行分时段预约购票。建议预订 08:00 首场或日落前90分钟入场，在柔和光线下避开游轮团与正午酷热。',
      },
    },
  },
  {
    id: 'gr-tip-02-taverna-sharing',
    category: 'Dining Etiquette',
    title: 'Order for the Middle of the Table ("Sti Mesi")',
    description:
      'Greek tavernas are built around shared abundance rather than strict individual courses. Order salads, seasonal greens (horta), fava, grilled octopus, and cheeses for the centre of the table—dishes arrive freshly cooked as soon as they are ready.',
    equivalentPhrases: 'Sti mesi (for the middle) · Horta (wild greens) · Meze sharing',
    translations: {
      sr: {
        title: 'Naručujte za sredinu stola („Sti mesi“)',
        description:
          'Grčke taverne zasnivaju se na zajedničkom deljenju jela. Naručite salate, sezonsko bilje (horta), favu, hobotnicu i sireve za sredinu stola — jela stižu čim su sveže pripremljena.',
      },
      es: {
        title: 'Pide platos al centro de la mesa («Sti mesi»)',
        description:
          'Las tabernas griegas giran en torno a compartir. Pide ensaladas, verduras silvestres (horta), fava, pulpo a la brasa y quesos al centro; llegan a la mesa recién hechos.',
      },
      de: {
        title: 'Für die Tischmitte bestellen („Sti mesi“)',
        description:
          'Griechische Tavernen leben vom gemeinsamen Teilen statt strenger Gänge. Bestellen Sie Salate, Wildkräuter (Horta), Fava, gegrillten Oktopus und Käse für die Mitte – alles kommt frisch aus der Küche.',
      },
      hu: {
        title: 'Rendelj az asztal közepére („Sti mesi”)',
        description:
          'A görög tavernák a közös megosztásról szólnak. Rendeljetek salátát, vadzöldséget (horta), favát, grillezett polipot és sajtokat középre – minden frissen, elkészültével érkezik.',
      },
      ru: {
        title: 'Заказывайте блюда в центр стола («Сти меси»)',
        description:
          'Греческие таверны созданы для совместной трапезы. Берите салаты, дикие травы (хорта), фаву, осьминога на гриле и сыры на всех — блюда приносят по мере готовности.',
      },
      zh: {
        title: '像当地人一样点菜分享（Sti mesi）',
        description:
          '希腊小酒馆讲究同桌分享而非分餐上菜。点上沙拉、时令野菜（Horta）、圣托里尼豌豆泥、烤章鱼与奶酪摆在桌中，厨师现做即上。',
      },
    },
  },
  {
    id: 'gr-tip-03-ferry-strategy',
    category: 'Island Mobility',
    title: 'Choose Conventional Ferries When Meltemi Blows',
    description:
      'Between mainland ports (Piraeus, Rafina, Lavrio) and the Cyclades, large conventional ferries handle summer winds gracefully and let you step onto open decks. Always arrive at the gate 30–45 minutes before departure.',
    equivalentPhrases: 'Piraeus Gates E1–E10 · Open-Deck Crossing · E-Ticket Check-in',
    translations: {
      sr: {
        title: 'Birajte velike trajekte kada duva meltemi',
        description:
          'Između kopnenih luka (Pirej, Rafina, Lavrio) i Kiklada veliki trajekti stabilnije podnose letnji vetar i nude otvorenu palubu. Dođite na gejt 30–45 minuta pre polaska.',
      },
      es: {
        title: 'Elige ferris convencionales cuando sopla el Meltemi',
        description:
          'Entre Pireo, Rafina o Lavrio y las Cícladas, los ferris grandes navegan con gran estabilidad y ofrecen cubierta abierta. Llega a la puerta 30–45 minutos antes de zarpar.',
      },
      de: {
        title: 'Bei Meltemi große konventionelle Fähren wählen',
        description:
          'Zwischen Piräus, Rafina oder Lavrio und den Kykladen fahren große Fähren deutlich ruhiger und bieten offene Sonnendecks. Finden Sie sich 30–45 Minuten vor Abfahrt am Gate ein.',
      },
      hu: {
        title: 'Erős Meltemi szélben válassz hagyományos kompot',
        description:
          'Pireusz, Rafina vagy Lavrio és a Kükládok között a nagy kompok stabilabban bírják a nyári szelet és nyitott fedélzetet kínálnak. Érkezz 30–45 perccel indulás előtt.',
      },
      ru: {
        title: 'При ветре Мельтеми выбирайте крупные паромы',
        description:
          'Между Пиреем, Рафиной, Лаврио и Кикладами большие паромы мягче переносят летнюю волну и позволяют гулять по открытой палубе. Приезжайте к причалу за 30–45 минут.',
      },
      zh: {
        title: '强风季优先选择传统大型渡轮',
        description:
          '往返比雷埃夫斯、拉菲纳等本土港口与基克拉泽斯群岛时，大型渡轮抗风平稳且可登甲板观海。请提前30至45分钟抵达登船口。',
      },
    },
  },
  {
    id: 'gr-tip-04-coffee-culture',
    category: 'Daily Ritual',
    title: 'Know Your Coffee: Freddo Espresso vs. Ellinikos',
    description:
      'Greek café culture moves at an unhurried pace. Order a "freddo espresso" (chilled double espresso whipped over ice) for warm afternoons, or traditional "ellinikos" brewed in a copper briki—specify sketos (unsweetened), metrios (medium), or glykos (sweet).',
    equivalentPhrases: 'Sketos (no sugar) · Metrios (medium) · Freddo Espresso',
    translations: {
      sr: {
        title: 'Upoznajte grčku kafu: Fredo espreso i elinikos',
        description:
          'Grčka kultura kafe je bez žurbe. Za topla popodneva naručite fredo espreso sa ledom, a za tradiciju elinikos iz džezve — recite sketos (bez šećera), metrios (srednja) ili glikos (slatka).',
      },
      es: {
        title: 'Elige tu café: Freddo Espresso o Ellinikós',
        description:
          'El café en Grecia se disfruta sin prisas. Pide freddo espresso en tardes cálidas o ellinikós tradicional indicando sketos (sin azúcar), metrios (medio) o glykos (dulce).',
      },
      de: {
        title: 'Kaffeekultur: Freddo Espresso oder Ellinikos',
        description:
          'Griechische Kaffeekultur kennt keine Eile. Bestellen Sie nachmittags einen eisgekühlten Freddo Espresso oder klassischen Ellinikos: sketos (ungesüßt), metrios (mittel) oder glykos (süß).',
      },
      hu: {
        title: 'Ismerd a görög kávét: Freddo Espresso és Ellinikosz',
        description:
          'Meleg délutánokon kérj jeges freddo espressót, hagyományos élményhez pedig ellinikoszt: sketos (cukor nélkül), metrios (közepes) vagy glykos (édes).',
      },
      ru: {
        title: 'Кофейный ритуал: фреддо эспрессо и эллиникос',
        description:
          'В жаркий день берите ледяной фреддо эспрессо, а для классики — кофе по-гречески (эллиникос): скетос (без сахара), метриос (средний) или гликос (сладкий).',
      },
      zh: {
        title: '读懂希腊咖啡：冰打浓缩与传统铜壶咖啡',
        description:
          '午后酷暑来一杯冰打双份浓缩（Freddo Espresso）；若品传统铜壶希腊咖啡（Ellinikos），可说明 sketos（无糖）、metrios（微甜）或 glykos（甜）。',
      },
    },
  },
  {
    id: 'gr-tip-05-monastery-attire',
    category: 'Cultural Respect',
    title: 'Modest Dress for Living Monasteries',
    description:
      'Monasteries at Meteora, Patmos, and the Peloponnese are active spiritual communities, not mere museums. Shoulders must be covered, men wear long trousers, and women wear knee-length or longer skirts (wraps are usually lent at the entrance).',
    equivalentPhrases: 'Covered Shoulders · Quiet Voices · No Flash Inside',
    translations: {
      sr: {
        title: 'Pristojna odeća za žive manastire',
        description:
          'Manastiri na Meteorima, Patmosu i Peloponezu su aktivne duhovne zajednice. Ramena moraju biti pokrivena, muškarci nose duge pantalone, a žene dužu suknju (marame se obično pozajmljuju na ulazu).',
      },
      es: {
        title: 'Vestimenta respetuosa en monasterios activos',
        description:
          'Los monasterios de Meteora, Patmos y el Peloponeso son comunidades vivas. Se piden hombros cubiertos, pantalón largo para hombres y falda larga para mujeres (suelen prestar pañuelos en la entrada).',
      },
      de: {
        title: 'Angemessene Kleidung für aktive Klöster',
        description:
          'Die Klöster von Meteora, Patmos und dem Peloponnes sind lebendige Gemeinschaften. Schultern bedecken, lange Hosen für Männer und knielange Röcke für Frauen (Tücher gibt es oft am Eingang).',
      },
      hu: {
        title: 'Visszafogott öltözet a működő kolostorokban',
        description:
          'A Meteorák, Pátmosz és a Peloponnészosz kolostorai aktív közösségek. A vállakat takarni kell, férfiaknak hosszú nadrág, nőknek térd alatti szoknya ajánlott.',
      },
      ru: {
        title: 'Скромная одежда для действующих монастырей',
        description:
          'Монастыри Метеоры, Патмоса и Пелопоннеса — живые обители. Плечи должны быть закрыты, мужчинам нужны длинные брюки, женщинам — юбка ниже колен (накидки обычно выдают у входа).',
      },
      zh: {
        title: '参观在用修道院请着装端庄',
        description:
          '迈泰奥拉、帕特莫斯与伯罗奔尼撒的修道院仍是活跃的宗教圣地。需遮盖双肩，男士穿长裤，女士穿及膝以上长裙（入口处通常提供借用围裙）。',
      },
    },
  },
  {
    id: 'gr-tip-06-indigenous-wines',
    category: 'Wine & Cellars',
    title: 'Explore Greece’s Indigenous Grape Varieties',
    description:
      'Skip international grapes and ask sommeliers for Greece’s noble natives: volcanic Assyrtiko (Santorini), perfumed Moschofilero (Mantinia), structured Xinomavro (Naoussa), velvety Agiorgitiko (Nemea), and Vidiano (Crete).',
    equivalentPhrases: 'Assyrtiko · Xinomavro · Agiorgitiko',
    translations: {
      sr: {
        title: 'Otkrijte autohtone grčke sorte grožđa',
        description:
          'Tražite od somelijera plemenite domaće sorte: vulkanski Asirtiko (Santorini), mirisni Moshofilero (Mantinija), plemeniti Ksinomavro (Nausa), baršunasti Agiorgitiko (Nemeja) i Vidijano (Krit).',
      },
      es: {
        title: 'Explora las uvas autóctonas de Grecia',
        description:
          'Pregunta por variedades griegas milenarias: Assyrtiko volcánico (Santorini), Moschofilero aromático (Mantinia), Xinomavro estructurado (Naoussa), Agiorgitiko (Nemea) y Vidiano (Creta).',
      },
      de: {
        title: 'Griechenlands autochthone Rebsorten entdecken',
        description:
          'Fragen Sie nach edlen heimischen Sorten: vulkanischer Assyrtiko (Santorin), duftiger Moschofilero (Mantinia), eleganter Xinomavro (Naoussa), samtiger Agiorgitiko (Nemea) und Vidiano (Kreta).',
      },
      hu: {
        title: 'Fedezd fel Görögország őshonos szőlőfajtáit',
        description:
          'Kérj helyi fajtákat: vulkáni Assyrtiko (Szantorini), illatos Moschofilero (Mantinia), nemes Xinomavro (Naoussa), bársonyos Agiorgitiko (Nemea) és Vidiano (Kréta).',
      },
      ru: {
        title: 'Откройте автохтонные сорта винограда Греции',
        description:
          'Попросите сомелье налить местные сорта: вулканический Ассиртико (Санторини), ароматный Мосхофилеро (Мантинея), благородный Ксиномавро (Науса), бархатный Агиоргитико (Немея) и Видиано (Крит).',
      },
      zh: {
        title: '探索希腊古老原生葡萄品种',
        description:
          '不妨品尝希腊千年原生名种：圣托里尼火山白阿斯提可（Assyrtiko）、曼提尼亚花香莫斯霍菲莱罗、纳乌萨红酒西诺玛洛（Xinomavro）、内梅阿阿吉奥吉提科与克里特维迪亚诺。',
      },
    },
  },
];

// ============================================================================
// 3. GREECE DID YOU KNOW (5 Cultural Revelations, All 7 Languages)
// ============================================================================
export const GREECE_DID_YOU_KNOW: DidYouKnow[] = [
  {
    id: 'gr-dyk-01-coastline',
    fact: 'Greece has roughly 13,676 kilometres of coastline—the longest in the entire Mediterranean basin—with around 6,000 islands and islets, of which only 227 are inhabited.',
    whyItMatters:
      'Even in high summer, stepping one ferry hop beyond the headline ports reveals quiet fishing harbours and deserted coves.',
    translations: {
      sr: {
        fact: 'Grčka ima oko 13.676 kilometara obale — najdužu u čitavom Mediteranu — i oko 6.000 ostrva i hridi, od kojih je naseljeno samo 227.',
        whyItMatters:
          'Čak i usred leta, samo jedan trajekt dalje od najpoznatijih luka otvara mirne ribarske uvale bez gužve.',
      },
      es: {
        fact: 'Grecia suma unos 13.676 km de costa —la más extensa del Mediterráneo— y alrededor de 6.000 islas e islotes, de los que solo 227 están habitados.',
        whyItMatters:
          'Incluso en pleno verano, basta un corto trayecto en ferri más allá de los puertos célebres para hallar calas tranquilas.',
      },
      de: {
        fact: 'Griechenland besitzt rund 13.676 Kilometer Küstenlinie – die längste im gesamten Mittelmeerraum – mit etwa 6.000 Inseln und Inselchen, von denen nur 227 bewohnt sind.',
        whyItMatters:
          'Selbst im Hochsommer genügt eine einzige Fährverbindung abseits der Hauptrouten, um ruhige Fischerhäfen und stille Buchten zu finden.',
      },
      hu: {
        fact: 'Görögország mintegy 13 676 kilométeres partvonallal rendelkezik – a leghosszabbal a Földközi-tengeren –, és mintegy 6000 szigetéből csupán 227 lakott.',
        whyItMatters:
          'Még főszezonban is elég egyetlen kompugrás a legismertebb kikötőkön túlra, és máris csendes halászfalvakra és öblökre találsz.',
      },
      ru: {
        fact: 'Береговая линия Греции тянется примерно на 13 676 км — это абсолютный рекорд Средиземноморья; из около 6 000 островов и островков обитаемы лишь 227.',
        whyItMatters:
          'Даже в разгар лета один паромный переход от раскрученных портов открывает тихие рыбацкие гавани и уединённые бухты.',
      },
      zh: {
        fact: '希腊拥有约13,676公里海岸线——居地中海之首——分布着约6,000座岛屿与礁屿，其中仅227座有人居住。',
        whyItMatters:
          '即便盛夏旺季，只需从热门港口多乘一程渡轮，就能邂逅静谧的渔港与无人海湾。',
      },
    },
  },
  {
    id: 'gr-dyk-02-olive-trees',
    fact: 'Some olive trees on Crete—such as the monumental Vouves tree near Chania—are estimated to be over 3,000 years old and still bear olives every autumn.',
    whyItMatters:
      'Greek olive oil is not a condiment; it is a living culinary heritage poured generously over warm sourdough, wild greens, and grilled sea bream.',
    translations: {
      sr: {
        fact: 'Pojedina stabla masline na Kritu — poput čuvene masline u selu Vuves kod Hanje — stara su preko 3.000 godina i svake jeseni i dalje daju plod.',
        whyItMatters:
          'Grčko maslinovo ulje nije tek začin, već živa kulinarska baština koja se obilno sipa preko toplog hleba, bilja i sveže ribe.',
      },
      es: {
        fact: 'Algunos olivos de Creta —como el monumental olivo de Vouves cerca de Chania— superan los 3.000 años de edad y siguen dando fruto cada otoño.',
        whyItMatters:
          'El aceite de oliva griego es patrimonio vivo: se vierte con generosidad sobre pan tibio, verduras silvestres y pescado a la brasa.',
      },
      de: {
        fact: 'Einige Olivenbäume auf Kreta – etwa der monumentale Baum von Vouves nahe Chania – sind über 3.000 Jahre alt und tragen jeden Herbst weiterhin Früchte.',
        whyItMatters:
          'Griechisches Olivenöl ist gelebtes Kulturerbe, das großzügig über warmes Sauerteigbrot, Wildkräuter und frischen Fisch gegossen wird.',
      },
      hu: {
        fact: 'Kréta egyes olajfái – például a Haniához közeli Vouves monumentális fája – több mint 3000 évesek, és ma is minden ősszel teremnek.',
        whyItMatters:
          'A görög olívaolaj élő örökség, amelyet bőkezűen öntenek friss kenyérre, vadzöldségekre és grillezett tengeri halakra.',
      },
      ru: {
        fact: 'Некоторым оливковым деревьям на Крите — например, знаменитой оливе в деревне Вувес близ Ханьи — более 3 000 лет, и они до сих пор плодоносят каждую осень.',
        whyItMatters:
          'Греческое оливковое масло — живое наследие, которым щедро поливают тёплый хлеб, дикие травы и рыбу на гриле.',
      },
      zh: {
        fact: '克里特岛上的部分古橄榄树——如干尼亚附近的武韦斯（Vouves）古树——树龄逾三千年，如今每逢秋季依然硕果累累。',
        whyItMatters:
          '希腊橄榄油不仅是调味品，更是鲜活的饮食传承，慷慨淋在温热酸面包、时令野菜与碳烤海鱼之上。',
      },
    },
  },
  {
    id: 'gr-dyk-03-eighty-percent-mountains',
    fact: 'Nearly 80% of Greece is mountainous—making it one of the most rugged countries in Europe—stretching from Mount Olympus to the Pindus spine and Cretan White Mountains.',
    whyItMatters:
      'Beyond the beaches lies a remarkable alpine world of stone villages, chestnut forests, mountain cheeses, and crisp autumn hiking trails.',
    translations: {
      sr: {
        fact: 'Skoro 80% teritorije Grčke čine planine — od Olimpa i planinskog venca Pind do Belih planina na Kritu — što je čini jednom od najplaninskijih zemalja Evrope.',
        whyItMatters:
          'Iza plaža krije se izuzetan planinski svet kamenih sela, kestenovih šuma, planinskih sireva i jesenjih staza.',
      },
      es: {
        fact: 'Casi el 80 % de Grecia es montañoso —desde el monte Olimpo y el macizo del Pindo hasta las Montañas Blancas de Creta—, convirtiéndola en uno de los países más escarpados de Europa.',
        whyItMatters:
          'Más allá de las playas aguarda un mundo alpino de aldeas de piedra, bosques de castaños y quesos de altura.',
      },
      de: {
        fact: 'Fast 80 % Griechenlands sind gebirgig – vom Olymp über das Pindos-Gebirge bis zu den Weißen Bergen Kretas –, womit es zu den bergigsten Ländern Europas zählt.',
        whyItMatters:
          'Abseits der Strände wartet eine eindrucksvolle Bergwelt mit Steindörfern, Kastanienwäldern, Bergkäse und ruhigen Herbstwegen.',
      },
      hu: {
        fact: 'Görögország területének közel 80%-át hegyek borítják az Olümposztól a Pindosz-hegységen át Kréta Fehér-hegyeiig.',
        whyItMatters:
          'A tengerpartokon túl kőfalvak, gesztenyeerdők, hegyi sajtok és különleges őszi túraútvonalak világa vár.',
      },
      ru: {
        fact: 'Почти 80% территории Греции занимают горы — от Олимпа и хребта Пинд до Белых гор на Крите, что делает её одной из самых горных стран Европы.',
        whyItMatters:
          'Помимо пляжей, здесь скрыт удивительный горный мир каменных деревень, каштановых лесов и осенних троп.',
      },
      zh: {
        fact: '希腊近80%的国土为山地——从奥林匹斯山、品都斯山脉延伸至克里特白山——是欧洲最崎岖多山的国家之一。',
        whyItMatters:
          '在碧海白沙之外，还藏着石砌山村、板栗林、高山奶酪与清朗秋日徒步小径构成的另一重希腊。',
      },
    },
  },
  {
    id: 'gr-dyk-04-continuous-language',
    fact: 'Greek has the longest documented continuous written history of any living Indo-European language—spanning over 3,400 years from Mycenaean Linear B to modern Athenian street signs.',
    whyItMatters:
      'Words carved on 5th-century BCE marble steles in Athens still echo directly in everyday conversation across modern Greek cafés.',
    translations: {
      sr: {
        fact: 'Grčki jezik ima najdužu zabeleženu neprekidnu pisanu istoriju među živim indoevropskim jezicima — preko 3.400 godina, od mikenskog linearnog pisma B do savremene Atine.',
        whyItMatters:
          'Reči uklesane na mermernim stelama iz 5. veka p. n. e. i danas žive u svakodnevnom razgovoru po grčkim kafićima.',
      },
      es: {
        fact: 'El griego posee la historia escrita continua más larga de cualquier lengua indoeuropea viva: más de 3.400 años desde el lineal B micénico hasta la Atenas actual.',
        whyItMatters:
          'Las palabras grabadas en estelas de mármol del siglo V a. C. siguen resonando en las conversaciones cotidianas.',
      },
      de: {
        fact: 'Griechisch besitzt mit über 3.400 Jahren – von mykenischem Linear B bis ins heutige Athen – die längste durchgehend dokumentierte Schriftgeschichte aller lebenden indoeuropäischen Sprachen.',
        whyItMatters:
          'Begriffe aus antiken Marmorinschriften klingen noch heute im Alltag griechischer Cafés weiter.',
      },
      hu: {
        fact: 'A görög nyelv rendelkezik az élő indoeurópai nyelvek leghosszabb, több mint 3400 éves folyamatos írásos történetével a mükénéi lineáris B-től a mai Athénig.',
        whyItMatters:
          'Az i. e. 5. századi márványfeliratok szavai máig visszhangzanak a mindennapi görög beszélgetésekben.',
      },
      ru: {
        fact: 'Греческий язык обладает самой длинной непрерывной письменной историей среди живых индоевропейских языков — более 3 400 лет от микенского линейного письма Б до современных Афин.',
        whyItMatters:
          'Слова, высеченные на античных мраморных стелах, по-прежнему звучат в живой речи греческих кофеен.',
      },
      zh: {
        fact: '希腊语拥有现存印欧语系中最漫长且连贯的书面历史——从迈锡尼线形文字B到当代雅典街牌，绵延逾3,400年。',
        whyItMatters:
          '公元前5世纪雅典大理石碑上的词根，至今仍在希腊咖啡馆的日常交谈中鲜活回响。',
      },
    },
  },
  {
    id: 'gr-dyk-05-unesco-density',
    fact: 'Greece is home to 19 UNESCO World Heritage Sites—including the Acropolis, Delphi, Olympia, Delos, Meteora, Mount Athos, Mystras, Rhodes Old Town, and Corfu Old Town.',
    whyItMatters:
      'Classical antiquity, Byzantine spirituality, and Venetian maritime urbanism sit within a single scenic road trip or island voyage.',
    translations: {
      sr: {
        fact: 'Grčka ima 19 lokaliteta pod zaštitom UNESCO-a — uključujući Akropolj, Delfe, Olimpiju, Delos, Meteore, Svetu Goru, Mistru, Stari grad Rodos i Stari grad Krf.',
        whyItMatters:
          'Antika, vizantijska duhovnost i mletačko pomorsko graditeljstvo dostupni su u okviru jednog putovanja.',
      },
      es: {
        fact: 'Grecia alberga 19 sitios Patrimonio Mundial de la UNESCO, entre ellos la Acrópolis, Delfos, Olimpia, Delos, Meteora, el Monte Athos, Mistra, Rodas y Corfú.',
        whyItMatters:
          'La Antigüedad clásica, el legado bizantino y el urbanismo marítimo veneciano conviven en una sola ruta.',
      },
      de: {
        fact: 'Griechenland zählt 19 UNESCO-Welterbestätten – darunter Akropolis, Delphi, Olympia, Delos, Meteora, Berg Athos, Mystras sowie die Altstädte von Rhodos und Korfu.',
        whyItMatters:
          'Antike, byzantinische Geistigkeit und venezianische Hafenbaukunst lassen sich auf einer einzigen Reise erleben.',
      },
      hu: {
        fact: 'Görögország 19 UNESCO világörökségi helyszínnel büszkélkedhet, köztük az Akropolisszal, Delphoival, Olümpiával, Délosszal, a Meteorákkal, Rodosz és Korfu óvárosával.',
        whyItMatters:
          'Az ókor, a bizánci örökség és a velencei tengeri városépítészet egyetlen utazás alatt is összekapcsolható.',
      },
      ru: {
        fact: 'В Греции насчитывается 19 объектов Всемирного наследия ЮНЕСКО — включая Акрополь, Дельфы, Олимпию, Делос, Метеору, Афон, Мистру, Старый Родос и Корфу.',
        whyItMatters:
          'Античность, византийская духовность и венецианское градостроительство объединяются в одном маршруте.',
      },
      zh: {
        fact: '希腊拥有19处联合国教科文组织世界遗产，涵盖雅典卫城、德尔菲、奥林匹亚、提洛岛、迈泰奥拉、阿索斯山、米斯特拉斯、罗德古城与科孚古城。',
        whyItMatters:
          '一次陆海交织的旅程，即可串联古典文明、拜占庭精神世界与威尼斯海洋古城。',
      },
    },
  },
];

// ============================================================================
// 4. GREECE SLANG & SOCIAL CODES (6 Essential Greek Concepts, All 7 Languages)
// ============================================================================
export const GREECE_SLANG_TERMS: SlangTerm[] = [
  {
    id: 'gr-slang-filoxenia',
    word: 'Filoxenia',
    cyrillic: 'Φιλοξενία',
    phonetic: 'fee-loh-kseh-NEE-ah',
    meaning: {
      en: '“Love of the stranger” — heartfelt Greek hospitality',
      sr: '„Ljubav prema gostu“ — iskreno grčko gostoprimstvo',
      es: '«Amor al huésped» — hospitalidad griega de corazón',
      de: '„Liebe zum Fremden“ – herzliche griechische Gastfreundschaft',
      hu: '„Az idegen szeretete” – szívből jövő görög vendégszeretet',
      ru: '«Любовь к гостю» — сердечное греческое гостеприимство',
      zh: '“善待远客”——发自内心的希腊待客之道',
    },
    nuance: {
      en: 'Rooted in ancient belief that any traveller could be a god in disguise, filoxenia turns a routine taverna stop into a generous human welcome.',
      sr: 'Ukorenjena u antičkom verovanju da svaki putnik zaslužuje poštovanje, filoksenija pretvara običnu večeru u topao ljudski susret.',
      es: 'Enraizada en la tradición antigua de honrar al viajero, la filoxenia convierte una comida sencilla en un encuentro genuino.',
      de: 'Verwurzelt in der antiken Achtung vor Reisenden, macht Filoxenia aus jedem Tavernenbesuch eine herzliche Begegnung.',
      hu: 'Az ókori hagyományból fakad, amely szerint minden utazót tisztelet illet; egy egyszerű vacsorát is őszinte találkozássá tesz.',
      ru: 'Уходит корнями в античное почтение к путнику, превращая обычный визит в таверну в тёплую человеческую встречу.',
      zh: '源于古希腊敬重旅人的传统，让一次普通的酒馆小坐化作真诚温暖的款待。',
    },
    etiquetteTips: {
      en: 'Accept a complimentary dessert, fresh fruit, or small glass of raki/tsikoudia with a warm smile and “Efharisto poli” (Thank you very much).',
      sr: 'Prihvatite desert, sveže voće ili čašicu rakije od kuće uz osmeh i „Efharisto poli“ (Hvala lepo).',
      es: 'Acepta el postre, la fruta o el chupito de tsikoudia cortesía de la casa con una sonrisa y «Efjaristó polí».',
      de: 'Nehmen Sie ein aufs Haus gereichtes Dessert, Obst oder ein Gläschen Tsikoudia mit einem Lächeln und „Efcharistó polí“ an.',
      hu: 'Fogadd el mosolyogva a ház ajándék desszertjét, gyümölcsét vagy egy kis tsikoudiát egy szívélyes „Efhariszto poli” kíséretében.',
      ru: 'Принимайте комплимент от заведения — фрукты, десерт или рюмку цикудьи — с улыбкой и тёплым «Эфхаристо поли».',
      zh: '若店家赠送餐后甜点、鲜果或一杯克里特果酒，请微笑接受并道一声“Efharisto poli”（非常感谢）。',
    },
    example: {
      en: '“That little seaside taverna in Chania showed true filoxenia.”',
      sr: '„Ta mala taverna kraj mora u Hanji pokazala je pravu filokseniju.“',
      es: '«Aquella pequeña taberna junto al mar en Chania mostró verdadera filoxenia.»',
      de: '„Diese kleine Taverne am Meer in Chania lebte echte Filoxenia.“',
      hu: '„Az a kis tengerparti taverna Haniában valódi filoxeniát mutatott.”',
      ru: '«Та маленькая приморская таверна в Ханье показала подлинную филоксению».',
      zh: '“干尼亚海边那家小酒馆让我们体会到了真正的 Filoxenia。”',
    },
  },
  {
    id: 'gr-slang-kefi',
    word: 'Kefi',
    cyrillic: 'Κέφι',
    phonetic: 'KEH-fee',
    meaning: {
      en: 'Joyful high spirits & spontaneous warmth',
      sr: 'Dobro raspoloženje, vedrina i radost druženja',
      es: 'Alegría contagiosa, buen ánimo y disfrute compartido',
      de: 'Lebensfreude, Hochstimmung & unbeschwerte Wärme',
      hu: 'Jókedv, életöröm és felszabadult közösségi hangulat',
      ru: 'Душевный подъём, радость жизни и тёплое веселье',
      zh: '发自内心的愉悦兴致与欢聚氛围',
    },
    nuance: {
      en: 'Kefi cannot be scheduled—it appears when good company, honest food, sea breeze, and acoustic music align effortlessly.',
      sr: 'Kefi se ne može isplanirati — javlja se sam kada se spoje dobro društvo, ukusna hrana, morski povetarac i tiha muzika.',
      es: 'El kefi no se programa: surge de forma natural cuando coinciden buena compañía, mesa honesta, brisa marina y música.',
      de: 'Kefi lässt sich nicht planen – es entsteht von selbst, wenn gute Gesellschaft, ehrliche Küche, Meeresbrise und Musik zusammenfinden.',
      hu: 'A kefit nem lehet előre megtervezni – akkor születik meg, amikor jó társaság, finom ételek és élő zene találkoznak.',
      ru: 'Кефи нельзя запланировать: оно приходит само, когда совпадают душевная компания, вкусная еда, морской бриз и музыка.',
      zh: 'Kefi 无法刻意安排，当知己好友、地道菜肴、海风与弦乐自然交融时便油然而生。',
    },
    etiquetteTips: {
      en: 'Lean into the evening pace; never rush the bill when the table is still humming with conversation.',
      sr: 'Prepustite se večernjem ritmu; ne žurite sa računom dok razgovor za stolom još teče.',
      es: 'Déjate llevar por el ritmo de la velada; no apresures la cuenta mientras la sobremesa sigue viva.',
      de: 'Lassen Sie sich auf den Abendrhythmus ein und drängen Sie nicht auf die Rechnung, solange der Tisch lebendig plaudert.',
      hu: 'Engedd át magad az esti ritmusnak; ne siettesd a számlát, amíg élénk a beszélgetés az asztalnál.',
      ru: 'Поддержите неспешный ритм вечера и не торопитесь просить счёт, пока за столом кипит беседа.',
      zh: '顺应夜晚的悠然节奏，席间谈兴正浓时不必急着催结账。',
    },
    example: {
      en: '“By midnight in Syros, the whole square was full of kefi.”',
      sr: '„Do ponoći na Sirosu ceo trg je bio ispunjen pravim kefijem.“',
      es: '«A medianoche en Siros, toda la plaza rebosaba de kefi.»',
      de: '„Um Mitternacht auf Syros war der ganze Platz voller Kefi.“',
      hu: '„Éjfélre Szíroszon az egész tér megtelt kefivel.”',
      ru: '«К полуночи на Сиросе вся площадь была наполнена кефи».',
      zh: '“午夜的锡罗斯岛广场洋溢着满满的 Kefi。”',
    },
  },
  {
    id: 'gr-slang-meraki',
    word: 'Meraki',
    cyrillic: 'Μεράκι',
    phonetic: 'meh-RAH-kee',
    meaning: {
      en: 'Doing something with soul, creativity & devotion',
      sr: 'Raditi nešto sa dušom, ljubavlju i posvećenošću',
      es: 'Hacer algo con alma, pasión y mimo artesanal',
      de: 'Etwas mit Seele, Hingabe und Leidenschaft gestalten',
      hu: 'Valamit lélekkel, odaadással és művészi gondossággal alkotni',
      ru: 'Вкладывать душу, любовь и мастерство в своё дело',
      zh: '倾注灵魂、热忱与匠心去完成一件事',
    },
    nuance: {
      en: 'One of Greece’s most cherished words: it describes leaving a piece of yourself in a dish, a stone wall, a ceramic vessel, or a garden.',
      sr: 'Jedna od najlepših grčkih reči — znači ostaviti deo sebe u jelu, kamenom zidu, keramici ili vrtu.',
      es: 'Una de las palabras más queridas de Grecia: dejar una parte de uno mismo en un plato, una cerámica o un patio.',
      de: 'Eines der schönsten griechischen Wörter: ein Stück von sich selbst in ein Gericht, eine Keramik oder einen Garten zu legen.',
      hu: 'Görögország egyik legkedvesebb szava: önmagunk egy darabját beleadni egy ételbe, kerámiába vagy kertbe.',
      ru: 'Одно из самых тёплых греческих слов: оставить частицу себя в блюде, керамике, винограднике или доме.',
      zh: '希腊人最珍视的词汇之一，意指在料理、陶器、石墙或庭院中倾注自我与心血。',
    },
    etiquetteTips: {
      en: 'Complimenting a host or artisan by saying they work “me meraki” (with soul) is among the highest praises you can offer.',
      sr: 'Pohvaliti domaćina ili zanatliju da radi „me meraki“ (sa dušom) jedan je od najlepših komplimenata u Grčkoj.',
      es: 'Elogiar a un anfitrión o artesano diciendo que trabaja «me meraki» es uno de los mayores cumplidos en Grecia.',
      de: 'Einem Gastgeber oder Handwerker zu sagen, er arbeite „me meraki“, zählt zu den schönsten Komplimenten überhaupt.',
      hu: 'Ha egy házigazdát vagy kézművest azzal dicsérsz, hogy „me meraki” dolgozik, az az egyik legnagyobb elismerés.',
      ru: 'Сказать хозяину или мастеру, что он работает «ме мераки» (с душой), — один из лучших комплиментов в Греции.',
      zh: '称赞主人或手艺人做事“me meraki”（充满匠心灵魂），在希腊是极高的赞美。',
    },
    example: {
      en: '“Every hand-thrown bowl in this Sifnos workshop is made me meraki.”',
      sr: '„Svaka ručno pravljena posuda u ovoj radionici na Sifnosu rađena je me meraki.“',
      es: '«Cada cuenco de este taller en Sifnos está hecho me meraki.»',
      de: '„Jede Schale in dieser Werkstatt auf Sifnos entsteht me meraki.“',
      hu: '„Ebben a szifnoszi műhelyben minden tál me meraki készül.”',
      ru: '«Каждая чаша в этой мастерской на Сифносе сделана ме мераки».',
      zh: '“锡夫诺斯岛这家工坊里的每只手拉陶碗都满怀 Meraki。”',
    },
  },
  {
    id: 'gr-slang-siga-siga',
    word: 'Siga-siga',
    cyrillic: 'Σιγά-σιγά',
    phonetic: 'see-GAH see-GAH',
    meaning: {
      en: 'Slowly, gently — step by step without rush',
      sr: 'Polako, mirno — korak po korak bez žurbe',
      es: 'Poco a poco, sin prisa y con calma',
      de: 'Langsam, gemächlich – Schritt für Schritt ohne Eile',
      hu: 'Lassan, nyugodtan – lépésről lépésre, sietség nélkül',
      ru: 'Не спеша, потихоньку — шаг за шагом без суеты',
      zh: '慢慢来、不慌不忙——循序渐进的从容步调',
    },
    nuance: {
      en: 'Not laziness, but Mediterranean proportion: savouring the sunlit hour, trusting that everything essential gets done better without tension.',
      sr: 'Nije lenjost već mediteranska mera: uživanje u sunčanom satu i uverenje da se sve važno bolje uradi bez nervoze.',
      es: 'No es pereza, sino sentido mediterráneo de la medida: saborear el momento y hacer lo importante sin tensión.',
      de: 'Keine Trägheit, sondern mediterranes Augenmaß: den Moment auskosten und das Wesentliche ohne Hektik erledigen.',
      hu: 'Nem lustaság, hanem mediterrán arányérzék: kiélvezni a napfényes órát és feszültség nélkül haladni.',
      ru: 'Не лень, а средиземноморское чувство меры: умение смаковать момент и делать важное без суеты.',
      zh: '并非怠惰，而是地中海式的生活分寸：细品阳光时刻，相信从容更能把事做好。',
    },
    etiquetteTips: {
      en: 'Build buffer time between ferry arrivals and dinner reservations, and greet delays with good humour.',
      sr: 'Ostavite malo lufta između dolaska trajekta i rezervacija za večeru, a sitna kašnjenja dočekajte sa osmehom.',
      es: 'Deja margen entre la llegada del ferri y las cenas, y recibe pequeños retrasos con buen humor.',
      de: 'Planen Sie etwas Puffer zwischen Fähre und Abendessen ein und begegnen Sie kleinen Verzögerungen gelassen.',
      hu: 'Hagyj egy kis ráhagyást a komp érkezése és a vacsora között, és fogadd derűsen az apró csúszásokat.',
      ru: 'Оставляйте запас времени между паромом и ужином и встречайте мелкие задержки с улыбкой.',
      zh: '渡轮抵达与晚餐预订之间留出余量，遇上小延误时不妨报以微笑。',
    },
    example: {
      en: '“We climbed the Nafplio fortress steps siga-siga before sunset.”',
      sr: '„Popeli smo se stepenicama tvrđave u Nafpliju siga-siga pred zalazak sunca.“',
      es: '«Subimos los escalones de la fortaleza de Nauplia siga-siga antes del atardecer.»',
      de: '„Wir stiegen die Stufen der Festung von Nafplio siga-siga vor Sonnenuntergang hinauf.“',
      hu: '„Naplemente előtt siga-siga sétáltunk fel a nauplioni erőd lépcsőin.”',
      ru: '«Мы поднимались по ступеням крепости в Нафплионе сига-сига перед закатом».',
      zh: '“日落前，我们不慌不忙地（siga-siga）登上了纳夫普利翁城堡石阶。”',
    },
  },
  {
    id: 'gr-slang-parea',
    word: 'Parea',
    cyrillic: 'Παρέα',
    phonetic: 'pah-REH-ah',
    meaning: {
      en: 'Close circle of friends gathered to share life',
      sr: 'Blisko društvo okupljeno oko stola i razgovora',
      es: 'Grupo cercano de amigos reunidos para compartir la vida',
      de: 'Vertraute Freundesrunde, die gemeinsam Zeit und Ideen teilt',
      hu: 'Összetartó baráti társaság, amely közös élményekért gyűlik össze',
      ru: 'Близкий круг друзей, собравшихся разделить стол и беседу',
      zh: '围坐畅谈、分享生活的挚友小圈子',
    },
    nuance: {
      en: 'Parea is the social heartbeat of Greece—friends debating philosophy, cinema, or island politics over carafes of wine late into a warm evening.',
      sr: 'Parea je društveno srce Grčke — prijatelji koji uz bokal vina do kasno u noć razgovaraju o životu, muzici i putovanjima.',
      es: 'La parea es el pulso social de Grecia: amigos conversando largo y tendido sobre la vida en torno a una jarra de vino.',
      de: 'Parea ist der gesellschaftliche Herzschlag Griechenlands – Freunde, die bis spät in die Nacht bei einer Karaffe Wein das Leben teilen.',
      hu: 'A parea Görögország közösségi szívdobbanása – barátok, akik egy kancsó bor mellett késő estig beszélgetnek az életről.',
      ru: 'Пареа — социальное сердце Греции: друзья, до глубокой ночи беседующие обо всём на свете за графином вина.',
      zh: 'Parea 是希腊社交的灵魂——三五知己在温暖夜色里斟酒畅聊生活、艺术与远方。',
    },
    etiquetteTips: {
      en: 'In Greece, splitting a bill item-by-item feels overly formal among friends; sharing evenly or alternating rounds reflects parea spirit.',
      sr: 'U Grčkoj se u društvu retko deli račun po stavkama; ravnopravno deljenje ili čašćavanje na smenu odražava duh paree.',
      es: 'Entre amigos, dividir la cuenta plato por plato resulta demasiado rígido; repartir a partes iguales encaja mejor con la parea.',
      de: 'Unter Freunden wirkt das genaue Auseinanderrechnen der Rechnung ungewohnt; gleichmäßiges Teilen entspricht dem Geist der Parea.',
      hu: 'Barátok között szokatlan tételenként szétosztani a számlát; az egyenlő megosztás illik igazán a parea szelleméhez.',
      ru: 'В дружеской компании не принято скрупулёзно делить счёт по позициям — гораздо ближе духу пареи делить поровну.',
      zh: '朋友同桌聚餐时逐项AA显得过于生分，均摊或轮流请客更契合 Parea 精神。',
    },
    example: {
      en: '“Good food tastes twice as memorable with the right parea.”',
      sr: '„Dobra hrana ima dvostruko bolji ukus uz pravu pareu.“',
      es: '«La buena comida sabe el doble de bien con la parea adecuada.»',
      de: '„Gutes Essen bleibt mit der richtigen Parea doppelt so lange in Erinnerung.“',
      hu: '„A jó étel kétszer olyan emlékezetes a megfelelő pareával.”',
      ru: '«Хорошая еда вдвойне вкуснее в правильной парее».',
      zh: '“美食唯有与合拍的 Parea 共享，方才加倍难忘。”',
    },
  },
  {
    id: 'gr-slang-yamas',
    word: 'Yamas!',
    cyrillic: 'Γεια μας!',
    phonetic: 'YAH-mahs',
    meaning: {
      en: 'To our health! — the universal Greek toast',
      sr: 'U naše zdravlje! — univerzalna grčka zdravica',
      es: '¡A nuestra salud! — el brindis universal de Grecia',
      de: 'Auf unsere Gesundheit! – der universelle griechische Trinkspruch',
      hu: 'Egészségünkre! – az egyetemes görög köszöntő',
      ru: 'За наше здоровье! — универсальный греческий тост',
      zh: '祝我们健康！——希腊最通用的祝酒词',
    },
    nuance: {
      en: 'Short for “Stin ygeia mas” (To our health), it accompanies everything from chilled Assyrtiko and ouzo with ice to mountain herbal tea.',
      sr: 'Skraćeno od „Stin igija mas“ (U naše zdravlje), prati sve — od rashlađenog Asirtika i uza do planinskog čaja.',
      es: 'Abreviatura de «Stin ygeia mas», acompaña tanto una copa fría de Assyrtiko u ouzo como un té de montaña.',
      de: 'Kurzform von „Stin ygeia mas“ (Auf unsere Gesundheit) – passt zu gekühltem Assyrtiko und Ouzo ebenso wie zu Bergtee.',
      hu: 'A „Sztin ígia masz” rövidítése; hűtött Assyrtiko, ouzo és hegyi gyógytea mellé egyaránt illik.',
      ru: 'Сокращение от «Стин игия мас» (За наше здоровье) — звучит и над бокалом Ассиртико, и над рюмкой узо.',
      zh: '“Stin ygeia mas”（祝我们健康）的简称，无论是冰镇白葡萄酒、茴香酒还是山间草本茶皆适用。',
    },
    etiquetteTips: {
      en: 'Make brief eye contact as glasses clink—and if drinking ouzo or tsipouro, always pair it with savoury meze bites rather than drinking on an empty stomach.',
      sr: 'Pogledajte sagovornike u oči pri kucanju čašama, a uzo ili cipuro uvek pijte uz meze, nikada na prazan stomak.',
      es: 'Mira a los ojos al brindar y acompaña siempre el ouzo o tsipouro con bocados de meze.',
      de: 'Halten Sie beim Anstoßen kurz Blickkontakt – und genießen Sie Ouzo oder Tsipouro stets zusammen mit herzhaften Meze.',
      hu: 'Koccintáskor nézz a társaid szemébe, az ouzót vagy tsipourót pedig mindig meze falatok mellé kortyold.',
      ru: 'При чоканье смотрите в глаза собеседникам, а узо и ципуро всегда сопровождайте закусками мезе.',
      zh: '碰杯时与同伴眼神致意；饮用茴香酒（Ouzo）或果渣酒（Tsipouro）时务必佐以咸香小菜（Meze）。',
    },
    example: {
      en: '“Glasses raised over the caldera at dusk: Yamas!”',
      sr: '„Podignute čaše iznad kaldere u sumrak: Jamas!“',
      es: '«Copas en alto frente a la caldera al anochecer: ¡Yamas!»',
      de: '„Erhobene Gläser über der Caldera in der Abenddämmerung: Yamas!“',
      hu: '„Poharak a kaldera felett alkonyatkor: Yamas!”',
      ru: '«Поднятые бокалы над кальдерой на закате: Ямас!»',
      zh: '“暮色火山口前举杯共饮：Yamas！”',
    },
  },
];

// ============================================================================
// 5. GREECE 12-MONTH SEASONAL CALENDAR (Jan–Dec 2027, All 7 Languages)
// ============================================================================
export const GREECE_SEASONAL_TIPS: GreeceMonthlyCalendarCard[] = [
  {
    id: 'gr-jan',
    monthIndex: 0,
    setting: 'indoor',
    title: 'JANUARY 2027',
    subtitle: 'EPIPHANY HARBOURS & QUIET ATHENS MUSEUMS',
    image: selectorGreeceSantorini,
    highlights: [
      { label: 'Blessing of the Waters on Epiphany (6 Jan) in Piraeus & Nafplio' },
      { label: 'Uncrowded Acropolis Museum & National Archaeological Museum' },
      { label: 'Fireside stone tavernas in Zagori & Arachova' },
    ],
    mood: 'Crisp winter sun over marble temples, peaceful galleries, and cosy mountain hearths',
    translations: {
      sr: { title: 'JANUAR 2027', subtitle: 'BOGOJAVLJENJE U LUKAMA I MIRNI MUZEJI ATINE', mood: 'Vedro zimsko sunce nad mermernim hramovima, mirne galerije i topla planinska ognjišta' },
      es: { title: 'ENERO 2027', subtitle: 'EPIFANÍA EN LOS PUERTOS Y MUSEOS TRANQUILOS', mood: 'Sol nítido de invierno sobre templos de mármol, galerías serenas y chimeneas de montaña' },
      de: { title: 'JANUAR 2027', subtitle: 'EPIPHANIAS-HÄFEN & RUHIGE ATHENER MUSEEN', mood: 'Klare Wintersonne über Marmortempeln, entspannte Museen und warme Bergtavernen' },
      hu: { title: '2027. JANUÁR', subtitle: 'VÍZKERESZT A KIKÖTŐKBEN ÉS CSENDES MÚZEUMOK', mood: 'Tiszta téli napsütés márványtemplomok felett, nyugodt galériák és hegyi kandallók' },
      ru: { title: 'ЯНВАРЬ 2027', subtitle: 'КРЕЩЕНИЕ В ГАВАНЯХ И ТИХИЕ МУЗЕИ АФИН', mood: 'Ясное зимнее солнце над мраморными храмами, спокойные залы и уютные горные очаги' },
      zh: { title: '2027年1月', subtitle: '港口主显节与静谧雅典博物馆', mood: '冬日晴空映照大理石神庙、从容逛展与山间壁炉暖意' },
    },
  },
  {
    id: 'gr-feb',
    monthIndex: 1,
    setting: 'indoor',
    title: 'FEBRUARY 2027',
    subtitle: 'ALMOND BLOSSOMS & APOKRIES CARNIVAL',
    image: selectorGreeceSantorini,
    highlights: [
      { label: 'Early white almond blossoms across Attica & Peloponnese hills' },
      { label: 'Apokries carnival parades in Patras, Naoussa & Rethymno' },
      { label: 'Thermal springs in Loutraki & Edipsos' },
    ],
    mood: 'First scent of spring blossoms, vibrant carnival traditions, and restorative thermal waters',
    translations: {
      sr: { title: 'FEBRUAR 2027', subtitle: 'CVETANJE BADEMA I KARNEVAL APOKRIJES', mood: 'Prvi miris prolećnog badema, karnevalske svečanosti i topli termalni izvori' },
      es: { title: 'FEBRERO 2027', subtitle: 'ALMENDROS EN FLOR Y CARNAVAL APOKRIES', mood: 'Primer aroma de floración primaveral, desfiles tradicionales y aguas termales' },
      de: { title: 'FEBRUAR 2027', subtitle: 'MANDELBLÜTE & APOKRIES-KARNEVAL', mood: 'Erste Frühlingsblüten, lebendige Karnevalstraditionen und wohltuende Thermalquellen' },
      hu: { title: '2027. FEBRUÁR', subtitle: 'MANDULAVIRÁGZÁS ÉS APOKRIESZ KARNEVÁL', mood: 'Korai tavaszi virágillat, színes karneváli hagyományok és gyógyító termálvizek' },
      ru: { title: 'ФЕВРАЛЬ 2027', subtitle: 'ЦВЕТЕНИЕ МИНДАЛЯ И КАРНАВАЛ АПОКРИЕС', mood: 'Первые весенние ароматы, яркие карнавальные шествия и целебные термальные источники' },
      zh: { title: '2027年2月', subtitle: '杏花初绽与希腊狂欢节', mood: '早春杏花清香、多彩狂欢巡游与舒缓温泉疗愈' },
    },
  },
  {
    id: 'gr-mar',
    monthIndex: 2,
    setting: 'mountain',
    title: 'MARCH 2027',
    subtitle: 'CLEAN MONDAY KITES & WILDFLOWER SANCTUARIES',
    image: selectorGreeceSantorini,
    highlights: [
      { label: 'Kathara Deftera (Clean Monday) kite flying & lagana flatbread' },
      { label: 'Scarlet poppies & wildflowers carpeting Delphi & Ancient Olympia' },
      { label: 'Greek Independence Day commemorations (25 March)' },
    ],
    mood: 'Verdant hills dotted with wild poppies, crisp hiking weather, and lively coastal picnics',
    translations: {
      sr: { title: 'MART 2027', subtitle: 'ČISTI PONEDELJAK I SVETILIŠTA U POLJSKOM CVEĆU', mood: 'Zelena brda pod divljim makovima, savršeno vreme za šetnju i primorski izleti' },
      es: { title: 'MARZO 2027', subtitle: 'LUNES LIMPIO Y SANTUARIOS ENTRE FLORES', mood: 'Colinas verdes cubiertas de amapolas, clima fresco para caminar y picnics costeros' },
      de: { title: 'MÄRZ 2027', subtitle: 'REINER MONTAG & BLÜHENDE HEILIGTÜMER', mood: 'Grüne Hügel voller Wildblumen, klares Wanderwetter und lebendige Küstenpicknicks' },
      hu: { title: '2027. MÁRCIUS', subtitle: 'TISZTA HÉTFŐ ÉS VIRÁGZÓ SZENTÉLYEK', mood: 'Vadvirágos zöld dombok, friss túraidő és tengerparti piknikek' },
      ru: { title: 'МАРТ 2027', subtitle: 'ЧИСТЫЙ ПОНЕДЕЛЬНИК И ЦВЕТУЩИЕ СВЯТИЛИЩА', mood: 'Зелёные склоны в диких маках, свежая погода для прогулок и пикники у моря' },
      zh: { title: '2027年3月', subtitle: '净周一放风筝与繁花古圣地', mood: '漫山野罂粟绽放、徒步气候宜人与海滨野餐时光' },
    },
  },
  {
    id: 'gr-apr',
    monthIndex: 3,
    setting: 'indoor_coastal',
    title: 'APRIL 2027',
    subtitle: 'GREEK ORTHODOX EASTER & ISLAND SPRING',
    image: selectorGreeceSantorini,
    highlights: [
      { label: 'Candlelit Epitaphios & Resurrection midnight in Corfu, Patmos & Hydra' },
      { label: 'Warm sunlit lunches in Nafplio & Monemvasia' },
      { label: 'Fresh spring herbs & Cretan botanical walks' },
    ],
    mood: 'Greece’s most luminous spiritual celebration, jasmine-scented lanes, and serene blue horizons',
    translations: {
      sr: { title: 'APRIL 2027', subtitle: 'VASKRS U GRČKOJ I OSTRVSKO PROLEĆE', mood: 'Najuzvišeniji praznik Grčke, ulice mirisne na jasmin i mirni plavi horizonti' },
      es: { title: 'ABRIL 2027', subtitle: 'PASCUA ORTODOXA Y PRIMAVERA INSULAR', mood: 'La celebración espiritual más luminosa de Grecia, aroma a jazmín y horizontes serenos' },
      de: { title: 'APRIL 2027', subtitle: 'GRIECHISCHES OSTERN & INSELFRÜHLING', mood: 'Griechenlands strahlendstes Fest im Kerzenschein, Jasminduft und ruhige Horizonte' },
      hu: { title: '2027. ÁPRILIS', subtitle: 'GÖRÖG HÚSVÉT ÉS SZIGETI TAVASZ', mood: 'Görögország legfényesebb ünnepe gyertyafényben, jázminillatú utcákkal és nyugodt tengerrel' },
      ru: { title: 'АПРЕЛЬ 2027', subtitle: 'ГРЕЧЕСКАЯ ПАСХА И ОСТРОВНАЯ ВЕСНА', mood: 'Самый светлый праздник Греции при свечах, аромат жасмина и безмятежная лазурь' },
      zh: { title: '2027年4月', subtitle: '希腊东正教复活节与海岛明春', mood: '烛光盈巷的盛大庆典、茉莉芬芳与清澈湛蓝海平线' },
    },
  },
  {
    id: 'gr-may',
    monthIndex: 4,
    setting: 'coastal',
    title: 'MAY 2027',
    subtitle: 'GOLDEN SHOULDER SEASON ACROSS THE AEGEAN',
    image: selectorGreeceSantorini,
    highlights: [
      { label: 'Ideal swimming & sailing in the Cyclades, Ionian & Dodecanese' },
      { label: 'Samaria Gorge opening in western Crete' },
      { label: 'Long outdoor dinners before peak summer arrivals' },
    ],
    mood: 'Arguably Greece’s finest month: warm seas, blooming bougainvillea, and unhurried island grace',
    translations: {
      sr: { title: 'MAJ 2027', subtitle: 'ZLATNA PREDSEZONA ŠIROM EGEJA', mood: 'Verovatno najlepši mesec u Grčkoj: toplo more, bugenvilije u cvatu i ostrvski mir' },
      es: { title: 'MAYO 2027', subtitle: 'TEMPORADA DORADA EN EL EGEO', mood: 'Posiblemente el mejor mes de Grecia: mar templado, buganvillas y calma isleña' },
      de: { title: 'MAI 2027', subtitle: 'GOLDENE NEBENSAISON IN DER ÄGÄIS', mood: 'Wohl Griechenlands schönster Monat: warmes Meer, blühende Bougainvillea und entspannte Inseln' },
      hu: { title: '2027. MÁJUS', subtitle: 'ARANY ELŐSZEZON AZ ÉGEI-TENGEREN', mood: 'Talán Görögország legszebb hónapja: meleg tenger, virágzó murvafürt és nyugodt szigetek' },
      ru: { title: 'МАЙ 2027', subtitle: 'ЗОЛОТОЙ БАРХАТНЫЙ СТАРТ НА ЭГЕЙСКОМ МОРЕ', mood: 'Пожалуй, лучший месяц в Греции: тёплое море, цветущие бугенвиллии и спокойные острова' },
      zh: { title: '2027年5月', subtitle: '爱琴海黄金平季', mood: '堪称希腊最美时节：海水回暖、三角梅盛放与悠然海岛风情' },
    },
  },
  {
    id: 'gr-jun',
    monthIndex: 5,
    setting: 'coastal',
    title: 'JUNE 2027',
    subtitle: 'EPIDAURUS FESTIVAL & LONG SUMMER TWILIGHTS',
    image: selectorGreeceSantorini,
    highlights: [
      { label: 'Athens Epidaurus Festival open-air classical drama & concerts' },
      { label: 'Crystal-clear Ionian coves on Paxos, Lefkada & Kefalonia' },
      { label: 'Open-air cinemas (therina) under starlit Athens skies' },
    ],
    mood: 'Radiant solstice light, ancient theatre beneath the stars, and exhilarating sea swims',
    translations: {
      sr: { title: 'JUN 2027', subtitle: 'FESTIVAL U EPIDAURU I DUGI LETNJI SUMRACI', mood: 'Blistavo junsko svetlo, antičko pozorište pod zvezdama i bistro more' },
      es: { title: 'JUNIO 2027', subtitle: 'FESTIVAL DE EPIDAURO Y CREPÚSCULOS LARGOS', mood: 'Luz radiante de solsticio, teatro clásico bajo las estrellas y aguas cristalinas' },
      de: { title: 'JUNI 2027', subtitle: 'EPIDAUROS-FESTIVAL & LANGE SOMMERABENDE', mood: 'Strahlendes Sonnenwendlicht, antikes Theater unter Sternen und glasklare Buchten' },
      hu: { title: '2027. JÚNIUS', subtitle: 'EPIDAURÓSZI FESZTIVÁL ÉS HOSSZÚ NYÁRI ESTÉK', mood: 'Ragyogó napfordulós fények, csillagfényes ókori színház és kristálytiszta tenger' },
      ru: { title: 'ИЮНЬ 2027', subtitle: 'ФЕСТИВАЛЬ В ЭПИДАВРЕ И ДОЛГИЕ СУМЕРКИ', mood: 'Сияющий свет солнцестояния, античный театр под звёздами и прозрачные бухты' },
      zh: { title: '2027年6月', subtitle: '埃皮达鲁斯艺术节与漫长夏暮', mood: '夏至灿烂日光、星空古剧场演出与清澈畅游' },
    },
  },
  {
    id: 'gr-jul',
    monthIndex: 6,
    setting: 'coastal',
    title: 'JULY 2027',
    subtitle: 'HIGH AEGEAN SUMMER & MOUNTAIN RETREATS',
    image: selectorGreeceSantorini,
    highlights: [
      { label: 'Early morning swims & breezy cliff walks on Milos, Sifnos & Naxos' },
      { label: 'Cool pine-shaded escapes in Pelion, Zagori & Halkidiki' },
      { label: 'Late-night village panigyria (patron-saint feasts) with live violin' },
    ],
    mood: 'Cicada choruses, turquoise anchorages, and joyful open-air island feasts after dusk',
    translations: {
      sr: { title: 'JUL 2027', subtitle: 'PUNO EGEJSKO LETO I PLANINSKA UTOČIŠTA', mood: 'Pesma cvrčaka, tirkizne uvale i radosne ostrvske seoske svečanosti u sumrak' },
      es: { title: 'JULIO 2027', subtitle: 'PLENO VERANO EGEO Y REFUGIOS DE MONTAÑA', mood: 'Canto de cigarras, fondeaderos turquesa y fiestas populares al aire libre al caer la noche' },
      de: { title: 'JULI 2027', subtitle: 'HOCHSOMMER IN DER ÄGÄIS & BERGFRISCHE', mood: 'Zikadengesang, türkisfarbene Buchten und fröhliche Dorffeste (Panigyria) nach Einbruch der Dunkelheit' },
      hu: { title: '2027. JÚLIUS', subtitle: 'ÉGEI FŐSZEZON ÉS HŰS HEGYI MENEDÉKEK', mood: 'Kabócaszó, türkizkék öblök és vidám esti szigeti ünnepek (panigüria)' },
      ru: { title: 'ИЮЛЬ 2027', subtitle: 'РАЗГАР ЭГЕЙСКОГО ЛЕТА И ГОРНАЯ ПРОХЛАДА', mood: 'Хор цикад, бирюзовые бухты и душевные ночные сельские праздники панигирия' },
      zh: { title: '2027年7月', subtitle: '爱琴海盛夏与山地避暑胜地', mood: '蝉鸣阵阵、碧蓝海湾与日落后欢腾的岛村传统庆典' },
    },
  },
  {
    id: 'gr-aug',
    monthIndex: 7,
    setting: 'coastal',
    title: 'AUGUST 2027',
    subtitle: 'AUGUST FULL MOON & DEKAPENTAVGOUSTOS',
    image: selectorGreeceSantorini,
    highlights: [
      { label: 'Assumption celebrations (15 Aug) across Tinos, Paros & Ikaria' },
      { label: 'August Full Moon free moonlit concerts at ancient archaeological sites' },
      { label: 'Quiet sandy bays in southern Crete & western Peloponnese' },
    ],
    mood: 'Moonlit marble ruins, warm midnight seas, and Greece’s most celebratory summer week',
    translations: {
      sr: { title: 'AVGUST 2027', subtitle: 'AVGUSTOVSKI PUN MESEC I VELIKA GOSPOJINA', mood: 'Antički hramovi pod mesečinom, toplo ponoćno more i vrhunac grčkog leta' },
      es: { title: 'AGOSTO 2027', subtitle: 'LUNA LLENA DE AGOSTO Y DEKAPENTÁVGOUSTOS', mood: 'Ruinas de mármol a la luz de la luna, mares cálidos y la semana más festiva del verano' },
      de: { title: 'AUGUST 2027', subtitle: 'AUGUST-VOLLMOND & MARIÄ HIMMELFAHRT', mood: 'Mondbeschienene Marmorruinen, warmes Mitternachtsmeer und festliche Sommernächte' },
      hu: { title: '2027. AUGUSZTUS', subtitle: 'AUGUSZTUSI TELIHOLD ÉS NAGYBOLDOGASSZONY', mood: 'Holdfényes márványromok, meleg éjféli tenger és a nyár legünnepibb hete' },
      ru: { title: 'АВГУСТ 2027', subtitle: 'АВГУСТОВСКОЕ ПОЛНОЛУНИЕ И УСПЕНИЕ', mood: 'Лунный свет на мраморных руинах, тёплое ночное море и главная праздничная неделя лета' },
      zh: { title: '2027年8月', subtitle: '八月满月夜与圣母升天节', mood: '月光下的古迹音乐会、温暖午夜海风与希腊最热烈的盛夏周' },
    },
  },
  {
    id: 'gr-sep',
    monthIndex: 8,
    setting: 'indoor_coastal',
    title: 'SEPTEMBER 2027',
    subtitle: 'VELVET SEA & NEMEA WINE HARVEST',
    image: selectorGreeceSantorini,
    highlights: [
      { label: 'Nemea Great Days wine harvest & Santorini cellar tastings' },
      { label: 'Calmest, warmest Aegean waters of the year with gentler sun' },
      { label: 'Scenic coastal drives across Mani Peninsula & Crete' },
    ],
    mood: 'Silky sea temperatures, ripe figs and grapes, and effortless golden-hour tranquility',
    translations: {
      sr: { title: 'SEPTEMBAR 2027', subtitle: 'BARŠUNASTO MORE I BERBA GROŽĐA U NEMEJI', mood: 'Najtoplije i najmirnije more u godini, zrele smokve, berba vina i zlatni sutoni' },
      es: { title: 'SEPTIEMBRE 2027', subtitle: 'MAR DE TERCIOPELO Y VENDIMIA EN NEMEA', mood: 'Aguas cálidas y serenas, higos maduros, vendimia y atardeceres dorados' },
      de: { title: 'SEPTEMBER 2027', subtitle: 'SAMTWEICHES MEER & WEINLESE IN NEMEA', mood: 'Warmes, ruhiges Wasser, reife Feigen, Weinlese und goldene Gelassenheit' },
      hu: { title: '2027. SZEPTEMBER', subtitle: 'BÁRSONYOS TENGER ÉS NEMEAI SZÜRET', mood: 'Az év legkellemesebb tengervize, érett füge, szüret és aranyló nyugalom' },
      ru: { title: 'СЕНТЯБРЬ 2027', subtitle: 'БАРХАТНОЕ МОРЕ И СБОР УРОЖАЯ В НЕМЕЕ', mood: 'Тёплая спокойная вода, спелый инжир, виноделие и мягкие золотые закаты' },
      zh: { title: '2027年9月', subtitle: '丝绒海面与内梅阿葡萄采收季', mood: '全年最温润平静的爱琴海、熟透无花果与金色暮光' },
    },
  },
  {
    id: 'gr-oct',
    monthIndex: 9,
    setting: 'mountain',
    title: 'OCTOBER 2027',
    subtitle: 'AUTUMN IN EPIRUS & SOUTHERN ISLAND SWIMS',
    image: selectorGreeceSantorini,
    highlights: [
      { label: 'Golden beech & plane forests framing Vikos Gorge & Zagori bridges' },
      { label: 'Warm autumn swimming on Crete, Rhodes & Karpathos' },
      { label: 'Early olive harvest & rakokazana (tsikoudia distillation) on Crete' },
    ],
    mood: 'Amber mountain gorges, lingering southern sun, and convivial autumn harvests',
    translations: {
      sr: { title: 'OKTOBAR 2027', subtitle: 'JESEN U EPIRU I KUPANJE NA JUŽNIM OSTRVIMA', mood: 'Zlatne šume kanjona Vikos, toplo jesenje sunce na Kritu i početak berbe maslina' },
      es: { title: 'OCTUBRE 2027', subtitle: 'OTOÑO EN EPIRO Y BAÑOS EN LAS ISLAS DEL SUR', mood: 'Bosques dorados en Vikos, sol otoñal en Creta y cosecha temprana de aceituna' },
      de: { title: 'OKTOBER 2027', subtitle: 'HERBST IN EPIRUS & BADEN IM SÜDEN', mood: 'Goldene Schluchtwälder im Zagori, späte Sonne auf Kreta und erste Olivenernte' },
      hu: { title: '2027. OKTÓBER', subtitle: 'ŐSZ EPIRUSZBAN ÉS DÉLI SZIGETI FÜRDŐZÉS', mood: 'Aranyló erdők a Vikosz-szurdokban, meleg krétai ősz és olívabetakarítás' },
      ru: { title: 'ОКТЯБРЬ 2027', subtitle: 'ОСЕНЬ В ЭПИРЕ И КУПАНИЕ НА ЮЖНЫХ ОСТРОВАХ', mood: 'Золотые леса ущелья Викос, мягкое солнце Крита и начало сбора оливок' },
      zh: { title: '2027年10月', subtitle: '伊庇鲁斯秋色与南岛暖泳', mood: '维科斯峡谷金秋层林、克里特暖阳与初榨橄榄采收' },
    },
  },
  {
    id: 'gr-nov',
    monthIndex: 10,
    setting: 'indoor',
    title: 'NOVEMBER 2027',
    subtitle: 'OLIVE PRESSES, ATHENS MARATHON & THESSALONIKI FILM',
    image: selectorGreeceSantorini,
    highlights: [
      { label: 'Athens Authentic Marathon along the historic 42.195 km route' },
      { label: 'Thessaloniki International Film Festival & waterfront gastronomy' },
      { label: 'Freshly pressed emerald-green olive oil across Messinia & Crete' },
    ],
    mood: 'Peppery new olive oil, cultural cinema nights, and authentic local city rhythm',
    translations: {
      sr: { title: 'NOVEMBAR 2027', subtitle: 'ULJARE, ATINSKI MARATON I SOLUNSKI FESTIVAL', mood: 'Sveže ceđeno maslinovo ulje, filmske večeri u Solunu i autentičan gradski ritam' },
      es: { title: 'NOVIEMBRE 2027', subtitle: 'ALMAZARAS, MARATÓN DE ATENAS Y CINE EN TESALÓNICA', mood: 'Aceite nuevo verde esmeralda, noches de cine y pulso urbano auténtico' },
      de: { title: 'NOVEMBER 2027', subtitle: 'ÖLMÜHLEN, ATHEN-MARATHON & THESSALONIKI-FILM', mood: 'Frisch gepresstes Olivenöl, Kinonächte am Meer und authentisches Stadtleben' },
      hu: { title: '2027. NOVEMBER', subtitle: 'OLÍVAPRÉSEK, ATHÉNI MARATON ÉS SZALONIKI FILMFESZTIVÁL', mood: 'Frissen préselt zöld olívaolaj, kulturális moziestek és valódi helyi ritmus' },
      ru: { title: 'НОЯБРЬ 2027', subtitle: 'МАСЛОБОЙНИ, АФИНСКИЙ МАРАФОН И КИНО В САЛОНИКАХ', mood: 'Свежевыжатое изумрудное масло, фестивальные показы и живой ритм городов' },
      zh: { title: '2027年11月', subtitle: '初榨橄榄油、雅典马拉松与塞萨洛尼基影节', mood: '辛香翠绿新榨橄榄油、海滨影展与地道城市律动' },
    },
  },
  {
    id: 'gr-dec',
    monthIndex: 11,
    setting: 'indoor',
    title: 'DECEMBER 2027',
    subtitle: 'ILLUMINATED HARBOUR BOATS & MELOMAKARONA',
    image: selectorGreeceSantorini,
    highlights: [
      { label: 'Traditional illuminated wooden karavakia (boats) in festive squares' },
      { label: 'Honey-drenched melomakarona & powdered kourabiedes in Athens & Thessaloniki' },
      { label: 'Snow-dusted fir villages of Arcadia, Metsovo & Mount Parnassus' },
    ],
    mood: 'Cinnamon-and-clove winter pastries, maritime holiday lights, and crisp mountain serenity',
    translations: {
      sr: { title: 'DECEMBAR 2027', subtitle: 'OSVETLJENI BRODIĆI I MEDENI MELOMAKARONA', mood: 'Zimski kolači sa cimetom i medom, praznični brodići u lukama i planinski mir' },
      es: { title: 'DICIEMBRE 2027', subtitle: 'BARCOS ILUMINADOS Y MELOMAKÁRONA', mood: 'Dulces de miel y canela, luces navideñas marineras y calma serrana' },
      de: { title: 'DEZEMBER 2027', subtitle: 'LEUCHTENDE BOOTE & HONIG-MELOMAKARONA', mood: 'Zimt- und Honiggebäck, maritime Weihnachtslichter und klare Bergruhe' },
      hu: { title: '2027. DECEMBER', subtitle: 'KIVILÁGÍTOTT HAJÓK ÉS MELOMAKARONA', mood: 'Fahéjas-mézes sütemények, tengerész ünnepi fények és havas hegyi falvak' },
      ru: { title: 'ДЕКАБРЬ 2027', subtitle: 'ОГНИ КОРАБЛИКОВ И МЕДОВЫЕ МЕЛОМАКАРОНА', mood: 'Медово-пряная выпечка, морская праздничная иллюминация и снежный уют гор' },
      zh: { title: '2027年12月', subtitle: '港湾灯船与蜂蜜香料饼', mood: '肉桂蜂蜜圣诞糕点、传统发光木船与初雪山村静谧' },
    },
  },
];
