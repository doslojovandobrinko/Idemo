/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Turkey — Editorial Content & Zero-Leak Country Copy
 *
 * Guarantees that every Turkey visitor screen (Home, Explore, Details, Plan,
 * Partners, Profile, PDF Export) presents 100% authentic Turkish copy, customs,
 * expressions, and TRY logistics across all 7 canonical languages (en, sr, de,
 * es, hu, ru, zh) with ZERO reference to Serbia, Montenegro, Croatia, Hungary,
 * Spain, Greece, Belgrade, RSD, HUF, or EXPO 2027.
 */

import selectorTurkeyCappadocia from '../assets/images/selector_turkey_cappadocia_1798098538748.jpg';

export interface TurkeyInsiderCopy {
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

export const TURKEY_UI_COPY: Record<string, TurkeyInsiderCopy> = {
  en: {
    featuredTitle: 'Bosphorus wooden yalı mansions & Urla Aegean vineyards',
    featuredThumb: selectorTurkeyCappadocia,
    vistaTitle: 'Cappadocia tuff valleys & Lycian turquoise headlands',
    eveningTitle: 'Karaköy meyhane tables & Golden Horn dusk crossings',
    dispatchSubtitle:
      'This sealed dispatch selects a curated Turkey experience matched to your active Mood Orbit across two continents, volcanic valleys, ancient marble cities, and coastal coves.',
    emptyPlanMessage:
      'Your Turkey Planner is empty. Explore Turkey’s curated regions and save your favourite places first.',
    savePlanHelpSubtitle:
      'Collect places you love, schedule dates, and build your personal Turkey itinerary.',
    heritageCardSubtitle:
      'Explore Ottoman imperial palaces, Byzantine basilicas, Lycian cliff tombs, Göbekli Tepe, and Anatolian silk-road caravanserais across Turkey',
    heritageFallbackBody:
      'Turkey bridges Europe and Asia across millennia of living history—from Istanbul’s imperial domes and Cappadocia’s rock-hewn monasteries to Ephesus’ marble avenues, Turquoise Coast coves, and Gaziantep’s master kitchens.',
    vipHotlineNotice: 'Connecting to vetted Turkey local concierge...',
    partnersHeadline: 'IDEMO TURKEY Concierge Network',
    partnersSubtitle:
      'Vetted licensed cultural guides, Anatolian archaeologists, Turquoise Coast gulet captains, culinary hosts, and regional specialists across Turkey.',
    partnersRegionsHeader: 'Turkey Service Areas (+30)',
  },
  sr: {
    featuredTitle: 'Drvene vile na Bosforu i egejski vinogradi Urle',
    featuredThumb: selectorTurkeyCappadocia,
    vistaTitle: 'Doline Kapadokije i tirkizni rtovi Likije',
    eveningTitle: 'Stolovi mehana u Karakoju i zalazak nad Zlatnim rogom',
    dispatchSubtitle:
      'Ova zapečaćena preporuka odabire autentično iskustvo u Turskoj usklađeno sa vašim trenutnim Mood Orbit profilom između dva kontinenta, vulkanskih dolina i antičkih gradova.',
    emptyPlanMessage:
      'Vaš planer za Tursku je prazan. Istražite odabrane regije Turske i prvo sačuvajte omiljena mesta.',
    savePlanHelpSubtitle:
      'Sačuvajte mesta koja volite, odaberite datume i složite lični plan puta kroz Tursku.',
    heritageCardSubtitle:
      'Istražite osmanske palate, vizantijske bazilike, likijske grobnice u steni, Gobekli Tepe i anadolijske karavansaraje širom Turske',
    heritageFallbackBody:
      'Turska spaja Evropu i Aziju kroz milenijume žive istorije — od istanbulskih kupola i manastira Kapadokije do mermernih ulica Efesa, tirkiznih uvala i čuvene kuhinje Gaziantepa.',
    vipHotlineNotice: 'Povezivanje sa proverenim lokalnim konsijeržom u Turskoj...',
    partnersHeadline: 'IDEMO TURSKA mreža konsijerža',
    partnersSubtitle:
      'Provereni licencirani vodiči, istoričari Anadolije, kapetani guleta, kulinarski domaćini i lokalni stručnjaci širom Turske.',
    partnersRegionsHeader: 'Regije usluge u Turskoj (+30)',
  },
  es: {
    featuredTitle: 'Mansiones otomanas del Bósforo y viñedos de Urla',
    featuredThumb: selectorTurkeyCappadocia,
    vistaTitle: 'Valles volcánicos de Capadocia y cabos turquesa de Licia',
    eveningTitle: 'Mesas de meyhane en Karaköy y travesías al caer la tarde',
    dispatchSubtitle:
      'Este despacho sellado elige una experiencia curada en Turquía acorde a tu Mood Orbit actual entre dos continentes, valles de toba, ciudades de mármol y calas mediterráneas.',
    emptyPlanMessage:
      'Tu planificador de Turquía está vacío. Explora las regiones curadas de Turquía y guarda primero tus lugares favoritos.',
    savePlanHelpSubtitle:
      'Guarda los lugares que te inspiran, organiza tus fechas y crea tu itinerario personal por Turquía.',
    heritageCardSubtitle:
      'Explora palacios imperiales otomanos, basílicas bizantinas, tumbas licias, Göbekli Tepe y caravasares de Anatolia en toda Turquía',
    heritageFallbackBody:
      'Turquía une Europa y Asia a través de milenios de historia viva: desde las cúpulas de Estambul y los valles de Capadocia hasta Éfeso, la Costa Turquesa y las cocinas maestras de Gaziantep.',
    vipHotlineNotice: 'Conectando con el concierge local verificado en Turquía...',
    partnersHeadline: 'Red de Concierge IDEMO TURQUÍA',
    partnersSubtitle:
      'Guías oficiales acreditados, historiadores de Anatolia, capitanes de goleta, anfitriones gastronómicos y expertos locales en toda Turquía.',
    partnersRegionsHeader: 'Áreas de servicio en Turquía (+30)',
  },
  de: {
    featuredTitle: 'Osmanische Yalı-Villen am Bosporus & Weingüter von Urla',
    featuredThumb: selectorTurkeyCappadocia,
    vistaTitle: 'Tuffsteintäler Kappadokiens & türkisblaue Kaps von Lykien',
    eveningTitle: 'Meyhane-Tische in Karaköy & Abendfahrten über das Goldene Horn',
    dispatchSubtitle:
      'Diese versiegelte Empfehlung wählt ein kuratiertes Türkei-Erlebnis passend zu Ihrem aktiven Mood Orbit zwischen zwei Kontinenten, Vulkantälern, antiken Marmorstädten und Buchten.',
    emptyPlanMessage:
      'Ihr Türkei-Planer ist leer. Entdecken Sie zuerst die kuratierten Regionen der Türkei und speichern Sie Ihre Favoriten.',
    savePlanHelpSubtitle:
      'Sammeln Sie Ihre Lieblingsorte, planen Sie Reisedaten und stellen Sie Ihre persönliche Türkei-Route zusammen.',
    heritageCardSubtitle:
      'Entdecken Sie osmanische Paläste, byzantinische Basiliken, lykische Felsengräber, Göbekli Tepe und anatolische Karawansereien in der Türkei',
    heritageFallbackBody:
      'Die Türkei verbindet Europa und Asien durch Jahrtausende lebendiger Geschichte – von den Kuppeln Istanbuls und den Höhlenklöstern Kappadokiens bis nach Ephesos, zur Türkisküste und nach Gaziantep.',
    vipHotlineNotice: 'Verbindung zum geprüften lokalen Concierge in der Türkei...',
    partnersHeadline: 'IDEMO TÜRKEI Concierge-Netzwerk',
    partnersSubtitle:
      'Geprüfte lizensierte Kulturguides, Anatolien-Historiker, Gulet-Kapitäne, kulinarische Gastgeber und Spezialisten in der gesamten Türkei.',
    partnersRegionsHeader: 'Service-Regionen in der Türkei (+30)',
  },
  hu: {
    featuredTitle: 'Boszporusz-parti yalı villák és Urla égei borbirtokai',
    featuredThumb: selectorTurkeyCappadocia,
    vistaTitle: 'Kappadókia tufavölgyei és Lükia türkiz fokai',
    eveningTitle: 'Karaköy meyhane asztalai és alkonyati átkelések az Aranyszarvon',
    dispatchSubtitle:
      'Ez a lepecsételt ajánlás az aktív Mood Orbit hangulatodhoz illő törökországi élményt választ ki két kontinens, vulkáni völgyek, ókori márványvárosok és öblök közül.',
    emptyPlanMessage:
      'A Törökország-terveződ még üres. Fedezd fel Törökország válogatott régióit, és mentsd el kedvenc helyeidet.',
    savePlanHelpSubtitle:
      'Gyűjtsd össze kedvenc helyeidet, ütemezz dátumokat, és állítsd össze saját törökországi útitervedet.',
    heritageCardSubtitle:
      'Fedezd fel az oszmán palotákat, bizánci bazilikákat, lükiai sziklasírokat, Göbekli Tepét és anatóliai karavánszerájokat Törökországban',
    heritageFallbackBody:
      'Törökország Európát és Ázsiát köti össze évezredes élő történelemmel – Isztambul kupoláitól és Kappadókia sziklakolostoraitól Epheszosz márványutcáiig, a Türkiz-partig és Gaziantep konyhájáig.',
    vipHotlineNotice: 'Kapcsolódás az ellenőrzött törökországi helyi concierge-hez...',
    partnersHeadline: 'IDEMO TÖRÖKORSZÁG Concierge Hálózat',
    partnersSubtitle:
      'Ellenőrzött licencelt idegenvezetők, anatóliai történészek, gulet-kapitányok, gasztronómiai házigazdák és helyi szakértők Törökország-szerte.',
    partnersRegionsHeader: 'Törökországi szolgáltatási régiók (+30)',
  },
  ru: {
    featuredTitle: 'Деревянные особняки ялы на Босфоре и виноградники Урлы',
    featuredThumb: selectorTurkeyCappadocia,
    vistaTitle: 'Туфовые долины Каппадокии и бирюзовые мысы Ликии',
    eveningTitle: 'Столы мейхане в Каракёе и закатные переправы через Золотой Рог',
    dispatchSubtitle:
      'Это запечатанное послание выбирает отобранный опыт в Турции под ваш текущий Mood Orbit — между двумя континентами, вулканическими долинами, античными городами и бухтами.',
    emptyPlanMessage:
      'Ваш планировщик по Турции пуст. Сначала изучите отобранные регионы Турции и сохраните любимые места.',
    savePlanHelpSubtitle:
      'Сохраняйте понравившиеся места, назначайте даты и собирайте личный маршрут по Турции.',
    heritageCardSubtitle:
      'Исследуйте османские дворцы, византийские базилики, ликийские гробницы, Гёбекли-Тепе и караван-сараи Анатолии в Турции',
    heritageFallbackBody:
      'Турция соединяет Европу и Азию тысячелетиями живой истории — от куполов Стамбула и пещерных монастырей Каппадокии до мраморных улиц Эфеса, Бирюзового берега и гастрономии Газиантепа.',
    vipHotlineNotice: 'Подключение к проверенному локальному консьержу в Турции...',
    partnersHeadline: 'Консьерж-сеть IDEMO ТУРЦИЯ',
    partnersSubtitle:
      'Проверенные лицензированные гиды, историки Анатолии, капитаны гулетов, гастрономические хозяева и региональные эксперты по всей Турции.',
    partnersRegionsHeader: 'Регионы обслуживания в Турции (+30)',
  },
  zh: {
    featuredTitle: '博斯普鲁斯木质滨海府邸与乌尔拉爱琴海酒庄',
    featuredThumb: selectorTurkeyCappadocia,
    vistaTitle: '卡帕多奇亚凝灰岩峡谷与吕基亚碧海岬角',
    eveningTitle: '卡拉柯伊酒馆餐桌与金角湾暮色渡轮',
    dispatchSubtitle:
      '这份密封推荐根据您当前的 Mood Orbit 情绪坐标，跨越欧亚两洲，精选土耳其火山谷地、大理石古城与碧海港湾的纯粹体验。',
    emptyPlanMessage:
      '您的土耳其行程计划为空。请先探索土耳其精选地区并收藏您喜爱的地点。',
    savePlanHelpSubtitle:
      '收藏心仪地点、安排日期，打造您的专属土耳其旅程。',
    heritageCardSubtitle:
      '探索土耳其奥斯曼帝国宫殿、拜占庭圣殿、吕基亚崖墓、哥贝克力石阵与安纳托利亚丝路驿站',
    heritageFallbackBody:
      '土耳其以数千年鲜活历史连通欧亚大陆——从伊斯坦布尔穹顶与卡帕多奇亚岩窟修道院，到以弗所大理石大道、绿松石海岸隐秘海湾与加济安泰普匠心美食。',
    vipHotlineNotice: '正在为您连接经认证的土耳其本地礼宾服务...',
    partnersHeadline: 'IDEMO 土耳其礼宾网络',
    partnersSubtitle:
      '汇聚全土耳其经认证的持证文化导游、安纳托利亚考古学者、绿松石海岸木帆船长、美食主理人与在地专家。',
    partnersRegionsHeader: '土耳其服务区域 (+30)',
  },
};

export interface TurkeyDecodedItem {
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

export const TURKEY_ESSENTIALS_NOTES: TurkeyDecodedItem[] = [
  {
    titleEn: 'Currency & Payments (TRY)',
    titleSr: 'Valuta i plaćanje (TRY)',
    titleHu: 'Valuta és fizetés (TRY)',
    titleDe: 'Währung & Zahlung (TRY)',
    titleEs: 'Moneda y pagos (TRY)',
    titleRu: 'Валюта и оплата (TRY)',
    titleZh: '货币与支付（土耳其里拉 TRY）',
    bodyEn:
      'Turkey uses the Turkish Lira (TRY / ₺). Contactless cards are widely accepted across Istanbul, Izmir, Cappadocia, and coastal towns; carry modest TRY notes for ferries (Istanbulkart top-ups), spice bazaars, dolmuş minibuses, and tea houses.',
    bodySr:
      'Zvanična valuta u Turskoj je turska lira (TRY / ₺). Beskontaktne kartice su široko prihvaćene u Istanbulu, Izmiru, Kapadokiji i na obali; ponesite manji iznos lira za bazare, čajdžinice, trajekte i dolmuš prevoz.',
    bodyHu:
      'Törökország hivatalos pénzneme a török líra (TRY / ₺). Az érintésmentes kártyás fizetés széles körben elterjedt, de bazárokhoz, teázókhoz, kompokhoz és dolmuş kisbuszokhoz érdemes készpénzt tartani.',
    bodyDe:
      'In der Türkei gilt die Türkische Lira (TRY / ₺). Kontaktlose Kartenzahlung ist in Istanbul, Izmir, Kappadokien und an der Küste weit verbreitet; etwas Bargeld lohnt sich für Basare, Teestuben, Fähren und Dolmuş-Kleinbusse.',
    bodyEs:
      'Turquía utiliza la lira turca (TRY / ₺). El pago sin contacto se acepta ampliamente en Estambul, Esmirna, Capadocia y la costa; conviene llevar efectivo en liras para bazares, casas de té y minibuses dolmuş.',
    bodyRu:
      'В Турции используется турецкая лира (TRY / ₺). Бесконтактные карты широко принимают в Стамбуле, Измире, Каппадокии и на побережье; немного наличных пригодится на базарах, в чайных, на паромах и в долмушах.',
    bodyZh:
      '土耳其使用土耳其里拉（TRY / ₺）。伊斯坦布尔、伊兹密尔、卡帕多奇亚及沿海城镇普遍支持非接触刷卡；建议备适量里拉现金用于市集、茶馆、渡轮公交卡（Istanbulkart）充值及小巴（Dolmuş）。',
  },
  {
    titleEn: 'Unified Emergency & Tourist Help (112 / 179)',
    titleSr: 'Jedinstvena hitna služba i podrška (112 / 179)',
    titleHu: 'Egységes segélyhívó és turistaügyelet (112 / 179)',
    titleDe: 'Einheitlicher Notruf & Touristen-Info (112 / 179)',
    titleEs: 'Emergencias unificadas y asistencia (112 / 179)',
    titleRu: 'Единая экстренная служба (112 / 179)',
    titleZh: '统一紧急救援与旅游热线（112 / 179）',
    bodyEn:
      'Dial 112 anywhere in Turkey for unified emergency dispatch (Ambulance, Police, Gendarmerie, Fire, and Coast Guard with multilingual operators). Dial 179 for the Ministry of Culture and Tourism visitor assistance line.',
    bodySr:
      'Pozovite 112 bilo gde u Turskoj za jedinstvenu hitnu pomoć (hitna medicinska pomoć, policija, žandarmerija, vatrogasci i obalska straža). Pozovite 179 za turističku podršku.',
    bodyHu:
      'Törökországban bárhol hívható a 112-es egységes segélyhívó (mentők, rendőrség, csendőrség, tűzoltóság, parti őrség). A 179-es számon a turisztikai információs vonal érhető el.',
    bodyDe:
      'Wählen Sie landesweit 112 für den einheitlichen Notruf (Rettungsdienst, Polizei, Gendarmerie, Feuerwehr und Küstenwache mit mehrsprachiger Vermittlung) sowie 179 für die offizielle Touristen-Hotline.',
    bodyEs:
      'Marca 112 en cualquier punto de Turquía para emergencias unificadas (ambulancia, policía, gendarmería, bomberos y guardacostas) y 179 para la línea oficial de asistencia al visitante.',
    bodyRu:
      'Звоните 112 по всей Турции для единой экстренной помощи (скорая, полиция, жандармерия, пожарные и береговая охрана), а 179 — для официальной линии помощи туристам.',
    bodyZh:
      '在土耳其全境拨打 112 可接通统一多语种紧急调度（急救、警察、宪兵、消防与海岸警卫队）；拨打 179 可联系文化和旅游部官方游客协助热线。',
  },
  {
    titleEn: 'Bosphorus Ferries, Domestic Flights & Mosque Etiquette',
    titleSr: 'Bosforski trajekti, domaći letovi i bonton u džamijama',
    titleHu: 'Boszporuszi kompok, belföldi járatok és mecset-etikett',
    titleDe: 'Bosporus-Fähren, Inlandsflüge & Moschee-Etikette',
    titleEs: 'Ferris del Bósforo, vuelos internos y etiqueta en mezquitas',
    titleRu: 'Паромы Босфора, перелёты и этикет в мечетях',
    titleZh: '博斯普鲁斯渡轮、国内航班与清真寺礼仪',
    bodyEn:
      'Public Şehir Hatları ferries cross between Europe and Asia in 20 minutes with open tea decks—far calmer than bridge traffic. For Cappadocia, Ephesus, or Gaziantep, short 1-hour domestic flights save full days. Outside prayer times, active mosques welcome respectful visitors (shoes off, shoulders and knees covered; women wear a headscarf).',
    bodySr:
      'Javni trajekti Şehir Hatları prelaze između Evrope i Azije za 20 minuta sa palubom za čaj — mirnije od saobraćaja na mostovima. Za Kapadokiju, Efes ili Gaziantep kratki domaći letovi štede čitav dan. Van vremena molitve aktivne džamije primaju posetioce uz pristojnu odeću i izuvanje.',
    bodyHu:
      'A Şehir Hatları közösségi kompok 20 perc alatt kelnek át Európa és Ázsia között teázós fedélzettel. Kappadókiába, Epheszoszba vagy Gaziantepbe rövid belföldi járatokkal egy egész nap megspórolható. Imádságon kívül a működő mecsetek tiszteletteljes öltözetben látogathatók.',
    bodyDe:
      'Die öffentlichen Şehir-Hatları-Fähren verbinden Europa und Asien in 20 Minuten mit offenem Teedeck – entspannter als der Brückenverkehr. Nach Kappadokien, Ephesos oder Gaziantep sparen kurze Inlandsflüge ganze Reisetage. Außerhalb der Gebetszeiten heißen Moscheen respektvoll gekleidete Besucher willkommen.',
    bodyEs:
      'Los ferris públicos Şehir Hatları cruzan entre Europa y Asia en 20 minutos con cubierta abierta y té turco. Para Capadocia, Éfeso o Gaziantep, vuelos internos de una hora ahorran jornadas enteras. Fuera de los horarios de oración, las mezquitas reciben visitantes con vestimenta respetuosa.',
    bodyRu:
      'Городские паромы Şehir Hatları пересекают границу Европы и Азии за 20 минут с чаем на открытой палубе. В Каппадокию, Эфес и Газиантеп удобнее лететь часовым внутренним рейсом. Вне времени намаза действующие мечети открыты для гостей в скромной одежде.',
    bodyZh:
      '乘坐 Şehir Hatları 公共渡轮仅需20分钟即可在欧亚两岸穿行，甲板品茶远胜大桥堵车。前往卡帕多奇亚、以弗所或加济安泰普建议乘约1小时国内航班省时省力。非礼拜时段清真寺欢迎礼貌参观（须脱鞋、遮盖肩膝，女士需戴头巾）。',
  },
];

export const TURKEY_LOCAL_EXPRESSIONS: Array<{ term: string; meaning: string; context: string }> = [
  {
    term: 'Misafirperverlik',
    meaning: 'Deep-rooted Anatolian hospitality toward guests',
    context: 'A guest is considered a blessing in Turkish homes and workshops—expressed through freshly steeped tulip-glass tea offered without expectation.',
  },
  {
    term: 'Keyif',
    meaning: 'Unhurried serenity, pleasure & quiet contentment',
    context: 'Lingering on a Bosphorus ferry deck at sunset, savouring a slow Turkish breakfast (kahvaltı), or watching Cappadocia valleys shift from rose to gold.',
  },
  {
    term: 'Elinize sağlık',
    meaning: '“Health to your hands” — heartfelt praise to a cook or artisan',
    context: 'The highest gratitude you can offer a lokanta chef, baklava master, or ceramicist whose craft nourished you.',
  },
  {
    term: 'Kolay gelsin',
    meaning: '“May it come easily to you” — warm greeting to anyone working',
    context: 'Said naturally to bakers, ferrymen, museum guards, and weavers; it immediately earns a genuine smile.',
  },
];
