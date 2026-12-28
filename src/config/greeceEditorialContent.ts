/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Greece — Editorial Content & Zero-Leak Country Copy
 *
 * Guarantees that every Greece visitor screen (Home, Explore, Details, Plan,
 * Partners, Profile, PDF Export) presents 100% authentic Greek copy, customs,
 * expressions, and EUR logistics across all 7 canonical languages (en, sr, de,
 * es, hu, ru, zh) with ZERO reference to Serbia, Montenegro, Croatia, Hungary,
 * Spain, Belgrade, RSD, HUF, or EXPO 2027.
 */

import selectorGreeceSantorini from '../assets/images/selector_greece_santorini_1798098539519.jpg';

export interface GreeceInsiderCopy {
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

export const GREECE_UI_COPY: Record<string, GreeceInsiderCopy> = {
  en: {
    featuredTitle: 'Nemea mountain vineyards & Cycladic stone tavernas',
    featuredThumb: selectorGreeceSantorini,
    vistaTitle: 'Acropolis limestone ridge & Meteora rock monasteries',
    eveningTitle: 'Plaka marble lanes & Aegean harbour evenings',
    dispatchSubtitle:
      'This sealed dispatch selects a curated Greece experience matched to your active Mood Orbit across ancient sanctuaries, island coves, and family vineyards.',
    emptyPlanMessage:
      'Your Greece Planner is empty. Explore Greece’s curated regions and save your favourite places first.',
    savePlanHelpSubtitle:
      'Collect places you love, schedule dates, and build your personal Greece itinerary.',
    heritageCardSubtitle:
      'Explore Classical sanctuaries, Byzantine monasteries, Minoan palaces, and Aegean maritime heritage across Greece',
    heritageFallbackBody:
      'Greece unites Classical marble temples, clifftop Byzantine monasteries, Venetian island harbours, Zagori stone villages, and millennia-old olive and wine estates—linked by mainland highways and Aegean ferries.',
    vipHotlineNotice: 'Connecting to vetted Greece local concierge...',
    partnersHeadline: 'IDEMO GREECE Concierge Network',
    partnersSubtitle:
      'Vetted local archaeologists, licensed guides, Aegean skippers, sommeliers, and regional hosts across Greece.',
    partnersRegionsHeader: 'Greece Service Areas (+30)',
  },
  sr: {
    featuredTitle: 'Planinski vinogradi Nemeje i kikladske kamene taverne',
    featuredThumb: selectorGreeceSantorini,
    vistaTitle: 'Stena Akropolja i manastiri Meteora na liticama',
    eveningTitle: 'Mermerne ulice Plake i večeri uz egejske luke',
    dispatchSubtitle:
      'Ova zapečaćena preporuka odabire autentično iskustvo u Grčkoj usklađeno sa vašim trenutnim Mood Orbit profilom.',
    emptyPlanMessage:
      'Vaš planer za Grčku je prazan. Istražite odabrane regije Grčke i prvo sačuvajte omiljena mesta.',
    savePlanHelpSubtitle:
      'Sačuvajte mesta koja volite, odaberite datume i složite lični plan puta kroz Grčku.',
    heritageCardSubtitle:
      'Istražite antička svetilišta, vizantijske manastire, minojske palate i egejsko pomorsko nasleđe Grčke',
    heritageFallbackBody:
      'Grčka spaja antičke mermerne hramove, vizantijske manastire na liticama, mletačke ostrvske luke, kamena sela Zagorija i milenijumske vinograde i maslinjake.',
    vipHotlineNotice: 'Povezivanje sa proverenim lokalnim konsijeržom u Grčkoj...',
    partnersHeadline: 'IDEMO GRČKA mreža konsijerža',
    partnersSubtitle:
      'Provereni licencirani vodiči, arheolozi, egejski skiperi, somelijeri i lokalni domaćini širom Grčke.',
    partnersRegionsHeader: 'Regije usluge u Grčkoj (+30)',
  },
  es: {
    featuredTitle: 'Viñedos de Nemea y tabernas de piedra en las Cícladas',
    featuredThumb: selectorGreeceSantorini,
    vistaTitle: 'La Acrópolis y los monasterios suspendidos de Meteora',
    eveningTitle: 'Callejuelas de Plaka y atardeceres junto al Egeo',
    dispatchSubtitle:
      'Este despacho sellado elige una experiencia curada en Grecia acorde a tu Mood Orbit actual entre santuarios clásicos, calas y bodegas familiares.',
    emptyPlanMessage:
      'Tu planificador de Grecia está vacío. Explora las regiones curadas de Grecia y guarda primero tus lugares favoritos.',
    savePlanHelpSubtitle:
      'Guarda los lugares que te inspiran, organiza tus fechas y crea tu itinerario personal por Grecia.',
    heritageCardSubtitle:
      'Explora santuarios clásicos, monasterios bizantinos, palacios minoicos y patrimonio marítimo del Egeo en Grecia',
    heritageFallbackBody:
      'Grecia reúne templos clásicos de mármol, monasterios bizantinos sobre farallones, puertos venecianos, aldeas de piedra en Zagori y viñedos milenarios.',
    vipHotlineNotice: 'Conectando con el concierge local verificado en Grecia...',
    partnersHeadline: 'Red de Concierge IDEMO GRECIA',
    partnersSubtitle:
      'Guías oficiales, historiadores locales, patrones del Egeo, sumilleres y anfitriones verificados en toda Grecia.',
    partnersRegionsHeader: 'Áreas de servicio en Grecia (+30)',
  },
  de: {
    featuredTitle: 'Bergweinberge von Nemea & Steintavernen der Kykladen',
    featuredThumb: selectorGreeceSantorini,
    vistaTitle: 'Akropolis-Felsen & schwebende Klöster von Meteora',
    eveningTitle: 'Marmorgassen von Plaka & Abende an Ägäis-Häfen',
    dispatchSubtitle:
      'Diese versiegelte Empfehlung wählt ein kuratiertes Griechenland-Erlebnis passend zu Ihrem aktiven Mood Orbit zwischen antiken Heiligtümern, Buchten und Weingütern.',
    emptyPlanMessage:
      'Ihr Griechenland-Planer ist leer. Entdecken Sie zuerst die kuratierten Regionen Griechenlands und speichern Sie Ihre Favoriten.',
    savePlanHelpSubtitle:
      'Sammeln Sie Ihre Lieblingsorte, planen Sie Reisedaten und stellen Sie Ihre persönliche Griechenland-Route zusammen.',
    heritageCardSubtitle:
      'Entdecken Sie antike Heiligtümer, byzantinische Klöster, minoische Paläste und maritimes Erbe der Ägäis in Griechenland',
    heritageFallbackBody:
      'Griechenland verbindet klassische Marmortempel, byzantinische Felsenklöster, venezianische Inselhäfen, Steindörfer im Zagori-Gebirge und jahrtausendealte Wein- und Olivenkultur.',
    vipHotlineNotice: 'Verbindung zum geprüften lokalen Concierge in Griechenland...',
    partnersHeadline: 'IDEMO GRIECHENLAND Concierge-Netzwerk',
    partnersSubtitle:
      'Geprüfte lizensierte Guides, Historiker, Ägäis-Skipper, Sommeliers und regionale Gastgeber in ganz Griechenland.',
    partnersRegionsHeader: 'Service-Regionen in Griechenland (+30)',
  },
  hu: {
    featuredTitle: 'Nemea hegyi szőlőbirtokai és kükladikus kőtavernák',
    featuredThumb: selectorGreeceSantorini,
    vistaTitle: 'Az Akropolisz sziklája és a Meteorák kolostorai',
    eveningTitle: 'Plaka márványutcái és égei-tengeri kikötői esték',
    dispatchSubtitle:
      'Ez a lepecsételt ajánlás az aktív Mood Orbit hangulatodhoz illő görögországi élményt választ ki ókori szentélyek, öblök és családi borászatok közül.',
    emptyPlanMessage:
      'A Görögország-terveződ még üres. Fedezd fel Görögország válogatott régióit, és mentsd el kedvenc helyeidet.',
    savePlanHelpSubtitle:
      'Gyűjtsd össze kedvenc helyeidet, ütemezz dátumokat, és állítsd össze saját görögországi útitervedet.',
    heritageCardSubtitle:
      'Fedezd fel az ókori szentélyeket, bizánci kolostorokat, minószi palotákat és az Égei-tenger örökségét Görögországban',
    heritageFallbackBody:
      'Görögországban klasszikus márványtemplomok, sziklacsúcsokra épült bizánci kolostorok, velencei szigetkikötők, a Zagori kőfalvai és évezredes borkultúra találkoznak.',
    vipHotlineNotice: 'Kapcsolódás az ellenőrzött görögországi helyi concierge-hez...',
    partnersHeadline: 'IDEMO GÖRÖGORSZÁG Concierge Hálózat',
    partnersSubtitle:
      'Ellenőrzött helyi idegenvezetők, történészek, égei-tengeri kapitányok, sommelier-k és házigazdák Görögország-szerte.',
    partnersRegionsHeader: 'Görögországi szolgáltatási régiók (+30)',
  },
  ru: {
    featuredTitle: 'Горные виноградники Немеи и каменные таверны Киклад',
    featuredThumb: selectorGreeceSantorini,
    vistaTitle: 'Скала Акрополя и монастыри Метеоры на вершинах',
    eveningTitle: 'Мраморные улочки Плаки и вечера у гаваней Эгейского моря',
    dispatchSubtitle:
      'Это запечатанное послание выбирает отобранный опыт в Греции под ваш текущий Mood Orbit — среди античных святилищ, бухт и семейных виноделен.',
    emptyPlanMessage:
      'Ваш планировщик по Греции пуст. Сначала изучите отобранные регионы Греции и сохраните любимые места.',
    savePlanHelpSubtitle:
      'Сохраняйте понравившиеся места, назначайте даты и собирайте личный маршрут по Греции.',
    heritageCardSubtitle:
      'Исследуйте античные святилища, византийские монастыри, минойские дворцы и морское наследие Эгейского моря в Греции',
    heritageFallbackBody:
      'Греция объединяет классические мраморные храмы, византийские монастыри на скалах, венецианские порты островов, каменные деревни Загори и многовековые оливковые рощи и винодельни.',
    vipHotlineNotice: 'Подключение к проверенному локальному консьержу в Греции...',
    partnersHeadline: 'Консьерж-сеть IDEMO ГРЕЦИЯ',
    partnersSubtitle:
      'Проверенные лицензированные гиды, историки, шкиперы Эгейского моря, сомелье и местные хозяева по всей Греции.',
    partnersRegionsHeader: 'Регионы обслуживания в Греции (+30)',
  },
  zh: {
    featuredTitle: '内梅阿山地酒庄与基克拉泽斯石砌小酒馆',
    featuredThumb: selectorGreeceSantorini,
    vistaTitle: '雅典卫城大理石山脊与迈泰奥拉悬崖修道院',
    eveningTitle: '普拉卡大理石小巷与爱琴海港口暮色',
    dispatchSubtitle:
      '这份密封推荐根据您当前的 Mood Orbit 情绪坐标，精选希腊古圣地、海湾与家族酒庄的纯粹体验。',
    emptyPlanMessage:
      '您的希腊行程计划为空。请先探索希腊精选地区并收藏您喜爱的地点。',
    savePlanHelpSubtitle:
      '收藏心仪地点、安排日期，打造您的专属希腊旅程。',
    heritageCardSubtitle:
      '探索希腊古典圣地、拜占庭修道院、米诺斯宫殿与爱琴海航海遗产',
    heritageFallbackBody:
      '希腊汇聚古典大理石神庙、悬崖拜占庭修道院、威尼斯风格海岛港口、扎戈里石村以及千年橄榄园与葡萄酒庄，经由本土公路与爱琴海渡轮相连。',
    vipHotlineNotice: '正在为您连接经认证的希腊本地礼宾服务...',
    partnersHeadline: 'IDEMO 希腊礼宾网络',
    partnersSubtitle:
      '汇聚全希腊经认证的持证导游、考古学者、爱琴海船长、侍酒师与在地主理人。',
    partnersRegionsHeader: '希腊服务区域 (+30)',
  },
};

export interface GreeceDecodedItem {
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

export const GREECE_ESSENTIALS_NOTES: GreeceDecodedItem[] = [
  {
    titleEn: 'Currency & Payments (EUR)',
    titleSr: 'Valuta i plaćanje (EUR)',
    titleHu: 'Valuta és fizetés (EUR)',
    titleDe: 'Währung & Zahlung (EUR)',
    titleEs: 'Moneda y pagos (EUR)',
    titleRu: 'Валюта и оплата (EUR)',
    titleZh: '货币与支付（欧元 EUR）',
    bodyEn:
      'Greece uses the Euro (EUR). Contactless cards are legally supported across restaurants, ferries, museums, and taxis; keep small bills for village bakeries, island kiosks (periptera), and rural tavernas.',
    bodySr:
      'Zvanična valuta u Grčkoj je evro (EUR). Beskontaktne kartice su široko prihvaćene u restoranima, trajektima, muzejima i taksijima; ponesite sitan keš za seoske pekare i kioske (periptera).',
    bodyHu:
      'Görögország hivatalos pénzneme az euró (EUR). Az érintésmentes kártyás fizetés szinte mindenhol elérhető, de falusi pékségekhez és kioszkokhoz (periptera) érdemes kis címletű készpénzt tartani.',
    bodyDe:
      'In Griechenland gilt der Euro (EUR). Kontaktlose Kartenzahlung ist in Restaurants, Fähren, Museen und Taxis Standard; für Dorfbäckereien und Kioske (Periptera) lohnt sich etwas Kleingeld.',
    bodyEs:
      'Grecia utiliza el euro (EUR). El pago sin contacto se acepta en restaurantes, ferris, museos y taxis; conviene llevar efectivo pequeño para panaderías rurales y quioscos (periptera).',
    bodyRu:
      'В Греции используется евро (EUR). Бесконтактные карты принимают почти везде — от таверн до паромов и музеев; немного наличных пригодится в деревенских пекарнях и киосках (периптера).',
    bodyZh:
      '希腊使用欧元（EUR）。餐厅、渡轮、博物馆和出租车普遍支持非接触刷卡，建议随身备少量小额现金用于乡村面包房和街角小亭（Periptera）。',
  },
  {
    titleEn: 'Emergency & Tourist Support (112 / 100 / 166)',
    titleSr: 'Hitne službe i podrška turistima (112 / 100 / 166)',
    titleHu: 'Segélyhívó és turistaügyelet (112 / 100 / 166)',
    titleDe: 'Notruf & Touristenpolizei (112 / 100 / 166)',
    titleEs: 'Emergencias y policía turística (112 / 100 / 166)',
    titleRu: 'Экстренные службы (112 / 100 / 166)',
    titleZh: '紧急与游客协助（112 / 100 / 166）',
    bodyEn:
      'Dial 112 for EU multilingual emergency assistance, 100 for Police, 166 for Ambulance (EKAV), 108 for Coast Guard, or 171 for the 24-hour Tourist Police.',
    bodySr:
      'Pozovite 112 za jedinstvenu EU hitnu službu na više jezika, 100 za policiju, 166 za hitnu pomoć (EKAV), 108 za obalsku stražu ili 171 za 24-časovnu turističku policiju.',
    bodyHu:
      'Hívja a 112-t többnyelvű uniós segélyhíváshoz, a 100-at a rendőrséghez, a 166-ot a mentőkhöz (EKAV), a 108-at a parti őrséghez, vagy a 171-et a 24 órás turistarendőrséghez.',
    bodyDe:
      'Wählen Sie 112 für den mehrsprachigen EU-Notruf, 100 für die Polizei, 166 für den Rettungsdienst (EKAV), 108 für die Küstenwache oder 171 für die 24-Stunden-Touristenpolizei.',
    bodyEs:
      'Llama al 112 para emergencias multilingües de la UE, 100 para Policía, 166 para Ambulancia (EKAV), 108 para Guardia Costera o 171 para la Policía Turística 24 h.',
    bodyRu:
      'Звоните 112 для единой экстренной помощи ЕС, 100 — полиция, 166 — скорая помощь (EKAV), 108 — береговая охрана, 171 — круглосуточная туристическая полиция.',
    bodyZh:
      '欧盟多语种紧急电话 112，警察 100，急救（EKAV）166，海岸警卫队 108，24小时旅游警察 171。',
  },
  {
    titleEn: 'Aegean Ferries, Meltemi Winds & Dining Hours',
    titleSr: 'Egejski trajekti, vetar meltemi i ritam obroka',
    titleHu: 'Égei kompok, Meltemi szél és étkezési ritmus',
    titleDe: 'Ägäis-Fähren, Meltemi-Wind & Essenszeiten',
    titleEs: 'Ferris del Egeo, viento Meltemi y horarios',
    titleRu: 'Паромы Эгейского моря, ветер Мельтеми и ритм дня',
    titleZh: '爱琴海渡轮、梅尔特米季风与用餐节奏',
    bodyEn:
      'In July–August, strong northern Meltemi winds can affect small high-speed catamarans; conventional ferries are steadier and allow open-deck Aegean crossings. Greeks dine late—lunch peaks 14:00–16:00 and tavernas come alive after 21:00.',
    bodySr:
      'U julu i avgustu jak severni vetar meltemi može poremetiti manje brze katamarane; klasični trajekti su stabilniji i nude otvorenu palubu. U Grčkoj se jede kasnije: ručak je od 14 do 16 h, a taverne ožive posle 21 h.',
    bodyHu:
      'Július–augusztusban az erős északi Meltemi szél érintheti a kis gyorskatamaránokat; a hagyományos kompok stabilabbak. A görögök későn étkeznek: az ebéd 14–16 óra között, a tavernák 21 óra után telnek meg igazán.',
    bodyDe:
      'Im Juli und August kann der kräftige Nordwind Meltemi kleine Schnellkatamarane beeinträchtigen; konventionelle Fähren fahren stabiler. Gegessen wird spät: Mittagessen 14–16 Uhr, Tavernen beleben sich ab 21 Uhr.',
    bodyEs:
      'En julio y agosto el viento del norte Meltemi puede afectar a catamaranes rápidos pequeños; los ferris convencionales son más estables. El almuerzo ronda las 14:00–16:00 y las tabernas cobran vida a partir de las 21:00.',
    bodyRu:
      'В июле–августе северный ветер Мельтеми способен влиять на малые скоростные катамараны — крупные паромы устойчивее. Обедают в Греции около 14:00–16:00, а таверны оживают после 21:00.',
    bodyZh:
      '7至8月爱琴海强劲的北风（Meltemi）可能影响小型高速双体船，传统大型渡轮更为平稳。希腊人用餐较晚：午餐高峰在 14:00–16:00，小酒馆则在 21:00 之后最热闹。',
  },
];

export const GREECE_LOCAL_EXPRESSIONS: Array<{ term: string; meaning: string; context: string }> = [
  {
    term: 'Filoxenia (Φιλοξενία)',
    meaning: 'Friend to the stranger — sacred Greek hospitality',
    context: 'Far deeper than service: genuine warmth shown through a complimentary glass of tsikoudia, fresh figs, or unhurried local guidance.',
  },
  {
    term: 'Kefi (Κέφι)',
    meaning: 'High spirits, joy & shared liveliness',
    context: 'That unforced moment at a late-night taverna when conversation, meze, and acoustic rebetiko lift the entire table.',
  },
  {
    term: 'Meraki (Μεράκι)',
    meaning: 'Craft infused with soul, patience & love',
    context: 'Used for a ceramicist on Sifnos, a baker folding phyllo by hand, or a vintner tending ungrafted Santorini vines.',
  },
  {
    term: 'Siga-siga (Σιγά-σιγά)',
    meaning: 'Slowly, slowly — calm Mediterranean pacing',
    context: 'A gentle reminder not to rush a sunlit ferry morning, an afternoon freddo espresso, or an unhurried seaside lunch.',
  },
];
