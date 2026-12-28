/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Turkey — Exclusive Cultural Briefings, Quiz, Local Wisdom,
 * Social Codes & Turkish Expressions, and 12-Month Seasonal Calendar.
 *
 * Strictly Turkey-only across all 7 canonical languages (en, sr, de, es, hu, ru, zh):
 * zero references to Serbia, Montenegro, Croatia, Hungary, Spain, Greece, Belgrade, RSD, HUF, or EXPO 2027.
 */

import type { UsefulTip, DidYouKnow } from '../types';
import type { QuizQuestion } from './culturalQuizData';
import type { SlangTerm } from '../components/SlangCrypt';
import selectorTurkeyCappadocia from '../assets/images/selector_turkey_cappadocia_1798098538748.jpg';

export interface TurkeyMonthlyCalendarCard {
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
// 1. TURKEY CULTURAL QUIZ POOL (8 Questions across Turkey's Heritage Regions)
// ============================================================================
export const TURKEY_CULTURAL_QUIZ_POOL: QuizQuestion[] = [
  {
    id: 'tr-quiz-01-gobekli-tepe',
    category: 'Neolithic Heritage',
    question: {
      en: 'Near Şanlıurfa in southeastern Turkey, why did the 11,500-year-old carved limestone enclosures of Göbekli Tepe reshape human history?',
      sr: 'Zašto su 11.500 godina stari krugovi od klesanog krečnjaka u Gobekli Tepeu kod Šanliurfe promenili razumevanje ljudske istorije?',
      es: 'Cerca de Şanlıurfa, ¿por qué los recintos de piedra caliza tallada de Göbekli Tepe, de hace 11.500 años, transformaron la historia humana?',
      de: 'Warum veränderten die 11.500 Jahre alten Kalksteinkreise von Göbekli Tepe nahe Şanlıurfa unser Verständnis der Menschheitsgeschichte?',
      hu: 'Miért írták újra az emberiség történetét a Şanlıurfa közelében álló, 11 500 éves Göbekli Tepe faragott mészkő körei?',
      ru: 'Почему резные известняковые круги Гёбекли-Тепе близ Шанлыурфы возрастом 11 500 лет перевернули представления об истории человечества?',
      zh: '位于土耳其东南部尚勒乌尔法附近的哥贝克力石阵（Göbekli Tepe）距今约11,500年，为何改写了人类文明史？',
    },
    options: {
      en: [
        'Hunter-gatherers erected monumental T-shaped stone pillars roughly 6,000 years before Stonehenge, predating settled agriculture',
        'It was the first Roman marble amphitheatre built in Anatolia',
        'It served as the Ottoman Empire’s earliest astronomical observatory',
        'It was an underground Silk Road silver mint',
      ],
      sr: [
        'Lovci-sakupljači podigli su monumentalne kamene stubove u obliku slova T oko 6.000 godina pre Stounhendža, pre pojave zemljoradnje',
        'To je bio prvi rimski mermerni amfiteatar u Anadoliji',
        'Služio je kao prva osmanska astronomska opservatorija',
        'Bio je podzemna kovnica srebra na Putu svile',
      ],
      es: [
        'Cazadores-recolectores levantaron pilares monumentales en forma de T unos 6.000 años antes que Stonehenge, antes de la agricultura sedentaria',
        'Fue el primer anfiteatro romano de mármol en Anatolia',
        'Sirvió como el primer observatorio astronómico otomano',
        'Era una ceca subterránea de plata en la Ruta de la Seda',
      ],
      de: [
        'Jäger und Sammler errichteten monumentale T-förmige Steinpfeiler rund 6.000 Jahre vor Stonehenge – noch vor der sesshaften Landwirtschaft',
        'Es war das erste römische Marmor-Amphitheater in Anatolien',
        'Es diente als ältestes osmanisches Observatorium',
        'Es war eine unterirdische Silbermünzstätte der Seidenstraße',
      ],
      hu: [
        'Vadászó-gyűjtögetők emeltek monumentális T-alakú kőoszlopokat mintegy 6000 évvel Stonehenge előtt, még a letelepedett mezőgazdaság kezdete előtt',
        'Ez volt Anatólia első római márvány amfiteátruma',
        'Az Oszmán Birodalom legkorábbi csillagvizsgálója volt',
        'A Selyemút föld alatti ezüstpénzverdéje volt',
      ],
      ru: [
        'Охотники-собиратели возвели монументальные Т-образные каменные столбы примерно на 6 000 лет раньше Стоунхенджа — ещё до перехода к земледелию',
        'Это был первый римский мраморный амфитеатр в Анатолии',
        'Он служил первой османской астрономической обсерваторией',
        'Это был подземный монетный двор на Шёлковом пути',
      ],
      zh: [
        '狩猎采集者在定居农业诞生前就竖起了巨型T字石柱，比巨石阵早约六千年',
        '它是安纳托利亚最早的罗马大理石圆形剧场',
        '它曾是奥斯曼帝国最早的天文台',
        '它是丝绸之路上的地下银币铸造厂',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Carved with foxes, cranes, wild boars, and abstract symbols, Göbekli Tepe showed that shared ritual and monumental architecture inspired early communities before farming took root.',
      sr: 'Ukrašeni reljefima lisica, ždralova i divljih veprova, stubovi Gobekli Tepea pokazali su da je zajednički obred prethodio poljoprivredi.',
      es: 'Tallado con relieves de zorros, grullas y jabalíes, Göbekli Tepe reveló que el encuentro ritual impulsó las primeras comunidades antes que la agricultura.',
      de: 'Mit Reliefs von Füchsen, Kranichen und Wildschweinen bewies Göbekli Tepe, dass gemeinsames Ritual noch vor dem Ackerbau große Bauwerke hervorbrachte.',
      hu: 'A rókákat, darvakat és vaddisznókat ábrázoló domborművek megmutatták, hogy a közös rituálé és a monumentális építészet megelőzte a földművelést.',
      ru: 'Рельефы лисиц, журавлей и кабанов в Гёбекли-Тепе доказали, что совместные святилища появились у людей ещё до развития земледелия.',
      zh: '石柱上雕刻着狐狸、仙鹤与野猪浮雕，证明早在农耕兴起之前，人类就已为了共同仪式修建宏伟圣地。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'tr-quiz-02-hagia-sophia-dome',
    category: 'Istanbul Architecture',
    question: {
      en: 'When completed in 537 CE in Constantinople (modern Istanbul), what engineering breakthrough allowed Hagia Sophia’s vast central dome to appear suspended above a ring of 40 windows?',
      sr: 'Kada je 537. godine dovršena u Carigradu (današnjem Istanbulu), koje inženjersko rešenje je omogućilo da ogromna kupola Aja Sofije deluje kao da lebdi nad vencem od 40 prozora?',
      es: 'Al completarse en el año 537 en Constantinopla (hoy Estambul), ¿qué innovación permitió que la gran cúpula de Santa Sofía pareciera flotar sobre un anillo de 40 ventanas?',
      de: 'Welcher bautechnische Durchbruch ließ im Jahr 537 die gewaltige Kuppel der Hagia Sophia in Konstantinopel (Istanbul) scheinbar schwerelos über 40 Fenstern schweben?',
      hu: 'Milyen mérnöki újítás tette lehetővé 537-ben Konstantinápolyban (Isztambulban), hogy a Hagia Szophia hatalmas kupolája 40 ablak koszorúja felett lebegni látszódjon?',
      ru: 'Какое инженерное открытие 537 года в Константинополе (Стамбуле) позволило огромному куполу Святой Софии словно парить над кольцом из 40 окон?',
      zh: '公元537年在君士坦丁堡（今伊斯坦布尔）落成的圣索菲亚大教堂，凭借哪项建筑突破让宏伟穹顶仿佛悬浮在40扇采光窗之上？',
    },
    options: {
      en: [
        'Four giant curved triangular pendentives transferring the circular dome’s weight smoothly onto a square base of four massive piers',
        'Hidden wrought-iron chains hanging from cedar roof trusses',
        'Solid volcanic basalt arches quarried in Cappadocia',
        'A double wooden hull inspired by Byzantine warships',
      ],
      sr: [
        'Četiri ogromna trouglasta pandantifa koji težinu kružne kupole ravnomerno prenose na kvadratnu osnovu od četiri masivna stuba',
        'Skriveni gvozdeni lanci okačeni o kedrove grede',
        'Masivni lukovi od vulkanskog bazalta iz Kapadokije',
        'Dvostruka drvena konstrukcija po uzoru na vizantijske brodove',
      ],
      es: [
        'Cuatro pechinas triangulares curvas que transfieren el peso de la cúpula circular sobre una base cuadrada de cuatro grandes pilares',
        'Cadenas de hierro ocultas suspendidas de vigas de cedro',
        'Arcos macizos de basalto volcánico de Capadocia',
        'Un doble casco de madera inspirado en barcos bizantinos',
      ],
      de: [
        'Vier gewölbte dreieckige Pendentifs, die das Gewicht der runden Kuppel fließend auf vier gewaltige Pfeiler einer quadratischen Basis ableiten',
        'Verborgene Eisenketten an einem Zedernholzdachstuhl',
        'Massive Basaltbögen aus Kappadokien',
        'Eine doppelte Holzschale nach dem Vorbild byzantinischer Schiffe',
      ],
      hu: [
        'Négy ívelt háromszögű csegely (pendentív), amely a kerek kupola súlyát négy hatalmas pillérre vezeti át',
        'Cédrusgerendákra függesztett rejtett vasláncok',
        'Kappadókiából hozott tömör bazaltívek',
        'Bizánci hajótest mintájára készült kettős fahéj',
      ],
      ru: [
        'Четыре гигантских сферических паруса, плавно передающих вес круглого купола на квадратное основание из четырёх мощных пилонов',
        'Скрытые железные цепи, подвешенные к кедровым стропилам',
        'Монолитные арки из каппадокийского базальта',
        'Двойная деревянная оболочка по образцу византийских кораблей',
      ],
      zh: [
        '四座巨型曲面三角帆拱（Pendentives），将圆形穹顶的重量平稳传导至方形基座的四根巨柱上',
        '隐藏在雪松木桁架中的锻铁悬链',
        '采自卡帕多奇亚的整块火山玄武岩拱券',
        '仿照拜占庭战船建造的双层木质外壳',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Mathematicians Anthemius of Tralles and Isidore of Miletus perfected pendentive construction with lightweight porous bricks from Rhodes, inspiring Ottoman master architect Mimar Sinan a millennium later.',
      sr: 'Matematičari Antemije iz Trala i Isidor iz Mileta usavršili su pandantife uz lagane opeke sa Rodosa, inspirišući milenijum kasnije i velikog osmanskog graditelja Mimara Sinana.',
      es: 'Antemio de Trales e Isidoro de Mileto perfeccionaron las pechinas con ladrillos ligeros de Rodas, inspirando mil años después al gran arquitecto otomano Mimar Sinan.',
      de: 'Anthemios von Tralleis und Isidor von Milet nutzten Pendentifs und leichte Ziegel aus Rhodos – ein Vorbild, das ein Jahrtausend später auch Mimar Sinan inspirierte.',
      hu: 'Trallészi Anthemiosz és Milétoszi Izidor könnyű rodoszi téglával tökéletesítette a csegelyes kupolát, amely ezer évvel később Mimar Szinánt is megihlette.',
      ru: 'Анфимий Тралльский и Исидор Милетский применили паруса и лёгкий пористый кирпич с Родоса, вдохновив спустя тысячу лет великого османского зодчего Мимара Синана.',
      zh: '数学家特拉勒斯的安提莫斯与米利都的伊西多尔以帆拱结构搭配罗德岛轻质多孔砖造就奇迹，千年后更启发了奥斯曼建筑大师米马尔·希南。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'tr-quiz-03-cappadocia-tuff',
    category: 'Central Anatolia',
    question: {
      en: 'How did the fairy chimneys, painted rock churches, and multi-level underground cities of Cappadocia come into being?',
      sr: 'Kako su nastali vilinski dimnjaci, oslikane pećinske crkve i višespratni podzemni gradovi Kapadokije?',
      es: '¿Cómo se formaron las chimeneas de hadas, las iglesias rupestres pintadas y las ciudades subterráneas de Capadocia?',
      de: 'Wie entstanden die Feenkamine, bemalten Felsenkirchen und mehrstöckigen unterirdischen Städte Kappadokiens?',
      hu: 'Hogyan jöttek létre Kappadókia tündérkéményei, festett sziklatemplomai és többszintes föld alatti városai?',
      ru: 'Как появились «камины фей», расписные скальные церкви и многоуровневые подземные города Каппадокии?',
      zh: '卡帕多奇亚的精灵烟囱、彩绘岩窟教堂与多层地下城是如何形成的？',
    },
    options: {
      en: [
        'Ancient eruptions of Mount Erciyes and Mount Hasan deposited soft volcanic tuff capped by harder basalt, which wind carved and settlers hollowed by hand',
        'Retreating Ice Age glaciers scraped limestone ridges into conical towers',
        'Roman legions quarried marble cliffs to build imperial aqueducts',
        'Coral reefs uplifted from an inland Miocene sea',
      ],
      sr: [
        'Drevne erupcije vulkana Ercijes i Hasan nataložile su meki vulkanski tuf sa tvrđim bazaltnim kapama koje su vetar i ljudi oblikovali vekovima',
        'Glečeri iz ledenog doba izdubili su krečnjačke vrhove u kule',
        'Rimske legije su klesale mermerne litice za akvadukte',
        'Koralni grebeni izdignuti iz drevnog kopnenog mora',
      ],
      es: [
        'Antiguas erupciones de los montes Erciyes y Hasan depositaron toba volcánica blanda bajo basalto más duro, esculpida por el viento y excavada a mano',
        'Glaciares de la Edad de Hielo tallaron torres de piedra caliza',
        'Legiones romanas extrajeron mármol para sus acueductos',
        'Arrecifes de coral elevados de un antiguo mar interior',
      ],
      de: [
        'Uralte Ausbrüche von Erciyes und Hasan lagerten weichen Vulkantuff unter härterem Basalt ab, den Erosion formte und Bewohner von Hand aushöhlten',
        'Gletscher der Eiszeit schliffen Kalksteintürme aus dem Fels',
        'Römische Legionen bauten hier Marmor für Aquädukte ab',
        'Gehobene Korallenriffe eines prähistorischen Binnenmeeres',
      ],
      hu: [
        'Az Erciyes és a Hasan vulkánok ősi kitörései puha tufát és keményebb bazaltot halmoztak fel, amelyet a szél formált és az emberek kézzel vájtak ki',
        'A jégkorszaki gleccserek csiszolták kúp alakúra a mészkövet',
        'Római légiók fejtettek itt márványt vízvezetékekhez',
        'Egy ősi beltenger megemelkedett korallzátonyai',
      ],
      ru: [
        'Древние извержения вулканов Эрджиес и Хасан отложили мягкий туф под более твёрдым базальтом, который выточила эрозия и выдолбили люди',
        'Ледники ледникового периода высекли известняковые башни',
        'Римские легионы добывали здесь мрамор для акведуков',
        'Поднятые коралловые рифы древнего внутреннего моря',
      ],
      zh: [
        '埃尔吉耶斯山与哈桑山远古喷发沉积下柔软火山凝灰岩与坚硬玄武岩盖层，经风雨雕琢并由先民手工开凿而成',
        '冰川时期退缩的冰川刮削石灰岩山脊而成',
        '罗马军团开采大理石修建渡槽留下的采石场',
        '远古内海抬升形成的珊瑚礁岩柱',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Soft volcanic tuff hardens upon exposure to air, making it ideal for carving breathable rock dwellings, pigeon houses, Byzantine frescoed chapels in Göreme, and refuge cities like Derinkuyu.',
      sr: 'Meki tuf se na vazduhu stvrdnjava, pa je bio savršen za dubljenje kuća, golubarnika, vizantijskih crkava u Goremeu i podzemnog utočišta Derinkuju.',
      es: 'La toba blanda se endurece al contacto con el aire, permitiendo esculpir viviendas, iglesias bizantinas en Göreme y refugios subterráneos como Derinkuyu.',
      de: 'Der weiche Tuff härtet an der Luft aus – ideal für Felswohnungen, die byzantinischen Freskenkirchen von Göreme und Zufluchtsstädte wie Derinkuyu.',
      hu: 'A puha vulkáni tufa a levegőn megkeményedik, így tökéletes volt barlanglakások, Göreme bizánci kápolnái és Derinkuyu föld alatti menedéke számára.',
      ru: 'Мягкий туф твердеет на воздухе, что позволило вырезать жилые дома, византийские храмы Гёреме и многоярусные города-убежища вроде Деринкую.',
      zh: '柔软的火山凝灰岩接触空气后会逐渐硬化，因此成为格雷梅拜占庭壁画教堂、洞穴居所与代林库尤地下避难城的天然画布。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'tr-quiz-04-ephesus-celsus',
    category: 'Aegean Antiquity',
    question: {
      en: 'In the ancient Aegean marble city of Ephesus, what dual purpose did the iconic two-storey Library of Celsus serve when completed around 117 CE?',
      sr: 'U antičkom egejskom gradu Efesu, koju je dvostruku ulogu imala čuvena dvospratna Celzova biblioteka dovršena oko 117. godine?',
      es: 'En la antigua ciudad egea de Éfeso, ¿qué doble función cumplía la icónica Biblioteca de Celso terminada hacia el año 117 d. C.?',
      de: 'Welche doppelte Funktion erfüllte die berühmte zweistöckige Celsus-Bibliothek im antiken Ephesos nach ihrer Vollendung um 117 n. Chr.?',
      hu: 'Milyen kettős szerepet töltött be az ókori Epheszosz híres kétszintes Celsus-könyvtára i. sz. 117 körül?',
      ru: 'Какую двойную роль выполняла знаменитая двухъярусная Библиотека Цельса в античном Эфесе около 117 года н. э.?',
      zh: '在爱琴海大理石古城以弗所，公元117年前后落成的塞尔苏斯图书馆（Library of Celsus）肩负哪两项功能？',
    },
    options: {
      en: [
        'It held roughly 12,000 parchment scrolls while also standing as the monumental mausoleum of Roman Senator Tiberius Julius Celsus',
        'It served as a maritime lighthouse and grain exchange for harbour ships',
        'It functioned as an open-air medical theatre and thermal bath',
        'It housed the regional mint and silver treasury of Asia Minor',
      ],
      sr: [
        'Čuvala je oko 12.000 svitaka i istovremeno bila monumentalni mauzolej rimskog senatora Tiberija Julija Celza',
        'Služila je kao lučki svetionik i berza žita',
        'Bila je otvorena medicinska škola i termalno kupatilo',
        'U njoj su se nalazile kovnica i riznica Male Azije',
      ],
      es: [
        'Albergaba unos 12.000 rollos de pergamino y era a la vez el mausoleo monumental del senador romano Tiberio Julio Celso',
        'Actuaba como faro portuario y lonja de cereales',
        'Funcionaba como teatro médico al aire libre y terma',
        'Guardaba la casa de la moneda de Asia Menor',
      ],
      de: [
        'Sie beherbergte rund 12.000 Schriftrollen und diente zugleich als prachtvolles Mausoleum für den römischen Senator Tiberius Julius Celsus',
        'Sie diente als Hafenleuchtturm und Getreidebörse',
        'Sie war ein Freiluft-Hörsaal für Medizin und Thermalbad',
        'Sie verwahrte die Münzstätte und Schatzkammer Kleinasiens',
      ],
      hu: [
        'Mintegy 12 000 tekercset őrzött, miközben Tiberius Julius Celsus római szenátor monumentális mauzóleuma is volt',
        'Kikötői világítótoronyként és gabonatőzsdeként működött',
        'Szabadtéri orvosi színház és termálfürdő volt',
        'Kis-Ázsia ezüstkincstárát őrizte',
      ],
      ru: [
        'Она хранила около 12 000 свитков и одновременно служила монументальным мавзолеем римского сенатора Тиберия Юлия Цельса',
        'Она служила маяком и зерновой биржей для судов',
        'Она была медицинской школой и термальными банями',
        'В ней размещался монетный двор Малой Азии',
      ],
      zh: [
        '既珍藏约12,000卷羊皮书卷，同时也是罗马元老提比略·尤利乌斯·塞尔苏斯的宏伟陵寝',
        '兼作海港灯塔与谷物交易所',
        '既是露天医学剧场也是温泉浴场',
        '作为小亚细亚行省的铸币厂与银库',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Celsus’ marble sarcophagus rests directly beneath the apse, while double-walled corridors protected the fragile scrolls from Aegean humidity and summer heat.',
      sr: 'Celzov mermerni sarkofag počiva direktno ispod apside, dok su dvostruki zidovi štitili svitke od egejske vlage i letnje vrućine.',
      es: 'El sarcófago de mármol de Celso reposa bajo el ábside, mientras un ingenioso sistema de doble muro protegía los rollos de la humedad.',
      de: 'Der Marmorsarkophag des Celsus ruht direkt unter der Apsis, während doppelte Mauern die Schriftrollen vor Feuchtigkeit und Hitze schützten.',
      hu: 'Celsus márványszarkofágja közvetlenül az apszis alatt nyugszik, kettős falrendszer pedig védte a tekercseket a párától.',
      ru: 'Мраморный саркофаг Цельса покоится прямо под апсидой, а двойные стены берегли свитки от влажности и жары.',
      zh: '塞尔苏斯的大理石石棺安放于壁龛正下方，双层夹墙则巧妙隔绝了爱琴海湿气与盛夏高温以保护典籍。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'tr-quiz-05-pamukkale-travertines',
    category: 'Natural Wonders',
    question: {
      en: 'What creates the gleaming white terraced pools of Pamukkale (“Cotton Castle”) right beside the ancient Greco-Roman spa city of Hierapolis?',
      sr: 'Šta stvara blistavo bele kaskadne bazene Pamukalea („Pamučne tvrđave“) tik uz antički termalni grad Hijerapolis?',
      es: '¿Qué origina las terrazas blancas relucientes de Pamukkale («Castillo de Algodón») junto a la antigua ciudad termal de Hierápolis?',
      de: 'Was formt die strahlend weißen Kalksinterterrassen von Pamukkale („Baumwollschloss“) direkt neben der antiken Kurstadt Hierapolis?',
      hu: 'Mi hozza létre Pamukkale („Gyapotvár”) hófehér mészkőmedencéit az ókori Hierapolisz fürdővárosa mellett?',
      ru: 'Что образует ослепительно белые террасные бассейны Памуккале («Хлопковый замок») рядом с античным курортом Иераполис?',
      zh: '紧邻古希腊罗马温泉城希拉波利斯的棉花堡（Pamukkale），其洁白如雪的梯田水池是如何形成的？',
    },
    options: {
      en: [
        'Calcium-carbonate-rich thermal springs cooling down the cliffside and precipitating white travertine terraces over millennia',
        'Windblown Mediterranean sea salt crystallising over dry riverbeds',
        'Quarried white marble basins hand-carved by Pergamon kings',
        'Permanent glacial snowfields fed by subterranean ice caves',
      ],
      sr: [
        'Termalni izvori bogati kalcijum-karbonatom koji se hlade niz liticu i milenijumima talože bele travertinske terase',
        'Morska so naneta vetrom preko suvog rečnog korita',
        'Ručno isklesani mermerni bazeni kraljeva Pergama',
        'Večni glečerski sneg iz podzemnih ledenih pećina',
      ],
      es: [
        'Aguas termales ricas en carbonato cálcico que se enfrían por la ladera depositando terrazas de travertino blanco durante milenios',
        'Sal marina traída por el viento sobre cauces secos',
        'Estanques de mármol blanco tallados por los reyes de Pérgamo',
        'Nieve glaciar permanente alimentada por cuevas de hielo',
      ],
      de: [
        'Kalziumkarbonatreiche Thermalquellen, die am Hang abkühlen und über Jahrtausende weiße Travertinterrassen ablagern',
        'Vom Wind verwehtes Meersalz auf trockenen Flussbetten',
        'Handgefertigte Marmorbecken der Könige von Pergamon',
        'Ewige Schneefelder aus unterirdischen Eishöhlen',
      ],
      hu: [
        'Kalcium-karbonátban gazdag termálforrások, amelyek a hegyoldalon lehűlve évezredek alatt fehér travertin medencéket építenek',
        'Szél által hordott tengeri só kiszáradt folyómedreken',
        'Pergamon királyai által faragott márványmedencék',
        'Föld alatti jégbarlangok táplálta örök hómezők',
      ],
      ru: [
        'Богатые карбонатом кальция термальные источники, остывающие на склоне и тысячелетиями откладывающие белый травертин',
        'Морская соль, принесённая ветром на высохшие русла',
        'Высеченные пергамскими царями мраморные чаши',
        'Вечные снега из подземных ледяных пещер',
      ],
      zh: [
        '富含碳酸钙的温泉水顺崖壁流淌冷却，数千年来不断沉积出洁白的石灰华（Travertine）梯田',
        '海风吹拂地中海海盐在干涸河床上结晶而成',
        '帕加马国王下令人工开凿的白色大理石浴池',
        '地下冰洞滋养的永久冰川雪原',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'To protect the living mineral surface, visitors walk barefoot along designated channels—then swim among sunken Roman columns in Hierapolis’ warm Antique Pool.',
      sr: 'Radi zaštite osetljivog travertina posetioci hodaju bosi obeleženim stazama, a potom mogu plivati među potopljenim rimskim stubovima u Antičkom bazenu Hijerapolisa.',
      es: 'Para proteger el travertino vivo se camina descalzo por las zonas permitidas, antes de nadar entre columnas romanas sumergidas en la Piscina Antigua.',
      de: 'Zum Schutz des lebendigen Sinters betritt man die Terrassen barfuß – und kann danach im Antiken Pool von Hierapolis zwischen versunkenen römischen Säulen baden.',
      hu: 'Az élő mészkő védelmében a teraszokon mezítláb sétálnak a látogatók, majd Hierapolisz ókori medencéjében elsüllyedt római oszlopok között fürödhetnek.',
      ru: 'Чтобы сберечь хрупкий травертин, по террасам ходят босиком, а затем купаются среди античных мраморных колонн в тёплом бассейне Иераполиса.',
      zh: '为保护鲜活矿石表层，游客须赤足沿指定水道漫步，随后还可在希拉波利斯古温泉池中与沉没的罗马石柱共泳。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'tr-quiz-06-gaziantep-gastronomy',
    category: 'Anatolian Gastronomy',
    question: {
      en: 'Which historic southeastern city became Turkey’s first UNESCO Creative City of Gastronomy, famed for emerald-green pistachios, 40-layer baklava, and copper craft bazaars?',
      sr: 'Koji istorijski grad na jugoistoku Turske je postao prvi turski UNESCO Kreativni grad gastronomije, čuven po zelenim pistaćima, baklavi od 40 kora i bakarnim zanatima?',
      es: '¿Qué ciudad histórica del sureste se convirtió en la primera Ciudad Creativa de la Gastronomía de la UNESCO en Turquía, célebre por sus pistachos verdes y su baklava?',
      de: 'Welche historische Stadt im Südosten wurde die erste UNESCO-Kreativstadt der Gastronomie in der Türkei, berühmt für smaragdgrüne Pistazien und 40-lagige Baklava?',
      hu: 'Melyik történelmi délkeleti város lett Törökország első UNESCO Gasztronómiai Kreatív Városa, híres smaragdzöld pisztáciájáról és 40 rétegű baklavájáról?',
      ru: 'Какой исторический город на юго-востоке стал первым в Турции Гастрономическим городом ЮНЕСКО, знаменитым изумрудными фисташками и сорокаслойной пахлавой?',
      zh: '哪座土耳其东南部历史名城凭借翠绿开心果、40层手工果仁蜜饼（Baklava）与红铜匠市集，成为土耳其首座联合国教科文组织“美食之都”？',
    },
    options: {
      en: ['Gaziantep', 'Bodrum', 'Trabzon', 'Çanakkale'],
      sr: ['Gaziantep', 'Bodrum', 'Trabzon', 'Čanakale'],
      es: ['Gaziantep', 'Bodrum', 'Trebisonda', 'Çanakkale'],
      de: ['Gaziantep', 'Bodrum', 'Trabzon', 'Çanakkale'],
      hu: ['Gaziantep', 'Bodrum', 'Trabzon', 'Çanakkale'],
      ru: ['Газиантеп', 'Бодрум', 'Трабзон', 'Чанаккале'],
      zh: ['加济安泰普（Gaziantep）', '博德鲁姆', '特拉布宗', '恰纳卡莱'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Sitting along ancient Silk Road spice routes, Gaziantep preserves more than 400 regional dishes alongside the Zeugma Mosaic Museum’s luminous Roman floor mosaics.',
      sr: 'Na drevnom Putu svile, Gaziantep čuva preko 400 autentičnih jela uz čuveni Muzej mozaika Zeugma sa rimskim podnim mozaicima.',
      es: 'Enclavada en la antigua Ruta de la Seda, Gaziantep conserva más de 400 recetas locales junto al extraordinario Museo de Mosaicos de Zeugma.',
      de: 'An der alten Seidenstraße gelegen, pflegt Gaziantep über 400 regionale Gerichte – gleich neben dem berühmten Zeugma-Mosaikmuseum.',
      hu: 'Az egykori Selyemút mentén fekvő Gaziantep több mint 400 helyi fogást őriz, a világhírű Zeugma Mozaikmúzeum szomszédságában.',
      ru: 'Расположенный на древнем Шёлковом пути Газиантеп бережёт более 400 традиционных блюд, а рядом хранит шедевры Музея мозаик Зеугмы.',
      zh: '坐落于古丝路香料商道的加济安泰普传承着逾400道地方名菜，更拥有珍藏罗马马赛克杰作的泽乌玛马赛克博物馆。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'tr-quiz-07-lycian-way-gulet',
    category: 'Turquoise Coast',
    question: {
      en: 'What traditional hand-built wooden sailing vessel—crafted for centuries in shipyards of Bodrum, Bozburun, and Fethiye—is synonymous with unhurried Blue Voyages along Turkey’s Turquoise Coast?',
      sr: 'Koji tradicionalni ručno građeni drveni jedrenjak iz brodogradilišta Bodruma, Bozburuna i Fetija je simbol plavih krstarenja duž turske Tirkizne obale?',
      es: '¿Qué embarcación tradicional de madera construida a mano en Bodrum, Bozburun y Fethiye es sinónimo de la Travesía Azul por la Costa Turquesa?',
      de: 'Welches traditionelle handgefertigte Holzsegelschiff aus den Werften von Bodrum, Bozburun und Fethiye steht für die Blaue Reise entlang der Türkisküste?',
      hu: 'Melyik hagyományos, Bodrum, Bozburun és Fethiye műhelyeiben kézzel épített fa vitorlás jelképezi a Türkiz-part Kék Utazásait?',
      ru: 'Какое традиционное деревянное парусное судно, веками строящееся на верфях Бодрума, Бозбуруна и Фетхие, стало символом Голубого круиза по Бирюзовому берегу?',
      zh: '数百年来由博德鲁姆、博兹布伦与费特希耶造船厂手工打造的哪类传统木质帆船，是土耳其绿松石海岸“蓝色航程”的象征？',
    },
    options: {
      en: [
        'The Gulet, with wide pine-and-teak sun decks designed to anchor in quiet pine-fringed bays',
        'The Venetian Gondola adapted for open Mediterranean crossings',
        'The Viking Longship introduced by Varangian traders',
        'The Iron Steam Clipper of the Black Sea',
      ],
      sr: [
        'Gulet, sa širokom drvenom palubom od bora i tikovine, stvoren za mirna sidrenja u borovim uvalama',
        'Mletačka gondola prilagođena otvorenom Mediteranu',
        'Vikinški dugi brod varjaških trgovaca',
        'Gvozdeni parni kliper Crnog mora',
      ],
      es: [
        'La goleta turca (gulet), con amplias cubiertas de pino y teca pensadas para fondear en calas tranquilas',
        'La góndola veneciana adaptada a mar abierto',
        'El drakkar vikingo de los comerciantes varegos',
        'El clíper de vapor de hierro del mar Negro',
      ],
      de: [
        'Die Gulet mit breitem Kiefern- und Teakdeck, gebaut für ruhige Ankerplätze in pinienbestandenen Buchten',
        'Die venezianische Gondel für offene Mittelmeerfahrten',
        'Das Wikingerschiff der Waräger-Händler',
        'Der eiserne Dampfklipper des Schwarzen Meeres',
      ],
      hu: [
        'A gulet, széles fenyő- és teakfa fedélzettel, amelyet csendes, fenyvesekkel szegélyezett öblökben való horgonyzásra terveztek',
        'A nyílt tengerre átalakított velencei gondola',
        'A varég kereskedők viking hosszúhajója',
        'A Fekete-tenger vas gőzklippere',
      ],
      ru: [
        'Гулет с широкой палубой из сосны и тика, созданный для спокойных стоянок в бухтах среди сосен',
        'Венецианская гондола для открытого Средиземного моря',
        'Драккар викингов варяжских купцов',
        'Железный паровой клипер Чёрного моря',
      ],
      zh: [
        '古莱特木帆船（Gulet），拥有宽阔松木与柚木甲板，专为在松林环抱的静谧海湾抛锚而造',
        '改造用于地中海远航的威尼斯贡多拉',
        '瓦良格商人带来的维京长船',
        '黑海铁壳蒸汽快船',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Popularised by writer Cevat Şakir Kabaağaçlı (the Fisherman of Halicarnassus) in the mid-20th century, the Blue Voyage (Mavi Yolculuk) pairs wooden gulets with sunken Lycian ruins at Kekova and pine coves of Göcek.',
      sr: 'Plavo putovanje (Mavi Yolculuk) spaja tradicionalne gulete sa potopljenim likijskim ruševinama Kekove i mirnim borovim uvalama Gečeka.',
      es: 'Popularizada por el escritor Cevat Şakir Kabaağaçlı, la Travesía Azul combina goletas de madera con las ruinas sumergidas de Kekova y las calas de Göcek.',
      de: 'Die vom Schriftsteller Cevat Şakir Kabaağaçlı geprägte Blaue Reise (Mavi Yolculuk) verbindet Holz-Gulets mit den versunkenen Ruinen von Kekova und den Buchten von Göcek.',
      hu: 'A Cevat Şakir Kabaağaçlı író által népszerűsített Kék Utazás (Mavi Yolculuk) a fa guleteket Kekova elsüllyedt lükiai romjaival és Göcek öbleivel kapcsolja össze.',
      ru: 'Прославленный писателем Джеватом Шакиром Кабаагачлы «Голубой круиз» (Mavi Yolculuk) объединяет деревянные гулеты с затонувшим ликийским городом Кекова и бухтами Гёджека.',
      zh: '经由作家杰瓦特·沙基尔推广，“蓝色航程”（Mavi Yolculuk）将手工木帆船与凯科瓦水下吕基亚遗迹、格杰克松林海湾诗意相连。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'tr-quiz-08-turkish-coffee-unesco',
    category: 'Living Heritage',
    question: {
      en: 'Why is traditional Turkish coffee—brewed slowly in a long-handled copper cezve and served unfiltered with a glass of water—inscribed on UNESCO’s Intangible Cultural Heritage list?',
      sr: 'Zašto je tradicionalna turska kafa — polako kuvana u bakarnom džezveu i poslužena nefiltrirana uz čašu vode — upisana na UNESCO listu nematerijalnog nasleđa?',
      es: '¿Por qué el café turco tradicional —preparado lentamente en un cezve de cobre y servido sin filtrar con un vaso de agua— figura en el Patrimonio Inmaterial de la UNESCO?',
      de: 'Warum gehört traditioneller türkischer Kaffee – langsam in einer Kupfer-Cezve gebrüht und ungefiltert mit einem Glas Wasser serviert – zum immateriellen UNESCO-Kulturerbe?',
      hu: 'Miért került fel az UNESCO szellemi kulturális örökség listájára a réz cezvében lassan főzött, szűretlenül és pohár vízzel felszolgált hagyományos török kávé?',
      ru: 'Почему традиционный турецкий кофе, медленно сваренный в медной джезве и поданный со стаканом воды, включён в список нематериального наследия ЮНЕСКО?',
      zh: '以长柄红铜壶（Cezve）慢火煮制、不过滤并佐以清水呈上的传统土耳其咖啡，为何入选联合国教科文组织人类非物质文化遗产？',
    },
    options: {
      en: [
        'Its 500-year preparation technique, velvet foam (köpük), and social ritual of friendship—captured in the proverb “One cup of coffee is remembered for forty years”',
        'Because coffee beans originally grew wild on the slopes of Mount Ararat',
        'Because Ottoman sultans restricted coffee strictly to royal palaces',
        'Because it is always brewed with sea water from the Bosphorus',
      ],
      sr: [
        'Zbog 500-godišnje tehnike pripreme, baršunaste pene (köpük) i društvenog rituala prijateljstva — „Jedna šoljica kafe pamti se četrdeset godina“',
        'Zato što zrna kafe divlje rastu na padinama planine Ararat',
        'Zato što je kafa bila dozvoljena isključivo u carskim palatama',
        'Zato što se oduvek kuva sa morskom vodom iz Bosfora',
      ],
      es: [
        'Por sus 500 años de técnica, su espuma aterciopelada (köpük) y su ritual de amistad: «Una taza de café se recuerda durante cuarenta años»',
        'Porque el cafeto crecía de forma silvestre en el monte Ararat',
        'Porque los sultanes la reservaron únicamente a los palacios',
        'Porque se preparaba tradicionalmente con agua del Bósforo',
      ],
      de: [
        'Wegen der 500-jährigen Zubereitungskunst, des feinen Schaums (Köpük) und des Rituals der Freundschaft: „Eine Tasse Kaffee bleibt vierzig Jahre in Erinnerung“',
        'Weil Kaffeebohnen ursprünglich wild am Berg Ararat wuchsen',
        'Weil osmanische Sultane Kaffee nur im Palast erlaubten',
        'Weil er traditionell mit Wasser aus dem Bosporus gebrüht wird',
      ],
      hu: [
        '500 éves főzési művészete, bársonyos habja (köpük) és barátsági rituáléja miatt – „Egy csésze kávénak negyven év az emléke”',
        'Mert a kávécserje vadon termett az Ararát lejtőin',
        'Mert az oszmán szultánok csak palotákban engedélyezték',
        'Mert hagyományosan a Boszporusz vizéből főzik',
      ],
      ru: [
        'За 500-летнюю технику приготовления, бархатную пенку (кёпюк) и ритуал дружбы: «Одна чашка кофе помнится сорок лет»',
        'Потому что кофейные деревья дико росли на склонах Арарата',
        'Потому что османские султаны разрешали кофе только во дворцах',
        'Потому что его варят на воде из Босфора',
      ],
      zh: [
        '源于其五百年冲煮技艺、绵密咖啡泡（Köpük）与珍视情谊的待客仪式——正如古谚所云：“一杯咖啡，四十年情谊”',
        '因为咖啡豆最早野生于亚拉腊山坡',
        '因为奥斯曼苏丹曾规定咖啡仅供皇宫专享',
        '因为传统做法必须取博斯普鲁斯海峡的海水煮制',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Sip the glass of water first to cleanse the palate, specify sade (no sugar), orta (medium), or şekerli (sweet) before brewing, and let the fine grounds settle before the first sip.',
      sr: 'Prvo popijte gutljaj vode da osvežite nepce, pre kuvanja recite sade (bez šećera), orta (srednja) ili şekerli (slatka), i sačekajte trenutak da talog padne na dno.',
      es: 'Bebe primero un sorbo de agua para limpiar el paladar, elige sade (sin azúcar), orta (medio) o şekerli (dulce) antes de prepararlo, y deja reposar los posos.',
      de: 'Trinken Sie zuerst einen Schluck Wasser, wählen Sie vorab sade (ohne Zucker), orta (mittel) oder şekerli (süß) und lassen Sie den feinen Satz kurz ruhen.',
      hu: 'Először kortyolj a vízből, főzés előtt válassz sade (cukor nélkül), orta (közepes) vagy şekerli (édes) ízesítést, és hagyd leülepedni a finom zaccot.',
      ru: 'Сначала сделайте глоток воды, при заказе выберите sade (без сахара), orta (средний) или şekerli (сладкий) и дайте гуще осесть на дно.',
      zh: '先抿一口清水清口，冲煮前说明 sade（无糖）、orta（微甜）或 şekerli（甜），静待细粉沉底后再轻啜。',
    },
    recommendedRecIds: [],
  },
];

// ============================================================================
// 2. TURKEY USEFUL TIPS (6 Essential Insider Briefings, All 7 Languages)
// ============================================================================
export const TURKEY_USEFUL_TIPS: UsefulTip[] = [
  {
    id: 'tr-tip-01-bosphorus-ferry',
    category: 'Istanbul Mobility',
    title: 'Cross Continents by Public Şehir Hatları Ferry',
    description:
      'Skip Bosphorus bridge traffic with an Istanbulkart tap onto the historic white Şehir Hatları ferries connecting Karaköy, Eminönü, Beşiktaş, Kadıköy, and Üsküdar. Step onto the open deck for ₺30 glass-cup tea and the finest skyline view in Istanbul.',
    equivalentPhrases: 'Istanbulkart · Şehir Hatları Ferry · Kadıköy ↔ Karaköy',
    translations: {
      sr: {
        title: 'Prelazite kontinente javnim trajektom Şehir Hatları',
        description:
          'Izbegnite gužve na mostovima koristeći Istanbulkart na belim trajektima Şehir Hatları između Karakoja, Eminonua, Bešiktaša, Kadikoja i Uskudara. Izađite na otvorenu palubu uz čaj i najlepšu panoramu Istanbula.',
      },
      es: {
        title: 'Cruza entre continentes en el ferri público Şehir Hatları',
        description:
          'Evita el tráfico de los puentes usando la tarjeta Istanbulkart en los ferris históricos Şehir Hatları entre Karaköy, Eminönü, Beşiktaş, Kadıköy y Üsküdar. Disfruta un té en cubierta frente al perfil de Estambul.',
      },
      de: {
        title: 'Kontinente mit der öffentlichen Şehir-Hatları-Fähre überqueren',
        description:
          'Umgehen Sie den Brückenverkehr mit der Istanbulkart auf den weißen Şehir-Hatları-Fähren zwischen Karaköy, Eminönü, Beşiktaş, Kadıköy und Üsküdar – inklusive Tee auf dem offenen Deck.',
      },
      hu: {
        title: 'Kelj át a kontinensek között a Şehir Hatları komppal',
        description:
          'Kerüld el a hidak forgalmát Istanbulkarttal a Karaköy, Eminönü, Beşiktaş, Kadıköy és Üsküdar között közlekedő történelmi kompokon, egy pohár friss teával a fedélzeten.',
      },
      ru: {
        title: 'Пересекайте Босфор на городских паромах Şehir Hatları',
        description:
          'Объезжайте пробки на мостах с картой Istanbulkart на белых паромах между Каракёем, Эминёню, Бешикташем, Кадыкёем и Ускюдаром — с чаем на открытой палубе и лучшим видом на город.',
      },
      zh: {
        title: '乘公共 Şehir Hatları 渡轮横跨欧亚两岸',
        description:
          '刷 Istanbulkart 登上白色经典渡轮往返卡拉柯伊、艾米诺努、贝西克塔什与卡德柯伊，避开大桥拥堵，在露天甲板手捧郁金香杯红茶欣赏伊斯坦布尔天际线。',
      },
    },
  },
  {
    id: 'tr-tip-02-kahvalti-ritual',
    category: 'Culinary Culture',
    title: 'Never Rush a Traditional Turkish Breakfast (Serpme Kahvaltı)',
    description:
      'Turkish breakfast is a celebrated social feast, not a quick bite: warm simit, kaymak clotted cream with honeycomb, aged Anatolian cheeses, Aegean olives, menemen eggs, and endless freshly steeped Rize black tea. Plan at least 90 unhurried minutes.',
    equivalentPhrases: 'Serpme Kahvaltı · Kaymak & Bal · Çay (Turkish Tea)',
    translations: {
      sr: {
        title: 'Ne žurite na tradicionalnom turskom doručku (Serpme Kahvaltı)',
        description:
          'Turski doručak je pravo slavlje za stolom: topao simit, kajmak sa medom u saću, zreli anadolijski sirevi, masline, menemen i sveže skuvan crni čaj. Odvojite najmanje 90 minuta bez žurbe.',
      },
      es: {
        title: 'No apresures un desayuno turco tradicional (Serpme Kahvaltı)',
        description:
          'El desayuno turco es un festín social: simit tibio, crema kaymak con miel en panal, quesos de Anatolia, aceitunas del Egeo, menemen y té negro recién hecho. Reserva al menos 90 minutos.',
      },
      de: {
        title: 'Das traditionelle türkische Frühstück (Serpme Kahvaltı) in Ruhe genießen',
        description:
          'Ein türkisches Frühstück ist ein ausgedehntes Festmahl: warmer Simit, Kaymak-Rahm mit Wabenhonig, anatolische Käsesorten, Oliven, Menemen und frischer Schwarztee. Planen Sie mindestens 90 Minuten ein.',
      },
      hu: {
        title: 'Ne siesd el a hagyományos török reggelit (Serpme Kahvaltı)',
        description:
          'A török reggeli ünnepi társasági lakoma: meleg simit, kaymak tejszín lépes mézzel, anatóliai sajtok, olívabogyó, menemen és frissen főzött fekete tea. Szánj rá legalább 90 percet.',
      },
      ru: {
        title: 'Не спешите за традиционным турецким завтраком (Serpme Kahvaltı)',
        description:
          'Турецкий завтрак — целый ритуал: тёплый симит, каймак с сотовым мёдом, выдержанные сыры, оливки, менемен и свежезаваренный чёрный чай. Выделите не менее полутора часов.',
      },
      zh: {
        title: '切莫匆忙对待传统土耳其丰盛早餐（Serpme Kahvaltı）',
        description:
          '土耳其早餐是一场社交盛宴：温热芝麻圈、凝脂奶油配蜂巢蜜、安纳托利亚陈年奶酪、爱琴海橄榄、番茄炒蛋与续杯不断的黑茶，请预留至少90分钟细细品味。',
      },
    },
  },
  {
    id: 'tr-tip-03-museum-pass-timing',
    category: 'Heritage & Timing',
    title: 'Beat Crowds at Topkapı, Basilica Cistern & Ephesus',
    description:
      'Arrive right at 08:30–09:00 opening for Topkapı Palace’s Harem and Ephesus’ Marble Road—or visit Ephesus after 15:30 once cruise coaches depart and warm golden light bathes the Library of Celsus.',
    equivalentPhrases: '08:30 Opening · Late-Afternoon Ephesus · MuseumPass Türkiye',
    translations: {
      sr: {
        title: 'Izbegnite gužve u Topkapiju, Bazilici Cisterni i Efesu',
        description:
          'Dođite odmah po otvaranju u 08:30–09:00 za Harem palate Topkapi i Efes — ili posetite Efes posle 15:30 kada odu kruzer grupe i zlatno svetlo obasja Celzovu biblioteku.',
      },
      es: {
        title: 'Evita multitudes en Topkapı, la Cisterna Basílica y Éfeso',
        description:
          'Llega a la apertura (08:30–09:00) al Harén de Topkapı y a Éfeso, o visita Éfeso después de las 15:30 cuando parten los grupos y la luz dorada baña la Biblioteca de Celso.',
      },
      de: {
        title: 'Stoßzeiten in Topkapı, Cisterna Basilica & Ephesos umgehen',
        description:
          'Besuchen Sie den Harem im Topkapı-Palast direkt um 08:30–09:00 Uhr – oder erkunden Sie Ephesos nach 15:30 Uhr im warmen Nachmittagslicht, wenn die Reisebusse abgefahren sind.',
      },
      hu: {
        title: 'Kerüld el a tömeget a Topkapı palotában és Epheszoszban',
        description:
          'Érkezz 08:30–09:00-kor nyitásra a Topkapı Hárembe, Epheszoszt pedig érdemes 15:30 után felkeresni, amikor az aranyló délutáni fény megvilágítja a Celsus-könyvtárat.',
      },
      ru: {
        title: 'Избегайте очередей в Топкапы, Цистерне Базилика и Эфесе',
        description:
          'Приходите к открытию (08:30–09:00) в гарем Топкапы, а в Эфес — либо утром, либо после 15:30, когда разъезжаются экскурсионные автобусы и на Библиотеку Цельса ложится золотой свет.',
      },
      zh: {
        title: '错峰探访托普卡帕宫、地下水宫与以弗所古城',
        description:
          '建议 08:30–09:00 开馆即入托普卡帕宫后宫与以弗所；或于 15:30 之后游轮团队散去时再访以弗所，独享金色夕阳下的塞尔苏斯图书馆。',
      },
    },
  },
  {
    id: 'tr-tip-04-cappadocia-balloons',
    category: 'Cappadocia Planning',
    title: 'Give Cappadocia At Least Two Mornings for Sunrise Balloons',
    description:
      'Hot-air balloon flights over Göreme and Love Valley are governed strictly by civil aviation wind safety; flights can be cancelled on breezy mornings. Staying two or three nights secures both a sunrise launch window and quiet valley hikes.',
    equivalentPhrases: '2–3 Nights Minimum · Sunrise Valley Viewpoint · Civil Aviation Flag',
    translations: {
      sr: {
        title: 'Odvojite najmanje dva jutra u Kapadokiji za balone u zoru',
        description:
          'Letovi balonima nad Goremeom strogo zavise od bezbednosnih procena vetra. Boravak od dve ili tri noći obezbeđuje sigurno jutro za poletanje i mirne šetnje kroz doline.',
      },
      es: {
        title: 'Dedica al menos dos amaneceres a Capadocia para los globos',
        description:
          'Los vuelos en globo sobre Göreme dependen estrictamente del viento y de la aviación civil. Quedarse dos o tres noches asegura una mañana serena y tiempo para recorrer los valles.',
      },
      de: {
        title: 'Mindestens zwei Morgen in Kappadokien für Ballonfahrten einplanen',
        description:
          'Heißluftballonfahrten über Göreme unterliegen strengen Windfreigaben der Luftfahrtbehörde. Zwei bis drei Nächte sichern sowohl ein Startfenster als auch ruhige Talwanderungen.',
      },
      hu: {
        title: 'Szánj legalább két hajnalt Kappadókiára a hőlégballonok miatt',
        description:
          'A Göreme feletti ballonrepüléseket szigorú szélbiztonsági szabályok irányítják. Két-három éjszaka biztosítja a hajnali felszállást és a csendes völgytúrákat.',
      },
      ru: {
        title: 'Заложите минимум два утра в Каппадокии для полёта на шарах',
        description:
          'Запуски воздушных шаров над Гёреме строго зависят от погодного разрешения авиации. Две–три ночи гарантируют и рассветный полёт, и спокойные прогулки по долинам.',
      },
      zh: {
        title: '在卡帕多奇亚至少预留两个清晨观赏热气球',
        description:
          '格雷梅热气球起飞受民航局风速安全严格管控，遇风可能停飞。停留2至3晚既能确保顺利升空，也能从容徒步玫瑰谷与鸽子谷。',
      },
    },
  },
  {
    id: 'tr-tip-05-meyhane-lokanta',
    category: 'Dining Etiquette',
    title: 'Know the Difference: Esnaf Lokantası vs. Meyhane',
    description:
      'For midday authenticity, look for an "esnaf lokantası" (tradesmen’s kitchen) serving slow-simmered home stews, olive-oil dishes (zeytinyağlı), and pilav from gleaming trays. After sunset, gather at a "meyhane" for cold meze trays chosen tableside, grilled sea bass, and unhurried conversation.',
    equivalentPhrases: 'Esnaf Lokantası (lunch) · Zeytinyağlı (olive-oil dishes) · Meyhane (evening meze)',
    translations: {
      sr: {
        title: 'Razlika između esnaf lokante i mehane',
        description:
          'Za autentičan ručak potražite „esnaf lokantası“ sa kuvanim domaćim jelima i povrćem na maslinovom ulju (zeytinyağlı). Uveče odaberite „meyhane“ za hladno meze sa poslužavnika, ribu sa žara i dug razgovor.',
      },
      es: {
        title: 'Distingue entre Esnaf Lokantası y Meyhane',
        description:
          'Al mediodía busca una «esnaf lokantası» de guisos caseros y platos en aceite de oliva (zeytinyağlı). Al anochecer, reúnete en una «meyhane» para elegir mezes fríos en bandeja y pescado a la brasa.',
      },
      de: {
        title: 'Unterschied kennen: Esnaf Lokantası vs. Meyhane',
        description:
          'Mittags bieten traditionelle „Esnaf Lokantası“ geschmorte Hausmannskost und Olivenölgerichte (Zeytinyağlı). Abends lädt eine „Meyhane“ zu kalten Meze-Tabletts, gegrilltem Fisch und langen Gesprächen.',
      },
      hu: {
        title: 'Ismerd a különbséget: Esnaf Lokantası és Meyhane',
        description:
          'Ebédre keress hagyományos „esnaf lokantası” kifőzdét házias ragukkal és olívaolajos fogásokkal (zeytinyağlı). Este a „meyhane” vár hideg meze tálcákkal és lassú beszélgetésekkel.',
      },
      ru: {
        title: 'Знайте разницу: эснаф локантасы и мейхане',
        description:
          'На обед заходите в «эснаф локантасы» с домашними томлёными блюдами и овощами на оливковом масле (зейтиньялы). Вечером выбирайте «мейхане» ради холодных мезе с подноса, рыбы на гриле и душевных бесед.',
      },
      zh: {
        title: '读懂地道食肆：匠人食堂与晚间小酒馆',
        description:
          '午间推荐寻访“Esnaf Lokantası”（本地家常食堂），品尝慢炖菜与橄榄油冷菜（Zeytinyağlı）；入夜则移步“Meyhane”，从餐车挑选各色冷热前菜（Meze）配烤海鲈畅谈。',
      },
    },
  },
  {
    id: 'tr-tip-06-bazaar-grace',
    category: 'Craft & Markets',
    title: 'Approach Historic Bazaars with Calm Curiosity',
    description:
      'In Istanbul’s Grand Bazaar, Spice Bazaar, or Gaziantep’s Coppersmiths’ Market, tea offered during browsing is hospitality—never an obligation to buy. Ask about provenance (hand-knotted wool vs. machine weave, hand-hammered tin-lined copper) and negotiate gently with a smile.',
    equivalentPhrases: 'Grand Bazaar (Kapalıçarşı) · Hand-Hammered Copper · Graceful Bargaining',
    translations: {
      sr: {
        title: 'Pristupite istorijskim bazarima mirno i radoznalo',
        description:
          'U Kapali čaršiji, Bazaru začina ili bakarskoj čaršiji u Gaziantepu ponuđeni čaj je znak gostoprimstva, a ne obaveza kupovine. Pitajte za poreklo ručnog rada i pregovarajte ljubazno uz osmeh.',
      },
      es: {
        title: 'Recorre los bazares históricos con calma y curiosidad',
        description:
          'En el Gran Bazar, el Bazar de las Especias o el mercado de cobre de Gaziantep, el té ofrecido es cortesía, nunca obligación de compra. Pregunta por el oficio y negocia con amabilidad.',
      },
      de: {
        title: 'Historische Basare entspannt und neugierig entdecken',
        description:
          'Im Großen Basar, auf dem Gewürzbasar oder im Kupferschmiede-Viertel von Gaziantep ist ein angebotener Tee Gastfreundschaft, keine Kaufpflicht. Fragen Sie nach Herkunft und Handarbeit.',
      },
      hu: {
        title: 'Lépj be nyugodt kíváncsisággal a történelmi bazárokba',
        description:
          'A Nagy Bazárban, a Fűszerbazárban vagy Gaziantep rézműves piacán a felkínált tea vendégszeretet, nem vásárlási kötelezettség. Érdeklődj a kézműves eredetről, és alkudozz mosolyogva.',
      },
      ru: {
        title: 'Относитесь к историческим базарам спокойно и с интересом',
        description:
          'На Гранд-базаре, Египетском базаре или рынке медников в Газиантепе предложенный чай — жест гостеприимства, а не обязанность купить. Спрашивайте о ручной работе и торгуйтесь доброжелательно.',
      },
      zh: {
        title: '以从容与好奇心漫步历史大巴扎',
        description:
          '在伊斯坦布尔大巴扎、香料市集或加济安泰普铜匠街，店主递上的热茶是待客礼节而非购买义务。不妨细问工艺出处，微笑着礼貌议价。',
      },
    },
  },
];

// ============================================================================
// 3. TURKEY DID YOU KNOW (5 Cultural Revelations, All 7 Languages)
// ============================================================================
export const TURKEY_DID_YOU_KNOW: DidYouKnow[] = [
  {
    id: 'tr-dyk-01-two-continents',
    fact: 'Istanbul is the only metropolis on Earth straddling two continents—Europe and Asia—separated by the 30-kilometre Bosphorus Strait linking the Black Sea to the Sea of Marmara.',
    whyItMatters:
      'A single 20-minute public ferry ride moves effortlessly from European Ottoman palaces in Beşiktaş to Asian neighbourhood food markets in Kadıköy.',
    translations: {
      sr: {
        fact: 'Istanbul je jedina metropola na svetu koja se prostire na dva kontinenta — Evropi i Aziji — razdvojena 30 kilometara dugim Bosforskim moreuzom.',
        whyItMatters:
          'Jedna 20-minutna vožnja gradskim trajektom vodi od evropskih osmanskih palata u Bešiktašu do azijskih pijaca u Kadikoju.',
      },
      es: {
        fact: 'Estambul es la única metrópoli del mundo tendida entre dos continentes —Europa y Asia—, unidos por los 30 km del estrecho del Bósforo.',
        whyItMatters:
          'Un simple trayecto de 20 minutos en ferri conecta palacios otomanos europeos en Beşiktaş con mercados culinarios asiáticos en Kadıköy.',
      },
      de: {
        fact: 'Istanbul ist die einzige Metropole der Welt auf zwei Kontinenten – Europa und Asien –, verbunden durch die 30 Kilometer lange Meerenge des Bosporus.',
        whyItMatters:
          'Eine 20-minütige Fährfahrt führt mühelos von osmanischen Palästen in Beşiktaş zu den asiatischen Genussmärkten von Kadıköy.',
      },
      hu: {
        fact: 'Isztambul a világ egyetlen két kontinensen – Európában és Ázsiában – fekvő világvárosa, amelyet a 30 kilométeres Boszporusz szoros választ el.',
        whyItMatters:
          'Egy 20 perces kompjárattal könnyedén átszelhetsz az európai palotáktól az ázsiai Kadıköy piacaiig.',
      },
      ru: {
        fact: 'Стамбул — единственный мегаполис мира на двух континентах, в Европе и Азии, разделённый 30-километровым проливом Босфор.',
        whyItMatters:
          'Всего за 20 минут городской паром переносит от европейских дворцов Бешикташа к гастрономическим рынкам азиатского Кадыкёя.',
      },
      zh: {
        fact: '伊斯坦布尔是全球唯一横跨欧亚两大洲的超级都市，30公里长的博斯普鲁斯海峡将黑海与马尔马拉海相连。',
        whyItMatters:
          '仅需20分钟公共渡轮，便可从欧洲岸贝西克塔什的奥斯曼宫殿悠然抵达亚洲岸卡德柯伊的烟火市集。',
      },
    },
  },
  {
    id: 'tr-dyk-02-unesco-wealth',
    fact: 'Turkey protects 21 UNESCO World Heritage Sites—ranging from Göbekli Tepe, Troy, Ephesus, and Pergamon to Hattusha, Aphrodisias, Gordion, Cappadocia, Pamukkale, and Historic Istanbul.',
    whyItMatters:
      'Hittite, Phrygian, Lycian, Greek, Roman, Byzantine, Seljuk, and Ottoman chapters unfold side by side across a single country.',
    translations: {
      sr: {
        fact: 'Turska čuva 21 lokalitet pod zaštitom UNESCO-a — od Gobekli Tepea, Troje, Efesa i Pergama do Hatuše, Afrodizijasa, Kapadokije, Pamukalea i istorijskog Istanbula.',
        whyItMatters:
          'Hetitska, frigijska, likijska, antička, vizantijska, seldžučka i osmanska poglavlja istorije žive jedno uz drugo u istoj zemlji.',
      },
      es: {
        fact: 'Turquía protege 21 sitios Patrimonio Mundial de la UNESCO: desde Göbekli Tepe, Troya, Éfeso y Pérgamo hasta Hattusa, Afrodisias, Capadocia, Pamukkale y el Estambul histórico.',
        whyItMatters:
          'Capítulos hititas, licios, griegos, romanos, bizantinos, selyúcidas y otomanos conviven en un mismo viaje.',
      },
      de: {
        fact: 'Die Türkei bewahrt 21 UNESCO-Welterbestätten – von Göbekli Tepe, Troja, Ephesos und Pergamon bis Hattuscha, Aphrodisias, Kappadokien, Pamukkale und dem historischen Istanbul.',
        whyItMatters:
          'Hethitische, lykische, antike, byzantinische, seldschukische und osmanische Epochen liegen hier direkt nebeneinander.',
      },
      hu: {
        fact: 'Törökország 21 UNESCO világörökségi helyszínt őriz Göbekli Tepétől, Trójától és Epheszosztól Kappadókiáig, Pamukkaléig és a történelmi Isztambulig.',
        whyItMatters:
          'Hettita, lükiai, görög, római, bizánci, szeldzsuk és oszmán korszakok tárulnak fel egymás mellett egyetlen országban.',
      },
      ru: {
        fact: 'В Турции охраняется 21 объект Всемирного наследия ЮНЕСКО — от Гёбекли-Тепе, Трои, Эфеса и Пергама до Хаттусы, Афродисиаса, Каппадокии, Памуккале и исторического Стамбула.',
        whyItMatters:
          'Хеттская, ликийская, античная, византийская, сельджукская и османская эпохи сменяют друг друга в пределах одной страны.',
      },
      zh: {
        fact: '土耳其拥有21处联合国教科文组织世界遗产，涵盖哥贝克力石阵、特洛伊、以弗所、帕加马、哈图沙、阿芙罗狄西亚、卡帕多奇亚、棉花堡与伊斯坦布尔历史区。',
        whyItMatters:
          '赫梯、弗里吉亚、吕基亚、希腊、罗马、拜占庭、塞尔柱与奥斯曼文明篇章在同一片土地上交相辉映。',
      },
    },
  },
  {
    id: 'tr-dyk-03-tulip-homeland',
    fact: 'Though globally associated with the Netherlands, the tulip was first cultivated as a prized imperial flower in Ottoman Istanbul—introduced to Europe in the 16th century via Habsburg envoys.',
    whyItMatters:
      'Every April, millions of tulips bloom across Emirgan Park and Sultanahmet, echoing the motifs hand-painted onto classic Iznik ceramics.',
    translations: {
      sr: {
        fact: 'Iako se danas često vezuje za Holandiju, lala je najpre negovana kao carski cvet u osmanskom Istanbulu odakle je u 16. veku stigla u Evropu.',
        whyItMatters:
          'Svakog aprila milioni lala procvetaju u parku Emirgan i na Sultanahmetu, odražavajući motive čuvene izničke keramike.',
      },
      es: {
        fact: 'Aunque suele asociarse a los Países Bajos, el tulipán se cultivó primero como flor imperial en el Estambul otomano antes de llegar a Europa en el siglo XVI.',
        whyItMatters:
          'Cada abril millones de tulipanes florecen en el parque Emirgan y Sultanahmet, evocando los motivos de la cerámica de İznik.',
      },
      de: {
        fact: 'Obwohl weltweit mit den Niederlanden verbunden, wurde die Tulpe zuerst im osmanischen Istanbul als kaiserliche Blume kultiviert und im 16. Jahrhundert nach Europa gebracht.',
        whyItMatters:
          'Jeden April blühen Millionen Tulpen im Emirgan-Park – genau jenes Motiv, das klassische İznik-Fliesen schmückt.',
      },
      hu: {
        fact: 'Bár sokan Hollandiához kötik, a tulipánt először az oszmán Isztambulban nemesítették uralkodói virágként, és onnan jutott Európába a 16. században.',
        whyItMatters:
          'Minden áprilisban tulipánok milliói nyílnak az Emirgan parkban, visszaköszönve az izniki kerámiák motívumaiban is.',
      },
      ru: {
        fact: 'Хотя тюльпан часто связывают с Нидерландами, впервые его начали культивировать как императорский цветок в османском Стамбуле, откуда в XVI веке он попал в Европу.',
        whyItMatters:
          'Каждый апрель миллионы тюльпанов расцветают в парке Эмирган и Султанахмете, повторяя узоры знаменитой изникской керамики.',
      },
      zh: {
        fact: '郁金香虽常与荷兰相连，却最早在奥斯曼帝国的伊斯坦布尔被尊为御花栽培，16世纪方经使节传入欧洲。',
        whyItMatters:
          '每年四月，埃米尔甘公园与苏丹阿合麦特广场数百万株郁金香竞放，与伊兹尼克手绘釉陶纹样遥相呼应。',
      },
    },
  },
  {
    id: 'tr-dyk-04-tea-champion',
    fact: 'Turkey has the highest per-capita tea consumption in the world—grown predominantly on the emerald, mist-drenched terraces of Rize along the eastern Black Sea coast.',
    whyItMatters:
      'Served piping hot in waisted tulip glasses (ince belli), a fresh glass of çay is the universal punctuation mark of Turkish conversation.',
    translations: {
      sr: {
        fact: 'Turska ima najveću potrošnju čaja po glavi stanovnika na svetu — uglavnom sa zelenih, maglovitih terasa Rizea duž istočne obale Crnog mora.',
        whyItMatters:
          'Služen vreo u čašicama oblika lale (ince belli), svež čaj je univerzalni pratilac svakog razgovora u Turskoj.',
      },
      es: {
        fact: 'Turquía lidera el consumo mundial de té per cápita, cultivado sobre todo en las verdes terrazas brumosas de Rize junto al mar Negro.',
        whyItMatters:
          'Servido muy caliente en vasitos de cintura estrecha (ince belli), el çay acompaña de forma natural cualquier charla.',
      },
      de: {
        fact: 'Die Türkei hat den höchsten Pro-Kopf-Teekonsum der Welt – angebaut vor allem auf den grünen, nebelverhangenen Terrassen von Rize am Schwarzen Meer.',
        whyItMatters:
          'Heiß serviert im taillierten Tulpenglas (İnce Belli) ist ein Glas Çay der universelle Begleiter jedes Gesprächs.',
      },
      hu: {
        fact: 'Törökországban a legmagasabb az egy főre jutó teafogyasztás a világon – főként a Fekete-tenger keleti partján, Rize ködös zöld teraszairól szüretelve.',
        whyItMatters:
          'A karcsú tulipános pohárban (ince belli) felszolgált friss çay minden barátságos beszélgetés elmaradhatatlan kísérője.',
      },
      ru: {
        fact: 'Турция занимает первое место в мире по потреблению чая на душу населения — его выращивают на зелёных туманных террасах Ризе у Чёрного моря.',
        whyItMatters:
          'Горячий чай в изящных стаканчиках-тюльпанах (индже белли) — естественное сопровождение любой беседы в Турции.',
      },
      zh: {
        fact: '土耳其人均茶叶消费量稳居世界第一，茶叶大多采自黑海东岸里泽（Rize）云雾缭绕的翡翠茶梯田。',
        whyItMatters:
          '盛于细腰郁金香玻璃杯（İnce Belli）中的滚烫红茶，是土耳其人日常交谈中无处不在的温暖标点。',
      },
    },
  },
  {
    id: 'tr-dyk-05-anatolian-wines',
    fact: 'Eastern and central Anatolia sit at the very cradle of world winemaking—preserving rare indigenous grape varieties such as Öküzgözü, Boğazkere, Kalecik Karası, Narince, and Emir.',
    whyItMatters:
      'Boutique estates in Urla (near Izmir), Thrace, and volcanic Cappadocia now craft acclaimed small-batch wines that pair seamlessly with Aegean and Anatolian cuisine.',
    translations: {
      sr: {
        fact: 'Istočna i centralna Anadolija leže u samoj kolevci svetskog vinarstva i čuvaju retke autohtone sorte poput Öküzgözü, Boğazkere, Kalecik Karası, Narince i Emir.',
        whyItMatters:
          'Butik vinarije u Urli kod Izmira, Trakiji i vulkanskoj Kapadokiji danas stvaraju izuzetna vina malih serija.',
      },
      es: {
        fact: 'Anatolia se sitúa en la cuna misma de la viticultura mundial y conserva uvas autóctonas singulares como Öküzgözü, Boğazkere, Kalecik Karası, Narince y Emir.',
        whyItMatters:
          'Bodegas boutique en Urla (junto a Esmirna), Tracia y la Capadocia volcánica elaboran hoy vinos aclamados de pequeñas parcelas.',
      },
      de: {
        fact: 'Anatolien liegt an der Wiege des Weltweinbaus und bewahrt seltene heimische Rebsorten wie Öküzgözü, Boğazkere, Kalecik Karası, Narince und Emir.',
        whyItMatters:
          'Boutique-Weingüter in Urla nahe Izmir, in Thrakien und im vulkanischen Kappadokien keltern heute hochgelobte Kleinserienweine.',
      },
      hu: {
        fact: 'Anatólia a világ borászatának bölcsőjéhez tartozik, olyan őshonos fajtákkal, mint az Öküzgözü, a Boğazkere, a Kalecik Karası, a Narince és az Emir.',
        whyItMatters:
          'Urla, Trákia és a vulkáni Kappadókia butikborászatai ma nemzetközileg is elismert kis tételeket készítenek.',
      },
      ru: {
        fact: 'Анатолия находится у самых истоков мирового виноделия, сохраняя редкие автохтонные сорта — Окюзгёзю, Богазкере, Каледжик Карасы, Нариндже и Эмир.',
        whyItMatters:
          'Бутиковые винодельни Урлы близ Измира, Фракии и вулканической Каппадокии создают выразительные вина малых тиражей.',
      },
      zh: {
        fact: '安纳托利亚地处世界酿酒文明的摇篮，至今珍存着牛眼葡萄（Öküzgözü）、博阿兹凯雷、卡莱吉克黑、纳林杰与埃米尔等古老原生品种。',
        whyItMatters:
          '伊兹密尔旁的乌尔拉（Urla）、色雷斯与火山地貌卡帕多奇亚的精品酒庄，正酿造出与爱琴海佳肴绝配的小批量名酿。',
      },
    },
  },
];

// ============================================================================
// 4. TURKEY SLANG & SOCIAL CODES (6 Essential Turkish Concepts, All 7 Languages)
// ============================================================================
export const TURKEY_SLANG_TERMS: SlangTerm[] = [
  {
    id: 'tr-slang-misafirperverlik',
    word: 'Misafirperverlik',
    cyrillic: 'Misafirperverlik',
    phonetic: 'mee-sah-feer-pehr-vehr-LEEK',
    meaning: {
      en: 'Heartfelt Anatolian hospitality — honouring every guest',
      sr: 'Duboko ukorenjeno tursko gostoprimstvo i poštovanje gosta',
      es: 'Hospitalidad anatolia de corazón — honrar al huésped',
      de: 'Tiefe anatolische Gastfreundschaft – jeden Gast ehren',
      hu: 'Mélyen gyökerező anatóliai vendégszeretet',
      ru: 'Искреннее анатолийское гостеприимство и почтение к гостю',
      zh: '深植人心的安纳托利亚待客之道',
    },
    nuance: {
      en: 'Grounded in the saying “A guest arrives with ten blessings”, Turkish hosts instinctively offer tea, fruit, and local guidance before discussing anything practical.',
      sr: 'Vođeno izrekom da gost donosi blagoslov u dom, domaćini najpre nude čaj, voće i topao razgovor bez žurbe.',
      es: 'Guiado por el refrán de que el huésped trae bendiciones, el anfitrión ofrece té y fruta antes de cualquier asunto práctico.',
      de: 'Getragen von der Überzeugung, dass jeder Gast Segen ins Haus bringt, werden Tee und Obst stets zuerst angeboten.',
      hu: 'Az ősi mondás szerint a vendég áldást hoz a házba – a házigazda mindenekelőtt friss teával és figyelemmel kínálja.',
      ru: 'Следуя пословице о том, что гость приносит благословение, хозяева сначала угощают чаем и лишь затем переходят к делам.',
      zh: '秉承“远客携福而来”的古训，土耳其主人总会在寒暄之初奉上热茶与鲜果，不计回报。',
    },
    etiquetteTips: {
      en: 'Accepting at least one glass of tea—and thanking your host with “Teşekkür ederim” or “Sağ olun”—honours this warm cultural bond.',
      sr: 'Prihvatite bar jednu čašu čaja i zahvalite rečima „Teşekkür ederim“ ili „Sağ olun“ u znak poštovanja.',
      es: 'Aceptar al menos un vaso de té y agradecer con «Teşekkür ederim» o «Sağ olun» honra este gesto.',
      de: 'Mindestens ein Glas Tee anzunehmen und mit „Teşekkür ederim“ oder „Sağ olun“ zu danken, würdigt diese Geste.',
      hu: 'Legalább egy pohár tea elfogadása és egy szívélyes „Teşekkür ederim” mindig nagyra értékelt gesztus.',
      ru: 'Принять хотя бы стакан чая и поблагодарить словами «Тешеккюр эдерим» или «Саол ун» — лучший знак уважения.',
      zh: '欣然接过一杯红茶，并微笑道一声“Teşekkür ederim”（谢谢）或“Sağ olun”（多谢），便是最真诚的回应。',
    },
    example: {
      en: '“In that quiet ceramic workshop in Avanos, we felt true misafirperverlik.”',
      sr: '„U toj mirnoj grnčarskoj radionici u Avanosu osetili smo pravu misafirperverlik.“',
      es: '«En aquel tranquilo taller de cerámica en Avanos sentimos la auténtica misafirperverlik.»',
      de: '„In dieser ruhigen Töpferwerkstatt in Avanos spürten wir echte Misafirperverlik.“',
      hu: '„Abban a csendes avanosi fazekasműhelyben valódi misafirperverlik fogadott minket.”',
      ru: '«В той тихой гончарной мастерской в Аваносе мы почувствовали подлинное мисафирперверлик».',
      zh: '“在阿瓦诺斯那间静谧陶坊里，我们真切感受到了 Misafirperverlik。”',
    },
  },
  {
    id: 'tr-slang-keyif',
    word: 'Keyif',
    cyrillic: 'Keyif',
    phonetic: 'keh-YEEF',
    meaning: {
      en: 'Unhurried pleasure, calm contentment & savouring the hour',
      sr: 'Mirno uživanje, zadovoljstvo i prepuštanje trenutku',
      es: 'Placer sosegado, bienestar sereno y arte de disfrutar el momento',
      de: 'Gelassene Lebensfreude, Muße & genussvolle Ruhe',
      hu: 'Nyugodt élvezet, derűs elégedettség és az óra kiélvezése',
      ru: 'Неспешное удовольствие, душевный покой и вкус к моменту',
      zh: '不慌不忙的惬意、静谧愉悦与细品当下',
    },
    nuance: {
      en: 'Keyif is the art of quiet delight—watching ferries glide across the Bosphorus with a tulip glass of tea, or lingering over meze after a swim in Kaş.',
      sr: 'Keyif je umetnost tihog uživanja — posmatranje brodova na Bosforu uz čaj ili dug zalazak sunca nad uvalom u Kašu.',
      es: 'Keyif es el arte del disfrute tranquilo: ver pasar los ferris en el Bósforo con té caliente o alargar la tarde en Kaş.',
      de: 'Keyif ist die Kunst der stillen Muße – Fähren am Bosporus beobachten oder nach dem Schwimmen in Kaş beim Meze verweilen.',
      hu: 'A keyif a csendes élvezet művészete: kompokat figyelni a Boszporuszon egy pohár teával, vagy elidőzni vacsora után Kaş kikötőjében.',
      ru: 'Кейиф — искусство тихой радости: смотреть на паромы Босфора с чаем или не спешить с ужином на террасе в Каше.',
      zh: 'Keyif 是一种静享生活的艺术——在博斯普鲁斯岸边伴着红茶看渡轮滑过，或在卡什海泳后伴晚风慢享小菜。',
    },
    etiquetteTips: {
      en: 'Never rush a table where tea or Turkish coffee has just been poured; keyif blooms when schedules soften.',
      sr: 'Ne žurite dok je čaj ili kafa tek poslužena; pravi keyif nastaje kada raspored popusti.',
      es: 'No apresures la mesa cuando acaban de servir el té o el café turco; el keyif florece sin reloj.',
      de: 'Hasten Sie nicht, wenn gerade Tee oder türkischer Kaffee serviert wurde – Keyif braucht Luft zum Atmen.',
      hu: 'Ne siettesd az asztalt, amikor friss tea vagy török kávé érkezik; a keyif időt kér.',
      ru: 'Не торопитесь вставать из-за стола, когда только подали чай или кофе по-турецки — кейиф не любит спешки.',
      zh: '热茶或土耳其咖啡刚端上桌时切忌催促赶路，放缓节奏方能体会 Keyif 之美。',
    },
    example: {
      en: '“Watching sunset from a Karaköy pier with fresh çay is pure keyif.”',
      sr: '„Zalazak sunca sa pristaništa u Karakoju uz svež čaj je čisti keyif.“',
      es: '«Ver el atardecer desde el muelle de Karaköy con té recién hecho es puro keyif.»',
      de: '„Den Sonnenuntergang am Kai von Karaköy mit frischem Çay zu erleben, ist purer Keyif.“',
      hu: '„Naplementét nézni Karaköy mólóján egy friss teával – ez az igazi keyif.”',
      ru: '«Встречать закат на причале Каракёя со свежим чаем — чистый кейиф».',
      zh: '“手捧热茶在卡拉柯伊码头静看日落，便是纯粹的 Keyif。”',
    },
  },
  {
    id: 'tr-slang-elinize-saglik',
    word: 'Elinize sağlık',
    cyrillic: 'Elinize sağlık',
    phonetic: 'eh-lee-nee-ZEH sah-LUK',
    meaning: {
      en: '“Health to your hands” — highest praise for a cook or maker',
      sr: '„Zdravlje vašim rukama“ — najlepša pohvala kuvaru ili zanatliji',
      es: '«Salud a tus manos» — el mayor elogio para quien cocina o crea',
      de: '„Gesundheit deinen Händen“ – schönstes Lob für Koch oder Handwerker',
      hu: '„Egészség a kezednek” – a legszebb dicséret szakácsnak vagy kézművesnek',
      ru: '«Здоровья вашим рукам» — высшая благодарность повару или мастеру',
      zh: '“愿您双手康健”——赠予厨师与匠人的至高赞誉',
    },
    nuance: {
      en: 'Rather than praising only the dish, Turkish culture honours the hands, care, and human effort that brought it to life.',
      sr: 'Umesto da hvali samo jelo, turska kultura ukazuje poštovanje rukama i trudu osobe koja ga je pripremila.',
      es: 'Más que alabar solo el plato, la cultura turca honra las manos y el esmero de quien lo preparó.',
      de: 'Statt nur das Gericht zu loben, ehrt diese Wendung die Hände und Sorgfalt der Menschen dahinter.',
      hu: 'Nem csupán az ételt dicséri, hanem annak kezét és gondoskodását, aki megalkotta.',
      ru: 'Эта фраза благодарит не просто за вкусное блюдо, а за труд, заботу и мастерство человеческих рук.',
      zh: '土耳其文化不仅赞美菜肴本身，更向倾注心血的烹饪者与手艺人致以由衷敬意。',
    },
    etiquetteTips: {
      en: 'Say “Elinize sağlık” to a lokanta chef, baklava baker, or home host after a memorable meal—the classic reply is “Afiyet olsun!”',
      sr: 'Recite „Elinize sağlık“ kuvaru u lokanti, majstoru baklave ili domaćinu — tradicionalni odgovor je „Afiyet olsun!“',
      es: 'Dilo al chef de una lokanta, a un maestro pastelero o a tu anfitrión; siempre responderán «¡Afiyet olsun!»',
      de: 'Sagen Sie es dem Koch einer Lokanta oder einem Handwerker – die herzliche Antwort lautet stets „Afiyet olsun!“',
      hu: 'Mondd bátran a lokanta szakácsának vagy házigazdádnak egy emlékezetes étkezés után – a válasz mindig „Afiyet olsun!”',
      ru: 'Скажите «Элинизе салык» повару в локанте или хозяину дома после вкусной трапезы — в ответ прозвучит «Афиет олсун!»',
      zh: '享用完一顿地道餐食后向厨师、甜点师傅或主人道一声“Elinize sağlık”，对方总会欣喜回应“Afiyet olsun！”',
    },
    example: {
      en: '“That pistachio katmer in Gaziantep was extraordinary — elinize sağlık!”',
      sr: '„Onaj katmer sa pistaćima u Gaziantepu bio je čudesan — elinize sağlık!“',
      es: '«Ese katmer de pistacho en Gaziantep fue extraordinario: ¡elinize sağlık!»',
      de: '„Dieser Pistazien-Katmer in Gaziantep war außergewöhnlich – elinize sağlık!“',
      hu: '„Az a pisztáciás katmer Gaziantepben felejthetetlen volt – elinize sağlık!”',
      ru: '«Этот фисташковый катмер в Газиантепе был бесподобен — элинизе салык!»',
      zh: '“加济安泰普的开心果酥饼太惊艳了——Elinize sağlık！”',
    },
  },
  {
    id: 'tr-slang-afiyet-olsun',
    word: 'Afiyet olsun',
    cyrillic: 'Afiyet olsun',
    phonetic: 'ah-fee-YEHT ohl-SOON',
    meaning: {
      en: '“May it bring you health & well-being” — Turkish bon appétit',
      sr: '„Neka vam bude na zdravlje“ — turski prijatno',
      es: '«Que te aproveche y traiga salud» — buen provecho turco',
      de: '„Möge es dir wohlbekommen“ – türkischer Guten Appetit',
      hu: '„Váljék egészségedre!” – a török jó étvágyat köszöntés',
      ru: '«Пусть будет во здравие» — турецкое «приятного аппетита»',
      zh: '“愿此餐为您带来健康与愉悦”——土耳其语祝好胃口',
    },
    nuance: {
      en: 'Used before, during, and even after a meal or coffee—expressing genuine wish for nourishment and vitality.',
      sr: 'Koristi se pre, tokom i posle obroka ili kafe kao iskrena želja za zdravljem i dobrim raspoloženjem.',
      es: 'Se dice antes, durante e incluso después de comer o tomar café como deseo de bienestar.',
      de: 'Wird vor, während und sogar nach dem Essen oder Kaffee gesagt – als aufrichtiger Wunsch für Wohlbefinden.',
      hu: 'Étkezés vagy kávézás előtt, közben és utána is használják, szívből jövő jókívánságként.',
      ru: 'Звучит до, во время и даже после трапезы или чашки кофе как искреннее пожелание здоровья.',
      zh: '无论是开动前、用餐中还是品完咖啡后皆可使用，寄托着对身心滋养的真挚祝福。',
    },
    etiquetteTips: {
      en: 'Even passing by someone dining at an outdoor table, a friendly “Afiyet olsun” is warmly welcomed.',
      sr: 'Čak i u prolazu pored stola u bašti, prijateljsko „Afiyet olsun“ uvek izaziva osmeh.',
      es: 'Incluso al pasar junto a una mesa al aire libre, un cordial «Afiyet olsun» siempre es bien recibido.',
      de: 'Selbst im Vorbeigehen an einem gedeckten Tisch wird ein freundliches „Afiyet olsun“ herzlich erwidert.',
      hu: 'Akár egy szabadtéri asztal mellett elhaladva is kedves gesztus egy barátságos „Afiyet olsun”.',
      ru: 'Даже проходя мимо трапезничающих на террасе людей, тёплое «Афиет олсун» всегда вызывает улыбку.',
      zh: '哪怕路过露天餐桌，向用餐者微笑致意一句“Afiyet olsun”，都会收获温暖回应。',
    },
    example: {
      en: '“The waiter set down warm pide bread with a smile: Afiyet olsun!”',
      sr: '„Konobar je spustio topao pide hleb uz osmeh: Afiyet olsun!“',
      es: '«El camarero sirvió el pan pide caliente con una sonrisa: ¡Afiyet olsun!»',
      de: '„Der Kellner brachte warmes Pide-Brot mit einem Lächeln: Afiyet olsun!“',
      hu: '„A pincér mosolyogva tette le a meleg pide kenyeret: Afiyet olsun!”',
      ru: '«Официант с улыбкой поставил тёплую лепёшку пиде: Афиет олсун!»',
      zh: '“侍者微笑着端上热气腾腾的烤饼：Afiyet olsun！”',
    },
  },
  {
    id: 'tr-slang-kolay-gelsin',
    word: 'Kolay gelsin',
    cyrillic: 'Kolay gelsin',
    phonetic: 'koh-LYE gehl-SEEN',
    meaning: {
      en: '“May your work come easily” — respectful greeting to anyone working',
      sr: '„Neka vam je lak rad“ — srdačan pozdrav svakome ko radi',
      es: '«Que el trabajo te sea leve» — saludo respetuoso a quien trabaja',
      de: '„Möge deine Arbeit leicht von der Hand gehen“ – herzlicher Gruß an Arbeitende',
      hu: '„Könnyű munkát!” – tiszteletteljes köszöntés mindenkinek, aki dolgozik',
      ru: '«Лёгкой работы!» — уважительное приветствие каждому, кто трудится',
      zh: '“祝您工作顺心轻松”——向每一位劳动者致敬的暖心问候',
    },
    nuance: {
      en: 'One of the most gracious everyday phrases in Turkish—acknowledging human effort in bakeries, ferry piers, museums, and village markets.',
      sr: 'Jedan od najlepših svakodnevnih izraza u Turskoj koji odaje priznanje svakodnevnom trudu pekara, brodara, trgovaca i zanatlija.',
      es: 'Una de las expresiones más elegantes del turco cotidiano: reconoce el esfuerzo en panaderías, muelles, museos y mercados.',
      de: 'Eine der schönsten Alltagsformeln der Türkei – sie würdigt die Arbeit in Bäckereien, an Fähranlegern, Museen und Märkten.',
      hu: 'A török mindennapok egyik legnemesebb köszöntése, amely elismeri a pékek, révészek és kézművesek munkáját.',
      ru: 'Одна из самых красивых фраз турецкой речи — знак уважения к труду пекарей, моряков, музейных хранителей и мастеров.',
      zh: '土耳其日常最富人情味的问候之一，向面包师、渡轮船员、博物馆员与集市匠人的辛勤付出表达敬意。',
    },
    etiquetteTips: {
      en: 'Open any interaction at a shop, taxi, or ticket booth with “Merhaba, kolay gelsin” and notice how immediately warm the exchange becomes.',
      sr: 'Započnite razgovor u radnji, taksiju ili na blagajni sa „Merhaba, kolay gelsin“ i odmah ćete osetiti srdačnu toplinu.',
      es: 'Inicia cualquier conversación en una tienda o taquilla con «Merhaba, kolay gelsin» y notarás una calidez inmediata.',
      de: 'Beginnen Sie ein Gespräch im Laden oder am Schalter mit „Merhaba, kolay gelsin“ – die Atmosphäre öffnet sich sofort.',
      hu: 'Kezdj bármely boltban vagy jegypénztárnál egy „Merhaba, kolay gelsin” köszöntéssel, és azonnal barátságos mosolyt kapsz.',
      ru: 'Начните обращение в лавке или кассе с «Мерхаба, колай гельсин» — и общение мгновенно станет теплее.',
      zh: '在商铺、渡口或售票处开口先道一声“Merhaba, kolay gelsin”，瞬间就能拉近彼此距离。',
    },
    example: {
      en: '“Stepping into the spice shop at dawn: Merhaba, kolay gelsin!”',
      sr: '„Ulazeći u prodavnicu začina ujutru: Merhaba, kolay gelsin!“',
      es: '«Al entrar temprano en la tienda de especias: ¡Merhaba, kolay gelsin!»',
      de: '„Morgens beim Betreten des Gewürzladens: Merhaba, kolay gelsin!“',
      hu: '„Reggel a fűszerüzletbe lépve: Merhaba, kolay gelsin!”',
      ru: '«Заходя утром в лавку специй: Мерхаба, колай гельсин!»',
      zh: '“清晨步入香料铺时的问候：Merhaba, kolay gelsin！”',
    },
  },
  {
    id: 'tr-slang-eyvallah',
    word: 'Eyvallah',
    cyrillic: 'Eyvallah',
    phonetic: 'ey-vahl-LAH',
    meaning: {
      en: 'Warm thanks, gracious acceptance & heartfelt farewell',
      sr: 'Srdačno hvala, prihvatanje i topao pozdrav na rastanku',
      es: 'Gracias de corazón, aceptación serena y despedida afectuosa',
      de: 'Herzlicher Dank, gelassene Zustimmung & warmer Abschiedsgruß',
      hu: 'Szívből jövő köszönet, megbecsülés és barátságos búcsú',
      ru: 'Душевное спасибо, согласие и тёплое прощание',
      zh: '真挚致谢、豁达应允与温暖道别',
    },
    nuance: {
      en: 'Carrying centuries of Anatolian poetic courtesy, “Eyvallah” conveys gratitude without pretension—used for “thank you”, “you’re welcome”, or “take care”.',
      sr: 'Noseći vekove anadolijske uljudnosti, „Eyvallah“ izražava iskrenu zahvalnost i poštovanje bez formalnosti.',
      es: 'Con siglos de cortesía poética anatolia, «Eyvallah» expresa gratitud sincera y cercanía en un solo gesto.',
      de: 'Mit Jahrhunderten anatolischer Höflichkeit drückt „Eyvallah“ herzlichen Dank, Zustimmung oder Abschied zugleich aus.',
      hu: 'Évszázados anatóliai udvariasságot hordoz: egyszerre jelent őszinte köszönetet, elismerést és szívélyes búcsút.',
      ru: 'Слово с многовековой поэтичной вежливостью: выражает и искреннюю благодарность, и согласие, и доброе пожелание.',
      zh: '沉淀数百年安纳托利亚诗意礼节的一词多用，质朴而深情地传递“多谢”“不客气”与“保重”。',
    },
    etiquetteTips: {
      en: 'Often paired with a brief, understated nod or light touch over the heart—effortlessly dignified in neighbourhood cafés and artisan quarters.',
      sr: 'Često se izgovara uz blagi naklon glave ili kratak dodir srca — dostojanstveno i srdačno u lokalnim kafićima i zanatskim četvrtima.',
      es: 'Suele acompañarse de una leve inclinación de cabeza o mano al pecho: cercanía con elegancia en cafés y talleres.',
      de: 'Oft begleitet von einem leichten Nicken – würdevoll und herzlich in Nachbarschaftscafés und Handwerksvierteln.',
      hu: 'Gyakran finom bólintás kíséri – természetes és méltóságteljes a helyi teázókban és kézműves negyedekben.',
      ru: 'Часто сопровождается лёгким кивком или жестом к сердцу — уместно и тепло в квартальных кофейнях и мастерских.',
      zh: '常伴随轻微颔首或轻抚心口，在街巷茶馆与老工坊中显得格外真诚得体。',
    },
    example: {
      en: '“For the tea and the directions down to the ferry — eyvallah!”',
      sr: '„Hvala na čaju i smernicama do trajekta — eyvallah!“',
      es: '«Por el té y las indicaciones hasta el ferri: ¡eyvallah!»',
      de: '„Für den Tee und den Weg zur Fähre – eyvallah!“',
      hu: '„Köszönöm a teát és az útbaigazítást a komphoz – eyvallah!”',
      ru: '«За чай и дорогу к причалу — эйваллах!»',
      zh: '“多谢您的热茶和去渡口的指路——Eyvallah！”',
    },
  },
];

// ============================================================================
// 5. TURKEY 12-MONTH SEASONAL CALENDAR (Jan–Dec 2027, All 7 Languages)
// ============================================================================
export const TURKEY_SEASONAL_TIPS: TurkeyMonthlyCalendarCard[] = [
  {
    id: 'tr-jan',
    monthIndex: 0,
    setting: 'indoor',
    title: 'JANUARY 2027',
    subtitle: 'SNOW-DUSTED CAPPADOCIA & ISTANBUL HAMMAMS',
    image: selectorTurkeyCappadocia,
    highlights: [
      { label: 'Fairy chimneys under crisp white winter snow in Göreme & Uçhisar' },
      { label: 'Historic Ottoman marble hammams & steaming salep along the Bosphorus' },
      { label: 'Uncrowded Topkapı Palace, Hagia Sophia & Pera galleries' },
    ],
    mood: 'Quiet marble bathhouses, cinnamon-dusted winter salep, and snow-silenced Anatolian valleys',
    translations: {
      sr: { title: 'JANUAR 2027', subtitle: 'SNEŽNA KAPADOKIJA I ISTANBULSKI HAMAMI', mood: 'Mirni mermerni hamami, topao salep sa cimetom i snežne doline Anadolije' },
      es: { title: 'ENERO 2027', subtitle: 'CAPADOCIA NEVADA Y HAMMAMS DE ESTAMBUL', mood: 'Baños de mármol históricos, salep caliente con canela y valles nevados' },
      de: { title: 'JANUAR 2027', subtitle: 'VERSCHNEITES KAPPADOKIEN & ISTANBULER HAMMAMS', mood: 'Stille Marmor-Hammams, warmer Zimt-Salep und winterliche Tufftäler' },
      hu: { title: '2027. JANUÁR', subtitle: 'HAVAS KAPPADÓKIA ÉS ISZTAMBULI HAMAMOK', mood: 'Csendes márványfürdők, fahéjas forró szalep és hófödte völgyek' },
      ru: { title: 'ЯНВАРЬ 2027', subtitle: 'СНЕЖНАЯ КАППАДОКИЯ И ХАММАМЫ СТАМБУЛА', mood: 'Тёплые мраморные хаммамы, ароматный салеп с корицей и заснеженные долины' },
      zh: { title: '2027年1月', subtitle: '雪落卡帕多奇亚与伊斯坦布尔古浴场', mood: '静谧大理石土耳其浴、肉桂热兰茎饮与银装安纳托利亚峡谷' },
    },
  },
  {
    id: 'tr-feb',
    monthIndex: 1,
    setting: 'indoor',
    title: 'FEBRUARY 2027',
    subtitle: 'ALMOND BLOSSOMS IN DATÇA & WINTER MEZE',
    image: selectorTurkeyCappadocia,
    highlights: [
      { label: 'Early white almond blossoms carpeting the Datça Peninsula' },
      { label: 'Slow-cooked winter stews & baklava workshops in Gaziantep' },
      { label: 'Intimate Bosphorus fish taverns & classical concerts at AKM' },
    ],
    mood: 'First Aegean blossoms, rich southeastern gastronomy, and fireside Karaköy evenings',
    translations: {
      sr: { title: 'FEBRUAR 2027', subtitle: 'CVETANJE BADEMA NA DATČI I ZIMSKO MEZE', mood: 'Prvi egejski cvetovi, bogata kuhinja Gaziantepa i tople večeri u Karakoju' },
      es: { title: 'FEBRERO 2027', subtitle: 'ALMENDROS EN DATÇA Y MEZE DE INVIERNO', mood: 'Primeras flores del Egeo, alta cocina de Gaziantep y veladas en Karaköy' },
      de: { title: 'FEBRUAR 2027', subtitle: 'MANDELBLÜTE IN DATÇA & WINTER-MEZE', mood: 'Erste Blüten der Ägäis, reiche Küche in Gaziantep und gemütliche Abende in Karaköy' },
      hu: { title: '2027. FEBRUÁR', subtitle: 'MANDULAVIRÁGZÁS DATÇÁN ÉS TÉLI MEZE', mood: 'Korai égei virágzás, gazdag gaziantepi konyha és meghitt esték Karaköyben' },
      ru: { title: 'ФЕВРАЛЬ 2027', subtitle: 'ЦВЕТЕНИЕ МИНДАЛЯ В ДАТЧЕ И ЗИМНИЕ МЕЗЕ', mood: 'Первые эгейские цветы, гастрономия Газиантепа и уютные вечера в Каракёе' },
      zh: { title: '2027年2月', subtitle: '达特恰杏花初绽与冬日酒馆', mood: '爱琴海早春杏花、加济安泰普匠心美食与卡拉柯伊暖夜' },
    },
  },
  {
    id: 'tr-mar',
    monthIndex: 2,
    setting: 'mountain',
    title: 'MARCH 2027',
    subtitle: 'ANCIENT MARBLE CITIES IN SPRING BLOOM',
    image: selectorTurkeyCappadocia,
    highlights: [
      { label: 'Wildflowers framing Ephesus, Aphrodisias & Pergamon ruins' },
      { label: 'Ideal crisp hiking weather along the Lycian Way headlands' },
      { label: 'Pamukkale thermal waters under clear spring skies' },
    ],
    mood: 'Verdant marble sanctuaries, bracing coastal trails, and serene pre-season warmth',
    translations: {
      sr: { title: 'MART 2027', subtitle: 'ANTIČKI MERMERNI GRADOVI U PROLEĆNOM CVATU', mood: 'Poljsko cveće oko Efesa i Afrodizijasa, sveže staze Likije i prolećni mir' },
      es: { title: 'MARZO 2027', subtitle: 'CIUDADES DE MÁRMOL EN FLOR PRIMAVERAL', mood: 'Flores silvestres en Éfeso y Afrodisias, senderos licios y calma luminosa' },
      de: { title: 'MÄRZ 2027', subtitle: 'ANTIKE MARMORSTÄDTE IM FRÜHLINGSBLÜHEN', mood: 'Wildblumen in Ephesos und Aphrodisias, klares Wanderwetter auf dem Lykischen Weg' },
      hu: { title: '2027. MÁRCIUS', subtitle: 'ÓKORI MÁRVÁNYVÁROSOK TAVASZI VIRÁGZÁSBAN', mood: 'Vadvirágos ókori romok, friss lükiai túraösvények és tiszta tavaszi égbolt' },
      ru: { title: 'МАРТ 2027', subtitle: 'АНТИЧНЫЕ МРАМОРНЫЕ ГОРОДА В ВЕСЕННЕМ ЦВЕТУ', mood: 'Полевые цветы в Эфесе и Афродисиасе, свежие тропы Ликии и весенняя тишина' },
      zh: { title: '2027年3月', subtitle: '繁花掩映的古大理石名城', mood: '野花点缀以弗所与阿芙罗狄西亚、吕基亚步道清朗徒步' },
    },
  },
  {
    id: 'tr-apr',
    monthIndex: 3,
    setting: 'indoor_coastal',
    title: 'APRIL 2027',
    subtitle: 'ISTANBUL TULIP SEASON & JUDAS TREES',
    image: selectorTurkeyCappadocia,
    highlights: [
      { label: 'Millions of tulips blooming in Emirgan Park & Gülhane Gardens' },
      { label: 'Violet erguvan (Judas trees) lining both shores of the Bosphorus' },
      { label: 'Ideal mild sunshine across Cappadocia & southeastern heritage sites' },
    ],
    mood: 'Istanbul’s most poetic month: purple Bosphorus blossoms, tulips, and luminous spring days',
    translations: {
      sr: { title: 'APRIL 2027', subtitle: 'SEZONA LALA U ISTANBULU I CVETANJE BOSFORA', mood: 'Najpoetičniji mesec Istanbula: milioni lala, ljubičasti erguvan i blistavo proleće' },
      es: { title: 'ABRIL 2027', subtitle: 'TULIPANES DE ESTAMBUL Y ÁRBOLES DEL AMOR', mood: 'El mes más poético de Estambul: tulipanes en Emirgan y orillas violetas en el Bósforo' },
      de: { title: 'APRIL 2027', subtitle: 'TULPENBLÜTE IN ISTANBUL & JUDASBÄUME', mood: 'Istanbuls poetischster Monat: Tulpen im Emirgan-Park und violette Bosporus-Ufer' },
      hu: { title: '2027. ÁPRILIS', subtitle: 'ISZTAMBULI TULIPÁNVIRÁGZÁS ÉS JÚDÁSFÁK', mood: 'Isztambul legköltőibb hónapja: tulipánmezők és lila virágba boruló Boszporusz' },
      ru: { title: 'АПРЕЛЬ 2027', subtitle: 'ФЕСТИВАЛЬ ТЮЛЬПАНОВ И БАГРЯНИК НА БОСФОРЕ', mood: 'Самый поэтичный месяц Стамбула: тюльпаны Эмиргана и сиреневые берега пролива' },
      zh: { title: '2027年4月', subtitle: '伊斯坦布尔郁金香季与紫荆两岸', mood: '伊斯坦布尔最具诗意的月份：数百万郁金香与博斯普鲁斯紫荆花海' },
    },
  },
  {
    id: 'tr-may',
    monthIndex: 4,
    setting: 'coastal',
    title: 'MAY 2027',
    subtitle: 'TURQUOISE COAST OPENING & CAPPADOCIA DAWNS',
    image: selectorTurkeyCappadocia,
    highlights: [
      { label: 'Calm sunrise balloon launches & rose-valley walks in Cappadocia' },
      { label: 'Early Blue Voyage gulet sailings in Göcek, Kaş & Kekova' },
      { label: 'Aegean artichoke & wild-herb harvests across Urla & Alaçatı' },
    ],
    mood: 'Warm Mediterranean seas, clear highland mornings, and effortless golden shoulder season',
    translations: {
      sr: { title: 'MAJ 2027', subtitle: 'OTVARANJE TIRKIZNE OBALE I ZORE KAPADOKIJE', mood: 'Mirna jutra sa balonima, prva plava krstarenja i prolećni mirisi Egeja' },
      es: { title: 'MAYO 2027', subtitle: 'APERTURA DE LA COSTA TURQUESA Y AMANECERES', mood: 'Globos al alba en Capadocia, primeras travesías en goleta y brisa del Egeo' },
      de: { title: 'MAI 2027', subtitle: 'SAISONSTART AN DER TÜRKISKÜSTE & KAPPADOKIEN', mood: 'Ruhige Ballon-Sonnenaufgänge, erste Gulet-Törns und milde Ägäis-Wärme' },
      hu: { title: '2027. MÁJUS', subtitle: 'TÜRKIZ-PARTI SZEZONNYITÓ ÉS KAPPADÓKIAI HAJNALOK', mood: 'Csendes ballonfelszállások, első Kék Utazások és üde égei ízek' },
      ru: { title: 'МАЙ 2027', subtitle: 'СТАРТ БИРЮЗОВОГО СЕЗОНА И РАССВЕТЫ КАППАДОКИИ', mood: 'Спокойные рассветные шары, первые круизы на гулетах и нежное тепло Эгеи' },
      zh: { title: '2027年5月', subtitle: '绿松石海岸启航与卡帕多奇亚晨曦', mood: '平稳热气球日出、首批蓝色木帆航程与爱琴海明媚平季' },
    },
  },
  {
    id: 'tr-jun',
    monthIndex: 5,
    setting: 'coastal',
    title: 'JUNE 2027',
    subtitle: 'BLUE VOYAGES & ISTANBUL MUSIC FESTIVAL',
    image: selectorTurkeyCappadocia,
    highlights: [
      { label: 'Istanbul Music Festival concerts in Hagia Irene & historic courtyards' },
      { label: 'Crystal-clear swimming over sunken Lycian ruins in Kekova' },
      { label: 'Breezy stone-alley dinners in Bodrum Peninsula & Bozcaada' },
    ],
    mood: 'Luminous solstice evenings, classical acoustics in Byzantine courtyards, and emerald coves',
    translations: {
      sr: { title: 'JUN 2027', subtitle: 'PLAVA KRSTARENJA I MUZIČKI FESTIVAL U ISTANBULU', mood: 'Koncerti u Aja Irini, bistro more nad Kekovom i vetrovite egejske večeri' },
      es: { title: 'JUNIO 2027', subtitle: 'TRAVESÍA AZUL Y FESTIVAL DE MÚSICA DE ESTAMBUL', mood: 'Conciertos en Santa Irene, aguas cristalinas en Kekova y noches junto al Egeo' },
      de: { title: 'JUNI 2027', subtitle: 'BLAUE REISE & ISTANBUL MUSIC FESTIVAL', mood: 'Konzerte in der Hagia Irene, glasklare Buchten vor Kekova und laue Sommerabende' },
      hu: { title: '2027. JÚNIUS', subtitle: 'KÉK UTAZÁSOK ÉS ISZTAMBULI ZENEI FESZTIVÁL', mood: 'Koncertek történelmi udvarokban, kristálytiszta víz Kekovánál és lágy égei esték' },
      ru: { title: 'ИЮНЬ 2027', subtitle: 'ГОЛУБЫЕ КРУИЗЫ И МУЗЫКАЛЬНЫЙ ФЕСТИВАЛЬ', mood: 'Концерты в соборе Святой Ирины, прозрачная вода Кековы и тёплые эгейские вечера' },
      zh: { title: '2027年6月', subtitle: '蓝色木帆航程与伊斯坦布尔音乐节', mood: '历史庭院古典乐声、凯科瓦水下遗迹碧波与清风石巷晚宴' },
    },
  },
  {
    id: 'tr-jul',
    monthIndex: 6,
    setting: 'coastal',
    title: 'JULY 2027',
    subtitle: 'AEGEAN ISLAND BREEZES & BLACK SEA HIGHLANDS',
    image: selectorTurkeyCappadocia,
    highlights: [
      { label: 'Refreshing northern meltem winds across Bozcaada, Cunda & Çeşme' },
      { label: 'Misty alpine yayla plateaus & tea gardens of the Kaçkar Mountains' },
      { label: 'Starlit rooftop dining overlooking the Bosphorus & Golden Horn' },
    ],
    mood: 'Crisp sea breezes, cool highland pastures in the northeast, and vibrant waterfront nights',
    translations: {
      sr: { title: 'JUL 2027', subtitle: 'EGEJSKI POVETARAC I CRNOMORSKE PLANINE', mood: 'Osvežavajući meltem na Bozdžadi i Čundi, sveže visoravni Kačkara i letnje večeri' },
      es: { title: 'JULIO 2027', subtitle: 'BRISAS DEL EGEO Y PRADERAS DEL MAR NEGRO', mood: 'Brisas frescas en Bozcaada y Cunda, altiplanos verdes de Kaçkar y noches junto al mar' },
      de: { title: 'JULI 2027', subtitle: 'ÄGÄIS-BRISEN & SCHWARZMEER-HOCHLAND', mood: 'Erfrischender Meltemi auf Bozcaada, kühle Almen im Kaçkar-Gebirge und Sommernächte' },
      hu: { title: '2027. JÚLIUS', subtitle: 'ÉGEI SZELLŐK ÉS FEKETE-TENGERI MAGASLATOK', mood: 'Frissítő szél Bozcaadán, hűs hegyi legelők a Kaçkarban és csillagfényes teraszok' },
      ru: { title: 'ИЮЛЬ 2027', subtitle: 'БРИЗЫ ЭГЕЙСКОГО МОРЯ И ГОРЫ ПРИЧЕРНОМОРЬЯ', mood: 'Освежающий ветер на Бозджааде, прохладные луга Качкара и звёздные ужины на Босфоре' },
      zh: { title: '2027年7月', subtitle: '爱琴海清风与黑海高山草甸', mood: '博兹贾阿达海风拂面、卡奇卡尔云雾茶山避暑与星空露台晚餐' },
    },
  },
  {
    id: 'tr-aug',
    monthIndex: 7,
    setting: 'coastal',
    title: 'AUGUST 2027',
    subtitle: 'PINE COVES, SUNSET ANCHORAGES & FIG SEASON',
    image: selectorTurkeyCappadocia,
    highlights: [
      { label: 'Fresh Aegean purple figs & late-summer stone-fruit markets' },
      { label: 'Quiet morning swims in Bozburun, Selimiye & Patara dunes' },
      { label: 'Open-air opera & ballet under the stars at Aspendos Roman Theatre' },
    ],
    mood: 'Ripe figs, warm midnight waters, and unforgettable acoustics inside a 2nd-century Roman theatre',
    translations: {
      sr: { title: 'AVGUST 2027', subtitle: 'BOROVE UVALE, SIDRIŠTA I SEZONA SMOKAVA', mood: 'Zrele smokve, toplo noćno more i opera pod zvezdama u rimskom pozorištu Aspendos' },
      es: { title: 'AGOSTO 2027', subtitle: 'CALAS DE PINOS, FONDEADEROS E HIGOS MADUROS', mood: 'Higos recién recogidos, aguas cálidas y ópera bajo las estrellas en el teatro de Aspendos' },
      de: { title: 'AUGUST 2027', subtitle: 'PINIENBUCHTEN, ANKERPLÄTZE & FEIGENSAISON', mood: 'Reife Feigen, warmes Abendmeer und Oper unter Sternen im römischen Theater von Aspendos' },
      hu: { title: '2027. AUGUSZTUS', subtitle: 'FENYVES ÖBLÖK, HORGONYZÓK ÉS FÜGESZEZON', mood: 'Érett füge, meleg éjszakai tenger és szabadtéri opera az aszpendoszi római színházban' },
      ru: { title: 'АВГУСТ 2027', subtitle: 'СОСНОВЫЕ БУХТЫ, ЯКОРНЫЕ СТОЯНКИ И СЕЗОН ИНЖИРА', mood: 'Спелый инжир, тёплое море и опера под звёздами в античном театре Аспендоса' },
      zh: { title: '2027年8月', subtitle: '松林海湾、夕阳泊船与无花果季', mood: '熟透爱琴海无花果、温暖夜海与阿斯潘多斯古罗马剧场星空歌剧' },
    },
  },
  {
    id: 'tr-sep',
    monthIndex: 8,
    setting: 'indoor_coastal',
    title: 'SEPTEMBER 2027',
    subtitle: 'BOZCAADA VINTAGE, URLA HARVEST & VELVET SEA',
    image: selectorTurkeyCappadocia,
    highlights: [
      { label: 'Grape harvest festivals in Bozcaada, Urla & Cappadocia estates' },
      { label: 'Silky, calm Turquoise Coast seas with softer Mediterranean sun' },
      { label: 'Istanbul Biennial & autumn contemporary art openings' },
    ],
    mood: 'Peak travel perfection: golden vineyards, serene swimming, and vibrant Istanbul gallery openings',
    translations: {
      sr: { title: 'SEPTEMBAR 2027', subtitle: 'BERBA GROŽĐA NA BOZDŽADI I BARŠUNASTO MORE', mood: 'Savršena ravnoteža godine: zlatni vinogradi, toplo more i umetničke galerije Istanbula' },
      es: { title: 'SEPTIEMBRE 2027', subtitle: 'VENDIMIA EN BOZCAADA, URLA Y MAR DE TERCIOPELO', mood: 'Equilibrio perfecto: viñedos dorados, mar sereno y aperturas de arte en Estambul' },
      de: { title: 'SEPTEMBER 2027', subtitle: 'WEINLESE IN BOZCAADA, URLA & SAMTWEICHES MEER', mood: 'Reiseperfektion: goldene Weinberge, ruhiges warmes Meer und Istanbuler Kunstsaison' },
      hu: { title: '2027. SZEPTEMBER', subtitle: 'BOZCAADA SZÜRET, URLA ÉS BÁRSONYOS TENGER', mood: 'Tökéletes egyensúly: aranyló szőlőskertek, nyugodt meleg tenger és isztambuli művészet' },
      ru: { title: 'СЕНТЯБРЬ 2027', subtitle: 'СБОР УРОЖАЯ В БОЗДЖААДЕ И БАРХАТНОЕ МОРЕ', mood: 'Идеальный баланс: золотые виноградники, шёлковое море и осенние выставки Стамбула' },
      zh: { title: '2027年9月', subtitle: '博兹贾阿达采收季、乌尔拉酒庄与丝绒海面', mood: '全年黄金巅峰：金色葡萄园、温润碧海与伊斯坦布尔秋季艺术展' },
    },
  },
  {
    id: 'tr-oct',
    monthIndex: 9,
    setting: 'mountain',
    title: 'OCTOBER 2027',
    subtitle: 'GOLDEN CAPPADOCIA, POMEGRANATES & LYCIAN TRAILS',
    image: selectorTurkeyCappadocia,
    highlights: [
      { label: 'Amber apricot & poplar foliage glowing across Cappadocia valleys' },
      { label: 'Freshly pressed ruby pomegranate juice on every Istanbul street corner' },
      { label: 'Pleasant swimming in Antalya, Kaş & Fethiye alongside cool trail mornings' },
    ],
    mood: 'Warm amber afternoons, ruby pomegranates, and uncrowded UNESCO marvels across Anatolia',
    translations: {
      sr: { title: 'OKTOBAR 2027', subtitle: 'ZLATNA KAPADOKIJA, NAR I STAZE LIKIJE', mood: 'Jesenje zlato u dolinama Kapadokije, sveže ceđeni nar i mirni UNESCO lokaliteti' },
      es: { title: 'OCTUBRE 2027', subtitle: 'CAPADOCIA DORADA, GRANADAS Y SENDEROS LICIOS', mood: 'Tardes ámbar en los valles, zumo fresco de granada y monumentos sin multitudes' },
      de: { title: 'OKTOBER 2027', subtitle: 'GOLDENES KAPPADOKIEN, GRANATÄPFEL & LYKIEN', mood: 'Bernsteinfarbene Täler, frisch gepresster Granatapfelsaft und ruhige Weltkulturerbestätten' },
      hu: { title: '2027. OKTÓBER', subtitle: 'ARANYLÓ KAPPADÓKIA, GRÁNÁTALMA ÉS LÜKIA', mood: 'Meleg borostyán délutánok, friss gránátalmalé és csendes anatóliai csodák' },
      ru: { title: 'ОКТЯБРЬ 2027', subtitle: 'ЗОЛОТАЯ КАППАДОКИЯ, ГРАНАТЫ И ЛИКИЙСКИЕ ТРОПЫ', mood: 'Янтарные долины, свежевыжатый гранатовый сок и спокойные прогулки по древним городам' },
      zh: { title: '2027年10月', subtitle: '金色卡帕多奇亚、红石榴与吕基亚步道', mood: '琥珀色秋日峡谷、街头鲜榨石榴汁与清朗少人的世界遗产之旅' },
    },
  },
  {
    id: 'tr-nov',
    monthIndex: 10,
    setting: 'indoor',
    title: 'NOVEMBER 2027',
    subtitle: 'AEGEAN OLIVE HARVEST & MESOPOTAMIAN AUTUMN',
    image: selectorTurkeyCappadocia,
    highlights: [
      { label: 'Early-harvest cold-pressed olive oil mills in Ayvalık & Urla' },
      { label: 'Ideal crisp days for Göbekli Tepe, Mardin stone terraces & Gaziantep' },
      { label: 'Bosphorus bonito (palamut) & bluefish (lüfer) peak seafood season' },
    ],
    mood: 'Emerald-green olive oil, golden southeastern limestone towns, and prime Bosphorus fish season',
    translations: {
      sr: { title: 'NOVEMBAR 2027', subtitle: 'BERBA MASLINA NA EGEJU I JESEN U MESOPOTAMIJI', mood: 'Sveže ceđeno maslinovo ulje u Ajvaliku, kameni Mardin i vrhunac riblje sezone na Bosforu' },
      es: { title: 'NOVIEMBRE 2027', subtitle: 'COSECHA DE OLIVA EGEA Y OTOÑO EN MARDIN', mood: 'Aceite nuevo en Ayvalık, terrazas doradas de Mardin y temporada de pescado del Bósforo' },
      de: { title: 'NOVEMBER 2027', subtitle: 'OLIVENERNETE AN DER ÄGÄIS & HERBST IN MARDIN', mood: 'Frisches Olivenöl in Ayvalık, goldene Steinterrassen in Mardin und Bosporus-Fischsaison' },
      hu: { title: '2027. NOVEMBER', subtitle: 'ÉGEI OLÍVASZÜRET ÉS ŐSZ MARDINBAN', mood: 'Frissen préselt olívaolaj Ayvalıkban, Mardin kőteraszai és a Boszporusz halszezonja' },
      ru: { title: 'НОЯБРЬ 2027', subtitle: 'СБОР ОЛИВОК В АЙВАЛЫКЕ И ОСЕНЬ В МАРДИНЕ', mood: 'Изумрудное молодое масло, каменные террасы Мардина и лучший сезон рыбы на Босфоре' },
      zh: { title: '2027年11月', subtitle: '爱琴海橄榄采收与美索不达米亚金秋', mood: '艾瓦勒克初榨橄榄油、马尔丁金色石城与博斯普鲁斯海鲜最肥美时节' },
    },
  },
  {
    id: 'tr-dec',
    monthIndex: 11,
    setting: 'indoor',
    title: 'DECEMBER 2027',
    subtitle: 'SHAB-I ARUS IN KONYA & ROASTED CHESTNUTS',
    image: selectorTurkeyCappadocia,
    highlights: [
      { label: 'Rumi’s Şeb-i Arus commemorative Whirling Dervish ceremonies in Konya (mid-Dec)' },
      { label: 'Brazier-roasted chestnuts & warm boza in historic Vefa, Istanbul' },
      { label: 'Quiet luxury boutique cave-hotel firesides in Cappadocia' },
    ],
    mood: 'Contemplative Sufi music, cinnamon-topped winter boza, and atmospheric candlelit nights',
    translations: {
      sr: { title: 'DECEMBAR 2027', subtitle: 'ŠEB-I ARUS U KONJI I PEČENI KESTENI', mood: 'Duhovna muzika u Konji, topla boza u četvrti Vefa i kamini kamenih hotela Kapadokije' },
      es: { title: 'DICIEMBRE 2027', subtitle: 'ŞEB-I ARUS EN KONYA Y CASTAÑAS ASADAS', mood: 'Música sufí contemplativa, boza tibia en Vefa y noches serenas junto al fuego' },
      de: { title: 'DEZEMBER 2027', subtitle: 'ŞEB-I ARUS IN KONYA & GERÖSTETE MARONEN', mood: 'Kontemplative Sufi-Musik, warmes Boza in Vefa und Kaminfeuer in Kappadokien' },
      hu: { title: '2027. DECEMBER', subtitle: 'ŞEB-I ARUS KONYÁBAN ÉS SÜLT GESZTENYE', mood: 'Elmélkedő szúfi zene, meleg boza Vefában és kandallótűz Kappadókiában' },
      ru: { title: 'ДЕКАБРЬ 2027', subtitle: 'ШЕБ-И АРУС В КОНЬЕ И ЖАРЕНЫЕ КАШТАНЫ', mood: 'Созерцательная суфийская музыка, тёплая боза в Вефе и уютные камины Каппадокии' },
      zh: { title: '2027年12月', subtitle: '科尼亚旋转舞纪念夜与炭烤糖炒栗子', mood: '沉静苏菲乐声、老街温热博扎饮与卡帕多奇亚洞穴壁炉冬夜' },
    },
  },
];
