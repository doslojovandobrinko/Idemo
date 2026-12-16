/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Editorial translations prepared for missing locales across the 16 stops of the
 * three Serbian Signature Experience pilots (EC-006, EC-007, EC-008).
 *
 * Strictly additive: consumers MUST only fill missing language keys and NEVER
 * overwrite existing approved translations from live Supabase or canonical packs.
 */

export interface PilotStopTranslationEntry {
  title: string;
  shortDescription: string;
  longDescription: string;
  location: string;
}

export const PILOT_STOP_MISSING_TRANSLATIONS: Record<
  string,
  Record<string, PilotStopTranslationEntry>
> = {
  hu: {
    '121': {
      title: 'A királyok völgye (Középkori Szerbia útja)',
      shortDescription:
        'Mély kulturális felfedezőút az Ibar völgyében, a középkori szerb állam királyi kolostorain át.',
      longDescription:
        'Az Ibar folyó völgyében kanyargó válogatott útvonal olyan UNESCO-védett középkori alapításokhoz vezet, mint a Studenica és a Sopoćani kolostorok, világhírű freskóikkal, márványfaragásaikkal és királyi sírjaikkal.',
      location: 'Raška régió',
    },
    '122': {
      title: 'Szerbia alapjai (Stari Ras és Szent Péter-templom)',
      shortDescription:
        'Lépjen be Szerbia legrégebbi fennmaradt keresztény templomába a középkori Ras erőd romjai mellett.',
      longDescription:
        'A Novi Pazar melletti 9. századi Szent Péter-templom (Petrova crkva) UNESCO világörökségi helyszín, amely a Nemanjić-állam korai gyűléseinek adott otthont a közeli Stari Ras romjaival együtt.',
      location: 'Novi Pazar',
    },
    '2': {
      title: 'Manasija kolostor',
      shortDescription:
        'Tizenegy masszív toronnyal erődített 15. századi kolostor, a resavai írásbeliség és a moravai iskola remekműve.',
      longDescription:
        'Stefan Lazarević despota alapította 1407 és 1418 között. A tizenegy tornyos falrendszer mögött álló Szentháromság-templom 15. századi freskói és a híres resavai másolóműhely a balkáni középkor kiemelkedő emlékei.',
      location: 'Despotovac',
    },
    '128': {
      title: 'A Fruška Gora kolostorai',
      shortDescription:
        'Csendes erdei utak mentén megbúvó történelmi ortodox kolostorok a Fruška Gora Nemzeti Parkban.',
      longDescription:
        'A „szerb szent hegyként” emlegetett Fruška Gora erdős lankáin olyan kolostorok sorakoznak, mint Krušedol és Novo Hopovo, barokk harangtornyokkal, békés udvarokkal és régi freskókkal.',
      location: 'Fruška Gora',
    },
    '116': {
      title: 'A Tara kéziratösvénye (Rača kolostor)',
      shortDescription:
        'Szelíd erdei sétaút a Tara Nemzeti Parkban a 13. századi Rača kolostortól a Lađevac forrásig.',
      longDescription:
        'A csendes ösvény a Rača kolostortól indul, amely az oszmán korszakban a szerb kéziratos hagyomány egyik őrzője volt, majd tiszta hegyi patak és bükkösök mentén vezet a smaragdzöld Lađevac forráshoz.',
      location: 'Tara Nemzeti Park',
    },
    '73': {
      title: 'A Fruška Gora kolostori gyógynövénytárai',
      shortDescription:
        'Kolostori gyógynövény-hagyomány és természetes készítmények a Fruška Gora gazdag flórájából.',
      longDescription:
        'A Fruška Gora aktív ortodox kolostorai évszázadok óta őrzik a balkáni gyógynövényismeretet. A kovilji és krušedoli kolostori patikákban hagyományos receptek alapján készült tinktúrák, kolostori méz és gyógyteák találhatók.',
      location: 'Fruška Gora kolostorai',
    },
    '28': {
      title: 'Rtanj-hegy és Sokobanja',
      shortDescription:
        'A piramis formájú Rtanj-hegy endemikus hegyi teája és Sokobanja termálvizes, hegyi levegős pihenése.',
      longDescription:
        'Az 1565 méteres Šiljak csúcsig magasodó Rtanj-hegy jellegzetes mészkő formájáról és a lejtőin termő rtanji hegyi teáról (Satureja montana) ismert, míg a közeli Sokobanja évszázados fürdőhagyománnyal várja a látogatókat.',
      location: 'Kelet-Szerbia',
    },
    '53': {
      title: 'Kaptárlevegős apiterápia',
      shortDescription:
        'Csendes vidéki méhészetekben átélhető hagyományos balkáni jólléti rituálé aktív kaptárak levegőjével.',
      longDescription:
        'A speciális faházakban a látogatók az aktív kaptárak természetes propoliszban, méhviaszban és illóolajokban gazdag mikroklímáját lélegezhetik be nyugodt, természetközeli környezetben.',
      location: 'Szerbia vidéki régiói',
    },
    '90': {
      title: 'Egészségügyi csomag: Sokobanja légúti és gyógynövényes regeneráló program',
      shortDescription:
        'Kelet-Szerbia híres klimatikus fürdőhelye légúti regenerációra, ásványi levegővel és gyógynövény-hagyománnyal.',
      longDescription:
        'Sokobanja Szerbia legrégebbi légúti klimatikus gyógyhelye, amely a Rtanj-hegy lábánál ötvözi a balneológiát, a nyugodt hegyi környezetet és a térség hagyományos gyógynövénykultúráját.',
      location: 'Kelet-Szerbia',
    },
    '111': {
      title: 'Erdős hegyvidéki menedék (Golija-hegy)',
      shortDescription:
        'Szerbia legsűrűbben erdősült UNESCO bioszféra-rezervátuma lucfenyvesekkel, hegyi patakokkal és békés falvakkal.',
      longDescription:
        'A Golija-hegység kivételes ökológiai értéke miatt UNESCO bioszféra-rezervátum. A Jankov Kamen csúcsa alatt húzódó tiszta hegyi rétek, erdők és hagyományos falvak lassú, elmélyült pihenést kínálnak.',
      location: 'Golija bioszféra-rezervátum',
    },
    'G-01': {
      title: 'Zlakusai kézi fazekasműhelyek',
      shortDescription:
        'UNESCO-védett kézi korongos agyag- és kalcitfazekasság nyílt fatüzű égetéssel Zlakusa faluban.',
      longDescription:
        'Zlakusa évszázados fazekashagyományában a mesterek természetes agyagot és őrölt kalcitot formáznak lassú kézi korongon, majd nyílt tűzön égetik ki a hagyományos főzőedényeket.',
      location: 'Zlakusa / Užice',
    },
    'G-02': {
      title: 'Piroti kelimszövő műhelyek',
      shortDescription:
        'Kétoldalas, geometrikus mintázatú gyapjúkelimek szövése hagyományos függőleges szövőszékeken Pirotban.',
      longDescription:
        'A délkelet-szerbiai piroti kelimszövés generációkon át őrzött népművészeti hagyomány: a mesterek hátoldal nélküli, gazdag szimbolikájú gyapjúszőnyegeket szőnek kézzel függőleges szövőszékeken.',
      location: 'Pirot',
    },
    'G-03': {
      title: 'Kovačicai naiv festőműhelyek',
      shortDescription:
        'A bánáti szlovák naiv festészet otthona: élénk olajfestmények és személyes látogatások a művészek műtermeiben.',
      longDescription:
        'Kovačica a 20. század közepe óta a naiv festészet nemzetközileg elismert központja. Az otthoni műtermekben a látogatók aktív festőkkel találkozhatnak, akik a bánáti falusi életet és ünnepeket örökítik meg.',
      location: 'Kovačica / Bánát',
    },
    'G-04': {
      title: 'Zombori tamburakészítő műhelyek',
      shortDescription:
        'Kézzel faragott vajdasági tamburák — a prímtől a basszprímig — hagyományos zombori hangszerkészítőknél.',
      longDescription:
        'Zombor hangszerkészítő mesterei érlelt lucfenyőből, juharból és diófából faragják ki a vajdasági zenekultúra meleg hangú tamburáit, betekintést engedve a hagyományos hangszerépítésbe.',
      location: 'Zombor / Bácska',
    },
    'G-07': {
      title: 'Niši ezüstfiligrán mesterműhelyek',
      shortDescription:
        'Finom ezüstszálakból kézzel sodort, csipkeszerű ékszerek és bizánci gyökerű ötvösművészet Nišben.',
      longDescription:
        'Niš a balkáni ezüstfiligrán-művészet egyik történelmi központja. A mesterműhelyekben a látogatók közelről követhetik, miként formálnak aprólékos türelemmel vékony ezüstszálakból finom dísztárgyakat és ékszereket.',
      location: 'Niš',
    },
    '132': {
      title: 'Bor a kőpincék között (Rajačke pimnice alkonyatkor)',
      shortDescription:
        'Mintegy 270 kézzel faragott mészkő borospince időtlen faluja Kelet-Szerbiában, helyi Prokupac és Tamjanika borokkal.',
      longDescription:
        'A 18–19. században épült kelet-szerbiai Rajačke pimnice kőpince-együttese kizárólag a borkészítésnek és érlelésnek épült. Alkonyatkor a szűk kőutcácskák és családi kóstolótermek különleges hangulatot árasztanak.',
      location: 'Rajac falu',
    },
  },
  de: {
    '116': {
      title: 'Taras Handschriftenpfad (Kloster Rača & Waldlandschaft)',
      shortDescription:
        'Ein ruhiger Waldweg im Nationalpark Tara verbindet das historische Kloster Rača aus dem 13. Jahrhundert mit der klaren Quelle Lađevac.',
      longDescription:
        'Dieser stille Pfad beginnt am Kloster Rača, das während der osmanischen Zeit als bedeutendes Zentrum serbischer Handschriftenkultur bekannt war. Entlang des kristallklaren Flusses Rača führt der Weg durch dichte Buchen- und Fichtenwälder bis zur smaragdgrünen Quelle Lađevac.',
      location: 'Nationalpark Tara',
    },
    '132': {
      title: 'Wein zwischen Steinkellern (Rajačke Pimnice in der Abenddämmerung)',
      shortDescription:
        'Ein zeitloses Dorf aus rund 270 handbehauenen Kalksteinkellern in Ostserbien — für Verkostungen lokaler Prokupac- und Tamjanika-Weine.',
      longDescription:
        'Die Rajačke Pimnice im Osten Serbiens sind ein einzigartiges Ensemble aus dem 18. und 19. Jahrhundert, das getrennt vom Wohndorf ausschließlich der Weinherstellung und Reifung dient. In der Abenddämmerung laden die schmalen Steingassen und familiären Probierkeller zu einer stillen Begegnung mit alter Weinkultur ein.',
      location: 'Dorf Rajac',
    },
    'G-01': {
      title: 'Handgedrehte Töpferei-Werkstätten in Zlakusa',
      shortDescription:
        'Entdecken Sie die UNESCO-geschützte Töpfereitechnik von Zlakusa aus Ton und gemahlenem Kalzit, geformt auf Handtöpferscheiben und im offenen Holzfeuer gebrannt.',
      longDescription:
        'Die Töpferei von Zlakusa steht für eine seit Jahrhunderten ununterbrochene Handwerkstradition in Westserbien. Meistertöpfer mischen Naturton mit grob gemahlenem Kalzit, formen Gefäße auf langsamen Handscheiben und brennen sie im offenen Holzfeuer.',
      location: 'Zlakusa / Užice',
    },
    'G-02': {
      title: 'Kelim-Webstühle in Pirot',
      shortDescription:
        'Beobachten Sie Meisterweberinnen bei der Herstellung weltberühmter Pirot-Kelims an vertikalen Webstühlen mit beidseitiger geometrischer Ornamentik.',
      longDescription:
        'Die Kelimweberei von Pirot zählt zu den bedeutendsten textilen Kulturerben Südostserbiens. Ohne Vorder- oder Rückseite von Hand an stehenden Webstühlen gefertigt, tragen die Teppiche überlieferte geometrische Motive und feine Naturwollfarben.',
      location: 'Pirot',
    },
    'G-03': {
      title: 'Ateliers der naiven Malerei in Kovačica',
      shortDescription:
        'Tauchen Sie ein in die slowakische Künstlertradition von Kovačica und besuchen Sie private Ateliers voller farbenreicher Ölgemälde des Banater Landlebens.',
      longDescription:
        'Seit Mitte des 20. Jahrhunderts ist Kovačica das bekannteste Zentrum slowakischer naiver Malerei in Serbien. In persönlichen Atelierbesuchen begegnen Reisende aktiven Künstlern und ihren detailreichen Darstellungen von Jahreszeiten, Trachten und Dorfleben.',
      location: 'Kovačica / Banat',
    },
    'G-04': {
      title: 'Tamburica-Instrumentenbau in Sombor',
      shortDescription:
        'Besuchen Sie Meisterwerkstätten in Sombor, in denen traditionelle Saiteninstrumente der Vojvodina in präziser Handarbeit gefertigt werden.',
      longDescription:
        'Das musikalische Erbe Sombors lebt in den Werkstätten der Tamburica-Bauer fort. Aus abgelagertem Fichten-, Ahorn- und Walnussholz entstehen von Hand fein abgestimmte Klangkörper für die Musiktradition der Vojvodina.',
      location: 'Sombor / Bačka',
    },
    'G-07': {
      title: 'Meisterwerkstätten für Silberfiligran in Niš',
      shortDescription:
        'Erleben Sie Meister des Silberfiligrans, die feinen Silberdraht in filigranen Schmuck mit byzantinischen Wurzeln verwandeln.',
      longDescription:
        'Niš bewahrt eine lange Balkan-Tradition der Silberfiligrankunst. Mit feinstem Silberdraht, Pinzette und ruhiger Hand entstehen in den Werkstätten zarte Ornamente, Ohrringe und Broschen von hoher handwerklicher Präzision.',
      location: 'Niš',
    },
  },
  es: {
    '116': {
      title: 'El sendero de los manuscritos de Tara (Monasterio de Rača)',
      shortDescription:
        'Un suave sendero forestal en el Parque Nacional Tara que une el histórico monasterio de Rača con claros manantiales de montaña.',
      longDescription:
        'Esta ruta serena parte del monasterio de Rača, fundado en el siglo XIII y célebre por preservar la escritura cirílica serbia. El camino bordea el río Rača entre bosques de hayas y abetos hasta el manantial esmeralda de Lađevac.',
      location: 'Parque Nacional Tara',
    },
    '132': {
      title: 'Vino entre bodegas de piedra (Rajačke Pimnice al atardecer)',
      shortDescription:
        'Una aldea atemporal de unas 270 bodegas de piedra caliza dedicadas exclusivamente al vino, donde degustar Prokupac y Tamjanika.',
      longDescription:
        'Las Rajačke Pimnice, en el este de Serbia, forman un conjunto arquitectónico único construido en piedra caliza en los siglos XVIII y XIX solo para elaborar y envejecer vino. Al anochecer, sus callejuelas y bodegas familiares invitan a una degustación pausada.',
      location: 'Aldea de Rajac',
    },
    'G-01': {
      title: 'Talleres de alfarería manual de Zlakusa',
      shortDescription:
        'Descubre la antigua técnica de cerámica de Zlakusa, moldeada a mano con arcilla y calcita y cocida en fuego abierto de leña.',
      longDescription:
        'La alfarería de Zlakusa conserva una tradición centenaria del oeste de Serbia reconocida por la UNESCO. Los maestros combinan arcilla natural y calcita molida en tornos manuales antes de cocer las piezas al aire libre.',
      location: 'Zlakusa / Užice',
    },
    'G-02': {
      title: 'Telares de kilims de Pirot',
      shortDescription:
        'Observa a maestras tejedoras crear los célebres kilims de Pirot en telares verticales con motivos geométricos reversibles.',
      longDescription:
        'El tejido de kilims de Pirot es una joya del patrimonio cultural del sureste de Serbia. Tejidos a mano sin revés en telares verticales, cada pieza reúne símbolos ancestrales y lana de montaña cuidadosamente hilada.',
      location: 'Pirot',
    },
    'G-03': {
      title: 'Talleres de pintura naíf en Kovačica',
      shortDescription:
        'Sumérgete en la célebre comunidad de arte naíf eslovaco de Kovačica visitando talleres familiares llenos de óleos vibrantes.',
      longDescription:
        'Desde mediados del siglo XX, Kovačica es el centro de referencia de la pintura naíf en Serbia. En sus estudios domésticos, los artistas retratan ciclos agrícolas, trajes populares y escenas del Banato con minucioso detalle.',
      location: 'Kovačica / Banato',
    },
    'G-04': {
      title: 'Talleres de lutería de tamburica en Sombor',
      shortDescription:
        'Conoce a maestros lutieres en Sombor que construyen a mano los instrumentos de cuerda tradicionales de Voivodina.',
      longDescription:
        'La tradición acústica de Sombor pervive en sus talleres de tamburica, donde maderas curadas de abeto, arce y nogal se tallan manualmente para lograr el timbre cálido característico de la música de Voivodina.',
      location: 'Sombor / Bačka',
    },
    'G-07': {
      title: 'Talleres maestros de filigrana de plata en Niš',
      shortDescription:
        'Observa cómo maestros artesanos transforman finos hilos de plata en delicada joyería de filigrana de herencia bizantina.',
      longDescription:
        'Niš es uno de los enclaves históricos de la filigrana de plata en los Balcanes. Mediante pinzas y finos hilos metálicos, los artesanos trenzan y sueldan piezas caladas de notable delicadeza.',
      location: 'Niš',
    },
  },
  ru: {
    '116': {
      title: 'Тропа рукописей Тары (монастырь Рача и лесная долина)',
      shortDescription:
        'Спокойная лесная тропа в национальном парке Тара, соединяющая древний монастырь Рача с чистыми горными источниками.',
      longDescription:
        'Маршрут начинается у монастыря Рача XIII века, прославившегося сохранением рукописной традиции. Тропа идёт вдоль прозрачной реки Рача через буковые и еловые леса к изумрудному источнику Ладжевац.',
      location: 'Национальный парк Тара',
    },
    '132': {
      title: 'Вино среди каменных погребов (Раячке Пимнице на закате)',
      shortDescription:
        'Неподвластная времени деревня из примерно 270 каменных винных погребов, где пробуют местные Прокупац и Тамьянику.',
      longDescription:
        'Раячке Пимнице на востоке Сербии — уникальный комплекс из известняковых погребов XVIII–XIX веков, построенных отдельно от жилых домов исключительно для виноделия. В сумерках узкие каменные улочки и семейные дегустационные залы дарят особую тишину.',
      location: 'Деревня Раяц',
    },
    'G-01': {
      title: 'Гончарные мастерские Злакусы',
      shortDescription:
        'Откройте древнюю технику ручной керамики Злакусы из глины и кальцита с обжигом на открытом дровяном огне.',
      longDescription:
        'Гончарное дело Злакусы — живая многовековая традиция Западной Сербии, включённая в список ЮНЕСКО. Мастера смешивают природную глину с дроблёным кальцитом, формуют посуду на ручном круге и обжигают её на открытом огне.',
      location: 'Злакуса / Ужице',
    },
    'G-02': {
      title: 'Ткацкие мастерские пиротских килимов',
      shortDescription:
        'Понаблюдайте, как мастерицы вручную ткут знаменитые двусторонние пиротские килимы на вертикальных станках.',
      longDescription:
        'Пиротское ковроткачество — выдающееся культурное наследие юго-восточной Сербии. Безлицевые шерстяные килимы с геометрическими обережными орнаментами создаются вручную по традициям, передающимся из поколения в поколение.',
      location: 'Пирот',
    },
    'G-03': {
      title: 'Мастерские наивной живописи Ковачицы',
      shortDescription:
        'Погрузитесь в самобытный мир словацкой наивной живописи Ковачицы и посетите домашние ателье художников.',
      longDescription:
        'С середины XX века Ковачица известна как центр наивной живописи Сербии. В домашних мастерских путешественники знакомятся с действующими художниками, чьи яркие полотна запечатлели сельскую жизнь Баната.',
      location: 'Ковачица / Банат',
    },
    'G-04': {
      title: 'Мастерские создателей тамбуриц в Сомборе',
      shortDescription:
        'Побывайте у мастеров-лютьеров в Сомборе, вручную создающих традиционные струнные инструменты Воеводины.',
      longDescription:
        'Музыкальное наследие Сомбора живёт в мастерских по изготовлению тамбуриц. Из выдержанной ели, клёна и ореха мастера вручную вырезают деки и настраивают тёплое акустическое звучание инструментов.',
      location: 'Сомбор / Бачка',
    },
    'G-07': {
      title: 'Мастерские серебряной филиграни в Нише',
      shortDescription:
        'Увидьте, как мастера-ювелиры сплетают тончайшую серебряную нить в ажурные украшения византийской традиции.',
      longDescription:
        'Ниш хранит старинное балканское искусство серебряной филиграни. Работая с тонкой проволокой и миниатюрными инструментами, мастера вручную скручивают и спаивают изящные броши, серьги и орнаменты.',
      location: 'Ниш',
    },
  },
  sr: {
    '116': {
      title: 'Rukopisni tragovi Tare (Manastir Rača)',
      shortDescription:
        'Blaga šumska staza u Nacionalnom parku Tara koja povezuje manastir Rača iz 13. veka sa bistrim planinskim izvorima.',
      longDescription:
        'Mirna ruta počinje kod manastira Rača, poznatog po čuvanju srpske rukopisne tradicije, i vodi duž bistre reke Rače kroz bukove i smrčeve šume do smaragdnog izvora Lađevac.',
      location: 'Nacionalni park Tara',
    },
    '132': {
      title: 'Vino među kamenim pivnicama (Rajačke pimnice u sumrak)',
      shortDescription:
        'Bezvremeno selo sa oko 270 kamenih vinskih podruma u istočnoj Srbiji, za degustaciju prokupca i tamjanike.',
      longDescription:
        'Rajačke pimnice su jedinstvena celina kamenih podruma iz 18. i 19. veka izgrađenih isključivo za proizvodnju i čuvanje vina. Šetnja uskim kamenim sokacima u sumrak vodi u porodične podrume i degustacije.',
      location: 'Selo Rajac',
    },
  },
  zh: {
    '116': {
      title: '塔拉的手稿小径（拉查修道院与周边景观）',
      shortDescription:
        '塔拉国家公园内一条平缓静谧的林间步道，连接13世纪拉查修道院与清澈山泉。',
      longDescription:
        '步道始于以保存手抄古籍闻名的拉查修道院，沿清澈的拉查河穿过茂密的山毛榉与云杉林，通往碧绿的拉杰瓦茨山泉。',
      location: '塔拉国家公园',
    },
    '132': {
      title: '石窖中的美酒（黄昏时分的拉亚茨酒窖村）',
      shortDescription:
        '塞尔维亚东部由约270座手工石砌酒窖构成的古老村落，可品尝本土普罗库帕茨与塔姆雅尼卡葡萄酒。',
      longDescription:
        '建于18至19世纪的拉亚茨石砌酒窖专用于酿酒与陈酿。黄昏时分漫步幽静石巷并走进家族酒窖品酒，宛如步入中世纪时光。',
      location: '拉亚茨村',
    },
    'G-01': {
      title: '兹拉库萨手工制陶工坊',
      shortDescription:
        '探访列入联合国非遗名录的兹拉库萨古老制陶技艺：陶土与方解石手工拉坯，并以露天柴火烧制。',
      longDescription:
        '兹拉库萨制陶是塞尔维亚西部延续数百年的活态手工艺。当地陶艺匠人将天然陶土与粗磨方解石混合，在慢速手动陶轮上塑形，再于露天柴火窑中烧制出传统炊具。',
      location: '兹拉库萨 / 乌日策',
    },
    'G-02': {
      title: '皮罗特竖机挂毯工坊',
      shortDescription:
        '近距离观赏织毯大师在传统竖式织机上以天然羊毛手工编织正反同纹的皮罗特几何基里姆挂毯。',
      longDescription:
        '皮罗特基里姆织毯是塞尔维亚东南部极具代表性的文化遗产。工匠在竖式织机上纯手工织就正反无差、寓意丰富的几何纹样，延续世代相传的织造技艺。',
      location: '皮罗特',
    },
    'G-03': {
      title: '科瓦契察素人画派工作室',
      shortDescription:
        '走进闻名遐迩的科瓦契察斯洛伐克素人画乡，在艺术家家中画室欣赏描绘巴纳特乡村生活的浓郁油画。',
      longDescription:
        '自20世纪中叶以来，科瓦契察一直是塞尔维亚自学成才素人画派的中心。访客可造访活跃画家的家庭工作室，感受四季农事、民族服饰与乡村节庆的生动笔触。',
      location: '科瓦契察 / 巴纳特',
    },
    'G-04': {
      title: '松博尔坦布里察制琴工坊',
      shortDescription:
        '探访松博尔传统制琴大师工坊，了解伏伊伏丁那传统拨弦乐器坦布里察的手工雕琢与调音工艺。',
      longDescription:
        '松博尔的声学工艺传承于手工制作坦布里察乐器的制琴工坊。匠人精选陈年云杉、枫木与胡桃木，手工雕刻面板并细致校准共鸣，成就伏伊伏丁那音乐温润清亮的音色。',
      location: '松博尔 / 巴奇卡',
    },
    'G-07': {
      title: '尼什银丝花丝工艺大师工坊',
      shortDescription:
        '观摩尼什金银细工大师将纤细银丝手工捻制焊接成蕾丝般精巧的饰品，领略源自拜占庭时期的工艺传承。',
      longDescription:
        '尼什是巴尔干地区银丝花丝工艺的重要历史聚落。匠人手持细镊与小型焊具，以极大耐心将极细银丝编织、焊接成轻盈精致的耳饰与胸针。',
      location: '尼什',
    },
  },
};

export function getPilotStopMissingTranslation(
  recId: string,
  lang: string
): PilotStopTranslationEntry | undefined {
  const cleanLang = String(lang || '').trim().toLowerCase().split(/[-_]/)[0];
  const cleanId = String(recId || '').trim();
  if (!cleanLang || !cleanId) return undefined;
  return PILOT_STOP_MISSING_TRANSLATIONS[cleanLang]?.[cleanId];
}
