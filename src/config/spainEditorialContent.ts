/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Spain — Editorial Content & Zero-Leak Country Copy
 *
 * Guarantees that every Spain visitor screen (Home, Explore, Details, Plan,
 * Partners, Profile, PDF Export) presents 100% authentic Spanish copy, customs,
 * expressions, and EUR logistics across all 7 canonical languages (en, sr, de,
 * es, hu, ru, zh) with ZERO reference to Serbia, Montenegro, Croatia, Hungary,
 * Belgrade, RSD, HUF, or EXPO 2027.
 */

import studioHeroSpain from '../assets/images/studio_hero_spain_1798225296936.jpg';

export interface SpainInsiderCopy {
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

export const SPAIN_UI_COPY: Record<string, SpainInsiderCopy> = {
  en: {
    featuredTitle: 'Rioja century cellars & San Sebastián pintxos',
    featuredThumb: studioHeroSpain,
    vistaTitle: 'Alhambra Generalife & Ronda gorge terraces',
    eveningTitle: 'Madrid barrios & Seville courtyard evenings',
    dispatchSubtitle:
      'This sealed dispatch selects a curated Spain experience matched to your active Mood Orbit across historic plazas, coastal cliffs, and regional bodegas.',
    emptyPlanMessage:
      'Your Spain Planner is empty. Explore Spain’s curated regions and save your favourite places first.',
    savePlanHelpSubtitle:
      'Collect places you love, schedule dates, and build your personal Spain itinerary.',
    heritageCardSubtitle:
      'Explore Moorish, Roman, Gothic, Modernista, and maritime heritage across Spain',
    heritageFallbackBody:
      'Spain unites Nasrid palaces, Roman aqueducts, Gothic cathedrals, Catalan Modernisme, Atlantic pilgrimage routes, and centuries-old family bodegas—linked by high-speed rail and sunlit provincial roads.',
    vipHotlineNotice: 'Connecting to vetted Spain local concierge...',
    partnersHeadline: 'IDEMO SPAIN Concierge Network',
    partnersSubtitle:
      'Vetted local heritage historians, sommeliers, private drivers, and regional artisans across Spain.',
    partnersRegionsHeader: 'Spain Service Areas (+34)',
  },
  sr: {
    featuredTitle: 'Stogodišnji podrumi Riohe i pintxos u San Sebastijanu',
    featuredThumb: studioHeroSpain,
    vistaTitle: 'Alhambra i litice iznad klisure Ronde',
    eveningTitle: 'Večeri u madridskim kvartovima i seviljskim dvorištima',
    dispatchSubtitle:
      'Ova zapečaćena preporuka odabire autentično iskustvo u Španiji usklađeno sa vašim trenutnim Mood Orbit profilom.',
    emptyPlanMessage:
      'Vaš planer za Španiju je prazan. Istražite odabrane regije Španije i prvo sačuvajte omiljena mesta.',
    savePlanHelpSubtitle:
      'Sačuvajte mesta koja volite, odaberite datume i složite lični plan puta kroz Španiju.',
    heritageCardSubtitle:
      'Upoznajte mavarsko, rimsko, gotsko, modernističko i pomorsko nasleđe Španije',
    heritageFallbackBody:
      'Španija spaja nasridske palate, rimske akvadukte, gotske katedrale, katalonski modernizam, atlantske hodočasničke puteve i vekovne porodične bodege.',
    vipHotlineNotice: 'Povezivanje sa proverenim lokalnim konsijeržom u Španiji...',
    partnersHeadline: 'IDEMO SPAIN — Mreža partnera',
    partnersSubtitle:
      'Provereni lokalni istoričari umetnosti, somelijeri, privatni vozači i regionalni majstori širom Španije.',
    partnersRegionsHeader: 'Regije Španije (+34)',
  },
  es: {
    featuredTitle: 'Bodegas centenarias de Rioja y pintxos en San Sebastián',
    featuredThumb: studioHeroSpain,
    vistaTitle: 'La Alhambra y los miradores del Tajo de Ronda',
    eveningTitle: 'Tardes en los barrios de Madrid y patios de Sevilla',
    dispatchSubtitle:
      'Este despacho selecciona una experiencia curada en España alineada con tu Mood Orbit activo entre plazas históricas, costas y bodegas.',
    emptyPlanMessage:
      'Tu planificador de España está vacío. Explora las regiones curadas y guarda primero tus lugares favoritos.',
    savePlanHelpSubtitle:
      'Guarda los lugares que te inspiran, elige fechas y diseña tu itinerario personal por España.',
    heritageCardSubtitle:
      'Explora el legado romano, nazarí, gótico, modernista y marítimo de España',
    heritageFallbackBody:
      'España entrelaza palacios nazaríes, acueductos romanos, catedrales góticas, modernismo catalán, rutas jacobeas y bodegas familiares centenarias conectadas por alta velocidad.',
    vipHotlineNotice: 'Conectando con el conserje local verificado en España...',
    partnersHeadline: 'Red de Socios IDEMO SPAIN',
    partnersSubtitle:
      'Historiadores locales, sumilleres, conductores privados y artesanos seleccionados en España.',
    partnersRegionsHeader: 'Áreas de servicio en España (+34)',
  },
  de: {
    featuredTitle: 'Jahrhundertealte Rioja-Bodegas & Pintxos in San Sebastián',
    featuredThumb: studioHeroSpain,
    vistaTitle: 'Alhambra Generalife & Schluchtterrassen von Ronda',
    eveningTitle: 'Abende in Madrids Vierteln & Sevillaner Patios',
    dispatchSubtitle:
      'Diese versiegelte Empfehlung wählt ein kuratiertes Spanien-Erlebnis passend zu Ihrem aktiven Mood Orbit.',
    emptyPlanMessage:
      'Ihr Spanien-Planer ist noch leer. Entdecken Sie Spaniens kuratierte Regionen und speichern Sie zuerst Ihre Favoriten.',
    savePlanHelpSubtitle:
      'Sammeln Sie Ihre Lieblingsorte, legen Sie Termine fest und gestalten Sie Ihren persönlichen Spanien-Reiseplan.',
    heritageCardSubtitle:
      'Entdecken Sie das römische, maurische, gotische, modernistische und maritime Erbe Spaniens',
    heritageFallbackBody:
      'Spanien vereint Nasridenpaläste, römische Aquädukte, gotische Kathedralen, katalanischen Modernisme, Pilgerwege am Atlantik und traditionsreiche Familienbodegas.',
    vipHotlineNotice: 'Verbindung zum geprüften lokalen Spanien-Concierge...',
    partnersHeadline: 'IDEMO SPAIN Partnernetzwerk',
    partnersSubtitle:
      'Geprüfte Kulturhistoriker, Sommeliers, private Fahrer und regionale Handwerksmeister in Spanien.',
    partnersRegionsHeader: 'Service-Regionen Spanien (+34)',
  },
  hu: {
    featuredTitle: 'Évszázados Rioja borpincék és San Sebastián pintxos',
    featuredThumb: studioHeroSpain,
    vistaTitle: 'Az Alhambra kertjei és Ronda sziklateraszai',
    eveningTitle: 'Madridi negyedek és sevillai belső udvarok estéi',
    dispatchSubtitle:
      'Ez a lepecsételt ajánlás az aktív Mood Orbit profiljához illő, válogatott spanyolországi élményt választ ki.',
    emptyPlanMessage:
      'A spanyolországi útinaplója még üres. Fedezze fel a válogatott régiókat és mentsen el kedvenc helyeket.',
    savePlanHelpSubtitle:
      'Gyűjtse össze kedvenc helyeit, állítson be dátumokat, és állítsa össze személyes spanyolországi útvonalát.',
    heritageCardSubtitle:
      'Fedezze fel Spanyolország római, mór, gótikus, modernista és tengerészeti örökségét',
    heritageFallbackBody:
      'Spanyolországban a naszrida paloták, római vízvezetékek, gótikus katedrálisok, a katalán modernizmus és évszázados családi borászatok találkoznak.',
    vipHotlineNotice: 'Kapcsolódás az ellenőrzött helyi spanyolországi concierge-hez...',
    partnersHeadline: 'IDEMO SPAIN Partnerhálózat',
    partnersSubtitle:
      'Ellenőrzött helyi művészettörténészek, sommelier-k, privát sofőrök és kézműves mesterek Spanyolországban.',
    partnersRegionsHeader: 'Spanyolországi régiók (+34)',
  },
  ru: {
    featuredTitle: 'Вековые погреба Риохи и пинчос в Сан-Себастьяне',
    featuredThumb: studioHeroSpain,
    vistaTitle: 'Сады Альгамбры и панорамы ущелья Ронды',
    eveningTitle: 'Вечера в кварталах Мадрида и патио Севильи',
    dispatchSubtitle:
      'Это запечатанное послание подбирает авторское впечатление в Испании в соответствии с вашим активным Mood Orbit.',
    emptyPlanMessage:
      'Ваш планировщик по Испании пуст. Изучите отобранные регионы Испании и сохраните любимые места.',
    savePlanHelpSubtitle:
      'Сохраняйте понравившиеся места, выбирайте даты и составляйте личный маршрут по Испании.',
    heritageCardSubtitle:
      'Откройте римское, мавританское, готическое, модернистское и морское наследие Испании',
    heritageFallbackBody:
      'Испания объединяет дворцы Насридов, римские акведуки, готические соборы, каталонский модернизм, атлантические паломнические тропы и семейные бодеги.',
    vipHotlineNotice: 'Соединение с проверенным локальным консьержем в Испании...',
    partnersHeadline: 'Сеть партнёров IDEMO SPAIN',
    partnersSubtitle:
      'Проверенные историки, сомелье, частные водители и региональные ремесленники Испании.',
    partnersRegionsHeader: 'Регионы Испании (+34)',
  },
  zh: {
    featuredTitle: '里奥哈百年酒窖与圣塞瓦斯蒂安小食吧',
    featuredThumb: studioHeroSpain,
    vistaTitle: '阿尔罕布拉宫花园与龙达悬崖露台',
    eveningTitle: '马德里老街区与塞维利亚中庭夜色',
    dispatchSubtitle:
      '此精选锦囊根据您当前的 Mood Orbit，为您匹配西班牙古城广场、海岸悬崖与百年酒庄的隐秘体验。',
    emptyPlanMessage:
      '您的西班牙行程单为空。请先探索西班牙精选区域并收藏心仪地点。',
    savePlanHelpSubtitle:
      '收藏喜爱的地点，安排日期，打造您的专属西班牙行程。',
    heritageCardSubtitle:
      '探索西班牙的古罗马、摩尔、哥特、现代主义与海洋遗产',
    heritageFallbackBody:
      '西班牙汇集了纳斯里德宫殿、古罗马输水道、哥特大教堂、加泰罗尼亚现代主义建筑、大西洋朝圣之路与百年家族酒庄，并由高铁网络优雅相连。',
    vipHotlineNotice: '正在连接西班牙认证本地礼宾团队...',
    partnersHeadline: 'IDEMO SPAIN 礼宾合作伙伴网络',
    partnersSubtitle:
      '覆盖西班牙精选区域的认证文化学者、侍酒师、私人司机与地方匠人。',
    partnersRegionsHeader: '西班牙服务区域 (+34)',
  },
};

export interface SpainDecodedItem {
  term: string;
  meaning: string;
  context: string;
}

export const SPAIN_ESSENTIALS_NOTES = [
  {
    titleEn: 'Currency & Payments (EUR)',
    titleSr: 'Valuta i plaćanje (EUR)',
    titleHu: 'Valuta és fizetés (EUR)',
    titleDe: 'Währung & Zahlung (EUR)',
    titleEs: 'Moneda y pagos (EUR)',
    titleRu: 'Валюта и оплата (EUR)',
    titleZh: '货币与支付（欧元 EUR）',
    bodyEn:
      'Spain uses the Euro (€). Contactless cards work almost everywhere, including city metros and taxis, while village bakeries, municipal markets, and neighbourhood tapas bars still appreciate small Euro notes.',
    bodySr:
      'Španija koristi evro (€). Beskontaktne kartice prihvaćene su gotovo svuda, uključujući metro i taksi, dok male pekare, pijace i lokalni tapas barovi cene sitnije novčanice.',
    bodyHu:
      'Spanyolországban az euró (€) a hivatalos fizetőeszköz. Az érintésmentes kártyák szinte mindenhol működnek, de kisebb piacokon és tapas bárokban hasznos némi készpénz.',
    bodyDe:
      'In Spanien gilt der Euro (€). Kontaktlose Karten werden fast überall akzeptiert, auch in Metro und Taxis; kleine Markthallen und Nachbarschafts-Tapasbars freuen sich über kleines Bargeld.',
    bodyEs:
      'España utiliza el euro (€). Las tarjetas sin contacto funcionan casi en cualquier lugar, incluidos metro y taxis; conviene llevar algo de efectivo para mercados y bares de barrio.',
    bodyRu:
      'В Испании действует евро (€). Бесконтактные карты принимают почти везде, включая метро и такси, однако для рынков и небольших тапас-баров полезно иметь немного наличных.',
    bodyZh:
      '西班牙使用欧元（€）。非接触式银行卡几乎全境通用（含地铁与出租车），但在乡村市集、老面包房与街坊小食吧备少量小额现金更从容。',
  },
  {
    titleEn: 'Emergency & Regional Safety (112 / 091 / 061)',
    titleSr: 'Hitne službe i bezbednost (112 / 091 / 061)',
    titleHu: 'Segélyhívó és biztonság (112 / 091 / 061)',
    titleDe: 'Notruf & Sicherheit (112 / 091 / 061)',
    titleEs: 'Emergencias y seguridad (112 / 091 / 061)',
    titleRu: 'Экстренные службы (112 / 091 / 061)',
    titleZh: '紧急联络与安全（112 / 091 / 061）',
    bodyEn:
      'Dial 112 for multilingual EU emergency dispatch nationwide (police, fire, ambulance), 091 for National Police, and 061 for urgent medical assistance across mainland Spain and the islands.',
    bodySr:
      'Pozovite 112 za višejezičnu evropsku hitnu službu širom Španije, 091 za nacionalnu policiju i 061 za hitnu medicinsku pomoć na kopnu i ostrvima.',
    bodyHu:
      'Hívja a 112-t többnyelvű európai segélyhíváshoz országszerte, a 091-et a nemzeti rendőrséghez és a 061-et sürgős orvosi segítséghez.',
    bodyDe:
      'Wählen Sie 112 für den mehrsprachigen EU-Notruf in ganz Spanien, 091 für die Nationalpolizei und 061 für den medizinischen Notdienst.',
    bodyEs:
      'Llame al 112 para emergencias multilingües en toda España, al 091 para la Policía Nacional y al 061 para urgencias sanitarias.',
    bodyRu:
      'Набирайте 112 для многоязычной экстренной службы по всей Испании, 091 — национальная полиция, 061 — срочная медицинская помощь.',
    bodyZh:
      '全境可拨打 112（多语种欧盟统一急救热线），091 为国家警察，061 为西班牙本土及海岛紧急医疗热线。',
  },
  {
    titleEn: 'Spanish Meal Rhythm & High-Speed Rail',
    titleSr: 'Španski ritam obroka i brzi vozovi',
    titleHu: 'Spanyol étkezési ritmus és gyorsvasút',
    titleDe: 'Spanischer Tagesrhythmus & Hochgeschwindigkeitszüge',
    titleEs: 'Ritmo gastronómico y trenes de alta velocidad',
    titleRu: 'Испанский ритм дня и скоростные поезда',
    titleZh: '西班牙用餐节奏与高速铁路',
    bodyEn:
      'Lunch runs from 14:00 to 16:00 and serious kitchens reopen for dinner around 20:30–21:00. Book AVE / Iryo / Ouigo high-speed trains and Alhambra or Sagrada Família entries well ahead.',
    bodySr:
      'Ručak traje od 14:00 do 16:00, a kuhinje se za večeru otvaraju tek oko 20:30–21:00. Brze vozove (AVE) i ulaznice za Alhambru ili Sagradu Familiju rezervišite unapred.',
    bodyHu:
      'Az ebéd 14:00 és 16:00 között zajlik, a vacsorakonyhák pedig 20:30–21:00 körül nyitnak. Az AVE gyorsvonatokat és az Alhambra jegyeket érdemes előre lefoglalni.',
    bodyDe:
      'Das Mittagessen dauert von 14:00 bis 16:00 Uhr, gute Küchen öffnen abends erst gegen 20:30–21:00 Uhr. Buchen Sie AVE-Züge sowie Alhambra- und Sagrada-Família-Tickets frühzeitig.',
    bodyEs:
      'El almuerzo se sirve entre las 14:00 y las 16:00 y las cocinas abren para cenar hacia las 20:30–21:00. Reserve con antelación trenes de alta velocidad y entradas de la Alhambra.',
    bodyRu:
      'Обед длится с 14:00 до 16:00, а кухни на ужин открываются около 20:30–21:00. Билеты на поезда AVE и в Альгамбру или Саграда Фамилию бронируйте заранее.',
    bodyZh:
      '西班牙午餐通常为 14:00–16:00，优质餐厅晚餐多在 20:30–21:00 后开餐；请务必提前预订 AVE 高铁以及阿尔罕布拉宫与圣家堂门票。',
  },
];

export const SPAIN_LOCAL_EXPRESSIONS: SpainDecodedItem[] = [
  {
    term: 'Sobremesa',
    meaning: 'Unhurried conversation lingering at the table',
    context: 'The cherished hour after lunch or dinner over espresso or digestif where nobody rushes the bill.',
  },
  {
    term: 'Paseo',
    meaning: 'Evening architectural stroll at dusk',
    context: 'As heat softens after 19:00, entire neighbourhoods step out onto plazas and tree-lined ramblas.',
  },
  {
    term: 'Tapear',
    meaning: 'Moving bar to bar for one house specialty each',
    context: 'Rather than sitting for one full meal, savour a single signature dish and a glass per stop.',
  },
  {
    term: 'Duende',
    meaning: 'Heightened artistic soul & emotional presence',
    context: 'Born in Andalusian flamenco, used for any moment of music, architecture, or craft that moves you.',
  },
];
