/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Spain — Exclusive Cultural Briefings, Quiz, Local Wisdom,
 * Social Codes & Spanish Expressions, and Seasonal Calendar.
 *
 * Strictly Spain-only across all 7 canonical languages (en, sr, de, es, hu, ru, zh):
 * zero references to Serbia, Montenegro, Croatia, Hungary, Belgrade, RSD, HUF, or EXPO 2027.
 */

import type { UsefulTip, DidYouKnow } from '../types';
import type { QuizQuestion } from './culturalQuizData';
import type { SlangTerm } from '../components/SlangCrypt';
import studioHeroSpain from '../assets/images/studio_hero_spain_1798225296936.jpg';

export interface SpainMonthlyCalendarCard {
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
// 1. SPAIN CULTURAL QUIZ POOL (12 Questions across Spain's Heritage Regions)
// ============================================================================
export const SPAIN_CULTURAL_QUIZ_POOL: QuizQuestion[] = [
  {
    id: 'es-quiz-01-alhambra-water',
    category: 'Andalusian Heritage',
    question: {
      en: 'How did Nasrid engineers bring continuous mountain water to the hilltop fountains and gardens of Granada’s Alhambra in the 13th century?',
      sr: 'Kako su nasridski inženjeri u 13. veku doveli neprekidnu planinsku vodu do fontana i vrtova Alhambre na brdu iznad Granade?',
      es: '¿Cómo llevaron los ingenieros nazaríes agua continua de montaña hasta las fuentes y jardines de la Alhambra en el siglo XIII?',
      de: 'Wie leiteten die Ingenieure der Nasriden im 13. Jahrhundert kontinuierlich Gebirgswasser zu den Brunnen und Gärten der Alhambra auf dem Hügel über Granada?',
      hu: 'Hogyan vezették fel a naszrida mérnökök a 13. században a hegyi forrásvizet a granadai Alhambra szökőkútjaihoz és kertjeihez?',
      ru: 'Как инженеры Насридов в XIII веке подвели постоянный поток горной воды к фонтанам и садам Альгамбры на холме над Гранадой?',
      zh: '13世纪纳斯里德工程师是如何将源源不断的雪山泉水引入格拉纳达山顶阿尔罕布拉宫的喷泉与花园的？',
    },
    options: {
      en: [
        'Through the gravity-fed Acequia Real canal diverting snowmelt six kilometres from the Darro River',
        'By wind-powered wooden waterwheels along the palace walls',
        'By collecting winter rainwater exclusively in marble cisterns',
        'Through subterranean Roman lead pipes from Málaga',
      ],
      sr: [
        'Gravitacionim kanalom Acequia Real dugim šest kilometara iz reke Daro',
        'Drvenim vodenicama na vetar duž zidina palate',
        'Isključivo sakupljanjem zimske kišnice u mermernim cisternama',
        'Podzemnim rimskim olovnim cevima iz Malage',
      ],
      es: [
        'Mediante la Acequia Real por gravedad, desviando aguas del río Darro seis kilómetros arriba',
        'Con norias de madera movidas por el viento junto a la muralla',
        'Recogiendo únicamente agua de lluvia en aljibes de mármol',
        'A través de tuberías romanas subterráneas desde Málaga',
      ],
      de: [
        'Über den sechs Kilometer langen Gefällekanal Acequia Real vom Fluss Darro',
        'Durch windbetriebene Holzschöpfräder an den Palastmauern',
        'Ausschließlich durch Regenwasser in Marmorzisternen',
        'Über unterirdische römische Bleirohre aus Málaga',
      ],
      hu: [
        'A hat kilométeres, gravitációs Acequia Real csatornán a Darro folyóból',
        'A palotafalak menti szélhajtású favízkerekekkel',
        'Kizárólag téli esővíz márványciszternákban való gyűjtésével',
        'Málagából érkező föld alatti római ólomcsöveken',
      ],
      ru: [
        'По шести километрам самотёчного канала Асекия-Реаль от реки Дарро',
        'С помощью ветряных деревянных колёс вдоль стен дворца',
        'Исключительно за счёт сбора дождевой воды в мраморных цистернах',
        'По подземным римским свинцовым трубам из Малаги',
      ],
      zh: [
        '通过长达六公里的皇家重力水渠（Acequia Real）自达罗河引雪水入宫',
        '依靠宫墙外侧风力驱动的木质水车提水',
        '仅靠大理石蓄水池收集冬季雨水',
        '经由马拉加延伸而来的古罗马地下铅管',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'The Acequia Real channelled Sierra Nevada meltwater from the Darro River with such gentle hydraulic precision that it still feeds the Patio of the Lions and Generalife stairways by gravity alone.',
      sr: 'Kanal Acequia Real doveo je otopljeni sneg Sijera Nevade iz reke Daro sa takvom hidrauličkom preciznošću da i danas prirodnim padom napaja Dvorište lavova i Generalife.',
      es: 'La Acequia Real condujo el agua del Darro con tal precisión hidráulica que aún alimenta por gravedad el Patio de los Leones y las escaleras del Generalife.',
      de: 'Die Acequia Real leitete Schmelzwasser der Sierra Nevada so präzise vom Darro heran, dass es den Löwenhof und den Generalife bis heute allein durch Schwerkraft speist.',
      hu: 'Az Acequia Real csatorna olyan hidraulikai pontossággal vezette el a Darro vizét, hogy ma is kizárólag gravitációval táplálja az Oroszlános udvart és a Generalife kertjeit.',
      ru: 'Канал Асекия-Реаль отвёл талые воды Сьерра-Невады с такой гидравлической точностью, что они до сих пор самотёком питают Львиный дворик и сады Хенералифе.',
      zh: '皇家水渠以极精妙的坡度将内华达山融雪引入宫殿，至今仍纯粹依靠重力滋养着狮子庭院与赫内拉利费花园的水阶。',
    },
    recommendedRecIds: ['ES-01', 'ES-02'],
  },
  {
    id: 'es-quiz-02-segovia-aqueduct',
    category: 'Roman Hispania',
    question: {
      en: 'What structural detail makes Segovia’s 1st-century Roman Aqueduct a remarkable feat of ancient engineering?',
      sr: 'Koji konstruktivni detalj čini rimski akvadukt u Segoviji iz 1. veka izuzetnim podvigom antičkog graditeljstva?',
      es: '¿Qué detalle constructivo convierte al Acueducto Romano de Segovia del siglo I en una obra maestra de ingeniería?',
      de: 'Welches bauliche Detail macht den römischen Aquädukt von Segovia aus dem 1. Jahrhundert zu einer technischen Meisterleistung?',
      hu: 'Melyik szerkezeti megoldás teszi a segoviai, 1. századi római vízvezetéket különleges mérnöki remekművé?',
      ru: 'Какая конструктивная особенность делает римский акведук Сеговии I века выдающимся инженерным чудом?',
      zh: '塞哥维亚公元1世纪的古罗马输水道凭借哪项建造工艺成为古代工程奇迹？',
    },
    options: {
      en: [
        'Over 20,000 dressed granite blocks hold together solely by weight and balance, without mortar',
        'Its arches are reinforced internally with cast bronze beams',
        'It was carved from a single natural limestone ridge',
        'It rests on hollow brick vaults filled with volcanic ash',
      ],
      sr: [
        'Preko 20.000 klesanih granitnih blokova stoji isključivo sopstvenom težinom i ravnotežom, bez maltera',
        'Lukovi su iznutra ojačani livenim bronzanim gredama',
        'Uklesan je iz jednog jedinog prirodnog krečnjačkog grebena',
        'Počiva na šupljim svodovima od opeke ispunjenim vulkanskim pepelom',
      ],
      es: [
        'Más de 20.000 sillares de granito se sostienen únicamente por equilibrio y peso, sin argamasa',
        'Sus arcos están reforzados interiormente con vigas de bronce',
        'Fue excavado en una sola cresta natural de piedra caliza',
        'Descansa sobre bóvedas huecas rellenas de ceniza volcánica',
      ],
      de: [
        'Über 20.000 behauene Granitquader halten allein durch Gewicht und Balance ganz ohne Mörtel zusammen',
        'Seine Bögen sind innen mit gegossenen Bronzeträgern verstärkt',
        'Er wurde aus einem einzigen Kalksteinkamm geschlagen',
        'Er ruht auf hohlen Ziegelgewölben mit Vulkanasche',
      ],
      hu: [
        'Több mint 20 000 faragott gránittömb habarcs nélkül, pusztán saját súlyával és egyensúlyával tartja magát',
        'Íveit belülről öntött bronzgerendák erősítik meg',
        'Egyetlen természetes mészkőgerincből faragták ki',
        'Vulkáni hamuval töltött téglaboltozatokon nyugszik',
      ],
      ru: [
        'Более 20 000 гранитных блоков держатся исключительно за счёт собственного веса и баланса, без раствора',
        'Его арки усилены изнутри литыми бронзовыми балками',
        'Он целиком высечен из единого известнякового хребта',
        'Он опирается на полые кирпичные своды с вулканическим пеплом',
      ],
      zh: [
        '两万余块精凿花岗岩巨石完全不施灰浆，仅凭自重与力学平衡屹立至今',
        '拱券内部嵌有铸造青铜梁加固',
        '整座渡槽由一整条天然石灰岩山脊雕凿而成',
        '下方以填满火山灰的空心砖拱支撑',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Cut from local Guadarrama granite and laid dry without lime or cement, the double-tiered arches carried mountain spring water into Segovia continuously until the 19th century.',
      sr: 'Isklesan od lokalnog granita iz Gvadarame i složen na suvo bez maltera, ovaj dvospratni akvadukt napajao je Segoviju planinskom vodom sve do 19. veka.',
      es: 'Tallado en granito de Guadarrama y asentado a hueso sin mortero, sus arcos dobles llevaron agua serrana a Segovia hasta el siglo XIX.',
      de: 'Aus Guadarrama-Granit trocken und ohne Mörtel gefügt, leitete die zweigeschossige Bogenreihe bis ins 19. Jahrhundert Gebirgswasser in die Stadt.',
      hu: 'A helyi Guadarrama-gránitból habarcs nélkül összerakott kétszintes ívsor egészen a 19. századig látta el hegyi forrásvízzel Segoviát.',
      ru: 'Сложенный насухо из местного гранита Гуадаррамы, двухъярусный акведук снабжал Сеговию горной водой вплоть до XIX века.',
      zh: '以当地瓜达拉马花岗岩干砌而成的双层巨拱，一直将山泉引入塞哥维亚城内直至19世纪。',
    },
    recommendedRecIds: ['ES-03', 'ES-04'],
  },
  {
    id: 'es-quiz-03-gaudi-catenary',
    category: 'Catalan Modernisme',
    question: {
      en: 'Before computers existed, how did Antoni Gaudí calculate the soaring organic curves and load-bearing vaults of the Sagrada Família?',
      sr: 'Kako je Antoni Gaudi, mnogo pre računara, izračunao smele organske lukove i svodove Sagrade Familije?',
      es: 'Antes de existir los ordenadores, ¿cómo calculó Antoni Gaudí las bóvedas y arcos orgánicos de la Sagrada Família?',
      de: 'Wie berechnete Antoni Gaudí lange vor dem Computerzeitalter die kühnen organischen Gewölbe der Sagrada Família?',
      hu: 'Hogyan számította ki Antoni Gaudí a számítógépek kora előtt a Sagrada Família merész íveit és boltozatait?',
      ru: 'Как Антонио Гауди задолго до компьютеров рассчитывал смелые органические своды Саграда Фамилии?',
      zh: '在没有计算机的年代，安东尼·高迪是如何精准推算出圣家堂高耸有机的拱顶与承重结构的？',
    },
    options: {
      en: [
        'By hanging weighted cords upside down to form natural catenary arches, then viewing them in a mirror',
        'By casting full-scale wax models inside Barcelona’s shipyard',
        'By adapting 16th-century naval hull blueprints from Cadiz',
        'By stacking hollow cork cylinders in scale wind tunnels',
      ],
      sr: [
        'Vešanjem opterećenih kanapa naopako radi dobijanja prirodnih lančanica, pa posmatranjem u ogledalu',
        'Livenjem modela u prirodnoj veličini od voska u barselonskom brodogradilištu',
        'Prilagođavanjem nacrta jedrenjaka iz 16. veka iz Kadiza',
        'Slaganjem šupljih cilindara od plute u vazdušnim tunelima',
      ],
      es: [
        'Colgando cuerdas con pequeños pesos boca abajo para formar arcos catenarios y observándolos en un espejo',
        'Fundiendo moldes de cera a escala real en las atarazanas',
        'Adaptando planos navales del siglo XVI procedentes de Cádiz',
        'Apilando cilindros huecos de corcho en túneles de viento',
      ],
      de: [
        'Mit kopfüber aufgehängten, beschwerten Schnüren als natürliche Kettenlinien – betrachtet im Spiegel',
        'Durch Wachsmodelle in Originalgröße in der Werft von Barcelona',
        'Durch Übernahme historischer Schiffsrumpfpläne aus Cádiz',
        'Durch geschichtete Korkzylinder im Windkanal',
      ],
      hu: [
        'Fejjel lefelé függesztett, súlyozott zsinórokkal alkotott természetes láncgörbéket tükörben megfordítva',
        'Valódi méretű viaszmodellek öntésével a barcelonai hajógyárban',
        '16. századi cádizi hajótest-tervek átdolgozásával',
        'Parafahengerek szélcsatornában való rétegzésével',
      ],
      ru: [
        'Подвешивая перевёрнутые нити с грузиками для естественных цепных линий и глядя на них в зеркало',
        'Отливая полноразмерные восковые модели на верфи Барселоны',
        'Адаптируя чертежи кораблей XVI века из Кадиса',
        'Складывая полые пробковые цилиндры в аэродинамической трубе',
      ],
      zh: [
        '将挂有小沙袋的细绳倒悬形成天然悬链线，再通过镜面反射确立正立拱形',
        '在巴塞罗那造船厂浇筑等比例蜡模',
        '沿用16世纪加的斯帆船船体图纸',
        '在风洞中堆叠空心软木圆筒测试',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'An inverted hanging chain finds pure tension under gravity; flipped upright, that exact geometry produces pure compression—allowing Gaudí to eliminate heavy medieval flying buttresses.',
      sr: 'Obrnuti lanac pod težinom pronalazi liniju čistog zatezanja; okrenut nagore daje čist pritisak, čime je Gaudi izbegao teške srednjovekovne kontrafore.',
      es: 'Una cadena invertida trabaja a tracción pura; al invertirla genera compresión pura, lo que permitió a Gaudí prescindir de pesados arbotantes medievales.',
      de: 'Eine hängende Kette steht unter reiner Zugspannung; umgekehrt ergibt sie reine Druckspannung – so konnte Gaudí auf schwere Strebebögen verzichten.',
      hu: 'A függő lánc tiszta húzófeszültséget vesz fel; megfordítva tiszta nyomófeszültséget ad, így Gaudí elhagyhatta a nehéz középkori támíveket.',
      ru: 'Перевёрнутая цепь испытывает чистое растяжение; отражённая вверх, она даёт чистое сжатие, позволив Гауди отказаться от тяжёлых средневековых аркбутанов.',
      zh: '倒悬链条在重力下呈纯拉力状态，正立后即为纯压力结构，高迪借此摆脱了中世纪哥特教堂沉重的外部飞扶壁。',
    },
    recommendedRecIds: ['ES-05', 'ES-06'],
  },
  {
    id: 'es-quiz-04-sobremesa',
    category: 'Spanish Social Code',
    question: {
      en: 'In Spanish dining culture, what does the untranslatable word "sobremesa" celebrate?',
      sr: 'Šta u španskoj kulturi obedovanja označava neprevodiva reč „sobremesa“?',
      es: 'En la cultura gastronómica española, ¿qué celebra la palabra «sobremesa»?',
      de: 'Was feiert das kaum übersetzbare Wort „Sobremesa“ in der spanischen Tischkultur?',
      hu: 'Mit ünnepel a spanyol étkezési kultúrában a lefordíthatatlan „sobremesa” kifejezés?',
      ru: 'Что в испанской культуре застолья означает непереводимое слово «собремеса» (sobremesa)?',
      zh: '在西班牙餐饮文化中，难以直译的“Sobremesa”赞颂的是什么？',
    },
    options: {
      en: [
        'The unhurried conversation lingering around the table long after the last plate is cleared',
        'A chilled ceramic platter used for serving Iberian ham',
        'The traditional linen cloth draped over coastal restaurant tables',
        'An afternoon aperitif served before entering a museum',
      ],
      sr: [
        'Opušten i dug razgovor za stolom dugo nakon što su tanjiri sklonjeni',
        'Rashlađeni keramički tanjir za služenje iberijske pršute',
        'Tradicionalni laneni stolnjak u primorskim restoranima',
        'Popodnevni aperitiv pre ulaska u muzej',
      ],
      es: [
        'La conversación sosegada que se prolonga alrededor de la mesa tras terminar de comer',
        'Una bandeja de cerámica fría para servir jamón ibérico',
        'El mantel de lino tradicional de las mesas costeras',
        'Un aperitivo de tarde previo a visitar un museo',
      ],
      de: [
        'Das entspannte Weiterplaudern am Tisch lange nachdem die Teller abgeräumt sind',
        'Eine gekühlte Keramikplatte für Iberico-Schinken',
        'Das traditionelle Leinentischtuch in Küstenlokalen',
        'Ein Nachmittagsaperitif vor dem Museumsbesuch',
      ],
      hu: [
        'Az étkezés után az asztalnál elhúzódó, ráérős beszélgetést kávé vagy ital mellett',
        'Az ibériai sonka tálalására szolgáló hűtött kerámiatálat',
        'A tengerparti éttermek hagyományos vászonabroszát',
        'A múzeumlátogatás előtti délutáni aperitifet',
      ],
      ru: [
        'Неспешную беседу за столом долго после того, как убраны тарелки',
        'Охлаждённое керамическое блюдо для подачи хамона',
        'Традиционную льняную скатерть в прибрежных ресторанах',
        'Дневной аперитив перед визитом в музей',
      ],
      zh: [
        '餐盘撤下后仍围坐餐桌、伴着咖啡与微醺悠然畅谈的美好时光',
        '盛放伊比利亚火腿的冰镇陶盘',
        '海滨餐厅铺设的传统亚麻桌布',
        '步入博物馆前的午后开胃酒',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Waiters in Spain rarely drop the bill unasked because rushing a table violates sobremesa. Signal gently with "La cuenta, por favor" only when you are genuinely ready to leave.',
      sr: 'Konobari u Španiji retko donose račun bez vašeg poziva jer bi to narušilo sobremesu — zatražite ga tek kada ste zaista spremni da krenete.',
      es: 'En España el camarero rara vez trae la cuenta sin pedirla para respetar la sobremesa; solicítela tranquilamente cuando desee marcharse.',
      de: 'Kellner bringen in Spanien die Rechnung kaum ungefragt, um die Sobremesa nicht zu stören – bitten Sie erst darum, wenn Sie wirklich aufbrechen möchten.',
      hu: 'Spanyolországban a pincér ritkán hozza ki kérés nélkül a számlát, tiszteletben tartva a sobremesa nyugalmát – nyugodtan kérje, amikor készen áll.',
      ru: 'Официанты в Испании редко приносят счёт без просьбы, чтобы не прервать собремесу — попросите его, лишь когда действительно готовы уйти.',
      zh: '西班牙侍者极少在未受示意时主动递账单，以尊重“Sobremesa”的从容氛围；待真正准备离开时再温和示意结账即可。',
    },
    recommendedRecIds: ['ES-07', 'ES-08'],
  },
  {
    id: 'es-quiz-05-basque-pintxos',
    category: 'Basque Gastronomy',
    question: {
      en: 'When enjoying a classic evening pintxos crawl ("ir de pintxos") in San Sebastián’s Parte Vieja, how do locals dine best?',
      sr: 'Kako lokalci najbolje uživaju u večernjem obilasku pintxos barova u starom delu San Sebastijana?',
      es: 'En una clásica ruta de pintxos por la Parte Vieja de San Sebastián, ¿cuál es la forma más auténtica de disfrutarla?',
      de: 'Wie genießen Einheimische eine klassische abendliche Pintxos-Runde durch die Altstadt von San Sebastián am besten?',
      hu: 'Hogyan élvezik a helyiek leginkább az esti pintxos-kört San Sebastián óvárosában (Parte Vieja)?',
      ru: 'Как местные жители проводят классический вечерний маршрут по пинчос-барам в Старом городе Сан-Себастьяна?',
      zh: '在圣塞瓦斯蒂安老城区体验经典晚间“Pintxos”小食巡礼时，当地人最讲究怎样的节奏？',
    },
    options: {
      en: [
        'Order one signature warm pintxo from the kitchen and one glass of txakoli or Rioja, then move to the next bar',
        'Sit at one corner table and order twelve cold bites at once',
        'Wait until midnight before ordering any warm dish',
        'Take all pintxos to eat on the beach promenade',
      ],
      sr: [
        'Naručiti jedan topli specijalitet kuće iz kuhinje i čašu čakoilija ili Riohe, pa preći u sledeći bar',
        'Sesti za jedan sto i naručiti dvanaest hladnih zalogaja odjednom',
        'Čekati ponoć za bilo koje toplo jelo',
        'Poneti sve zalogaje i pojesti ih na šetalištu uz plažu',
      ],
      es: [
        'Pedir un pintxo caliente de especialidad recién hecho y una copa de txakoli o Rioja, y seguir al siguiente bar',
        'Sentarse en una sola mesa y pedir doce bocados fríos a la vez',
        'Esperar hasta medianoche para pedir platos calientes',
        'Llevar todos los pintxos para comerlos en el paseo marítimo',
      ],
      de: [
        'Einen frisch zubereiteten warmen Haus-Pintxo samt einem Glas Txakoli oder Rioja bestellen und weiterziehen',
        'An einem Tisch sitzen bleiben und zwölf kalte Häppchen auf einmal bestellen',
        'Erst nach Mitternacht warme Gerichte bestellen',
        'Alle Pintxos zum Mitnehmen an die Strandpromenade holen',
      ],
      hu: [
        'Egy frissen készült meleg házspecialitást és egy pohár txakolit vagy Rioját kérni, majd továbbállni a következő bárba',
        'Egyetlen asztalnál leülve egyszerre tizenkét hideg falatot rendelni',
        'Éjfélig várni minden meleg fogással',
        'Minden pintxót elvitelre kérni a tengerparti sétányra',
      ],
      ru: [
        'Заказать один фирменный горячий пинчо из кухни и бокал чаколи или Риохи — и перейти в следующий бар',
        'Сесть за один столик и сразу заказать двенадцать холодных закусок',
        'Ждать полуночи ради горячих блюд',
        'Забирать все пинчос с собой на набережную',
      ],
      zh: [
        '每家店只点一份厨房现做的招牌热小食配一杯查科利白葡萄酒或里奥哈，随后移步下一家',
        '坐在一张桌前一次性点齐十二道冷食',
        '必须等到午夜后才能点热菜',
        '将所有小食打包带到海滨步道享用',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Each historic bar in San Sebastián is famed for one or two hot chalkboard specialties—seared foie, spider-crab tartlet, or burnt Basque cheesecake—best savoured standing at the counter.',
      sr: 'Svaki legendarni bar u San Sebastijanu čuven je po jednom ili dva topla specijaliteta sa table, koji se najbolje degustiraju za šankom pre prelaska u sledeći lokal.',
      es: 'Cada bar histórico de Donostia brilla por una o dos especialidades calientes de pizarra, pensadas para disfrutarse de pie en la barra antes de cambiar de local.',
      de: 'Jede Traditionsbar in San Sebastián ist für ein bis zwei warme Spezialitäten von der Kreidetafel berühmt – am besten frisch am Tresen genossen.',
      hu: 'San Sebastián legendás bárjai egy-két frissen készülő meleg táblaspecialitásukról híresek, amelyeket a pultnál állva a legjobb megkóstolni.',
      ru: 'Каждый исторический бар Сан-Себастьяна славится одним-двумя горячими блюдами с меловой доски, которые лучше всего пробовать прямо у стойки.',
      zh: '圣塞瓦斯蒂安每家百年小酒馆都有一两道写在黑板上的现烹拿手绝活，站在吧台前趁热品尝最得其神韵。',
    },
    recommendedRecIds: ['ES-09', 'ES-10'],
  },
  {
    id: 'es-quiz-06-cordoba-mezquita',
    category: 'Architectural Heritage',
    question: {
      en: 'Inside Córdoba’s Mosque-Cathedral (Mezquita-Catedral), what iconic architectural feature creates its hypnotic sense of depth?',
      sr: 'Koji prepoznatljivi arhitektonski element u kordopskoj džamiji-katedrali (Mezquita) stvara njen hipnotički osećaj dubine?',
      es: 'En el interior de la Mezquita-Catedral de Córdoba, ¿qué rasgo arquitectónico crea su hipnótica sensación de profundidad?',
      de: 'Welches unverwechselbare architektonische Merkmal erzeugt im Inneren der Mezquita-Catedral von Córdoba ihre hypnotische Tiefenwirkung?',
      hu: 'Melyik jellegzetes építészeti megoldás kelti a córdobai Mezquita-Catedral belsejének lenyűgöző térhatását?',
      ru: 'Какая знаковая архитектурная деталь создаёт гипнотическую глубину внутри Мескиты-собора Кордовы?',
      zh: '在科尔多瓦清真寺-大教堂内部，是哪一标志性建筑构造营造出令人沉醉的无尽纵深感？',
    },
    options: {
      en: [
        'A forest of over 850 recycled marble and jasper columns crowned by double-tiered red-and-white horseshoe arches',
        'A circular glass oculus spanning sixty metres',
        'Twelve sunken reflection pools lining the nave',
        'Carved cedar ceilings imported from Lebanon without columns',
      ],
      sr: [
        'Šuma od preko 850 stubova od mermera i jaspisa sa dvospratnim crveno-belim potkovičastim lukovima',
        'Kružni stakleni okulus raspona šezdeset metara',
        'Dvanaest ukopanih bazena sa odrazima duž broda',
        'Rezbarena tavanica od kedrovine bez ijednog stuba',
      ],
      es: [
        'Un bosque de más de 850 columnas de mármol y jaspe coronadas por dobles arcos bicolores de herradura',
        'Un óculo circular de vidrio de sesenta metros',
        'Doce estanques hundidos a lo largo de la nave',
        'Techumbres de cedro sin ninguna columna interior',
      ],
      de: [
        'Ein Wald aus über 850 Marmor- und Jaspissäulen unter zweigeschossigen rot-weißen Hufeisenbögen',
        'Ein sechzig Meter weiter kreisrunder Glas-Oculus',
        'Zwölf versenkte Wasserbecken entlang des Kirchenschiffs',
        'Säulenfreie Zedernholzdecken aus dem Libanon',
      ],
      hu: [
        'Több mint 850 márvány- és jáspisoszlop erdeje kétszintes, vörös-fehér patkóívekkel koronázva',
        'Egy hatvan méter átmérőjű üvegkupola-nyílás',
        'Tizenkét süllyesztett tükörmedence a főhajó mentén',
        'Oszlopok nélküli, faragott cédrusfa mennyezet',
      ],
      ru: [
        'Лес из более чем 850 мраморных и яшмовых колонн под двухъярусными красно-белыми подковообразными арками',
        'Круглый стеклянный окулус диаметром шестьдесят метров',
        'Двенадцать углублённых зеркальных бассейнов вдоль нефа',
        'Резной кедровый потолок без единой колонны',
      ],
      zh: [
        '逾八百五十根大理石与碧玉圆柱之上层叠舒展的红白相间双层马蹄拱林',
        '跨度六十米的圆形玻璃天窗',
        '沿中殿排布的十二座下沉镜面水池',
        '无柱支撑的整片雪松木雕穹顶',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Umayyad architects stacked a second tier of alternating brick-and-limestone arches atop slender Roman and Visigothic shafts to raise the roof height while keeping light moving gracefully across the prayer hall.',
      sr: 'Omejadski graditelji podigli su drugi sprat crveno-belih lukova iznad antičkih i vizigotskih stubova kako bi povećali visinu dvorane i uneli meku igru svetlosti.',
      es: 'Los arquitectos omeyas superpusieron un segundo orden de arcos de ladrillo y piedra sobre fustes romanos y visigodos para elevar la altura y multiplicar la luz.',
      de: 'Umayyadische Baumeister setzten eine zweite Bogenreihe aus Ziegel und Kalkstein auf antike Säulen, um den Raum emporzuheben und das Licht sanft zu lenken.',
      hu: 'Az omajjád építészek római és vizigót oszlopokra emeltek kétszintes vörös-fehér ívsort, hogy megemeljék a teret és finoman vezessék a fényt.',
      ru: 'Зодчие Омейядов возвели второй ярус чередующихся кирпичных и каменных арок поверх античных колонн, подняв свод и наполнив зал мягким светом.',
      zh: '倭马亚建筑师在古罗马与西哥特石柱上方叠筑红砖白石双层拱券，既抬升了殿堂高度，又令光线在柱林间流转如诗。',
    },
    recommendedRecIds: ['ES-02', 'ES-11'],
  },
  {
    id: 'es-quiz-07-prado-velazquez',
    category: 'Madrid Art Heritage',
    question: {
      en: 'In Madrid’s Museo del Prado, which masterwork by Diego Velázquez places the painter himself at his easel watching the royal family—and you, the viewer?',
      sr: 'Koje remek-delo Dijega Velaskeza u madridskom muzeju Prado prikazuje samog slikara za štafelajem dok posmatra kraljevsku porodicu i posmatrača?',
      es: 'En el Museo del Prado de Madrid, ¿qué obra maestra de Diego Velázquez retrata al propio pintor frente a su caballete mirando a la familia real y al espectador?',
      de: 'Welches Meisterwerk von Diego Velázquez im Madrider Prado zeigt den Maler selbst an seiner Staffelei mit Blick auf die Königsfamilie und den Betrachter?',
      hu: 'Diego Velázquez melyik madridi Prado-beli főműve ábrázolja magát a festőt állványa mögött, amint a királyi családot és a nézőt figyeli?',
      ru: 'Какой шедевр Диего Веласкеса в мадридском музее Прадо изображает самого художника у мольберта, смотрящего на королевскую семью и зрителя?',
      zh: '在马德里普拉多博物馆，迭戈·委拉斯开兹的哪幅传世杰作将画家本人画在画架旁，同时凝视着王室成员与观画者？',
    },
    options: {
      en: ['Las Meninas (1656)', 'The Third of May 1808', 'The Garden of Earthly Delights', 'The Burial of the Count of Orgaz'],
      sr: ['Las Meninas (Mlade plemkinje, 1656)', 'Treći maj 1808.', 'Vrt zemaljskih uživanja', 'Sahrana grofa od Orgaza'],
      es: ['Las Meninas (1656)', 'El tres de mayo de 1808', 'El jardín de las delicias', 'El entierro del conde de Orgaz'],
      de: ['Las Meninas (1656)', 'Die Erschießung der Aufständischen', 'Der Garten der Lüste', 'Das Begräbnis des Grafen von Orgaz'],
      hu: ['Las Meninas (Udvarhölgyek, 1656)', '1808. május harmadika', 'A gyönyörök kertje', 'Orgaz gróf temetése'],
      ru: ['«Менины» (1656)', '«Третье мая 1808 года»', '«Сад земных наслаждений»', '«Погребение графа Оргаса»'],
      zh: ['《宫娥》（Las Meninas，1656）', '《1808年5月3日》', '《人间乐园》', '《奥尔加斯伯爵的葬礼》'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Painted inside the Royal Alcázar of Madrid, Las Meninas turns perspective inside out: King Philip IV and Queen Mariana appear only as reflections in a distant back-wall mirror.',
      sr: 'Naslikano u madridskom kraljevskom Alkazaru, delo Las Meninas preokreće perspektivu: kralj Filip IV i kraljica Marijana vide se jedino kao odraz u ogledalu u pozadini.',
      es: 'Pintado en el Real Alcázar de Madrid, Las Meninas invierte la perspectiva: los reyes Felipe IV y Mariana aparecen reflejados en un pequeño espejo al fondo.',
      de: 'Im Königlichen Alcázar gemalt, dreht Las Meninas die Perspektive um: König Philipp IV. und Königin Mariana erscheinen allein als Spiegelbild im Hintergrund.',
      hu: 'A madridi királyi palotában festett Las Meninas kifordítja a perspektívát: IV. Fülöp király és Mária Anna királyné csupán a hátsó fal tükrében jelenik meg.',
      ru: 'Написанные в мадридском Алькасаре «Менины» переворачивают перспективу: король Филипп IV и королева Марианна видны лишь в отражении зеркала на дальней стене.',
      zh: '创作于马德里王宫的《宫娥》巧妙翻转了透视关系：国王腓力四世与王后仅作为远方墙镜中的倒影现身画中。',
    },
    recommendedRecIds: ['ES-01', 'ES-03'],
  },
  {
    id: 'es-quiz-08-rioja-aging',
    category: 'Spanish Wine Heritage',
    question: {
      en: 'On a bottle of traditional red Rioja, what does the classification "Gran Reserva" signify?',
      sr: 'Šta na boci tradicionalnog crvenog vina iz Riohe označava klasifikacija „Gran Reserva“?',
      es: 'En una botella de vino tinto tradicional de Rioja, ¿qué garantiza la categoría «Gran Reserva»?',
      de: 'Wofür steht die Klassifikation „Gran Reserva“ auf einer Flasche traditionellen roten Rioja-Weins?',
      hu: 'Mit jelöl a „Gran Reserva” minősítés egy hagyományos vörös Rioja bor palackján?',
      ru: 'Что означает категория «Gran Reserva» на бутылке классического красного вина Риохи?',
      zh: '在传统里奥哈红葡萄酒酒标上，“Gran Reserva（特级珍藏）”代表着什么标准？',
    },
    options: {
      en: [
        'Produced only in exceptional vintages and aged at least five years across oak barrels and bottle before release',
        'Harvested exclusively from coastal Mediterranean vineyards',
        'Bottled within six months of harvest for crisp young fruit',
        'Fortified with grape spirit in coastal solera cellars',
      ],
      sr: [
        'Proizvedeno samo u izuzetnim godinama i odležalo najmanje pet godina u hrastovim buradima i boci',
        'Obrano isključivo u primorskim mediteranskim vinogradima',
        'Flaširano u roku od šest meseci od berbe kao mlado vino',
        'Pojačano vinskim destilatom u obalskim solera podrumima',
      ],
      es: [
        'Elaborado solo en añadas excepcionales con al menos cinco años de crianza entre barrica de roble y botella',
        'Cosechado exclusivamente en viñedos costeros mediterráneos',
        'Embotellado a los seis meses de la vendimia para conservar fruta joven',
        'Encabezado en bodegas costeras mediante sistema de soleras',
      ],
      de: [
        'Nur in herausragenden Jahrgängen erzeugt und mindestens fünf Jahre im Eichenfass und in der Flasche gereift',
        'Ausschließlich aus mediterranen Küstenweinbergen geerntet',
        'Binnen sechs Monaten nach der Lese jung abgefüllt',
        'In Küstenkellern nach dem Solera-Verfahren aufgespritet',
      ],
      hu: [
        'Csak kivételes évjáratokból készül, és legalább öt évig érlelik tölgyfahordóban és palackban forgalomba hozatal előtt',
        'Kizárólag mediterrán tengerparti dűlőkről szüretelik',
        'A szüret után hat hónapon belül frissen palackozzák',
        'Tengerparti solera pincékben erősített bor',
      ],
      ru: [
        'Создаётся только в выдающиеся урожаи и выдерживается минимум пять лет в дубовых бочках и бутылке',
        'Собирается исключительно на средиземноморских прибрежных виноградниках',
        'Разливается через шесть месяцев после сбора как молодое вино',
        'Крепится виноградным спиртом в прибрежных солерах',
      ],
      zh: [
        '仅在卓越年份酿造，上市前须经橡木桶与瓶中陈年总计至少五年',
        '仅采摘自地中海沿岸海滨葡萄园',
        '采收后六个月内即装瓶以保持清新果香',
        '在海滨索雷拉酒窖中以葡萄烈酒加烈陈酿',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Rioja’s historic Haro station quarter houses century-old bodegas where Gran Reserva Tempranillo rests patiently for two years in oak and at least three in bottle—yielding silky, cedar-scented elegance.',
      sr: 'U istorijskoj četvrti Haro u Riohi nalaze se stogodišnji podrumi gde Gran Reserva Tempranillo strpljivo odležava u hrastu i boci dok ne dobije svilenkastu punoću.',
      es: 'El histórico Barrio de la Estación de Haro alberga bodegas centenarias donde el Gran Reserva reposa pacientemente en roble y botella antes de salir al mercado.',
      de: 'Im historischen Bahnhofsviertel von Haro reift Gran Reserva Tempranillo geduldig zwei Jahre im Eichenfass und mindestens drei in der Flasche zu seidiger Eleganz.',
      hu: 'Haro történelmi borásznegyedében a Gran Reserva Tempranillo legalább két évet tölgyfahordóban és hármat palackban pihen, mielőtt a pohárba kerül.',
      ru: 'В историческом квартале Аро в Риохе вековые бодеги терпеливо выдерживают Gran Reserva не менее двух лет в дубе и трёх в бутылке.',
      zh: '里奥哈阿罗车站历史酒庄区的百年酒窖至今恪守传统，让特级珍藏丹魄在橡木桶中沉睡两年、瓶中再陈三年以上方才面世。',
    },
    recommendedRecIds: ['ES-10', 'ES-12'],
  },
];

// ============================================================================
// 2. SPAIN USEFUL TIPS (8 Curated Insider Field Briefings — 7 Languages)
// ============================================================================
export const SPAIN_USEFUL_TIPS: UsefulTip[] = [
  {
    id: 'es-tip-01',
    category: 'Culture',
    title: 'Spanish Meal Rhythm & Sobremesa',
    description:
      'Lunch is the main unhurried meal of the day (14:00–16:00), and proper dinner kitchens open at 20:30–21:00. Waiters rarely bring the bill until you ask—lingering over coffee is a cherished art called sobremesa.',
    equivalentPhrases: 'La cuenta, por favor · Sobremesa',
    translations: {
      sr: {
        title: 'Španski ritam obroka i sobremesa',
        description:
          'Ručak je glavni opušteni obrok dana (14:00–16:00), a prave večernje kuhinje otvaraju se u 20:30–21:00. Konobari retko donose račun dok ga ne zatražite — dug razgovor za stolom deo je kulture.',
      },
      es: {
        title: 'Ritmo gastronómico y la sobremesa',
        description:
          'El almuerzo es la comida principal del día (14:00–16:00) y las cocinas abren para cenar hacia las 20:30–21:00. El camarero rara vez trae la cuenta sin pedirla para respetar la sobremesa.',
      },
      de: {
        title: 'Spanischer Essensrhythmus & Sobremesa',
        description:
          'Das Mittagessen ist die ruhige Hauptmahlzeit (14:00–16:00 Uhr), gute Abendküchen öffnen erst um 20:30–21:00 Uhr. Die Rechnung kommt erst auf Wunsch – das entspannte Verweilen heißt Sobremesa.',
      },
      hu: {
        title: 'Spanyol étkezési ritmus és sobremesa',
        description:
          'Az ebéd a nap fő, ráérős étkezése (14:00–16:00), a vacsorakonyhák 20:30–21:00 körül nyitnak. A pincér csak kérésre hozza a számlát, tiszteletben tartva a sobremesa nyugalmát.',
      },
      ru: {
        title: 'Испанский ритм трапез и собремеса',
        description:
          'Обед — главная неспешная трапеза дня (14:00–16:00), а кухни на ужин открываются около 20:30–21:00. Счёт приносят только по просьбе, уважая традицию неспешной беседы за столом.',
      },
      zh: {
        title: '西班牙用餐节奏与餐后清谈（Sobremesa）',
        description:
          '午餐（14:00–16:00）是西班牙一天中最从容的正餐，优质晚餐厨房多在 20:30–21:00 后营业。侍者极少主动催结账，留白正是“Sobremesa”的待客礼仪。',
      },
    },
  },
  {
    id: 'es-tip-02',
    category: 'Transport',
    title: 'High-Speed Rail Across Regions (AVE / Iryo / Ouigo)',
    description:
      'Spain operates Europe’s largest high-speed rail network. Madrid connects to Seville, Córdoba, Valencia, Barcelona, and Málaga in 1.5–3 hours—arrive 20 minutes early for quick luggage screening.',
    translations: {
      sr: {
        title: 'Brzi vozovi između regija (AVE / Iryo / Ouigo)',
        description:
          'Španija ima najveću mrežu brzih vozova u Evropi. Madrid je povezan sa Seviljom, Kordobom, Valensijom, Barselonom i Malagom za 1,5–3 sata — stignite 20 minuta ranije zbog kontrole prtljaga.',
      },
      es: {
        title: 'Alta velocidad entre regiones (AVE / Iryo / Ouigo)',
        description:
          'España cuenta con la mayor red ferroviaria de alta velocidad de Europa. Madrid enlaza con Sevilla, Córdoba, Valencia, Barcelona y Málaga en 1,5–3 horas; llegue 20 minutos antes para el control.',
      },
      de: {
        title: 'Hochgeschwindigkeitszüge durch Spanien (AVE / Iryo)',
        description:
          'Spanien besitzt Europas größtes Hochgeschwindigkeitsnetz. Von Madrid erreichen Sie Sevilla, Córdoba, Valencia, Barcelona und Málaga in 1,5–3 Stunden – planen Sie 20 Minuten für die Gepäckkontrolle ein.',
      },
      hu: {
        title: 'Nagysebességű vasút régiók között (AVE / Iryo)',
        description:
          'Spanyolország Európa legnagyobb nagysebességű vasúthálózatával rendelkezik. Madridból Sevilla, Córdoba, Valencia és Barcelona 1,5–3 óra – érkezzen 20 perccel korábban a csomagellenőrzéshez.',
      },
      ru: {
        title: 'Скоростные поезда между регионами (AVE / Iryo)',
        description:
          'Испания располагает крупнейшей в Европе сетью скоростных поездов. Из Мадрида до Севильи, Кордовы, Валенсии и Барселоны — 1,5–3 часа; приходите за 20 минут на досмотр багажа.',
      },
      zh: {
        title: '跨区高铁网络（AVE / Iryo / Ouigo）',
        description:
          '西班牙拥有欧洲规模最大的高铁网，马德里至塞维利亚、科尔多瓦、瓦伦西亚与巴塞罗那仅需 1.5 至 3 小时；乘车前请预留 20 分钟用于快速行李安检。',
      },
    },
  },
  {
    id: 'es-tip-03',
    category: 'Planning',
    title: 'Timed-Entry Landmarks: Book Early',
    description:
      'Granada’s Alhambra Nasrid Palaces, Barcelona’s Sagrada Família, and Seville’s Real Alcázar cap daily capacity strictly. Reserve official timed entries weeks ahead—and always carry passport or EU ID for Alhambra entry.',
    translations: {
      sr: {
        title: 'Rezervacija termina za ključne spomenike',
        description:
          'Nasridske palate Alhambre, Sagrada Familija i kraljevski Alkazar u Sevilji imaju strogo ograničen dnevni broj posetilaca. Rezervišite zvanične karte nedeljama unapred i ponesite pasoš za Alhambru.',
      },
      es: {
        title: 'Monumentos con aforo regulado: reserve con antelación',
        description:
          'Los Palacios Nazaríes de la Alhambra, la Sagrada Família y el Real Alcázar tienen aforo estricto. Reserve entradas oficiales con semanas de antelación y lleve pasaporte o DNI a la Alhambra.',
      },
      de: {
        title: 'Zeitfenster-Tickets frühzeitig sichern',
        description:
          'Alhambra (Nasridenpaläste), Sagrada Família und Real Alcázar begrenzen die tägliche Besucherzahl streng. Buchen Sie offizielle Zeitfenster Wochen im Voraus und führen Sie für die Alhambra Ihren Ausweis mit.',
      },
      hu: {
        title: 'Időkapus műemlékek: foglaljon előre',
        description:
          'Az Alhambra Naszrida Palotái, a Sagrada Família és a sevillai Alcázar szigorú napi létszámlimittel működik. Foglaljon hetekkel előre, és az Alhambrához vigye magával útlevelét.',
      },
      ru: {
        title: 'Билеты по времени в главные памятники',
        description:
          'Дворцы Насридов в Альгамбре, Саграда Фамилия и севильский Алькасар строго ограничивают вход. Бронируйте официальные билеты за несколько недель и берите паспорт в Альгамбру.',
      },
      zh: {
        title: '限流地标务必提前预约时段票',
        description:
          '格拉纳达阿尔罕布拉宫纳斯里德宫殿、巴塞罗那圣家堂与塞维利亚王宫均实行严格分时限流，请提前数周于官网预订；进入阿尔罕布拉宫须随身携带护照原件核验。',
      },
    },
  },
  {
    id: 'es-tip-04',
    category: 'Dining',
    title: 'Tapas vs. Raciones & Bar Counter Etiquette',
    description:
      'In traditional tabernas, a "tapa" is an individual taste, a "media ración" serves two, and a "ración" is meant to share. Standing at the marble bar often costs less than terrace table service.',
    translations: {
      sr: {
        title: 'Tapas, raciones i bonton za šankom',
        description:
          'U tradicionalnim tabernama „tapa“ je mali zalogaj, „media ración“ porcija za dvoje, a „ración“ jelo za deljenje. Konzumacija za šankom često je povoljnija od stola na terasi.',
      },
      es: {
        title: 'Tapas, raciones y etiqueta de barra',
        description:
          'En tabernas clásicas, una tapa es un bocado individual, una media ración alcanza para dos y una ración se comparte. Tomarlo en la barra suele ser más económico que en la terraza.',
      },
      de: {
        title: 'Tapas, Raciones & Tresen-Etikette',
        description:
          'In klassischen Tabernas ist eine „Tapa“ eine kleine Kostprobe, „Media Ración“ reicht für zwei und „Ración“ zum Teilen. Am Tresen zahlt man oft etwas weniger als auf der Terrasse.',
      },
      hu: {
        title: 'Tapas, raciones és pultetikett',
        description:
          'A hagyományos tabernákban a „tapa” egy falat, a „media ración” két főnek szól, a „ración” pedig közös tál. A pultnál fogyasztva gyakran kedvezőbb az ár, mint a teraszon.',
      },
      ru: {
        title: 'Тапас, расьонес и этикет у барной стойки',
        description:
          'В классических табернах «тапа» — порция на одного, «медиа расьон» — на двоих, а «расьон» берут на компанию. У мраморной стойки счёт часто ниже, чем за столиком на террасе.',
      },
      zh: {
        title: 'Tapas、分享盘（Ración）与吧台礼仪',
        description:
          '在传统西班牙小酒馆中，“Tapa”为单人小份，“Media Ración”适合两人，“Ración”为共享大份；站在大理石吧台边点边吃通常比露天座位更地道且实惠。',
      },
    },
  },
  {
    id: 'es-tip-05',
    category: 'Culture',
    title: 'Regional Languages & Local Warmth',
    description:
      'Spanish (Castellano) is understood everywhere, yet greeting locals with "Bon dia" in Catalonia or Valencia, "Egun on" in the Basque Country, or "Boas" in Galicia immediately signals cultural respect.',
    equivalentPhrases: 'Buenos días · Bon dia · Egun on · Boas',
    translations: {
      sr: {
        title: 'Regionalni jezici i znak poštovanja',
        description:
          'Španski (kastiljanski) razume se svuda, ali pozdrav „Bon dia“ u Kataloniji i Valensiji, „Egun on“ u Baskiji ili „Boas“ u Galiciji odmah otvara osmeh i pokazuje kulturno poštovanje.',
      },
      es: {
        title: 'Lenguas cooficiales y cercanía local',
        description:
          'El castellano se entiende en todo el país, pero saludar con «Bon dia» en Cataluña o Valencia, «Egun on» en el País Vasco o «Boas» en Galicia siempre despierta simpatía.',
      },
      de: {
        title: 'Regionalsprachen & herzliche Begrüßung',
        description:
          'Spanisch versteht man überall, doch ein „Bon dia“ in Katalonien und Valencia, „Egun on“ im Baskenland oder „Boas“ in Galicien zeigt sofort echtes Kulturgespür.',
      },
      hu: {
        title: 'Regionális nyelvek és helyi udvariasság',
        description:
          'A spanyol mindenhol érthető, de a katalán „Bon dia”, a baszk „Egun on” vagy a galíciai „Boas” köszönés azonnal őszinte helyi mosolyt vált ki.',
      },
      ru: {
        title: 'Региональные языки и уважение к традициям',
        description:
          'Испанский понимают повсюду, но приветствие «Bon dia» в Каталонии, «Egun on» в Стране Басков или «Boas» в Галисии сразу располагает к себе местных жителей.',
      },
      zh: {
        title: '地区语言与地道问候',
        description:
          '西班牙语（卡斯蒂利亚语）全国通用，但在加泰罗尼亚与瓦伦西亚道一声“Bon dia”、在巴斯克说“Egun on”或在加利西亚说“Boas”，总能瞬间收获真挚笑意。',
      },
    },
  },
  {
    id: 'es-tip-06',
    category: 'Practical',
    title: 'Tipping, Water & Café Orders',
    description:
      'Service is included in Spanish restaurant prices: leaving loose change at cafés or 5–10% for attentive sit-down dining is warmly appreciated and never mandatory. Ask for "café con leche" in the morning or "cortado" after lunch.',
    translations: {
      sr: {
        title: 'Napojnice, voda i naručivanje kafe',
        description:
          'Usluga je uključena u cene: sitan kusur u kafiću ili 5–10% za pažljivu večeru lep je znak zahvalnosti, ali nije obavezan. Ujutru naručite „café con leche“, a posle ručka kratki „cortado“.',
      },
      es: {
        title: 'Propinas, agua y cultura del café',
        description:
          'El servicio está incluido: dejar unas monedas en cafés o un 5–10% tras una comida cuidada es un gesto apreciado, nunca obligatorio. Pida «café con leche» por la mañana o «cortado» tras comer.',
      },
      de: {
        title: 'Trinkgeld, Wasser & Kaffeekultur',
        description:
          'Der Service ist im Preis enthalten: kleines Wechselgeld im Café oder 5–10 % bei aufmerksamem Dinner sind willkommen, aber nie Pflicht. Morgens „Café con leche“, nachmittags „Cortado“.',
      },
      hu: {
        title: 'Borravaló, víz és kávérendelés',
        description:
          'A szerviz benne van az árakban: kávézókban apró, éttermi vacsoránál 5–10% szép gesztus, de nem kötelező. Reggel „café con leche”, ebéd után pedig egy rövid „cortado” illik.',
      },
      ru: {
        title: 'Чаевые, вода и кофейный этикет',
        description:
          'Обслуживание включено в счёт: оставить мелочь в кафе или 5–10% за внимательный ужин приятно, но не обязательно. Утром заказывают «кафе кон лече», а после обеда — «кортадо».',
      },
      zh: {
        title: '小费礼仪与地道咖啡点法',
        description:
          '西班牙餐费已含服务费：咖啡馆留少许零钱或正餐给 5–10% 均为善意心意而非强制。清晨常点“Café con leche”，午后餐毕则点一小杯浓缩加少许热奶的“Cortado”。',
      },
    },
  },
];

// ============================================================================
// 3. SPAIN DID YOU KNOW (6 Cultural Revelations — 7 Languages)
// ============================================================================
export const SPAIN_DID_YOU_KNOW: DidYouKnow[] = [
  {
    id: 'es-fact-01',
    fact: 'Spain holds 50 UNESCO World Heritage Sites—among the highest concentrations of protected architectural and natural heritage on Earth.',
    whyItMatters:
      'Within a single 2-hour high-speed rail radius of Madrid sit Toledo, Segovia, Ávila, Cuenca, and Córdoba—each preserving an intact century of European and Mediterranean history.',
    translations: {
      sr: {
        fact: 'Španija ima 50 lokaliteta pod zaštitom UNESCO-a — jednu od najvećih koncentracija svetske baštine na planeti.',
        whyItMatters:
          'Na samo dva sata brzim vozom od Madrida nalaze se Toledo, Segovija, Avila, Kuenka i Kordoba — svaki grad čuva čitavu epohu evropske i mediteranske istorije.',
      },
      es: {
        fact: 'España cuenta con 50 bienes declarados Patrimonio Mundial por la UNESCO, una de las mayores concentraciones del planeta.',
        whyItMatters:
          'A menos de dos horas en tren de alta velocidad desde Madrid se encuentran Toledo, Segovia, Ávila, Cuenca y Córdoba, cada una testigo intacto de siglos de historia.',
      },
      de: {
        fact: 'Spanien zählt 50 UNESCO-Welterbestätten – eine der weltweit höchsten Dichten an geschütztem Kultur- und Naturerbe.',
        whyItMatters:
          'Im Zwei-Stunden-Bahnradius um Madrid liegen Toledo, Segovia, Ávila, Cuenca und Córdoba – jede Stadt bewahrt eine eigene Epoche europäischer Geschichte.',
      },
      hu: {
        fact: 'Spanyolország 50 UNESCO Világörökségi helyszínnel büszkélkedhet, ami a világ egyik leggazdagabb örökségi koncentrációja.',
        whyItMatters:
          'Madridtól kétórás gyorsvonati távolságban fekszik Toledo, Segovia, Ávila, Cuenca és Córdoba – mindegyik egy-egy épen megőrzött történelmi korszak.',
      },
      ru: {
        fact: 'В Испании насчитывается 50 объектов Всемирного наследия ЮНЕСКО — одна из крупнейших концентраций в мире.',
        whyItMatters:
          'В пределах двух часов на скоростном поезде от Мадрида лежат Толедо, Сеговия, Авила, Куэнка и Кордова — живые памятники европейской и средиземноморской истории.',
      },
      zh: {
        fact: '西班牙拥有50处联合国教科文组织世界遗产，位居全球文化与自然遗产最密集的国家前列。',
        whyItMatters:
          '从马德里出发两小时高铁圈内，便串联起托莱多、塞哥维亚、阿维拉、昆卡与科尔多瓦，每一座古城都完整留存着欧洲与地中海文明的黄金印记。',
      },
    },
  },
  {
    id: 'es-fact-02',
    fact: 'Andalusia’s Jaén and Córdoba hills produce roughly 40% of the entire world’s olive oil, pressed from groves tended for over two millennia.',
    whyItMatters:
      'A tasting of early-harvest November Picual or Hojiblanca extra-virgin oil beside freshly baked country bread reveals peppery green aromatics rarely tasted outside Spain.',
    translations: {
      sr: {
        fact: 'Brda Haena i Kordobe u Andaluziji proizvode oko 40% svetskog maslinovog ulja iz maslinjaka starih preko dva milenijuma.',
        whyItMatters:
          'Degustacija ranog novembarskog hladno ceđenog ulja sorti Picual ili Hojiblanca uz topao domaći hleb otkriva sveže, pikantne note koje se retko sreću van Španije.',
      },
      es: {
        fact: 'Los olivares de Jaén y Córdoba en Andalucía producen cerca del 40% del aceite de oliva mundial en tierras cultivadas desde hace más de dos milenios.',
        whyItMatters:
          'Probar un aceite virgen extra de cosecha temprana de noviembre con pan de pueblo recién horneado desvela aromas verdes y frutados inolvidables.',
      },
      de: {
        fact: 'Die Hügel von Jaén und Córdoba in Andalusien erzeugen rund 40 % des weltweiten Olivenöls aus über zweitausend Jahre alten Anbaugebieten.',
        whyItMatters:
          'Eine Verkostung früh geernteter November-Öle der Sorten Picual oder Hojiblanca zu frischem Landbrot offenbart feine grüne Pfeffernoten.',
      },
      hu: {
        fact: 'Az andalúziai Jaén és Córdoba olajfaligetei adják a világ olívaolaj-termelésének mintegy 40%-át, több mint kétezer éves hagyománnyal.',
        whyItMatters:
          'A korai novemberi szüretű Picual vagy Hojiblanca extraszűz olaj friss parasztkenyérrel kóstolva egészen új, frissen vágott fűszeres aromákat tár fel.',
      },
      ru: {
        fact: 'Холмы Хаэна и Кордовы в Андалусии дают около 40% всего мирового оливкового масла из рощ, возделываемых более двух тысячелетий.',
        whyItMatters:
          'Дегустация раннего ноябрьского масла сортов Пикуаль и Охибланка со свежим деревенским хлебом открывает травянистую свежесть, редкую за пределами Испании.',
      },
      zh: {
        fact: '安达卢西亚的哈恩与科尔多瓦丘陵出产全球约四成橄榄油，这片橄榄林已被精心照料逾两千年。',
        whyItMatters:
          '在当地品尝11月初榨早采皮夸尔（Picual）特级初榨橄榄油配刚出炉的乡村面包，能体会到西班牙之外难得一遇的青草辛香。',
      },
    },
  },
  {
    id: 'es-fact-03',
    fact: 'Madrid’s Sobrino de Botín, founded in 1725, still roasts Castilian suckling pig and lamb in its original wood-fired brick oven.',
    whyItMatters:
      'Dining beside Plaza Mayor connects modern Madrid directly to Francisco Goya—who once worked nearby—and to three centuries of uninterrupted Castilian hearth cooking.',
    translations: {
      sr: {
        fact: 'Madridski restoran Sobrino de Botín, osnovan 1725. godine, i danas peče kastiljansku jagnjetinu u prvobitnoj peći na drva.',
        whyItMatters:
          'Večera tik uz Plaza Mayor spaja savremeni Madrid sa tri veka neprekidne kastiljanske kuhinje i vremenom Franciska Goje.',
      },
      es: {
        fact: 'Fundado en 1725 en Madrid, Sobrino de Botín sigue asando cochinillo y cordero castellano en su horno de leña original.',
        whyItMatters:
          'Cenar junto a la Plaza Mayor conecta directamente con tres siglos ininterrumpidos de cocina castellana a la lumbre.',
      },
      de: {
        fact: 'Das 1725 gegründete Madrider Lokal Sobrino de Botín röstet noch heute kastilisches Lamm im ursprünglichen Holzbackofen.',
        whyItMatters:
          'Ein Abendessen nahe der Plaza Mayor verbindet das moderne Madrid unmittelbar mit drei Jahrhunderten kastilischer Kochtradition.',
      },
      hu: {
        fact: 'Az 1725-ben alapított madridi Sobrino de Botín ma is eredeti fatüzelésű kemencéjében süti a kasztíliai bárányt.',
        whyItMatters:
          'A Plaza Mayor melletti vacsora három évszázad megszakítás nélküli kasztíliai konyhaművészetét idézi meg.',
      },
      ru: {
        fact: 'Основанный в 1725 году мадридский ресторан Sobrino de Botín до сих пор запекает кастильского ягнёнка в подлинной дровяной печи.',
        whyItMatters:
          'Ужин у Пласа-Майор напрямую соединяет современный Мадрид с тремя веками непрерывной кастильской кухни.',
      },
      zh: {
        fact: '始创于1725年的马德里波丁餐厅（Sobrino de Botín），至今仍在最初的柴火砖窑中烤制卡斯蒂利亚乳猪与羔羊。',
        whyItMatters:
          '在马约尔广场旁落座用餐，仿佛穿越三个世纪未曾熄灭的卡斯蒂利亚炉火，与戈雅时代的马德里隔空相望。',
      },
    },
  },
  {
    id: 'es-fact-04',
    fact: 'Every May, Córdoba’s residents open private flower-draped limestone courtyards for the UNESCO-listed Fiesta de los Patios.',
    whyItMatters:
      'Born from Roman and Andalusi bioclimatic architecture, whitewashed walls, terracotta pots, and a central trickle of water cool inner homes naturally even under southern summer sun.',
    translations: {
      sr: {
        fact: 'Svakog maja stanovnici Kordobe otvaraju svoja privatna cvetna dvorišta za UNESCO festival Fiesta de los Patios.',
        whyItMatters:
          'Nastala iz rimske i andaluzijske arhitekture, okrečena dvorišta sa saksijama i malom fontanom prirodno rashlađuju kuće čak i u vrelim južnim letima.',
      },
      es: {
        fact: 'Cada mayo los vecinos de Córdoba abren sus patios privados de cal y flores en la Fiesta de los Patios, patrimonio de la UNESCO.',
        whyItMatters:
          'Heredados de la arquitectura bioclimática romana y andalusí, el agua y las macetas refrescan el hogar de forma natural bajo el sol del sur.',
      },
      de: {
        fact: 'Jeden Mai öffnen Córdobas Bewohner ihre blühenden Innenhöfe zur UNESCO-geschützten Fiesta de los Patios.',
        whyItMatters:
          'Aus römischer und andalusischer Bauweise geboren, kühlen weiß getünchte Wände, Pflanzen und plätscherndes Wasser die Häuser ganz ohne Technik.',
      },
      hu: {
        fact: 'Minden májusban Córdoba lakói megnyitják virágokkal borított belső udvaraikat az UNESCO-védett Fiesta de los Patios ünnepén.',
        whyItMatters:
          'A római és andalúziai építészet örökségeként a meszelt falak, növények és csobogó kutak természetesen hűtik a házakat a nyári melegben.',
      },
      ru: {
        fact: 'Каждый май жители Кордовы открывают частные цветущие внутренние дворики на празднике Патио, включённом в список ЮНЕСКО.',
        whyItMatters:
          'Белёные стены, терракотовые горшки и тонкая струя фонтана — древняя биоклиматическая архитектура, естественно охлаждающая дома в летний зной.',
      },
      zh: {
        fact: '每年五月，科尔多瓦居民都会敞开鲜花垂瀑的私人庭院，迎来入选联合国非遗的庭院节（Fiesta de los Patios）。',
        whyItMatters:
          '承袭古罗马与安达卢斯生态建筑智慧，白墙、陶盆花木与院中细泉在南国烈日下依然能令宅院清凉宜人。',
      },
    },
  },
  {
    id: 'es-fact-05',
    fact: 'Across Spain, historic monasteries, medieval castles, and Renaissance palaces operate as state-preserved "Paradores" open to travellers.',
    whyItMatters:
      'Even without staying overnight, travellers can step inside a Parador cloister or dining room—like the former Renaissance pilgrim hospital in Santiago de Compostela—for coffee or lunch.',
    translations: {
      sr: {
        fact: 'Širom Španije istorijski manastiri, srednjovekovni zamkovi i renesansne palate očuvani su kao mreža „Paradores“ otvorena za putnike.',
        whyItMatters:
          'Čak i bez noćenja, putnici mogu svratiti na kafu ili ručak u klaustar Paradora, poput nekadašnje renesansne bolnice za hodočasnike u Santijagu de Komposteli.',
      },
      es: {
        fact: 'Por toda España, antiguos monasterios, castillos medievales y palacios renacentistas se conservan como Paradores abiertos al viajero.',
        whyItMatters:
          'Incluso sin alojarse, es posible entrar a tomar un café o almorzar en sus claustros históricos, como el Hostal dos Reis Católicos en Santiago.',
      },
      de: {
        fact: 'In ganz Spanien wurden historische Klöster, Burgen und Renaissancepaläste als staatliche „Paradores“ bewahrt und für Reisende geöffnet.',
        whyItMatters:
          'Auch ohne Übernachtung lassen sich ihre Kreuzgänge und Speisesäle – wie in Santiago de Compostela – für einen Kaffee oder ein ruhiges Mittagessen besuchen.',
      },
      hu: {
        fact: 'Spanyolország-szerte történelmi kolostorok, várak és reneszánsz paloták működnek államilag megőrzött „Paradores” fogadókként.',
        whyItMatters:
          'Szállásfoglalás nélkül is betérhetünk egy kávéra vagy ebédre lenyűgöző kerengőikbe, például Santiago de Compostelában.',
      },
      ru: {
        fact: 'По всей Испании старинные монастыри, средневековые замки и дворцы бережно сохранены как сеть «Парадоров», открытая для путешественников.',
        whyItMatters:
          'Даже не останавливаясь на ночь, можно зайти на кофе или обед в их исторические клуатры — например, в Сантьяго-де-Компостеле.',
      },
      zh: {
        fact: '西班牙全国各地将古修道院、中世纪城堡与文艺复兴宫殿悉心修缮为国营古堡酒店（Paradores），向公众敞开大门。',
        whyItMatters:
          '即便不在此下榻，旅人也可步入诸如圣地亚哥-德孔波斯特拉古朝圣医院的回廊，从容享用一杯咖啡或一顿午餐。',
      },
    },
  },
];

// ============================================================================
// 4. SPAIN SLANG & SOCIAL CODES (6 Authentic Terms — 7 Languages)
// ============================================================================
export const SPAIN_SLANG_TERMS: SlangTerm[] = [
  {
    id: 'sobremesa',
    word: 'Sobremesa',
    cyrillic: 'Sobremesa',
    phonetic: 'soh-breh-MEH-sah',
    meaning: {
      en: 'Unhurried conversation lingering at the table after a meal',
      sr: 'Opušten razgovor za stolom dugo nakon obroka',
      es: 'Charla sosegada alrededor de la mesa tras terminar de comer',
      de: 'Entspanntes Verweilen und Plaudern am Tisch nach dem Essen',
      hu: 'Ráérős beszélgetés az asztalnál étkezés után',
      ru: 'Неспешная беседа за столом после трапезы',
      zh: '餐毕围坐闲谈的惬意余韵',
    },
    nuance: {
      en: 'In Spain, the meal does not end when the plates are cleared—the finest stories, espresso, and camaraderie unfold during the unhurried hour that follows.',
      sr: 'U Španiji obrok se ne završava kada se sklone tanjiri — najlepši razgovori uz kafu i prijateljstvo tek tada počinju.',
      es: 'En España la comida no concluye al retirar los platos: las mejores historias y la cercanía florecen en la hora tranquila que sigue.',
      de: 'In Spanien endet das Essen nicht mit dem letzten Gang – die schönsten Gespräche entstehen erst in der ruhigen Stunde danach.',
      hu: 'Spanyolországban az étkezés nem ér véget a tányérok elvitelével – a legjobb beszélgetések utána, kávé mellett bontakoznak ki.',
      ru: 'В Испании трапеза не заканчивается с последним блюдом — самые тёплые беседы и шутки рождаются в неспешный час после неё.',
      zh: '在西班牙，撤盘并不意味着聚会结束——最动人的故事、咖啡香气与挚友畅谈，恰在饭后从容流淌的一小时里展开。',
    },
    etiquetteTips: {
      en: 'Never expect the waiter to drop the bill unasked; politely ask "La cuenta, por favor" when you are ready.',
      sr: 'Ne očekujte da konobar sam donese račun — zatražite ga uz „La cuenta, por favor“ tek kada ste spremni da krenete.',
      es: 'No espere que traigan la cuenta sin pedirla; solicítela con naturalidad cuando decida levantarse.',
      de: 'Warten Sie nicht auf eine unaufgeforderte Rechnung – bitten Sie freundlich um „La cuenta, por favor“, sobald Sie aufbrechen möchten.',
      hu: 'Ne várja, hogy a pincér kérés nélkül hozza a számlát; nyugodtan kérje a „La cuenta, por favor” fordulattal.',
      ru: 'Не ждите, что счёт принесут сами: спокойно попросите «La cuenta, por favor», когда будете готовы уйти.',
      zh: '侍者不会主动催单，请待尽兴准备起身时再温和示意“La cuenta, por favor”。',
    },
    example: {
      en: 'La sobremesa en Sevilla se alargó hasta el atardecer. (Our post-lunch conversation in Seville lingered until dusk.)',
      sr: 'La sobremesa en Sevilla se alargó hasta el atardecer. (Naš razgovor posle ručka u Sevilji potrajao je do sumraka.)',
      es: 'La sobremesa en Sevilla se alargó hasta el atardecer.',
      de: 'La sobremesa en Sevilla se alargó hasta el atardecer. (Unser Gespräch nach dem Mittagessen dauerte bis zur Dämmerung.)',
      hu: 'La sobremesa en Sevilla se alargó hasta el atardecer. (A sevillai ebéd utáni beszélgetés alkonyatig elnyúlt.)',
      ru: 'La sobremesa en Sevilla se alargó hasta el atardecer. (Наша беседа после обеда в Севилье затянулась до заката.)',
      zh: 'La sobremesa en Sevilla se alargó hasta el atardecer.（我们在塞维利亚的餐后清谈一直延续到黄昏。）',
    },
  },
  {
    id: 'paseo',
    word: 'Paseo',
    cyrillic: 'Paseo',
    phonetic: 'pah-SEH-oh',
    meaning: {
      en: 'Unhurried evening stroll through plazas and boulevards',
      sr: 'Opuštena večernja šetnja trgovima i bulevarima',
      es: 'Paseo vespertino sin prisa por plazas y alamedas',
      de: 'Gemächlicher Abendspaziergang über Plätze und Alleen',
      hu: 'Ráérős esti séta a tereken és fasorokon',
      ru: 'Неспешная вечерняя прогулка по площадям и бульварам',
      zh: '黄昏时分漫步广场与林荫道的优雅日常',
    },
    nuance: {
      en: 'As afternoon light softens into gold, generations of Spaniards dress neatly and step outside simply to see neighbours, breathe cool air, and let the city come alive.',
      sr: 'Kada popodnevna vrućina popusti u zlatnom svetlu, sve generacije izlaze na trgove jednostavno da udahnu svež vazduh i osete puls grada.',
      es: 'Al caer la tarde y suavizarse la luz, todas las generaciones salen a caminar por plazas y paseos para encontrarse y disfrutar de la ciudad.',
      de: 'Wenn die Nachmittagshitze weicht, treten alle Generationen gepflegt auf Plätze und Promenaden hinaus, um Nachbarn zu begrüßen und die Abendluft zu genießen.',
      hu: 'Ahogy a délutáni meleg enyhül, minden generáció kisétál a terekre és sétányokra, hogy megélje a város esti lüktetését.',
      ru: 'Когда дневной зной сменяется золотым светом, все поколения выходят на площади просто подышать прохладой и увидеть знакомых.',
      zh: '午后热浪退去、光线转为金黄时，老少居民皆会衣着整洁走出家门，在广场与大道上互致问候、感受城市苏醒。',
    },
    etiquetteTips: {
      en: 'Join the paseo between 19:30 and 21:00 before dinner—walk unhurriedly and pause at a plaza terrace for a vermut or sparkling water.',
      sr: 'Pridružite se šetnji između 19:30 i 21:00 pre večere i zastanite na terasi trga uz čašu vermuta.',
      es: 'Súmese al paseo entre las 19:30 y las 21:00 antes de cenar y haga una pausa para un vermut en una plaza.',
      de: 'Schließen Sie sich zwischen 19:30 und 21:00 Uhr dem Paseo an und gönnen Sie sich auf einer Plaza einen Vermut.',
      hu: 'Csatlakozzon a sétához vacsora előtt 19:30 és 21:00 között, és álljon meg egy pohár vermutra egy hangulatos téren.',
      ru: 'Присоединяйтесь к пасео между 19:30 и 21:00 до ужина, сделав паузу на бокал вермута на площади.',
      zh: '晚餐前 19:30 至 21:00 最适合融入这场晚间漫步，不妨在广场露天座点一杯苦艾酒（Vermut）小憩。',
    },
    example: {
      en: 'Vamos a dar un paseo por el casco antiguo. (Let’s take an evening stroll through the old quarter.)',
      sr: 'Vamos a dar un paseo por el casco antiguo. (Hajdemo u večernju šetnju starim gradom.)',
      es: 'Vamos a dar un paseo por el casco antiguo.',
      de: 'Vamos a dar un paseo por el casco antiguo. (Gehen wir auf einen Abendspaziergang durch die Altstadt.)',
      hu: 'Vamos a dar un paseo por el casco antiguo. (Sétáljunk egyet az óvárosban.)',
      ru: 'Vamos a dar un paseo por el casco antiguo. (Прогуляемся вечером по старому кварталу.)',
      zh: 'Vamos a dar un paseo por el casco antiguo.（我们去老城区悠闲漫步吧。）',
    },
  },
  {
    id: 'tapear',
    word: 'Tapear',
    cyrillic: 'Tapear',
    phonetic: 'tah-peh-AR',
    meaning: {
      en: 'To move from taberna to taberna savouring small regional plates',
      sr: 'Obilazak više taberni uz male regionalne specijalitete',
      es: 'Ir de bar en bar saboreando tapas y especialidades locales',
      de: 'Von Taberna zu Taberna ziehen und kleine Spezialitäten kosten',
      hu: 'Tabernáról tabernára járva helyi kis fogásokat kóstolni',
      ru: 'Переходить из таберны в таберну, пробуя местные закуски',
      zh: '辗转多家小酒馆品鉴地道小食的饮食艺术',
    },
    nuance: {
      en: 'A verb rather than a menu category: tapear turns dinner into a sociable walk through a neighbourhood, tasting each bar’s single finest dish.',
      sr: 'Glagol, a ne samo jelo: tapear pretvara večeru u društvenu šetnju kvartom, gde u svakom lokalu probate njegov najbolji specijalitet.',
      es: 'Más que un plato, es un verbo que convierte la cena en un recorrido cercano por el barrio probando la especialidad de cada casa.',
      de: 'Ein Verb statt bloßer Speisekarte: Tapear macht das Abendessen zu einem geselligen Streifzug von Spezialität zu Spezialität.',
      hu: 'Ige, nem csupán fogás: a tapear közösségi városi sétává varázsolja a vacsorát, minden helyen a ház legjobb falatját kóstolva.',
      ru: 'Это не блюдо, а глагол: «тапеар» превращает ужин в прогулку по кварталу с дегустацией главного специалитета каждого бара.',
      zh: '在西班牙语中它是一个动词：让晚餐化作穿行街巷的社交漫游，在每家小店只尝其最引以为傲的那一道招牌菜。',
    },
    etiquetteTips: {
      en: 'Order one drink and one signature dish per stop; pay calmly at the end before strolling to the next street.',
      sr: 'Naručite jedno piće i jedan specijalitet kuće po lokalu, pa nastavite u sledeću ulicu.',
      es: 'Pida una bebida y la especialidad de la barra en cada parada antes de continuar hacia la siguiente calle.',
      de: 'Bestellen Sie ein Getränk und die jeweilige Hausspezialität pro Station, bevor Sie entspannt weiterziehen.',
      hu: 'Minden megállónál kérjen egy italt és egy házspecialitást, majd sétáljon tovább a következő utcába.',
      ru: 'Заказывайте по одному напитку и одному фирменному блюду в каждом баре, затем спокойно переходите к следующему.',
      zh: '每站只点一杯酒与一道镇店小食，从容买单后再信步前往下一条街巷。',
    },
    example: {
      en: 'Esta noche vamos a tapear por La Latina. (Tonight we’re going for tapas through La Latina.)',
      sr: 'Esta noche vamos a tapear por La Latina. (Večeras idemo na tapase kroz kvart La Latina.)',
      es: 'Esta noche vamos a tapear por La Latina.',
      de: 'Esta noche vamos a tapear por La Latina. (Heute Abend ziehen wir durch La Latina zum Tapear.)',
      hu: 'Esta noche vamos a tapear por La Latina. (Ma este tapas-körútra indulunk La Latinában.)',
      ru: 'Esta noche vamos a tapear por La Latina. (Сегодня вечером идём на тапас-прогулку по Ла-Латине.)',
      zh: 'Esta noche vamos a tapear por La Latina.（今晚我们去拉拉蒂纳区巡游品尝 Tapas。）',
    },
  },
  {
    id: 'duende',
    word: 'Duende',
    cyrillic: 'Duende',
    phonetic: 'DWEN-deh',
    meaning: {
      en: 'Heightened artistic soul, authenticity, and emotional electricity',
      sr: 'Duboka umetnička duša i autentičan emotivni naboj',
      es: 'Encanto misterioso, alma artística y emoción profunda',
      de: 'Tiefe künstlerische Seele und unverfälschte Ausstrahlung',
      hu: 'Mély művészi lélek és megfoghatatlan kisugárzás',
      ru: 'Глубокая творческая душа и подлинное вдохновение',
      zh: '直击心灵的艺术神韵与真挚灵魂',
    },
    nuance: {
      en: 'Immortalized by poet Federico García Lorca in Granada, duende describes the goosebump-inducing truth of an authentic flamenco tablao, a twilight courtyard, or a master artisan at work.',
      sr: 'Ovekovečen u stihovima Federika Garsije Lorke u Granadi, duende opisuje trenutak iskrene umetničke snage u flamenku, muzici ili zanatu.',
      es: 'Inmortalizado por Federico García Lorca en Granada, el duende nombra esa emoción irrepetible de un cantaor, un patio al atardecer o un oficio verdadero.',
      de: 'Von Federico García Lorca in Granada unsterblich beschrieben, benennt Duende jenen echten Gänsehautmoment in Flamenco, Musik oder Handwerk.',
      hu: 'Federico García Lorca által halhatatlanná tett kifejezés, amely a valódi flamenco vagy művészi pillanat megismételhetetlen erejét jelöli.',
      ru: 'Воспетый Федерико Гарсией Лоркой в Гранаде, дуэнде — это подлинная эмоциональная сила настоящего фламенко, музыки или ремесла.',
      zh: '经格拉纳达诗人洛尔迦笔墨传世，“Duende”形容正宗弗拉门戈酒馆、暮色庭院或匠人专注瞬间迸发出的令人动容的灵魂共鸣。',
    },
    etiquetteTips: {
      en: 'In an intimate flamenco peña, stay quiet during songs—a heartfelt, restrained "¡Olé!" belongs only at the end of a musical phrase.',
      sr: 'U intimnoj flamenko penji slušajte u tišini — iskreno „¡Olé!“ izgovara se tek na kraju muzičke fraze.',
      es: 'En una peña flamenca íntima escuche en silencio; un «¡Olé!» sincero se reserva para el cierre de un tercio.',
      de: 'Bleiben Sie in einer kleinen Flamenco-Peña still während des Gesangs – ein echtes „¡Olé!“ gehört ans Ende einer musikalischen Phrase.',
      hu: 'Egy meghitt flamenco peñában csendben figyeljen; az őszinte „¡Olé!” csak egy zenei frázis végén hangzik fel.',
      ru: 'В камерной пенье фламенко слушайте в тишине: искреннее «¡Olé!» уместно лишь в конце музыкальной фразы.',
      zh: '在私密弗拉门戈乐社欣赏时请保持静默，发自肺腑的“¡Olé!”仅在乐句落音瞬间轻声致意。',
    },
    example: {
      en: 'Ese guitarrista tiene mucho duende. (That guitarist plays with extraordinary soul.)',
      sr: 'Ese guitarrista tiene mucho duende. (Taj gitarista svira sa izuzetnom dušom.)',
      es: 'Ese guitarrista tiene mucho duende.',
      de: 'Ese guitarrista tiene mucho duende. (Dieser Gitarrist spielt mit außergewöhnlicher Seele.)',
      hu: 'Ese guitarrista tiene mucho duende. (Ez a gitáros rendkívüli lélekkel játszik.)',
      ru: 'Ese guitarrista tiene mucho duende. (Этот гитарист играет с поразительной душой.)',
      zh: 'Ese guitarrista tiene mucho duende.（这位吉他手的演奏极具灵魂感染力。）',
    },
  },
  {
    id: 'tertulia',
    word: 'Tertulia',
    cyrillic: 'Tertulia',
    phonetic: 'tehr-TOO-lyah',
    meaning: {
      en: 'Literary or social gathering over coffee in a historic café',
      sr: 'Književno ili prijateljsko okupljanje za stolom istorijskog kafea',
      es: 'Reunión habitual de conversación literaria o cultural en un café',
      de: 'Kulturelle oder literarische Gesprächsrunde im Traditionskaffeehaus',
      hu: 'Irodalmi vagy baráti beszélgetőkör egy történelmi kávéházban',
      ru: 'Литературная или дружеская беседа в историческом кафе',
      zh: '历史咖啡馆里的文学艺术沙龙雅集',
    },
    nuance: {
      en: 'From Madrid’s Café Gijón to Barcelona’s Els Quatre Gats, Spanish intellectual and artistic life flourished in lively, unhurried café circles debating books, architecture, and travel.',
      sr: 'Od madridskog Café Gijón do barselonskog Els Quatre Gats, španski kulturni život cvetao je u živim kafanskim razgovorima o umetnosti i putovanjima.',
      es: 'Desde el Café Gijón en Madrid hasta Els Quatre Gats en Barcelona, la vida cultural española floreció en estas mesas de diálogo vivo.',
      de: 'Vom Madrider Café Gijón bis zu Barcelonas Els Quatre Gats prägten lebhafte Kaffeehausrunden das geistige Leben Spaniens.',
      hu: 'A madridi Café Gijóntól a barcelonai Els Quatre Gatsig a spanyol szellemi élet e kávéházi beszélgetőkörökben virágzott.',
      ru: 'От мадридского Café Gijón до барселонского Els Quatre Gats культурная жизнь Испании расцветала за такими кофейными столами.',
      zh: '从马德里的希洪咖啡馆到巴塞罗那的四只猫咖啡馆，西班牙百年文艺思潮皆在这些不紧不慢的咖啡桌雅集中孕育而生。',
    },
    etiquetteTips: {
      en: 'Linger over a single espresso or glass of sherry in a classic marble café without feeling pressured to vacate your table.',
      sr: 'Slobodno uživajte u jednoj kafi ili čaši šerija u klasičnom kafeu bez osećaja da morate požuriti.',
      es: 'Disfrute sin prisa de un café o una copa de jerez en un café clásico: conversar con calma es parte del lugar.',
      de: 'Genießen Sie in Ruhe einen Espresso oder ein Glas Sherry im Traditionskaffeehaus – Verweilen ist ausdrücklich Teil der Kultur.',
      hu: 'Nyugodtan időzzön el egy kávé vagy egy pohár sherry mellett a klasszikus kávéházakban, senki nem sürgeti.',
      ru: 'Спокойно проведите время за чашкой эспрессо или бокалом хереса в классическом кафе — здесь никто не торопит гостей.',
      zh: '在经典大理石老咖啡馆点一杯浓缩咖啡或雪莉酒从容阅读交谈即可，无人会催促离席。',
    },
    example: {
      en: 'Nos vemos en la tertulia del Café Gijón. (See you at the gathering at Café Gijón.)',
      sr: 'Nos vemos en la tertulia del Café Gijón. (Vidimo se na druženju u Café Gijón.)',
      es: 'Nos vemos en la tertulia del Café Gijón.',
      de: 'Nos vemos en la tertulia del Café Gijón. (Wir sehen uns bei der Gesprächsrunde im Café Gijón.)',
      hu: 'Nos vemos en la tertulia del Café Gijón. (Találkozunk a Café Gijón beszélgetőkörén.)',
      ru: 'Nos vemos en la tertulia del Café Gijón. (Увидимся на беседе в Café Gijón.)',
      zh: 'Nos vemos en la tertulia del Café Gijón.（我们在希洪咖啡馆的雅集见。）',
    },
  },
  {
    id: 'salud',
    word: '¡Salud!',
    cyrillic: '¡Salud!',
    phonetic: 'sah-LOOD',
    meaning: {
      en: 'Cheers! / To good health',
      sr: 'Živeli! / U zdravlje',
      es: '¡Salud! (Brindis de buenos deseos)',
      de: 'Zum Wohl! / Auf die Gesundheit',
      hu: 'Egészségére!',
      ru: 'За здоровье! (Тост)',
      zh: '干杯！（祝健康）',
    },
    nuance: {
      en: 'The universal warm toast raised over chilled Jerez fino, crisp Albariño, cava, or Rioja across every region of Spain.',
      sr: 'Univerzalan topao pozdrav uz čašu rashlađenog šerija, svežeg albarinja, kave ili crvene Riohe širom Španije.',
      es: 'El brindis cálido y universal al alzar una copa de fino de Jerez, albariño, cava o Rioja en cualquier rincón de España.',
      de: 'Der herzliche Trinkspruch in ganz Spanien – ob bei gekühltem Jerez-Fino, frischem Albariño, Cava oder gereiftem Rioja.',
      hu: 'Spanyolország-szerte használt szívélyes koccintás hideg sherry, friss albariño, cava vagy érlelt Rioja mellett.',
      ru: 'Универсальный тёплый тост по всей Испании — с бокалом охлаждённого хереса, альбариньо, кавы или выдержанной Риохи.',
      zh: '举起冰镇赫雷斯干型雪莉、阿尔巴利诺白葡萄酒、卡瓦起泡酒或里奥哈红酒时，西班牙全境通用的温情祝酒词。',
    },
    etiquetteTips: {
      en: 'Make brief eye contact as glasses clink, and avoid toasting with plain water—a lighthearted local superstition.',
      sr: 'Pogledajte sagovornika u oči dok se kucate i izbegavajte nazdravljanje običnom vodom po starom lokalnom običaju.',
      es: 'Mire a los ojos al chocar las copas y evite brindar con agua, siguiendo la tradición amistosa local.',
      de: 'Schauen Sie beim Anstoßen kurz in die Augen und vermeiden Sie nach alter Tradition das Anstoßen mit purem Wasser.',
      hu: 'Koccintáskor nézzen a másik szemébe, és a helyi szokás szerint ne sima vízzel koccintson.',
      ru: 'При звоне бокалов смотрите в глаза собеседнику и, по доброй местной примете, не чокайтесь обычной водой.',
      zh: '碰杯时礼貌凝视对方双眸；依当地趣俗，切忌以白开水举杯祝酒。',
    },
    example: {
      en: '¡Salud y buen viaje! (Cheers and safe travels!)',
      sr: '¡Salud y buen viaje! (Živeli i srećan put!)',
      es: '¡Salud y buen viaje!',
      de: '¡Salud y buen viaje! (Zum Wohl und eine gute Reise!)',
      hu: '¡Salud y buen viaje! (Egészségére és jó utat!)',
      ru: '¡Salud y buen viaje! (За здоровье и доброго пути!)',
      zh: '¡Salud y buen viaje!（干杯，祝旅途顺遂！）',
    },
  },
];

// ============================================================================
// 5. SPAIN SEASONAL CALENDAR (12 Monthly Cards — 7 Languages)
// ============================================================================
export const SPAIN_SEASONAL_TIPS: SpainMonthlyCalendarCard[] = [
  {
    id: 'es-january',
    monthIndex: 0,
    setting: 'indoor',
    title: 'JANUARY 2027',
    subtitle: 'THREE KINGS & QUIET MUSEUMS',
    image: studioHeroSpain,
    highlights: [
      { label: 'Cabalgata de Reyes (Jan 5)' },
      { label: 'Prado & Thyssen Uncrowded Galleries' },
      { label: 'San Sebastián Tamborrada (Jan 20)' },
      { label: 'Winter Cocido & Rioja Cellars' },
    ],
    mood: 'Crisp winter skies, quiet masterpieces in Madrid, and hearth-warmed Castilian dining',
    translations: {
      sr: { title: 'JANUAR 2027', subtitle: 'SVETA TRI KRALJA I TIHI MUZEJI', mood: 'Vedri zimski dani, mirne galerije Madrida i topli kastiljanski podrumi' },
      es: { title: 'ENERO 2027', subtitle: 'REYES MAGOS Y MUSEOS EN CALMA', mood: 'Cielos nítidos de invierno, grandes museos sin colas y cocina de puchero' },
      de: { title: 'JANUAR 2027', subtitle: 'DREI KÖNIGE & RUHIGE MUSEEN', mood: 'Klare Wintertage, ruhige Meisterwerke in Madrid und warme Rioja-Keller' },
      hu: { title: '2027. JANUÁR', subtitle: 'HÁROMKIRÁLYOK ÉS CSENDES MÚZEUMOK', mood: 'Tiszta téli égbolt, nyugodt madridi galériák és melengető borospincék' },
      ru: { title: 'ЯНВАРЬ 2027', subtitle: 'ТРИ КОРОЛЯ И ТИХИЕ МУЗЕИ', mood: 'Ясное зимнее небо, спокойные залы Прадо и уютные погреба Риохи' },
      zh: { title: '2027年1月', subtitle: '三王节与静谧博物馆季', mood: '晴朗冬日蓝天、从容欣赏马德里艺术大师杰作与温暖酒窖盛宴' },
    },
  },
  {
    id: 'es-february',
    monthIndex: 1,
    setting: 'indoor_coastal',
    title: 'FEBRUARY 2027',
    subtitle: 'ALMOND BLOSSOMS & CÁDIZ CARNIVAL',
    image: studioHeroSpain,
    highlights: [
      { label: 'Mallorca & Andalusia Almond Blossoms' },
      { label: 'Carnaval de Cádiz Wit & Choirs' },
      { label: 'Jerez Flamenco Festival' },
      { label: 'Warm Canary Island Terraces' },
    ],
    mood: 'Early Mediterranean blossoms, soulful Andalusian music, and mild southern sunlight',
    translations: {
      sr: { title: 'FEBRUAR 2027', subtitle: 'CVETANJE BADEMA I KARNEVAL U KADIZU', mood: 'Prvi mediteranski cvetovi, flamenko u Herezu i blago južno sunce' },
      es: { title: 'FEBRERO 2027', subtitle: 'ALMENDROS EN FLOR Y CARNAVAL DE CÁDIZ', mood: 'Almendros floridos en el sur, Festival de Jerez y luz tibia mediterránea' },
      de: { title: 'FEBRUAR 2027', subtitle: 'MANDELBLÜTE & KARNEVAL IN CÁDIZ', mood: 'Frühe Mandelblüte, Flamenco in Jerez und milde Wintersonne im Süden' },
      hu: { title: '2027. FEBRUÁR', subtitle: 'MANDULAVIRÁGZÁS ÉS CÁDIZI KARNEVÁL', mood: 'Korai mediterrán virágzás, jerezi flamenco és enyhe déli napsütés' },
      ru: { title: 'ФЕВРАЛЬ 2027', subtitle: 'ЦВЕТЕНИЕ МИНДАЛЯ И КАРНАВАЛ В КАДИСЕ', mood: 'Первые цветы миндаля, фестиваль фламенко в Хересе и мягкое южное солнце' },
      zh: { title: '2027年2月', subtitle: '杏花初绽与加的斯狂欢节', mood: '地中海早春杏花、赫雷斯弗拉门戈艺术节与和煦南国暖阳' },
    },
  },
  {
    id: 'es-march',
    monthIndex: 2,
    setting: 'indoor_coastal',
    title: 'MARCH 2027',
    subtitle: 'LAS FALLAS & SPRING ORANGE GROVES',
    image: studioHeroSpain,
    highlights: [
      { label: 'Las Fallas in Valencia (Mar 15–19)' },
      { label: 'Orange Blossom Scent in Seville' },
      { label: 'Toledo & Segovia Crisp Hilltop Walks' },
      { label: 'Basque Cider House Season (Txotx)' },
    ],
    mood: 'Fragrant azahar orange blossom, Valencian artistry, and lively spring terraces',
    translations: {
      sr: { title: 'MART 2027', subtitle: 'LAS FALLAS I PROLEĆNI VOĆNJACI', mood: 'Miris cveta pomorandže u Sevilji, umetnost Valensije i prolećne terase' },
      es: { title: 'MARZO 2027', subtitle: 'LAS FALLAS Y AZAHAR EN PRIMAVERA', mood: 'Aroma de azahar en Sevilla, arte fallero en Valencia y sidrerías vascas' },
      de: { title: 'MÄRZ 2027', subtitle: 'LAS FALLAS & ORANGENBLÜTENDUFT', mood: 'Duftende Orangenblüten in Sevilla, Kunst in Valencia und baskische Apfelweinhäuser' },
      hu: { title: '2027. MÁRCIUS', subtitle: 'LAS FALLAS ÉS NARANCSVIRÁGZÁS', mood: 'Illatos narancsvirág Sevillában, valenciai tűzművészet és tavaszi teraszok' },
      ru: { title: 'МАРТ 2027', subtitle: 'ЛАС-ФАЛЬЯС И ЦВЕТЕНИЕ АПЕЛЬСИНОВ', mood: 'Аромат флёрдоранжа в Севилье, искусство Валенсии и весенние террасы' },
      zh: { title: '2027年3月', subtitle: '瓦伦西亚法雅节与橙花春韵', mood: '塞维利亚街头橙花清香、瓦伦西亚艺术盛典与巴斯克苹果酒庄季' },
    },
  },
  {
    id: 'es-april',
    monthIndex: 3,
    setting: 'indoor_coastal',
    title: 'APRIL 2027',
    subtitle: 'SEMANA SANTA & SANT JORDI ROSES',
    image: studioHeroSpain,
    highlights: [
      { label: 'Semana Santa Processions Across Spain' },
      { label: 'Feria de Abril in Seville' },
      { label: 'Sant Jordi Books & Roses in Barcelona (Apr 23)' },
      { label: 'Alhambra Gardens in Full Spring Bloom' },
    ],
    mood: 'Candlelit heritage processions, books and roses in Barcelona, and ideal sightseeing warmth',
    translations: {
      sr: { title: 'APRIL 2027', subtitle: 'STRASNA NEDELJA I RUŽE SANT ĐORDIJA', mood: 'Istorijske procesije, knjige i ruže u Barseloni i idealna prolećna klima' },
      es: { title: 'ABRIL 2027', subtitle: 'SEMANA SANTA Y ROSAS DE SANT JORDI', mood: 'Procesiones históricas, libros y rosas en Barcelona y primavera ideal' },
      de: { title: 'APRIL 2027', subtitle: 'SEMANA SANTA & SANT-JORDI-ROSEN', mood: 'Kerzenprozessionen, Bücher und Rosen in Barcelona sowie ideales Frühlingslicht' },
      hu: { title: '2027. ÁPRILIS', subtitle: 'NAGYHÉT ÉS SANT JORDI RÓZSÁI', mood: 'Gyertyafényes körmenetek, könyvek és rózsák Barcelonában, ideális tavasz' },
      ru: { title: 'АПРЕЛЬ 2027', subtitle: 'СЕМАНА САНТА И РОЗЫ САН-ЖОРДИ', mood: 'Торжественные шествия, книги и розы в Барселоне и идеальное весеннее тепло' },
      zh: { title: '2027年4月', subtitle: '圣周盛典与圣乔治玫瑰书香节', mood: '烛光古礼巡游、巴塞罗那书香与玫瑰之约以及最宜人的春日气候' },
    },
  },
  {
    id: 'es-may',
    monthIndex: 4,
    setting: 'coastal',
    title: 'MAY 2027',
    subtitle: 'CÓRDOBA PATIOS & SAN ISIDRO',
    image: studioHeroSpain,
    highlights: [
      { label: 'Fiesta de los Patios de Córdoba' },
      { label: 'San Isidro Heritage Week in Madrid' },
      { label: 'Girona Temps de Flors Floral Art' },
      { label: 'Early Mediterranean Coves on Menorca' },
    ],
    mood: 'Peak floral courtyards, golden evenings without midsummer heat, and clear coastal waters',
    translations: {
      sr: { title: 'MAJ 2027', subtitle: 'CVETNA DVORIŠTA KORDOBE I SAN ISIDRO', mood: 'Rascvetala dvorišta, zlatne večeri bez letnje žege i bistro more' },
      es: { title: 'MAYO 2027', subtitle: 'PATIOS DE CÓRDOBA Y SAN ISIDRO', mood: 'Patios en plenitud floral, tardes doradas sin calor extremo y calas tranquilas' },
      de: { title: 'MAI 2027', subtitle: 'PATIOS VON CÓRDOBA & SAN ISIDRO', mood: 'Blühende Innenhöfe, goldene Abende ohne Hochsommerhitze und ruhige Buchten' },
      hu: { title: '2027. MÁJUS', subtitle: 'CÓRDOBAI PATIÓK ÉS SAN ISIDRO', mood: 'Virágba borult belső udvarok, arany esték hőség nélkül és kristálytiszta öblök' },
      ru: { title: 'МАЙ 2027', subtitle: 'ПАТИО КОРДОВЫ И САН-ИСИДРО', mood: 'Цветущие дворики, золотые вечера без летнего зноя и прозрачные бухты' },
      zh: { title: '2027年5月', subtitle: '科尔多瓦庭院节与马德里圣伊西德罗', mood: '繁花庭院盛放、无酷暑的金色黄昏与清澈宁静的地中海海湾' },
    },
  },
  {
    id: 'es-june',
    monthIndex: 5,
    setting: 'coastal',
    title: 'JUNE 2027',
    subtitle: 'SAN JUAN NIGHT & ATLANTIC GREEN',
    image: studioHeroSpain,
    highlights: [
      { label: 'Noche de San Juan Coastal Bonfires (Jun 23)' },
      { label: 'Granada International Music & Dance Festival' },
      { label: 'Camino de Santiago Wildflower Trails' },
      { label: 'Costa Brava Pine-Framed Coves' },
    ],
    mood: 'Midsummer coastal celebrations, open-air palace concerts, and luminous long evenings',
    translations: {
      sr: { title: 'JUN 2027', subtitle: 'NOĆ SAN HUANA I ZELENI ATLANTIK', mood: 'Letnji solsticij na obali, koncerti u palatama i dugi sunčani dani' },
      es: { title: 'JUNIO 2027', subtitle: 'NOCHE DE SAN JUAN Y NORTE VERDE', mood: 'Hogueras de solsticio en la costa, conciertos en palacios y largas tardes' },
      de: { title: 'JUNI 2027', subtitle: 'JOHANNISNACHT & GRÜNER ATLANTIK', mood: 'Mittsommerfeuer am Meer, Freiluftkonzerte in Granada und lange lichte Abende' },
      hu: { title: '2027. JÚNIUS', subtitle: 'SZENT IVÁN-ÉJ ÉS ZÖLD ATLANTI-PART', mood: 'Nyárközépi tengerparti ünnepek, szabadtéri palotakoncertek és hosszú esték' },
      ru: { title: 'ИЮНЬ 2027', subtitle: 'НОЧЬ САН-ХУАНА И ЗЕЛЁНАЯ АТЛАНТИКА', mood: 'Костры солнцестояния у моря, концерты в Гранаде и долгие светлые вечера' },
      zh: { title: '2027年6月', subtitle: '圣胡安仲夏夜与葱郁大西洋岸', mood: '海滨仲夏篝火、格拉纳达宫廷露天音乐会与悠长明亮的夏日傍晚' },
    },
  },
  {
    id: 'es-july',
    monthIndex: 6,
    setting: 'coastal',
    title: 'JULY 2027',
    subtitle: 'NORTHERN COAST & BALEARICS',
    image: studioHeroSpain,
    highlights: [
      { label: 'San Sebastián Jazzaldia by the Bay' },
      { label: 'Galicia Rías Baixas Seafood & Albariño' },
      { label: 'Asturias Picos de Europa Alpine Air' },
      { label: 'Formentera & Menorca Sunset Sailing' },
    ],
    mood: 'Breezy Atlantic bays, emerald northern mountains, and starlit Mediterranean evenings',
    translations: {
      sr: { title: 'JUL 2027', subtitle: 'SEVERNA OBALA I BALEARI', mood: 'Sveži atlantski zalivi, zelene planine Asturije i mediteranske zvezdane noći' },
      es: { title: 'JULIO 2027', subtitle: 'COSTA NORTE Y BALEARES', mood: 'Brisa atlántica en San Sebastián y Galicia, cumbres verdes y calas al atardecer' },
      de: { title: 'JULI 2027', subtitle: 'NORDKÜSTE & BALEAREN', mood: 'Frische Atlantikbuchten, grüne Berge Asturiens und sternklare Mittelmeernächte' },
      hu: { title: '2027. JÚLIUS', subtitle: 'ÉSZAKI PARTVIDÉK ÉS BALEÁR-SZIGETEK', mood: 'Üde atlanti öblök, zöld északi hegyek és csillagos mediterrán esték' },
      ru: { title: 'ИЮЛЬ 2027', subtitle: 'СЕВЕРНЫЙ БЕРЕГ И БАЛЕАРЫ', mood: 'Свежие атлантические бухты, прохлада Пикос-де-Эуро и закаты на Балеарах' },
      zh: { title: '2027年7月', subtitle: '清凉北部海岸与巴利阿里群岛', mood: '大西洋海风爵士之夜、加利西亚海鲜白葡与苍翠北部避暑山谷' },
    },
  },
  {
    id: 'es-august',
    monthIndex: 7,
    setting: 'mountain',
    title: 'AUGUST 2027',
    subtitle: 'ATLANTIC ESCAPES & PYRENEAN PEAKS',
    image: studioHeroSpain,
    highlights: [
      { label: 'San Sebastián Semana Grande Fireworks' },
      { label: 'Pyrenees & Val d’Aran High Trails' },
      { label: 'Santander & Cantabria Coastal Cliffs' },
      { label: 'Late-Night Open-Air Cinema in Madrid' },
    ],
    mood: 'Cool northern cliffs, alpine stone villages, and lively midnight coastal promenades',
    translations: {
      sr: { title: 'AVGUST 2027', subtitle: 'ATLANTSKI BEG I PIRINEJSKI VRHOVI', mood: 'Prijatne severne litice, kamena pirinejska sela i živa ponoćna šetališta' },
      es: { title: 'AGOSTO 2027', subtitle: 'REFUGIOS DEL NORTE Y PIRINEOS', mood: 'Acantilados frescos del Cantábrico, pueblos de piedra pirenaicos y noches vibrantes' },
      de: { title: 'AUGUST 2027', subtitle: 'ATLANTIKFRISCHE & PYRENÄENGIPFEL', mood: 'Kühle Nordküsten, steinerne Bergdörfer in den Pyrenäen und lebendige Sommernächte' },
      hu: { title: '2027. AUGUSZTUS', subtitle: 'ATLANTI MENEDÉKEK ÉS PIRENEUSOK', mood: 'Hűs északi sziklák, kőből épült hegyi falvak és pezsgő éjszakai sétányok' },
      ru: { title: 'АВГУСТ 2027', subtitle: 'АТЛАНТИЧЕСКАЯ ПРОХЛАДА И ПИРЕНЕИ', mood: 'Свежие северные скалы, каменные деревни Пиренеев и оживлённые ночные набережные' },
      zh: { title: '2027年8月', subtitle: '大西洋避暑与比利牛斯群峰', mood: '清爽坎塔布里亚海崖、比利牛斯山石古村与充满活力的盛夏夜色' },
    },
  },
  {
    id: 'es-september',
    monthIndex: 8,
    setting: 'indoor_coastal',
    title: 'SEPTEMBER 2027',
    subtitle: 'RIOJA HARVEST & FILM FESTIVALS',
    image: studioHeroSpain,
    highlights: [
      { label: 'La Rioja & Ribera del Duero Vendimia Harvest' },
      { label: 'San Sebastián International Film Festival' },
      { label: 'La Mercè Celebrations in Barcelona' },
      { label: 'Warm Velvet Seas Across Andalusia & Balearics' },
    ],
    mood: 'Grape harvest festivals, cinema premieres by the sea, and warm uncrowded beaches',
    translations: {
      sr: { title: 'SEPTEMBAR 2027', subtitle: 'BERBA U RIOHI I FILMSKI FESTIVAL', mood: 'Berba grožđa u Riohi, filmski festival u San Sebastijanu i toplo mirno more' },
      es: { title: 'SEPTIEMBRE 2027', subtitle: 'VENDIMIA EN RIOJA Y FESTIVAL DE CINE', mood: 'Fiestas de la vendimia, cine junto a la bahía y playas cálidas sin multitudes' },
      de: { title: 'SEPTEMBER 2027', subtitle: 'WEINLESE IN RIOJA & FILMFESTIVAL', mood: 'Weinlese-Atmosphäre, internationales Kino am Meer und warmes spätsommerliches Wasser' },
      hu: { title: '2027. SZEPTEMBER', subtitle: 'RIOJAI SZÜRET ÉS FILMFESZTIVÁL', mood: 'Szüreti hangulat, tengerparti filmpremierek és meleg, csendes strandok' },
      ru: { title: 'СЕНТЯБРЬ 2027', subtitle: 'СБОР УРОЖАЯ В РИОХЕ И КИНОФЕСТИВАЛЬ', mood: 'Праздники урожая винограда, кинопремьеры у залива и тёплое бархатное море' },
      zh: { title: '2027年9月', subtitle: '里奥哈采收季与国际电影节', mood: '葡萄园丰收庆典、海湾电影首映礼与温润少人的地中海初秋' },
    },
  },
  {
    id: 'es-october',
    monthIndex: 9,
    setting: 'indoor_coastal',
    title: 'OCTOBER 2027',
    subtitle: 'GOLDEN VINEYARDS & AUTUMN ANDALUSIA',
    image: studioHeroSpain,
    highlights: [
      { label: 'Crimson & Gold Vineyards of Rioja Alavesa' },
      { label: 'Perfect 23°C Days in Seville, Granada & Ronda' },
      { label: 'Foraging Wild Mushrooms in Catalonia & Soria' },
      { label: 'Opening of Madrid’s Teatro Real Opera Season' },
    ],
    mood: 'Autumn vineyard foliage, ideal Andalusian sunlight, and opera evenings in Madrid',
    translations: {
      sr: { title: 'OKTOBAR 2027', subtitle: 'ZLATNI VINOGRADI I JESENJA ANDALUZIJA', mood: 'Jesenje boje vinograda, savršenih 23°C u Sevilji i nova operska sezona u Madridu' },
      es: { title: 'OCTUBRE 2027', subtitle: 'VIÑEDOS DORADOS Y OTOÑO ANDALUZ', mood: 'Viñedos en tonos ocres, temperaturas ideales en Andalucía y ópera en Madrid' },
      de: { title: 'OKTOBER 2027', subtitle: 'GOLDENE WEINBERGE & HERBST IN ANDALUSIEN', mood: 'Herbstlaub in der Rioja, perfekte 23 °C im Süden und Opernabende in Madrid' },
      hu: { title: '2027. OKTÓBER', subtitle: 'ARANY SZŐLŐK ÉS ŐSZI ANDALÚZIA', mood: 'Őszi szőlőhegyek, ideális 23 °C délen és operaelőadások Madridban' },
      ru: { title: 'ОКТЯБРЬ 2027', subtitle: 'ЗОЛОТЫЕ ВИНОГРАДНИКИ И ОСЕНЬ АНДАЛУСИИ', mood: 'Багряные виноградники, идеальные 23 °C в Севилье и оперный сезон в Мадриде' },
      zh: { title: '2027年10月', subtitle: '金色葡萄园与安达卢西亚醉美秋色', mood: '里奥哈层林尽染、南部 23°C 舒爽晴空与马德里皇家歌剧院新乐季' },
    },
  },
  {
    id: 'es-november',
    monthIndex: 10,
    setting: 'indoor',
    title: 'NOVEMBER 2027',
    subtitle: 'FIRST-PRESS OLIVE OIL & SHERRY CELLARS',
    image: studioHeroSpain,
    highlights: [
      { label: 'Early-Harvest Olive Oil Pressing in Jaén' },
      { label: 'International Sherry Week in Jerez' },
      { label: 'Roasted Chestnuts & Quiet Gothic Quarters' },
      { label: 'Intimate Museum & Gastronomy Breaks' },
    ],
    mood: 'Fresh green olive oil tastings, amber sherry bodegas, and tranquil heritage streets',
    translations: {
      sr: { title: 'NOVEMBAR 2027', subtitle: 'MLADO MASLINOVO ULJE I PODRUMI ŠERIJA', mood: 'Degustacija prvog ceđenja maslina, podrumi Hereza i mirne ulice starih gradova' },
      es: { title: 'NOVIEMBRE 2027', subtitle: 'ACEITE NUEVO Y BODEGAS DE JEREZ', mood: 'Primeros aceites verdes en Andalucía, Semana del Jerez y cascos históricos en calma' },
      de: { title: 'NOVEMBER 2027', subtitle: 'FRISCHES OLIVENÖL & SHERRY-BODEGAS', mood: 'Verkostung grüner Erstpressungen, Sherry-Keller in Jerez und ruhige Altstädte' },
      hu: { title: '2027. NOVEMBER', subtitle: 'FRISS OLÍVAOLAJ ÉS SHERRY-PINCÉK', mood: 'Korai olajbogyó-sajtolás, jerezi sherrykóstolók és nyugodt történelmi utcák' },
      ru: { title: 'НОЯБРЬ 2027', subtitle: 'МОЛОДОЕ ОЛИВКОВОЕ МАСЛО И ХЕРЕС', mood: 'Дегустация первого отжима в Андалусии, погреба Хереса и тихие старые кварталы' },
      zh: { title: '2027年11月', subtitle: '初榨新橄榄油与赫雷斯雪莉酒窖', mood: '安达卢西亚鲜绿初榨油品鉴、琥珀色雪莉酒窖与宁静古城深秋漫游' },
    },
  },
  {
    id: 'es-december',
    monthIndex: 11,
    setting: 'indoor',
    title: 'DECEMBER 2027',
    subtitle: 'ARTISAN BELENES & WINTER LIGHTS',
    image: studioHeroSpain,
    highlights: [
      { label: 'Plaza Mayor & Seville Nativity Markets' },
      { label: 'Convent Almond Sweets & Jijona Turrón' },
      { label: 'Hot Chocolate & Churros in Historic Chocolaterías' },
      { label: 'Twelve Lucky Grapes at Midnight (Dec 31)' },
    ],
    mood: 'Illuminated boulevards, centuries-old pastry traditions, and warm holiday plazas',
    translations: {
      sr: { title: 'DECEMBAR 2027', subtitle: 'PRAZNIČNI TRGOVI I ZIMSKI SJAJ', mood: 'Osvetljeni bulevari, manastirski slatkiši, topla čokolada i dvanaest zrna grožđa u ponoć' },
      es: { title: 'DICIEMBRE 2027', subtitle: 'BELENES ARTESANALES Y LUCES DE INVIERNO', mood: 'Bulevares iluminados, dulces de convento, chocolate con churros y doce uvas en Nochevieja' },
      de: { title: 'DEZEMBER 2027', subtitle: 'KRIPPENKUNST & WINTERLICHTER', mood: 'Festlich erleuchtete Plätze, Klostergebäck, heiße Schokolade und zwölf Glückstrauben' },
      hu: { title: '2027. DECEMBER', subtitle: 'KÉZMŰVES BETLEHEMEK ÉS TÉLI FÉNYEK', mood: 'Kivilágított sugárutak, hagyományos turrón, forró csokoládé és tizenkét szilveszteri szőlőszem' },
      ru: { title: 'ДЕКАБРЬ 2027', subtitle: 'РЕМЕСЛЕННЫЕ ВЕРТЕПЫ И ЗИМНИЕ ОГНИ', mood: 'Сияющие бульвары, монастырские сладости, горячий шоколад и двенадцать виноградин в полночь' },
      zh: { title: '2027年12月', subtitle: '匠心圣诞景箱与冬日灯海', mood: '华灯璀璨的大道、修道院杏仁糖果、百年热巧克力与跨年午夜十二颗幸运葡萄' },
    },
  },
];
