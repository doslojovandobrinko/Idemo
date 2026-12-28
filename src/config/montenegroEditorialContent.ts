/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Montenegro — Editorial Content & Zero-Serbia Country Copy
 *
 * Guarantees that every Montenegro visitor screen (Home, Explore, Details, Plan,
 * Partners, Profile, Footer) presents 100% authentic Montenegrin copy, customs,
 * expressions, seasonal highlights, and EUR logistics with ZERO reference to
 * Serbia, Belgrade, RSD, or EXPO 2027.
 */

import { CountryId } from './countries';

export interface CountryFooterCopy {
  editionBadge: string;
  disclaimerEn: string;
  disclaimerSr: string;
  offlineBanner: string;
}

export const COUNTRY_FOOTER_COPY: Record<string, CountryFooterCopy> = {
  serbia: {
    editionBadge: 'EXPO 2027 • REPUBLIC OF SERBIA',
    disclaimerEn: 'Independent guide and personal planner portfolio. Not affiliated with the official organizers of EXPO 2027 in Belgrade.',
    disclaimerSr: 'Независни водич и лични уређај за планирање. Није повезан са званичним организаторима ЕКСПО 2027 у Београду.',
    offlineBanner: 'Once loaded online, your Serbia recommendations and saved plans remain available without internet.',
  },
  montenegro: {
    editionBadge: 'IDEMO MONTENEGRO • ADRIATIC & DINARIC EDITION',
    disclaimerEn: 'Independent curated guide and personal travel planner for Montenegro. 100% private, zero tracking, offline-ready.',
    disclaimerSr: 'Nezavisni urednički vodič i lični planer putovanja za Crnu Goru. 100% privatno, bez praćenja, radi oflajn.',
    offlineBanner: 'Once loaded online, your Montenegro recommendations and saved plans remain available without internet.',
  },
  croatia: {
    editionBadge: 'IDEMO CROATIA • ADRIATIC EDITION',
    disclaimerEn: 'Independent curated guide and personal travel planner for Croatia. 100% private, zero tracking, offline-ready.',
    disclaimerSr: 'Nezavisni urednički vodič i lični planer putovanja za Hrvatsku. 100% privatno, bez praćenja, radi oflajn.',
    offlineBanner: 'Once loaded online, your Croatia recommendations and saved plans remain available without internet.',
  },
  hungary: {
    editionBadge: 'IDEMO HUNGARY • DANUBE & PANNONIA EDITION',
    disclaimerEn: 'Independent curated guide and personal travel planner for Hungary. 100% private, zero tracking, offline-ready.',
    disclaimerSr: 'Nezavisni urednički vodič i lični planer putovanja za Mađarsku. 100% privatno, bez praćenja, radi oflajn.',
    offlineBanner: 'Once loaded online, your Hungary recommendations and saved plans remain available without internet.',
  },
  turkey: {
    editionBadge: 'IDEMO TURKEY • BOSPHORUS & ANATOLIA EDITION',
    disclaimerEn: 'Independent curated guide and personal travel planner for Turkey. 100% private, zero tracking, offline-ready.',
    disclaimerSr: 'Nezavisni urednički vodič i lični planer putovanja za Tursku. 100% privatno, bez praćenja, radi oflajn.',
    offlineBanner: 'Once loaded online, your Turkey recommendations and saved plans remain available without internet.',
  },
  spain: {
    editionBadge: 'IDEMO SPAIN • IBERIAN EDITION',
    disclaimerEn: 'Independent curated guide and personal travel planner for Spain. 100% private, zero tracking, offline-ready.',
    disclaimerSr: 'Nezavisni urednički vodič i lični planer putovanja za Španiju. 100% privatno, bez praćenja, radi oflajn.',
    offlineBanner: 'Once loaded online, your Spain recommendations and saved plans remain available without internet.',
  },
  greece: {
    editionBadge: 'IDEMO GREECE • AEGEAN & HELLENIC EDITION',
    disclaimerEn: 'Independent curated guide and personal travel planner for Greece. 100% private, zero tracking, offline-ready.',
    disclaimerSr: 'Nezavisni urednički vodič i lični planer putovanja za Grčku. 100% privatno, bez praćenja, radi oflajn.',
    offlineBanner: 'Once loaded online, your Greece recommendations and saved plans remain available without internet.',
  },
  italy: {
    editionBadge: 'IDEMO ITALY • MEDITERRANEAN & HERITAGE EDITION',
    disclaimerEn: 'Independent curated guide and personal travel planner for Italy. 100% private, zero tracking, offline-ready.',
    disclaimerSr: 'Nezavisni urednički vodič i lični planer putovanja za Italiju. 100% privatno, bez praćenja, radi oflajn.',
    offlineBanner: 'Once loaded online, your Italy recommendations and saved plans remain available without internet.',
  },
};

