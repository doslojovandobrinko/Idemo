/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Italy — Editorial Content & Zero-Leak Country Copy
 *
 * Guarantees that every Italy visitor screen (Home, Explore, Details, Plan,
 * Partners, Profile, PDF Export) presents 100% authentic Italian copy, customs,
 * expressions, and EUR logistics across all 7 canonical languages (en, sr, de,
 * es, hu, ru, zh) with ZERO reference to any other destination, foreign
 * currencies, or unrelated events.
 */

import selectorItalyColosseum from '../assets/images/selector_italy_colosseum_1798098540351.jpg';

export interface ItalyInsiderCopy {
  featuredTitle: string;
  featuredThumb: string;
  vistaTitle: string;
  eveningTitle: string;
  dispatchSubtitle: string;
  emptyPlanMessage: string;
  savePlanHelpSubtitle: string;
  heritageCardSubtitle: string;
  heritageFallbackBody: string;
  vipHotlineNotice: string;
  partnersHeadline: string;
  partnersSubtitle: string;
  partnersRegionsHeader: string;
}

export const ITALY_UI_COPY: Record<string, ItalyInsiderCopy> = {
  en: {
    featuredTitle: 'Tuscan stone hilltowns & Piedmont Barolo cellars',
    featuredThumb: selectorItalyColosseum,
    vistaTitle: 'Dolomites rose-gold peaks & Amalfi cliffside terraces',
    eveningTitle: 'Roman Trastevere trattorias & Venetian lagoon dusk',
    dispatchSubtitle:
      'This sealed dispatch selects a curated Italy experience matched to your active Mood Orbit across Renaissance cities, alpine peaks, vineyard hills, and coastal coves.',
    emptyPlanMessage:
      'Your Italy Planner is empty. Explore Italy’s curated regions and save your favourite places first.',
    savePlanHelpSubtitle:
      'Collect places you love, schedule dates, and build your personal Italy itinerary.',
    heritageCardSubtitle:
      'Explore Roman imperial monuments, Renaissance palazzi, Venetian canals, Etruscan hilltowns, and Baroque Sicily across Italy',
    heritageFallbackBody:
      'Italy holds the world’s highest concentration of living art, architecture, and regional gastronomy—from Rome’s eternal marble and Florence’s ateliers to Venice’s quiet canals, the Dolomites, and sun-drenched Sicilian piazzas.',
    vipHotlineNotice: 'Connecting to vetted Italy local concierge...',
    partnersHeadline: 'IDEMO ITALY Concierge Network',
    partnersSubtitle:
      'Vetted licensed art historians, Tuscan and Piedmont sommeliers, Amalfi boat captains, regional culinary hosts, and private specialists across Italy.',
    partnersRegionsHeader: 'Italy Service Areas (+30)',
  },
  sr: {
    featuredTitle: 'Kameni gradići Toskane i podrumi Barola u Pijemontu',
    featuredThumb: selectorItalyColosseum,
    vistaTitle: 'Ružičasti vrhovi Dolomita i litice obale Amalfi',
    eveningTitle: 'Rimske tratorije u Trastevereu i sumrak nad venecijanskom lagunom',
    dispatchSubtitle:
      'Ova zapečaćena preporuka odabire autentično iskustvo u Italiji usklađeno sa vašim trenutnim Mood Orbit profilom između renesansnih gradova, alpskih vrhova, vinograda i mediteranskih obala.',
    emptyPlanMessage:
      'Vaš planer za Italiju je prazan. Istražite odabrane regije Italije i prvo sačuvajte omiljena mesta.',
    savePlanHelpSubtitle:
      'Sačuvajte mesta koja volite, odaberite datume i složite lični plan puta kroz Italiju.',
    heritageCardSubtitle:
      'Istražite rimske spomenike, renesansne palate, venecijanske kanale, toskanska brda i baroknu Siciliju širom Italije',
    heritageFallbackBody:
      'Italija čuva najveću svetsku riznicu žive umetnosti, arhitekture i regionalne kuhinje — od večnog Rima i firentinskih ateljea do tihih kanala Venecije, Dolomita i sunčanih sicilijanskih trgova.',
    vipHotlineNotice: 'Povezivanje sa proverenim lokalnim konsijeržom u Italiji...',
    partnersHeadline: 'IDEMO ITALIJA mreža konsijerža',
    partnersSubtitle:
      'Provereni licencirani istoričari umetnosti, somelijeri Toskane i Pijemonta, skiperi Amalfija, kulinarski domaćini i lokalni stručnjaci širom Italije.',
    partnersRegionsHeader: 'Regije usluge u Italiji (+30)',
  },
  es: {
    featuredTitle: 'Pueblos de piedra en la Toscana y bodegas de Barolo',
    featuredThumb: selectorItalyColosseum,
    vistaTitle: 'Cumbres rosadas de los Dolomitas y terrazas de Amalfi',
    eveningTitle: 'Trattorias en Trastevere y crepúsculo en la laguna veneciana',
    dispatchSubtitle:
      'Este despacho sellado elige una experiencia curada en Italia acorde a tu Mood Orbit actual entre ciudades renacentistas, picos alpinos, colinas de viñedos y costas mediterráneas.',
    emptyPlanMessage:
      'Tu planificador de Italia está vacío. Explora las regiones curadas de Italia y guarda primero tus lugares favoritos.',
    savePlanHelpSubtitle:
      'Guarda los lugares que te inspiran, organiza tus fechas y crea tu itinerario personal por Italia.',
    heritageCardSubtitle:
      'Explora monumentos imperiales romanos, palacios renacentistas, canales venecianos, pueblos etruscos y la Sicilia barroca en toda Italia',
    heritageFallbackBody:
      'Italia reúne la mayor concentración mundial de arte vivo, arquitectura y cocina regional: desde el mármol eterno de Roma y los talleres de Florencia hasta Venecia, los Dolomitas y las plazas de Sicilia.',
    vipHotlineNotice: 'Conectando con el concierge local verificado en Italia...',
    partnersHeadline: 'Red de Concierge IDEMO ITALIA',
    partnersSubtitle:
      'Historiadores del arte acreditados, sumilleres de Toscana y Piamonte, capitanes en Amalfi, anfitriones gastronómicos y expertos locales en toda Italia.',
    partnersRegionsHeader: 'Áreas de servicio en Italia (+30)',
  },
  de: {
    featuredTitle: 'Toskanische Hügelstädte & Barolo-Keller im Piemont',
    featuredThumb: selectorItalyColosseum,
    vistaTitle: 'Alpenglühen in den Dolomiten & Terrassen der Amalfiküste',
    eveningTitle: 'Römische Trattorien in Trastevere & Abendlicht in Venedig',
    dispatchSubtitle:
      'Diese versiegelte Empfehlung wählt ein kuratiertes Italien-Erlebnis passend zu Ihrem aktiven Mood Orbit zwischen Renaissancestädten, Alpengipfeln, Weinbergen und Küstenbuchten.',
    emptyPlanMessage:
      'Ihr Italien-Planer ist leer. Entdecken Sie zuerst die kuratierten Regionen Italiens und speichern Sie Ihre Favoriten.',
    savePlanHelpSubtitle:
      'Sammeln Sie Ihre Lieblingsorte, planen Sie Reisedaten und stellen Sie Ihre persönliche Italien-Route zusammen.',
    heritageCardSubtitle:
      'Entdecken Sie römische Monumente, Renaissance-Palazzi, venezianische Kanäle, etruskische Hügelstädte und das barocke Sizilien in ganz Italien',
    heritageFallbackBody:
      'Italien vereint die weltweit höchste Dichte an lebendiger Kunst, Architektur und regionaler Küche – vom ewigen Rom und den Werkstätten von Florenz bis nach Venedig, in die Dolomiten und nach Sizilien.',
    vipHotlineNotice: 'Verbindung zum geprüften lokalen Concierge in Italien...',
    partnersHeadline: 'IDEMO ITALIEN Concierge-Netzwerk',
    partnersSubtitle:
      'Geprüfte lizenzierte Kunsthistoriker, Sommeliers in Toskana & Piemont, Amalfi-Bootskapitäne, kulinarische Gastgeber und Spezialisten in ganz Italien.',
    partnersRegionsHeader: 'Service-Regionen in Italien (+30)',
  },
  hu: {
    featuredTitle: 'Toszkán kővárosok és piemonti Barolo borpincék',
    featuredThumb: selectorItalyColosseum,
    vistaTitle: 'A Dolomitok rózsás csúcsai és az Amalfi-part teraszai',
    eveningTitle: 'Római Trastevere trattoriák és velencei lagúna alkonyatkor',
    dispatchSubtitle:
      'Ez a lepecsételt ajánlás az aktív Mood Orbit hangulatodhoz illő olaszországi élményt választ ki reneszánsz városok, alpesi csúcsok, szőlődombok és öblök közül.',
    emptyPlanMessage:
      'Az Olaszország-terveződ még üres. Fedezd fel Olaszország válogatott régióit, és mentsd el kedvenc helyeidet.',
    savePlanHelpSubtitle:
      'Gyűjtsd össze kedvenc helyeidet, ütemezz dátumokat, és állítsd össze saját olaszországi útitervedet.',
    heritageCardSubtitle:
      'Fedezd fel a római műemlékeket, reneszánsz palotákat, velencei csatornákat, toszkán dombvárosokat és a barokk Szicíliát Olaszország-szerte',
    heritageFallbackBody:
      'Olaszország őrzi a világ leggazdagabb élő művészeti, építészeti és gasztronómiai örökségét – az örök Rómától és Firenze műhelyeitől Velence csatornáiig, a Dolomitokig és Szicília tereiig.',
    vipHotlineNotice: 'Kapcsolódás az ellenőrzött olaszországi helyi concierge-hez...',
    partnersHeadline: 'IDEMO OLASZORSZÁG Concierge Hálózat',
    partnersSubtitle:
      'Ellenőrzött művészettörténész vezetők, toszkán és piemonti sommelier-k, amalfi hajóskapitányok, gasztronómiai házigazdák és helyi szakértők Olaszország-szerte.',
    partnersRegionsHeader: 'Olaszországi szolgáltatási régiók (+30)',
  },
  ru: {
    featuredTitle: 'Каменные городки Тосканы и погреба Бароло в Пьемонте',
    featuredThumb: selectorItalyColosseum,
    vistaTitle: 'Розовые вершины Доломитов и террасы Амальфи',
    eveningTitle: 'Римские траттории Трастевере и сумерки венецианской лагуны',
    dispatchSubtitle:
      'Это запечатанное послание выбирает отобранный опыт в Италии под ваш текущий Mood Orbit — среди городов Ренессанса, альпийских вершин, виноградников и бухт.',
    emptyPlanMessage:
      'Ваш планировщик по Италии пуст. Сначала изучите отобранные регионы Италии и сохраните любимые места.',
    savePlanHelpSubtitle:
      'Сохраняйте понравившиеся места, назначайте даты и собирайте личный маршрут по Италии.',
    heritageCardSubtitle:
      'Исследуйте античный Рим, палаццо Возрождения, каналы Венеции, холмы Тосканы и барочную Сицилию по всей Италии',
    heritageFallbackBody:
      'Италия хранит величайшее в мире собрание живого искусства, архитектуры и региональной кухни — от вечного Рима и мастерских Флоренции до тихих каналов Венеции, Доломитов и площадей Сицилии.',
    vipHotlineNotice: 'Подключение к проверенному локальному консьержу в Италии...',
    partnersHeadline: 'Консьерж-сеть IDEMO ИТАЛИЯ',
    partnersSubtitle:
      'Проверенные лицензированные искусствоведы, сомелье Тосканы и Пьемонта, капитаны Амальфи, гастрономические хозяева и региональные эксперты по всей Италии.',
    partnersRegionsHeader: 'Регионы обслуживания в Италии (+30)',
  },
  zh: {
    featuredTitle: '托斯卡纳山城古镇与皮埃蒙特巴罗洛酒窖',
    featuredThumb: selectorItalyColosseum,
    vistaTitle: '多洛米蒂玫瑰暮峰与阿马尔菲悬崖露台',
    eveningTitle: '罗马特拉斯提弗列餐馆与威尼斯泻湖暮色',
    dispatchSubtitle:
      '这份密封推荐根据您当前的 Mood Orbit 情绪坐标，甄选意大利文艺复兴名城、阿尔卑斯雪峰、葡萄园丘陵与地中海海湾的纯粹体验。',
    emptyPlanMessage:
      '您的意大利行程计划为空。请先探索意大利精选地区并收藏您喜爱的地点。',
    savePlanHelpSubtitle:
      '收藏心仪地点、安排日期，打造您的专属意大利旅程。',
    heritageCardSubtitle:
      '探索意大利古罗马遗迹、文艺复兴宫殿、威尼斯运河、伊特鲁里亚山城与西西里巴洛克瑰宝',
    heritageFallbackBody:
      '意大利汇聚了全球最密集的鲜活艺术、建筑与地域美食遗产——从永恒之城罗马与佛罗伦萨匠人工坊，到威尼斯静谧水道、多洛米蒂群峰与西西里阳光广场。',
    vipHotlineNotice: '正在为您连接经认证的意大利本地礼宾服务...',
    partnersHeadline: 'IDEMO 意大利礼宾网络',
    partnersSubtitle:
      '汇聚全意大利经认证的持证艺术史导游、托斯卡纳与皮埃蒙特侍酒师、阿马尔菲船长、美食主理人与在地专家。',
    partnersRegionsHeader: '意大利服务区域 (+30)',
  },
};

