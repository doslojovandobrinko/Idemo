/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Italy — Exclusive Cultural Briefings, Quiz, Local Wisdom,
 * Social Codes & Italian Expressions, and 12-Month Seasonal Calendar.
 *
 * Strictly Italy-only across all 7 canonical languages (en, sr, de, es, hu, ru, zh):
 * zero cross-country leakage or foreign currency references.
 */

import type { UsefulTip, DidYouKnow } from '../types';
import type { QuizQuestion } from './culturalQuizData';
import type { SlangTerm } from '../components/SlangCrypt';
import selectorItalyColosseum from '../assets/images/selector_italy_colosseum_1798098540351.jpg';

export interface ItalyMonthlyCalendarCard {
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
// 1. ITALY CULTURAL QUIZ POOL (8 Questions across Italy's Heritage Regions)
// ============================================================================
export const ITALY_CULTURAL_QUIZ_POOL: QuizQuestion[] = [
  {
    id: 'it-quiz-01-pantheon-dome',
    category: 'Roman Engineering',
    question: {
      en: 'Nearly 2,000 years after Emperor Hadrian rebuilt Rome’s Pantheon, what engineering secret keeps its 43.3-metre unreinforced concrete dome standing?',
      sr: 'Gotovo 2.000 godina nakon što je car Hadrijan obnovio rimski Panteon, koja inženjerska tajna i dalje drži njegovu betonsku kupolu bez armature prečnika 43,3 metra?',
      es: 'Casi 2.000 años después de que Adriano reconstruyera el Panteón de Roma, ¿qué secreto de ingeniería mantiene en pie su cúpula de hormigón sin armar de 43,3 metros?',
      de: 'Fast 2.000 Jahre nach Kaiser Hadrians Neubau des römischen Pantheons: Welches bautechnische Geheimnis trägt bis heute die 43,3 Meter breite unbewehrte Betonkuppel?',
      hu: 'Közel 2000 évvel azután, hogy Hadrianus császár újjáépítette a római Pantheont, milyen mérnöki titok tartja ma is a 43,3 méteres, vasalatlan betonkupolát?',
      ru: 'Спустя почти 2 000 лет после перестройки римского Пантеона императором Адрианом, какой инженерный секрет до сих пор удерживает его 43,3-метровый неармированный бетонный купол?',
      zh: '哈德良皇帝重建罗马万神殿近两千年后，究竟是什么建筑奥秘让其直径43.3米的无钢筋混凝土穹顶至今屹立不倒？',
    },
    options: {
      en: [
        'Progressively lighter volcanic aggregates—from dense basalt at the base to featherweight pumice around the open oculus—plus sunken coffers',
        'Hidden bronze chains poured inside solid marble blocks',
        'A timber roof truss sealed behind stucco plaster',
        'Twelve iron flying buttresses added in the Baroque era',
      ],
      sr: [
        'Postepeno lakši vulkanski agregati — od teškog bazalta u osnovi do laganog plovućca oko otvorenog okulusa — uz udubljene kasetone',
        'Skriveni bronzani lanci izliveni u mermerne blokove',
        'Drvena krovna konstrukcija skrivena iza maltera',
        'Dvanaest gvozdenih potpornih lukova dodatih u baroku',
      ],
      es: [
        'Áridos volcánicos cada vez más ligeros —desde basalto denso en la base hasta piedra pómez junto al óculo— y casetones rebajados',
        'Cadenas de bronce ocultas dentro de bloques de mármol',
        'Una armadura de madera cubierta con estuco',
        'Doce arbotantes de hierro añadidos en el Barroco',
      ],
      de: [
        'Stufenweise leichtere Vulkanzuschläge – von schwerem Basalt an der Basis bis zu federleichtem Bimsstein am offenen Okulus – sowie Kassettierungen',
        'Verborgene Bronzeketten in massiven Marmorblöcken',
        'Ein hölzerner Dachstuhl hinter Stuckputz',
        'Zwölf eiserne Strebebögen aus der Barockzeit',
      ],
      hu: [
        'Felfelé fokozatosan könnyebb vulkáni adalékanyagok – az alapon nehéz bazalt, az oculus körül könnyű habkő – süllyesztett kazettákkal',
        'Márványtömbökbe öntött rejtett bronzláncok',
        'Stukkó mögé rejtett faszerkezetű tető',
        'A barokk korban hozzáadott tizenkét vas támpillér',
      ],
      ru: [
        'Постепенно облегчающиеся вулканические наполнители — от тяжёлого базальта у основания до лёгкой пемзы у окулюса — и глубокие кессоны',
        'Скрытые бронзовые цепи внутри мраморных блоков',
        'Деревянные стропила под слоем штукатурки',
        'Двенадцать железных аркбутанов эпохи барокко',
      ],
      zh: [
        '自下而上逐层减重的火山骨料——底部为致密玄武岩，顶部圆窗周围采用极轻浮石——并结合凹陷藻井减重',
        '浇筑在实心大理石内的隐藏青铜链条',
        '隐藏在灰泥之后的木质屋架',
        '巴洛克时期增设的十二道铸铁飞扶壁',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Roman builders thinned the dome from 6.4 metres at its base to just 1.2 metres around the 9-metre oculus—still the world’s largest unreinforced concrete dome.',
      sr: 'Rimski graditelji su stanjili kupolu sa 6,4 metra u osnovi na samo 1,2 metra oko okulusa — i danas najveću betonsku kupolu bez armature na svetu.',
      es: 'Los constructores romanos redujeron el grosor de 6,4 m en la base a solo 1,2 m en el óculo: sigue siendo la mayor cúpula de hormigón sin armar del mundo.',
      de: 'Die römischen Baumeister verjüngten die Schale von 6,4 m an der Basis auf nur 1,2 m am Okulus – bis heute die größte unbewehrte Betonkuppel der Welt.',
      hu: 'A római építészek 6,4 méterről 1,2 méterre vékonyították a kupolát az oculus felé – a mai napig a világ legnagyobb vasalatlan betonkupolája.',
      ru: 'Римляне уменьшили толщину свода с 6,4 м у основания до 1,2 м у окулюса — это до сих пор крупнейший неармированный бетонный купол мира.',
      zh: '古罗马工匠还将穹顶厚度从底部的6.4米渐薄至圆窗边缘的1.2米，至今仍是世界最大的无钢筋混凝土穹顶。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'it-quiz-02-brunelleschi-duomo',
    category: 'Florence & Renaissance',
    question: {
      en: 'How did Filippo Brunelleschi construct Florence Cathedral’s towering octagonal terracotta dome in the 1420s without wooden scaffolding reaching the ground?',
      sr: 'Kako je Filipo Bruneleski 1420-ih izgradio veličanstvenu osmougaonu kupolu firentinske katedrale bez drvenih skela oslonjenih na tlo?',
      es: '¿Cómo construyó Filippo Brunelleschi en la década de 1420 la gran cúpula octogonal de ladrillo de Florencia sin cimbras de madera desde el suelo?',
      de: 'Wie errichtete Filippo Brunelleschi in den 1420er-Jahren die achteckige Terrakottakuppel des Florentiner Doms ohne bodengestütztes Holzgerüst?',
      hu: 'Hogyan építette meg Filippo Brunelleschi az 1420-as években a firenzei dóm nyolcszögletű kupoláját a talajig érő faállványzat nélkül?',
      ru: 'Как Филиппо Брунеллески в 1420-х годах возвёл грандиозный восьмигранный кирпичный купол Флорентийского собора без деревянных лесов от пола?',
      zh: '1420年代，菲利波·布鲁内莱斯基如何在不搭建落地木脚手架的情况下，建成佛罗伦萨圣母百花大教堂的八角形红砖穹顶？',
    },
    options: {
      en: [
        'A self-supporting double-shell dome laid in interlocking herringbone brickwork (“spina di pesce”) bound by concealed stone and timber tension chains',
        'Casting solid concrete sections in wooden moulds overnight',
        'Pre-assembling copper panels in Pisa and hoisting them whole',
        'Stacking hollow Roman amphorae glued with lime mortar',
      ],
      sr: [
        'Samonosećom dvoslojnom kupolom sa ciglama slaganim u „riblju kost“ (spina di pesce) i skrivenim kamenim i drvenim prstenovima',
        'Livenjem betonskih segmenata u drvenim kalupima',
        'Prethodnim sklapanjem bakarnih ploča u Pizi',
        'Slaganjem šupljih rimskih amfora u krečni malter',
      ],
      es: [
        'Una cúpula autoportante de doble cascarón con ladrillos en espina de pez («spina di pesce») y cadenas ocultas de piedra y madera',
        'Vertiendo hormigón en moldes de madera cada noche',
        'Ensamblando paneles de cobre en Pisa antes de izarlos',
        'Apilando ánforas romanas huecas con mortero de cal',
      ],
      de: [
        'Durch eine selbsttragende Doppelschale im Fischgrätverband („spina di pesce“) mit verborgenen Zugankern aus Stein und Holz',
        'Durch nächtliches Gießen massiver Betonelemente',
        'Durch vorgefertigte Kupferplatten aus Pisa',
        'Durch hohle römische Amphoren in Kalkmörtel',
      ],
      hu: [
        'Önhordó kettős héjszerkezettel, halszálkamintás téglafalazással („spina di pesce”) és rejtett kő- és fa feszítőgyűrűkkel',
        'Éjszaka faformákba öntött tömör betonnal',
        'Pisában előre összeszerelt rézlemezek felhúzásával',
        'Mészhabarcsba rakott üreges római amforákkal',
      ],
      ru: [
        'Самонесущим двухслойным куполом с кирпичной кладкой «в ёлочку» (spina di pesce) и скрытыми каменными и деревянными обручами',
        'Заливкой сплошного бетона в деревянную опалубку',
        'Сборкой медных панелей в Пизе с последующим подъёмом',
        'Укладкой полых римских амфор на известковый раствор',
      ],
      zh: [
        '采用自承重双层穹顶结构、互锁人字形砖砌法（spina di pesce）以及暗藏石木拉力环链',
        '连夜用木模浇筑实心混凝土块',
        '在比萨预装铜板后整体吊装',
        '用石灰砂浆粘合中空古罗马陶罐叠砌',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Climbing the 463 steps between Brunelleschi’s inner and outer shells still reveals the exact spiral brickwork that inaugurated Renaissance architecture.',
      sr: 'Uspon od 463 stepenika između unutrašnje i spoljašnje ljuske Bruneleskijeve kupole i danas otkriva spiralno zidanje koje je započelo renesansu.',
      es: 'Subir los 463 escalones entre las dos cáscaras de Brunelleschi permite contemplar la obra maestra que inauguró la arquitectura del Renacimiento.',
      de: 'Der Aufstieg über 463 Stufen zwischen den beiden Schalen lässt noch heute das geniale Mauerwerk erleben, das die Renaissance einläutete.',
      hu: 'A két kupolahéj között kanyargó 463 lépcsőfokon ma is közelről látható a reneszánsz építészetet megnyitó falazási bravúr.',
      ru: 'Подъём по 463 ступеням между внутренней и внешней оболочками до сих пор открывает гениальную кладку, с которой началась архитектура Возрождения.',
      zh: '沿两层穹顶夹层间的463级台阶登顶，至今仍能近距离观赏开启文艺复兴建筑纪元的螺旋砖砌杰作。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'it-quiz-03-venice-foundations',
    category: 'Venetian Lagoon',
    question: {
      en: 'How have Venice’s marble palazzi and basilicas stood upright for centuries on soft lagoon mudflats without rotting?',
      sr: 'Kako venecijanske mermerne palate i bazilike vekovima stoje na mekom tlu lagune, a da njihovi drveni temelji ne istrule?',
      es: '¿Cómo han resistido durante siglos los palacios de mármol y basílicas de Venecia sobre el fango de la laguna sin pudrirse?',
      de: 'Warum stehen Venedigs Marmorpaläste und Basiliken seit Jahrhunderten stabil auf weichem Lagunenschlick, ohne dass ihre Holzpfähle verrotten?',
      hu: 'Hogyan állnak évszázadok óta szilárdan Velence márványpalotái a puha lagúnaiszapon anélkül, hogy cölöpjeik elkorhadnának?',
      ru: 'Как мраморные палаццо и базилики Венеции столетиями стоят на мягком иле лагуны, не давая сваям сгнить?',
      zh: '威尼斯的大理石宫殿与教堂矗立在松软泻湖淤泥之上数百年，木桩地基为何不会腐烂？',
    },
    options: {
      en: [
        'Millions of tightly driven alder, oak, and larch piles sealed in oxygen-free clay petrify over centuries, capped with waterproof Istrian limestone',
        'Solid volcanic granite rafts floated from Mount Vesuvius',
        'Cast-iron caissons installed by Marco Polo’s guild',
        'Natural coral reefs that grew around the Grand Canal',
      ],
      sr: [
        'Milioni gusto pobijenih šipova od jove, hrasta i ariša u glini bez kiseonika vremenom se okamenjuju, prekriveni vodootpornim istarskim kamenom',
        'Granitni splavovi dopremljeni sa Vezuva',
        'Gvozdeni kesoni iz doba Marka Pola',
        'Prirodni koralni grebeni u Velikom kanalu',
      ],
      es: [
        'Millones de pilotes de aliso, roble y alerce hincados en arcilla sin oxígeno se mineralizan y se coronan con piedra impermeable de Istria',
        'Balsas de granito volcánico traídas del Vesubio',
        'Cajones de hierro fundido de tiempos de Marco Polo',
        'Arrecifes de coral naturales bajo el Gran Canal',
      ],
      de: [
        'Millionen dicht gerammter Erlen-, Eichen- und Lärchenpfähle versteinern im sauerstofffreien Ton und tragen wasserfesten istrischen Kalkstein',
        'Vulkanische Granitflöße vom Vesuv',
        'Gusseiserne Senkkästen aus der Zeit Marco Polos',
        'Natürliche Korallenriffe entlang des Canal Grande',
      ],
      hu: [
        'Az oxigénmentes agyagba sűrűn vert több millió éger-, tölgy- és vörösfenyő-cölöp megkövesedik, rajtuk vízálló isztriai mészkővel',
        'A Vezúvról szállított vulkáni gránittutajok',
        'Marco Polo céhének öntöttvas keszonjai',
        'A Canal Grande természetes korallzátonyai',
      ],
      ru: [
        'Миллионы плотно вбитых свай из ольхи, дуба и лиственницы в бескислородной глине окаменевают и увенчаны водостойким истрийским камнем',
        'Вулканические гранитные плоты с Везувия',
        'Чугунные кессоны гильдии Марко Поло',
        'Природные коралловые рифы Гранд-канала',
      ],
      zh: [
        '数百万根密排打入无氧黏土的桤木、橡木与落叶松木桩经百年矿化坚如磐石，上方再铺防水的伊斯特拉石灰岩',
        '从维苏威火山运来的火山花岗岩浮筏',
        '马可·波罗行会打造的铸铁沉箱',
        '大运河天然生长的珊瑚礁',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Deprived of oxygen beneath the lagoon silt, the alpine timber absorbs minerals from saltwater and hardens almost like stone—holding up landmarks like Santa Maria della Salute on over a million piles.',
      sr: 'Bez kiseonika pod muljem lagune, alpsko drvo upija minerale iz morske vode i otvrdnjava gotovo poput kamena — samo bazilika Santa Maria della Salute stoji na preko milion šipova.',
      es: 'Sin oxígeno bajo el lodo, la madera alpina absorbe minerales y se endurece casi como la piedra: Santa Maria della Salute descansa sobre más de un millón de pilotes.',
      de: 'Ohne Sauerstoff im Lagunenschlamm mineralisiert das Alpenholz fast zu Stein – allein Santa Maria della Salute ruht auf über einer Million Pfählen.',
      hu: 'Az iszap alatt oxigén híján az alpesi fa ásványi anyagokkal telítődve kőkeménnyé válik – egyedül a Santa Maria della Salute több mint egymillió cölöpön áll.',
      ru: 'Без доступа кислорода в иле альпийская древесина насыщается минералами и твердеет почти как камень — одна базилика Санта-Мария-делла-Салюте стоит более чем на миллионе свай.',
      zh: '在隔绝氧气的淤泥下，阿尔卑斯原木吸收海水矿物质日久坚硬如石——仅安康圣母圣殿便矗立在百余万根木桩之上。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'it-quiz-04-dolomites-enrosadira',
    category: 'Dolomites & Alpine Nature',
    question: {
      en: 'Why do the pale jagged peaks of the UNESCO-listed Dolomites glow vivid rose, coral, and violet at sunrise and dusk—a phenomenon locals call “Enrosadira”?',
      sr: 'Zašto bledi nazubljeni vrhovi Dolomita pod zaštitom UNESCO-a u zoru i sumrak sijaju ružičastom i ljubičastom svetlošću (fenomen „Enrosadira“)?',
      es: '¿Por qué las pálidas cumbres de los Dolomitas (UNESCO) brillan en tonos rosa, coral y violeta al amanecer y atardecer («Enrosadira»)?',
      de: 'Warum leuchten die hellen Gipfel der UNESCO-Dolomiten bei Sonnenauf- und -untergang intensiv rosa und korallenrot („Enrosadira“)?',
      hu: 'Miért ragyognak rózsaszín, korall és lila fényben napkeltekor és napnyugtakor az UNESCO-védett Dolomitok csúcsai („Enrosadira”)?',
      ru: 'Почему светлые вершины Доломитовых Альп (ЮНЕСКО) на рассвете и закате вспыхивают розовым, коралловым и лиловым светом («Энрозадира»)?',
      zh: '为何入选世界遗产的多洛米蒂山脉苍白岩峰会在日出与日落时绽放出玫瑰红与紫罗兰辉光（当地称“Enrosadira”）？',
    },
    options: {
      en: [
        'Their unique dolomite rock—ancient fossilised Triassic coral reefs rich in calcium-magnesium carbonate—reflects low-angle sunlight like a natural prism',
        'Copper mines along the ridgelines oxidize at sunset',
        'Red alpine wildflowers cover the vertical cliff faces year-round',
        'Volcanic ash from Etna settles on northern Italian glaciers',
      ],
      sr: [
        'Jedinstveni dolomit — fosilizovani trijaski koralni grebeni bogati kalcijum-magnezijum karbonatom — reflektuje kose sunčeve zrake poput prizme',
        'Rudnici bakra duž grebena oksidiraju pri zalasku',
        'Crveno planinsko cveće prekriva vertikalne litice tokom cele godine',
        'Vulkanski pepeo sa Etne taloži se na severnim glečerima',
      ],
      es: [
        'Su roca dolomita —antiguos arrecifes de coral del Triásico ricos en carbonato de calcio y magnesio— refleja la luz rasante como un prisma',
        'Minas de cobre en las crestas se oxidan al atardecer',
        'Flores alpinas rojas cubren las paredes verticales todo el año',
        'Ceniza volcánica del Etna tiñe los glaciares del norte',
      ],
      de: [
        'Ihr einzigartiges Dolomitgestein – versteinerte Trias-Korallenriffe aus Calcium-Magnesium-Karbonat – reflektiert tiefes Sonnenlicht besonders intensiv',
        'Kupferminen an den Graten verfärben sich abends',
        'Rote Alpenblumen bedecken ganzjährig die Steilwände',
        'Vulkanasche vom Ätna färbt die Nordgletscher',
      ],
      hu: [
        'Egyedülálló dolomitkőzetük – ősi triász korallzátonyok kalcium-magnézium-karbonátja – különlegesen veri vissza az alacsony szögű napfényt',
        'A gerinceken lévő rézbányák csillognak alkonyatkor',
        'Vörös alpesi virágok borítják egész évben a sziklafalakat',
        'Az Etna vulkáni hamuja színezi meg az északi gleccsereket',
      ],
      ru: [
        'Уникальная порода доломит — древние окаменелые коралловые рифы триаса — отражает косые солнечные лучи словно природная призма',
        'Медные рудники на хребтах окисляются на закате',
        'Красные альпийские цветы круглый год покрывают отвесные скалы',
        'Вулканический пепел Этны оседает на северных ледниках',
      ],
      zh: [
        '其独特的白云岩源于三叠纪古珊瑚礁化石（富含钙镁碳酸盐），能如天然棱镜般反射低角度日照',
        '山脊铜矿在黄昏发生氧化反光',
        '红色高山野花常年覆盖垂直峭壁',
        '埃特纳火山灰飘落覆盖了北意冰川',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Named after 18th-century French geologist Déodat de Dolomieu, the “Pale Mountains” rise above Ladin, German, and Italian alpine valleys across South Tyrol, Trentino, and Belluno.',
      sr: 'Nazvani po geologu Deodatu de Dolomijeu, „Bledolike planine“ uzdižu se nad ladinskim, nemačkim i italijanskim dolinama Južnog Tirola, Trentina i Beluna.',
      es: 'Bautizadas en honor al geólogo Déodat de Dolomieu, las «Montañas Pálidas» dominan los valles ladinos, germanófonos e italianos del Tirol del Sur y el Véneto.',
      de: 'Benannt nach dem Geologen Déodat de Dolomieu, ragen die „Bleichen Berge“ über ladinische, deutsche und italienische Täler in Südtirol, im Trentino und in Belluno auf.',
      hu: 'Déodat de Dolomieu geológusról elnevezett „Sápadt-hegység” Dél-Tirol, Trentino és Belluno alpesi völgyei fölé magasodik.',
      ru: 'Названные в честь геолога Деода де Доломьё, «Бледные горы» возвышаются над долинами Южного Тироля, Трентино и Беллуно.',
      zh: '多洛米蒂因法国地质学家多洛米厄而得名，这片“苍白群山”巍然矗立于南蒂罗尔、特伦蒂诺与贝卢诺的高山峡谷之上。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'it-quiz-05-barolo-piedmont',
    category: 'Italian Wine & Gastronomy',
    question: {
      en: 'In Piedmont’s mist-draped Langhe hills, which noble local grape gives Barolo and Barbaresco their pale ruby hue and decades-long ageing poise?',
      sr: 'U maglovitim brežuljcima Lange u Pijemontu, koja plemenita lokalna sorta grožđa daje vinima Barolo i Barbaresco prepoznatljivu eleganciju i dugovečnost?',
      es: 'En las colinas brumosas de las Langhe (Piamonte), ¿qué uva noble autóctona da a Barolo y Barbaresco su tono rubí pálido y su legendaria longevidad?',
      de: 'In den nebelverhangenen Langhe-Hügeln des Piemont: Welche edle heimische Rebsorte verleiht Barolo und Barbaresco ihren hellen Rubinton und jahrzehntelanges Reifepotenzial?',
      hu: 'Piemont ködös Langhe-dombjain mely nemes őshonos szőlőfajta adja a Barolo és a Barbaresco halvány rubin színét és évtizedes érlelhetőségét?',
      ru: 'На туманных холмах Ланге в Пьемонте какой благородный местный сорт винограда дарит Бароло и Барбареско светло-рубиновый цвет и десятилетний потенциал выдержки?',
      zh: '在皮埃蒙特薄雾缭绕的朗格（Langhe）丘陵，哪一种珍贵本土葡萄赋予了巴罗洛（Barolo）与巴巴莱斯科（Barbaresco）淡宝石红色泽与数十年陈年潜力？',
    },
    options: {
      en: [
        'Nebbiolo—named after “nebbia” (autumn valley fog) that slows October ripening',
        'Sangiovese—famous in Chianti Classico and Montalcino',
        'Glera—the crisp white grape behind Prosecco',
        'Nero d’Avola—native to southern Sicily',
      ],
      sr: [
        'Nebbiolo — nazvana po „nebbia“ (jesenjoj magli) koja usporava oktobarsko sazrevanje',
        'Sangiovese — čuvena sorta Kjantija i Montalčina',
        'Glera — bela sorta od koje se pravi Proseko',
        'Nero d’Avola — autohtona sorta južne Sicilije',
      ],
      es: [
        'Nebbiolo —llamada así por la «nebbia» (niebla otoñal) que ralentiza la maduración en octubre',
        'Sangiovese —emblema de Chianti Classico y Montalcino',
        'Glera —la uva blanca del Prosecco',
        'Nero d’Avola —autóctona del sur de Sicilia',
      ],
      de: [
        'Nebbiolo – benannt nach dem Herbstnebel („nebbia“), der die Reifung bis in den Oktober verlangsamt',
        'Sangiovese – bekannt aus Chianti Classico und Montalcino',
        'Glera – die weiße Rebsorte des Prosecco',
        'Nero d’Avola – heimisch im Süden Siziliens',
      ],
      hu: [
        'Nebbiolo – az őszi ködről („nebbia”) elnevezve, amely októberig lassítja az érést',
        'Sangiovese – a Chianti Classico és Montalcino szőlője',
        'Glera – a Prosecco fehér szőlőfajtája',
        'Nero d’Avola – Dél-Szicília őshonos fajtája',
      ],
      ru: [
        'Неббиоло — названный в честь осеннего тумана («nebbia»), замедляющего созревание в октябре',
        'Санджовезе — знаменитый сорт Кьянти и Монтальчино',
        'Глера — белый сорт для просекко',
        'Неро д’Авола — автохтон южной Сицилии',
      ],
      zh: [
        '内比奥罗（Nebbiolo）——得名于意语“秋雾（nebbia）”，令果实迟至十月缓慢成熟',
        '桑娇维塞（Sangiovese）——托斯卡纳经典基安蒂与蒙塔奇诺的名种',
        '格莱拉（Glera）——酿造普罗塞克起泡酒的白葡萄',
        '黑达沃拉（Nero d’Avola）——西西里南部本土红葡萄',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Despite its translucent garnet rim, Nebbiolo delivers floral rose-petal aromatics and firm noble tannins—especially magical alongside Alba’s autumn white truffles.',
      sr: 'Uprkos nežnoj granatnoj boji, Nebbiolo donosi arome ružinih latica i plemenite tanine — naročito nezaboravan uz jesenji beli tartuf iz Albe.',
      es: 'Pese a su color granate traslúcido, la Nebbiolo ofrece aromas de pétalos de rosa y taninos nobles, sublimes junto a la trufa blanca de Alba.',
      de: 'Trotz seiner zarten Granatfarbe bietet Nebbiolo Rosenblütenaromen und edle Tannine – unvergleichlich zum weißen Herbsttrüffel aus Alba.',
      hu: 'Áttetsző gránát színe ellenére a Nebbiolo rózsaszirom-aromákat és nemes tanninokat ad – különösen varázslatos az albai fehér szarvasgomba mellett.',
      ru: 'Несмотря на прозрачный гранатовый оттенок, Неббиоло раскрывается ароматами лепестков розы и благородными танинами — идеальная пара к белому трюфелю Альбы.',
      zh: '内比奥罗酒色虽清透如石榴石，却蕴藏玫瑰花瓣香气与优雅单宁，秋日佐阿尔巴白松露尤为绝妙。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'it-quiz-06-pompeii-herculaneum',
    category: 'Campania & Antiquity',
    question: {
      en: 'Why are upper-storey timber beams, painted doors, and carbonised scrolls better preserved at Herculaneum than at nearby Pompeii?',
      sr: 'Zašto su drvene grede spratova, oslikana vrata i ugljenisani svici bolje očuvani u Herkulaneumu nego u obližnjoj Pompeji?',
      es: '¿Por qué las vigas de madera de los pisos superiores, puertas y papiros carbonizados se conservaron mejor en Herculano que en Pompeya?',
      de: 'Warum sind hölzerne Obergeschosse, bemalte Türen und verkohlte Schriftrollen in Herculaneum besser erhalten als im nahen Pompeji?',
      hu: 'Miért maradtak fenn jobban a felső emeleti fagerendák, festett ajtók és elszenesedett tekercsek Herculaneumban, mint a közeli Pompejiben?',
      ru: 'Почему деревянные балки верхних этажей, расписные двери и обугленные свитки сохранились в Геркулануме лучше, чем в соседних Помпеях?',
      zh: '为何赫库兰尼姆（Herculaneum）古城的二层木梁、彩绘木门与碳化莎草卷轴比邻近的庞贝保存得更加完好？',
    },
    options: {
      en: [
        'Instead of roof-crushing pumice rain, Herculaneum was rapidly sealed under 20 metres of hot pyroclastic mud that solidified into protective volcanic rock',
        'Emperor Augustus rebuilt Herculaneum with marble roofs before 79 CE',
        'Herculaneum stood further away from Mount Vesuvius than Pompeii',
        'Local fishermen covered the town with salt before fleeing',
      ],
      sr: [
        'Umesto kiše kamenja koja je srušila krovove Pompeje, Herkulaneum je brzo zaliven sa 20 metara piroklastičnog blata koje se stvrdnulo u zaštitnu stenu',
        'Car Avgust je pre 79. godine prekrio Herkulaneum mermernim krovovima',
        'Herkulaneum je bio znatno udaljeniji od Vezuva nego Pompeja',
        'Lokalni ribari su prekrili grad solju pre bekstva',
      ],
      es: [
        'En lugar de lluvia de pómez que hundió tejados, Herculano quedó sellado bajo 20 metros de flujo piroclástico que se solidificó como roca protectora',
        'Augusto reconstruyó Herculano con techos de mármol antes del año 79',
        'Herculano estaba mucho más lejos del Vesubio que Pompeya',
        'Los pescadores cubrieron la ciudad con sal antes de huir',
      ],
      de: [
        'Statt dachzerstörendem Bimssteinregen versiegelte eine 20 Meter dicke pyroklastische Schicht Herculaneum luftdicht wie in festem Vulkangestein',
        'Kaiser Augustus hatte alle Dächer aus massivem Marmor erneuert',
        'Herculaneum lag deutlich weiter vom Vesuv entfernt als Pompeji',
        'Fischer schützten die Häuser vor der Flucht mit Meersalz',
      ],
      hu: [
        'A tetőket beszakító habkőeső helyett Herculaneumot gyorsan 20 méternyi forró piroklasztikus sár zárta el légmentesen, védő kőzetté szilárdulva',
        'Augustus császár márványtetőkkel építette újjá Kr. u. 79 előtt',
        'Herculaneum messzebb feküdt a Vezúvtól, mint Pompeji',
        'A helyi halászok tengeri sóval fedték be a várost menekülés előtt',
      ],
      ru: [
        'Вместо обрушившего крыши града пемзы Геркуланум мгновенно запечатал 20-метровый пирокластический поток, застывший защитной вулканической породой',
        'Император Август перестроил город с мраморными крышами',
        'Геркуланум находился дальше от Везувия, чем Помпеи',
        'Местные рыбаки засыпали дома солью перед бегством',
      ],
      zh: [
        '不同于压塌屋顶的浮石雨，赫库兰尼姆被20米厚的炽热火山碎屑泥流迅速密封并凝结成保护性火山岩',
        '奥古斯都皇帝在公元79年前为全城换上了大理石屋顶',
        '赫库兰尼姆比庞贝距离维苏威火山更远',
        '当地渔民逃离前用海盐覆盖了整座城镇',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Visiting both Pompeii’s grand civic avenues and Herculaneum’s intimate two-storey villas offers the most complete glimpse into everyday Roman life in 79 CE.',
      sr: 'Poseta i velikim ulicama Pompeje i očuvanim dvospratnim vilama Herkulaneuma pruža najpotpuniji uvid u rimski život 79. godine.',
      es: 'Combinar las grandes avenidas de Pompeya con las íntimas villas de dos pisos de Herculano ofrece la visión más fiel de la vida romana del año 79.',
      de: 'Die Kombination aus Pompejis weiten Straßen und den intimen zweistöckigen Häusern von Herculaneum ergibt das vollständigste Bild römischen Alltags.',
      hu: 'Pompeji tágas utcáinak és Herculaneum kétszintes villáinak együttese adja a legteljesebb képet a Kr. u. 79-es római mindennapokról.',
      ru: 'Сочетание просторных улиц Помпей и камерных двухэтажных вилл Геркуланума даёт самую полную картину римской жизни 79 года н. э.',
      zh: '将庞贝宏阔的公共大道与赫库兰尼姆精巧的两层宅邸结合探访，便能完整触摸公元79年的古罗马日常。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'it-quiz-07-sicily-arab-norman',
    category: 'Sicily Heritage',
    question: {
      en: 'Why do Palermo’s Palatine Chapel and Monreale Cathedral showcase Arabic muqarnas timber ceilings alongside Byzantine gold mosaics and Norman arches?',
      sr: 'Zašto Palatinska kapela u Palermu i katedrala u Monrealeu spajaju arapske drvene tavanice (mukarnas), vizantijske zlatne mozaike i normanske lukove?',
      es: '¿Por qué la Capilla Palatina de Palermo y la catedral de Monreale unen techos árabes de mocárabes, mosaicos bizantinos dorados y arcos normandos?',
      de: 'Warum vereinen die Cappella Palatina in Palermo und der Dom von Monreale arabische Muqarnas-Holzdecken, byzantinische Goldmosaike und normannische Bögen?',
      hu: 'Miért egyesíti a palermói Cappella Palatina és a monrealei dóm az arab muqarnas famennyezetet, a bizánci arany mozaikokat és a normann íveket?',
      ru: 'Почему Палатинская капелла в Палермо и собор Монреале соединяют арабские резные потолки мукарнас, византийскую золотую мозаику и норманнские арки?',
      zh: '为何巴勒莫帕拉丁礼拜堂与蒙雷阿莱大教堂同时融合了阿拉伯蜂窝木顶（Muqarnas）、拜占庭金底马赛克与诺曼拱门？',
    },
    options: {
      en: [
        '12th-century Norman kings of Sicily deliberately united Arab, Byzantine, and Latin master artisans at one royal court in a flourishing Mediterranean synthesis',
        'All three ceilings were imported as war trophies in the 18th century',
        'A single Venetian architect copied them from picture books',
        'Each century demolished and replaced half of the church',
      ],
      sr: [
        'Normanski kraljevi Sicilije u 12. veku svesno su okupili arapske, vizantijske i latinske majstore na jednom dvoru u jedinstvenoj mediteranskoj sintezi',
        'Sva tri stila su dopremljena kao ratni trofeji u 18. veku',
        'Jedan venecijanski arhitekta ih je precrtao iz knjiga',
        'Svaki vek je rušio i menjao polovinu crkve',
      ],
      es: [
        'Los reyes normandos de Sicilia del siglo XII reunieron deliberadamente a maestros árabes, bizantinos y latinos en una brillante síntesis mediterránea',
        'Los tres estilos fueron importados como trofeos en el siglo XVIII',
        'Un único arquitecto veneciano los copió de láminas',
        'Cada siglo demolió y sustituyó la mitad del templo',
      ],
      de: [
        'Siziliens normannische Könige des 12. Jahrhunderts vereinten bewusst arabische, byzantinische und lateinische Meister in einer blühenden Mittelmeer-Synthese',
        'Alle drei Elemente wurden im 18. Jahrhundert als Kriegsbeute importiert',
        'Ein einzelner venezianischer Baumeister kopierte sie aus Büchern',
        'Jedes Jahrhundert riss die Hälfte der Kirche ab',
      ],
      hu: [
        'A 12. századi szicíliai normann királyok tudatosan egyesítették az arab, bizánci és latin mestereket egyedülálló mediterrán szintézisben',
        'Mindhárom elemet 18. századi hadizsákmányként hozták be',
        'Egy velencei építész másolta őket képeskönyvekből',
        'Minden évszázad lebontotta a templom felét',
      ],
      ru: [
        'Норманнские короли Сицилии XII века осознанно объединили арабских, византийских и латинских мастеров в ярком средиземноморском синтезе',
        'Все три стиля привезли как трофеи в XVIII веке',
        'Один венецианский зодчий срисовал их из гравюр',
        'Каждое столетие сносило половину собора',
      ],
      zh: [
        '12世纪西西里诺曼国王有意在宫廷汇聚阿拉伯、拜占庭与拉丁工匠大师，缔造出灿烂的地中海文明交融',
        '三部分均于18世纪作为战利品运来',
        '由一位威尼斯建筑师照图册临摹',
        '每个世纪都拆毁重建了教堂一半',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Under Roger II and William II, trilingual inscriptions in Latin, Greek, and Arabic reflected Sicily’s role as the luminous crossroads of the medieval Mediterranean.',
      sr: 'Pod Rožerom II i Viljemom II, trojezični natpisi na latinskom, grčkom i arapskom odražavali su ulogu Sicilije kao raskršća Mediterana.',
      es: 'Bajo Roger II y Guillermo II, las inscripciones trilingües en latín, griego y árabe reflejaron el papel de Sicilia como encrucijada luminosa del Mediterráneo.',
      de: 'Unter Roger II. und Wilhelm II. spiegelten dreisprachige Inschriften auf Latein, Griechisch und Arabisch Siziliens Rolle als kulturelle Brücke wider.',
      hu: 'II. Roger és II. Vilmos uralkodása alatt latin, görög és arab feliratok hirdették Szicília szerepét a Földközi-tenger szellemi kereszteződéseként.',
      ru: 'При Рожере II и Вильгельме II трёхъязычные надписи на латыни, греческом и арабском отражали роль Сицилии как сияющего перекрёстка Средиземноморья.',
      zh: '在罗杰二世与威廉二世统治下，拉丁语、希腊语与阿拉伯语三语铭文见证了西西里作为中世纪地中海文明十字路口的辉煌。',
    },
    recommendedRecIds: [],
  },
  {
    id: 'it-quiz-08-amalfi-sfusato-lemons',
    category: 'Amalfi Coast & Craft',
    question: {
      en: 'Along the steep cliffs of the Amalfi Coast, why are the fragrant “Sfusato Amalfitano” lemons grown under terraced chestnut-wood pergolas (“pergolati”)?',
      sr: 'Duž strmih litica obale Amalfi, zašto se mirisni limunovi „Sfusato Amalfitano“ gaje na terasama ispod pergola od kestenovog drveta?',
      es: 'En los acantilados de la Costa Amalfitana, ¿por qué se cultivan los aromáticos limones «Sfusato Amalfitano» bajo pérgolas de madera de castaño en terrazas?',
      de: 'Warum wachsen die aromatischen „Sfusato Amalfitano“-Zitronen an den Steilhängen der Amalfiküste auf Terrassen unter Kastanienholz-Pergolen?',
      hu: 'Az Amalfi-part meredek szikláin miért nevelik az illatos „Sfusato Amalfitano” citromokat gesztenyefa pergolák alatt kialakított teraszokon?',
      ru: 'На крутых скалах Амальфитанского побережья зачем душистые лимоны «Сфузато Амальфитано» выращивают на террасах под перголами из каштанового дерева?',
      zh: '在阿马尔菲海岸陡峭悬崖上，为何芳香浓郁的“Sfusato Amalfitano”柠檬被种植在栗木棚架（pergolati）遮护的梯田之下？',
    },
    options: {
      en: [
        'Dry-stone terraces stabilise the cliffs and retain rainfall, while chestnut pergolas shield blossoms from winter wind and summer scorch—producing sweet, oil-rich rinds',
        'To hide the fruit from coastal seagulls',
        'Because lemon roots only grow in saltwater mist',
        'To turn the peel bright purple before limoncello harvest',
      ],
      sr: [
        'Suvozidne terase učvršćuju litice i zadržavaju kišnicu, dok kestenove pergole štite cvetove od zimskog vetra i letnje žege za najmirisniju koru',
        'Da bi sakrili plodove od galebova',
        'Jer koren limuna raste isključivo u morskoj magli',
        'Da bi kora poprimila ljubičastu boju pre berbe za limončelo',
      ],
      es: [
        'Las terrazas de piedra seca estabilizan los acantilados y retienen agua, mientras las pérgolas protegen del viento invernal y del sol intenso',
        'Para ocultar los frutos de las gaviotas',
        'Porque las raíces solo crecen en bruma salada',
        'Para volver morada la piel antes de elaborar limoncello',
      ],
      de: [
        'Trockenmauern stabilisieren die Steilhänge und halten Regenwasser, während Kastanienpergolen Blüten vor Winterwind und Sommerhitze schützen',
        'Um die Früchte vor Möwen zu verbergen',
        'Weil Zitronenwurzeln nur im Salznebel wachsen',
        'Um die Schale vor der Limoncello-Ernte violett zu färben',
      ],
      hu: [
        'A szárazon rakott kőteraszok megtartják a meredek lejtőt és a csapadékot, a gesztenyepergolák pedig védik a virágokat a széltől és a nyári hőségtől',
        'Hogy elrejtsék a gyümölcsöt a sirályok elől',
        'Mert a citrom gyökere csak sós párában nő',
        'Hogy a héja lilára színeződjön a limoncello előtt',
      ],
      ru: [
        'Террасы сухой кладки укрепляют склоны и удерживают влагу, а каштановые перголы защищают цветки от зимних ветров и летнего зноя',
        'Чтобы спрятать плоды от чаек',
        'Потому что корни лимона растут лишь в солёном тумане',
        'Чтобы кожура стала фиолетовой перед сбором для лимончелло',
      ],
      zh: [
        '干砌石梯田能稳固崖坡并蓄留雨水，栗木棚架则挡住冬风与烈日，孕育出芳香精油丰盈的厚皮甜柠檬',
        '为了躲避海鸥啄食果实',
        '因为柠檬根系只能生长在含盐海雾中',
        '为了让果皮在酿造柠檬酒前变成紫色',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Tended by hand along steep stairways above Amalfi, Ravello, and Minori, these ancient “giardini di limoni” are living agricultural heritage—and the soul of authentic artisanal limoncello.',
      sr: 'Negovani ručno na strmim stepenicama iznad Amalfija, Ravela i Minorija, ovi vekovni limunjaci čine živo nasleđe i dušu autentičnog limončela.',
      es: 'Cuidados a mano sobre escalinatas empinadas entre Amalfi, Ravello y Minori, estos «giardini di limoni» son patrimonio vivo y alma del auténtico limoncello.',
      de: 'Von Hand über steile Treppen zwischen Amalfi, Ravello und Minori gepflegt, bilden diese „Giardini di Limoni“ lebendiges Kulturerbe und die Seele echten Limoncellos.',
      hu: 'Amalfi, Ravello és Minori meredek lépcsői mentén kézzel gondozva ezek a „giardini di limoni” kertek az igazi kézműves limoncello lelkei.',
      ru: 'Возделываемые вручную на крутых лестницах над Амальфи, Равелло и Минори, эти лимонные сады — живое наследие и душа подлинного лимончелло.',
      zh: '分布于阿马尔菲、拉韦洛与米诺里陡峭石阶上的手工柠檬梯田，既是鲜活农耕遗产，也是地道手工柠檬酒（Limoncello）的灵魂所在。',
    },
    recommendedRecIds: [],
  },
];

// ============================================================================
// 2. ITALY USEFUL TIPS (6 Essential Insider Briefings, All 7 Languages)
// ============================================================================
export const ITALY_USEFUL_TIPS: UsefulTip[] = [
  {
    id: 'it-tip-01-high-speed-rail',
    category: 'Rail & Mobility',
    title: 'Ride Frecciarossa & Italo Between Major Art Cities',
    description:
      'Skip highway tolls, parking hunts, and ZTL fines between Milan, Venice, Bologna, Florence, Rome, and Naples: sleek 300 km/h high-speed trains glide directly into historic city centres. Book tickets a few weeks early for quiet Prima/Executive seats at sensible fares.',
    equivalentPhrases: 'Frecciarossa · Italo · Validate Regional Tickets',
    translations: {
      sr: {
        title: 'Putujte vozovima Frecciarossa i Italo između gradova umetnosti',
        description:
          'Zaboravite putarine, parking i ZTL kazne između Milana, Venecije, Bolonje, Firence, Rima i Napulja: brzi vozovi od 300 km/h stižu pravo u centar grada. Rezervišite unapred za najbolje cene.',
      },
      es: {
        title: 'Viaja en Frecciarossa e Italo entre las grandes ciudades de arte',
        description:
          'Evita peajes, aparcamiento y multas ZTL entre Milán, Venecia, Bolonia, Florencia, Roma y Nápoles: los trenes de alta velocidad a 300 km/h llegan directos al centro histórico.',
      },
      de: {
        title: 'Mit Frecciarossa & Italo direkt zwischen den Kunststädten reisen',
        description:
          'Sparen Sie sich Maut, Parkplatzsuche und ZTL-Bußgelder zwischen Mailand, Venedig, Bologna, Florenz, Rom und Neapel: Hochgeschwindigkeitszüge fahren direkt in die Altstädte.',
      },
      hu: {
        title: 'Utazz Frecciarossa és Italo gyorsvonattal a művészvárosok között',
        description:
          'Kerüld el az autópályadíjakat és a ZTL-bírságokat Milánó, Velence, Bologna, Firenze, Róma és Nápoly között: a 300 km/h-s vonatok közvetlenül a belvárosba érkeznek.',
      },
      ru: {
        title: 'Перемещайтесь между городами искусств на Frecciarossa и Italo',
        description:
          'Забудьте о платных трассах, парковках и штрафах ZTL между Миланом, Венецией, Болоньей, Флоренцией, Римом и Неаполем: скоростные поезда приходят прямо в исторический центр.',
      },
      zh: {
        title: '乘 Frecciarossa 与 Italo 高铁穿梭艺术名城',
        description:
          '往返米兰、威尼斯、博洛尼亚、佛罗伦萨、罗马与那不勒斯无需为停车与ZTL限行烦恼，时速300公里的高铁直抵老城核心；提前预订还可享优惠票价。',
      },
    },
  },
  {
    id: 'it-tip-02-espresso-bar-ritual',
    category: 'Café Culture',
    title: 'Take Your Morning Espresso Standing “Al Banco”',
    description:
      'In traditional Italian bars, sipping your espresso or cappuccino standing at the marble counter (“al banco”) costs €1.20–€1.80 and takes five convivial minutes with locals. Sitting at a piazza table (“al tavolo”) brings table service and a scenic view—at a higher price.',
    equivalentPhrases: 'Al Banco (at the bar) · Un Caffè · Cappuccino until 11:00',
    translations: {
      sr: {
        title: 'Popijte jutarnji espreso za šankom („al banco“)',
        description:
          'U tradicionalnim italijanskim barovima kafa za šankom košta 1,20–1,80 € i traje pet živahnih minuta sa meštanima. Sedenje za stolom na trgu („al tavolo“) uključuje uslugu i pogled uz višu cenu.',
      },
      es: {
        title: 'Toma tu espresso matutino en la barra («al banco»)',
        description:
          'En los bares italianos tradicionales, tomar el café de pie en la barra cuesta 1,20–1,80 € junto a los locales. Sentarse en mesa en la plaza («al tavolo») incluye servicio y vistas a mayor tarifa.',
      },
      de: {
        title: 'Den morgendlichen Espresso klassisch „al banco“ an der Bar trinken',
        description:
          'An der Marmorbar kostet ein Espresso 1,20–1,80 € und schenkt fünf lebhafte Minuten unter Einheimischen. Am Tisch auf der Piazza („al tavolo“) zahlt man für Service und Aussicht.',
      },
      hu: {
        title: 'Idd a reggeli eszpresszót a pultnál („al banco”)',
        description:
          'A hagyományos olasz bárokban a pultnál állva fogyasztott kávé 1,20–1,80 € és öt perces helyi hangulat. A téren leülve („al tavolo”) a felszolgálás és a panoráma feláras.',
      },
      ru: {
        title: 'Пейте утренний эспрессо у стойки («al banco»)',
        description:
          'В классических итальянских барах кофе у стойки стоит 1,20–1,80 € и дарит пять живых минут среди местных жителей. За столиком на площади («al tavolo») цена выше за сервис и вид.',
      },
      zh: {
        title: '像当地人一样在吧台站着享用晨间浓缩（Al Banco）',
        description:
          '在传统意大利咖啡馆，站在大理石吧台喝一杯浓缩或卡布奇诺仅需1.2至1.8欧元；若在广场露天桌入座（Al Tavolo），则包含桌边服务与景观溢价。',
      },
    },
  },
  {
    id: 'it-tip-03-museum-bookings',
    category: 'Art & Timing',
    title: 'Reserve Vatican, Uffizi, Borghese & Last Supper Early',
    description:
      'Italy’s most treasured masterpieces use strict timed entry to protect frescoes and marble floors. Reserve Galleria Borghese, Leonardo’s Last Supper, the Uffizi, and the Colosseum on official museum portals weeks ahead—then balance them with quiet neighbourhood churches where Caravaggios hang free of charge.',
    equivalentPhrases: 'Timed Official Entry · Galleria Borghese · Free Roman Churches',
    translations: {
      sr: {
        title: 'Rezervišite Vatikan, Ufici, Borgeze i Tajnu večeru unapred',
        description:
          'Najdragocenija italijanska dela imaju stroge termine ulaska. Rezervišite Galeriju Borgeze, Leonardovu Tajnu večeru, Ufici i Koloseum na zvaničnim portalima nedeljama unapred — i otkrijte mirne rimske crkve sa Karavađovim slikama bez ulaznice.',
      },
      es: {
        title: 'Reserva con antelación Vaticano, Uffizi, Borghese y La Última Cena',
        description:
          'Las grandes obras maestras operan con cupo horario estricto. Reserva en portales oficiales con semanas de margen y combínalos con iglesias romanas tranquilas donde cuelgan Caravaggios gratuitos.',
      },
      de: {
        title: 'Vatikan, Uffizien, Galleria Borghese & Abendmahl früh reservieren',
        description:
          'Die bedeutendsten Meisterwerke nutzen strenge Zeitfenster. Buchen Sie Wochen im Voraus auf offiziellen Portalen – und ergänzen Sie sie durch ruhige Kirchen mit frei zugänglichen Caravaggios.',
      },
      hu: {
        title: 'Foglald le időben a Vatikánt, az Uffizit, a Borghesét és az Utolsó vacsorát',
        description:
          'A legfontosabb remekművek szigorú időpontfoglalással látogathatók. Foglalj hetekkel előre a hivatalos oldalakon, majd fedezz fel csendes templomokat ingyenes Caravaggio-festményekkel.',
      },
      ru: {
        title: 'Бронируйте Ватикан, Уффици, Боргезе и «Тайную вечерю» заранее',
        description:
          'Главные шедевры Италии работают строго по временным слотам. Оформляйте билеты на официальных сайтах за несколько недель — и дополняйте маршрут тихими церквями с бесплатными полотнами Караваджо.',
      },
      zh: {
        title: '提前官网预订梵蒂冈、乌菲齐、博尔盖塞与《最后的晚餐》',
        description:
          '意大利国宝级艺术馆实行严格限时限流，请提前数周于官方渠道购票；同时别忘了探访罗马静谧街区教堂，免费近距离欣赏卡拉瓦乔真迹。',
      },
    },
  },
  {
    id: 'it-tip-04-regional-dining',
    category: 'Dining Etiquette',
    title: 'Follow Regional Seasons & Unhurried Osteria Courses',
    description:
      'There is no single “Italian cuisine”—each region guards its own pantry: Roman cacio e pepe, Emilian tagliatelle al ragù, Venetian cicchetti, Sicilian pistachio and swordfish. Look for short daily-printed menus, never feel pressured to order all four courses, and dinner typically begins after 19:30–20:00.',
    equivalentPhrases: 'Osteria & Trattoria · Short Seasonal Menus · Dinner 20:00+',
    translations: {
      sr: {
        title: 'Pratite regionalnu kuhinju i opušten ritam osterija',
        description:
          'Svaka regija ima sopstvenu gastronomiju: rimski cacio e pepe, bolonjske taljatele, venecijanski ćiketi, sicilijanski pistaći. Birajte kratke sezonske menije; večera obično počinje posle 19:30–20:00.',
      },
      es: {
        title: 'Saborea la cocina regional y el ritmo pausado de cada osteria',
        description:
          'Cada región custodia su despensa propia: cacio e pepe en Roma, tagliatelle en Emilia, cicchetti en Venecia, pistacho en Sicilia. Busca cartas cortas de temporada y cena a partir de las 20:00.',
      },
      de: {
        title: 'Regionale Küche & den gelassenen Rhythmus der Osteria genießen',
        description:
          'Jede Region pflegt ihre eigene Küche – römisches Cacio e Pepe, emilianische Tagliatelle, venezianische Cicchetti, sizilianische Pistazien. Kurze Tageskarten sind das beste Qualitätszeichen; Abendessen startet meist ab 19:30–20:00 Uhr.',
      },
      hu: {
        title: 'Kövesd a régiók konyháját és az osteriák nyugodt ritmusát',
        description:
          'Minden tartomány saját konyhát őriz: római cacio e pepe, emiliai tagliatelle, velencei cicchetti, szicíliai pisztácia. A rövid, szezonális étlap a legjobb jel; a vacsora 19:30–20:00 után kezdődik.',
      },
      ru: {
        title: 'Доверяйте региональной кухне и неспешному ритму остерий',
        description:
          'У каждого региона Италии своя гастрономия: римское качо-э-пепе, эмийские тальятелле, венецианские чиккетти, сицилийские фисташки. Ищите короткое сезонное меню; ужин обычно начинается после 19:30–20:00.',
      },
      zh: {
        title: '循季品味地域菜系与小酒馆（Osteria）从容节奏',
        description:
          '意大利并无单一菜系：罗马芝士胡椒意面、艾米利亚肉酱宽面、威尼斯小点、西西里开心果各成一派。认准每日手写简短菜单，晚餐通常于19:30–20:00后开启。',
      },
    },
  },
  {
    id: 'it-tip-05-ztl-driving',
    category: 'Road & Hilltowns',
    title: 'Respect ZTL Cameras When Driving in Tuscany, Puglia or Sicily',
    description:
      'A rental car unlocks Val d’Orcia cypress lanes, Langhe vineyards, and Dolomite passes—but almost every historic town enforces camera-monitored ZTL (Limited Traffic Zones) for residents only. Park calmly in signed perimeter garages (“Parcheggio”) and walk in through the stone gates.',
    equivalentPhrases: 'ZTL = Residents Only · Perimeter Parcheggio · Walk the Centro Storico',
    translations: {
      sr: {
        title: 'Poštujte ZTL kamere pri vožnji kroz Toskanu, Pulju ili Siciliju',
        description:
          'Automobil otvara puteve Val d’Orče, Lange i Dolomita, ali gotovo svaki istorijski grad ima ZTL zone sa kamerama samo za stanare. Parkirajte u garažama na obodu („Parcheggio“) i prošetajte kroz stare kapije.',
      },
      es: {
        title: 'Respeta las cámaras ZTL al conducir por Toscana, Apulia o Sicilia',
        description:
          'El coche abre los caminos de Val d’Orcia, Langhe y los Dolomitas, pero casi todo casco antiguo restringe el acceso con cámaras ZTL. Aparca en los «Parcheggio» exteriores y entra caminando.',
      },
      de: {
        title: 'ZTL-Kameras bei Fahrten durch Toskana, Apulien oder Sizilien beachten',
        description:
          'Ein Mietwagen erschließt das Val d’Orcia, die Langhe und Dolomitenpässe – doch fast jede Altstadt ist eine kameraüberwachte ZTL-Zone. Parken Sie entspannt in Randgaragen („Parcheggio“) und gehen Sie zu Fuß hinein.',
      },
      hu: {
        title: 'Tartsd tiszteletben a ZTL-kamerákat Toszkánában, Pugliában vagy Szicíliában',
        description:
          'Az autó megnyitja a Val d’Orcia és a Dolomitok útjait, de szinte minden történelmi óváros kamerás ZTL övezet. Parkolj nyugodtan a külső „Parcheggio” parkolókban, és sétálj be a kapukon.',
      },
      ru: {
        title: 'Учитывайте камеры ZTL в поездках по Тоскане, Апулии и Сицилии',
        description:
          'Автомобиль открывает дороги Валь-д’Орча, Ланге и перевалы Доломитов, но почти все старые центры закрыты камерами ZTL. Оставляйте машину на внешних парковках («Parcheggio») и входите пешком.',
      },
      zh: {
        title: '自驾托斯卡纳、普利亚或西西里务必留意 ZTL 限行区',
        description:
          '租车可畅行奥尔恰谷柏树大道与多洛米蒂山口，但几乎每座古城中心均设居民专用 ZTL 电子抓拍区。请将车停在外围“Parcheggio”停车场，漫步穿城门而入。',
      },
    },
  },
  {
    id: 'it-tip-06-water-fountains-pausa',
    category: 'Local Wisdom',
    title: 'Refill at Rome’s Nasoni Fountains & Plan Around Riposo',
    description:
      'In Rome, over 2,500 cast-iron “nasoni” street fountains pour cold, crisp mountain aqueduct water 24/7—plug the bottom spout gently with a finger to drink from the top arc. In smaller southern and Tuscan towns, artisan shops close for afternoon “riposo” (13:00–16:00) before reopening lively until dusk.',
    equivalentPhrases: 'Nasoni (free cold water) · Afternoon Riposo (13:00–16:00)',
    translations: {
      sr: {
        title: 'Dopunite vodu na rimskim „nasoni“ česmama i pratite „riposo“',
        description:
          'U Rimu više od 2.500 gvozdenih česmi „nasoni“ neprekidno toči hladnu planinsku vodu. U manjim toskanskim i južnim mestima zanatske radnje prave popodnevnu pauzu („riposo“, 13:00–16:00) pa živnu do večeri.',
      },
      es: {
        title: 'Recarga en las fuentes «nasoni» de Roma y organiza el «riposo»',
        description:
          'Más de 2.500 fuentes «nasoni» ofrecen agua fría de manantial todo el día en Roma. En pueblos del sur y la Toscana, las tiendas cierran en el «riposo» (13:00–16:00) y reabren animadas al atardecer.',
      },
      de: {
        title: 'An Roms „Nasoni“-Brunnen auffüllen & die Mittagsruhe einplanen',
        description:
          'Über 2.500 „Nasoni“-Trinkbrunnen liefern in Rom rund um die Uhr kühles Quellwasser. In kleineren Städten schließen Werkstätten zur Mittagsruhe („Riposo“, 13:00–16:00 Uhr) und öffnen lebhaft am späten Nachmittag.',
      },
      hu: {
        title: 'Tölts vizet Róma „nasoni” kútjainál és számolj a „riposóval”',
        description:
          'Rómában több mint 2500 „nasoni” közkútból folyik friss hegyi ivóvíz. Kisebb toszkán és déli városokban a boltok délutáni pihenőt tartanak (13:00–16:00), majd késő estig élénkek.',
      },
      ru: {
        title: 'Набирайте воду в римских фонтанчиках «назони» и помните о «рипозо»',
        description:
          'Более 2 500 чугунных фонтанчиков «назони» в Риме круглосуточно дарят прохладную питьевую воду. В малых городах Тосканы и юга лавки закрываются на дневной «рипозо» (13:00–16:00) и оживают к вечеру.',
      },
      zh: {
        title: '在罗马“大鼻子”喷泉直饮山泉，顺应午休（Riposo）节奏',
        description:
          '罗马街头两千余座铸铁“Nasoni”饮水泉全天候涌出清冽山泉；在托斯卡纳及南意小镇，手作店铺通常在13:00–16:00午休，傍晚重焕生机。',
      },
    },
  },
];

// ============================================================================
// 3. ITALY DID YOU KNOW (5 Curated Cultural Facts, All 7 Languages)
// ============================================================================
export const ITALY_DID_YOU_KNOW: DidYouKnow[] = [
  {
    id: 'it-dyk-01-unesco-leader',
    fact: 'Italy is home to more UNESCO World Heritage Sites (60) than any other country on Earth—spanning entire historic city centres, Renaissance gardens, prehistoric rock art, and the Dolomites.',
    whyItMatters:
      'Step off the main boulevard in almost any Italian region and you encounter centuries-old frescoes, amphitheatres, and living piazzas still used daily by locals.',
    translations: {
      sr: {
        fact: 'Italija ima najviše UNESCO lokaliteta svetske baštine na svetu (60) — od istorijskih centara i renesansnih vrtova do praistorijskih crteža i Dolomita.',
        whyItMatters:
          'Dovoljno je skrenuti jednu ulicu dalje u gotovo svakoj regiji da biste otkrili vekovima stare freske i žive trgove.',
      },
      es: {
        fact: 'Italia alberga más sitios Patrimonio Mundial de la UNESCO (60) que cualquier otro país del planeta: desde centros históricos enteros y jardines renacentistas hasta los Dolomitas.',
        whyItMatters:
          'Basta apartarse una calle en casi cualquier región para hallar frescos centenarios y plazas vivas usadas a diario.',
      },
      de: {
        fact: 'Italien zählt mehr UNESCO-Welterbestätten (60) als jedes andere Land der Erde – von ganzen Altstädten und Renaissancegärten bis zu den Dolomiten.',
        whyItMatters:
          'Schon wenige Schritte abseits der Hauptachsen warten jahrhundertealte Fresken und lebendige Plätze im täglichen Leben.',
      },
      hu: {
        fact: 'Olaszország ad otthont a világon a legtöbb UNESCO világörökségi helyszínnek (60) – egész történelmi belvárosoktól és reneszánsz kertektől a Dolomitokig.',
        whyItMatters:
          'Elég egyetlen utcával beljebb lépni szinte bármely régióban, és máris évszázados freskók és élő terek fogadnak.',
      },
      ru: {
        fact: 'Италия занимает первое место в мире по числу объектов Всемирного наследия ЮНЕСКО (60) — от исторических центров и садов Возрождения до Доломитов.',
        whyItMatters:
          'Достаточно свернуть на соседнюю улочку почти в любом регионе, чтобы открыть вековые фрески и живые площади.',
      },
      zh: {
        fact: '意大利拥有60处联合国教科文组织世界遗产，数量稳居全球第一——涵盖整座历史名城、文艺复兴园林、史前岩画与多洛米蒂山脉。',
        whyItMatters:
          '几乎在意大利任何大区拐进一条安静小巷，都能邂逅数百年湿壁画与至今鲜活的日常广场。',
      },
    },
  },
  {
    id: 'it-dyk-02-native-grapes',
    fact: 'Italy preserves over 500 officially recognised indigenous grape varieties—from Piedmont’s Nebbiolo and Tuscany’s Sangiovese to Sicily’s volcanic Nerello Mascalese on Mount Etna.',
    whyItMatters:
      'Every hill and valley pours a wine grown nowhere else on Earth, turning a simple regional trattoria lunch into a cellar journey.',
    translations: {
      sr: {
        fact: 'Italija čuva više od 500 zvanično priznatih autohtonih sorti grožđa — od pijemontskog Nebbiola i toskanskog Sangiovesea do vulkanskog Nerello Mascalese sa Etne.',
        whyItMatters:
          'Svako brdo i dolina nude vino jedinstvenog porekla koje običan regionalni ručak pretvara u vinsko putovanje.',
      },
      es: {
        fact: 'Italia conserva más de 500 variedades autóctonas de uva reconocidas, desde Nebbiolo y Sangiovese hasta la volcánica Nerello Mascalese en las laderas del Etna.',
        whyItMatters:
          'Cada valle ofrece un vino irrepetible que convierte un almuerzo de trattoria en un viaje enológico único.',
      },
      de: {
        fact: 'Italien bewahrt über 500 anerkannte heimische Rebsorten – von Nebbiolo im Piemont und Sangiovese in der Toskana bis zum vulkanischen Nerello Mascalese am Ätna.',
        whyItMatters:
          'Jedes Tal keltert unverwechselbare Weine, die selbst ein einfaches Mittagessen zur Entdeckungsreise machen.',
      },
      hu: {
        fact: 'Olaszország több mint 500 elismert őshonos szőlőfajtát őriz – a piemonti Nebbiolótól és a toszkán Sangiovesétől az Etna vulkáni Nerello Mascalese fajtájáig.',
        whyItMatters:
          'Minden dombvidék máshol nem létező borral kínál, valódi borkalanddá téve egy helyi ebédet.',
      },
      ru: {
        fact: 'В Италии сохранено более 500 официально признанных автохтонных сортов винограда — от пьемонтского Неббиоло и тосканского Санджовезе до вулканического Нерелло Маскалезе на Этне.',
        whyItMatters:
          'Каждая долина дарит неповторимое вино, превращая простой обед в остерии в настоящее винное путешествие.',
      },
      zh: {
        fact: '意大利珍存着500余种官方认证的本土葡萄品种——从皮埃蒙特内比奥罗、托斯卡纳桑娇维塞到埃特纳火山坡上的马斯卡斯奈莱洛。',
        whyItMatters:
          '几乎每一座丘陵山谷都孕育着独一无二的风土佳酿，让一顿家常午宴也能成为难忘的酒窖巡礼。',
      },
    },
  },
  {
    id: 'it-dyk-03-cremona-murano',
    fact: 'Living artisan guilds still flourish across Italy: Cremona’s violin luthiers (heir to Antonio Stradivari), Murano’s 700-year glass furnaces, Florentine leather workshops, and Como’s silk weavers.',
    whyItMatters:
      'Stepping into a working “bottega” lets you watch centuries of handcraft shaped right in front of you—far from mass-produced souvenirs.',
    translations: {
      sr: {
        fact: 'Živi zanatski esnafi i dalje cvetaju širom Italije: graditelji violina u Kremoni (naslednici Stradivarija), staklarske peći Murana stare 700 godina, firentinska koža i svila Koma.',
        whyItMatters:
          'Ulazak u pravu radionicu („bottega“) otkriva vekovno umeće koje se i danas oblikuje ručno pred vama.',
      },
      es: {
        fact: 'Los gremios artesanales vivos siguen floreciendo en Italia: los lutieres de Cremona (herederos de Stradivari), los hornos de Murano de 700 años, el cuero florentino y la seda de Como.',
        whyItMatters:
          'Entrar en una auténtica «bottega» permite presenciar oficios centenarios muy lejos de los recuerdos en serie.',
      },
      de: {
        fact: 'Lebendige Handwerksgilden prägen Italien bis heute: die Geigenbauer von Cremona (Erbe Stradivaris), Muranos 700 Jahre alte Glasöfen, Florentiner Lederkunst und Seide vom Comer See.',
        whyItMatters:
          'Der Besuch einer echten „Bottega“ zeigt jahrhundertealte Handwerkskunst fernab industrieller Souvenirs.',
      },
      hu: {
        fact: 'Élő kézműves céhek virágoznak Olaszország-szerte: Cremona hegedűkészítői (Stradivari örökösei), Murano 700 éves üveghutái, a firenzei bőrművesség és Como selyemszövői.',
        whyItMatters:
          'Egy valódi „bottega” műhelyben a szemed előtt kel életre a több évszázados olasz kézműves hagyomány.',
      },
      ru: {
        fact: 'Живые ремесленные гильдии процветают по всей Италии: скрипичные мастера Кремоны (наследники Страдивари), стеклодувы Мурано с 700-летней историей, флорентийская кожа и шёлк Комо.',
        whyItMatters:
          'Визит в настоящую мастерскую («bottega») открывает живое многовековое ремесло вдали от массовых сувениров.',
      },
      zh: {
        fact: '鲜活的匠人行会至今在意大利生生不息：克雷莫纳提琴工坊（斯特拉迪瓦里传承）、穆拉诺七百年玻璃窑炉、佛罗伦萨皮具与科莫真丝织坊。',
        whyItMatters:
          '推开一间仍在劳作的传统工坊（Bottega），便可远离流水线纪念品，亲眼见证百年手作技艺的延续。',
      },
    },
  },
  {
    id: 'it-dyk-04-opera-music',
    fact: 'Modern opera was born in Florence around 1597, and musical notation itself—piano, forte, allegro, adagio, crescendo—speaks Italian around the world.',
    whyItMatters:
      'Attending a summer evening performance inside Verona’s 1st-century Roman Arena or Milan’s La Scala connects you directly to Italy’s musical heartbeat.',
    translations: {
      sr: {
        fact: 'Moderna opera rođena je u Firenci oko 1597. godine, a sama muzička terminologija — piano, forte, allegro, adagio, crescendo — na celom svetu je na italijanskom jeziku.',
        whyItMatters:
          'Letnja predstava u rimskoj Areni u Veroni ili u milanskoj Skali pruža nezaboravan dodir sa muzičkom dušom Italije.',
      },
      es: {
        fact: 'La ópera moderna nació en Florencia hacia 1597, y el lenguaje universal de las partituras —piano, forte, allegro, adagio, crescendo— sigue hablándose en italiano.',
        whyItMatters:
          'Asistir a una función en la Arena romana de Verona o en La Scala de Milán conecta directamente con el latido musical italiano.',
      },
      de: {
        fact: 'Die moderne Oper entstand um 1597 in Florenz, und die weltweite Musiksprache – piano, forte, allegro, adagio, crescendo – ist bis heute Italienisch.',
        whyItMatters:
          'Ein Sommerabend in der römischen Arena von Verona oder in der Mailänder Scala lässt Italiens musikalische Seele hautnah erleben.',
      },
      hu: {
        fact: 'A modern opera 1597 körül Firenzében született, és a zenei kottázás nemzetközi nyelve – piano, forte, allegro, adagio, crescendo – máig olasz.',
        whyItMatters:
          'Egy nyári este a veronai római Arénában vagy a milánói Scalában közvetlenül Olaszország zenei szívveréséhez köt.',
      },
      ru: {
        fact: 'Современная опера родилась во Флоренции около 1597 года, а язык музыкальных партитур во всём мире — piano, forte, allegro, adagio, crescendo — остался итальянским.',
        whyItMatters:
          'Летний спектакль в римской Арене Вероны или в миланском Ла Скала дарит живое прикосновение к музыкальному сердцу Италии.',
      },
      zh: {
        fact: '现代歌剧约于1597年诞生在佛罗伦萨，而通行全球的音乐术语——piano、forte、allegro、adagio、crescendo——至今仍沿用意大利语。',
        whyItMatters:
          '夏夜在维罗纳公元1世纪古罗马圆形剧场或米兰斯卡拉歌剧院聆听一曲歌剧，便能直抵意大利的艺术脉搏。',
      },
    },
  },
  {
    id: 'it-dyk-05-oldest-university',
    fact: 'Founded in 1088, the University of Bologna is the oldest continuously operating university in the Western world—and Bologna’s 62 kilometres of UNESCO-listed terracotta porticoes shelter lively student and market life in every season.',
    whyItMatters:
      'Strolling under Bologna’s sunlit arcades reveals Italy’s scholarly elegance paired with Emilia-Romagna’s celebrated culinary craft.',
    translations: {
      sr: {
        fact: 'Osnovan 1088. godine, Univerzitet u Bolonji je najstariji univerzitet u neprekidnom radu u zapadnom svetu — a 62 km bolonjskih arkada pod zaštitom UNESCO-a štite grad u svako doba godine.',
        whyItMatters:
          'Šetnja pod arkadama Bolonje spaja akademsku otmenost i čuvenu kuhinju regije Emilija-Romanja.',
      },
      es: {
        fact: 'Fundada en 1088, la Universidad de Bolonia es la más antigua en funcionamiento continuo de Occidente, arropada por 62 kilómetros de pórticos declarados Patrimonio UNESCO.',
        whyItMatters:
          'Pasear bajo los pórticos de Bolonia combina elegancia universitaria con la excelsa cocina de Emilia-Romaña.',
      },
      de: {
        fact: 'Die 1088 gegründete Universität Bologna ist die älteste durchgehend bestehende Universität der westlichen Welt – begleitet von 62 Kilometern UNESCO-geschützter Arkadengänge.',
        whyItMatters:
          'Ein Spaziergang unter Bolognas Portici verbindet gelehrte Eleganz mit der berühmten Küche der Emilia-Romagna.',
      },
      hu: {
        fact: 'Az 1088-ban alapított Bolognai Egyetem a nyugati világ legrégebbi folyamatosan működő egyeteme, amelyet 62 kilométernyi UNESCO-védett árkádsor ölel körül.',
        whyItMatters:
          'Bologna napsütötte árkádjai alatt sétálva az egyetemi elegancia és Emilia-Romagna híres konyhája találkozik.',
      },
      ru: {
        fact: 'Основанный в 1088 году Болонский университет — старейший непрерывно действующий университет западного мира, а 62 километра портиков Болоньи включены в список ЮНЕСКО.',
        whyItMatters:
          'Прогулка под сводами Болоньи соединяет университетское благородство и знаменитую кухню Эмилии-Романьи.',
      },
      zh: {
        fact: '始建于1088年的博洛尼亚大学是西方世界持续办学最悠久的大学，全城62公里入选世界遗产的红砖拱廊四季庇护着学子与市井烟火。',
        whyItMatters:
          '漫步在博洛尼亚阳光斑驳的拱廊下，可同时领略千年学府气韵与艾米利亚-罗马涅的美食精粹。',
      },
    },
  },
];

// ============================================================================
// 4. ITALY SLANG & SOCIAL CODES (6 Essential Italian Concepts, All 7 Languages)
// ============================================================================
export const ITALY_SLANG_TERMS: SlangTerm[] = [
  {
    id: 'it-slang-passeggiata',
    word: 'Passeggiata',
    cyrillic: 'Passeggiata',
    phonetic: 'pah-seh-JAH-tah',
    meaning: {
      en: 'The unhurried evening stroll along the historic main street',
      sr: 'Opuštena večernja šetnja glavnom ulicom i trgom',
      es: 'El paseo vespertino pausado por la calle principal',
      de: 'Der gemächliche Abendspaziergang durch die Altstadt',
      hu: 'A ráérős esti korzózás a történelmi főutcán',
      ru: 'Неспешная вечерняя прогулка по главной улице города',
      zh: '傍晚沿老城主街从容漫步的社交传统',
    },
    nuance: {
      en: 'More than exercise, the passeggiata is Italy’s nightly open-air salon: families, elders, and friends stroll arm in arm between 18:00 and 20:30 to greet neighbours before dinner.',
      sr: 'Više od šetnje, passeggiata je večernji salon pod otvorenim nebom: porodice i prijatelji šetaju od 18:00 do 20:30, pozdravljajući poznanike pre večere.',
      es: 'Más que caminar, la passeggiata es el salón nocturno al aire libre: familias y amigos pasean entre las 18:00 y las 20:30 antes de cenar.',
      de: 'Mehr als ein Spaziergang: Zwischen 18 und 20:30 Uhr wird der Corso zum offenen Salon für Nachbarn, Familien und Freunde.',
      hu: 'Több mint séta: este 6 és fél 9 között a főutca szabadtéri szalonná alakul, ahol családok és barátok találkoznak vacsora előtt.',
      ru: 'Больше чем прогулка — с 18:00 до 20:30 главная улица превращается в вечерний салон под открытым небом для встреч перед ужином.',
      zh: 'Passeggiata 不仅是散步，更是意大利人的露天晚间沙龙：18:00至20:30，邻里亲友盛装挽手寒暄，迎接晚餐时分。',
    },
    etiquetteTips: {
      en: 'Slow your pace, dress neatly, and pause for a single artisanal gelato—the evening belongs to conversation, not haste.',
      sr: 'Usporite korak, obucite se uredno i zastanite za dobar zanatski sladoled — veče pripada razgovoru, ne žurbi.',
      es: 'Baja el ritmo, viste con esmero y haz una pausa para un gelato artesanal: la tarde pertenece a la conversación.',
      de: 'Verlangsamen Sie Ihren Schritt, kleiden Sie sich gepflegt und gönnen Sie sich ein handwerkliches Gelato – der Abend gehört der Muße.',
      hu: 'Lassíts a lépteiden, öltözz ápoltan, és állj meg egy kézműves gelatóra – az este a beszélgetésé.',
      ru: 'Сбавьте шаг, оденьтесь аккуратно и возьмите ремесленное джелато — этот час создан для общения, а не спешки.',
      zh: '放慢脚步、衣着得体，顺手买一份手工意式冰淇淋——傍晚时光属于交谈与风物，而非赶路。',
    },
    example: {
      en: '“Let’s join the passeggiata along Via del Corso before our 8:30 trattoria table.”',
      sr: '„Pridružimo se večernjoj passeggiati pre našeg stola u tratoriji u 20:30.“',
      es: '«Unámonos a la passeggiata antes de nuestra mesa en la trattoria a las 20:30.»',
      de: '„Gehen wir vor unserem Tisch um 20:30 Uhr noch zur Passeggiata über den Corso.“',
      hu: '„Csatlakozzunk a passeggiátához a fél kilences trattoria-vacsora előtt.”',
      ru: '«Присоединимся к вечерней пасседжате перед нашим ужином в траттории в 20:30».',
      zh: '“在8点半餐馆入座前，我们先加入主街的 Passeggiata 漫步吧。”',
    },
  },
  {
    id: 'it-slang-bella-figura',
    word: 'La Bella Figura',
    cyrillic: 'La Bella Figura',
    phonetic: 'lah BEL-lah fee-GOO-rah',
    meaning: {
      en: 'Making a gracious impression through poise, courtesy & taste',
      sr: 'Ostaviti otmen utisak kulturom, merom i lepim manirima',
      es: 'Causar una impresión grata mediante cortesía, compostura y gusto',
      de: 'Ein gepflegtes, höfliches und geschmackvolles Auftreten',
      hu: 'Elegáns, udvarias és igényes megjelenés és viselkedés',
      ru: 'Умение держаться достойно, вежливо и со вкусом',
      zh: '以优雅仪态、礼貌与品味展现美好风度',
    },
    nuance: {
      en: 'Often misunderstood as mere fashion, la bella figura is fundamentally about respect for others—greeting shopkeepers warmly, speaking softly in sacred spaces, and appreciating craftsmanship.',
      sr: 'Daleko dublje od same mode, la bella figura znači poštovanje drugih — topao pozdrav pri ulasku u radnju, tišina u crkvama i poštovanje dobrog zanata.',
      es: 'Mucho más que moda, la bella figura es respeto hacia los demás: saludar al entrar en una tienda, hablar con mesura y valorar el oficio.',
      de: 'Weit mehr als Mode bedeutet La Bella Figura Respekt im Alltag – ein freundliches „Buongiorno“ beim Eintreten, Gelassenheit und Sinn für Qualität.',
      hu: 'Sokkal több puszta divatnál: tisztelet a másik iránt – meleg üdvözlés belépéskor, mértéktartás és a kézművesség megbecsülése.',
      ru: 'Гораздо глубже моды: la bella figura — это уважение к окружающим, тёплое приветствие в лавке, такт и ценение мастерства.',
      zh: '远不止穿衣时尚，La Bella Figura 的核心是对他人的尊重——进店热情问好、在教堂轻声细语，并珍视匠心。',
    },
    etiquetteTips: {
      en: 'Always open every shop, café, or taxi interaction with “Buongiorno” (morning/early afternoon) or “Buonasera” (late afternoon/evening) before asking a question.',
      sr: 'Uvek započnite razgovor u radnji, kafiću ili taksiju pozdravom „Buongiorno“ ili „Buonasera“ pre nego što postavite pitanje.',
      es: 'Empieza siempre con «Buongiorno» o «Buonasera» al entrar en tiendas y cafés antes de preguntar.',
      de: 'Beginnen Sie jedes Gespräch in Geschäften oder Cafés mit „Buongiorno“ oder „Buonasera“, bevor Sie eine Frage stellen.',
      hu: 'Minden boltban és kávézóban előbb köszönj: „Buongiorno” vagy „Buonasera”, csak utána kérdezz.',
      ru: 'Всегда начинайте общение в магазине или кафе с «Buongiorno» или «Buonasera», и лишь затем задавайте вопрос.',
      zh: '无论步入店铺、咖啡馆还是乘车，提问前先微笑问候一声“Buongiorno”或“Buonasera”，立刻赢得好感。',
    },
    example: {
      en: '“Bringing a bottle of local Franciacorta to dinner is classic bella figura.”',
      sr: '„Doneti bocu lokalne Frančakorte na večeru je pravi primer belle figure.“',
      es: '«Llevar una botella de Franciacorta a la cena es pura bella figura.»',
      de: '„Eine Flasche lokalen Franciacorta zum Abendessen mitzubringen, ist echte Bella Figura.“',
      hu: '„Egy palack helyi Franciacortát vinni vacsorára igazi bella figura.”',
      ru: '«Принести к ужину бутылку местного Франчакорты — классическая белла фигура».',
      zh: '“赴宴时带上一瓶当地弗朗恰科塔起泡酒，正是经典的 Bella Figura。”',
    },
  },
  {
    id: 'it-slang-aperitivo',
    word: 'Aperitivo',
    cyrillic: 'Aperitivo',
    phonetic: 'ah-peh-ree-TEE-voh',
    meaning: {
      en: 'Early-evening ritual to awaken the appetite before dinner',
      sr: 'Rani večernji ritual pića i zalogaja koji otvara apetit',
      es: 'Ritual de primera hora de la tarde para abrir el apetito antes de cenar',
      de: 'Der frühabendliche Genuss-Auftakt vor dem Abendessen',
      hu: 'Kora esti étvágygerjesztő rituálé vacsora előtt',
      ru: 'Ранневечерний ритуал перед ужином, пробуждающий аппетит',
      zh: '晚餐前唤醒味蕾的傍晚开胃酒社交时光',
    },
    nuance: {
      en: 'Rooted in 18th-century Turin (birthplace of vermouth) and Milan, aperitivo pairs a crisp spritz, Franciacorta, or bitter-herbal non-alcoholic Crodino with olives, taralli, and aged cheeses from 18:00 to 20:00.',
      sr: 'Nastao u Torinu i Milanu u 18. veku, aperitivo spaja čašu spritza, proseka ili bezalkoholnog Crodina sa maslinama i sirevima od 18:00 do 20:00.',
      es: 'Nacido en el Turín del siglo XVIII y Milán, el aperitivo reúne un spritz, Franciacorta o Crodino sin alcohol con aceitunas y quesos entre las 18:00 y 20:00.',
      de: 'Aus dem Turin und Mailand des 18. Jahrhunderts stammend, verbindet der Aperitivo Spritz, Franciacorta oder alkoholfreien Crodino mit Oliven und Käse.',
      hu: 'A 18. századi Torinóból és Milánóból eredve a spritz, Franciacorta vagy alkoholmentes Crodino mellé olívabogyó és sajt jár 18 és 20 óra között.',
      ru: 'Рождённый в Турине XVIII века и Милане, аперитив сочетает спритц, Франчакорту или безалкогольный Crodino с оливками и сырами с 18:00 до 20:00.',
      zh: '源自18世纪都灵与米兰，18:00至20:00间以清爽斯普里茨、起泡酒或无酒精草本饮佐橄榄与陈年奶酪，开启夜色。',
    },
    etiquetteTips: {
      en: 'Avoid ordering milk-based coffees like cappuccino after lunch; around 18:30 switch smoothly to an aperitivo or sparkling water with lemon.',
      sr: 'Izbegavajte kapućino posle ručka; oko 18:30 pređite prirodno na aperitivo ili mineralnu vodu sa limunom.',
      es: 'Evita el cappuccino después de comer; hacia las 18:30 pásate al aperitivo o agua con gas y limón.',
      de: 'Vermeiden Sie Cappuccino nach dem Mittagessen; wechseln Sie ab 18:30 Uhr zum Aperitivo oder Sprudel mit Zitrone.',
      hu: 'Ebéd után már ne rendelj cappuccinót; 18:30 körül válts könnyed aperitivóra.',
      ru: 'Не заказывайте капучино после обеда; около 18:30 переходите к аперитиву или газированной воде с лимоном.',
      zh: '午后通常不再点含奶卡布奇诺；傍晚六点半左右优雅切换为开胃酒或气泡柠檬水最合时宜。',
    },
    example: {
      en: '“Meet me on the terrace overlooking the Arno at 18:30 for aperitivo.”',
      sr: '„Nađimo se na terasi iznad Arna u 18:30 na aperitivu.“',
      es: '«Nos vemos en la terraza sobre el Arno a las 18:30 para el aperitivo.»',
      de: '„Treffen wir uns um 18:30 Uhr auf der Terrasse über dem Arno zum Aperitivo.“',
      hu: '„Találkozzunk 18:30-kor az Arno feletti teraszon egy aperitivóra.”',
      ru: '«Встретимся на террасе над Арно в 18:30 на аперитив».',
      zh: '“18点半在俯瞰阿诺河的露台见，一起享用 Aperitivo 吧。”',
    },
  },
  {
    id: 'it-slang-sprezzatura',
    word: 'Sprezzatura',
    cyrillic: 'Sprezzatura',
    phonetic: 'spreht-tsah-TOO-rah',
    meaning: {
      en: 'Effortless grace that conceals the mastery behind it',
      sr: 'Nenametljiva elegancija koja prikriva uloženi trud',
      es: 'Elegancia natural que oculta el esfuerzo detrás de la maestría',
      de: 'Mühelose Leichtigkeit, die wahre Meisterschaft verbirgt',
      hu: 'Erőlködésmentes elegancia, amely elrejti a mögötte lévő mesterséget',
      ru: 'Лёгкая непринуждённость, скрывающая высочайшее мастерство',
      zh: '举重若轻、不着痕迹的从容优雅',
    },
    nuance: {
      en: 'Defined in 1528 in Baldassare Castiglione’s “Book of the Courtier” at the Ducal Palace of Urbino, sprezzatura captures why the finest Italian art, cooking, and hospitality feel natural rather than stiff.',
      sr: 'Definisan 1528. u Urbinu, ovaj pojam objašnjava zašto vrhunska italijanska umetnost, kuhinja i gostoprimstvo uvek deluju prirodno i bez ukočenosti.',
      es: 'Definida en 1528 en Urbino, explica por qué el mejor arte, cocina y hospitalidad italianos resultan naturales y jamás rígidos.',
      de: '1528 in Urbino geprägt, beschreibt Sprezzatura, warum große italienische Kunst, Küche und Gastfreundschaft stets mühelos statt steif wirken.',
      hu: '1528-ban Urbinóban fogalmazták meg: ezért hat a legnagyobb olasz művészet, konyha és vendéglátás természetesnek, nem merevnek.',
      ru: 'Сформулированное в 1528 году в Урбино, слово объясняет, почему подлинное итальянское искусство и гостеприимство кажутся естественными и живыми.',
      zh: '1528年诞生于乌尔比诺公爵宫《廷臣论》，道尽了意大利顶级艺术、料理与待客之道为何始终自然松弛而不显拘谨。',
    },
    etiquetteTips: {
      en: 'Embrace calm adaptability when a coastal ferry shifts by ten minutes—ease and warmth carry you further than rigid perfectionism.',
      sr: 'Prihvatite mirno ako primorski brod kasni deset minuta — opuštenost i toplina uvek otvaraju više vrata od krutosti.',
      es: 'Adopta una calma flexible si un barco costero se retrasa diez minutos: la naturalidad abre más puertas que la rigidez.',
      de: 'Bleiben Sie gelassen, falls eine Fähre zehn Minuten später ablegt – entspannte Freundlichkeit bewirkt mehr als Strenge.',
      hu: 'Fogadd derűsen, ha egy parti hajó tíz percet késik – a nyugodt elegancia mindig célba ér.',
      ru: 'Спокойно относитесь к десятиминутному сдвигу расписания парома — лёгкость и улыбка всегда действуют лучше строгости.',
      zh: '若海滨渡轮晚点十分钟，不妨从容欣赏海景——松弛与微笑远比焦虑更能收获意式温暖。',
    },
    example: {
      en: '“Three ingredients—San Marzano tomatoes, basil, olive oil—turned into pure sprezzatura.”',
      sr: '„Tri sastojka — paradajz San Marzano, bosiljak i maslinovo ulje — pretvoreni u čistu sprezzaturu.“',
      es: '«Tres ingredientes —tomate San Marzano, albahaca y aceite— convertidos en pura sprezzatura.»',
      de: '„Drei Zutaten – San-Marzano-Tomaten, Basilikum, Olivenöl – vollendet mit echter Sprezzatura.“',
      hu: '„Három alapanyag – San Marzano paradicsom, bazsalikom, olívaolaj – maga a tiszta sprezzatura.”',
      ru: '«Три ингредиента — томаты Сан-Марцано, базилик и оливковое масло — воплощённая спредзатура».',
      zh: '“仅凭圣马扎诺番茄、罗勒与橄榄油三味食材，便成就了纯粹的 Sprezzatura。”',
    },
  },
  {
    id: 'it-slang-magari',
    word: 'Magari!',
    cyrillic: 'Magari!',
    phonetic: 'mah-GAH-ree',
    meaning: {
      en: '“If only!” / “I wish!” / “Count me in enthusiastically!”',
      sr: '„Kamo sreće!“ / „Rado, iz sveg srca!“',
      es: '«¡Ojalá!» / «¡Me encantaría!»',
      de: '„Schön wär’s!“ / „Nur zu gern!“',
      hu: '„Bárcsak!” / „De jó is lenne!”',
      ru: '«Вот бы!» / «С огромным удовольствием!»',
      zh: '“但愿如此！” / “求之不得！”',
    },
    nuance: {
      en: 'Derived from ancient Greek “makarios” (blessed), a single exclaimed “Magari!” expresses hopeful longing or joyful agreement depending on your tone.',
      sr: 'Potiče od starogrčkog „makarios“ (blažen); jedan uzvik „Magari!“ prenosi iskrenu želju ili oduševljeno prihvatanje.',
      es: 'Derivada del griego antiguo «makarios» (dichoso), un solo «¡Magari!» expresa anhelo esperanzado o entusiasta acuerdo.',
      de: 'Vom altgriechischen „makarios“ (gesegnet) stammend, drückt ein einziges „Magari!“ je nach Tonfall Sehnsucht oder begeisterte Zustimmung aus.',
      hu: 'Az ógörög „makariosz” (áldott) szóból ered; egyetlen „Magari!” vágyakozást és lelkes igenlést is kifejezhet.',
      ru: 'Происходит от древнегреческого «макариос» (блаженный): одно восклицание «Magari!» передаёт и светлую мечту, и радостное согласие.',
      zh: '源自古希腊语“受祝福的”，一句上扬的“Magari!”既能表达美好期盼，也能传递欣然应允的喜悦。',
    },
    etiquetteTips: {
      en: 'Reply “Magari!” with a warm smile when a host asks if you plan to return to Italy next autumn—locals will beam.',
      sr: 'Odgovorite „Magari!“ uz topao osmeh kada domaćin pita da li se vraćate u Italiju sledeće jeseni.',
      es: 'Responde «¡Magari!» con una sonrisa si un anfitrión pregunta si volverás a Italia el próximo otoño.',
      de: 'Antworten Sie lächelnd „Magari!“, wenn Ihr Gastgeber fragt, ob Sie nächsten Herbst wiederkommen.',
      hu: 'Felelj mosolyogva „Magari!”-t, ha a házigazda megkérdezi, visszatérsz-e jövő ősszel.',
      ru: 'Ответьте с улыбкой «Magari!», если хозяин спросит, вернётесь ли вы в Италию следующей осенью.',
      zh: '当主人问起明年秋天是否会重返意大利时，微笑回一句“Magari!”，对方定会笑逐颜开。',
    },
    example: {
      en: '“Another week sailing around Sicily?” — “Magari!”',
      sr: '„Još nedelju dana jedrenja oko Sicilije?“ — „Magari!“',
      es: '«¿Otra semana navegando por Sicilia?» — «¡Magari!»',
      de: '„Noch eine Woche segeln rund um Sizilien?“ – „Magari!“',
      hu: '„Még egy hét vitorlázás Szicília körül?” – „Magari!”',
      ru: '«Ещё неделя под парусом вокруг Сицилии?» — «Magari!»',
      zh: '“再在西西里海岸扬帆一周怎么样？”——“Magari!”',
    },
  },
  {
    id: 'it-slang-prego',
    word: 'Prego',
    cyrillic: 'Prego',
    phonetic: 'PREH-goh',
    meaning: {
      en: '“You’re welcome” / “Please, after you” / “How may I help?”',
      sr: '„Molim, izvolite“ / „Nema na čemu“ / „Kako mogu pomoći?“',
      es: '«De nada» / «Adelante, por favor» / «¿En qué puedo ayudarle?»',
      de: '„Bitte sehr“ / „Gern geschehen“ / „Nach Ihnen“',
      hu: '„Szívesen” / „Tessék, parancsoljon” / „Miben segíthetek?”',
      ru: '«Пожалуйста» / «Проходите» / «Чем могу помочь?»',
      zh: '“不客气” / “您请” / “请问需要什么？”',
    },
    nuance: {
      en: 'One of Italy’s most versatile courtesies: spoken with an open palm it means “go right ahead”; after “Grazie” it means “my pleasure”; behind a counter it invites your order.',
      sr: 'Jedna od najlepših italijanskih reči učtivosti: uz gest ruke znači „izvolite napred“, posle „Grazie“ znači „nema na čemu“, a u pekari poziva na porudžbinu.',
      es: 'Una de las palabras más versátiles de cortesía: con gesto de mano invita a pasar; tras «Grazie» significa «un placer»; en un mostrador, «¿qué desea?».',
      de: 'Eines der vielseitigsten Höflichkeitswörter Italiens: als Antwort auf „Grazie“, als Einladung zum Eintreten oder am Tresen als „Bitte schön?“. ',
      hu: 'Az olasz udvariasság sokoldalú kulcsszava: jelentheti, hogy „szívesen”, „tessék befáradni” vagy „parancsoljon”.',
      ru: 'Одно из самых универсальных слов вежливости: ответ на «Grazie», приглашение пройти первым или вежливое «Чем я могу помочь?» за прилавком.',
      zh: '意大利最百搭的礼貌用语：回应“Grazie”意为“不客气”，抬手示意意为“您先请”，柜台前则是“请问您需要什么？”。',
    },
    etiquetteTips: {
      en: 'Pair “Grazie mille” (many thanks) with eye contact—your host’s warm “Prego!” completes one of Italy’s sweetest daily exchanges.',
      sr: 'Recite „Grazie mille“ uz osmeh i pogled u oči — topao odgovor „Prego!“ čini najfiniju italijansku svakodnevicu.',
      es: 'Di «Grazie mille» mirando a los ojos: el cálido «Prego!» del anfitrión cierra el intercambio perfecto.',
      de: 'Sagen Sie „Grazie mille“ mit freundlichem Blickkontakt – das herzliche „Prego!“ rundet jede Begegnung ab.',
      hu: 'Mondj „Grazie mille”-t szemkontaktussal – a házigazda szívélyes „Prego!” válasza megkoronázza a pillanatot.',
      ru: 'Произнесите «Grazie mille» с тёплым взглядом — и душевное «Prego!» в ответ станет лучшим знаком итальянского гостеприимства.',
      zh: '道谢时注视对方说声“Grazie mille”，伴随回应的“Prego!”，便是意大利日常最温暖的礼节往来。',
    },
    example: {
      en: '“Grazie mille per il consiglio!” — “Prego, buona giornata!”',
      sr: '„Grazie mille na savetu!“ — „Prego, prijatan dan!“',
      es: '«¡Grazie mille por la recomendación!» — «¡Prego, buona giornata!»',
      de: '„Grazie mille für den Tipp!“ – „Prego, buona giornata!“',
      hu: '„Grazie mille a tippért!” – „Prego, buona giornata!”',
      ru: '«Grazie mille за совет!» — «Prego, buona giornata!»',
      zh: '“Grazie mille，多谢您的推荐！”——“Prego，祝您今天愉快！”',
    },
  },
];

// ============================================================================
// 5. ITALY 12-MONTH SEASONAL CALENDAR (Jan–Dec 2027, All 7 Languages)
// ============================================================================
export const ITALY_SEASONAL_TIPS: ItalyMonthlyCalendarCard[] = [
  {
    id: 'it-jan',
    monthIndex: 0,
    setting: 'mountain',
    title: 'JANUARY 2027',
    subtitle: 'DOLOMITES POWDER & UNCROWDED ART CITIES',
    image: selectorItalyColosseum,
    highlights: [
      { label: 'Crisp winter skiing & mountain rifugi across Cortina & Val Gardena' },
      { label: 'Serene, uncrowded galleries in Florence, Rome & Venice' },
      { label: 'Steaming Turin bicerin & northern polenta suppers' },
    ],
    mood: 'Alpine snowfields, hushed Renaissance masterpieces, and candlelit winter osterias',
    translations: {
      sr: { title: 'JANUAR 2027', subtitle: 'ZIMA U DOLOMITIMA I MIRNI GRADOVI UMETNOSTI', mood: 'Alpski sneg, mirne galerije renesanse i tople zimske osterije' },
      es: { title: 'ENERO 2027', subtitle: 'NIEVE EN LOS DOLOMITAS Y CIUDADES DE ARTE EN CALMA', mood: 'Cumbres nevadas, museos serenos y osterias invernales a la luz de las velas' },
      de: { title: 'JANUAR 2027', subtitle: 'WINTER IN DEN DOLOMITEN & RUHIGE KUNSTSTÄDTE', mood: 'Pulverschnee, stille Galerien und warme Winter-Osterien' },
      hu: { title: '2027. JANUÁR', subtitle: 'HAVAS DOLOMITOK ÉS CSENDES MŰVÉSZVÁROSOK', mood: 'Alpesi sípályák, nyugodt múzeumok és gyertyafényes téli osteriák' },
      ru: { title: 'ЯНВАРЬ 2027', subtitle: 'СНЕЖНЫЕ ДОЛОМИТЫ И ТИХИЕ ГОРОДА ИСКУССТВ', mood: 'Альпийский снег, спокойные галереи и уютные зимние остерии' },
      zh: { title: '2027年1月', subtitle: '多洛米蒂粉雪与静谧艺术名城', mood: '阿尔卑斯雪原、悠然展馆与烛光冬日小酒馆' },
    },
  },
  {
    id: 'it-feb',
    monthIndex: 1,
    setting: 'indoor',
    title: 'FEBRUARY 2027',
    subtitle: 'VENICE CARNIVAL & SICILIAN ALMOND BLOSSOMS',
    image: selectorItalyColosseum,
    highlights: [
      { label: 'Historic silk masks & twilight balls along Venice’s misty canals' },
      { label: 'White almond blossoms framing Agrigento’s Valley of the Temples' },
      { label: 'Winter citrus harvest & warm arancini across eastern Sicily' },
    ],
    mood: 'Venetian masquerade mystery, mist-kissed bridges, and Sicily’s earliest spring',
    translations: {
      sr: { title: 'FEBRUAR 2027', subtitle: 'KARNEVAL U VENECIJI I CVETANJE BADEMA NA SICILIJI', mood: 'Venecijanske maske, magloviti kanali i prvo proleće Sicilije' },
      es: { title: 'FEBRERO 2027', subtitle: 'CARNAVAL DE VENECIA Y ALMENDROS EN SICILIA', mood: 'Máscaras venecianas entre la niebla y la temprana primavera siciliana' },
      de: { title: 'FEBRUAR 2027', subtitle: 'KARNEVAL IN VENEDIG & MANDELBLÜTE AUF SIZILIEN', mood: 'Venezianische Maskenkunst und der erste Frühling im Tal der Tempel' },
      hu: { title: '2027. FEBRUÁR', subtitle: 'VELENCEI KARNEVÁL ÉS SZICÍLIAI MANDULAVIRÁGZÁS', mood: 'Velencei álarcok ködös hidakon és korai tavasz Szicíliában' },
      ru: { title: 'ФЕВРАЛЬ 2027', subtitle: 'ВЕНЕЦИАНСКИЙ КАРНАВАЛ И ЦВЕТЕНИЕ МИНДАЛЯ НА СИЦИЛИИ', mood: 'Маски на туманных каналах Венеции и ранняя весна в Агридженто' },
      zh: { title: '2027年2月', subtitle: '威尼斯狂欢节与西西里杏花初放', mood: '雾中面具华舞、水城夜色与西西里早春花海' },
    },
  },
  {
    id: 'it-mar',
    monthIndex: 2,
    setting: 'indoor',
    title: 'MARCH 2027',
    subtitle: 'ROMAN ARTICHOKES & RENAISSANCE GARDENS AWAKENING',
    image: selectorItalyColosseum,
    highlights: [
      { label: 'Peak “carciofi alla romana” & spring trattorias in Rome' },
      { label: 'Wisteria & camellias opening in Villa Borghese & Boboli Gardens' },
      { label: 'Mild coastal walking along Pompeii, Herculaneum & Paestum' },
    ],
    mood: 'Sunlit marble piazzas, tender spring markets, and gentle archaeological mornings',
    translations: {
      sr: { title: 'MART 2027', subtitle: 'RIMSKE ARTIČOKE I BUĐENJE RENESANSNIH VRTOVA', mood: 'Sunčani rimski trgovi, prolećne pijace i mirna jutra u vrtovima' },
      es: { title: 'MARZO 2027', subtitle: 'ALCACHOFAS ROMANAS Y JARDINES DEL RENACIMIENTO', mood: 'Plazas soleadas, mercados primaverales y paseos arqueológicos serenos' },
      de: { title: 'MÄRZ 2027', subtitle: 'RÖMISCHE ARTISCHOCKEN & ERWACHENDE GÄRTEN', mood: 'Sonnige Piazzas, frische Frühlingsmärkte und ruhige Antikenstätten' },
      hu: { title: '2027. MÁRCIUS', subtitle: 'RÓMAI ARTICSÓKA ÉS ÉBREDŐ RENESZÁNSZ KERTEK', mood: 'Napsütötte terek, tavaszi piacok és nyugodt régészeti séták' },
      ru: { title: 'МАРТ 2027', subtitle: 'РИМСКИЕ АРТИШОКИ И ПРОБУЖДЕНИЕ САДОВ', mood: 'Солнечные площади, весенние рынки и тихие утра среди античности' },
      zh: { title: '2027年3月', subtitle: '罗马春蓟时令与文艺复兴园林苏醒', mood: '暖阳广场、春日鲜市与从容探访古迹晨光' },
    },
  },
  {
    id: 'it-apr',
    monthIndex: 3,
    setting: 'indoor_coastal',
    title: 'APRIL 2027',
    subtitle: 'EMERALD VAL D’ORCIA & AMALFI LEMON BLOSSOMS',
    image: selectorItalyColosseum,
    highlights: [
      { label: 'Vivid green wheat hills & cypress ridges across Tuscany’s Val d’Orcia' },
      { label: 'Fragrant lemon-blossom paths along the Path of the Gods (Sentiero degli Dei)' },
      { label: 'Milan Design Week & open noble courtyard palazzi' },
    ],
    mood: 'Emerald rolling hills, citrus-scented sea breezes, and luminous spring light',
    translations: {
      sr: { title: 'APRIL 2027', subtitle: 'SMARAGDNA VAL D’ORČA I CVET LIMUNA NA AMALFIJU', mood: 'Zelena brda Toskane, miris limuna i blistavo prolećno svetlo' },
      es: { title: 'ABRIL 2027', subtitle: 'VAL D’ORCIA ESMERALDA Y AZAHAR EN AMALFI', mood: 'Colinas verdes de cipreses, brisa cítrica y luz primaveral radiante' },
      de: { title: 'APRIL 2027', subtitle: 'SMARAGDGRÜNES VAL D’ORCIA & ZITRONENBLÜTE', mood: 'Grüne Zypressenhügel, duftende Küstenpfade und klares Frühlingslicht' },
      hu: { title: '2027. ÁPRILIS', subtitle: 'SMARAGD VAL D’ORCIA ÉS AMALFI CITROMVIRÁG', mood: 'Zöld toszkán dombok, illatos tengeri ösvények és ragyogó tavasz' },
      ru: { title: 'АПРЕЛЬ 2027', subtitle: 'ИЗУМРУДНАЯ ВАЛЬ-Д’ОРЧА И ЦВЕТУЩИЙ АМАЛЬФИ', mood: 'Изумрудные холмы Тосканы, аромат цитрусов и сияющий апрель' },
      zh: { title: '2027年4月', subtitle: '翡翠奥尔恰谷与阿马尔菲柠檬花香', mood: '翠绿麦浪柏树丘陵、柑橘海风与明媚春光' },
    },
  },
  {
    id: 'it-may',
    monthIndex: 4,
    setting: 'coastal',
    title: 'MAY 2027',
    subtitle: 'LAKE COMO VILLAS, PUGLIA & CINQUE TERRE TRAILS',
    image: selectorItalyColosseum,
    highlights: [
      { label: 'Azaleas & botanical lakeside gardens in full bloom on Lake Como & Maggiore' },
      { label: 'Whitewashed Puglia hilltowns—Ostuni, Polignano & Alberobello—before peak heat' },
      { label: 'Sun-warmed coastal trails linking Cinque Terre’s vineyard terraces' },
    ],
    mood: 'Peak Mediterranean radiance, blooming lakefront villas, and open-air dining',
    translations: {
      sr: { title: 'MAJ 2027', subtitle: 'VILE JEZERA KOMO, PULJA I STAZE ĆINKVE TERE', mood: 'Cvetni vrtovi jezera, beli gradići Pulje i večere pod vedrim nebom' },
      es: { title: 'MAYO 2027', subtitle: 'VILLAS DEL LAGO DE COMO, APULIA Y CINQUE TERRE', mood: 'Jardines lacustres en flor, pueblos blancos y cenas al aire libre' },
      de: { title: 'MAI 2027', subtitle: 'COMER-SEE-VILLEN, APULIEN & CINQUE TERRE', mood: 'Blühende Seevillen, weiße Dörfer Apuliens und laue Abende im Freien' },
      hu: { title: '2027. MÁJUS', subtitle: 'COMÓI-TÓ VILLÁI, PUGLIA ÉS CINQUE TERRE', mood: 'Virágzó tóparti kertek, fehér pugliai városok és szabadtéri esték' },
      ru: { title: 'МАЙ 2027', subtitle: 'ВИЛЛЫ ОЗЕРА КОМО, АПУЛИЯ И ЧИНКВЕ-ТЕРРЕ', mood: 'Цветущие сады озёр, белые городки Апулии и ужины на террасах' },
      zh: { title: '2027年5月', subtitle: '科莫湖花园、普利亚白城与五渔村步道', mood: '繁花湖畔别墅、地中海明媚初夏与露天晚宴' },
    },
  },
  {
    id: 'it-jun',
    monthIndex: 5,
    setting: 'coastal',
    title: 'JUNE 2027',
    subtitle: 'SARDINIA COVES, VERONA OPERA & ALPINE MEADOWS',
    image: selectorItalyColosseum,
    highlights: [
      { label: 'Crystal emerald coves across Sardinia’s Costa Smeralda & Maddalena' },
      { label: 'Opening night of Verona’s candlelit Arena Opera Festival' },
      { label: 'Wildflower meadows opening across Alpe di Siusi in the Dolomites' },
    ],
    mood: 'Long golden evenings, turquoise island swims, and music under ancient stone',
    translations: {
      sr: { title: 'JUN 2027', subtitle: 'UVALE SARDINIJE, OPERA U VERONI I ALPSKE LIVADE', mood: 'Duge zlatne večeri, tirkizno more i muzika pod zvezdama' },
      es: { title: 'JUNIO 2027', subtitle: 'CALAS DE CERDEÑA, ÓPERA EN VERONA Y PRADOS ALPINOS', mood: 'Largas tardes doradas, aguas turquesa y ópera bajo las estrellas' },
      de: { title: 'JUNI 2027', subtitle: 'BUCHTEN SARDINIENS, ARENA DI VERONA & ALMWIESEN', mood: 'Lange goldene Abende, türkisblaues Meer und Oper unter Sternen' },
      hu: { title: '2027. JÚNIUS', subtitle: 'SZARDÍNIA ÖBLEI, VERONAI OPERA ÉS ALPESI RÉTEK', mood: 'Hosszú arany esték, türkiz öblök és szabadtéri opera' },
      ru: { title: 'ИЮНЬ 2027', subtitle: 'БУХТЫ САРДИНИИ, ОПЕРА В ВЕРОНЕ И АЛЬПИЙСКИЕ ЛУГА', mood: 'Долгие золотые вечера, бирюзовые бухты и музыка под открытым небом' },
      zh: { title: '2027年6月', subtitle: '撒丁岛碧湾、维罗纳歌剧季与高山花甸', mood: '漫长金色黄昏、翡翠海泳与古罗马剧场星夜歌剧' },
    },
  },
  {
    id: 'it-jul',
    monthIndex: 6,
    setting: 'mountain',
    title: 'JULY 2027',
    subtitle: 'HIGH DOLOMITE PASSES, CAPRI & SIENA PALIO',
    image: selectorItalyColosseum,
    highlights: [
      { label: 'Cool high-altitude ridge hikes & Tre Cime panoramas in the Dolomites' },
      { label: 'Historic Palio di Siena pageantry in Piazza del Campo (2 July)' },
      { label: 'Private wooden gozzo boat mornings around Capri, Ischia & Aeolian Islands' },
    ],
    mood: 'High mountain air, sunlit cobalt bays, and timeless civic summer festivals',
    translations: {
      sr: { title: 'JUL 2027', subtitle: 'VISOKI DOLOMITI, KAPRI I PALIO U SIJENI', mood: 'Svež planinski vazduh, kobaltne uvale i istorijske letnje svečanosti' },
      es: { title: 'JULIO 2027', subtitle: 'PASOS DOLOMITAS, CAPRI Y EL PALIO DE SIENA', mood: 'Aire fresco de alta montaña, bahías cobalto y fiestas históricas' },
      de: { title: 'JULI 2027', subtitle: 'HOHE DOLOMITEN, CAPRI & PALIO IN SIENA', mood: 'Klare Höhenluft, kobaltblaue Buchten und sommerliche Tradition' },
      hu: { title: '2027. JÚLIUS', subtitle: 'MAGAS DOLOMITOK, CAPRI ÉS A SIENAI PALIO', mood: 'Friss alpesi levegő, kobaltkék öblök és történelmi ünnepek' },
      ru: { title: 'ИЮЛЬ 2027', subtitle: 'ПЕРЕВАЛЫ ДОЛОМИТОВ, КАПРИ И ПАЛИО В СИЕНЕ', mood: 'Прохлада горных вершин, лазурные бухты и древние летние праздники' },
      zh: { title: '2027年7月', subtitle: '多洛米蒂高山徒步、卡普里与锡耶纳赛马节', mood: '清凉高山清风、蔚蓝海湾与中世纪夏日盛典' },
    },
  },
  {
    id: 'it-aug',
    monthIndex: 7,
    setting: 'coastal',
    title: 'AUGUST 2027',
    subtitle: 'FERRAGOSTO BY THE SEA & COOL NORTHERN LAKES',
    image: selectorItalyColosseum,
    highlights: [
      { label: 'Ferragosto midnight fireworks (15 Aug) along Mediterranean harbours' },
      { label: 'Breezy alpine sanctuaries in Cortina, Lake Garda & Valle d’Aosta' },
      { label: 'Late-night granita & brioche walks across Baroque Ortigia & Taormina' },
    ],
    mood: 'Festive seaside nights, alpine coolness, and sweet midnight Sicilian granita',
    translations: {
      sr: { title: 'AVGUST 2027', subtitle: 'FERAGOSTO NA MORU I SVEŽINA SEVERNIH JEZERA', mood: 'Svečane letnje noći na obali, svežina Alpa i sicilijanska granita' },
      es: { title: 'AGOSTO 2027', subtitle: 'FERRAGOSTO JUNTO AL MAR Y LAGOS DEL NORTE', mood: 'Noches festivas en el mar, frescura alpina y granita en Sicilia' },
      de: { title: 'AUGUST 2027', subtitle: 'FERRAGOSTO AM MEER & KÜHLE NORDSEEN', mood: 'Festliche Sommernächte an den Häfen und kühle Alpenbriese' },
      hu: { title: '2027. AUGUSZTUS', subtitle: 'FERRAGOSTO A TENGERNÉL ÉS HŰS ÉSZAKI TAVAK', mood: 'Ünnepi tengerparti éjszakák, alpesi frissesség és szicíliai granita' },
      ru: { title: 'АВГУСТ 2027', subtitle: 'ФЕРРАГОСТО У МОРЯ И ПРОХЛАДА СЕВЕРНЫХ ОЗЁР', mood: 'Праздничные вечера у моря, альпийская свежесть и ночная гранита' },
      zh: { title: '2027年8月', subtitle: '八月节滨海焰火与北意清凉湖区', mood: '仲夏海港焰火、阿尔卑斯避暑与西西里午夜冰沙' },
    },
  },
  {
    id: 'it-sep',
    monthIndex: 8,
    setting: 'indoor_coastal',
    title: 'SEPTEMBER 2027',
    subtitle: 'VENDEMMIA GRAPE HARVEST & WARM MEDITERRANEAN SEAS',
    image: selectorItalyColosseum,
    highlights: [
      { label: 'Grape harvest (“vendemmia”) across Chianti, Montalcino & Valpolicella' },
      { label: 'Venice International Film Festival & calm late-summer lagoon light' },
      { label: 'Warm sea swimming in Sicily, Sardinia & Amalfi with quieter beaches' },
    ],
    mood: 'Golden vineyard harvests, velvety late-summer seas, and amber Italian light',
    translations: {
      sr: { title: 'SEPTEMBAR 2027', subtitle: 'BERBA GROŽĐA I TOPLO MEDITERANSKO MORE', mood: 'Zlatne berbe u vinogradima, mirno toplo more i ćilibarno svetlo' },
      es: { title: 'SEPTIEMBRE 2027', subtitle: 'VENDIMIA Y MARES CÁLIDOS DE FIN DE VERANO', mood: 'Vendimia dorada en colinas, aguas templadas y luz ámbar' },
      de: { title: 'SEPTEMBER 2027', subtitle: 'WEINLESE (VENDEMMIA) & WARME SPÄTSOMMERMEERE', mood: 'Goldene Weinlese, warmes Meer und samtiges Herbstlicht' },
      hu: { title: '2027. SZEPTEMBER', subtitle: 'SZÜRET (VENDEMMIA) ÉS MELEG UTÓSZEZONI TENGER', mood: 'Aranyló szőlőszüret, bársonyos tenger és borostyán fények' },
      ru: { title: 'СЕНТЯБРЬ 2027', subtitle: 'СБОР ВИНОГРАДА И БАРХАТНОЕ МОРЕ', mood: 'Золотой сбор урожая, тёплое море и мягкий сентябрьский свет' },
      zh: { title: '2027年9月', subtitle: '葡萄丰收季与温润晚夏海湾', mood: '托斯卡纳与威尼托金秋采收、丝绒海水与琥珀霞光' },
    },
  },
  {
    id: 'it-oct',
    monthIndex: 9,
    setting: 'indoor',
    title: 'OCTOBER 2027',
    subtitle: 'ALBA WHITE TRUFFLES, BAROLO & OTTOBRATA ROMANA',
    image: selectorItalyColosseum,
    highlights: [
      { label: 'Alba International White Truffle Fair & autumn Nebbiolo tastings in Piedmont' },
      { label: '“Ottobrata Romana” — Rome’s famed golden, sunny October afternoons' },
      { label: 'First cold-pressed green “olio nuovo” olive oil across Tuscany & Umbria' },
    ],
    mood: 'Earthy white truffle aromas, crimson vineyard hills, and crisp golden piazzas',
    translations: {
      sr: { title: 'OKTOBAR 2027', subtitle: 'BELI TARTUFI ALBE, BAROLO I RIMSKI OKTOBAR', mood: 'Miris belog tartufa, jesenji vinogradi i zlatno rimsko sunce' },
      es: { title: 'OCTUBRE 2027', subtitle: 'TRUFA BLANCA DE ALBA, BAROLO Y OTOÑO ROMANO', mood: 'Aroma de trufa blanca, viñedos carmesí y tardes doradas en Roma' },
      de: { title: 'OKTOBER 2027', subtitle: 'WEISSE TRÜFFEL IN ALBA, BAROLO & GOLDENER OKTOBER', mood: 'Duft weißer Trüffel, bunte Weinberge und sonnige römische Nachmittage' },
      hu: { title: '2027. OKTÓBER', subtitle: 'ALBAI FEHÉR SZARVASGOMBA, BAROLO ÉS RÓMAI ŐSZ', mood: 'Fehér szarvasgomba, vörösödő szőlők és arany római délutánok' },
      ru: { title: 'ОКТЯБРЬ 2027', subtitle: 'БЕЛЫЙ ТРЮФЕЛЬ АЛЬБЫ, БАРОЛО И ЗОЛОТОЙ РИМ', mood: 'Аромат белого трюфеля, багряные виноградники и солнечный октябрь' },
      zh: { title: '2027年10月', subtitle: '阿尔巴白松露、巴罗洛与罗马金色十月', mood: '馥郁白松露季、绯红葡萄园丘与罗马明朗秋阳' },
    },
  },
  {
    id: 'it-nov',
    monthIndex: 10,
    setting: 'indoor',
    title: 'NOVEMBER 2027',
    subtitle: 'OLIVE HARVEST, FRESH OIL & INTIMATE MUSEUMS',
    image: selectorItalyColosseum,
    highlights: [
      { label: 'Frantoio olive mills pressing peppery emerald “olio nuovo” across central Italy' },
      { label: 'Festa della Salute candlelit bridge pilgrimage in Venice (21 Nov)' },
      { label: 'Roasted chestnuts, porcini risotto & serene art museums nationwide' },
    ],
    mood: 'Peppery new olive oil, hushed Venetian fog, and fireside culinary warmth',
    translations: {
      sr: { title: 'NOVEMBAR 2027', subtitle: 'BERBA MASLINA, MLADO ULJE I MIRNI MUZEJI', mood: 'Sveže maslinovo ulje, maglovita Venecija i topli kulinarski dani' },
      es: { title: 'NOVIEMBRE 2027', subtitle: 'COSECHA DE ACEITUNA, ACEITE NUEVO Y MUSEOS SERENOS', mood: 'Aceite nuevo recién prensado, niebla veneciana y calor de cocina' },
      de: { title: 'NOVEMBER 2027', subtitle: 'OLIVENERNTE, OLIO NUOVO & STILLE MUSEEN', mood: 'Frisch gepresstes Olivenöl, geheimnisvolles Venedig und Kaminwärme' },
      hu: { title: '2027. NOVEMBER', subtitle: 'OLÍVASZÜRET, FRISS OLAJ ÉS CSENDES MÚZEUMOK', mood: 'Frissen préselt olívaolaj, sejtelmes velencei köd és meleg ételek' },
      ru: { title: 'НОЯБРЬ 2027', subtitle: 'СБОР ОЛИВОК, МОЛОДОЕ МАСЛО И ТИХИЕ МУЗЕИ', mood: 'Ароматное молодое масло, венецианский туман и уютная кухня' },
      zh: { title: '2027年11月', subtitle: '新榨橄榄油、威尼斯安康节与静谧展馆', mood: '辛香初榨新油、水城轻雾与暖炉意式佳肴' },
    },
  },
  {
    id: 'it-dec',
    monthIndex: 11,
    setting: 'indoor',
    title: 'DECEMBER 2027',
    subtitle: 'ARTISAN PRESEPI, PANETTONE & ALPINE MARKETS',
    image: selectorItalyColosseum,
    highlights: [
      { label: 'Handcrafted nativity workshops along Naples’ Via San Gregorio Armeno' },
      { label: 'Artisanal Milanese panettone, Bolzano Christmas markets & La Scala opening (7 Dec)' },
      { label: 'Illuminated Baroque piazzas & New Year concerts in Rome & Venice' },
    ],
    mood: 'Festive alpine lights, handcrafted nativity artistry, and celebratory winter cheer',
    translations: {
      sr: { title: 'DECEMBAR 2027', subtitle: 'ZANATSKI PRESEPI, PANETONE I ALPSKI VAŠARI', mood: 'Praznična svetla, napuljski zanati i svečana zimska toplina' },
      es: { title: 'DICIEMBRE 2027', subtitle: 'BELENES ARTESANALES, PANETTONE Y MERCADOS ALPINOS', mood: 'Luces festivas, artesanía napolitana y plazas barrocas iluminadas' },
      de: { title: 'DEZEMBER 2027', subtitle: 'KRIPPENKUNST, PANETTONE & SÜDTIROLER CHRISTKINDLMÄRKTE', mood: 'Festlicher Lichterglanz, Handwerkskunst und winterliche Eleganz' },
      hu: { title: '2027. DECEMBER', subtitle: 'KÉZMŰVES BETLEHEMEK, PANETTONE ÉS ALPESI VÁSÁROK', mood: 'Ünnepi fények, nápolyi kézművesség és ragyogó barokk terek' },
      ru: { title: 'ДЕКАБРЬ 2027', subtitle: 'ВЕРТЕПЫ НЕАПОЛЯ, ПАНЕТТОНЕ И АЛЬПИЙСКИЕ ЯРМАРКИ', mood: 'Праздничные огни, ремесленные традиции и зимнее очарование площадей' },
      zh: { title: '2027年12月', subtitle: '那不勒斯手作圣景、潘妮托妮与高山圣诞市集', mood: '南蒂罗尔圣诞灯火、巴洛克流光广场与冬日雅集' },
    },
  },
];
