/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Hungary — Editorial Content & Zero-Leak Country Copy
 *
 * Guarantees that every Hungary visitor screen (Home, Explore, Details, Plan,
 * Partners, Profile, Footer) presents 100% authentic Hungarian copy, customs,
 * expressions, and HUF/EUR logistics with ZERO reference to Serbia, Montenegro,
 * Croatia, Belgrade, RSD, or EXPO 2027.
 */

export interface HungaryInsiderCopy {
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

export const HUNGARY_UI_COPY: Record<string, HungaryInsiderCopy> = {
  en: {
    featuredTitle: 'Tokaj noble-rot cellars & Budapest thermal spas',
    featuredThumb: '/assets/countries/hungary-hero/tokaj.jpg',
    vistaTitle: 'Danube Bend & Tihany volcanic peninsula',
    eveningTitle: 'Budapest Danube twilight & ruin-bar courtyards',
    dispatchSubtitle: 'This sealed dispatch selects a curated Hungary experience matched to your active Mood Orbit across imperial spas, UNESCO wine hills, and Pannonian estates.',
    emptyPlanMessage: 'Your Hungary Planner is empty. Explore all 6 regions and save your favourite places first.',
    savePlanHelpSubtitle: 'Collect places you love, schedule dates, and build your personal Hungary itinerary.',
    heritageCardSubtitle: 'Explore Roman Pannonia, Ottoman baths, Austro-Hungarian palaces, and Tokaj wine heritage across Hungary',
    heritageFallbackBody: 'Hungary unites imperial Danube architecture, 16th-century Ottoman and Art Nouveau thermal spas, UNESCO volcanic wine terraces in Tokaj, Lake Balaton sailing heritage, and thousand-year Benedictine abbeys.',
    vipHotlineNotice: 'Connecting to vetted Hungary local concierge...',
    partnersHeadline: 'IDEMO Hungary Concierge Network',
    partnersSubtitle: 'Vetted local heritage guides, private Danube & Balaton skippers, Tokaj & Villány sommeliers, and licensed chauffeurs across Hungary’s 6 canonical regions.',
    partnersRegionsHeader: 'Active Hungary Service Areas (+36)',
  },
  hu: {
    featuredTitle: 'Tokaji aszúpincék és budapesti gyógyfürdők',
    featuredThumb: '/assets/countries/hungary-hero/tokaj.jpg',
    vistaTitle: 'Dunakanyar és a tihanyi vulkáni félsziget',
    eveningTitle: 'Esti Duna-part és budapesti romkocsma-udvarok',
    dispatchSubtitle: 'Ez a válogatott ajánlás az Ön aktív Hangulat-pályájához illeszkedő magyarországi élményt választ ki a történelmi fürdők, UNESCO borvidékek és pannon birtokok közül.',
    emptyPlanMessage: 'Magyarországi tervezője még üres. Fedezze fel mind a 6 régiót és mentse el kedvenc helyeit.',
    savePlanHelpSubtitle: 'Gyűjtse össze a kedvenc helyeit, állítson be dátumokat és építse fel személyes magyarországi útitervét.',
    heritageCardSubtitle: 'Fedezze fel a római Pannóniát, a török kori fürdőket, a palotákat és Tokaj borkultúráját Magyarország-szerte',
    heritageFallbackBody: 'Magyarország egyesíti a császári Duna-parti építészetet, a 16. századi török és szecessziós gyógyfürdőket, a tokaji UNESCO borvidéket, a balatoni vitorláshagyományokat és az ezeréves bencés apátságokat.',
    vipHotlineNotice: 'Kapcsolódás az ellenőrzött magyarországi helyi concierge-hez...',
    partnersHeadline: 'IDEMO Magyarország Partnerhálózat',
    partnersSubtitle: 'Ellenőrzött helyi idegenvezetők, dunai és balatoni magánkapitányok, tokaji és villányi sommelier-k, valamint engedéllyel rendelkező sofőrök Magyarország mind a 6 régiójában.',
    partnersRegionsHeader: 'Aktív magyarországi szolgáltatási területek (+36)',
  },
  sr: {
    featuredTitle: 'Podrumi Tokaja i termalne banje Budimpešte',
    featuredThumb: '/assets/countries/hungary-hero/tokaj.jpg',
    vistaTitle: 'Okućnica Dunava i poluostrvo Tihanj',
    eveningTitle: 'Večernji Dunav u Budimpešti i dvorišta ruin-barova',
    dispatchSubtitle: 'Ova zapečaćena preporuka bira autentično iskustvo u Mađarskoj usklađeno sa vašim trenutnim Mood Orbit profilom.',
    emptyPlanMessage: 'Vaš planer za Mađarsku je prazan. Istražite svih 6 regija i prvo sačuvajte omiljena mesta.',
    savePlanHelpSubtitle: 'Sačuvajte mesta koja volite, izaberite datume i složite lični plan puta kroz Mađarsku.',
    heritageCardSubtitle: 'Upoznajte rimsku Panoniju, osmanske banje, austrougarske dvorce i vinsku baštinu Mađarske',
    heritageFallbackBody: 'Mađarska spaja carsku dunavsku arhitekturu, istorijske termalne banje, vulkanske vinograde Tokaja pod zaštitom UNESCO-a, jedriličarsku tradiciju Balatona i hiljadugodišnje opatije.',
    vipHotlineNotice: 'Povezivanje sa proverenim lokalnim konsijeržom u Mađarskoj...',
    partnersHeadline: 'IDEMO Mađarska — Mreža partnera',
    partnersSubtitle: 'Provereni lokalni vodiči, privatni skiperi na Dunavu i Balatonu, somelijeri Tokaja i Vilanja i licencirani vozači u svih 6 regija Mađarske.',
    partnersRegionsHeader: 'Aktivne regije Mađarske (+36)',
  },
  es: {
    featuredTitle: 'Bodegas de Tokaj y balnearios termales de Budapest',
    featuredThumb: '/assets/countries/hungary-hero/tokaj.jpg',
    vistaTitle: 'Recodo del Danubio y península volcánica de Tihany',
    eveningTitle: 'Atardecer en el Danubio y patios históricos de Budapest',
    dispatchSubtitle: 'Este despacho selecciona una experiencia curada en Hungría alineada con tu Mood Orbit.',
    emptyPlanMessage: 'Tu planificador de Hungría está vacío. Explora las 6 regiones y guarda tus lugares favoritos.',
    savePlanHelpSubtitle: 'Guarda los lugares que te inspiran y diseña tu itinerario personal por Hungría.',
    heritageCardSubtitle: 'Explora la Panonia romana, baños otomanos, palacios austrohúngaros y el legado vinícola de Hungría',
    heritageFallbackBody: 'Hungría reúne arquitectura imperial junto al Danubio, baños termales centenarios, terrazas vinícolas UNESCO en Tokaj, el lago Balatón y abadías milenarias.',
    vipHotlineNotice: 'Conectando con el conserje local verificado en Hungría...',
    partnersHeadline: 'Red de Socios IDEMO Hungría',
    partnersSubtitle: 'Guías culturales con licencia, patrones en el Danubio y Balatón, sumilleres de Tokaj y Villány y conductores privados en las 6 regiones de Hungría.',
    partnersRegionsHeader: 'Áreas de servicio en Hungría (+36)',
  },
  de: {
    featuredTitle: 'Tokajer Weinkeller & Budapester Thermalbäder',
    featuredThumb: '/assets/countries/hungary-hero/tokaj.jpg',
    vistaTitle: 'Donauknie & Vulkan-Halbinsel Tihany',
    eveningTitle: 'Abendlicht an der Donau & Budapester Ruinenbars',
    dispatchSubtitle: 'Diese Empfehlung wählt ein kuratiertes Ungarn-Erlebnis passend zu Ihrem aktiven Mood Orbit.',
    emptyPlanMessage: 'Ihr Ungarn-Planer ist noch leer. Entdecken Sie alle 6 Regionen und speichern Sie Ihre Favoriten.',
    savePlanHelpSubtitle: 'Sammeln Sie Ihre Lieblingsorte und erstellen Sie Ihren persönlichen Ungarn-Reiseplan.',
    heritageCardSubtitle: 'Entdecken Sie römisches Pannonien, osmanische Bäder, Habsburger Schlösser und Ungarns Weinkultur',
    heritageFallbackBody: 'Ungarn vereint kaiserliche Donau-Architektur, historische Thermalbäder, UNESCO-Weinberge in Tokaj, den Plattensee und tausendjährige Benediktinerabteien.',
    vipHotlineNotice: 'Verbindung zum geprüften lokalen Ungarn-Concierge...',
    partnersHeadline: 'IDEMO Ungarn Partnernetzwerk',
    partnersSubtitle: 'Geprüfte Kulturführer, private Skipper auf Donau & Balaton, Sommeliers in Tokaj & Villány sowie lizenzierte Fahrer in allen 6 Regionen Ungarns.',
    partnersRegionsHeader: 'Aktive Service-Regionen Ungarn (+36)',
  },
  ru: {
    featuredTitle: 'Винные погреба Токая и термальные купальни Будапешта',
    featuredThumb: '/assets/countries/hungary-hero/tokaj.jpg',
    vistaTitle: 'Излучина Дуная и полуостров Тихань на Балатоне',
    eveningTitle: 'Вечерний Дунай и руин-бары Будапешта',
    dispatchSubtitle: 'Это письмо подбирает авторское впечатление в Венгрии под ваш активный Mood Orbit.',
    emptyPlanMessage: 'Ваш планировщик по Венгрии пуст. Изучите все 6 регионов и сохраните любимые места.',
    savePlanHelpSubtitle: 'Сохраняйте понравившиеся места и составляйте личный маршрут по Венгрии.',
    heritageCardSubtitle: 'Откройте римскую Паннонию, османские купальни, дворцы Габсбургов и виноделие Венгрии',
    heritageFallbackBody: 'Венгрия объединяет имперскую архитектуру Дуная, исторические термальные купальни, виноградники Токая из списка ЮНЕСКО, озеро Балатон и тысячелетние аббатства.',
    vipHotlineNotice: 'Соединение с проверенным локальным консьержем в Венгрии...',
    partnersHeadline: 'Сеть партнёров IDEMO Венгрия',
    partnersSubtitle: 'Проверенные лицензированные гиды, капитаны на Дунае и Балатоне, сомелье Токая и Вилланя и частные водители во всех 6 регионах Венгрии.',
    partnersRegionsHeader: 'Активные регионы Венгрии (+36)',
  },
  zh: {
    featuredTitle: '托卡伊贵腐酒窖与布达佩斯百年温泉',
    featuredThumb: '/assets/countries/hungary-hero/tokaj.jpg',
    vistaTitle: '多瑙河湾与巴拉顿蒂豪尼半岛',
    eveningTitle: '多瑙河暮色游船与布达佩斯废墟酒吧庭院',
    dispatchSubtitle: '此精选锦囊根据您当前的 Mood Orbit 为您匹配匈牙利皇家温泉、世界遗产酒乡与千年修道院体验。',
    emptyPlanMessage: '您的匈牙利行程单为空。请先探索匈牙利6大区域并收藏心仪地点。',
    savePlanHelpSubtitle: '收藏喜爱的地点，安排日期，打造您的专属匈牙利行程。',
    heritageCardSubtitle: '探索匈牙利的古罗马潘诺尼亚、奥斯曼浴场、奥匈宫殿与托卡伊酒庄遗产',
    heritageFallbackBody: '匈牙利汇聚多瑙河岸帝国建筑、百年温泉浴场、世界遗产托卡伊火山酒乡、巴拉顿湖帆影与千年本笃会修道院。',
    vipHotlineNotice: '正在连接匈牙利认证本地礼宾团队...',
    partnersHeadline: 'IDEMO 匈牙利礼宾合作伙伴网络',
    partnersSubtitle: '覆盖匈牙利6大核心区域的持证文化向导、多瑙河与巴拉顿船长、托卡伊及维拉尼侍酒师与私人司导。',
    partnersRegionsHeader: '匈牙利服务区域 (+36)',
  },
};

export interface HungaryDecodedItem {
  term: string;
  meaning: string;
  context: string;
}

export const HUNGARY_ESSENTIALS_NOTES = [
  {
    titleEn: 'Currency & Payments (HUF / Forint)',
    titleHu: 'Pénznem és fizetés (HUF / Forint)',
    titleSr: 'Valuta i plaćanje (HUF / Forinta)',
    bodyEn: 'Hungary uses the Hungarian Forint (HUF / Ft). Contactless cards are required by law at nearly all shops and restaurants—always select "Pay in HUF" on card terminals to avoid poor conversion rates.',
    bodyHu: 'Magyarország hivatalos pénzneme a magyar forint (HUF / Ft). Az érintéses bankkártyás fizetés szinte minden üzletben és étteremben elérhető – terminálokon mindig válassza a HUF elszámolást.',
    bodySr: 'Zvanična valuta u Mađarskoj je mađarska forinta (HUF / Ft). Beskontaktne kartice prihvaćene su gotovo svuda—na terminalu uvek izaberite plaćanje u HUF da biste izbegli loš kurs.',
  },
  {
    titleEn: 'Emergency & Highway E-Vignette (112)',
    titleHu: 'Segélyhívó és autópálya e-Matrica (112)',
    titleSr: 'Hitne službe i e-vinjeta za auto-put (112)',
    bodyEn: 'Dial 112 for universal EU emergency dispatch (107 Police, 105 Fire, 104 Ambulance). Driving on Hungarian motorways (M1–M7) requires a digital e-vignette (e-Matrica) registered to your license plate before entering.',
    bodyHu: 'Hívja a 112-es általános európai segélyhívót (107 Rendőrség, 105 Tűzoltóság, 104 Mentők). A magyar autópályákhoz (M1–M7) felhajtás előtt rendszámhoz kötött e-Matrica szükséges.',
    bodySr: 'Pozovite 112 za jedinstveni evropski broj (107 Policija, 105 Vatrogasci, 104 Hitna pomoć). Za mađarske auto-puteve (M1–M7) obavezna je elektronska e-vinjeta (e-Matrica) pre ulaska na deonicu.',
  },
  {
    titleEn: 'Thermal Baths & Cellar Timing',
    titleHu: 'Gyógyfürdők és pincelátogatások időzítése',
    titleSr: 'Termalne banje i termini vinskih podruma',
    bodyEn: 'Enter Széchenyi, Gellért, or Rudas Baths right at morning opening or during twilight, bring flip-flops, and book family wine cellars in Tokaj and Villány 24 hours ahead.',
    bodyHu: 'A Széchenyi, Gellért vagy Rudas gyógyfürdőbe érdemes reggeli nyitáskor vagy alkonyatkor érkezni, papucsot vinni, a tokaji és villányi családi pincészeteket pedig 24 órával előre lefoglalni.',
    bodySr: 'Posetite banje Sečenji, Gelert ili Rudaš odmah po otvaranju ujutru ili u sumrak, ponesite papuče, a porodične podrume u Tokaju i Vilanju rezervišite 24 sata unapred.',
  },
];

export const HUNGARY_LOCAL_EXPRESSIONS: HungaryDecodedItem[] = [
  {
    term: 'Egészségedre',
    meaning: 'To your health (Cheers)',
    context: 'Spoken with warm eye contact over Tokaji Furmint, Villány red, or fruit Pálinka—historically locals clink wine glasses warmly rather than beer steins.',
  },
  {
    term: 'Gyógyfürdő',
    meaning: 'Medicinal thermal bathhouse',
    context: 'Hungary’s century-old daily ritual of soaking in mineral-rich geothermal springs from Ottoman domes in Buda to open-air steam pools in Széchenyi and Hévíz.',
  },
  {
    term: 'Fröccs',
    meaning: 'Hungarian wine spritzer',
    context: 'Crisp dry Balaton or Eger white wine blended with chilled soda water in exact ratios (Kisfröccs 1:1, Nagyfröccs 2:1, Hosszúlépés 1:2).',
  },
  {
    term: 'Csárda',
    meaning: 'Traditional Hungarian country inn',
    context: 'Whitewashed roadside or Puszta tavern serving slow-simmered gulyás, halászlé fish soup, and local cellar wine with live folk strings.',
  },
];