export interface MontenegroInsiderCopy {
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

export const MONTENEGRO_UI_COPY: Record<string, MontenegroInsiderCopy> = {
  en: {
    featuredTitle: 'Njeguši smokehouse & Crmnica Vranac',
    featuredThumb: '/assets/countries/montenegro-hero/skadar.jpg',
    vistaTitle: 'Mount Lovćen & Boka fjord vista',
    eveningTitle: 'Old Town Kotor stone-wall evenings',
    dispatchSubtitle: 'This sealed dispatch selects a curated Montenegro experience matched to your active Mood Orbit across coast, karst, and alpine ridges.',
    emptyPlanMessage: 'Your Montenegro Planner is empty. Explore all 6 regions and save your favorite places first.',
    savePlanHelpSubtitle: 'Collect places you love, schedule dates, and build your personal Montenegro itinerary.',
    heritageCardSubtitle: 'Explore local maritime, royal, and karst heritage across Montenegro',
    heritageFallbackBody: 'Montenegro weaves together Venetian Adriatic fortified towns, Ottoman-era olive stone citadels, royal highland traditions of Cetinje, and Europe’s deepest river canyons—all within a two-hour scenic drive.',
    vipHotlineNotice: 'Connecting to vetted Montenegro local concierge...',
    partnersHeadline: 'IDEMO MONTENEGRO Concierge Network',
    partnersSubtitle: 'Vetted local skippers, licensed mountain guides, private coastal drivers, and boutique winemakers across Montenegro’s 6 canonical regions.',
    partnersRegionsHeader: 'Active Montenegro Service Areas (+382)',
  },
  sr: {
    featuredTitle: 'Njeguška sušara i crmnički Vranac',
    featuredThumb: '/assets/countries/montenegro-hero/skadar.jpg',
    vistaTitle: 'Lovćen i vidikovac nad Bokom',
    eveningTitle: 'Večeri unutar kotorskih zidina',
    dispatchSubtitle: 'Ova zapečaćena preporuka bira autentično iskustvo u Crnoj Gori usklađeno sa vašim trenutnim Mood Orbit profilom.',
    emptyPlanMessage: 'Vaš planer za Crnu Goru je prazan. Istražite svih 6 regija i sačuvajte omiljena mesta.',
    savePlanHelpSubtitle: 'Sačuvajte mesta koja volite, odaberite datume i složite lični plan puta kroz Crnu Goru.',
    heritageCardSubtitle: 'Upoznajte primorsko, kraljevsko i planinsko nasleđe Crne Gore',
    heritageFallbackBody: 'Crna Gora spaja venecijanske primorske gradove Boke, drevne maslinjake Bara, kraljevsku tradiciju Cetinja i najdublje kanjone Evrope na svega par sati vožnje.',
    vipHotlineNotice: 'Povezivanje sa proverenim lokalnim konsijeržom u Crnoj Gori...',
    partnersHeadline: 'IDEMO MONTENEGRO — Mreža partnera',
    partnersSubtitle: 'Provereni lokalni skiperi, licencirani planinski vodiči, privatni vozači i vinarije širom 6 kanonskih regija Crne Gore.',
    partnersRegionsHeader: 'Aktivne regije Crne Gore (+382)',
  },
  es: {
    featuredTitle: 'Ahumadero de Njeguši y Vranac de Crmnica',
    featuredThumb: '/assets/countries/montenegro-hero/skadar.jpg',
    vistaTitle: 'Mirador del Monte Lovćen y Bahía de Kotor',
    eveningTitle: 'Noches entre murallas en Kotor',
    dispatchSubtitle: 'Este despacho selecciona una experiencia curada en Montenegro alineada con tu Mood Orbit.',
    emptyPlanMessage: 'Tu planificador de Montenegro está vacío. Explora las 6 regiones y guarda tus lugares favoritos.',
    savePlanHelpSubtitle: 'Guarda los lugares que te inspiran y diseña tu itinerario personal por Montenegro.',
    heritageCardSubtitle: 'Explora el legado marítimo, real y alpino de Montenegro',
    heritageFallbackBody: 'Montenegro reúne ciudades venecianas en el Adriático, olivares milenarios en Bar, herencia real en Cetiña y profundos cañones glaciares.',
    vipHotlineNotice: 'Conectando con el conserje local verificado en Montenegro...',
    partnersHeadline: 'Red de Socios IDEMO MONTENEGRO',
    partnersSubtitle: 'Patrones locales, guías de montaña con licencia, conductores privados y bodegas boutique en las 6 regiones de Montenegro.',
    partnersRegionsHeader: 'Áreas de servicio en Montenegro (+382)',
  },
  de: {
    featuredTitle: 'Njeguši-Räucherei & Crmnica Vranac',
    featuredThumb: '/assets/countries/montenegro-hero/skadar.jpg',
    vistaTitle: 'Lovćen-Gipfelblick über die Bucht von Kotor',
    eveningTitle: 'Abende in den Gassen von Kotor',
    dispatchSubtitle: 'Diese Empfehlung wählt ein kuratiertes Montenegro-Erlebnis passend zu Ihrem aktiven Mood Orbit.',
    emptyPlanMessage: 'Ihr Montenegro-Planer ist noch leer. Entdecken Sie alle 6 Regionen und speichern Sie Ihre Favoriten.',
    savePlanHelpSubtitle: 'Sammeln Sie Ihre Lieblingsorte und erstellen Sie Ihren persönlichen Montenegro-Reiseplan.',
    heritageCardSubtitle: 'Entdecken Sie das maritime, königliche und alpine Erbe Montenegros',
    heritageFallbackBody: 'Montenegro vereint venezianische Festungsstädte an der Adria, jahrtausendealte Olivenhaine in Bar, das königliche Erbe Cetinjés und tiefe Gebirgsschluchten.',
    vipHotlineNotice: 'Verbindung zum geprüften lokalen Montenegro-Concierge...',
    partnersHeadline: 'IDEMO MONTENEGRO Partnernetzwerk',
    partnersSubtitle: 'Geprüfte lokale Skipper, lizenzierte Bergführer, private Küstenfahrer und Boutique-Weingüter in allen 6 Regionen Montenegros.',
    partnersRegionsHeader: 'Aktive Service-Regionen Montenegro (+382)',
  },
  ru: {
    featuredTitle: 'Коптильня Негуши и вино Вранац из Црмницы',
    featuredThumb: '/assets/countries/montenegro-hero/skadar.jpg',
    vistaTitle: 'Вид с горы Ловчен на Которский залив',
    eveningTitle: 'Вечерние прогулки по старому Котору',
    dispatchSubtitle: 'Это письмо подбирает авторское впечатление в Черногории под ваш активный Mood Orbit.',
    emptyPlanMessage: 'Ваш планировщик по Черногории пуст. Изучите все 6 регионов и сохраните любимые места.',
    savePlanHelpSubtitle: 'Сохраняйте понравившиеся места и составляйте личный маршрут по Черногории.',
    heritageCardSubtitle: 'Откройте морское, королевское и горное наследие Черногории',
    heritageFallbackBody: 'Черногория соединяет венецианские города Адриатики, древние оливковые рощи Бара, королевский Цетине и глубочайшие каньоны Европы.',
    vipHotlineNotice: 'Соединение с проверенным локальным консьержем в Черногории...',
    partnersHeadline: 'Сеть партнёров IDEMO MONTENEGRO',
    partnersSubtitle: 'Проверенные капитаны, лицензированные горные гиды, частные водители и винодельни во всех 6 регионах Черногории.',
    partnersRegionsHeader: 'Активные регионы Черногории (+382)',
  },
  zh: {
    featuredTitle: '涅古什熏火腿工坊与采尔姆尼察红酒',
    featuredThumb: '/assets/countries/montenegro-hero/skadar.jpg',
    vistaTitle: '洛夫琴山与科托尔峡湾全景',
    eveningTitle: '科托尔古城墙夜色漫步',
    dispatchSubtitle: '此精选锦囊根据您当前的 Mood Orbit 为您匹配黑山海岸与高山的隐秘体验。',
    emptyPlanMessage: '您的黑山行程单为空。请先探索黑山6大区域并收藏心仪地点。',
    savePlanHelpSubtitle: '收藏喜爱的地点，安排日期，打造您的专属黑山行程。',
    heritageCardSubtitle: '探索黑山的威尼斯海岸、皇家古都与喀斯特高山遗产',
    heritageFallbackBody: '黑山在两小时车程内汇聚了威尼斯古城、千年橄榄林、采蒂涅皇家遗韵与欧洲最深峡谷。',
    vipHotlineNotice: '正在连接黑山认证本地礼宾团队...',
    partnersHeadline: 'IDEMO MONTENEGRO 礼宾合作伙伴网络',
    partnersSubtitle: '覆盖黑山6大核心区域的认证船长、持证山地向导、私人海岸司机与精品酒庄。',
    partnersRegionsHeader: '黑山服务区域 (+382)',
  },
};

export interface MontenegroDecodedItem {
  term: string;
  meaning: string;
  context: string;
}

export const MONTENEGRO_ESSENTIALS_NOTES = [
  {
    titleEn: 'Currency & Payments (EUR)',
    titleSr: 'Valuta i plaćanje (EUR)',
    bodyEn: 'Montenegro uses the Euro (€). Cards are accepted in coastal hotels and restaurants, while highland katuns, boat skippers, and village cellars prefer cash.',
    bodySr: 'Zvanična valuta je evro (€). Kartice su prihvaćene na primorju i u hotelima, dok planinski katuni, čamci i porodične vinarije preferiraju gotovinu.',
  },
  {
    titleEn: 'Beat Kotor Bay Peak Hours',
    titleSr: 'Izbegnite špic u Boki Kotorskoj',
    bodyEn: 'Explore Kotor Old Town and Perast before 09:30 or after 17:30 when cruise day-trippers depart and golden light hits the limestone facades.',
    bodySr: 'Obiđite Stari grad Kotor i Perast pre 09:30 ili posle 17:30 kada se gužve povuku i zlatno svetlo obasja kamene palate.',
  },
  {
    titleEn: 'Coast to 1,500m in 90 Minutes',
    titleSr: 'Od mora do 1.500m za 90 minuta',
    bodyEn: 'Even in August, Durmitor and Mount Lovćen can be 12–15°C cooler than Budva or Ulcinj. Always pack a light windproof layer for alpine drives.',
    bodySr: 'Čak i u avgustu na Durmitoru i Lovćenu je 12–15°C svežije nego na primorju. Uvek ponesite laganu jaknu za planinske prevoje.',
  },
];

export const MONTENEGRO_LOCAL_EXPRESSIONS: MontenegroDecodedItem[] = [
  {
    term: 'Pomalo',
    meaning: 'Slowly, without rush',
    context: 'The coastal rhythm of Boka Bay—coffee is never gulped and sunsets are never hurried.',
  },
  {
    term: 'Konoba',
    meaning: 'Traditional stone tavern',
    context: 'Family-run coastal or village dining room serving wild Adriatic catch, olive oil, and Vranac.',
  },
  {
    term: 'Katun',
    meaning: 'Summer mountain shepherd hamlet',
    context: 'High-altitude wooden cabins in Durmitor and Bjelasica serving warm kačamak and fresh highland cheese.',
  },
  {
    term: 'Bura / Jugo',
    meaning: 'North dry wind / South warm sea wind',
    context: 'Local skippers read these two Adriatic winds before every boat trip to Luštica or Lake Skadar.',
  },
];