export interface ItalyDecodedItem {
  titleEn: string;
  titleSr: string;
  titleHu: string;
  titleDe: string;
  titleEs: string;
  titleRu: string;
  titleZh: string;
  bodyEn: string;
  bodySr: string;
  bodyHu: string;
  bodyDe: string;
  bodyEs: string;
  bodyRu: string;
  bodyZh: string;
}

export const ITALY_ESSENTIALS_NOTES: ItalyDecodedItem[] = [
  {
    titleEn: 'Currency, Payments & Coperto (EUR)',
    titleSr: 'Valuta, plaćanje i coperto (EUR)',
    titleHu: 'Valuta, fizetés és coperto (EUR)',
    titleDe: 'Währung, Zahlung & Coperto (EUR)',
    titleEs: 'Moneda, pagos y coperto (EUR)',
    titleRu: 'Валюта, оплата и coperto (EUR)',
    titleZh: '货币、支付与餐桌费（欧元 EUR）',
    bodyEn:
      'Italy uses the Euro (EUR / €). Contactless cards are legally accepted nationwide even for small espresso bars; carry a few Euro coins for village markets and gelato shops. Sit-down trattorias list a modest per-person “coperto” (bread & table charge, €1.50–€4) right on the menu—it is standard and not a hidden fee.',
    bodySr:
      'Zvanična valuta u Italiji je evro (EUR / €). Beskontaktne kartice se zakonski prihvataju svuda, čak i za kafu; ponesite sitnije novčanice za pijace i sladoledžinice. U restoranima je „coperto“ (1,5–4 € po osobi za sto i hleb) standardna stavka na meniju.',
    bodyHu:
      'Olaszország hivatalos pénzneme az euró (EUR / €). Az érintésmentes kártyás fizetés országosan kötelezően elfogadott, még egy eszpresszónál is; piacokra érdemes némi készpénzt tartani. Az éttermek étlapján feltüntetett „coperto” (1,5–4 € terítékdíj) megszokott gyakorlat.',
    bodyDe:
      'In Italien gilt der Euro (EUR / €). Kontaktlose Kartenzahlung wird landesweit selbst für einen Espresso akzeptiert; etwas Kleingeld lohnt sich für Wochenmärkte. Das auf der Speisekarte ausgewiesene „Coperto“ (1,50–4 € pro Person für Gedeck & Brot) ist landesüblich.',
    bodyEs:
      'Italia utiliza el euro (EUR / €). El pago sin contacto se acepta en todo el país incluso para un café; conviene llevar algunas monedas para mercados locales. En trattorias, el «coperto» (1,50–4 € por persona por pan y mesa) figura en la carta y es completamente habitual.',
    bodyRu:
      'В Италии используется евро (EUR / €). Бесконтактные карты принимают повсеместно, даже за чашку эспрессо; немного наличных пригодится на рынках. Указанный в меню «coperto» (1,5–4 € с человека за сервировку и хлеб) — стандартная итальянская практика.',
    bodyZh:
      '意大利使用欧元（EUR / €）。全境法定支持非接触刷卡（包括单杯意式浓缩），备少量零钱用于乡村市集即可。传统餐馆菜单标注的“Coperto”（每人约1.5–4欧元的面包与餐位费）为当地惯例，非隐藏收费。',
  },
  {
    titleEn: 'Emergency & Regional Medical Care (112 / 118)',
    titleSr: 'Hitne službe i medicinska pomoć (112 / 118)',
    titleHu: 'Segélyhívó és orvosi ügyelet (112 / 118)',
    titleDe: 'Notruf & medizinische Hilfe (112 / 118)',
    titleEs: 'Emergencias y asistencia médica (112 / 118)',
    titleRu: 'Экстренные службы и медицина (112 / 118)',
    titleZh: '紧急救援与医疗热线（112 / 118）',
    bodyEn:
      'Dial 112 anywhere in Italy for the unified European emergency dispatch (Carabinieri, Police, Ambulance, Fire, and Mountain Rescue with multilingual operators). Direct medical emergency is 118, and green-cross Farmacie display rotating 24-hour night-duty rosters on every door.',
    bodySr:
      'Pozovite 112 bilo gde u Italiji za jedinstvenu evropsku hitnu pomoć (karabinjeri, policija, hitna pomoć, vatrogasci i gorska služba). Direktna medicinska pomoć je 118, a svaka apoteka (Farmacia) na ulazu ističe dežurnu 24h apoteku.',
    bodyHu:
      'Olaszországban bárhol hívható a 112-es egységes európai segélyhívó (rendőrség, mentők, tűzoltóság, hegyimentők). A közvetlen mentőszám a 118, a zöld keresztes Farmacia gyógyszertárak ajtaján pedig mindig szerepel az éjszakai ügyelet.',
    bodyDe:
      'Wählen Sie landesweit 112 für den einheitlichen europäischen Notruf (Carabinieri, Polizei, Rettungsdienst, Feuerwehr & Bergrettung). Der direkte medizinische Notruf lautet 118; Apotheken (Farmacia) hängen ihren 24-Stunden-Notdienstplan sichtbar aus.',
    bodyEs:
      'Marca 112 en cualquier punto de Italia para emergencias europeas unificadas (Carabinieri, policía, ambulancia, bomberos y rescate alpino). La asistencia médica directa es el 118, y las Farmacie muestran siempre la farmacia de guardia 24h.',
    bodyRu:
      'Звоните 112 по всей Италии для единой экстренной помощи (карабинеры, полиция, скорая, пожарные и горноспасатели). Прямой номер скорой — 118, а на дверях аптек Farmacia всегда указана ближайшая круглосуточная дежурная аптека.',
    bodyZh:
      '在意大利全境拨打 112 可接通欧盟统一多语种紧急调度（宪兵、警察、急救、消防与山地救援），直拨医疗急救为 118。绿十字药房（Farmacia）门前均张贴24小时值班药房名单。',
  },
  {
    titleEn: 'High-Speed Rail, ZTL Zones & Basilica Dress Code',
    titleSr: 'Brzi vozovi, ZTL zone i bonton u bazilikama',
    titleHu: 'Gyorsvasút, ZTL zónák és bazilika-etikett',
    titleDe: 'Hochgeschwindigkeitszüge, ZTL-Zonen & Kirchen-Etikette',
    titleEs: 'Alta velocidad, zonas ZTL y etiqueta en basílicas',
    titleRu: 'Скоростные поезда, зоны ZTL и этикет в базиликах',
    titleZh: '高铁出行、ZTL限行区与大教堂着装礼仪',
    bodyEn:
      'Frecciarossa and Italo high-speed trains link Milan, Venice, Florence, Rome, and Naples city-centre to city-centre in 1–3 hours—far faster than driving. If renting a car for Tuscany, Puglia, or the Dolomites, never drive past a “ZTL” (Zona a Traffico Limitato) camera sign in historic centres. Covered shoulders and knees are required inside major basilicas such as St. Peter’s and St. Mark’s.',
    bodySr:
      'Brzi vozovi Frecciarossa i Italo spajaju centre Milana, Venecije, Firence, Rima i Napulja za 1–3 sata. Ako iznajmljujete auto za Toskanu, Pulju ili Dolomite, nikada ne ulazite u obeleženu „ZTL“ zonu u starim gradovima. Za velike bazilike potrebna su pokrivena ramena i kolena.',
    bodyHu:
      'A Frecciarossa és Italo nagysebességű vonatok 1–3 óra alatt kötik össze Milánó, Velence, Firenze, Róma és Nápoly belvárosát. Autóbérlésnél mindig kerüld a „ZTL” (korlátozott forgalmú) történelmi zónákat. A nagy bazilikákban takart váll és térd kötelező.',
    bodyDe:
      'Die Hochgeschwindigkeitszüge Frecciarossa und Italo verbinden Mailand, Venedig, Florenz, Rom und Neapel in 1–3 Stunden direkt von Zentrum zu Zentrum. Meiden Sie mit dem Mietwagen strikt „ZTL“-Sperrzonen in Altstädten. In großen Basiliken sind bedeckte Schultern und Knie erforderlich.',
    bodyEs:
      'Los trenes Frecciarossa e Italo enlazan los centros de Milán, Venecia, Florencia, Roma y Nápoles en 1–3 horas. Si conduces por Toscana, Apulia o los Dolomitas, evita siempre las zonas «ZTL» de tráfico restringido. En las grandes basílicas se exige cubrir hombros y rodillas.',
    bodyRu:
      'Скоростные поезда Frecciarossa и Italo соединяют центры Милана, Венеции, Флоренции, Рима и Неаполя за 1–3 часа. На арендованном авто строго избегайте камер «ZTL» в исторических центрах. В крупных базиликах требуются закрытые плечи и колени.',
    bodyZh:
      'Frecciarossa 与 Italo 高铁仅需1至3小时即可市中心直达连接米兰、威尼斯、佛罗伦萨、罗马与那不勒斯。若自驾托斯卡纳、普利亚或多洛米蒂，务必避开老城“ZTL”限行抓拍区；参观圣彼得、圣马可等大教堂须遮盖双肩与膝盖。',
  },
];

export const ITALY_LOCAL_EXPRESSIONS: Array<{ term: string; meaning: string; context: string }> = [
  {
    term: 'Passeggiata',
    meaning: 'The unhurried evening stroll along the historic main street',
    context: 'Between 18:00 and 20:30, entire Italian towns step out cleanly dressed to greet neighbours, pause for gelato, and share news before dinner.',
  },
  {
    term: 'La Bella Figura',
    meaning: 'Graceful presence, thoughtfulness & care in everyday life',
    context: 'Far deeper than fashion—it reflects courtesy, warm greetings (“Buongiorno!”), good posture, and honouring craftsmanship and hospitality.',
  },
  {
    term: 'Sprezzatura',
    meaning: 'Studied nonchalance — effortless elegance without showing strain',
    context: 'Coined in Renaissance Urbino by Baldassare Castiglione, it remains the quiet soul of Italian tailoring, architecture, and hosting.',
  },
  {
    term: 'Fare la scarpetta',
    meaning: 'Swiping the last drops of rich sauce with a piece of crusty bread',
    context: 'Literally “making the little shoe”—the sincerest unspoken compliment you can pay a trattoria chef or nonna’s kitchen.',
  },
];
