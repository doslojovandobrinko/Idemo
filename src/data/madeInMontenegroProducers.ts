/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { MadeInSerbiaProducer } from '../lib/madeInSerbiaConfig';

/**
 * Helper to compute future ISO date strings relative to build/runtime for clearly labeled
 * editorial preview fixtures so preview schedules stay testable without fabricating past dates.
 */
function offsetIsoDate(daysAhead: number): string {
  const d = new Date(Date.now() + daysAhead * 86400000);
  return d.toISOString().slice(0, 10);
}

/**
 * Canonical Made in Montenegro ("Stvoreno u Crnoj Gori") baseline editorial entries.
 *
 * Editorial & governance accuracy rules:
 * - Only verified Montenegrin geographic, cultural, and regulatory facts are published.
 * - Named makers remain blank until explicitly confirmed in IDEMO Studio.
 * - Unconfirmed supplier sessions, stockists, and delivery offers are clearly flagged
 *   as `isPreviewFixture: true` or held as `status: 'draft'` in Studio.
 * - Customs & baggage guidance cites official legal/regulatory sources only.
 * - Zero Serbia/Belgrade/RSD references anywhere.
 */
export const DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS: MadeInSerbiaProducer[] = [
  {
    id: 'mim-crmnica-vranac',
    countryId: 'montenegro',
    productName: 'Crmnica Vranac wine',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Crmnica & Virpazar',
    originRegionId: 'skadar_podgorica',
    originRegionLabel: 'Skadar Lake & Podgorica',
    editorialLead:
      'Montenegro’s flagship autochthonous red grape, grown on sun-baked limestone terraces above Lake Skadar.',
    editorialStory:
      'Vranac — literally meaning "black stallion" — is an ancient grape variety native to Montenegro’s Crmnica valley between the Adriatic coast and Lake Skadar. Family stone cellars in hillside villages around Virpazar ferment deep ruby-garnet wines rich in wild blackberry, sour cherry, and subtle karst minerality, poured alongside smoked carp and aged sheep cheese for centuries.',
    heroImage: '/media/made-in-montenegro/crmnica_vranac_cellar.jpg',
    heroAlt:
      'A crystal glass of deep ruby Crmnica Vranac red wine on an aged oak barrel beside dark grapes inside a historic Montenegrin stone wine cellar',
    linkedRecommendationIds: ['me-skadar-02', 'me-skadar-04', 'me-skadar-01', 'me-skadar-03'],
    primaryLinkedRecommendationId: 'me-skadar-02',
    regionalSignature: true,
    plannerStopDurationMins: 45,
    stockists: [
      {
        id: 'stk-me-crmnica-cellar-preview',
        venueName: 'Crmnica Village Stone Cellars (Preview)',
        venueType: 'cellar',
        city: 'Virpazar & Crmnica',
        address: 'Crmnica wine road villages (specific family cellar confirmed in Studio)',
        fulfilmentPartnerName: 'Crmnica family winery (confirmation pending)',
        hours: 'Year-round indoor cellar tastings by appointment',
        notes: 'Producer origin in Crmnica above Lake Skadar. Individual family winery listing pending direct confirmation.',
        lastVerifiedAt: '2026-12-10',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [
      {
        id: 'ses-me-vranac-preview-1',
        date: offsetIsoDate(6),
        localTime: '16:00',
        timezone: 'Europe/Podgorica',
        venueName: 'Crmnica Family Stone Cellar (Preview)',
        venueCity: 'Virpazar, Crmnica',
        venueAddress: 'Crmnica Valley, Lake Skadar',
        hostName: 'Family winemaker host (to be confirmed)',
        fulfilmentPartnerName: 'Crmnica Wine Cellar Host (Preview fixture)',
        languages: ['English', 'Montenegrin'],
        priceDisplay: 'Confirmed directly with host',
        inclusions: 'Guided tasting of young and barrique-aged Crmnica Vranac & Krstač with local olives and cheese',
        inclusionsTranslations: {
          en: 'Guided tasting of young and oak-aged Crmnica Vranac & Krstač with local olives and cheese',
          sr: 'Vođena degustacija mladog i barikiranog crmničkog vranca i krstača uz masline i domaći sir',
          es: 'Cata guiada de Vranac joven y reserva de Crmnica y Krstač con aceitunas y queso local',
          de: 'Geführte Verkostung von jungem und im Holzfass gereiftem Crmnica-Vranac & Krstač mit Oliven und Käse',
          ru: 'Дегустация молодого и выдержанного црмницкого Вранца и Крстача с местными оливками и сыром',
          zh: '品鉴茨尔姆尼察年轻及橡木桶陈酿弗拉纳茨红酒与克尔斯塔奇白葡萄酒，搭配本地橄榄与奶酪',
        },
        requestDeadline: `${offsetIsoDate(5)}T18:00`,
        minGuests: 2,
        maxGuests: 8,
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-me-vranac-liquids',
        kind: 'airline_liquids',
        verifiedSource: 'Standard ICAO / EU & Montenegrin airport cabin liquid security rules (100 ml limit)',
        text: {
          en: 'Airport security limits liquids in cabin baggage to 100 ml containers. Pack full-size Vranac bottles (750 ml) securely padded in checked luggage unless bought post-security.',
          sr: 'Aerodromska pravila ograničavaju tečnosti u ručnom prtljagu na 100 ml. Cele boce vranca (750 ml) pažljivo zapakujte u predati prtljag, osim ako nijesu kupljene u bescarinskoj zoni.',
          es: 'La normativa aeroportuaria limita los líquidos en cabina a 100 ml. Empaque las botellas de Vranac (750 ml) protegidas en el equipaje facturado.',
          de: 'Flughafenregeln begrenzen Flüssigkeiten im Handgepäck auf 100 ml. Verpacken Sie ganze Vranac-Flaschen (750 ml) sicher im Aufgabegepäck.',
          ru: 'Правила авиабезопасности ограничивают жидкости в ручной клади до 100 мл. Полные бутылки Вранца (750 мл) следует перевозить в сдаваемом багаже.',
          zh: '机场安检规定随身行李液体单瓶不得超过 100 毫升。整瓶弗拉纳茨葡萄酒（750 毫升）请妥善包裹后放入托运行李。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-10',
    translations: {
      en: {
        productName: 'Crmnica Vranac wine',
        originPlace: 'Crmnica & Virpazar',
        originRegionLabel: 'Skadar Lake & Podgorica',
        editorialLead:
          'Montenegro’s flagship autochthonous red grape, grown on sun-baked limestone terraces above Lake Skadar.',
        editorialStory:
          'Vranac — literally meaning "black stallion" — is an ancient grape variety native to Montenegro’s Crmnica valley between the Adriatic coast and Lake Skadar. Family stone cellars in hillside villages around Virpazar ferment deep ruby-garnet wines rich in wild blackberry, sour cherry, and subtle karst minerality, poured alongside smoked carp and aged sheep cheese for centuries.',
        primaryLinkLabel: 'Explore Crmnica Wine Cellars',
      },
      sr: {
        productName: 'Crmnički vranac',
        originPlace: 'Crmnica i Virpazar',
        originRegionLabel: 'Skadarsko jezero i Podgorica',
        editorialLead:
          'Autohtona crnogorska sorta grožđa sa osunčanih krečnjačkih terasa iznad Skadarskog jezera.',
        editorialStory:
          'Vranac je drevna autohtona sorta nastala u Crmnici, dolini između Jadranskog mora i Skadarskog jezera. Porodični kameni podrumi oko Virpazara generacijama njeguju duboko rubin-crvena vina sa notama divlje kupine, višnje i krške mineralnosti.',
        primaryLinkLabel: 'Istraži vinarije Crmnice',
      },
      es: {
        productName: 'Vino Vranac de Crmnica',
        originPlace: 'Crmnica y Virpazar',
        originRegionLabel: 'Lago Skadar y Podgorica',
        editorialLead:
          'La uva tinta autóctona emblemática de Montenegro, cultivada en terrazas calizas sobre el lago Skadar.',
        editorialStory:
          'Vranac es una variedad milenaria originaria del valle de Crmnica, entre el Adriático y el lago Skadar. Las bodegas familiares de piedra elaboran tintos intensos de mora silvestre, guinda y mineralidad kárstica.',
        primaryLinkLabel: 'Explorar bodegas de Crmnica',
      },
      de: {
        productName: 'Crmnica-Vranac-Wein',
        originPlace: 'Crmnica & Virpazar',
        originRegionLabel: 'Skadarsee & Podgorica',
        editorialLead:
          'Montenegros autochthone rote Leittraube von sonnenverwöhnten Kalksteinterrassen über dem Skadarsee.',
        editorialStory:
          'Vranac ist eine alte, im Tal von Crmnica zwischen Adria und Skadarsee beheimatete Rebsorte. Familiengeführte Steinkeller rund um Virpazar keltern tief rubinrote Weine mit Noten von wilden Brombeeren und Karstmineralität.',
        primaryLinkLabel: 'Weinkeller in Crmnica entdecken',
      },
      ru: {
        productName: 'Црмницкое вино Вранац',
        originPlace: 'Црмница и Вирпазар',
        originRegionLabel: 'Скадарское озеро и Подгорица',
        editorialLead:
          'Главный автохтонный красный сорт Черногории с известняковых террас над Скадарским озером.',
        editorialStory:
          'Вранац — древний сорт винограда родом из долины Црмница между Адриатикой и Скадарским озером. Семейные каменные погреба вокруг Вирпазара создают насыщенные рубиновые вина с нотами дикой ежевики и карстовой минеральности.',
        primaryLinkLabel: 'Открыть винодельни Црмницы',
      },
      zh: {
        productName: '茨尔姆尼察弗拉纳茨红酒',
        originPlace: '茨尔姆尼察与维尔帕扎尔',
        originRegionLabel: '斯库台湖与波德戈里察',
        editorialLead:
          '黑山最具代表性的本土红葡萄品种，生长于斯库台湖畔向阳的石灰岩梯田。',
        editorialStory:
          '弗拉纳茨（Vranac）原产于亚得里亚海与斯库台湖之间的茨尔姆尼察山谷。维尔帕扎尔周边的家族石窖世代酿造色泽深邃、带有野生黑莓、酸樱桃与喀斯特矿物质气息的干红佳酿。',
        primaryLinkLabel: '探索茨尔姆尼察酒窖',
      },
    },
  },
  {
    id: 'mim-njegusi-prsut',
    countryId: 'montenegro',
    productName: 'Njeguški pršut',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Njeguši',
    originRegionId: 'lovcen_cetinje',
    originRegionLabel: 'Lovćen & Cetinje',
    editorialLead:
      'Protected Geographical Indication prosciutto cured where warm Adriatic sea breezes meet crisp Lovćen mountain air.',
    editorialStory:
      'Set at roughly 900 metres on the karst plateau between Kotor and Cetinje, the village of Njeguši owes its prized cured ham to a rare microclimate. Whole hams are dry-salted with sea salt, pressed, gently cold-smoked over beechwood, and air-dried for months in stone smokehouses (sušare), traditionally sliced paper-thin alongside aged Njeguši cheese and warm bread.',
    heroImage: '/media/made-in-montenegro/njegusi_prsut_smokehouse.jpg',
    heroAlt:
      'Thinly sliced smoked Njeguški pršut prosciutto with aged sheep cheese and country bread on an olive-wood board inside a stone Montenegrin smokehouse',
    linkedRecommendationIds: ['me-lovcen-03', 'me-lovcen-02', 'me-lovcen-01', 'me-lovcen-04'],
    primaryLinkedRecommendationId: 'me-lovcen-03',
    regionalSignature: true,
    plannerStopDurationMins: 40,
    stockists: [
      {
        id: 'stk-me-njegusi-sušara-preview',
        venueName: 'Njeguši Stone Smokehouse Counter (Preview)',
        venueType: 'tasting_room',
        city: 'Njeguši, Lovćen',
        address: 'Njeguši village road (specific family smokehouse confirmed in Studio)',
        fulfilmentPartnerName: 'Njeguši family smokehouse (confirmation pending)',
        hours: 'Year-round sheltered indoor stone smokehouse tasting',
        notes: 'Producer origin in Njeguši. Sheltered indoor tasting rooms remain cozy even in winter.',
        lastVerifiedAt: '2026-12-10',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [
      {
        id: 'ses-me-prsut-preview-1',
        date: offsetIsoDate(7),
        localTime: '12:30',
        timezone: 'Europe/Podgorica',
        venueName: 'Njeguši Heritage Smokehouse (Preview)',
        venueCity: 'Njeguši, Lovćen',
        venueAddress: 'Njeguši plateau, Old Royal Road',
        hostName: 'Family smokehouse host (to be confirmed)',
        fulfilmentPartnerName: 'Njeguši Smokehouse Host (Preview fixture)',
        languages: ['English', 'Montenegrin'],
        priceDisplay: 'Confirmed directly with host',
        inclusions: 'Walkthrough of beechwood smoking chambers followed by pršut, Njeguši cheese & mead tasting',
        inclusionsTranslations: {
          en: 'Walkthrough of beechwood smoking chambers followed by pršut, Njeguši cheese & local honey wine tasting',
          sr: 'Obilazak kamene sušare na bukovom drvetu uz degustaciju njeguškog pršuta, sira i domaće medovine',
          es: 'Visita al ahumadero de piedra de madera de haya con degustación de pršut, queso de Njeguši e hidromiel',
          de: 'Führung durch die steinerne Buchenholz-Räucherkammer mit Verkostung von Pršut, Njeguši-Käse und Met',
          ru: 'Осмотр каменной коптильни на буковых дровах и дегустация негушского пршута, сыра и медовухи',
          zh: '参观山毛榉木熏制石屋，随后品尝涅古什熏火腿、山羊奶酪与蜂蜜酒',
        },
        requestDeadline: `${offsetIsoDate(6)}T18:00`,
        minGuests: 2,
        maxGuests: 10,
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-me-prsut-customs',
        kind: 'customs_prohibition',
        verifiedSource: 'EU Commission Regulation (EU) 2019/2122 & UK/US personal import rules for meat & dairy from non-EU countries',
        text: {
          en: 'Important customs rule: travelers entering the EU, UK, US, Canada, or Australia from Montenegro generally cannot bring cured meat or dairy products in personal luggage. Enjoy Njeguški pršut fresh during your stay.',
          sr: 'Važno carinsko pravilo: pri ulasku u EU, Veliku Britaniju, SAD, Kanadu ili Australiju iz Crne Gore nije dozvoljen unos suhomesnatih i mliječnih proizvoda u ličnom prtljagu. Najbolje je uživati u pršutu tokom boravka.',
          es: 'Norma aduanera importante: al entrar en la UE, Reino Unido, EE. UU. o Canadá desde Montenegro, por lo general no se permite llevar embutidos ni lácteos en el equipaje personal.',
          de: 'Wichtiger Zollhinweis: Bei der Einreise aus Montenegro in die EU, das Vereinigte Königreich oder die USA ist die Mitnahme von Fleisch- und Milchprodukten im Reisegepäck in der Regel verboten.',
          ru: 'Важное таможенное правило: при въезде в ЕС, Великобританию, США или Канаду из Черногории ввоз мясных и молочных продуктов в личном багаже, как правило, запрещён.',
          zh: '重要海关提示：从黑山入境欧盟、英国、美国、加拿大或澳大利亚时，个人行李通常禁止携带肉类及乳制品。建议在旅途中现场品尝。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-10',
    translations: {
      en: {
        productName: 'Njeguški pršut',
        originPlace: 'Njeguši',
        originRegionLabel: 'Lovćen & Cetinje',
        editorialLead:
          'Protected Geographical Indication prosciutto cured where warm Adriatic sea breezes meet crisp Lovćen mountain air.',
        editorialStory:
          'Set at roughly 900 metres on the karst plateau between Kotor and Cetinje, the village of Njeguši owes its prized cured ham to a rare microclimate. Whole hams are dry-salted with sea salt, pressed, gently cold-smoked over beechwood, and air-dried for months in stone smokehouses (sušare), traditionally sliced paper-thin alongside aged Njeguši cheese and warm bread.',
        primaryLinkLabel: 'Explore Njeguši Smokehouse',
      },
      sr: {
        productName: 'Njeguški pršut',
        originPlace: 'Njeguši',
        originRegionLabel: 'Lovćen i Cetinje',
        editorialLead:
          'Zaštićena geografska oznaka nastala na spoju toplog jadranskog povjetarca i oštrog lovćenskog vazduha.',
        editorialStory:
          'Na oko 900 metara nadmorske visine između Kotora i Cetinja, selo Njeguši čuva jedinstvenu mikroklimu za sušenje pršuta. Butovi se sole morskom solju, presuju, lagano dime na bukovom drvetu i mjesecima zriju u kamenim sušarama.',
        primaryLinkLabel: 'Istraži njeguške sušare',
      },
      es: {
        productName: 'Pršut de Njeguši',
        originPlace: 'Njeguši',
        originRegionLabel: 'Lovćen y Cetinje',
        editorialLead:
          'Jamón curado con Indicación Geográfica Protegida donde se encuentran la brisa adriática y el aire del monte Lovćen.',
        editorialStory:
          'A unos 900 metros de altitud entre Kotor y Cetinje, Njeguši ofrece un microclima único. Los jamones se salan con sal marina, se ahúman suavemente con madera de haya y se curan durante meses en ahumaderos de piedra.',
        primaryLinkLabel: 'Explorar Njeguši',
      },
      de: {
        productName: 'Njeguški Pršut',
        originPlace: 'Njeguši',
        originRegionLabel: 'Lovćen & Cetinje',
        editorialLead:
          'Geschützter Rohschinken, gereift dort, wo warme Adriabrise auf kühle Lovćen-Bergluft trifft.',
        editorialStory:
          'Auf rund 900 Metern Höhe zwischen Kotor und Cetinje bietet Njeguši ein einzigartiges Mikroklima. Ganze Schinken werden mit Meersalz trocken gesalzen, sanft über Buchenholz geräuchert und monatelang in steinernen Räucherkammern luftgetrocknet.',
        primaryLinkLabel: 'Njeguši entdecken',
      },
      ru: {
        productName: 'Негушский пршут',
        originPlace: 'Негуши',
        originRegionLabel: 'Ловчен и Цетине',
        editorialLead:
          'Копчёный окорок с защищённым географическим указанием на стыке морского бриза Адриатики и горного воздуха Ловчена.',
        editorialStory:
          'На высоте около 900 метров между Котором и Цетине деревня Негуши славится уникальным микроклиматом. Окорока солят морской солью, медленно коптят на буковых дровах и выдерживают месяцами в каменных коптильнях.',
        primaryLinkLabel: 'Открыть Негуши',
      },
      zh: {
        productName: '涅古什熏火腿',
        originPlace: '涅古什村',
        originRegionLabel: '洛夫琴与采蒂涅',
        editorialLead:
          '受地理标志保护的传统火腿，在亚得里亚海微风与洛夫琴山间冷空气交汇处自然风干。',
        editorialStory:
          '位于科托尔与采蒂涅之间海拔约 900 米的涅古什村拥有独特微气候。火腿经海盐干腌、山毛榉木慢熏并在石屋中风干数月，传统吃法是切薄片配当地奶酪与温热农家面包。',
        primaryLinkLabel: '探索涅古什熏制坊',
      },
    },
  },
  {
    id: 'mim-bar-olive-oil',
    countryId: 'montenegro',
    productName: 'Stari Bar Žutica olive oil',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Stari Bar & Valdanos',
    originRegionId: 'ulcinj_bar',
    originRegionLabel: 'Ulcinj & Bar Coast',
    editorialLead:
      'Cold-pressed extra-virgin olive oil from ancient indigenous Žutica groves stretching from Stari Bar to Valdanos.',
    editorialStory:
      'Around Stari Bar — home to the 2,200-year-old Stara Maslina — and down the coastal hills of Valdanos, Montenegrin families tend over 100,000 gnarled olive trees dominated by the native Žutica cultivar. Hand-picked in autumn and cold-pressed within hours, the oil pours bright golden-green with notes of green almond, Mediterranean herbs, and a clean peppery finish.',
    heroImage: '/media/made-in-montenegro/stari_bar_olive_oil.jpg',
    heroAlt:
      'Golden-green extra-virgin Adriatic olive oil in a stoneware tasting bowl beside a dark glass bottle and fresh olives on sunlit ancient limestone in Stari Bar',
    linkedRecommendationIds: ['me-ulcinj-01', 'me-ulcinj-05', 'me-ulcinj-02', 'me-boka-04'],
    primaryLinkedRecommendationId: 'me-ulcinj-01',
    regionalSignature: true,
    plannerStopDurationMins: 35,
    stockists: [
      {
        id: 'stk-me-bar-mill-preview',
        venueName: 'Stari Bar Olive Mill & Tasting House (Preview)',
        venueType: 'shop',
        city: 'Stari Bar',
        address: 'Stari Bar bazaar & grove road (specific family mill confirmed in Studio)',
        fulfilmentPartnerName: 'Bar olive grower partner (confirmation pending)',
        hours: 'Year-round tasting & autumn pressing (Oct–Nov)',
        notes: 'Producer origin in Stari Bar & Valdanos. Fresh-pressed harvest oil arrives every November.',
        lastVerifiedAt: '2026-12-10',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-me-olive-liquids',
        kind: 'airline_liquids',
        verifiedSource: 'Standard ICAO / EU & Montenegrin airport cabin liquid security rules (100 ml limit)',
        text: {
          en: 'Olive oil counts as a liquid at airport security (100 ml cabin limit). Pack 250 ml–750 ml dark glass bottles or metal tins sealed inside checked luggage.',
          sr: 'Maslinovo ulje se na aerodromskoj kontroli računa kao tečnost (ograničenje 100 ml u ručnom prtljagu). Boce od 250–750 ml ili limenke spakujte u predati prtljag.',
          es: 'El aceite de oliva se considera líquido en seguridad aeroportuaria (límite de 100 ml en cabina). Empaque botellas o latas de 250–750 ml en el equipaje facturado.',
          de: 'Olivenöl zählt an der Sicherheitskontrolle als Flüssigkeit (100-ml-Grenze im Handgepäck). Verpacken Sie Flaschen oder Dosen (250–750 ml) im Aufgabegepäck.',
          ru: 'Оливковое масло относится к жидкостям (лимит 100 мл в ручной клади). Бутылки или жестяные банки 250–750 мл перевозите в сдаваемом багаже.',
          zh: '橄榄油属于航空安检液态物品（随身限 100 毫升）。250–750 毫升深色玻璃瓶或铁罐装请密封后放入托运行李。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-10',
    translations: {
      en: {
        productName: 'Stari Bar Žutica olive oil',
        originPlace: 'Stari Bar & Valdanos',
        originRegionLabel: 'Ulcinj & Bar Coast',
        editorialLead:
          'Cold-pressed extra-virgin olive oil from ancient indigenous Žutica groves stretching from Stari Bar to Valdanos.',
        editorialStory:
          'Around Stari Bar — home to the 2,200-year-old Stara Maslina — and down the coastal hills of Valdanos, Montenegrin families tend over 100,000 gnarled olive trees dominated by the native Žutica cultivar. Hand-picked in autumn and cold-pressed within hours, the oil pours bright golden-green with notes of green almond, Mediterranean herbs, and a clean peppery finish.',
        primaryLinkLabel: 'Explore Stari Bar & Old Olive Tree',
      },
      sr: {
        productName: 'Barsko maslinovo ulje (Žutica)',
        originPlace: 'Stari Bar i Valdanos',
        originRegionLabel: 'Ulcinjska i barska obala',
        editorialLead:
          'Hladno cijeđeno ekstra djevičansko ulje iz drevnih maslinjaka autohtone sorte žutica od Starog Bara do Valdanosa.',
        editorialStory:
          'Oko Starog Bara, doma Stare masline stare preko 2.200 godina, i u uvali Valdanos, porodice njeguju više od stotinu hiljada stabala autohtone žutice. Ručno ubrano u jesen i hladno cijeđeno istog dana, ulje odlikuju zlatno-zelena boja, note zelenog badema i čist, blago pikantan završetak.',
        primaryLinkLabel: 'Istraži Stari Bar i Staru maslinu',
      },
      es: {
        productName: 'Aceite de oliva Žutica de Stari Bar',
        originPlace: 'Stari Bar y Valdanos',
        originRegionLabel: 'Costa de Ulcinj y Bar',
        editorialLead:
          'Aceite virgen extra prensado en frío de olivares milenarios autóctonos Žutica entre Stari Bar y Valdanos.',
        editorialStory:
          'En torno a Stari Bar — hogar del olivo de 2.200 años — y las colinas de Valdanos, las familias cultivan la variedad autóctona Žutica. Cosechado a mano en otoño, ofrece aromas de almendra verde y un final limpio y ligeramente picante.',
        primaryLinkLabel: 'Explorar Stari Bar',
      },
      de: {
        productName: 'Žutica-Olivenöl aus Stari Bar',
        originPlace: 'Stari Bar & Valdanos',
        originRegionLabel: 'Küste von Ulcinj & Bar',
        editorialLead:
          'Kaltgepresstes natives Olivenöl extra aus uralten autochthonen Žutica-Hainen zwischen Stari Bar und Valdanos.',
        editorialStory:
          'Rund um Stari Bar — Heimat des 2.200 Jahre alten Olivenbaums — und in der Bucht von Valdanos pflegen Familien über 100.000 Bäume der heimischen Sorte Žutica. Im Herbst handgepflückt und kalt gepresst überzeugt es mit grüner Mandelnote und feiner Pfeffrigkeit.',
        primaryLinkLabel: 'Stari Bar entdecken',
      },
      ru: {
        productName: 'Оливковое масло Жутица из Старого Бара',
        originPlace: 'Старый Бар и Валданос',
        originRegionLabel: 'Побережье Улциня и Бара',
        editorialLead:
          'Оливковое масло холодного отжима из древних рощ автохтонного сорта Жутица от Старого Бара до Валданоса.',
        editorialStory:
          'Вокруг Старого Бара, где растёт 2200-летняя Старая олива, и на склонах Валданоса семьи выращивают местный сорт Жутица. Собранное вручную осенью масло обладает золотисто-зелёным оттенком и нотами зелёного миндаля.',
        primaryLinkLabel: 'Открыть Старый Бар',
      },
      zh: {
        productName: '老巴尔原生橄榄油（Žutica）',
        originPlace: '老巴尔与瓦尔达诺斯',
        originRegionLabel: '乌尔齐尼与巴尔海岸',
        editorialLead:
          '冷榨特级初榨橄榄油，源自老巴尔至瓦尔达诺斯山坡的古老本土 Žutica 橄榄林。',
        editorialStory:
          '在拥有 2,200 年古橄榄树的老巴尔与瓦尔达诺斯海湾，当地家族世代照料十余万株本土 Žutica 橄榄树。秋季手工采摘后数小时内冷榨，油体呈金绿色，带有青杏仁香气与清爽微辛尾韵。',
        primaryLinkLabel: '探索老巴尔与千年古橄榄树',
      },
    },
  },
  {
    id: 'mim-durmitor-skorup',
    countryId: 'montenegro',
    productName: 'Durmitor skorup & Kolašin lisnati cheese',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Žabljak & Kolašin',
    originRegionId: 'durmitor_north',
    originRegionLabel: 'Durmitor & Tara North',
    editorialLead:
      'High-pasture alpine dairy crafted in summer timber katuns from wildflower-fed mountain herds (May – September).',
    editorialStory:
      'Across the alpine plateaus of Durmitor, Sinjajevina, and Bjelasica, shepherds move herds to summer katuns between May and September. Fresh mountain milk is skimmed for rich golden skorup (matured clotted cream) and hand-folded into Kolašin’s signature paper-thin layered lisnati sir — traditionally served steaming over buckwheat kačamak.',
    heroImage: '/media/made-in-montenegro/durmitor_katun_cheese.jpg',
    heroAlt:
      'Hand-layered Kolašin lisnati cheese and golden Durmitor alpine skorup in a carved wooden bowl with rustic bread on a timber mountain katun table',
    linkedRecommendationIds: ['me-durmitor-05', 'me-durmitor-01', 'me-durmitor-03', 'me-durmitor-04'],
    primaryLinkedRecommendationId: 'me-durmitor-05',
    regionalSignature: true,
    plannerStopDurationMins: 40,
    stockists: [
      {
        id: 'stk-me-katun-preview',
        venueName: 'Durmitor Highland Katun Dairy Table (Preview)',
        venueType: 'tasting_room',
        city: 'Žabljak & Kolašin',
        address: 'Durmitor & Bjelasica summer pasture katuns (confirmed in Studio)',
        fulfilmentPartnerName: 'Highland katun household (confirmation pending)',
        hours: 'Seasonal mountain pasture window: May – September',
        notes: 'High-altitude katuns operate between May and September; outside summer months, taste matured skorup at town konobas.',
        lastVerifiedAt: '2026-12-10',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-me-dairy-customs',
        kind: 'customs_prohibition',
        verifiedSource: 'EU Commission Regulation (EU) 2019/2122 & perishable alpine dairy handling guidance',
        text: {
          en: 'Fresh lisnati cheese and skorup are perishable artisan dairy products and are generally prohibited in personal luggage entering the EU, UK, US, or Canada from non-EU countries. Best enjoyed fresh in Montenegro’s highlands (May–September).',
          sr: 'Svježi lisnati sir i skorup su lako kvarljivi mliječni proizvodi i njihov unos u ličnom prtljagu u EU, Veliku Britaniju, SAD ili Kanadu nije dozvoljen. Najbolje ih je probati svježe na planinskim katunima (maj–septembar).',
          es: 'El queso lisnati y el skorup son lácteos frescos perecederos y no suelen admitirse en el equipaje personal al entrar en la UE, Reino Unido o EE. UU. Disfrútelos frescos en la montaña (mayo–septiembre).',
          de: 'Frischer Lisnati-Käse und Skorup sind verderbliche Milchprodukte und dürfen in der Regel nicht im Reisegepäck in die EU, das Vereinigte Königreich oder die USA eingeführt werden. Am besten frisch vor Ort genießen (Mai–September).',
          ru: 'Свежий лиснатый сыр и скоруп — скоропортящиеся молочные продукты, запрещённые к ввозу в личном багаже в ЕС, Великобританию и США. Лучше всего пробовать их свежими в горах (май–сентябрь).',
          zh: '新鲜千层奶酪与高山奶油属易腐乳制品，且入境欧盟、英国、美国或加拿大通常禁止个人携带。建议 5 月至 9 月在黑山高山牧场现场品尝。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-10',
    translations: {
      en: {
        productName: 'Durmitor skorup & Kolašin lisnati cheese',
        originPlace: 'Žabljak & Kolašin',
        originRegionLabel: 'Durmitor & Tara North',
        editorialLead:
          'High-pasture alpine dairy crafted in summer timber katuns from wildflower-fed mountain herds (May – September).',
        editorialStory:
          'Across the alpine plateaus of Durmitor, Sinjajevina, and Bjelasica, shepherds move herds to summer katuns between May and September. Fresh mountain milk is skimmed for rich golden skorup (matured clotted cream) and hand-folded into Kolašin’s signature paper-thin layered lisnati sir — traditionally served steaming over buckwheat kačamak.',
        primaryLinkLabel: 'Explore Durmitor Katun Table',
      },
      sr: {
        productName: 'Durmitorski skorup i kolašinski lisnati sir',
        originPlace: 'Žabljak i Kolašin',
        originRegionLabel: 'Durmitor i sjever Tare',
        editorialLead:
          'Planinski mliječni specijaliteti sa ljetnjih katuna i visokoplaninskih pašnjaka (maj – septembar).',
        editorialStory:
          'Na visoravnima Durmitora, Sinjajevine i Bjelasice stočari od maja do septembra izdižu na ljetnje katune. Od svježeg planinskog mlijeka prave se bogati zreli skorup i čuveni kolašinski lisnati sir koji se lista u tanke slojeve i služi uz topli kačamak.',
        primaryLinkLabel: 'Istraži durmitorski katun',
      },
      es: {
        productName: 'Skorup de Durmitor y queso lisnati de Kolašin',
        originPlace: 'Žabljak y Kolašin',
        originRegionLabel: 'Durmitor y Norte del Tara',
        editorialLead:
          'Lácteos alpinos elaborados en katuns estivales de alta montaña con leche de pastos de flores silvestres (mayo – septiembre).',
        editorialStory:
          'En las mesetas de Durmitor y Bjelasica, los pastores suben a los katuns de verano entre mayo y septiembre para elaborar el cremoso skorup y el delicado queso en láminas lisnati sir de Kolašin.',
        primaryLinkLabel: 'Explorar Katun de Durmitor',
      },
      de: {
        productName: 'Durmitor-Skorup & Kolašiner Lisnati-Käse',
        originPlace: 'Žabljak & Kolašin',
        originRegionLabel: 'Durmitor & Tara-Norden',
        editorialLead:
          'Alpine Milchtradition aus Sommer-Katuns im Hochgebirge von Wildblumenweiden (Mai – September).',
        editorialStory:
          'Auf den Hochplateaus von Durmitor und Bjelasica ziehen Hirten von Mai bis September auf die Sommeralmen (Katuns) und fertigen gereiften goldenen Skorup sowie den hauchdünn geschichteten Kolašiner Lisnati-Käse.',
        primaryLinkLabel: 'Durmitor-Katun entdecken',
      },
      ru: {
        productName: 'Дурмиторский скоруп и колашинский лиснатый сыр',
        originPlace: 'Жабляк и Колашин',
        originRegionLabel: 'Дурмитор и север Тары',
        editorialLead:
          'Высокогорные молочные деликатесы летних катунов с альпийских лугов (май – сентябрь).',
        editorialStory:
          'На высокогорных плато Дурмитора и Беласицы пастухи с мая по сентябрь готовят выдержанный золотистый скоруп и знаменитый колашинский слоёный сыр, который традиционно подают с горячим качамаком.',
        primaryLinkLabel: 'Открыть катун Дурмитора',
      },
      zh: {
        productName: '杜米托尔高山奶油与科拉欣千层奶酪',
        originPlace: '扎布利亚克与科拉欣',
        originRegionLabel: '杜米托尔与塔拉北部',
        editorialLead:
          '源自 5 月至 9 月高山夏季牧场木屋（Katun）的手工乳制品，奶源来自野花草甸放牧牛羊。',
        editorialStory:
          '每年 5 月至 9 月，牧民赶着牛羊迁往杜米托尔与别拉西察高山夏季牧场，以鲜奶手工制作醇厚金黄的高山熟奶油（Skorup）和层薄如纸的科拉欣千层奶酪（Lisnati sir），常配热腾腾的荞麦玉米糊享用。',
        primaryLinkLabel: '探索杜米托尔高山牧场',
      },
    },
  },
  {
    id: 'mim-dobrota-lace',
    countryId: 'montenegro',
    productName: 'Dobrota lace & Boka silver filigree',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Dobrota & Perast',
    originRegionId: 'boka_kotor',
    originRegionLabel: 'Boka Bay & Kotor',
    editorialLead:
      'Montenegro’s protected intangible maritime needlepoint craft alongside baroque Adriatic silver filigree.',
    editorialStory:
      'Passed down in the captains’ stone palaces of Dobrota and Perast since the 15th century, Dobrota lace (Dobrotska čipka) is worked with a single fine needle and white linen thread — historically sewn by seafarers’ wives while waiting for ships to return to Boka Bay. Today this protected intangible heritage sits alongside fine hand-twisted Adriatic silver filigree found in Kotor’s old workshops.',
    heroImage: '/media/made-in-montenegro/dobrota_lace_filigree.jpg',
    heroAlt:
      'Handmade ivory needlepoint Dobrota lace cloth beside delicate Adriatic silver filigree earrings resting on Boka Bay limestone and natural linen',
    linkedRecommendationIds: ['me-boka-01', 'me-boka-02', 'me-boka-05', 'me-budva-02'],
    primaryLinkedRecommendationId: 'me-boka-01',
    regionalSignature: true,
    plannerStopDurationMins: 35,
    stockists: [
      {
        id: 'stk-me-boka-atelier-preview',
        venueName: 'Boka Bay Lace & Filigree Craft Room (Preview)',
        venueType: 'shop',
        city: 'Kotor & Perast',
        address: 'Kotor Old Town & Dobrota waterfront (verified studio confirmed in Studio)',
        fulfilmentPartnerName: 'Boka Bay heritage craft workshop (confirmation pending)',
        hours: 'Year-round indoor craft gallery & maritime museum collection',
        notes: 'Historic specimens are preserved in Perast & Dobrota church collections; contemporary artisan pieces verified in Studio.',
        lastVerifiedAt: '2026-12-10',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-me-lace-handling',
        kind: 'handling',
        verifiedSource: 'Standard airline cabin baggage rules for textiles & non-liquid artisan crafts',
        text: {
          en: 'Lightweight, non-liquid, and cabin-baggage friendly. Keep handmade lace flat inside tissue paper and store silver filigree in a small padded pouch in your carry-on.',
          sr: 'Lagano, bez tečnosti i idealno za ručni prtljag. Ručno rađenu čipku čuvajte ravno u mekom papiru, a srebrni filigran u manjoj zaštićenoj kutijici u kabinskom prtljagu.',
          es: 'Ligero, sin líquidos y perfecto para equipaje de cabina. Guarde el encaje plano en papel de seda y la filigrana de plata en un estuche pequeño.',
          de: 'Leicht, flüssigkeitsfrei und ideal fürs Handgepäck. Bewahren Sie handgearbeitete Spitze flach in Seidenpapier und Silberfiligran in einem kleinen Etui auf.',
          ru: 'Лёгкое, без жидкостей и идеально для ручной клади. Храните кружево в тонкой бумаге, а серебряную филигрань — в небольшом футляре.',
          zh: '轻巧无液体，非常适合随身携带登机。建议将手工蕾丝平放于软纸中，银丝花丝饰品装入软衬小盒放于随身包内。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-10',
    translations: {
      en: {
        productName: 'Dobrota lace & Boka silver filigree',
        originPlace: 'Dobrota & Perast',
        originRegionLabel: 'Boka Bay & Kotor',
        editorialLead:
          'Montenegro’s protected intangible maritime needlepoint craft alongside baroque Adriatic silver filigree.',
        editorialStory:
          'Passed down in the captains’ stone palaces of Dobrota and Perast since the 15th century, Dobrota lace (Dobrotska čipka) is worked with a single fine needle and white linen thread — historically sewn by seafarers’ wives while waiting for ships to return to Boka Bay. Today this protected intangible heritage sits alongside fine hand-twisted Adriatic silver filigree found in Kotor’s old workshops.',
        primaryLinkLabel: 'Explore Perast & Boka Bay',
      },
      sr: {
        productName: 'Dobrotska čipka i bokeljski srebrni filigran',
        originPlace: 'Dobrota i Perast',
        originRegionLabel: 'Boka Kotorska i Kotor',
        editorialLead:
          'Zaštićeno nematerijalno kulturno dobro Boke uz tradicionalni ručni srebrni filigran starih kotorskih radionica.',
        editorialStory:
          'Njegovana u kapetanskim palatama Dobrote i Perasta još od 15. vijeka, dobrotska čipka izrađuje se jednom iglom i tankim lanenim koncem dok su porodice pomoraca čekale povratak brodova u zaliv. Danas ovo zaštićeno nasljeđe prati i fini bokeljski srebrni filigran.',
        primaryLinkLabel: 'Istraži Perast i Boku',
      },
      es: {
        productName: 'Encaje de Dobrota y filigrana de plata de Boka',
        originPlace: 'Dobrota y Perast',
        originRegionLabel: 'Bahía de Boka y Kotor',
        editorialLead:
          'Patrimonio inmaterial protegido de encaje a la aguja junto a la tradicional filigrana adriática en plata.',
        editorialStory:
          'Transmitido desde el siglo XV en los palacios de capitanes de Dobrota y Perast, el encaje de Dobrota se teje con una sola aguja e hilo fino de lino, acompañado en Kotor por delicadas piezas de filigrana de plata.',
        primaryLinkLabel: 'Explorar Perast y Boka',
      },
      de: {
        productName: 'Dobrota-Spitze & Boka-Silberfiligran',
        originPlace: 'Dobrota & Perast',
        originRegionLabel: 'Bucht von Kotor',
        editorialLead:
          'Geschütztes immaterielles Kulturerbe maritimer Nadelspitze neben barockem adriatischem Silberfiligran.',
        editorialStory:
          'Seit dem 15. Jahrhundert in den Kapitänspalästen von Dobrota und Perast überliefert, wird Dobrota-Spitze mit einer einzigen Nadel und feinem Leinengarn gearbeitet — begleitet von feiner Silberfiligrankunst in Kotor.',
        primaryLinkLabel: 'Perast & Boka entdecken',
      },
      ru: {
        productName: 'Добротское кружево и серебряная филигрань Боки',
        originPlace: 'Доброта и Пераст',
        originRegionLabel: 'Бока-Которская и Котор',
        editorialLead:
          'Охраняемое нематериальное наследие морского игольного кружева и барочная адриатическая серебряная филигрань.',
        editorialStory:
          'Передаваемое в капитанских палатах Доброты и Пераста с XV века, добротское кружево создаётся одной иглой и тонкой льняной нитью, а старинные мастерские Котора сохраняют искусство серебряной филиграни.',
        primaryLinkLabel: 'Открыть Пераст и Боку',
      },
      zh: {
        productName: '多布罗塔手工蕾丝与博卡银丝工艺',
        originPlace: '多布罗塔与佩拉斯特',
        originRegionLabel: '博卡湾与科托尔',
        editorialLead:
          '黑山受保护的非物质文化遗产——海员世家针绣蕾丝，以及巴洛克风格的亚得里亚海手工银丝。',
        editorialStory:
          '自 15 世纪以来在多布罗塔与佩拉斯特船长府邸代代相传，多布罗塔蕾丝以单针细亚麻线手工绣制而成；科托尔老城工坊同时延续着精致的传统手工银丝花丝首饰工艺。',
        primaryLinkLabel: '探索佩拉斯特与博卡湾',
      },
    },
  },
];
