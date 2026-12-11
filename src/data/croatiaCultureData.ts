/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Croatia — Exclusive Cultural Briefings, Quiz, Local Wisdom,
 * and Social Codes & Croatian Expressions (Latin script, authentic ijekavica).
 *
 * Strictly Croatia-only: zero references to Serbia, Montenegro, Belgrade,
 * Kotor, RSD, HRK/Kuna, or EXPO 2027.
 */

import type { UsefulTip, DidYouKnow } from '../types';
import type { QuizQuestion } from './culturalQuizData';
import type { SlangTerm } from '../components/SlangCrypt';

// ============================================================================
// 1. CROATIA CULTURAL QUIZ POOL (18 Questions across all 6 Regions)
// ============================================================================
export const CROATIA_CULTURAL_QUIZ_POOL: QuizQuestion[] = [
  {
    id: 'hr-quiz-01-dubrovnik-quarantine',
    category: 'Dubrovnik Heritage',
    question: {
      en: 'In 1377, the Maritime Republic of Dubrovnik (Ragusa) pioneered which global public-health practice still known by its Italian-rooted name today?',
      sr: 'Godine 1377. Dubrovačka Republika uvela je prvu svjetsku javnozdravstvenu mjeru poznatu do danas pod kojim nazivom?',
      es: 'En 1377, la República Marítima de Dubrovnik (Ragusa) fue pionera en qué práctica mundial de salud pública aún conocida hoy?',
      de: 'Welche weltweite Gesundheitspraxis führte die Seerepublik Dubrovnik (Ragusa) im Jahr 1377 als erste Stadt ein?',
      ru: 'Какую мировую практику общественного здравоохранения впервые в мире ввела Дубровницкая республика в 1377 году?',
      zh: '1377年，杜布罗夫尼克（拉古萨）海洋共和国率先创立了哪项沿用至今的全球公共卫生制度？',
    },
    options: {
      en: ['Maritime Quarantine (Lazareti)', 'Vaccination Certificates', 'Municipal Water Filtration', 'Public Hospital Guilds'],
      sr: ['Karantena (Lazareti)', 'Potvrde o cijepljenju', 'Gradska filtracija vode', 'Cehovi javnih bolnica'],
      es: ['Cuarentena marítima (Lazareti)', 'Certificados de vacunación', 'Filtración municipal de agua', 'Gremios de hospitales'],
      de: ['Seequarantäne (Lazareti)', 'Impfzertifikate', 'Städtische Wasserfiltration', 'Öffentliche Spitalgilden'],
      ru: ['Морской карантин (Лазареты)', 'Сертификаты о прививках', 'Городскую фильтрацию воды', 'Гильдии госпиталей'],
      zh: ['海事检疫隔离制度（拉扎雷蒂）', '疫苗接种证书', '市政饮水过滤系统', '公共医院行会'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Dubrovnik’s 1377 decree required arriving ships and merchants from plague-affected ports to isolate for 30—and later 40—days (quaranta giorni) at offshore islands and the stone Lazareti outside Ploče Gate.',
      sr: 'Dubrovačka odredba iz 1377. zahtijevala je da brodovi i trgovci iz zaraženih luka borave 30, a potom 40 dana u izolaciji na otočićima i u kamenim Lazaretima pokraj Vrata od Ploča.',
      es: 'El decreto de 1377 exigía que barcos y mercaderes de puertos afectados permanecieran aislados 30 y luego 40 días en los Lazareti junto a la Puerta de Ploče.',
      de: 'Das Dekret von 1377 verpflichtete ankommende Schiffe zu 30 und später 40 Tagen Isolation (quaranta giorni) auf vorgelagerten Inseln und in den Lazareti vor dem Ploče-Tor.',
      ru: 'Указ 1377 года предписывал судам и купцам выдерживать 30, а затем 40 дней изоляции в каменных Лазаретах у ворот Плоче — отсюда произошло слово «карантин».',
      zh: '1377年杜布罗夫尼克颁布法令，要求来自疫区港口的船只与商人在城外拉扎雷蒂检疫所隔离30至40天，现代“检疫隔离（Quarantine）”一词由此而来。',
    },
    recommendedRecIds: ['hr-dubrovnik-01', 'hr-dubrovnik-02'],
  },
  {
    id: 'hr-quiz-02-ston-walls',
    category: 'Pelješac & Gastronomy',
    question: {
      en: 'Why did the Republic of Ragusa construct 5.5 kilometres of monumental stone ramparts across the peninsula at Ston?',
      sr: 'Zašto je Dubrovačka Republika podigla 5,5 kilometara monumentalnih kamenih zidina preko poluotoka kod Stona?',
      es: '¿Por qué construyó la República de Ragusa 5,5 kilómetros de murallas monumentales de piedra en Ston?',
      de: 'Warum errichtete die Republik Ragusa bei Ston eine 5,5 Kilometer lange gewaltige Steinmauer quer über die Halbinsel?',
      ru: 'Зачем Дубровницкая республика возвела в Стоне каменную стену длиной 5,5 километра поперёк полуострова?',
      zh: '拉古萨共和国为何要在斯顿修建长达5.5公里的宏伟石砌城墙横贯佩列沙茨半岛？',
    },
    options: {
      en: [
        'To protect Europe’s oldest working sea-salt pans, a vital source of state wealth',
        'To mark the northern maritime border with Venice',
        'To shelter Pelješac vineyards from winter winds',
        'To surround a royal summer harbour',
      ],
      sr: [
        'Za zaštitu najstarijih aktivnih europskih solana, ključnog izvora bogatstva Republike',
        'Radi označavanja sjeverne pomorske granice s Mlecima',
        'Za zaštitu peljeških vinograda od zimskih vjetrova',
        'Za obranu kraljevske ljetne luke',
      ],
      es: [
        'Para proteger las salinas marinas activas más antiguas de Europa, fuente vital de riqueza',
        'Para marcar la frontera marítima norte con Venecia',
        'Para resguardar los viñedos de Pelješac del viento invernal',
        'Para rodear un puerto real de verano',
      ],
      de: [
        'Zum Schutz der ältesten noch aktiven Meeressalinen Europas, einer zentralen Wohlstandsquelle',
        'Zur Markierung der Seegrenze zu Venedig',
        'Zum Windschutz für die Weinberge von Pelješac',
        'Als Umfassung eines königlichen Sommerhafens',
      ],
      ru: [
        'Чтобы защитить древнейшие действующие солеварни Европы — главный источник богатства республики',
        'Чтобы обозначить северную морскую границу с Венецией',
        'Чтобы укрыть виноградники Пелешаца от зимних ветров',
        'Чтобы оградить летнюю королевскую гавань',
      ],
      zh: [
        '为了保护欧洲现存最古老的天然海盐田——共和国的财政命脉',
        '为了划定与威尼斯的海上北界',
        '为了替佩列沙茨葡萄园抵挡冬季海风',
        '为了围护一座皇家夏日港湾',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Sea salt was "white gold" in medieval Europe, generating roughly a third of Dubrovnik’s treasury. Ston’s shallow stone salt pans still harvest Adriatic salt using the same sun-and-wind method today.',
      sr: 'Morska sol bila je srednjovjekovno „bijelo zlato“ koje je donosilo gotovo trećinu prihoda Dubrovačke Republike. Stonske solane i danas beru sol na isti prirodni način.',
      es: 'La sal marina era el «oro blanco» medieval y aportaba un tercio del tesoro de Ragusa. Las salinas de Ston siguen cosechando sal con el mismo método natural.',
      de: 'Meersalz war im Mittelalter „weißes Gold“ und lieferte fast ein Drittel der Staatseinnahmen. Die Salinen von Ston arbeiten bis heute nach demselben Naturprinzip.',
      ru: 'Морская соль была средневековым «белым золотом», приносившим до трети казны Дубровника. В Стоне соль по-прежнему добывают солнцем и ветром.',
      zh: '海盐在中世纪被称为“白色黄金”，贡献了杜布罗夫尼克近三分之一的财政收入。斯顿古老盐田至今仍沿用日晒风吹的古法采盐。',
    },
    recommendedRecIds: ['hr-dubrovnik-03', 'hr-dubrovnik-04'],
  },
  {
    id: 'hr-quiz-03-korcula-fishbone',
    category: 'Island Architecture',
    question: {
      en: 'Why are the medieval limestone streets of Korčula Old Town laid out in a distinctive fishbone pattern?',
      sr: 'Zašto su srednjovjekovne kamene ulice staroga grada Korčule oblikovane u prepoznatljivom tlocrtu riblje kosti?',
      es: '¿Por qué las calles medievales de piedra del casco antiguo de Korčula siguen un trazado en espina de pescado?',
      de: 'Warum sind die mittelalterlichen Steingassen der Altstadt von Korčula in einem Fischgrätenmuster angelegt?',
      ru: 'Почему средневековые каменные улицы Старого города Корчулы спланированы в форме «рыбьей кости»?',
      zh: '科尔丘拉古城的中世纪石灰岩街道为何采用独特的鱼骨状布局？',
    },
    options: {
      en: [
        'To channel refreshing summer maestral breezes while deflecting fierce winter bura winds',
        'To guide rainwater straight into St. Mark’s Cathedral cistern',
        'To symbolize the island’s ancient fishing guilds',
        'To allow Venetian galleys to unload directly onto the central spine',
      ],
      sr: [
        'Kako bi ljeti propuštale svježi maestral, a zimi ublažavale jake udare bure',
        'Kako bi kišnicu usmjeravale ravno u cisternu katedrale sv. Marka',
        'Kao simbol starih otočnih ribarskih bratovština',
        'Kako bi mletačke galije iskrcavale teret ravno na glavnu ulicu',
      ],
      es: [
        'Para canalizar la brisa estival del maestral y frenar el frío viento bura en invierno',
        'Para dirigir el agua de lluvia hacia la cisterna de la catedral',
        'Como símbolo de los antiguos gremios pesqueros de la isla',
        'Para permitir la descarga directa de las galeras venecianas',
      ],
      de: [
        'Um im Sommer die kühle Maestral-Brise einzulassen und im Winter die stürmische Bura zu brechen',
        'Um Regenwasser direkt zur Kathedralenzisterne zu leiten',
        'Als Symbol der mittelalterlichen Fischergilden',
        'Damit venezianische Galeeren direkt in der Hauptgasse entladen konnten',
      ],
      ru: [
        'Чтобы пропускать прохладный летний мистраль и гасить порывы зимней буры',
        'Чтобы отводить дождевую воду к собору Святого Марка',
        'Как символ древних рыболовецких артелей острова',
        'Чтобы венецианские галеры разгружались прямо в центре',
      ],
      zh: [
        '夏季引入清凉的西北季风，冬季则巧妙阻挡凛冽的布拉风',
        '将雨水引入圣马可大教堂蓄水池',
        '象征岛上古老的渔民行会',
        '便于威尼斯战船直接在主街卸货',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Korčula’s western alleys run straight to welcome cooling afternoon maestral breezes, while the eastern lanes curve gently to break harsh northern bura gusts—medieval bioclimatic urban planning at its finest.',
      sr: 'Zapadne ulice su ravne da bi ljeti unosile blagi maestral, dok su istočne blago zakrivljene kako bi razbijale udare bure — vrhunsko srednjovjekovno bioklimatsko urbanističko rješenje.',
      es: 'Las calles occidentales son rectas para atraer el maestral estival y las orientales se curvan para frenar el bura invernal: urbanismo bioclimático medieval.',
      de: 'Die westlichen Gassen verlaufen gerade für den sommerlichen Maestral, während die östlichen leicht geschwungen sind, um die kalte Winter-Bura abzubremsen.',
      ru: 'Западные улочки прямые — они ловят летний бриз, а восточные слегка изогнуты, чтобы гасить порывы холодной зимней буры.',
      zh: '西侧街巷笔直通海以迎接夏日凉爽海风，东侧街巷微微弯曲以削弱冬日寒风，堪称中世纪生物气候城市规划典范。',
    },
    recommendedRecIds: ['hr-dubrovnik-05'],
  },
  {
    id: 'hr-quiz-04-diocletian-palace',
    category: 'Roman Dalmatia',
    question: {
      en: 'What makes Split’s historic city centre uniquely rare among ancient Roman monuments worldwide?',
      sr: 'Po čemu je povijesna jezgra Splita jedinstvena među antičkim rimskim spomenicima u svijetu?',
      es: '¿Qué hace que el centro histórico de Split sea excepcional entre los monumentos romanos del mundo?',
      de: 'Was macht das historische Zentrum von Split unter den antiken römischen Monumenten weltweit so einzigartig?',
      ru: 'Что делает исторический центр Сплита уникальным среди всех античных римских памятников мира?',
      zh: '斯普利特历史老城在世界各地的古罗马遗迹中何以独一无二？',
    },
    options: {
      en: [
        'Over 3,000 people still live, run cafés, and worship inside Emperor Diocletian’s 305 AD palace walls',
        'It is the only Roman palace built entirely below sea level',
        'It was moved stone-by-stone from nearby Salona in the 15th century',
        'It preserves the world’s only intact Roman lighthouse roof',
      ],
      sr: [
        'Više od 3.000 ljudi i danas živi, radi i pije kavu unutar zidina palače cara Dioklecijana iz 305. godine',
        'Jedina je rimska palača izgrađena ispod razine mora',
        'Premještena je kamen po kamen iz Salone u 15. stoljeću',
        'Čuva jedini sačuvani krov rimskog svjetionika na svijetu',
      ],
      es: [
        'Más de 3.000 vecinos aún viven, regentan cafés y pasean dentro de las murallas del palacio de Diocleciano (305 d. C.)',
        'Es el único palacio romano construido bajo el nivel del mar',
        'Fue trasladado piedra a piedra desde Salona en el siglo XV',
        'Conserva el único techo intacto de un faro romano',
      ],
      de: [
        'Über 3.000 Menschen leben, arbeiten und trinken noch heute Kaffee innerhalb der Palastmauern Kaiser Diokletians von 305 n. Chr.',
        'Es ist der einzige römische Palast unterhalb des Meeresspiegels',
        'Er wurde im 15. Jahrhundert Stein für Stein aus Salona versetzt',
        'Er bewahrt das einzige intakte römische Leuchtturmdach',
      ],
      ru: [
        'Более 3 000 человек до сих пор живут, работают и пьют кофе прямо внутри стен дворца императора Диоклетиана 305 года',
        'Это единственный римский дворец, построенный ниже уровня моря',
        'Его перенесли камень за камнем из Салоны в XV веке',
        'В нём сохранилась единственная крыша римского маяка',
      ],
      zh: [
        '至今仍有三千多位居民生活在公元305年戴克里先皇帝的宫墙之内，开店、喝咖啡、延续日常烟火',
        '它是唯一建于海平面以下的罗马皇宫',
        '它是在15世纪从萨罗纳逐石迁建而成',
        '它保留了世界唯一完整的罗马灯塔穹顶',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Rather than an empty archaeological ruin, Diocletian’s retirement residence evolved organically into Split’s living Old Town, with an original 3,500-year-old Egyptian granite sphinx still guarding the Peristyle.',
      sr: 'Umjesto puste ruševine, careva umirovljenička rezidencija organski je prerasla u živo srce Splita, dok izvornu egipatsku sfingu staru 3.500 godina i danas možete vidjeti na Peristilu.',
      es: 'En lugar de una ruina deshabitada, la residencia imperial se transformó en un barrio vivo, custodiado todavía por una esfinge egipcia de 3.500 años en el Peristilo.',
      de: 'Statt einer leeren Ruine wuchs die kaiserliche Altersresidenz zu einer lebendigen Altstadt zusammen – bewacht von einer 3.500 Jahre alten ägyptischen Sphinx am Peristyl.',
      ru: 'Вместо безжизненных руин императорский дворец стал живым кварталом Сплита, где на Перистиле до сих пор стоит 3500-летний египетский сфинкс.',
      zh: '戴克里先退位后的皇宫并未沦为荒芜废墟，而是自然演变为生机勃勃的老城街区，列柱广场至今矗立着三千五百年前的埃及花岗岩狮身人面像。',
    },
    recommendedRecIds: ['hr-split-01'],
  },
  {
    id: 'hr-quiz-05-brac-limestone',
    category: 'Island Craftsmanship',
    question: {
      en: 'Which Dalmatian island is celebrated across Europe for its luminous white limestone and historic hand-carving stonemasonry school in Pučišća?',
      sr: 'Koji je dalmatinski otok diljem Europe poznat po blistavom bijelom kamenu i slavnoj Klesarskoj školi u Pučišćima?',
      es: '¿Qué isla dálmata es célebre en toda Europa por su luminosa piedra caliza blanca y su escuela histórica de cantería en Pučišća?',
      de: 'Welche dalmatinische Insel ist europaweit für ihren strahlend weißen Kalkstein und die historische Steinmetzschule in Pučišća berühmt?',
      ru: 'Какой далматинский остров славится по всей Европе сияющим белым известняком и старинной школой каменотёсов в Пучишче?',
      zh: '哪座达尔马提亚岛屿以洁白晶莹的石灰岩和普契什查传统手工石雕学校闻名欧洲？',
    },
    options: {
      en: ['Brač', 'Rab', 'Mljet', 'Cres'],
      sr: ['Brač', 'Rab', 'Mljet', 'Cres'],
      es: ['Brač', 'Rab', 'Mljet', 'Cres'],
      de: ['Brač', 'Rab', 'Mljet', 'Cres'],
      ru: ['Брач', 'Раб', 'Млет', 'Црес'],
      zh: ['布拉奇岛', '拉布岛', '姆列特岛', '茨雷斯岛'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Brač stone built Diocletian’s Palace in Split, parts of Vienna and Budapest’s parliamentary halls, and continues to be shaped by young apprentices using traditional Roman-era hand chisels in Pučišća.',
      sr: 'Brački kamen ugrađen je u Dioklecijanovu palaču u Splitu i brojne europske palače, a učenici u Pučišćima i danas ga oblikuju ručnim dlijetima prema drevnim tehnikama.',
      es: 'La piedra de Brač levantó el Palacio de Diocleciano y grandes edificios europeos; en Pučišća los aprendices siguen tallándola a mano con cinceles tradicionales.',
      de: 'Der Stein von Brač prägte den Diokletianpalast und europäische Prachtbauten; in Pučišća lernen junge Steinmetze bis heute das traditionelle Handwerk mit Meißel und Klüpfel.',
      ru: 'Из камня с острова Брач построен дворец Диоклетиана и многие европейские дворцы, а ученики в Пучишче по-прежнему высекают орнаменты вручную.',
      zh: '布拉奇岛白石曾用于建造斯普利特戴克里先宫及多座欧洲名胜，如今普契什查的年轻学徒仍在用古罗马传承的手工凿具雕琢石材。',
    },
    recommendedRecIds: ['hr-split-04', 'hr-split-01'],
  },
  {
    id: 'hr-quiz-06-hvar-theatre',
    category: 'Central Islands Culture',
    question: {
      en: 'Above its Renaissance Arsenal overlooking the harbour, Hvar Town opened what European landmark in 1612—unique for welcoming both nobles and common citizens?',
      sr: 'Iznad renesansnog Arsenala u gradu Hvaru 1612. godine otvorena je koja europska znamenitost dostupna i plemićima i pučanima?',
      es: 'Sobre el Arsenal renacentista de Hvar, ¿qué hito europeo se inauguró en 1612 abierto por igual a nobles y ciudadanos comunes?',
      de: 'Welches europäische Kulturdenkmal eröffnete 1612 über dem Renaissance-Arsenal von Hvar – erstmals zugänglich für Adel und Bürger gleichermaßen?',
      ru: 'Какой европейский памятник открылся в 1612 году над ренессансным Арсеналом Хвара и впервые впускал и знать, и простых горожан?',
      zh: '1612年赫瓦尔镇在文艺复兴兵工厂楼上建成了哪座欧洲文化地标，开创了贵族与平民同场观演的先河？',
    },
    options: {
      en: ['One of Europe’s oldest public civic theatres', 'The Adriatic’s first nautical observatory', 'A Venetian silk exchange', 'Croatia’s first printing university'],
      sr: ['Jedno od najstarijih europskih javnih kazališta', 'Prva jadranska pomorska zvjezdarnica', 'Mletačka burza svile', 'Prvo tiskarsko sveučilište'],
      es: ['Uno de los teatros cívicos públicos más antiguos de Europa', 'El primer observatorio náutico del Adriático', 'Una lonja veneciana de seda', 'La primera imprenta universitaria'],
      de: ['Eines der ältesten öffentlichen Bürgertheater Europas', 'Das erste nautische Observatorium der Adria', 'Eine venezianische Seidenbörse', 'Die erste Druckuniversität'],
      ru: ['Один из старейших в Европе общественных театров', 'Первую морскую обсерваторию Адриатики', 'Венецианскую биржу шёлка', 'Первый печатный университет'],
      zh: ['欧洲最古老的公共市民剧院之一', '亚得里亚海首座航海天文台', '威尼斯丝绸交易所', '克罗地亚首座印刷学院'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Completed in 1612 during a reconciliation between Hvar’s nobility and townspeople, the historic Hvar Public Theatre remains lovingly restored right beside the island’s sunlit main piazza.',
      sr: 'Otvoreno 1612. kao znak pomirenja hvarskog plemstva i pučana, Hvarsko pučko kazalište jedno je od najstarijih javnih kazališta u Europi i ponos grada Hvara.',
      es: 'Inaugurado en 1612 como símbolo de concordia entre nobles y pueblo, el Teatro Público de Hvar sigue brillando junto a la plaza mayor.',
      de: '1612 als Zeichen der Versöhnung zwischen Adel und Bürgerschaft eröffnet, gehört das historische Stadttheater von Hvar zu den ältesten Europas.',
      ru: 'Открытый в 1612 году как знак примирения знати и горожан, театр Хвара — один из старейших публичных театров Европы.',
      zh: '建于1612年的赫瓦尔公共剧院见证了岛上贵族与平民的和解，如今经精心修缮依然矗立在阳光主广场旁。',
    },
    recommendedRecIds: ['hr-split-03'],
  },
  {
    id: 'hr-quiz-07-vis-peka',
    category: 'Croatian Gastronomy',
    question: {
      en: 'When ordering traditional Dalmatian "peka" (such as octopus or island lamb) at a family konoba on Vis or Brač, what is the golden local rule?',
      sr: 'Koje je zlatno pravilo prilikom naručivanja tradicionalne dalmatinske peke u obiteljskoj konobi na Visu ili Braču?',
      es: 'Al pedir una tradicional «peka» dálmata en una konoba familiar de Vis o Brač, ¿cuál es la regla de oro local?',
      de: 'Was ist die goldene Regel, wenn man in einer Familien-Konoba auf Vis oder Brač eine traditionelle dalmatinische „Peka“ genießen möchte?',
      ru: 'Какое главное правило действует при заказе традиционной далматинской «пеки» в семейной конобе на Висе или Браче?',
      zh: '在维斯岛或布拉奇岛的家庭石馆点传统达尔马提亚“佩卡（Peka）”焖烤大餐时，最重要的当地规矩是什么？',
    },
    options: {
      en: [
        'Pre-order at least 4–6 hours ahead so it slow-roasts beneath glowing vine embers',
        'Order it strictly after midnight',
        'Bring your own olive oil to the chef',
        'Eat it cold as a morning seaside picnic',
      ],
      sr: [
        'Naručiti je najmanje 4–6 sati unaprijed kako bi se polako pekla pod žarom lozova drva',
        'Naručiti je isključivo poslije ponoći',
        'Donijeti vlastito maslinovo ulje kuharu',
        'Jesti je hladnu kao jutarnji obrok uz more',
      ],
      es: [
        'Reservarla con al menos 4–6 horas de antelación para que se ase lentamente bajo brasas de vid',
        'Pedirla únicamente después de medianoche',
        'Llevar tu propio aceite de oliva al cocinero',
        'Comerla fría en un picnic matutino',
      ],
      de: [
        'Mindestens 4–6 Stunden im Voraus bestellen, damit sie langsam unter glühender Rebenglut schmort',
        'Erst nach Mitternacht bestellen',
        'Eigenes Olivenöl für den Koch mitbringen',
        'Sie kalt als Frühstück am Strand essen',
      ],
      ru: [
        'Заказать минимум за 4–6 часов, чтобы блюдо медленно томилось под куполом в углях виноградной лозы',
        'Заказывать её строго после полуночи',
        'Приносить повару собственное оливковое масло',
        'Есть её холодной на утреннем пикнике',
      ],
      zh: [
        '至少提前4至6小时预订，让铁钟在葡萄藤炭火下慢焖数小时',
        '只能在午夜之后点餐',
        '自带橄榄油交给厨师',
        '作为早晨海边冷食野餐享用',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'True peka cannot be rushed: octopus, veal, or lamb with potatoes and rosemary cooks under a domed iron bell buried in glowing hardwood embers for three hours until meltingly tender.',
      sr: 'Prava peka ne trpi žurbu: hobotnica, teletina ili janjetina s krumpirom i ružmarinom polako se peče pod željeznim zvonom prekrivenim žarom oko tri sata.',
      es: 'La auténtica peka no admite prisas: pulpo o cordero con patatas y romero se cocinan tres horas bajo una campana de hierro cubierta de brasas.',
      de: 'Echte Peka braucht Zeit: Oktopus, Kalb oder Lamm schmoren mit Kartoffeln und Rosmarin rund drei Stunden unter einer mit Glut bedeckten Eisenglocke.',
      ru: 'Настоящую пеку невозможно приготовить наспех: осьминог или ягнёнок с картофелем и розмарином томятся под чугунным колпаком в углях около трёх часов.',
      zh: '正宗佩卡绝不急躁：章鱼或岛羊肉配土豆与迷迭香在覆满木炭余烬的铁钟下慢焖三小时，出炉时鲜嫩脱骨。',
    },
    recommendedRecIds: ['hr-split-05'],
  },
  {
    id: 'hr-quiz-08-pula-arena',
    category: 'Istrian Antiquity',
    question: {
      en: 'Built under Emperor Vespasian in the first century AD, Pula’s Roman Amphitheatre stands out among the world’s surviving arenas because:',
      sr: 'Podignuta za cara Vespazijana u 1. stoljeću, pulska rimska Arena posebno se ističe među sačuvanim svjetskim amfiteatrima jer:',
      es: 'Construido bajo el emperador Vespasiano en el siglo I d. C., el Anfiteatro Romano de Pula destaca en el mundo porque:',
      de: 'Das im 1. Jahrhundert unter Kaiser Vespasian erbaute römische Amphitheater von Pula ragt weltweit heraus, weil:',
      ru: 'Построенный при императоре Веспасиане в I веке н. э., римский амфитеатр Пулы уникален тем, что:',
      zh: '建于公元1世纪韦斯巴芗皇帝时期的普拉古罗马圆形竞技场，在现存世界古竞技场中独树一帜的原因是：',
    },
    options: {
      en: [
        'Its complete outer limestone arcade ring and all four stone side towers survive intact',
        'It was carved entirely inside a natural mountain cave',
        'It floats on wooden pilings in the Adriatic Sea',
        'It is covered by a medieval bronze dome',
      ],
      sr: [
        'Ima u potpunosti sačuvan cijeli vanjski prsten arkada i sva četiri bočna kamena tornja',
        'U potpunosti je uklesana unutar prirodne planinske špilje',
        'Počiva na drvenim pilonima iznad Jadranskog mora',
        'Prekrivena je srednjovjekovnom brončanom kupolom',
      ],
      es: [
        'Conserva íntegro todo el anillo exterior de arcadas de piedra caliza y sus cuatro torres laterales',
        'Fue excavado por completo en una cueva natural',
        'Se apoya sobre pilotes de madera en el Adriático',
        'Está cubierto por una cúpula medieval de bronce',
      ],
      de: [
        'Ihr kompletter äußerer Kalkstein-Arkadenring samt allen vier Seitentürmen vollständig erhalten ist',
        'Sie komplett in eine natürliche Berghöhle geschlagen wurde',
        'Sie auf Holzpfählen in der Adria steht',
        'Sie von einer mittelalterlichen Bronzekuppel überdacht wird',
      ],
      ru: [
        'Полностью сохранилось всё внешнее кольцо известняковых аркад и все четыре боковые башни',
        'Она полностью высечена внутри природной горной пещеры',
        'Она стоит на деревянных сваях в Адриатическом море',
        'Её перекрывает средневековый бронзовый купол',
      ],
      zh: [
        '其完整的三层外圈石灰岩拱廊与四座侧塔全部完好留存至今',
        '它完全开凿于天然山洞之中',
        '它架设在亚得里亚海的木桩之上',
        '其顶部覆有中世纪青铜穹顶',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Pula Arena is the only remaining Roman amphitheatre in the world with all four side towers and all three architectural orders of its outer limestone wall completely preserved—and beneath its floor sits a fascinating museum of ancient Istrian olive oil and wine.',
      sr: 'Pulska Arena jedini je sačuvani rimski amfiteatar na svijetu s potpuno očuvana sva četiri tornja i tri kata vanjskog plašta, a ispod borilišta čuva izložbu antičkog istarskog maslinarstva i vinarstva.',
      es: 'La Arena de Pula es el único anfiteatro romano con sus cuatro torres y los tres órdenes del muro exterior intactos; bajo la arena exhibe ánforas romanas de aceite y vino.',
      de: 'Die Arena von Pula ist das einzige römische Amphitheater weltweit mit allen vier Seitentürmen und komplett erhaltenem Außenring – unter der Arena befindet sich eine Sammlung römischer Ölamphoren.',
      ru: 'Арена Пулы — единственный в мире римский амфитеатр, у которого целиком уцелели все четыре башни и весь внешний фасад, а под землёй открыта выставка античного оливкового масла и вина.',
      zh: '普拉竞技场是世界上唯一四座侧塔及外墙三层石拱廊全部完整留存的古罗马竞技场，地下大厅还珍藏着古伊斯特拉橄榄油与葡萄酒双耳陶罐。',
    },
    recommendedRecIds: ['hr-istria-02'],
  },
  {
    id: 'hr-quiz-09-istria-truffles',
    category: 'Istria Gastronomy',
    question: {
      en: 'In the damp oak forest of the Mirna River valley beneath medieval Motovun, hunters with Lagotto dogs search for what culinary treasure?',
      sr: 'U vlažnoj hrastovoj šumi doline rijeke Mirne pod srednjovjekovnim Motovunom, lokalni tragači sa psima traže koju vrhunsku deliciju?',
      es: 'En el robledal húmedo del valle del río Mirna bajo la villa medieval de Motovun, ¿qué tesoro gastronómico buscan los recolectores con sus perros?',
      de: 'Nach welchem kulinarischen Schatz suchen Sammler mit ihren Hunden im feuchten Eichenwald des Mirna-Tals unterhalb von Motovun?',
      ru: 'Какое гастрономическое сокровище ищут с собаками в дубовом лесу долины реки Мирна под средневековым Мотовуном?',
      zh: '在莫托文山城脚下米尔纳河谷湿润的橡树林里，当地猎人带着搜寻犬寻找的是哪一种顶级食材？',
    },
    options: {
      en: ['Wild Istrian white and black truffles', 'Saffron crocuses', 'Wild Adriatic sea fennel', 'Forest pine nuts'],
      sr: ['Divlje istarske bijele i crne tartufe', 'Šafranove cvjetove', 'Divlji morski motar', 'Šumske pinjole'],
      es: ['Trufas blancas y negras silvestres de Istria', 'Azafrán silvestre', 'Hinojo marino del Adriático', 'Piñones de bosque'],
      de: ['Wilde istrische weiße und schwarze Trüffel', 'Safrankrokusse', 'Wilden Meerfenchel', 'Waldpiniensamen'],
      ru: ['Дикие истрийские белые и чёрные трюфели', 'Дикий шафран', 'Морской фенхель', 'Лесные кедровые орехи'],
      zh: ['野生伊斯特拉白松露与黑松露', '野生藏红花', '亚得里亚海茴香', '野生松子'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'The Motovun Forest is one of Europe’s premier habitats for aromatic white truffles (peak season October–November) and black truffles (year-round), traditionally shaved fresh over hand-rolled Istrian fuži pasta.',
      sr: 'Motovunska šuma jedno je od najpoznatijih europskih staništa bijelog tartufa (listopad–studeni) i crnog tartufa (cijele godine), koji se tradicionalno ribaju svježi preko domaćih fuža.',
      es: 'El bosque de Motovun es uno de los mejores hábitats europeos de trufa blanca (octubre–noviembre) y negra (todo el año), servidas frescas sobre pasta fuži.',
      de: 'Der Motovun-Wald zählt zu Europas bedeutendsten Revieren für weißen Trüffel (Oktober–November) und schwarzen Trüffel (ganzjährig), klassisch gehobelt über hausgemachte Fuži-Pasta.',
      ru: 'Мотовунский лес — одно из главных в Европе мест добычи белого (октябрь–ноябрь) и чёрного (круглый год) трюфеля, который подают со свежей домашней пастой фужи.',
      zh: '莫托文森林是欧洲久负盛名的白松露（10至11月最佳）和黑松露（全年）产地，当地经典吃法是现刨在手工卷制的伊斯特拉“Fuži”意面上。',
    },
    recommendedRecIds: ['hr-istria-03', 'hr-istria-04'],
  },
  {
    id: 'hr-quiz-10-rovinj-batana',
    category: 'Maritime Traditions',
    question: {
      en: 'What is the UNESCO-recognized "Batana" celebrated in the harbour of Rovinj in Istria?',
      sr: 'Što je UNESCO-om prepoznata „batana“ koju slavi rovinjska luka u Istri?',
      es: '¿Qué es la «batana» reconocida por la UNESCO que se celebra en el puerto de Rovinj en Istria?',
      de: 'Was ist die von der UNESCO gewürdigte „Batana“, die im Hafen von Rovinj in Istrien gepflegt wird?',
      ru: 'Что такое «батана», признанная ЮНЕСКО и бережно хранимая в гавани Ровиня в Истрии?',
      zh: '伊斯特拉罗维尼海港引以为傲、获联合国教科文组织认可的“巴塔纳（Batana）”是什么？',
    },
    options: {
      en: [
        'A traditional flat-bottomed wooden fishing boat suited to Istria’s shallow rocky coast',
        'A Venetian stone bell foundry',
        'An ancient Istrian olive press',
        'A coastal lighthouse lantern',
      ],
      sr: [
        'Tradicionalna drvena ribarska brodica ravnog dna prilagođena plitkoj kamenitoj obali Istre',
        'Mletačka ljevaonica zvona',
        'Drevna istarska uljara',
        'Obalni svjetioničarski fenjer',
      ],
      es: [
        'Una embarcación pesquera tradicional de madera y fondo plano ideal para la costa rocosa de Istria',
        'Una fundición veneciana de campanas',
        'Una antigua almazara istria',
        'Un farol de faro costero',
      ],
      de: [
        'Ein traditionelles flachbodiges Holz-Fischerboot für die seichte Felsküste Istriens',
        'Eine venezianische Glockengießerei',
        'Eine antike istrische Olivenpresse',
        'Eine historische Leuchtturmlaterne',
      ],
      ru: [
        'Традиционная плоскодонная деревянная рыбацкая лодка, созданная для мелководных берегов Истрии',
        'Венецианская колокольная мастерская',
        'Древний истрийский пресс для оливок',
        'Прибрежный маячный фонарь',
      ],
      zh: [
        '一种专为伊斯特拉浅礁海岸打造的传统平底木质渔船',
        '威尼斯古石钟铸造坊',
        '古老的伊斯特拉橄榄压榨机',
        '海岸灯塔油灯',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Rovinj’s Batana Eco-Museum was inscribed on UNESCO’s Register of Good Safeguarding Practices, preserving traditional wooden boatbuilding, colourful lug sails, and maritime bitinada vocal harmony.',
      sr: 'Rovinjski Ekomuzej Batana uvršten je u UNESCO-ov Registar najboljih praksi očuvanja nematerijalne baštine, čuvajući gradnju drvenih brodica, oglavna jedra i pjevanje bitinada.',
      es: 'El Ecomuseo Batana de Rovinj figura en el Registro de Buenas Prácticas de la UNESCO, protegiendo la carpintería naval tradicional y los cantos bitinada.',
      de: 'Das Batana-Ökomuseum in Rovinj steht im UNESCO-Register guter Praxisbeispiele und bewahrt traditionellen Holzbootsbau sowie die mehrstimmigen Bitinada-Lieder.',
      ru: 'Экомузей «Батана» в Ровине включён в реестр лучших практик ЮНЕСКО за сохранение традиционного деревянного судостроения и морского многоголосия битинада.',
      zh: '罗维尼巴塔纳生态博物馆入选联合国教科文组织非遗保护最佳实践名录，延续着传统木船工艺、彩绘帆面与海员多声部吟唱。',
    },
    recommendedRecIds: ['hr-istria-01'],
  },
  {
    id: 'hr-quiz-11-cravat-necktie',
    category: 'Global Heritage',
    question: {
      en: 'Which everyday global fashion accessory traces its name and origin directly to 17th-century Croatian cavalry riders in Paris?',
      sr: 'Koji globalni modni dodatak izravno potječe od hrvatskih konjanika u Parizu u 17. stoljeću?',
      es: '¿Qué accesorio de moda universal debe su nombre y origen directamente a los jinetes croatas en París en el siglo XVII?',
      de: 'Welches weltweite Modeaccessoire verdankt Namen und Ursprung den kroatischen Reitern im Paris des 17. Jahrhunderts?',
      ru: 'Какой всемирно известный аксессуар получил своё название и происхождение от хорватских всадников в Париже в XVII веке?',
      zh: '哪件风靡全球的服饰单品，其名称与起源直接来自17世纪驻守巴黎的克罗地亚骑兵？',
    },
    options: {
      en: ['The necktie (cravat / kravata)', 'The trench coat', 'The fedora hat', 'Leather driving gloves'],
      sr: ['Kravata', 'Baloner', 'Šešir fedora', 'Kožne rukavice'],
      es: ['La corbata (cravat / kravata)', 'La gabardina', 'El sombrero fedora', 'Los guantes de cuero'],
      de: ['Die Krawatte (Cravat / Kravata)', 'Der Trenchcoat', 'Der Fedora-Hut', 'Lederhandschuhe'],
      ru: ['Галстук (крават / kravata)', 'Тренчкот', 'Шляпа федора', 'Кожаные перчатки'],
      zh: ['领带（Cravat / Kravata）', '风衣', '浅顶软呢帽', '真皮驾驶手套'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Parisians admired the knotted red silk and linen scarves worn by Croatian regiments ("à la croate"), turning the phrase into "cravate"—celebrated every October 18 in Zagreb as World Cravat Day.',
      sr: 'Parižani su s divljenjem prihvatili rubac zavezan oko vrata hrvatskih vojnika („à la croate“), iz čega je nastala riječ „cravate“ — Zagreb svakog 18. listopada slavi Dan kravate.',
      es: 'Los parisinos adoptaron el pañuelo anudado «à la croate» de los regimientos croatas, origen de «cravate» y «corbata». Zagreb celebra el Día de la Corbata cada 18 de octubre.',
      de: 'Die Pariser übernahmen das geknotete Halstuch der kroatischen Reiter („à la croate“), woraus „Cravate“ und „Krawatte“ entstanden – in Zagreb jeden 18. Oktober gefeiert.',
      ru: 'Парижане переняли завязанные шейные платки хорватских всадников («à la croate»), откуда произошло слово «cravate» — в Загребе 18 октября отмечают День галстука.',
      zh: '巴黎人深深迷恋克罗地亚骑兵颈间系结的丝巾，法语称其为“à la croate”，由此演变为“Cravate（领带）”。萨格勒布每年10月18日都会庆祝领带节。',
    },
    recommendedRecIds: ['hr-zagreb-01', 'hr-zagreb-02'],
  },
  {
    id: 'hr-quiz-12-gric-cannon',
    category: 'Zagreb Traditions',
    question: {
      en: 'If you are strolling Zagreb’s Upper Town near Lotrščak Tower at exactly 12:00 noon, what century-old daily tradition will surprise you?',
      sr: 'Ako se točno u 12:00 sati nađete na zagrebačkom Gornjem gradu kraj kule Lotrščak, koja će vas stoljetna svakodnevna tradicija iznenaditi?',
      es: 'Si paseas por la Ciudad Alta de Zagreb junto a la torre Lotrščak exactamente a las 12:00 del mediodía, ¿qué tradición centenaria te sorprenderá?',
      de: 'Welche über hundert Jahre alte tägliche Tradition überrascht Besucher genau um 12:00 Uhr mittags am Lotrščak-Turm in der Zagreber Oberstadt?',
      ru: 'Какая более чем вековая ежедневная традиция удивит вас ровно в 12:00 дня у башни Лотршчак в Верхнем городе Загреба?',
      zh: '如果中午12点整漫步在萨格勒布上城的洛特尔什查克塔旁，哪项延续百年的每日传统会令您惊喜？',
    },
    options: {
      en: [
        'The Grič Cannon fires a booming blank shot from the tower window',
        'All Upper Town gas lamps are lit for five minutes',
        'A trumpet fanfare plays from St. Mark’s tiled roof',
        'The funicular pauses mid-hill for a waltz',
      ],
      sr: [
        'Grički top ispaljuje snažan podnevni pucanj s prozora kule Lotrščak',
        'Sve gornjogradske plinske svjetiljke pale se na pet minuta',
        'Trube sviraju s krova crkve sv. Marka',
        'Uspinjača staje nasred brda uz zvuk valcera',
      ],
      es: [
        'El Cañón de Grič dispara una salva resonante desde la ventana de la torre',
        'Se encienden las farolas de gas durante cinco minutos',
        'Suena una fanfarria desde el tejado de San Marcos',
        'El funicular se detiene a mitad de camino',
      ],
      de: [
        'Die Grič-Kanone feuert einen donnernden Böllerschuss aus dem Turmfenster ab',
        'Alle Gaslaternen werden fünf Minuten lang entzündet',
        'Eine Trompetenfanfare erklingt vom Dach der Markuskirche',
        'Die Standseilbahn hält für einen Walzer an',
      ],
      ru: [
        'Гричская пушка производит громкий полуденный холостой выстрел из окна башни',
        'На пять минут зажигаются все газовые фонари',
        'С крыши собора Святого Марка звучит фанфара',
        'Фуникулёр останавливается посреди склона',
      ],
      zh: [
        '格里奇大炮会从塔窗鸣放一声震耳的午时礼炮',
        '全城煤气路灯会短暂点亮五分钟',
        '圣马可教堂屋顶吹响铜管号角',
        '短程缆车会在半山腰暂停奏乐',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Since January 1, 1877, Zagreb’s Grič Cannon has fired every single day at noon sharp so church bell-ringers across the city could synchronize their midday chimes.',
      sr: 'Od 1. siječnja 1877. Grički top svakoga dana točno u podne označava vrijeme kako bi zvonari zagrebačkih crkava uskladili podnevna zvona.',
      es: 'Desde el 1 de enero de 1877, el Cañón de Grič suena cada mediodía en punto para sincronizar las campanas de todas las iglesias de Zagreb.',
      de: 'Seit dem 1. Januar 1877 feuert die Grič-Kanone täglich punkt zwölf Uhr mittags, ursprünglich damit alle Kirchenglocken Zagrebs gleichzeitig läuteten.',
      ru: 'С 1 января 1877 года Гричская пушка ежедневно ровно в полдень даёт залп, чтобы звонари всех церквей Загреба сверяли время.',
      zh: '自1877年1月1日起，格里奇大炮每天正午十二点准时鸣响，最初是为了让全城教堂的敲钟人统一校时。',
    },
    recommendedRecIds: ['hr-zagreb-01'],
  },
  {
    id: 'hr-quiz-13-varazdin-baroque',
    category: 'Northern Croatia',
    question: {
      en: 'Which elegant northern Croatian town of pastel palaces and a whitewashed moated fortress served as Croatia’s baroque capital in the 18th century?',
      sr: 'Koji je sjevernohrvatski grad pastelnih palača i bijelog Starog grada bio barokna prijestolnica Hrvatske u 18. stoljeću?',
      es: '¿Qué elegante ciudad del norte de Croacia, célebre por sus palacios pastel y su fortaleza blanca, fue capital barroca de Croacia en el siglo XVIII?',
      de: 'Welche elegante Stadt Nordkroatiens mit Pastellpalais und weißer Wasserburg war im 18. Jahrhundert die barocke Hauptstadt Kroatiens?',
      ru: 'Какой элегантный город на севере Хорватии с пастельными дворцами и белой крепостью был барочной столицей Хорватии в XVIII веке?',
      zh: '哪座位于克罗地亚北部、以粉彩宫殿和白色护城堡闻名的优雅小城曾在18世纪担任克罗地亚的巴洛克首都？',
    },
    options: {
      en: ['Varaždin', 'Osijek', 'Karlovac', 'Makarska'],
      sr: ['Varaždin', 'Osijek', 'Karlovac', 'Makarska'],
      es: ['Varaždin', 'Osijek', 'Karlovac', 'Makarska'],
      de: ['Varaždin', 'Osijek', 'Karlovac', 'Makarska'],
      ru: ['Вараждин', 'Осиек', 'Карловац', 'Макарска'],
      zh: ['瓦拉日丁', '奥西耶克', '卡尔洛瓦茨', '马卡尔斯卡'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Varaždin was the seat of the Croatian Ban and Royal Council from 1756 until a great fire in 1776 moved the capital back to Zagreb—leaving behind Central Europe’s most cohesive baroque old town.',
      sr: 'Varaždin je bio sjedište hrvatskog bana i Kraljevskog vijeća od 1756. do velikog požara 1776., kada se prijestolnica vratila u Zagreb — ostavivši iza sebe dragulj barokne arhitekture.',
      es: 'Varaždin fue sede del Consejo Real entre 1756 y el incendio de 1776, conservando hoy uno de los cascos barrocos más armónicos de Centroeuropa.',
      de: 'Varaždin war von 1756 bis zum Stadtbrand 1776 Sitz der kroatischen Regierung und bewahrt bis heute eine der geschlossensten Barockaltstädte Mitteleuropas.',
      ru: 'Вараждин был столицей Хорватии с 1756 года до пожара 1776 года и сохранил один из самых цельных барочных ансамблей Центральной Европы.',
      zh: '瓦拉日丁在1756年至1776年大火期间是克罗地亚的政务首都，至今保留着中欧最为和谐完整的巴洛克老城风貌。',
    },
    recommendedRecIds: ['hr-zagreb-05', 'hr-zagreb-03'],
  },
  {
    id: 'hr-quiz-14-opatija-lungomare',
    category: 'Kvarner Riviera',
    question: {
      en: 'How did Opatija earn its reputation in the 1840s as the cradle of Croatian tourism and the Imperial Austrian Riviera?',
      sr: 'Kako je Opatija sredinom 19. stoljeća postala kolijevka hrvatskog turizma i mondena austrougarska rivijera?',
      es: '¿Cómo ganó Opatija en la década de 1840 su fama de cuna del turismo croata y Riviera Imperial Austríaca?',
      de: 'Wie wurde Opatija ab den 1840er-Jahren zur Wiege des kroatischen Tourismus und zur kaiserlich-österreichischen Riviera?',
      ru: 'Как Опатия в 1840-х годах стала колыбелью хорватского туризма и Императорской Австрийской Ривьерой?',
      zh: '19世纪40年代，奥帕蒂亚是如何成为克罗地亚现代旅游业摇篮与奥匈帝国海滨疗养胜地的？',
    },
    options: {
      en: [
        'Mild winter microclimate beneath Mount Učka, Villa Angiolina’s camellia park, and the 12 km Lungomare sea walk',
        'Discovery of thermal volcanic geysers on the waterfront',
        'Hosting the first European sailing Olympics',
        'A Venetian spice monopoly port',
      ],
      sr: [
        'Blagom zimskom mikroklimom pod Učkom, perivojem kamelija Ville Angioline i 12 km dugim Lungomareom',
        'Otkrićem vulkanskih gejzira na samoj obali',
        'Održavanjem prvih europskih jedriličarskih igara',
        'Mletačkim monopolom na trgovinu začinima',
      ],
      es: [
        'Por su suave microclima invernal bajo el monte Učka, el parque de camelias de Villa Angiolina y el paseo Lungomare de 12 km',
        'Por el descubrimiento de géiseres volcánicos en la costa',
        'Por acoger los primeros Juegos Olímpicos de vela',
        'Por ser un puerto veneciano de especias',
      ],
      de: [
        'Durch das milde Winterklima am Fuß des Učka, den Kamelienpark der Villa Angiolina und die 12 km lange Lungomare-Promenade',
        'Durch vulkanische Geysire an der Küste',
        'Durch die ersten europäischen Segel-Olympiaden',
        'Als venezianischer Gewürzhafen',
      ],
      ru: [
        'Благодаря мягкому зимнему микроклимату под горой Учка, парку камелий Виллы Анджолина и 12-километровому променаду Лунгомаре',
        'Благодаря открытию вулканических гейзеров на берегу',
        'Благодаря первым европейским парусным играм',
        'Как венецианский порт специй',
      ],
      zh: [
        '背靠乌奇卡山的温和冬季微气候、安吉奥莉娜别墅的山茶花园，以及12公里长的海滨长廊',
        '海岸边发现了火山间歇泉',
        '举办了首届欧洲帆船奥运会',
        '威尼斯帝国的香料专营港',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Shielded from cold northern winds by Mount Učka, Opatija was declared an official Imperial Climatic Health Resort in 1889, welcoming Viennese composers, writers, and winter promenaders along its camellia-scented Lungomare.',
      sr: 'Zaštićena planinom Učkom od sjevernih vjetrova, Opatija je 1889. proglašena carskim klimatskim lječilištem, privlačeći bečke skladatelje i putnike na šetnju Lungomareom među kamelijama.',
      es: 'Protegida del viento frío por el monte Učka, Opatija fue declarada estación climática imperial en 1889, atrayendo a artistas y viajeros vieneses a su Lungomare.',
      de: 'Vom Učka-Gebirge geschützt, wurde Opatija 1889 zum kaiserlichen Luftkurort erhoben und zog Wiener Komponisten, Schriftsteller und Wintergäste an den Lungomare.',
      ru: 'Укрытая горой Учка от холодных ветров, Опатия в 1889 году стала императорским климатическим курортом для венской аристократии, писателей и композиторов.',
      zh: '得益于乌奇卡山的天然屏障，奥帕蒂亚于1889年被册封为帝国气候疗养胜地，吸引无数维也纳作曲家与文人漫步在山茶花盛开的海岸长廊。',
    },
    recommendedRecIds: ['hr-kvarner-01', 'hr-kvarner-02'],
  },
  {
    id: 'hr-quiz-15-vrbnik-glagolitic',
    category: 'Kvarner Heritage',
    question: {
      en: 'Besides its cliffside golden Žlahtina white wine, Krk Island (and medieval Vrbnik) is revered as the historic heartland of what ancient Slavic alphabet?',
      sr: 'Osim zlatne Vrbničke Žlahtine, otok Krk i srednjovjekovni Vrbnik čuvaju baštinu kojeg drevnog pisma?',
      es: 'Además de su vino blanco dorado Žlahtina, la isla de Krk y Vrbnik son veneradas como cuna histórica de qué antiguo alfabeto?',
      de: 'Neben dem goldenen Weißwein Žlahtina gilt die Insel Krk mit Vrbnik als historische Hochburg welcher mittelalterlichen Schrift?',
      ru: 'Помимо золотистого белого вина Жлахтина, остров Крк и Врбник почитаются как колыбель какой древней письменности?',
      zh: '除了悬崖上出产的金色日拉赫蒂纳白葡萄酒，克尔克岛和弗尔布尼克还是哪种古老文字的历史圣地？',
    },
    options: {
      en: ['The Glagolitic script (Glagoljica)', 'Phoenician coastal runes', 'Etruscan marble script', 'Venetian maritime shorthand'],
      sr: ['Glagoljice', 'Feničkih obalnih runa', 'Etruščanskog pisma', 'Mletačke pomorske kratkopisne abecede'],
      es: ['El alfabeto glagolítico (Glagoljica)', 'Runas fenicias costeras', 'Escritura etrusca en mármol', 'Taquigrafía naval veneciana'],
      de: ['Der glagolitischen Schrift (Glagoljica)', 'Phönizischer Küstenrunen', 'Etruskischer Marmorschrift', 'Venezianischer Seekurzschrift'],
      ru: ['Глаголицы (Glagoljica)', 'Финикийских рун', 'Этрусского письма', 'Венецианской морской скорописи'],
      zh: ['格拉哥里字母（Glagoljica）', '腓尼基海岸符文', '伊特鲁里亚石刻文', '威尼斯航海速记体'],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Carved into the famous 1100 AD Baška Tablet on Krk Island, angular Croatian Glagolitic remained in active liturgical and literary use in Kvarner and Vrbnik for nearly a millennium.',
      sr: 'Uklesana u čuvenu Bašćansku ploču oko 1100. godine na otoku Krku, uglata hrvatska glagoljica živjela je u bogoslužju i knjigama Vrbnika i Kvarnera gotovo tisuću godina.',
      es: 'Tallada en la célebre Lápida de Baška del año 1100 en Krk, la escritura glagolítica croata permaneció viva en Vrbnik y Kvarner durante casi un milenio.',
      de: 'In die berühmte Tafel von Baška um 1100 gemeißelt, blieb die eckige kroatische Glagoljica auf Krk und in Vrbnik fast ein Jahrtausend lang lebendig.',
      ru: 'Высеченная на знаменитой Башчанской плите около 1100 года на острове Крк, угловатая хорватская глаголица использовалась в Врбнике почти тысячу лет.',
      zh: '镌刻在公元1100年克尔克岛巴什卡石碑上的克罗地亚棱角体格拉哥里字母，在克瓦内尔与弗尔布尼克的礼拜与典籍中延续了近千年。',
    },
    recommendedRecIds: ['hr-kvarner-03'],
  },
  {
    id: 'hr-quiz-16-losinj-apoxyomenos',
    category: 'Adriatic Treasures',
    question: {
      en: 'What astonishing 2,000-year-old ancient artwork was discovered lying on the seabed 45 metres underwater off Lošinj Island in 1996?',
      sr: 'Koje je zadivljujuće 2.000 godina staro antičko umjetničko djelo pronađeno 1996. na morskom dnu na 45 metara dubine pokraj otoka Lošinja?',
      es: '¿Qué asombrosa obra de arte antigua de 2.000 años fue descubierta en 1996 a 45 metros de profundidad frente a la isla de Lošinj?',
      de: 'Welches außergewöhnliche 2.000 Jahre alte antike Kunstwerk wurde 1996 in 45 Metern Tiefe am Meeresboden vor der Insel Lošinj entdeckt?',
      ru: 'Какое поразительное античное произведение возрастом 2 000 лет было найдено в 1996 году на глубине 45 метров у берегов острова Лошинь?',
      zh: '1996年在洛希尼岛外海45米深的海床上，发现了哪件距今两千年的稀世古代艺术珍品？',
    },
    options: {
      en: [
        'The nearly intact ancient Greek bronze athlete statue of Apoxyomenos',
        'A golden Roman imperial chariot',
        'A marble bust of Alexander the Great',
        'A sunken Phoenician astrolabe',
      ],
      sr: [
        'Gotovo potpuno sačuvana antička grčka brončana skulptura atleta Apoksiomena',
        'Zlatna rimska carska kočija',
        'Mramorno poprsje Aleksandra Velikog',
        'Potopljeni fenički astrolab',
      ],
      es: [
        'La estatua griega de bronce casi intacta del atleta Apoxyomenos',
        'Un carro imperial romano de oro',
        'Un busto de mármol de Alejandro Magno',
        'Un astrolabio fenicio hundido',
      ],
      de: [
        'Die nahezu unversehrte antike griechische Bronzestatue des Athleten Apoxyomenos',
        'Ein goldener römischer Kaiserwagen',
        'Eine Marmorbüste Alexanders des Großen',
        'Ein versunkenes phönizisches Astrolabium',
      ],
      ru: [
        'Почти нетронутая древнегреческая бронзовая статуя атлета Апоксиомена',
        'Золотая римская императорская колесница',
        'Мраморный бюст Александра Македонского',
        'Затонувшая финикийская астролябия',
      ],
      zh: [
        '保存近乎完好的古希腊青铜运动员雕像《阿波克西奥梅诺斯》',
        '黄金罗马帝国战车',
        '亚历山大大帝大理石半身像',
        '沉没的腓尼基星盘',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Recovered in 1999 and meticulously desalinated over seven years, the Croatian Apoxyomenos is the best-preserved bronze sculpture of its type ever found, now given an entire architectural museum on Mali Lošinj’s waterfront.',
      sr: 'Izvađen 1999. i pažljivo restauriran punih sedam godina, Hrvatski Apoksiomen najočuvanija je antička brončana skulptura takve vrste na svijetu te ima vlastiti suvremeni muzej na rivi u Malom Lošinju.',
      es: 'Rescatado en 1999 y restaurado durante siete años, el Apoxyomenos croata es el bronce antiguo mejor conservado de su tipo y posee su propio museo en Mali Lošinj.',
      de: '1999 geborgen und sieben Jahre lang restauriert, ist der kroatische Apoxyomenos die besterhaltene antike Bronzestatue ihrer Art – heute in einem eigenen Museum an der Hafenpromenade von Mali Lošinj.',
      ru: 'Поднятый в 1999 году и реставрировавшийся семь лет, хорватский Апоксиомен — лучшая по сохранности античная бронза такого типа; сегодня ему посвящён отдельный музей на набережной Мали-Лошиня.',
      zh: '这座雕像于1999年打捞出水并历经七年精细脱盐修复，是现存保存最完好的同类古希腊青铜雕像，如今在小洛希尼海滨拥有一座专属现代博物馆。',
    },
    recommendedRecIds: ['hr-kvarner-04'],
  },
  {
    id: 'hr-quiz-17-sibenik-cathedral',
    category: 'UNESCO Architecture',
    question: {
      en: 'Why is the 15th-century Cathedral of St. James in Šibenik considered an unmatched structural miracle of the European Renaissance?',
      sr: 'Zašto se šibenska katedrala sv. Jakova iz 15. stoljeća smatra neusporedivim graditeljskim čudom europske renesanse?',
      es: '¿Por qué se considera la Catedral de Santiago de Šibenik (siglo XV) un milagro estructural sin igual del Renacimiento europeo?',
      de: 'Warum gilt die Kathedrale St. Jakob in Šibenik aus dem 15. Jahrhundert als unvergleichliches Bauwunder der europäischen Renaissance?',
      ru: 'Почему собор Святого Иакова XV века в Шибенике считается непревзойдённым инженерным чудом европейского Возрождения?',
      zh: '为何15世纪的希贝尼克圣雅各布大教堂被誉为欧洲文艺复兴时期无与伦比的建筑奇迹？',
    },
    options: {
      en: [
        'It is the world’s largest church built purely from interlocking stone blocks without mortar, ringed by 71 sculpted faces of ordinary townsfolk',
        'Its dome rotates gently to track the midday sun',
        'It rests on marble pillars salvaged from Athens',
        'Its ceiling is painted with crushed Adriatic coral',
      ],
      sr: [
        'Najveća je crkva na svijetu izgrađena isključivo od uklapanog kamena bez ikakvog veziva, s 71 isklesanim licem šibenskih građana',
        'Njezina se kupola lagano okreće prema podnevnom suncu',
        'Počiva na mramornim stupovima dovezenima iz Atene',
        'Svod je oslikan mljevenim jadranskim koraljima',
      ],
      es: [
        'Es la mayor iglesia del mundo construida únicamente con bloques de piedra ensamblados sin mortero, rodeada de 71 retratos tallados de vecinos',
        'Su cúpula gira suavemente siguiendo el sol',
        'Descansa sobre columnas traídas de Atenas',
        'Su bóveda está pintada con coral triturado del Adriático',
      ],
      de: [
        'Sie ist die größte Kirche der Welt, die rein aus ineinandergreifenden Steinblöcken ohne Mörtel erbaut wurde, geschmückt mit 71 gemeißelten Bürgerköpfen',
        'Ihre Kuppel dreht sich leicht mit der Sonne',
        'Sie ruht auf Marmorsäulen aus Athen',
        'Ihr Gewölbe ist mit zerstoßenen Adriakorallen bemalt',
      ],
      ru: [
        'Это крупнейший в мире храм, сложенный целиком из пригнанных каменных плит без капли раствора и украшенный 71 скульптурным портретом горожан',
        'Его купол плавно поворачивается за солнцем',
        'Он стоит на мраморных колоннах из Афин',
        'Его свод расписан толчёным адриатическим кораллом',
      ],
      zh: [
        '它是世界最大的纯石材榫卯结构教堂，未用一滴砂浆，外墙还雕刻着71尊普通市民的生动石像',
        '其穹顶能随正午阳光缓慢旋转',
        '它架设在从雅典运来的大理石柱上',
        '其拱顶由亚得里亚海红珊瑚粉末绘成',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Master Juraj Dalmatinac and Nikola Firentinac fitted carved Brač and Korčula stone slabs together like precision carpentry using tongue-and-groove joints—without wood, brick, or mortar—earning UNESCO World Heritage status.',
      sr: 'Majstori Juraj Dalmatinac i Nikola Firentinac spojili su kamene ploče s Brača i Korčule tehnikom utora i pera bez drva, opeke i žbuke — stvorivši remek-djelo s UNESCO-ove liste.',
      es: 'Juraj Dalmatinac y Nikola Firentinac ensamblaron losas de piedra de Brač y Korčula mediante ranuras precisas sin madera ni mortero, obra maestra Patrimonio Mundial.',
      de: 'Juraj Dalmatinac und Nikola Firentinac verzahnten Steinplatten von Brač und Korčula mit Nut-und-Feder-Technik ganz ohne Holz, Ziegel oder Mörtel – heute UNESCO-Welterbe.',
      ru: 'Мастера Юрай Далматинац и Никола Фирентинац соединили каменные плиты с Брача и Корчулы методом паза и гребня без единого грамма раствора — объект ЮНЕСКО.',
      zh: '建筑大师尤拉伊·达尔马蒂纳茨等人以精密的榫槽技术拼接布拉奇与科尔丘拉石板，全建筑未用木材、砖块或砂浆，荣膺联合国世界文化遗产。',
    },
    recommendedRecIds: ['hr-zadar-04'],
  },
  {
    id: 'hr-quiz-18-zadar-sea-organ',
    category: 'Zadar Innovation',
    question: {
      en: 'What plays the haunting, continuous harmonic music heard along Zadar’s white marble waterfront steps?',
      sr: 'Što stvara neprekinutu, očaravajuću harmonijsku glazbu duž bijelih mramornih stuba zadarske rive?',
      es: '¿Qué produce la evocadora música armónica continua que suena en los escalones de mármol blanco del paseo marítimo de Zadar?',
      de: 'Was erzeugt die faszinierende, endlose harmonische Musik an den weißen Marmorstufen der Uferpromenade von Zadar?',
      ru: 'Что рождает непрерывную завораживающую гармоническую музыку у белых мраморных ступеней набережной Задара?',
      zh: '扎达尔白色大理石海滨台阶上终日回荡的空灵和声乐章，是由什么演奏出来的？',
    },
    options: {
      en: [
        'Adriatic sea waves pushing air through 35 underwater organ pipes tuned to Dalmatian chords',
        'Wind harps hidden inside St. Donatus rotunda',
        'Submerged bronze bells struck by harbour currents',
        'Solar-powered acoustic resonators from Greeting to the Sun',
      ],
      sr: [
        'Jadranski valovi koji potiskuju zrak kroz 35 podvodnih orguljskih svirala ugođenih prema dalmatinskim akordima',
        'Vjetrene harfe skrivene u crkvi sv. Donata',
        'Potpoljena brončana zvona koja pokreću morske struje',
        'Solarni zvučnici iz instalacije Pozdrav Suncu',
      ],
      es: [
        'Las olas del Adriático empujando aire por 35 tubos submarinos afinados en acordes dálmatas',
        'Arpas de viento ocultas en la rotonda de San Donato',
        'Campanas de bronce sumergidas movidas por corrientes',
        'Resonadores solares del Saludo al Sol',
      ],
      de: [
        'Die Wellen der Adria, die Luft durch 35 auf dalmatinische Akkorde gestimmte Unterwasser-Orgelpfeifen drücken',
        'Windharfen in der Rotunde St. Donatus',
        'Versunkene Bronzeglocken im Hafenbecken',
        'Solarbetriebene Klangkörper des Grußes an die Sonne',
      ],
      ru: [
        'Волны Адриатики, проталкивающие воздух через 35 подводных труб, настроенных на далматинские аккорды',
        'Эоловы арфы в ротонде Святого Доната',
        'Затопленные бронзовые колокола в гавани',
        'Солнечные резонаторы инсталляции «Приветствие Солнцу»',
      ],
      zh: [
        '亚得里亚海浪推动空气穿过水下35根按达尔马提亚和弦调音的管风琴管',
        '藏在圣多纳图斯圆形教堂里的风琴竖琴',
        '受海流撞击的水下青铜钟',
        '“向太阳致敬”装置的太阳能发声器',
      ],
    },
    correctAnswerIndex: 0,
    explanation: {
      en: 'Designed by architect Nikola Bašić in 2005, Zadar’s Sea Organ (Morske orgulje) turns passing ferry swells and evening breezes into an ever-changing live Adriatic symphony right beside the sunset plaza.',
      sr: 'Djelo arhitekta Nikole Bašića iz 2005., zadarske Morske orgulje pretvaraju svaki val i prolazak broda u neponovljivu živu simfoniju Jadrana uz glasoviti zalazak sunca.',
      es: 'Diseñado por el arquitecto Nikola Bašić en 2005, el Órgano Marino convierte cada ola en una sinfonía viva del Adriático junto a uno de los atardeceres más celebrados.',
      de: 'Vom Architekten Nikola Bašić 2005 entworfen, verwandelt die Meeresorgel jede Welle und Fährbugwelle in eine ständig neue Adria-Sinfonie zum Sonnenuntergang.',
      ru: 'Созданный архитектором Николой Башичем в 2005 году, Морской орган превращает каждую волну и проходящий паром в живую симфонию Адриатики на закате.',
      zh: '由建筑师尼古拉·巴希奇于2005年设计的海风琴，将每一道拍岸海浪与渡轮余波化作永不重复的亚得里亚海现场交响曲。',
    },
    recommendedRecIds: ['hr-zadar-02', 'hr-zadar-01'],
  },
];

// ============================================================================
// 2. CROATIA STORIES & CUSTOMS (14 Cards — Tab 1 of Cultural Briefings)
// ============================================================================
export const CROATIA_USEFUL_TIPS: UsefulTip[] = [
  {
    id: 'hr-01',
    category: 'Culture',
    title: 'The Art of "Fjaka" & "Pomalo"',
    description: 'Along Dalmatia’s coast and islands, "fjaka" is a prized afternoon state of serene stillness where hurry simply dissolves, while "pomalo" ("easy, little by little") sets the daily pace. Neither signals indifference—match this unhurried tempo over espresso on the Riva and locals immediately open up with warmth.',
    translations: {
      sr: {
        title: 'Umijeće „fjake“ i riječi „pomalo“',
        description: 'Duž dalmatinske obale i otoka „fjaka“ je uzvišeno popodnevno stanje bezbrižnog mira u kojem žurba nestaje, dok „pomalo“ određuje životni ritam. Prihvatite taj mirni tempo uz kavu na rivi i domaćini će vas dočekati s iskrenom toplinom.',
      },
      es: {
        title: 'El arte de la «Fjaka» y el «Pomalo»',
        description: 'En la costa y las islas de Dalmacia, la «fjaka» es un estado de calma sublime donde la prisa se disuelve, y «pomalo» («poco a poco») marca el compás diario. Acompañe ese ritmo sereno y descubrirá la hospitalidad más auténtica.',
      },
      de: {
        title: 'Die Kunst von „Fjaka“ & „Pomalo“',
        description: 'An der dalmatinischen Küste beschreibt „Fjaka“ einen süßen Zustand schwereloser Ruhe, während „Pomalo“ (gemächlich, Schritt für Schritt) das Lebenstempo vorgibt. Wer diesen Rhythmus teilt, erlebt Kroatien von seiner herzlichsten Seite.',
      },
      ru: {
        title: 'Искусство «фьяки» и «помало»',
        description: 'На побережье и островах Далмации «фьяка» — особое состояние светлого послеполуденного покоя без суеты, а «помало» («понемногу, не спеша») задаёт ритм дня. Примите этот темп за чашкой кофе на риве — и местные откроются вам с особой теплотой.',
      },
      zh: {
        title: '“Fjaka”淡然心境与“Pomalo”慢生活',
        description: '在达尔马提亚海岸与群岛，“Fjaka”是指午后万物沉静、焦虑消散的惬意心境，而“Pomalo”（慢慢来）则是日常节拍。在海滨步道从容喝杯咖啡，您便能立刻融入最真挚的本地人情味。',
      },
    },
  },
  {
    id: 'hr-02',
    category: 'Culture',
    title: 'Zagreb’s Saturday Morning "Špica" Coffee Ritual',
    description: 'In Zagreb, coffee is never a quick takeaway cup—it is a two-hour social institution. Every Saturday morning from 10:00 to 13:00, locals dress smartly and gather along Bogovićeva, Tkalčićeva, and Cvjetni Trg for "Špica"—unhurried conversation, sunlit terraces, and people-watching in Central European style.',
    translations: {
      sr: {
        title: 'Subotnja zagrebačka „špica“ i ritual kave',
        description: 'U Zagrebu kava nije brzi napitak za ponijeti, nego dvosatni društveni ritual. Svake subote između 10 i 13 sati Zagrepčani se dotjeraju i okupe duž Bogovićeve, Tkalčićeve i Cvjetnog trga na opuštenoj špici.',
      },
      es: {
        title: 'El ritual sabatino de la «Špica» en Zagreb',
        description: 'En Zagreb el café nunca se bebe con prisa: es una cita social de dos horas. Cada sábado entre las 10:00 y las 13:00, los locales llenan las terrazas de Bogovićeva y Cvjetni Trg para la «Špica».',
      },
      de: {
        title: 'Zagrebs samstägliche „Špica“-Kaffeekultur',
        description: 'In Zagreb ist Kaffee kein Getränk für unterwegs, sondern ein zweistündiges Ritual. Jeden Samstag von 10 bis 13 Uhr treffen sich die Einheimischen herausgeputzt auf den Terrassen rund um den Cvjetni Trg zur „Špica“.',
      },
      ru: {
        title: 'Субботняя загребская «шпица» и ритуал кофе',
        description: 'В Загребе кофе не пьют на бегу — это двухчасовая городская традиция. Каждую субботу с 10 до 13 часов жители собираются на солнечных террасах Боговичевой улицы и Цветочной площади на неспешную «шпицу».',
      },
      zh: {
        title: '萨格勒布周六晨间“Špica”咖啡社交礼',
        description: '在萨格勒布，咖啡从不是匆匆带走的提神饮品，而是一场长达两小时的社交仪式。每周六上午十点至下午一点，当地人盛装聚在花广场与步行街露台，悠然享受中欧风情的“Špica”时光。',
      },
    },
  },
  {
    id: 'hr-03',
    category: 'History',
    title: 'How Croatia Gave the World the Necktie (Kravata)',
    description: 'When Croatian cavalrymen served in 17th-century Paris, King Louis XIV and French courtiers were captivated by their knotted red silk neckcloths worn "à la croate." That phrase became "cravate" and the modern necktie—honoured in Zagreb with historic Cravat Regiment ceremonial guards on Upper Town squares.',
    translations: {
      sr: {
        title: 'Kako je Hrvatska svijetu darovala kravatu',
        description: 'Kada su hrvatski konjanici u 17. stoljeću boravili u Parizu, francuski je dvor s oduševljenjem prihvatio rubac zavezan „à la croate“. Tako je nastala moderna kravata, kojoj u čast Zagreb njeguje svečanu smjenu straže Kravat-pukovnije.',
      },
      es: {
        title: 'Cómo Croacia regaló la corbata al mundo',
        description: 'En el siglo XVII, la corte francesa admiró los pañuelos anudados «à la croate» de los jinetes croatas en París. Así nació la «cravate» moderna, recordada hoy por la Guardia de la Corbata en Zagreb.',
      },
      de: {
        title: 'Wie Kroatien der Welt die Krawatte schenkte',
        description: 'Im Paris des 17. Jahrhunderts begeisterten die geknoteten Halstücher kroatischer Reiter („à la croate“) den Hof Ludwigs XIV. Daraus entstand die moderne Krawatte, an die in Zagreb das historische Krawattenregiment erinnert.',
      },
      ru: {
        title: 'Как Хорватия подарила миру галстук',
        description: 'В XVII веке в Париже французский двор восхитился шёлковыми шейными платками хорватских всадников («à la croate»). Так появился современный галстук, в честь которого в Загребе проходит смена караула Полка галстука.',
      },
      zh: {
        title: '克罗地亚如何将领带赠予世界',
        description: '17世纪克罗地亚骑兵驻守巴黎时，颈间系结的红色丝巾（法语“à la croate”）令路易十四宫廷惊艳，现代领带由此诞生。萨格勒布上城至今保留着领带卫队的换岗仪式。',
      },
    },
  },
  {
    id: 'hr-04',
    category: 'Culture',
    title: 'Klapa A Cappella Singing (UNESCO Heritage)',
    description: 'Listen closely as evening falls in a stone alley of Split, Trogir, or Korčula: you may hear "klapa"—unaccompanied multi-part vocal harmony rooted in Dalmatian coastal life. Inscribed by UNESCO, klapa sings of the sea, olive groves, wine, and quiet longing without a single musical instrument.',
    translations: {
      sr: {
        title: 'Klapsko pjevanje — UNESCO-ova baština Dalmacije',
        description: 'Osluškujte u sumrak u kamenim kalama Splita, Trogira ili Korčule — možda začujete klapu, višeglasno a cappella pjevanje bez glazbala upisano na UNESCO-ovu listu, koje slavi more, masline i život uz obalu.',
      },
      es: {
        title: 'Canto coral Klapa (Patrimonio UNESCO)',
        description: 'Al caer la tarde en una calleja de piedra de Split, Trogir o Korčula puede sonar la «klapa»: armonía vocal a capela inscrita por la UNESCO que canta al mar, los olivos y la vida isleña sin instrumentos.',
      },
      de: {
        title: 'Klapa-A-cappella-Gesang (UNESCO-Kulturerbe)',
        description: 'Wenn es in den Steingassen von Split, Trogir oder Korčula dämmert, erklingt oft „Klapa“: mehrstimmiger A-cappella-Gesang ohne Instrumente, der als UNESCO-Welterbe das Meer, den Wein und das Inselleben besingt.',
      },
      ru: {
        title: 'Пение клапа а капелла (наследие ЮНЕСКО)',
        description: 'В сумерках на каменных улочках Сплита, Трогира или Корчулы можно услышать «клапу» — многоголосное пение без инструментов из списка ЮНЕСКО, воспевающее море, оливы и жизнь островов.',
      },
      zh: {
        title: '达尔马提亚“克拉帕”无伴奏合唱（非遗）',
        description: '夜幕降临时漫步斯普利特、特罗吉尔或科尔丘拉的石巷，您可能会邂逅列入联合国非遗名录的“克拉帕”多声部清唱——无需任何乐器，仅凭人声共鸣吟唱大海、橄榄与乡愁。',
      },
    },
  },
  {
    id: 'hr-05',
    category: 'Gastronomy',
    title: 'Dining in a Stone Konoba & Ordering Peka Ahead',
    description: 'A genuine Croatian "konoba" was originally a family’s cool limestone cellar storing olive oil, salted anchovies, and barrels of house wine. Today it is the soul of regional dining—order grilled wild Adriatic fish priced per kilogram (ask the weight upfront) and always reserve slow-roasted "peka" 4–6 hours ahead.',
    translations: {
      sr: {
        title: 'Večera u kamenoj konobi i naručivanje peke unaprijed',
        description: 'Izvorna hrvatska konoba bila je obiteljski kameni podrum za ulje, slanu ribu i vino. Danas je srce domaće kuhinje: svježa oborita riba najčešće se naplaćuje po kilogramu, a pravu peku pod žarom uvijek naručite 4–6 sati ranije.',
      },
      es: {
        title: 'Cenar en una Konoba de piedra y encargar la Peka',
        description: 'La «konoba» nació como bodega familiar de piedra para aceite y vino. Hoy es el alma de la mesa local: el pescado salvaje suele cotizarse por kilo (pregunte el peso) y la «peka» debe reservarse 4–6 horas antes.',
      },
      de: {
        title: 'Tafeln in der Stein-Konoba & Peka vorbestellen',
        description: 'Die echte „Konoba“ war einst der kühle Steinkeller für Olivenöl und Hauswein. Heute bildet sie das Herz der Küche: Fangfrischer Fisch wird meist nach Kilogramm berechnet, und eine echte „Peka“ bestellt man 4–6 Stunden im Voraus.',
      },
      ru: {
        title: 'Ужин в каменной конобе и предзаказ пеки',
        description: 'Настоящая коноба раньше была семейным каменным погребом для вина и масла. Сегодня это душа региональной кухни: дикую рыбу обычно считают на вес, а пеку под углями нужно заказывать за 4–6 часов.',
      },
      zh: {
        title: '家族石馆“Konoba”用餐与佩卡预订礼仪',
        description: '真正的克罗地亚“Konoba”原是家族存放橄榄油与自酿酒的清凉石窖。如今它代表最地道的地方菜：野生海鱼多按公斤计价（可先确认重量），而炭火慢焖的“Peka”务必提前4至6小时预订。',
      },
    },
  },
  {
    id: 'hr-06',
    category: 'History',
    title: 'Dubrovnik’s "Libertas" & Europe’s First Quarantine',
    description: 'Carved above Fort Lovrijenac reads Ragusa’s fierce motto: "Non bene pro toto libertas venditur auro"—freedom is not sold for all the gold in the world. Through quiet diplomacy, maritime neutrality, and the world’s first 1377 quarantine law, Dubrovnik preserved its independence for over four centuries.',
    translations: {
      sr: {
        title: 'Dubrovački „Libertas“ i prva svjetska karantena',
        description: 'Nad ulazom u tvrđavu Lovrijenac uklesano je geslo Republike: „Sloboda se ne prodaje ni za svo zlato svijeta“. Mudrom diplomacijom i prvom karantenom iz 1377. Dubrovnik je čuvao neovisnost više od četiri stoljeća.',
      },
      es: {
        title: '«Libertas» de Dubrovnik y la primera cuarentena',
        description: 'Sobre la fortaleza Lovrijenac se lee el lema de Ragusa: la libertad no se vende por todo el oro del mundo. Con diplomacia serena y la primera cuarentena de 1377, Dubrovnik protegió su independencia cuatro siglos.',
      },
      de: {
        title: 'Dubrovniks „Libertas“ & Europas erste Quarantäne',
        description: 'Über der Festung Lovrijenac steht das Motto Ragusas: Freiheit ist für alles Gold der Welt nicht käuflich. Durch kluge Diplomatie und das Quarantänegesetz von 1377 wahrte Dubrovnik über vier Jahrhunderte seine Unabhängigkeit.',
      },
      ru: {
        title: 'Девиз «Libertas» и первый в мире карантин',
        description: 'Над входом в крепость Ловриенац высечен девиз: «Свобода не продаётся ни за какое золото мира». Дипломатия и первый в мире карантин 1377 года хранили независимость Дубровника более четырёх веков.',
      },
      zh: {
        title: '杜布罗夫尼克“自由”铭文与世界首个检疫法',
        description: '洛夫里耶纳茨堡门楣刻着拉古萨的铮铮铭言：“世间黄金皆不可换取自由。”凭借高超外交与1377年首创的海事检疫法，杜布罗夫尼克守住了四个多世纪的独立繁华。',
      },
    },
  },
  {
    id: 'hr-07',
    category: 'Nature',
    title: 'Reading the Two Great Adriatic Winds: Bura & Jugo',
    description: 'Croatians watch two legendary winds closely. The "Bura" plunges dry and fierce from the coastal mountains, clearing the sky to crystalline blue and dusting Pag’s sage pastures with sea salt. The "Jugo" blows warm and humid from the south, bringing heavy swells and dramatic clouds—check wind alerts before island boat days.',
    translations: {
      sr: {
        title: 'Dva velika jadranska vjetra — bura i jugo',
        description: 'Na Jadranu se sve ravna prema dvama vjetrovima. Bura puše suho i bistro s planina, čisti nebo i donosi posolicu pašnjake Paga, dok toplo južno jugo donosi visoke valove i promjenu vremena — uvijek provjerite prognozu prije isplovljavanja.',
      },
      es: {
        title: 'Leer los dos grandes vientos del Adriático: Bura y Jugo',
        description: 'El «Bura» baja seco y potente desde las montañas dejando un cielo cristalino; el «Jugo» llega cálido y húmedo del sur con oleaje. Consultar el parte de viento es esencial antes de navegar entre islas.',
      },
      de: {
        title: 'Die zwei großen Adriawinde verstehen: Bura & Jugo',
        description: 'Die trockene Fallwind-„Bura“ stürzt von den Bergen herab und zaubert glasklare Fernsicht, während der warme Südwind „Jugo“ hohen Seegang bringt – vor Bootstouren lohnt immer ein Blick auf den Windbericht.',
      },
      ru: {
        title: 'Два главных ветра Адриатики: бура и юго',
        description: 'Сухая горная «бура» приносит кристально чистое небо и резкие порывы, а тёплый влажный «юго» с юга поднимает волну и облака. Перед морской прогулкой всегда уточняйте прогноз ветра.',
      },
      zh: {
        title: '读懂亚得里亚海两大季风：布拉风与南风',
        description: '克罗地亚海岸人最熟悉两种风：干冷强劲的“布拉风（Bura）”翻越山脉而来，能把天空吹得澄澈万里；湿暖的“南风（Jugo）”则会带来大浪与阴云——出海跳岛前务必关注风况预报。',
      },
    },
  },
  {
    id: 'hr-08',
    category: 'History',
    title: 'Korčula Moreška & Sinjska Alka Chivalry',
    description: 'Centuries-old Mediterranean knightly pageantry remains vibrantly alive in Dalmatia. On Korčula, red and black sword dancers clash steel blades in the dramatic Moreška dance, while inland Sinj stages the UNESCO-listed Sinjska Alka each August—horsemen at full gallop aiming lances through a tiny suspended iron ring.',
    translations: {
      sr: {
        title: 'Korčulanska Moreška i Sinjska alka',
        description: 'Stoljetne viteške igre i danas žive u Dalmaciji: na Korčuli se pleše dinamična borba mačevima Moreška, dok u Sinju svakoga kolovoza vitezovi u punom galopu gađaju kopljem središte željeznog prstena na UNESCO-ovoj Sinjskoj alki.',
      },
      es: {
        title: 'La Moreška de Korčula y la Sinjska Alka',
        description: 'La tradición caballeresca sigue viva en Dalmacia: en Korčula brillan las espadas de la danza Moreška y cada agosto en Sinj los jinetes compiten a galope tendido en la Sinjska Alka, Patrimonio UNESCO.',
      },
      de: {
        title: 'Moreška auf Korčula & Sinjska Alka',
        description: 'Ritterliche Bräuche leben in Dalmatien bis heute fort: Auf Korčula erklingen die Klingen des Schwerttanzes Moreška, und jeden August zielen Reiter im Galopp bei der UNESCO-geschützten Sinjska Alka auf einen winzigen Eisenring.',
      },
      ru: {
        title: 'Рыцарские игры: Морешка на Корчуле и Синьская алка',
        description: 'Старинные рыцарские турниры живы в Далмации и сегодня: на Корчуле исполняют танец с мечами Морешка, а в августе в Сине всадники на полном скаку поражают копьём железное кольцо Синьской алки (ЮНЕСКО).',
      },
      zh: {
        title: '科尔丘拉莫雷什卡剑舞与西尼骑士刺环赛',
        description: '延续数百年的中世纪骑士礼俗至今活跃在达尔马提亚：科尔丘拉岛上演刀光剑影的莫雷什卡剑舞，而内陆古城西尼每年八月举办联合国非遗“西尼刺环赛”，骑手疾驰策马以长矛挑中悬空小铁环。',
      },
    },
  },
  {
    id: 'hr-09',
    category: 'History',
    title: 'Glagolitic Script — Croatia’s Medieval Stone Alphabet',
    description: 'Long before Latin became universal, Croatian monks and islanders carved monumental inscriptions in angular Glagolitic script—especially across Krk Island, Istria’s Hum Alley, and Dalmatian monasteries. Spotting its geometric letters on church lintels connects you to over a thousand years of written Croatian heritage.',
    translations: {
      sr: {
        title: 'Glagoljica — drevno hrvatsko kameno pismo',
        description: 'Na otoku Krku, duž Aleje glagoljaša prema Humu u Istri i u dalmatinskim samostanima sačuvani su tisućljetni kameni natpisi na uglatoj glagoljici — jedinstvenom znaku hrvatske pismenosti i identiteta.',
      },
      es: {
        title: 'Escritura glagolítica: el alfabeto medieval en piedra',
        description: 'En la isla de Krk, el Camino Glagolítico de Istria y monasterios dálmatas perduran inscripciones milenarias en escritura glagolítica angular, sello único del patrimonio escrito croata.',
      },
      de: {
        title: 'Glagoljica — Kroatiens mittelalterliche Steinschrift',
        description: 'Auf der Insel Krk, entlang der Glagoliter-Allee nach Hum in Istrien und an alten Kirchenportalen finden sich tausendjährige Inschriften in eckiger Glagoljica – ein einzigartiges Zeugnis kroatischer Schriftkultur.',
      },
      ru: {
        title: 'Глаголица — средневековая каменная письменность Хорватии',
        description: 'На острове Крк, вдоль Аллеи глаголицы к истрийскому Хуму и в монастырях Далмации сохранились тысячелетние каменные надписи на угловатой глаголице.',
      },
      zh: {
        title: '格拉哥里字母——克罗地亚的千年石刻古文字',
        description: '在克尔克岛、通往伊斯特拉胡姆镇的格拉哥里大道以及古老修道院门楣上，至今保留着棱角分明的格拉哥里古文字石刻，见证着克罗地亚跨越千年的书面文明。',
      },
    },
  },
  {
    id: 'hr-10',
    category: 'Culture',
    title: 'Zagreb’s Hand-Lit Gas Lamps & Midday Cannon',
    description: 'Every single dusk since 1863, two Zagreb lamplighters walk Upper Town carrying long poles to ignite over 200 historic gas lanterns by hand—one of the very few cities left on Earth preserving this quiet evening ceremony alongside the daily 12:00 Grič Cannon.',
    translations: {
      sr: {
        title: 'Zagrebačke plinske svjetiljke i podnevni Grički top',
        description: 'Svake večeri od 1863. dvojica gradskih nažigača ručno pale više od 200 gornjogradskih plinskih svjetiljki — prizor koji je Zagreb zadržao kao jedan od rijetkih gradova na svijetu, uz svakodnevni podnevni Grički top.',
      },
      es: {
        title: 'Farolas de gas encendidas a mano y el cañón de mediodía',
        description: 'Cada anochecer desde 1863, dos faroleros recorren la Ciudad Alta de Zagreb encendiendo manualmente más de 200 farolas de gas, una ceremonia íntima que acompaña al cañón diario de mediodía.',
      },
      de: {
        title: 'Zagrebs handentzündete Gaslaternen & Mittagskanone',
        description: 'Jeden Abend seit 1863 gehen zwei Laternenanzünder durch die Zagreber Oberstadt und entzünden über 200 historische Gaslaternen von Hand – ein seltenes europäisches Abendritual neben dem täglichen 12-Uhr-Schuss.',
      },
      ru: {
        title: 'Газовые фонари Загреба и полуденная пушка',
        description: 'Каждый вечер с 1863 года двое фонарщиков вручную зажигают более 200 старинных газовых фонарей Верхнего города Загреба — редчайший европейский ритуал наряду с полуденным выстрелом Гричской пушки.',
      },
      zh: {
        title: '萨格勒布人工点亮的煤气灯与午时礼炮',
        description: '自1863年起，每逢暮色四合，两位点灯人便手持长杆穿行萨格勒布上城，亲手点亮两百余盏百年煤气路灯——与每日正午的格里奇大炮共同守护着老城温情。',
      },
    },
  },
  {
    id: 'hr-11',
    category: 'Culture',
    title: 'Pag Lace, Licitar Hearts & UNESCO Craftsmanship',
    description: 'Croatia holds one of Europe’s richest portfolios of UNESCO Intangible Cultural Heritage. Look for hand-stitched white Pag needle lace made without paper patterns, crimson honey-dough Licitar hearts in Zagreb and Zagorje gifted as tokens of affection, and Hvar’s delicate lace woven from wild agave thread.',
    translations: {
      sr: {
        title: 'Paška čipka, licitarska srca i UNESCO-ovi zanati',
        description: 'Hrvatska je među najbogatijim europskim zemljama po UNESCO-ovoj nematerijalnoj baštini: od ručno šivane paške čipke i crvenih zagrebačkih licitarskih srca do hvarske čipke od niti agave.',
      },
      es: {
        title: 'Encaje de Pag, corazones Licitar y oficios UNESCO',
        description: 'Croacia posee uno de los mayores patrimonios inmateriales de la UNESCO en Europa: el encaje de aguja de Pag, los corazones rojos Licitar de Zagreb y el delicado encaje de agave de Hvar.',
      },
      de: {
        title: 'Pager Spitze, Licitar-Herzen & UNESCO-Handwerk',
        description: 'Kroatien zählt zu den reichsten Ländern Europas an UNESCO-Kulturerbe: handgenähte Pager Spitze, rote Lebkuchen-Licitar-Herzen aus Zagreb und Zagorje sowie feinste Agavenspitze aus Hvar.',
      },
      ru: {
        title: 'Пажское кружево, сердца лицитар и ремёсла ЮНЕСКО',
        description: 'Хорватия — один из европейских лидеров по числу традиций в списке ЮНЕСКО: пажское игольное кружево, алые медовые пряники-сердца «лицитар» в Загребе и кружево из волокон агавы на Хваре.',
      },
      zh: {
        title: '帕格蕾丝、红心姜饼与克罗地亚非遗手作',
        description: '克罗地亚拥有欧洲最丰富的联合国非遗宝库之一：无需图纸纯手工缝制的帕格针织蕾丝、萨格勒布象征爱意的深红蜂蜜姜饼“Licitar”，以及赫瓦尔修道院用野生龙舌兰纤维织就的纤细蕾丝。',
      },
    },
  },
  {
    id: 'hr-12',
    category: 'Gastronomy',
    title: 'Istria’s Liquid Gold & Seasonal Truffle Calendar',
    description: 'Northern Istria around Buje, Vodnjan, and Motovun has been named the world’s top extra-virgin olive oil region multiple years running. Taste peppery single-varietal Istarska Bjelica or Buža oils straight from family mills—and remember white truffles peak in October–November while black truffles shine year-round.',
    translations: {
      sr: {
        title: 'Istarsko tekuće zlato i kalendar tartufa',
        description: 'Istra je godinama proglašavana najboljom svjetskom regijom ekstra djevičanskih maslinovih ulja. Kušajte monosortnu Istarsku bjelicu ili Bužu izravno u obiteljskim uljarama — a bijeli tartuf doživite u listopadu i studenom.',
      },
      es: {
        title: 'El oro líquido de Istria y el calendario de la trufa',
        description: 'Istria ha sido elegida reiteradamente mejor región mundial de aceite de oliva virgen extra. Pruebe aceites monovarietales en almazaras familiares y recuerde que la trufa blanca alcanza su apogeo en octubre y noviembre.',
      },
      de: {
        title: 'Istriens flüssiges Gold & der Trüffelkalender',
        description: 'Istrien wurde wiederholt zur weltweit besten Olivenölregion gekürt. Verkosten Sie sortenreine Öle direkt in Familienmühlen – und beachten Sie: Weißer Trüffel hat von Oktober bis November Hochsaison.',
      },
      ru: {
        title: 'Жидкое золото Истрии и календарь трюфелей',
        description: 'Истрия неоднократно признавалась лучшим в мире регионом оливкового масла первого отжима. Попробуйте моносортовые масла на семейных маслобойнях, а за белым трюфелем приезжайте в октябре–ноябре.',
      },
      zh: {
        title: '伊斯特拉“液体黄金”橄榄油与松露季',
        description: '伊斯特拉多次获评全球顶级特级初榨橄榄油产区。建议在家族油坊品尝带辛香回甘的单一品种橄榄油；若专程寻访白松露，10至11月是黄金赏味期，黑松露则四季皆有。',
      },
    },
  },
  {
    id: 'hr-13',
    category: 'Practical',
    title: 'Island Catamarans vs. Car Ferries',
    description: 'Croatia’s island network runs like clockwork—yet passenger-only fast catamarans (Jadrolinija, Krilo) sell out quickly on summer mornings between Split, Hvar, Korčula, and Dubrovnik. Book catamaran seats online 2–5 days ahead, whereas car ferries board in queue order and require arriving 45–60 minutes early in peak season.',
    translations: {
      sr: {
        title: 'Brzi katamarani i trajekti prema otocima',
        description: 'Otočne linije prometuju pouzdano, no brzi putnički katamarani (Jadrolinija, Krilo) na ruti Split–Hvar–Korčula–Dubrovnik ljeti se brzo rasprodaju. Kupite kartu 2–5 dana ranije, a za trajekt s vozilom stignite 45–60 minuta prije isplovljavanja.',
      },
      es: {
        title: 'Catamaranes rápidos frente a ferris de vehículos',
        description: 'Los catamaranes rápidos de pasajeros (Jadrolinija, Krilo) entre Split, Hvar, Korčula y Dubrovnik se agotan pronto en verano: reserve con 2–5 días de antelación y llegue 45–60 minutos antes para ferris con coche.',
      },
      de: {
        title: 'Schnellkatamarane vs. Autofähren zu den Inseln',
        description: 'Schnelle Personenkatamarane (Jadrolinija, Krilo) zwischen Split, Hvar, Korčula und Dubrovnik sind im Sommer rasch ausgebucht – buchen Sie 2–5 Tage im Voraus und planen Sie bei Autofähren 45–60 Minuten Puffer ein.',
      },
      ru: {
        title: 'Скоростные катамараны и автомобильные паромы',
        description: 'Скоростные пассажирские катамараны (Jadrolinija, Krilo) между Сплитом, Хваром, Корчулой и Дубровником летом раскупают заранее — бронируйте за 2–5 дней, а на автопаром приезжайте за 45–60 минут.',
      },
      zh: {
        title: '海岛快艇与汽车渡轮乘船贴士',
        description: '夏季往返斯普利特、赫瓦尔、科尔丘拉和杜布罗夫尼克的高速客运双体船（Jadrolinija、Krilo）极易售罄，建议提前2至5天在线购票；自驾搭乘汽车渡轮则需在旺季提前45至60分钟排队候船。',
      },
    },
  },
  {
    id: 'hr-14',
    category: 'Practical',
    title: 'Crystal Pebble Coves, Water Shoes & Sea Etiquette',
    description: 'Most Croatian beaches are gleaming white limestone pebbles or flat sun-warmed rock ledges rather than sand—which is why the Adriatic stays transparently clear. Pack simple rubber water shoes to protect your feet from limestone ledges and sea urchins (a natural sign of pristine water), and always swim inside buoyed zones.',
    translations: {
      sr: {
        title: 'Šljunčane uvale, obuća za more i bonton na plaži',
        description: 'Većina hrvatskih plaža je šljunčana ili kamena, zbog čega je Jadran iznimno bistar. Ponesite laganu obuću za more zbog kamenih ploča i morskih ježinaca (prirodnog znaka čistog mora) te plivajte unutar označenih zona.',
      },
      es: {
        title: 'Calas de guijarros, escarpines y etiqueta de baño',
        description: 'Las playas croatas suelen ser de guijarros blancos o losas de piedra caliza, razón de su agua cristalina. Lleve escarpines para mayor comodidad y erizos de mar (señal de agua pura), y nade dentro de las boyas.',
      },
      de: {
        title: 'Kiesbuchten, Badeschuhe & Meer-Etikette',
        description: 'Kroatiens Strände bestehen meist aus weißem Kiesel oder sonnenwarmen Felsplatten – darum ist die Adria so glasklar. Badeschuhe schützen vor Steinen und Seeigeln (einem Zeichen reinster Wasserqualität).',
      },
      ru: {
        title: 'Галечные бухты, аквашузы и правила купания',
        description: 'Большинство пляжей Хорватии — белая галька и гладкие каменные плиты, благодаря чему море идеально прозрачно. Возьмите аквашузы для удобства и защиты от морских ежей (признак чистейшей воды).',
      },
      zh: {
        title: '水晶卵石海湾、涉水鞋与海滨礼仪',
        description: '克罗地亚海岸多为洁白石灰岩卵石滩与平缓岩台，这正是亚得里亚海清澈见底的秘诀。建议携带轻便涉水鞋以防礁石与海胆（洁净海域的天然标志），并始终在浮标安全区内游泳。',
      },
    },
  },
];

// ============================================================================
// 3. CROATIA LOCAL WISDOM (14 Cards — Tab 3 "Did You Know" of Briefings)
// ============================================================================
export const CROATIA_DID_YOU_KNOW: DidYouKnow[] = [
  {
    id: 'hr-fact-01',
    fact: 'Croatia’s Adriatic coast counts 1,244 islands, islets, and reefs—yet fewer than 50 are permanently inhabited.',
    whyItMatters: 'Even in midsummer, a 20-minute wooden boat ride or private skipper outing brings you to silent turquoise coves with zero roads and zero crowds.',
    translations: {
      sr: {
        fact: 'Hrvatski Jadran broji 1.244 otoka, otočića i hridi — a manje od 50 ih je stalno naseljeno.',
        whyItMatters: 'Čak i usred ljeta kratka plovidba lokalnom brodicom vodi do tihih tirkiznih uvala bez cesta i bez gužve.',
      },
      es: {
        fact: 'La costa adriática de Croacia suma 1.244 islas, islotes y arrecifes, pero menos de 50 están habitados permanentemente.',
        whyItMatters: 'Incluso en pleno verano, una breve travesía en barco permite descubrir calas turquesas silenciosas y vírgenes.',
      },
      de: {
        fact: 'Kroatiens Adriaküste zählt 1.244 Inseln, Inselchen und Riffe – doch weniger als 50 sind dauerhaft bewohnt.',
        whyItMatters: 'Selbst im Hochsommer genügt eine kurze Bootsfahrt, um menschenleere türkisblaue Buchten ohne Straßen zu erreichen.',
      },
      ru: {
        fact: 'У берегов Хорватии насчитывается 1 244 острова, островка и рифа, и лишь менее 50 из них постоянно обитаемы.',
        whyItMatters: 'Даже в разгар лета короткая морская прогулка открывает тихие бирюзовые бухты без дорог и толп.',
      },
      zh: {
        fact: '克罗地亚亚得里亚海岸拥有1,244座岛屿、礁屿与岩礁，但常住人口岛屿不足50座。',
        whyItMatters: '即便盛夏旺季，只需二十分钟木船航程，便能独享无车无人的静谧翡翠海湾。',
      },
    },
  },
  {
    id: 'hr-fact-02',
    fact: 'Dubrovnik enacted the world’s first mandatory maritime quarantine law in 1377.',
    whyItMatters: 'The historic stone Lazareti outside Ploče Gate still stand today as a quiet cultural hub overlooking the Old Port.',
    translations: {
      sr: {
        fact: 'Dubrovnik je 1377. godine donio prvi zakon o obveznoj pomorskoj karanteni na svijetu.',
        whyItMatters: 'Povijesni kameni Lazareti kraj Vrata od Ploča i danas stoje iznad stare luke kao mirno kulturno središte.',
      },
      es: {
        fact: 'Dubrovnik promulgó en 1377 la primera ley mundial de cuarentena marítima obligatoria.',
        whyItMatters: 'Los históricos Lazareti de piedra junto a la Puerta de Ploče siguen en pie como un sereno espacio cultural.',
      },
      de: {
        fact: 'Dubrovnik erließ 1377 das weltweit erste verbindliche Seequarantänegesetz.',
        whyItMatters: 'Die historischen Stein-Lazareti vor dem Ploče-Tor stehen bis heute als ruhiger Kulturort oberhalb des Alten Hafens.',
      },
      ru: {
        fact: 'Дубровник в 1377 году принял первый в мире закон об обязательном морском карантине.',
        whyItMatters: 'Старинные каменные Лазареты у ворот Плоче сегодня работают как атмосферное культурное пространство над старой гаванью.',
      },
      zh: {
        fact: '杜布罗夫尼克于1377年颁布了世界上第一部强制海事检疫法。',
        whyItMatters: '普洛切城门外古老的石砌拉扎雷蒂检疫所至今完好，已化作俯瞰老港的宁静艺术空间。',
      },
    },
  },
  {
    id: 'hr-fact-03',
    fact: 'Šibenik’s Cathedral of St. James is the largest church on Earth built solely from interlocking stone—with zero mortar.',
    whyItMatters: 'Its exterior apse carries 71 expressive stone portraits of ordinary 15th-century Šibenik citizens rather than kings or saints.',
    translations: {
      sr: {
        fact: 'Šibenska katedrala sv. Jakova najveća je crkva na svijetu izgrađena isključivo od uklapanog kamena — bez ikakvog veziva.',
        whyItMatters: 'Njezinu vanjsku apsidu krasi 71 izražajna kamena glava običnih šibenskih građana iz 15. stoljeća.',
      },
      es: {
        fact: 'La Catedral de Santiago de Šibenik es la mayor iglesia del mundo construida únicamente con piedra ensamblada sin mortero.',
        whyItMatters: 'Su ábside exterior exhibe 71 retratos tallados de ciudadanos corrientes del siglo XV en lugar de reyes.',
      },
      de: {
        fact: 'Die Kathedrale St. Jakob in Šibenik ist die größte Kirche der Welt, die rein aus verzahntem Stein ohne Mörtel gebaut wurde.',
        whyItMatters: 'An ihrer Außenapsis blicken 71 ausdrucksstarke Porträts ganz gewöhnlicher Bürger des 15. Jahrhunderts herab.',
      },
      ru: {
        fact: 'Собор Святого Иакова в Шибенике — крупнейший в мире храм, сложенный исключительно из камня без единого грамма раствора.',
        whyItMatters: 'На его внешнем фризе высечен 71 живой портрет обычных горожан XV века.',
      },
      zh: {
        fact: '希贝尼克圣雅各布大教堂是世界上最大的纯石材无砂浆榫卯教堂。',
        whyItMatters: '教堂外墙环绕着71尊15世纪普通市民的逼真石雕头像，而非帝王或圣徒。',
      },
    },
  },
  {
    id: 'hr-fact-04',
    fact: 'Croatia joined both the Eurozone (€) and Europe’s border-free Schengen Area on January 1, 2023.',
    whyItMatters: 'Travelers pay seamlessly in Euros everywhere and drive freely across the Slovenian and Hungarian borders without passport queues.',
    translations: {
      sr: {
        fact: 'Hrvatska je 1. siječnja 2023. istodobno ušla u eurozonu (€) i šengenski prostor bez unutarnjih granica.',
        whyItMatters: 'Plaćanje je posvuda jednostavno u eurima, a prijelazi prema Sloveniji i Mađarskoj protječu bez graničnih zastoja.',
      },
      es: {
        fact: 'Croacia adoptó el euro (€) e ingresó en el espacio Schengen sin fronteras el 1 de enero de 2023.',
        whyItMatters: 'Se paga cómodamente en euros en todo el país y se cruza desde Eslovenia o Hungría sin controles fronterizos.',
      },
      de: {
        fact: 'Kroatien trat am 1. Januar 2023 gleichzeitig dem Euro-Raum (€) und dem grenzenlosen Schengen-Raum bei.',
        whyItMatters: 'Sie zahlen überall bequem in Euro und reisen ohne Grenzkontrollen aus Slowenien oder Ungarn ein.',
      },
      ru: {
        fact: '1 января 2023 года Хорватия одновременно перешла на евро (€) и вошла в Шенгенскую зону.',
        whyItMatters: 'Повсюду действует единая валюта евро, а границы со Словенией и Венгрией проходятся без пограничного контроля.',
      },
      zh: {
        fact: '克罗地亚于2023年1月1日同步加入欧元区（€）与申根区。',
        whyItMatters: '全国统一使用欧元支付，从斯洛文尼亚或匈牙利自驾入境无需边境排队查验。',
      },
    },
  },
  {
    id: 'hr-fact-05',
    fact: 'Hum in central Istria holds the traditional title of the smallest town in the world—with roughly 30 residents.',
    whyItMatters: 'Its two cobbled streets inside medieval walls still elect a ceremonial town prefect each June by carving votes into a wooden tally stick.',
    translations: {
      sr: {
        fact: 'Hum u središnjoj Istri nosi naslov najmanjeg grada na svijetu s tek tridesetak stanovnika.',
        whyItMatters: 'U dvjema kamenim ulicama unutar srednjovjekovnih zidina svakoga lipnja i dalje se na drveni štap urezuju glasovi za izbor župana.',
      },
      es: {
        fact: 'Hum, en el interior de Istria, ostenta el título tradicional de la ciudad más pequeña del mundo, con unos 30 vecinos.',
        whyItMatters: 'Cada junio sus habitantes aún eligen alcalde simbólico tallando sus votos en una vara de madera.',
      },
      de: {
        fact: 'Hum im Herzen Istriens trägt traditionell den Titel der kleinsten Stadt der Welt – mit rund 30 Einwohnern.',
        whyItMatters: 'Jeden Juni wählen die Bürger noch heute ihren Vorsteher, indem sie Stimmen in einen Holzstab kerben.',
      },
      ru: {
        fact: 'Хум в центральной Истрии традиционно называют самым маленьким городом мира — здесь живёт около 30 человек.',
        whyItMatters: 'В его двух мощёных улочках каждый июнь до сих пор выбирают градоначальника, делая зарубки на деревянном жезле.',
      },
      zh: {
        fact: '伊斯特拉内陆的胡姆镇常驻人口仅约三十人，素有“世界最小城镇”之称。',
        whyItMatters: '城墙内仅有的两条石板街至今保留着每年六月在木棍上刻痕计票推选镇长的古老习俗。',
      },
    },
  },
  {
    id: 'hr-fact-06',
    fact: 'Plitvice Lakes’ sixteen turquoise terraces are alive—growing a few millimetres of natural travertine stone every year.',
    whyItMatters: 'Microscopic algae and mosses trap dissolved limestone from rushing water, constantly sculpting new waterfalls and emerald pools.',
    translations: {
      sr: {
        fact: 'Šesnaest tirkiznih jezera Plitvica živi su sustav čije sedrene barijere rastu nekoliko milimetara svake godine.',
        whyItMatters: 'Mahovine i alge talože otopljeni vapnenac iz krške vode i neprekidno oblikuju nove slapove i jezerca.',
      },
      es: {
        fact: 'Las dieciséis terrazas turquesas de Plitvice están vivas y crecen varios milímetros de piedra travertino cada año.',
        whyItMatters: 'Musgos y algas fijan la caliza del agua kárstica, esculpiendo constantemente nuevas cascadas y lagunas.',
      },
      de: {
        fact: 'Die sechzehn türkisfarbenen Terrassen der Plitvicer Seen leben und wachsen jedes Jahr um einige Millimeter Travertin.',
        whyItMatters: 'Moose und Algen lagern Kalk aus dem Karstwasser ab und formen unaufhörlich neue Wasserfälle und Becken.',
      },
      ru: {
        fact: 'Шестнадцать бирюзовых озёр Плитвиц — живая система: их травертиновые барьеры растут на несколько миллиметров в год.',
        whyItMatters: 'Мхи и водоросли осаждают известняк из карстовых вод, постоянно создавая новые каскады и купели.',
      },
      zh: {
        fact: '普利特维采的十六座翡翠湖群是“活着的”地质奇观，钙华堤坝每年仍在自然生长数毫米。',
        whyItMatters: '微小的苔藓与藻类不断凝结喀斯特溪流中的碳酸钙，日复一日地雕琢出全新的瀑布与碧潭。',
      },
    },
  },
  {
    id: 'hr-fact-07',
    fact: 'Croatia safeguards over 130 indigenous grape varieties—including Crljenak Kaštelanski, the genetic ancestor of California Zinfandel.',
    whyItMatters: 'Each coastal region pours its own unmistakable signature: Malvazija in Istria, Žlahtina on Krk, Pošip on Korčula, and bold Plavac Mali on Pelješac.',
    translations: {
      sr: {
        fact: 'Hrvatska čuva više od 130 autohtonih sorti grožđa — uključujući Crljenak kaštelanski, izvornog pretka kalifornijskog Zinfandela.',
        whyItMatters: 'Svaka regija ima svoj vinski potpis: Malvaziju u Istri, Žlahtinu na Krku, Pošip na Korčuli i snažni Plavac Mali na Pelješcu.',
      },
      es: {
        fact: 'Croacia protege más de 130 variedades autóctonas de uva, incluida la Crljenak Kaštelanski, ancestro genético del Zinfandel.',
        whyItMatters: 'Cada región brilla con cepas propias: Malvazija en Istria, Žlahtina en Krk, Pošip en Korčula y Plavac Mali en Pelješac.',
      },
      de: {
        fact: 'Kroatien bewahrt über 130 autochthone Rebsorten – darunter Crljenak Kaštelanski, den genetischen Vorfahren des Zinfandel.',
        whyItMatters: 'Jede Region glänzt mit eigenem Charakter: Malvazija in Istrien, Žlahtina auf Krk, Pošip auf Korčula und Plavac Mali auf Pelješac.',
      },
      ru: {
        fact: 'В Хорватии сохранилось более 130 автохтонных сортов винограда, включая Црленак Каштеланский — генетического предка калифорнийского Зинфанделя.',
        whyItMatters: 'У каждого региона свой винный стиль: Мальвазия в Истрии, Жлахтина на Крке, Пошип на Корчуле и Плавац Мали на Пелешаце.',
      },
      zh: {
        fact: '克罗地亚保留着超过130种本土酿酒葡萄，其中包括加州仙粉黛（Zinfandel）的基因始祖卡什泰拉红葡萄。',
        whyItMatters: '每个产区都有不可复制的风土代表：伊斯特拉的马尔瓦齐亚、克尔克岛的日拉赫蒂纳、科尔丘拉的波希普与佩列沙茨的小普拉瓦茨。',
      },
    },
  },
  {
    id: 'hr-fact-08',
    fact: 'Slavoljub Penkala patented the world’s first mechanical pencil and solid-ink fountain pen in Zagreb in 1906.',
    whyItMatters: 'His workshop near Zagreb’s Lower Town sparked a century of Croatian invention and still lends its name ("penkala") to pens in everyday Croatian.',
    translations: {
      sr: {
        fact: 'Slavoljub Penkala patentirao je u Zagrebu 1906. prvu mehaničku olovku i nalivpero s krutom tintom na svijetu.',
        whyItMatters: 'Njegova zagrebačka radionica pokrenula je slavnu tradiciju inovacija, a riječ „penkala“ i danas se koristi u svakodnevnom govoru.',
      },
      es: {
        fact: 'Slavoljub Penkala patentó en Zagreb en 1906 el primer portaminas mecánico y la primera pluma estilográfica de tinta sólida del mundo.',
        whyItMatters: 'Su taller en el centro de Zagreb inspiró décadas de innovación y dio origen a la palabra cotidiana «penkala».',
      },
      de: {
        fact: 'Slavoljub Penkala patentierte 1906 in Zagreb den weltweit ersten mechanischen Druckbleistift und den ersten Füllfederhalter mit fester Tinte.',
        whyItMatters: 'Seine Zagreber Werkstatt begründete eine stolze Erfindertradition – bis heute heißen Stifte im Alltag oft „penkala“.',
      },
      ru: {
        fact: 'Славолюб Пенкала запатентовал в Загребе в 1906 году первый в мире механический карандаш и первую перьевую ручку с твёрдыми чернилами.',
        whyItMatters: 'Его мастерская в центре Загреба дала старт целой эпохе изобретений, а слово «пенкала» до сих пор живёт в хорватском языке.',
      },
      zh: {
        fact: '1906年，斯拉沃柳布·彭卡拉在萨格勒布申请了世界首支自动铅笔与固体墨水钢笔专利。',
        whyItMatters: '他在萨格勒布下城的工作室开启了克罗地亚百年发明史，至今当地日常口语仍常把钢笔亲切地称作“Penkala”。',
      },
    },
  },
  {
    id: 'hr-fact-09',
    fact: 'Pag Island’s Paški sir owes its prized crystalline saltiness directly to winter bura winds spraying sea mist onto wild sage.',
    whyItMatters: 'Hardy indigenous Pag sheep graze on salt-dusted coastal herbs, producing a complex aged cheese best savoured alongside figs and local wine.',
    translations: {
      sr: {
        fact: 'Paški sir duguje svoju glasovitu slanu aromu zimskoj buri koja posolicom prekriva otočnu kadulju i smilje.',
        whyItMatters: 'Autohtone paške ovce pasu ljekovito bilje obogaćeno morskom soli, dajući izniman tvrdi sir koji se savršeno slaže sa smokvama i vinom.',
      },
      es: {
        fact: 'El queso Paški sir debe su toque salino cristalino al viento bura que rocía sal marina sobre la salvia silvestre de la isla de Pag.',
        whyItMatters: 'Las ovejas autóctonas pastan estas hierbas saladas y producen uno de los quesos curados más premiados del Mediterráneo.',
      },
      de: {
        fact: 'Der berühmte Paški sir verdankt seine feine Salznote der Winter-Bura, die wilden Salbei auf Pag mit feinem Meeresgischt überzieht.',
        whyItMatters: 'Die genügsamen Inselschafe fressen diese aromatischen Kräuter und liefern einen der edelsten Hartkäse des Mittelmeers.',
      },
      ru: {
        fact: 'Знаменитый Пажский сыр обязан своим пикантным вкусом зимней буре, покрывающей дикий шалфей острова Паг морской солью.',
        whyItMatters: 'Местные овцы пасутся на этих ароматных травах, давая один из самых титулованных выдержанных сыров Средиземноморья.',
      },
      zh: {
        fact: '帕格羊奶酪独特的海盐结晶风味，直接源自冬季布拉风把亚得里亚海盐雾吹落在野生鼠尾草牧场上。',
        whyItMatters: '耐寒的帕格本土绵羊啃食沾满海盐的香草，酿就了屡获世界金奖的醇厚陈年奶酪。',
      },
    },
  },
  {
    id: 'hr-fact-10',
    fact: 'Zagreb’s historic Upper Town Funicular covers just 66 metres in 64 seconds—one of the world’s shortest public funiculars.',
    whyItMatters: 'Operating since 1890, its pale-blue cabins offer a charming one-minute link between lively Lower Town shopping streets and quiet medieval Gradec.',
    translations: {
      sr: {
        fact: 'Zagrebačka uspinjača prelazi svega 66 metara u 64 sekunde te je jedna od najkraćih javnih uspinjača na svijetu.',
        whyItMatters: 'U pogonu od 1890., njezini plavi vagoni u jednoj minuti povezuju živahnu Ilicu s mirnim srednjovjekovnim Gornjim gradom.',
      },
      es: {
        fact: 'El funicular de Zagreb recorre solo 66 metros en 64 segundos, siendo uno de los más cortos del mundo.',
        whyItMatters: 'En servicio desde 1890, sus vagones azules unen en un minuto la animada Ciudad Baja con la tranquila Ciudad Alta.',
      },
      de: {
        fact: 'Die Zagreber Standseilbahn überwindet nur 66 Meter in 64 Sekunden – eine der kürzesten öffentlichen Standseilbahnen der Welt.',
        whyItMatters: 'Seit 1890 verbinden die hellblauen Waggons die lebendige Unterstadt in einer Minute mit der ruhigen Oberstadt.',
      },
      ru: {
        fact: 'Загребский фуникулёр преодолевает всего 66 метров за 64 секунды и считается одним из самых коротких в мире.',
        whyItMatters: 'С 1890 года его голубые вагончики за одну минуту поднимают гостей из оживлённого Нижнего города в тихий Верхний город.',
      },
      zh: {
        fact: '萨格勒布老城缆车全长仅66米、单程64秒，是世界上最短的公共交通缆车之一。',
        whyItMatters: '自1890年通车以来，这列淡蓝色车厢仅需一分钟便能带您从繁华下城步入静谧的中世纪上城。',
      },
    },
  },
  {
    id: 'hr-fact-11',
    fact: 'Korčula’s 1214 Town Statute is among the earliest surviving municipal legal codes in Europe.',
    whyItMatters: 'Over eight centuries ago it already regulated sustainable forestry, stone urban planning, and maritime trade across the island.',
    translations: {
      sr: {
        fact: 'Korčulanski statut iz 1214. godine jedan je od najstarijih sačuvanih gradskih zakonika u Europi.',
        whyItMatters: 'Još prije osam stoljeća uređivao je održivo šumarstvo, kamenu gradnju ulica i pomorsku trgovinu otoka.',
      },
      es: {
        fact: 'El Estatuto de Korčula de 1214 es uno de los códigos legales municipales más antiguos que se conservan en Europa.',
        whyItMatters: 'Hace ocho siglos ya regulaba la protección forestal, el trazado urbano y el comercio marítimo isleño.',
      },
      de: {
        fact: 'Das Stadtstatut von Korčula aus dem Jahr 1214 zählt zu den ältesten erhaltenen Stadtrechten Europas.',
        whyItMatters: 'Schon vor über 800 Jahren regelte es nachhaltige Forstwirtschaft, Steinbauweise und den Seehandel der Insel.',
      },
      ru: {
        fact: 'Корчульский статут 1214 года — один из древнейших сохранившихся городских сводов законов в Европе.',
        whyItMatters: 'Уже восемь веков назад он регулировал охрану лесов, каменную застройку и морскую торговлю острова.',
      },
      zh: {
        fact: '颁布于1214年的《科尔丘拉城市法典》是欧洲现存最古老的市政成文法典之一。',
        whyItMatters: '早在八百多年前，它便已明文规范岛屿森林保护、石砌街道规划与海上贸易秩序。',
      },
    },
  },
  {
    id: 'hr-fact-12',
    fact: 'Split’s Peristyle square is guarded by a genuine 3,500-year-old black granite Egyptian sphinx.',
    whyItMatters: 'Emperor Diocletian imported twelve original sphinxes from Luxor to adorn his Dalmatian retirement palace—this finest survivor still greets morning coffee drinkers.',
    translations: {
      sr: {
        fact: 'Splitski Peristil čuva izvorna egipatska sfinga od crnog granita stara 3.500 godina.',
        whyItMatters: 'Car Dioklecijan dopremio je dvanaest sfingi iz Egipta za svoju palaču, a ova najočuvanija i danas dočekuje jutarnje šetače.',
      },
      es: {
        fact: 'El Peristilo de Split está custodiado por una auténtica esfinge egipcia de granito negro de 3.500 años.',
        whyItMatters: 'El emperador Diocleciano trajo doce esfinges desde Egipto para su palacio dálmata y esta pieza excepcional sigue presidiendo la plaza.',
      },
      de: {
        fact: 'Der Peristyl in Split wird von einer echten 3.500 Jahre alten ägyptischen Sphinx aus schwarzem Granit bewacht.',
        whyItMatters: 'Kaiser Diokletian ließ zwölf Sphingen aus Ägypten in seinen Palast bringen – dieses besterhaltene Exemplar begrüßt noch heute die Morgenbesucher.',
      },
      ru: {
        fact: 'Перистиль Сплита охраняет подлинный 3500-летний египетский сфинкс из чёрного гранита.',
        whyItMatters: 'Император Диоклетиан привёз двенадцать сфинксов из Египта для своего дворца, и этот прекрасно сохранившийся памятник стоит на площади по сей день.',
      },
      zh: {
        fact: '守护斯普利特列柱广场的，是一尊货真价实的三千五百年前古埃及黑花岗岩狮身人面像。',
        whyItMatters: '当年戴克里先皇帝从埃及运来十二尊狮身人面像装点行宫，这座保存最完好的珍品至今静静陪伴晨间饮客。',
      },
    },
  },
  {
    id: 'hr-fact-13',
    fact: 'Cold submarine freshwater springs beneath Kvarner Bay give Volosko’s wild scampi their famous delicate sweetness.',
    whyItMatters: 'Local fishermen still trap Kvarner scampi individually in woven creels rather than trawling—preserving both sea-floor ecology and pristine texture.',
    translations: {
      sr: {
        fact: 'Hladne podmorske vrulje Kvarnerskog zaljeva daju kvarnerskim škampima iz Voloskog njihovu čuvenu slatkoću.',
        whyItMatters: 'Lokalni ribari i dalje love kvarnerskog škampa vršama umjesto koćama, čuvajući i podmorje i besprijekornu kvalitetu mesa.',
      },
      es: {
        fact: 'Los manantiales submarinos fríos de la bahía de Kvarner confieren a las cigalas de Volosko su célebre dulzura.',
        whyItMatters: 'Los pescadores locales siguen capturándolas con nasas artesanales, protegiendo el fondo marino y su textura impecable.',
      },
      de: {
        fact: 'Kalte unterseeische Süßwasserquellen in der Kvarner Bucht verleihen den Scampi von Volosko ihre berühmte Süße.',
        whyItMatters: 'Lokale Fischer fangen sie noch heute schonend mit Reusen statt Schleppnetzen – für reine Qualität und gesunde Meeresböden.',
      },
      ru: {
        fact: 'Холодные подводные пресные ключи залива Кварнер придают знаменитым скампи из Волоско нежнейшую сладость.',
        whyItMatters: 'Местные рыбаки до сих пор ловят их щадящими ловушками, сохраняя и морское дно, и безупречный вкус.',
      },
      zh: {
        fact: '克瓦内尔湾海底涌出的冰冷淡水泉，孕育了沃洛斯科野生海螯虾闻名欧洲的清甜口感。',
        whyItMatters: '当地渔民至今坚持使用传统编织虾笼单只捕捞，既呵护海床生态，又留住了鲜嫩弹牙的绝佳肉质。',
      },
    },
  },
  {
    id: 'hr-fact-14',
    fact: 'Mali Lošinj was officially proclaimed a Climatic Health Sanctuary in 1892 for its pine-and-sea aerosol air.',
    whyItMatters: 'More than 1,000 aromatic Mediterranean plant species and 250 kilometres of coastal pine trails turn a simple walk into natural thalassotherapy.',
    translations: {
      sr: {
        fact: 'Mali Lošinj proglašen je klimatskim lječilištem 1892. zbog spoja morskog aerosola i stoljetnih borovih šuma.',
        whyItMatters: 'Više od tisuću aromatičnih biljnih vrsta i 250 kilometara šetnica pretvaraju svaku šetnju uz more u prirodnu terapiju.',
      },
      es: {
        fact: 'Mali Lošinj fue declarado santuario climático de salud en 1892 por su aire puro de pinos y aerosol marino.',
        whyItMatters: 'Más de mil especies aromáticas y 250 kilómetros de senderos costeros convierten cada paseo en talasoterapia natural.',
      },
      de: {
        fact: 'Mali Lošinj wurde 1892 wegen seiner einzigartigen Mischung aus Pinienharz und Meeresaerosol zum Luftkurort erklärt.',
        whyItMatters: 'Über 1.000 aromatische Pflanzenarten und 250 Kilometer Küstenwege machen jeden Spaziergang zur natürlichen Wohlfühlkur.',
      },
      ru: {
        fact: 'Мали-Лошинь в 1892 году был официально признан климатическим курортом благодаря воздуху хвои и морского аэрозоля.',
        whyItMatters: 'Более тысячи ароматных растений и 250 километров прибрежных троп превращают обычную прогулку в естественную талассотерапию.',
      },
      zh: {
        fact: '小洛希尼因松针芬芳与海盐气溶胶的完美融合，早在1892年便获官方册封为气候疗养胜地。',
        whyItMatters: '岛上生长着逾千种地中海芳香植物，250公里海岸松林步道让每一次漫步都成为天然海洋疗愈。',
      },
    },
  },
];

// ============================================================================
// 4. CROATIA SOCIAL CODES & LOCAL EXPRESSIONS (6 Cards — Tab 4 SlangCrypt)
//    Note: Strictly Latin script (Croatian does not use Cyrillic).
// ============================================================================
export const CROATIA_SLANG_TERMS: SlangTerm[] = [
  {
    id: 'fjaka',
    word: 'Fjaka',
    cyrillic: 'Fjaka',
    phonetic: 'FYAH-kah',
    meaning: {
      en: 'Sublime Dalmatian stillness / Sweet effortless calm',
      sr: 'Uzvišeno stanje bezbrižnog dalmatinskog mira',
      es: 'Calma sublime dálmata / Dulce quietud sin esfuerzo',
      de: 'Süße dalmatinische Gelassenheit / Schwerelose Ruhe',
      ru: 'Светлый далматинский покой / Безмятежная нега',
      zh: '达尔马提亚式淡然静谧 / 卸下疲惫的惬意放空',
    },
    nuance: {
      en: 'Unique to Dalmatia’s coast and islands, "fjaka" is neither laziness nor sleepiness—it is a warm afternoon blessing where hurry evaporates beneath sunlit pines and Adriatic breeze.',
      sr: 'Jedinstvena dalmatinska riječ koja ne znači lijenost, nego blaženo stanje duha i tijela kad pod suncem i maestralom nestane svaka žurba.',
      es: 'Exclusiva de la costa dálmata, la «fjaka» no es pereza sino un estado casi meditativo en el que el tiempo se detiene bajo el sol del Adriático.',
      de: 'Nur an der dalmatinischen Küste zu Hause: „Fjaka“ ist keine Trägheit, sondern ein beinahe meditativer Zustand, in dem jede Eile in der Sonne schmilzt.',
      ru: 'Уникальное далматинское слово: «фьяка» — не лень, а благодатное состояние душевного штиля, когда спешка растворяется в морском бризе.',
      zh: '达尔马提亚海岸独有的哲学词汇，“Fjaka”绝非懒散，而是在明媚海风与松影下让时间静止、心神彻底松弛的至美状态。',
    },
    etiquetteTips: {
      en: 'Between 14:00 and 16:30 on hot summer days, island shops and stone alleys grow hushed. Embrace fjaka with a shaded espresso or swim rather than trying to pack in errands.',
      sr: 'Između 14:00 i 16:30 za ljetnih vrućina otočne kale prirodno utihnu — prigrlite fjaku u hladu uz kavu ili kupanje umjesto žurbe.',
      es: 'Entre las 14:00 y las 16:30 en verano, las islas se aquietan: abrace la fjaka con un baño tranquilo o una sobremesa a la sombra.',
      de: 'Zwischen 14:00 und 16:30 Uhr werden Inselgassen im Sommer ganz still – genießen Sie die Fjaka im Schatten oder beim Schwimmen statt Termine zu jagen.',
      ru: 'С 14:00 до 16:30 в летний зной островные улочки затихают — разделите фьяку в тени с кофе или у моря вместо спешки по делам.',
      zh: '夏日午后两点至四点半，海岛小巷会自然沉静下来。与其赶行程，不如顺应这份“Fjaka”，在树荫下小憩或下海畅游。',
    },
    example: {
      en: 'Uhvatila me fjaka na rivi. (Dalmatian calm has gently caught up with me on the promenade.)',
      sr: 'Uhvatila me fjaka na rivi. (Obuzela me ugodna popodnevna mirnoća uz more.)',
      es: 'Uhvatila me fjaka na rivi. (Me ha atrapado la dulce calma en el paseo marítimo.)',
      de: 'Uhvatila me fjaka na rivi. (Mich hat an der Promenade die süße Fjaka erfasst.)',
      ru: 'Uhvatila me fjaka na rivi. (Меня накрыла светлая фьяка на набережной.)',
      zh: 'Uhvatila me fjaka na rivi.（在海滨步道上，一阵惬意的静谧温柔地拥抱了我。）',
    },
  },
  {
    id: 'pomalo',
    word: 'Pomalo',
    cyrillic: 'Pomalo',
    phonetic: 'poh-MAH-loh',
    meaning: {
      en: 'Take it easy / Little by little / No rush',
      sr: 'Pomalo / Bez žurbe / Korak po korak',
      es: 'Poco a poco / Con calma / Sin prisa',
      de: 'Immer langsam / Schritt für Schritt / Keine Eile',
      ru: 'Понемногу / Не спеша / Спокойно',
      zh: '慢慢来 / 不急不躁 / 循序渐进',
    },
    nuance: {
      en: 'Heard from Istria to Dubrovnik as both a greeting and a reassuring farewell. Ask a Dalmatian how life is going and the finest answer is simply: "A evo, pomalo."',
      sr: 'Čuje se od Istre do Dubrovnika i kao pozdrav i kao savjet. Na pitanje kako ide, najljepši lokalni odgovor glasi: „A evo, pomalo.“',
      es: 'Se escucha desde Istria hasta Dubrovnik como saludo y filosofía de vida. Ante un «¿qué tal?», la mejor respuesta local es: «A evo, pomalo».',
      de: 'Von Istrien bis Dubrovnik zugleich Gruß und Lebensmotto. Auf die Frage, wie es läuft, lautet die charmanteste Antwort: „A evo, pomalo.“',
      ru: 'Звучит от Истрии до Дубровника как приветствие и жизненное кредо. На вопрос «как дела?» лучший ответ по-хорватски — просто «Помало».',
      zh: '从伊斯特拉到杜布罗夫尼克，“Pomalo”既是日常问候也是告别祝福。若问当地人近况如何，最地道的回答莫过于一句笑意盈盈的“Pomalo”。',
    },
    etiquetteTips: {
      en: 'Never rush a family konoba waiter or ferry crew. Smiling and saying "Pomalo, nema žurbe" signals instant cultural grace and earns warmer local service.',
      sr: 'U obiteljskoj konobi nikada ne požurujte osoblje — smiren osmijeh i „Pomalo, nema žurbe“ uvijek otvaraju srdačniju dobrodošlicu.',
      es: 'Nunca apresure al camarero en una konoba familiar: una sonrisa y «Pomalo» abren puertas y sonrisas al instante.',
      de: 'Drängen Sie in einer Familien-Konoba nie zur Eile – ein freundliches „Pomalo“ zeugt von Stil und öffnet Herzen.',
      ru: 'Не торопите хозяев семейной конобы — искренняя улыбка и «Помало» сразу располагают к самому радушному приёму.',
      zh: '在家族石馆切勿催促上菜，微笑着说一句“Pomalo”，不仅展现极佳教养，也常能赢得最贴心的本地款待。',
    },
    example: {
      en: 'Pomalo, stižemo na zalazak! (Easy does it, we’ll make it in time for sunset!)',
      sr: 'Pomalo, stižemo na zalazak! (Bez žurbe, stižemo na vrijeme za zalazak sunca!)',
      es: 'Pomalo, stižemo na zalazak! (¡Con calma, llegamos a tiempo para el atardecer!)',
      de: 'Pomalo, stižemo na zalazak! (Ganz in Ruhe, wir schaffen es pünktlich zum Sonnenuntergang!)',
      ru: 'Pomalo, stižemo na zalazak! (Не спеша, мы успеем прямо к закату!)',
      zh: 'Pomalo, stižemo na zalazak!（慢慢来，我们一定能赶上日落！）',
    },
  },
  {
    id: 'spica',
    word: 'Špica',
    cyrillic: 'Špica',
    phonetic: 'SHPEE-tsah',
    meaning: {
      en: 'Zagreb’s Saturday coffee-and-stroll peak hour',
      sr: 'Zagrebačka subotnja jutarnja kava i šetnja centrom',
      es: 'La cita sabatina de café y paseo en el centro de Zagreb',
      de: 'Zagrebs samstäglicher Kaffee- und Flanier-Höhepunkt',
      ru: 'Субботний кофейный променад в центре Загреба',
      zh: '萨格勒布周六晨间咖啡与盛装漫步盛事',
    },
    nuance: {
      en: 'Rooted in Zagreb’s Central European café culture, "idemo na špicu" means dressing effortlessly well, claiming a sunny outdoor table around Cvjetni Trg, and lingering over coffee with friends.',
      sr: 'Duboko ukorijenjena u srednjoeuropsku kavanarsku tradiciju Zagreba, „idemo na špicu“ znači dotjerati se, sjesti na sunčanu terasu oko Cvjetnog trga i uživati u društvu.',
      es: 'Heredera de los cafés centroeuropeos, «idemo na špicu» invita a vestirse con estilo, sentarse al sol en Cvjetni Trg y disfrutar del sábado sin reloj.',
      de: 'Verwurzelt in der mitteleuropäischen Kaffeehaustradition bedeutet „idemo na špicu“, stilvoll über den Cvjetni Trg zu flanieren und stundenlang Kaffee zu genießen.',
      ru: 'Уходящая корнями в центральноевропейскую культуру кофеен, «шпица» — это субботний выход в свет на солнечные террасы Цветочной площади.',
      zh: '深植于中欧咖啡馆文化，“Idemo na špicu”意味着周六早晨优雅盛装，在花广场周边占一张阳光露台桌，与挚友伴着浓缩咖啡畅谈半日。',
    },
    etiquetteTips: {
      en: 'Order a "kava s mlijekom" (coffee with warm milk) or "produžena kava" (long espresso)—it is completely normal to linger for ninety minutes over a single cup and sparkling water.',
      sr: 'Naručite „kavu s mlijekom“ ili „produženu kavu“ — potpuno je prirodno sat i pol uživati uz jednu šalicu i čašu vode.',
      es: 'Pida una «kava s mlijekom» y tómese su tiempo: permanecer hora y media con una sola taza y un vaso de agua es totalmente habitual.',
      de: 'Bestellen Sie eine „kava s mlijekom“ – es gehört zum guten Ton, anderthalb Stunden entspannt bei einer Tasse und einem Glas Wasser zu verweilen.',
      ru: 'Закажите «kava s mlijekom» и не торопитесь: провести полтора часа за одной чашкой кофе со стаканом воды здесь совершенно естественно.',
      zh: '点一杯“kava s mlijekom（热奶咖啡）”即可，当地人配着一杯清水悠闲坐上一个半小时再正常不过，绝不会有人催单。',
    },
    example: {
      en: 'Vidimo se u subotu na špici! (See you Saturday at Špica!)',
      sr: 'Vidimo se u subotu na špici! (Vidimo se u subotu ujutro na kavi u centru!)',
      es: 'Vidimo se u subotu na špici! (¡Nos vemos el sábado en la špica!)',
      de: 'Vidimo se u subotu na špici! (Wir sehen uns am Samstag auf der Špica!)',
      ru: 'Vidimo se u subotu na špici! (Увидимся в субботу на шпице!)',
      zh: 'Vidimo se u subotu na špici!（周六晨间咖啡聚会见！）',
    },
  },
  {
    id: 'bok',
    word: 'Bok',
    cyrillic: 'Bok',
    phonetic: 'bohk',
    meaning: {
      en: 'Hi / Bye (warm Croatian everyday greeting)',
      sr: 'Bok! (Svakodnevni topli hrvatski pozdrav pri susretu i rastanku)',
      es: '¡Hola! / ¡Adiós! (saludo cotidiano croata)',
      de: 'Hallo / Tschüss (herzlicher kroatischer Alltagsgruß)',
      ru: 'Привет / Пока (тёплое хорватское приветствие)',
      zh: '你好 / 再见（最亲切的克罗地亚日常问候）',
    },
    nuance: {
      en: 'Heard everywhere in Zagreb, Istria, and Kvarner for both hello and goodbye. Along southern Dalmatia you will also hear "Bog" or the Italian-tinged "Ciao / Adio"—using "Bok" with a smile delights locals nationwide.',
      sr: 'Najčešći neformalni pozdrav u Zagrebu, Istri i na Kvarneru i pri dolasku i pri odlasku, dok se u Dalmaciji često čuje i „Bog“ ili „Evala“.',
      es: 'Se usa en todo el país tanto para saludar como para despedirse, especialmente en Zagreb, Istria y Kvarner.',
      de: 'Überall in Zagreb, Istrien und im Kvarner sowohl zur Begrüßung als auch zum Abschied gebräuchlich – ein Lächeln dazu wirkt Wunder.',
      ru: 'Универсальное дружелюбное приветствие и прощание в Загребе, Истрии и Кварнере, которое сразу вызывает тёплую улыбку.',
      zh: '在萨格勒布、伊斯特拉与克瓦内尔随处可闻，既可打招呼也可道别；面带微笑说一声“Bok”，立刻拉近与当地人的距离。',
    },
    etiquetteTips: {
      en: 'Use "Bok" warmly with shopkeepers, baristas, and peers; for older locals or formal hotel check-ins, begin politely with "Dobar dan" (Good day).',
      sr: 'Koristite „Bok“ srdačno s vršnjacima, ugostiteljima i poznanicima, a u formalnijim susretima ili sa starijima započnite s „Dobar dan“.',
      es: 'Use «Bok» en cafés, tiendas y con conocidos; en contextos formales o con personas mayores, comience siempre con «Dobar dan».',
      de: 'Nutzen Sie „Bok“ herzlich in Cafés und unter Bekannten; bei älteren Personen oder formellen Anlässen bleibt „Dobar dan“ höflich.',
      ru: 'Говорите «Бок» в кофейнях, лавках и среди сверстников, а в официальной обстановке или со старшими начинайте с «Добар дан».',
      zh: '在咖啡馆、小店或同龄人之间用“Bok”非常自然；面对长辈或正式场合，则以礼貌的“Dobar dan（您好）”开场。',
    },
    example: {
      en: 'Bok, može jedna kava s mlijekom? (Hi, could I have a coffee with milk?)',
      sr: 'Bok, može jedna kava s mlijekom? (Pozdrav, može jedna kava s mlijekom?)',
      es: 'Bok, može jedna kava s mlijekom? (Hola, ¿me pone un café con leche?)',
      de: 'Bok, može jedna kava s mlijekom? (Hallo, bitte einen Kaffee mit Milch!)',
      ru: 'Bok, može jedna kava s mlijekom? (Привет, можно один кофе с молоком?)',
      zh: 'Bok, može jedna kava s mlijekom?（你好，可以来一杯热奶咖啡吗？）',
    },
  },
  {
    id: 'hr_konoba',
    word: 'Konoba',
    cyrillic: 'Konoba',
    phonetic: 'koh-NOH-bah',
    meaning: {
      en: 'Traditional stone tavern & family cellar',
      sr: 'Tradicionalna kamena konoba i obiteljski podrum',
      es: 'Taberna tradicional de piedra y bodega familiar',
      de: 'Traditionelle Steintaverne & Familienweinkeller',
      ru: 'Традиционная каменная таверна и семейный погреб',
      zh: '传统石灰岩家族酒馆与乡土菜馆',
    },
    nuance: {
      en: 'From Istrian hilltop truffle villages to Korčula and Vis coves, the "konoba" is Croatia’s temple of unhurried seasonal cooking—wood-fired hearth, olive oil from the owner’s grove, and local wine.',
      sr: 'Od istarskih brežuljaka do uvala Visa i Korčule, konoba je hram sezonske kuhinje — otvoreno ognjište, domaće maslinovo ulje i kapljica lokalnog vina.',
      es: 'Desde las colinas truferas de Istria hasta las calas de Vis y Korčula, la «konoba» es el santuario de la cocina de temporada a la brasa.',
      de: 'Von istrischen Trüffeldörfern bis in die Buchten von Vis und Korčula ist die „Konoba“ der Inbegriff authentischer, saisonaler Küstenküche.',
      ru: 'От трюфельных холмов Истрии до бухт Виса и Корчулы — коноба остаётся храмом сезонной кухни на открытом огне и домашнего вина.',
      zh: '从伊斯特拉松露山村到维斯与科尔丘拉海湾，“Konoba”是克罗地亚应季乡土美食的殿堂，柴火明灶、自家橄榄油与风土佳酿缺一不可。',
    },
    etiquetteTips: {
      en: 'Ask "Što je danas svježe?" ("What is fresh today?") rather than sticking strictly to the printed menu—and carry some Euro notes for remote island or rural konobas.',
      sr: 'Pitajte domaćina „Što je danas svježe?“ umjesto da gledate samo jelovnik, a za udaljene otočne i seoske konobe ponesite i nešto gotovine u eurima.',
      es: 'Pregunte «Što je danas svježe?» («¿Qué hay fresco hoy?») y lleve algo de efectivo en euros para konobas rurales o de islas remotas.',
      de: 'Fragen Sie stets „Što je danas svježe?“ („Was ist heute fangfrisch?“) und halten Sie auf abgelegenen Inseln etwas Euro-Bargeld bereit.',
      ru: 'Спрашивайте «Што е данас свјеже?» («Что сегодня свежее?») и держите при себе немного наличных евро для уединённых островных коноб.',
      zh: '落座时不妨问一句“Što je danas svježe?（今天有什么新鲜渔获？）”，往往能尝到菜单外的惊喜；前往偏远海岛酒馆记得备些欧元现金。',
    },
    example: {
      en: 'Idemo na večeru u konobu! (Let’s head to the stone tavern for dinner!)',
      sr: 'Idemo na večeru u konobu! (Idemo večeras na domaće jelo u konobu!)',
      es: 'Idemo na večeru u konobu! (¡Vamos a cenar a la konoba!)',
      de: 'Idemo na večeru u konobu! (Gehen wir heute Abend in die Konoba essen!)',
      ru: 'Idemo na večeru u konobu! (Пойдём ужинать в конобу!)',
      zh: 'Idemo na večeru u konobu!（走，今晚去石屋酒馆吃晚饭！）',
    },
  },
  {
    id: 'hr_zivjeli',
    word: 'Živjeli',
    cyrillic: 'Živjeli',
    phonetic: 'ZHEEV-yeh-lee',
    meaning: {
      en: 'Cheers / May you live well!',
      sr: 'Živjeli! (Hrvatska zdravica za zdravlje i život)',
      es: '¡Salud! / ¡Por la vida!',
      de: 'Prost! / Auf das Leben!',
      ru: 'За здоровье! / На здоровье!',
      zh: '干杯！/ 祝健康长寿！',
    },
    nuance: {
      en: 'Spoken across Croatia in authentic Ijekavica ("Živjeli!") when raising Malvazija in Istria, Pelješac Dingač in Dalmatia, or Plešivica sparkling wine near Zagreb.',
      sr: 'Izvorna hrvatska zdravica pri kucanju čašama uz istarsku Malvaziju, pelješki Dingač ili plešivički pjenušac.',
      es: 'El brindis croata por excelencia al alzar una copa de Malvazija en Istria, Dingač en Dalmacia o espumoso en Plešivica.',
      de: 'Der authentische kroatische Trinkspruch beim Anstoßen mit istrischer Malvazija, Dingač oder Sekt aus Plešivica.',
      ru: 'Исконный хорватский тост с бокалом истрийской Мальвазии, далматинского Дингача или игристого из Плешивицы.',
      zh: '地道克罗地亚语祝酒词，无论在伊斯特拉举杯马尔瓦齐亚、佩列沙茨品丁加奇红酒，还是萨格勒布近郊畅饮起泡酒，皆以此相敬。',
    },
    etiquetteTips: {
      en: 'Always make warm direct eye contact as glasses clink, avoid crossing arms across someone else’s toast, and take a sip before setting your glass down.',
      sr: 'Uvijek pogledajte sugovornika u oči pri kucanju čašama, ne križajte ruke preko tuđe zdravice i otpijte gutljaj prije spuštanja čaše.',
      es: 'Mire siempre a los ojos al brindar, evite cruzar los brazos sobre otros comensales y dé un sorbo antes de dejar la copa.',
      de: 'Schauen Sie beim Anstoßen stets freundlich in die Augen, kreuzen Sie keine Arme über dem Tisch und trinken Sie einen Schluck vor dem Absetzen.',
      ru: 'Чокаясь, обязательно смотрите в глаза, не скрещивайте руки над столом и сделайте глоток, прежде чем поставить бокал.',
      zh: '碰杯时务必真诚直视对方双眼，避免手臂与他人交叉，并先轻抿一口再放下酒杯。',
    },
    example: {
      en: 'Živjeli, na zdravlje! (Cheers, to good health!)',
      sr: 'Živjeli, na zdravlje! (Uzdravlje i svako dobro!)',
      es: 'Živjeli, na zdravlje! (¡Salud y bienestar!)',
      de: 'Živjeli, na zdravlje! (Prost, auf die Gesundheit!)',
      ru: 'Živjeli, na zdravlje! (За здоровье!)',
      zh: 'Živjeli, na zdravlje!（干杯，祝身体健康！）',
    },
  },
];

// ============================================================================
// 5. 12-MONTH CROATIA EVENTS & SEASONALITY CALENDAR (HOME CAROUSEL)
//    - Uses 12 distinct Creator-approved Croatian landmark photos (Principle 40)
//    - Strict seasonal discipline: Mount Učka summit (hr-kvarner-05) & open-sea
//      Kornati/island boat outings ONLY in May–September; winter months highlight
//      indoor museums, vaulted stone cellars, thermal cafés, Advent & Carnival.
// ============================================================================
export interface CroatiaMonthlyCalendarCard {
  id: string;
  monthIndex: number; // 0 = Jan .. 11 = Dec
  setting: 'indoor_coastal' | 'coastal_spring' | 'alpine_coastal' | 'coastal_autumn';
  title: string;
  subtitle: string;
  image: string;
  highlights: Array<{ label: string; linkId: string }>;
  mood: string;
  translations: Record<
    'sr' | 'es' | 'de' | 'ru' | 'zh',
    { title: string; subtitle: string; mood: string }
  >;
}

export const CROATIA_SEASONAL_TIPS: CroatiaMonthlyCalendarCard[] = [
  {
    id: 'hr-january',
    monthIndex: 0,
    setting: 'indoor_coastal',
    title: 'JANUARY 2027',
    subtitle: 'MUSEUM NIGHT & WINTER CELLARS',
    image: '/assets/countries/croatia/hr-zagreb-02.jpg',
    highlights: [
      { label: 'Noć Muzeja (Museum Night)', linkId: 'hr-zagreb-02' },
      { label: 'Diocletian Substructures', linkId: 'hr-split-01' },
      { label: 'Pelješac Stone Cellars', linkId: 'hr-dubrovnik-04' },
      { label: 'Plešivica Sparkling Vaults', linkId: 'hr-zagreb-04' },
      { label: 'Vrbnik Žlahtina Cellars', linkId: 'hr-kvarner-03' },
      { label: 'Apoxyomenos Museum', linkId: 'hr-kvarner-04' },
      { label: 'Šibenik Cathedral Vaults', linkId: 'hr-zadar-04' },
      { label: 'Brač Olive Oil Museum', linkId: 'hr-split-04' },
    ],
    mood: 'Candlelit wine cellars, Zagreb Museum Night, vaulted Roman halls & mild coast',
    translations: {
      sr: { title: 'SIJEČANJ 2027', subtitle: 'NOĆ MUZEJA I ZIMSKI PODRUMI', mood: 'Zagrebačka Noć muzeja, kameni vinski podrumi, rimski svodovi i blaga obala' },
      es: { title: 'ENERO 2027', subtitle: 'NOCHE DE MUSEOS Y BODEGAS', mood: 'Noche de los Museos en Zagreb, bodegas de piedra y costa adriática serena' },
      de: { title: 'JANUAR 2027', subtitle: 'MUSEUMSNACHT & WEINKELLER', mood: 'Zagreber Museumsnacht, gewölbte Steinkeller und ruhige Winterküste' },
      ru: { title: 'ЯНВАРЬ 2027', subtitle: 'НОЧЬ МУЗЕЕВ И ЗИМНИЕ ПОГРЕБА', mood: 'Ночь музеев в Загребе, каменные винные погреба и мягкий берег Адриатики' },
      zh: { title: '2027年1月', subtitle: '博物馆之夜与冬日石砌酒窖', mood: '萨格勒布博物馆之夜、温暖石砌酒窖、罗马拱廊与静谧冬日海岸' },
    },
  },
  {
    id: 'hr-february',
    monthIndex: 1,
    setting: 'indoor_coastal',
    title: 'FEBRUARY 2027',
    subtitle: 'CARNIVAL SEASON & ST. BLAISE',
    image: '/assets/countries/croatia/hr-zagreb-04.jpg',
    highlights: [
      { label: 'Samobor Fašnik Carnival', linkId: 'hr-zagreb-04' },
      { label: 'Feast of St. Blaise', linkId: 'hr-dubrovnik-01' },
      { label: 'Kvarner Carnival Table', linkId: 'hr-kvarner-02' },
      { label: 'Opatija Villa Angiolina', linkId: 'hr-kvarner-01' },
      { label: 'Trakošćan Winter Castle', linkId: 'hr-zagreb-03' },
      { label: 'Varaždin Baroque Halls', linkId: 'hr-zagreb-05' },
      { label: 'Pag Artisan Cheese Dairy', linkId: 'hr-zadar-05' },
      { label: 'Grožnjan Malvazija Vaults', linkId: 'hr-istria-04' },
    ],
    mood: 'Festive Samobor Fašnik, Dubrovnik St. Blaise banners & warm Kvarner scampi tables',
    translations: {
      sr: { title: 'VELJAČA 2027', subtitle: 'KARNEVALI I FESTA SV. VLAHA', mood: 'Samoborski fašnik, dubrovačka Festa sv. Vlaha, kvarnerske konobe i muzeji' },
      es: { title: 'FEBRERO 2027', subtitle: 'CARNAVALES Y SAN BLAS', mood: 'Carnaval de Samobor y Kvarner, fiesta de San Blas y salones barrocos' },
      de: { title: 'FEBRUAR 2027', subtitle: 'KARNEVAL & ST. BLASIUS', mood: 'Samobor-Fasching, St.-Blasius-Fest in Dubrovnik und warme Kvarner-Konobas' },
      ru: { title: 'ФЕВРАЛЬ 2027', subtitle: 'КАРНАВАЛЫ И ДЕНЬ СВ. ВЛАСИЯ', mood: 'Карнавал в Самоборе и Кварнере, праздник св. Власия и уютные погреба' },
      zh: { title: '2027年2月', subtitle: '狂欢节季与圣布莱斯庆典', mood: '萨莫博尔与克瓦内尔狂欢节、杜布罗夫尼克圣布莱斯日与暖冬美食餐桌' },
    },
  },
  {
    id: 'hr-march',
    monthIndex: 2,
    setting: 'coastal_spring',
    title: 'MARCH 2027',
    subtitle: 'MALI STON OYSTERS & CAMELLIAS',
    image: '/assets/countries/croatia/hr-dubrovnik-03.jpg',
    highlights: [
      { label: 'Mali Ston Oyster Day', linkId: 'hr-dubrovnik-03' },
      { label: 'Opatija Camellia Bloom', linkId: 'hr-kvarner-01' },
      { label: 'Rovinj Batana Harbour', linkId: 'hr-istria-01' },
      { label: 'Split Peristyle Mornings', linkId: 'hr-split-01' },
      { label: 'Trogir Venetian Quays', linkId: 'hr-split-02' },
      { label: 'Pula Roman Amphitheatre', linkId: 'hr-istria-02' },
      { label: 'Volosko Spring Scampi', linkId: 'hr-kvarner-02' },
      { label: 'Zadar Roman Forum', linkId: 'hr-zadar-02' },
    ],
    mood: 'Peak St. Joseph’s Day oysters in Mali Ston, Opatija camellias & uncrowded stone towns',
    translations: {
      sr: { title: 'OŽUJAK 2027', subtitle: 'MALOSTONSKE KAMENICE I KAMELIJE', mood: 'Dan malostonskih kamenica, cvatnja opatijskih kamelija i tihi kameni gradovi' },
      es: { title: 'MARZO 2027', subtitle: 'OSTRAS DE MALI STON Y CAMELIAS', mood: 'Ostras en su punto en Mali Ston, camelias en Opatija y plazas sin multitudes' },
      de: { title: 'MÄRZ 2027', subtitle: 'MALI-STON-AUSTERN & KAMELIEN', mood: 'Frische Austern zum Josefstag, Kamelienblüte in Opatija und milde Küstensonne' },
      ru: { title: 'МАРТ 2027', subtitle: 'УСТРИЦЫ МАЛИ-СТОНА И КАМЕЛИИ', mood: 'Сезон устриц в Мали-Стоне, цветение камелий в Опатии и тихие улочки' },
      zh: { title: '2027年3月', subtitle: '马利斯通生蚝节与山茶花季', mood: '圣约瑟夫日马利斯通肥美生蚝、奥帕蒂亚山茶花盛放与清幽古城漫步' },
    },
  },
  {
    id: 'hr-april',
    monthIndex: 3,
    setting: 'coastal_spring',
    title: 'APRIL 2027',
    subtitle: 'ISTRIAN ASPARAGUS & BRIJUNI',
    image: '/assets/countries/croatia/hr-istria-05.jpg',
    highlights: [
      { label: 'Brijuni Coastal Cycling', linkId: 'hr-istria-05' },
      { label: 'Istrian Wild Asparagus', linkId: 'hr-istria-03' },
      { label: 'Grožnjan Spring Studios', linkId: 'hr-istria-04' },
      { label: 'Lošinj Pine Aromatherapy', linkId: 'hr-kvarner-04' },
      { label: 'Lokrum Peacock Gardens', linkId: 'hr-dubrovnik-02' },
      { label: 'Korčula Easter Processions', linkId: 'hr-dubrovnik-05' },
      { label: 'Zagreb Dolac Spring', linkId: 'hr-zagreb-01' },
      { label: 'Pag Young Sheep Cheese', linkId: 'hr-zadar-05' },
    ],
    mood: 'Wild Istrian asparagus, fragrant Lošinj pine trails & effortless island cycling',
    translations: {
      sr: { title: 'TRAVANJ 2027', subtitle: 'ISTARSKE ŠPAROGE I BRIJUNI', mood: 'Sezona divljih šparoga u Istri, bicikliranje Brijunima i mirisni lošinjski borovi' },
      es: { title: 'ABRIL 2027', subtitle: 'ESPÁRRAGOS DE ISTRIA Y BRIJUNI', mood: 'Espárragos silvestres en Istria, ciclismo costero en Brijuni y pinos en Lošinj' },
      de: { title: 'APRIL 2027', subtitle: 'ISTRISCHER SPARGEL & BRIJUNI', mood: 'Wildspargelsaison in Istrien, Radtouren auf Brijuni und Frühlingsduft auf Lošinj' },
      ru: { title: 'АПРЕЛЬ 2027', subtitle: 'ДИКАЯ СПАРЖА ИСТРИИ И БРИЮНИ', mood: 'Сезон истрийской спаржи, велопрогулки по Бриюни и хвойный воздух Лошиня' },
      zh: { title: '2027年4月', subtitle: '伊斯特拉野芦笋与布里俄尼骑行', mood: '伊斯特拉野生芦笋季、布里俄尼海岸单车与洛希尼芬芳松林步道' },
    },
  },
  {
    id: 'hr-may',
    monthIndex: 4,
    setting: 'alpine_coastal',
    title: 'MAY 2027',
    subtitle: 'MOUNTAIN & ISLAND SEASON OPENS',
    image: '/assets/countries/croatia/hr-zadar-01.jpg',
    highlights: [
      { label: 'Plitvice Full Waterfalls', linkId: 'hr-zadar-01' },
      { label: 'Učka Vojak Summit (May–Sep)', linkId: 'hr-kvarner-05' },
      { label: 'Split Sudamja Festival', linkId: 'hr-split-01' },
      { label: 'Kornati Early Sailing', linkId: 'hr-zadar-03' },
      { label: 'Hvar & Pakleni Boats', linkId: 'hr-split-03' },
      { label: 'Vis Stiniva First Swims', linkId: 'hr-split-05' },
      { label: 'Trakošćan Green Valley', linkId: 'hr-zagreb-03' },
      { label: 'Zadar Sea Organ Sunsets', linkId: 'hr-zadar-02' },
    ],
    mood: 'High-mountain trails reopen (May–Sep), booming Plitvice cascades & calm island seas',
    translations: {
      sr: { title: 'SVIBANJ 2027', subtitle: 'OTVARANJE PLANINA I OTOKA', mood: 'Otvaranje staza Učke (svibanj–rujan), moćni slapovi Plitvica i splitska Sudamja' },
      es: { title: 'MAYO 2027', subtitle: 'APERTURA DE MONTAÑAS E ISLAS', mood: 'Cumbres abiertas (mayo–septiembre), cascadas de Plitvice y navegación serena' },
      de: { title: 'MAI 2027', subtitle: 'BERG- & INSELSAISON BEGINNT', mood: 'Gipfelzeit am Učka (Mai–Sep), volle Plitvicer Wasserfälle und klare Inselbuchten' },
      ru: { title: 'МАЙ 2027', subtitle: 'ОТКРЫТИЕ ГОР И ОСТРОВОВ', mood: 'Открытие вершин Учки (май–сентябрь), полноводные Плитвицы и тихие бухты' },
      zh: { title: '2027年5月', subtitle: '高山徒步与海岛航海季启幕', mood: '乌奇卡山峰开放（5–9月）、十六湖丰水瀑布与斯普利特圣多姆纽斯节' },
    },
  },
  {
    id: 'hr-june',
    monthIndex: 5,
    setting: 'alpine_coastal',
    title: 'JUNE 2027',
    subtitle: 'KORNATI SAILING & HVAR LAVENDER',
    image: '/assets/countries/croatia/hr-zadar-03.jpg',
    highlights: [
      { label: 'Kornati Limestone Sailing', linkId: 'hr-zadar-03' },
      { label: 'Hvar Lavender Bloom', linkId: 'hr-split-03' },
      { label: 'Šibenik Fortress Stage', linkId: 'hr-zadar-04' },
      { label: 'Lokrum Turquoise Coves', linkId: 'hr-dubrovnik-02' },
      { label: 'Vis Hidden Cove Peka', linkId: 'hr-split-05' },
      { label: 'Učka Panorama Ridge', linkId: 'hr-kvarner-05' },
      { label: 'Rovinj Sunset Batana', linkId: 'hr-istria-01' },
      { label: 'Vrbnik Golden Žlahtina', linkId: 'hr-kvarner-03' },
    ],
    mood: 'Purple Hvar lavender fields, glassy Kornati anchorages & long Adriatic evenings',
    translations: {
      sr: { title: 'LIPANJ 2027', subtitle: 'JEDRENJE KORNATIMA I HVARSKA LAVANDA', mood: 'Cvjetanje hvarske lavande, mirna sidrišta Kornata i tople šibenske pozornice' },
      es: { title: 'JUNIO 2027', subtitle: 'VELA EN KORNATI Y LAVANDA EN HVAR', mood: 'Lavanda en flor en Hvar, fondeos silenciosos en Kornati y atardeceres largos' },
      de: { title: 'JUNI 2027', subtitle: 'KORNATEN-SEGELN & HVAR-LAVENDEL', mood: 'Blühender Lavendel auf Hvar, kristallklare Kornaten-Buchten und laue Sommerabende' },
      ru: { title: 'ИЮНЬ 2027', subtitle: 'ПАРУС НА КОРНАТАХ И ЛАВАНДА ХВАРА', mood: 'Цветение лаванды на Хваре, тихие бухты Корнат и закаты на крепостях' },
      zh: { title: '2027年6月', subtitle: '科纳提扬帆与赫瓦尔薰衣草季', mood: '赫瓦尔紫色薰衣草花海、科纳提静谧石灰岩锚地与悠长亚得里亚海夏夜' },
    },
  },
  {
    id: 'hr-july',
    monthIndex: 6,
    setting: 'alpine_coastal',
    title: 'JULY 2027',
    subtitle: 'DUBROVNIK SUMMER & PULA ARENA',
    image: '/assets/countries/croatia/hr-dubrovnik-01.jpg',
    highlights: [
      { label: 'Dubrovnik Summer Festival', linkId: 'hr-dubrovnik-01' },
      { label: 'Pula Arena Film Festival', linkId: 'hr-istria-02' },
      { label: 'Motovun Film & Hills', linkId: 'hr-istria-03' },
      { label: 'Korčula Moreška Dance', linkId: 'hr-dubrovnik-05' },
      { label: 'Hvar & Pakleni Wooden Boat', linkId: 'hr-split-03' },
      { label: 'Lokrum Shaded Gardens', linkId: 'hr-dubrovnik-02' },
      { label: 'Brač Stone & Olive Groves', linkId: 'hr-split-04' },
      { label: 'Kornati Open-Sea Day', linkId: 'hr-zadar-03' },
    ],
    mood: 'Open-air theatre on Dubrovnik ramparts, cinema inside Pula’s Roman Arena & island swims',
    translations: {
      sr: { title: 'SRPANJ 2027', subtitle: 'DUBROVAČKE LJETNE IGRE I PULA ARENA', mood: 'Kazalište pod zvijezdama u Dubrovniku, Pulski filmski festival i otočne uvale' },
      es: { title: 'JULIO 2027', subtitle: 'FESTIVAL DE DUBROVNIK Y ARENA DE PULA', mood: 'Teatro en murallas de Dubrovnik, cine en el anfiteatro de Pula y calas cristalinas' },
      de: { title: 'JULI 2027', subtitle: 'DUBROVNIK-FESTSPIELE & PULA-ARENA', mood: 'Freilichttheater in Dubrovnik, Filmfestival in Pulas Arena und schattige Inselbuchten' },
      ru: { title: 'ИЮЛЬ 2027', subtitle: 'ЛЕТНИЙ ФЕСТИВАЛЬ ДУБРОВНИКА И ПУЛА', mood: 'Театр на стенах Дубровника, кино в римской Арене Пулы и купание на островах' },
      zh: { title: '2027年7月', subtitle: '杜布罗夫尼克夏季艺术节与普拉电影节', mood: '杜布罗夫尼克古城露天戏剧、普拉古罗马竞技场星空影院与海岛浮潜' },
    },
  },
  {
    id: 'hr-august',
    monthIndex: 7,
    setting: 'alpine_coastal',
    title: 'AUGUST 2027',
    subtitle: 'UČKA COOL SUMMIT & ISLAND COVES',
    image: '/assets/countries/croatia/hr-kvarner-05.jpg',
    highlights: [
      { label: 'Učka Vojak Cool Summit', linkId: 'hr-kvarner-05' },
      { label: 'Vis Stiniva Dawn Boat', linkId: 'hr-split-05' },
      { label: 'Varaždin Špancirfest', linkId: 'hr-zagreb-05' },
      { label: 'Plitvice Dawn Boardwalk', linkId: 'hr-zadar-01' },
      { label: 'Trogir Summer Concerts', linkId: 'hr-split-02' },
      { label: 'Grožnjan Jazz Evenings', linkId: 'hr-istria-04' },
      { label: 'Lošinj Sea Breeze Pines', linkId: 'hr-kvarner-04' },
      { label: 'Zadar Sunset Promenade', linkId: 'hr-zadar-02' },
    ],
    mood: 'Cool 1,401m Učka mountain breezes above the Adriatic, Špancirfest & dawn island swims',
    translations: {
      sr: { title: 'KOLOVOZ 2027', subtitle: 'SVJEŽINA UČKE I OTOČNE UVALE', mood: 'Planinska svježina vrha Vojak iznad Kvarnera, varaždinski Špancirfest i jutarnje uvale' },
      es: { title: 'AGOSTO 2027', subtitle: 'CUMBRE DE UČKA Y CALAS AL ALBA', mood: 'Brisa fresca a 1.401 m en el monte Učka, Špancirfest en Varaždin y baños al amanecer' },
      de: { title: 'AUGUST 2027', subtitle: 'UČKA-GIPFELKÜHLE & INSELBUCHTEN', mood: 'Erfrischende 1.401 m Bergluft am Učka, Špancirfest in Varaždin und frühe Bootstouren' },
      ru: { title: 'АВГУСТ 2027', subtitle: 'ПРОХЛАДА УЧКИ И ОСТРОВНЫЕ БУХТЫ', mood: 'Прохлада вершины Вояк над Кварнером, Шпанцирфест и рассветные бухты Виса' },
      zh: { title: '2027年8月', subtitle: '乌奇卡山顶避暑与秘境海湾', mood: '1401米乌奇卡山清凉山风、瓦拉日丁街头艺术节与清晨维斯岛私密海湾' },
    },
  },
  {
    id: 'hr-september',
    monthIndex: 8,
    setting: 'alpine_coastal',
    title: 'SEPTEMBER 2027',
    subtitle: 'DINGAČ HARVEST & BAROQUE EVENINGS',
    image: '/assets/countries/croatia/hr-dubrovnik-04.jpg',
    highlights: [
      { label: 'Pelješac Dingač Harvest', linkId: 'hr-dubrovnik-04' },
      { label: 'Varaždin Baroque Evenings', linkId: 'hr-zagreb-05' },
      { label: 'Učka Final Peak Month', linkId: 'hr-kvarner-05' },
      { label: 'Ston Salt Harvest & Bay', linkId: 'hr-dubrovnik-03' },
      { label: 'Kornati Warm-Sea Sailing', linkId: 'hr-zadar-03' },
      { label: 'Hvar & Pakleni Golden Sea', linkId: 'hr-split-03' },
      { label: 'Vrbnik Grape Harvest', linkId: 'hr-kvarner-03' },
      { label: 'Rovinj Late-Summer Glow', linkId: 'hr-istria-01' },
    ],
    mood: 'Final peak mountain month (May–Sep), warm turquoise seas & Pelješac wine harvest',
    translations: {
      sr: { title: 'RUJAN 2027', subtitle: 'BERBA DINGAČA I BAROKNE VEČERI', mood: 'Zadnji planinski mjesec na Učki, toplo more bez gužvi i berba na Pelješcu' },
      es: { title: 'SEPTIEMBRE 2027', subtitle: 'VENDIMIA DE DINGAČ Y BARROCO', mood: 'Último mes de cumbre en Učka, mar cálido sin multitudes y vendimia en Pelješac' },
      de: { title: 'SEPTEMBER 2027', subtitle: 'DINGAČ-WEINLESE & BAROCKABENDE', mood: 'Letzter Gipfelmonat (Mai–Sep), warmes Meer und Weinlese auf Pelješac & Krk' },
      ru: { title: 'СЕНТЯБРЬ 2027', subtitle: 'СБОР ДИНГАЧА И БАРОЧНЫЕ ВЕЧЕРА', mood: 'Финальный месяц горного сезона, бархатное море и сбор винограда на Пелешаце' },
      zh: { title: '2027年9月', subtitle: '丁加奇葡萄采收与巴洛克音乐夜', mood: '高山徒步收官月（5–9月）、温暖如丝的海水与佩列沙茨海岸丰收季' },
    },
  },
  {
    id: 'hr-october',
    monthIndex: 9,
    setting: 'coastal_autumn',
    title: 'OCTOBER 2027',
    subtitle: 'ISTRIAN WHITE TRUFFLE SEASON',
    image: '/assets/countries/croatia/hr-istria-03.jpg',
    highlights: [
      { label: 'Motovun White Truffles', linkId: 'hr-istria-03' },
      { label: 'Grožnjan Autumn Cellars', linkId: 'hr-istria-04' },
      { label: 'Opatija Marunada Chestnuts', linkId: 'hr-kvarner-01' },
      { label: 'Plitvice Amber Foliage', linkId: 'hr-zadar-01' },
      { label: 'Brijuni Quiet Cycling', linkId: 'hr-istria-05' },
      { label: 'Dubrovnik Golden Walls', linkId: 'hr-dubrovnik-01' },
      { label: 'Trakošćan Autumn Lake', linkId: 'hr-zagreb-03' },
      { label: 'Šibenik Stone Terraces', linkId: 'hr-zadar-04' },
    ],
    mood: 'Prized white truffle hunts in Motovun forest, Lovran chestnuts & crimson Plitvice leaves',
    translations: {
      sr: { title: 'LISTOPAD 2027', subtitle: 'DANI ISTARSKOG BIJELOG TARTUFA', mood: 'Lov na bijeli tartuf u Motovunskoj šumi, kvarnerska Marunada i zlatne Plitvice' },
      es: { title: 'OCTUBRE 2027', subtitle: 'TEMPORADA DE TRUFA BLANCA', mood: 'Caza de trufa blanca en Motovun, castañas Marunada y otoño dorado en Plitvice' },
      de: { title: 'OKTOBER 2027', subtitle: 'ISTRISCHE WEISSE TRÜFFELZEIT', mood: 'Weiße Trüffelsuche bei Motovun, Marunada-Kastanien und Herbstlaub in Plitvice' },
      ru: { title: 'ОКТЯБРЬ 2027', subtitle: 'СЕЗОН БЕЛОГО ТРЮФЕЛЯ В ИСТРИИ', mood: 'Охота на белый трюфель в Мотовуне, каштаны Кварнера и золотые Плитвицы' },
      zh: { title: '2027年10月', subtitle: '伊斯特拉白松露与秋叶盛宴', mood: '莫托文森林寻觅珍稀白松露、奥帕蒂亚板栗节与十六湖漫山红叶' },
    },
  },
  {
    id: 'hr-november',
    monthIndex: 10,
    setting: 'indoor_coastal',
    title: 'NOVEMBER 2027',
    subtitle: 'OLIVE OIL HARVEST & MARTINJE',
    image: '/assets/countries/croatia/hr-istria-04.jpg',
    highlights: [
      { label: 'Brač Fresh Olive Pressing', linkId: 'hr-split-04' },
      { label: 'Istria Young Olive & Wine', linkId: 'hr-istria-04' },
      { label: 'Plešivica St. Martin Wine', linkId: 'hr-zagreb-04' },
      { label: 'Pelješac Cellar Reserve', linkId: 'hr-dubrovnik-04' },
      { label: 'Volosko Cozy Konobas', linkId: 'hr-kvarner-02' },
      { label: 'Zagreb Coffee & Museums', linkId: 'hr-zagreb-02' },
      { label: 'Pag Aged Cheese Tasting', linkId: 'hr-zadar-05' },
      { label: 'Split Diocletian Vaults', linkId: 'hr-split-01' },
    ],
    mood: 'Peppery first-press olive oil on Brač & Istria, St. Martin’s Day cellars & indoor heritage',
    translations: {
      sr: { title: 'STUDENI 2027', subtitle: 'BERBA MASLINA I MARTINJE', mood: 'Mlado maslinovo ulje na Braču i u Istri, Martinje na Plešivici i tople konobe' },
      es: { title: 'NOVIEMBRE 2027', subtitle: 'ACEITE NUEVO Y SAN MARTÍN', mood: 'Primera prensa de aceite en Brač e Istria, vino nuevo de Martinje y museos' },
      de: { title: 'NOVEMBER 2027', subtitle: 'OLIVENÖLERNTE & MARTINJE', mood: 'Frisches Olivenöl aus Brač & Istrien, Weintaufe zu Martinje und warme Konobas' },
      ru: { title: 'НОЯБРЬ 2027', subtitle: 'СБОР ОЛИВОК И ПРАЗДНИК МАРТИНЬЕ', mood: 'Молодое оливковое масло Брача и Истрии, дегустации вин и тёплые залы' },
      zh: { title: '2027年11月', subtitle: '初榨橄榄油季与圣马丁新酒节', mood: '布拉奇与伊斯特拉头道初榨橄榄油、圣马丁新酒洗礼与室内酒窖品鉴' },
    },
  },
  {
    id: 'hr-december',
    monthIndex: 11,
    setting: 'indoor_coastal',
    title: 'DECEMBER 2027',
    subtitle: 'ADVENT IN ZAGREB & COASTAL LIGHTS',
    image: '/assets/countries/croatia/hr-zagreb-01.jpg',
    highlights: [
      { label: 'Advent in Zagreb', linkId: 'hr-zagreb-01' },
      { label: 'Opatija Winter Lights', linkId: 'hr-kvarner-01' },
      { label: 'Dubrovnik Winter Festival', linkId: 'hr-dubrovnik-01' },
      { label: 'Samobor Kremšnita & Wine', linkId: 'hr-zagreb-04' },
      { label: 'Varaždin Advent Courtyards', linkId: 'hr-zagreb-05' },
      { label: 'Split Riva Festive Tables', linkId: 'hr-split-01' },
      { label: 'Vrbnik Holiday Cellars', linkId: 'hr-kvarner-03' },
      { label: 'Korčula Winter Konobas', linkId: 'hr-dubrovnik-05' },
    ],
    mood: 'Award-winning Advent in Zagreb, glowing Opatija villas & festive Adriatic New Year',
    translations: {
      sr: { title: 'PROSINAC 2027', subtitle: 'ADVENT U ZAGREBU I OBALNA SVJETLA', mood: 'Čarobni Advent u Zagrebu, blagdanska Opatija, Dubrovački zimski festival i konobe' },
      es: { title: 'DICIEMBRE 2027', subtitle: 'ADVIENTO EN ZAGREB Y LUCES', mood: 'Premiado Adviento en Zagreb, villas iluminadas en Opatija y fiestas en la costa' },
      de: { title: 'DEZEMBER 2027', subtitle: 'ADVENT IN ZAGREB & WINTERLICHTER', mood: 'Preisgekrönter Advent in Zagreb, beleuchtete Villen in Opatija und festliche Konobas' },
      ru: { title: 'ДЕКАБРЬ 2027', subtitle: 'АДВЕНТ В ЗАГРЕБЕ И ОГНИ ПОБЕРЕЖЬЯ', mood: 'Знаменитый Адвент в Загребе, сияющая Опатия и праздничный Дубровник' },
      zh: { title: '2027年12月', subtitle: '萨格勒布圣诞集市与冬日灯海', mood: '屡获殊荣的萨格勒布圣诞集市、奥帕蒂亚华灯与暖意融融的海岸跨年' },
    },
  },
];

