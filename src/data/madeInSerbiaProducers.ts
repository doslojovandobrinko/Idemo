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
 * Canonical Made in Serbia baseline editorial entries.
 *
 * Editorial & governance accuracy rules:
 * - Only verified geographic, cultural, and regulatory facts are published.
 * - Named makers remain blank until explicitly confirmed in IDEMO Studio.
 * - Unconfirmed supplier sessions, stockists, and delivery offers are clearly flagged
 *   as `isPreviewFixture: true` or held as `status: 'draft'` in Studio.
 * - Customs & baggage guidance cites official legal/regulatory sources only.
 */
export const DEFAULT_MADE_IN_SERBIA_PRODUCERS: MadeInSerbiaProducer[] = [
  {
    id: 'mis-karlovci-bermet',
    productName: 'Karlovci bermet',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Sremski Karlovci',
    originRegionId: 'vojvodina',
    originRegionLabel: 'Vojvodina',
    editorialLead:
      'A local wine tradition, best discovered with the people who make it.',
    editorialStory:
      'Bermet is an aromatized dessert wine from the Danube slopes of Fruška Gora around Sremski Karlovci. Traditional cellars macerate red or white wine with more than twenty dried herbs, roots, and spices — including wormwood — producing a balanced bitter-sweet profile poured across Vojvodina for generations.',
    heroImage: '/media/made-in-serbia/karlovci_bermet_cellar.jpg',
    heroAlt:
      'A glass of ruby Karlovci bermet on an aged oak barrel beside dark grapes inside a brick wine cellar',
    linkedRecommendationIds: ['6', '21', '78', '156', '162', '73', 'G-08', '72', '152', '69', '10'],
    primaryLinkedRecommendationId: '6',
    regionalSignature: true,
    plannerStopDurationMins: 45,
    stockists: [
      {
        id: 'stk-karlovci-cellar-preview',
        venueName: 'Sremski Karlovci Historic Cellar Quarter',
        venueType: 'cellar',
        city: 'Sremski Karlovci',
        address: 'Town centre wine cellars (exact family cellar confirmed in Studio)',
        fulfilmentPartnerName: 'Local cellar partner (confirmation pending)',
        hours: 'By appointment or cellar schedule',
        notes: 'Producer origin in Sremski Karlovci. Individual family winery listing pending direct confirmation.',
        lastVerifiedAt: '2026-12-01',
        status: 'published',
        isPreviewFixture: true,
      },
      {
        id: 'stk-belgrade-wine-draft',
        venueName: 'Belgrade Wine & Spirits Stockist (Draft)',
        venueType: 'shop',
        city: 'Belgrade',
        address: 'Central Belgrade — address added once stockist confirms',
        fulfilmentPartnerName: 'Belgrade retail stockist (unconfirmed)',
        notes: 'Made in Sremski Karlovci; stocked in Belgrade once confirmed by partner.',
        lastVerifiedAt: '2026-12-01',
        status: 'draft',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [
      {
        id: 'ses-bermet-preview-1',
        date: offsetIsoDate(6),
        localTime: '16:00',
        timezone: 'Europe/Belgrade',
        venueName: 'Sremski Karlovci Cellar Tasting Room (Preview)',
        venueCity: 'Sremski Karlovci',
        venueAddress: 'Sremski Karlovci, Vojvodina',
        hostName: 'Family winemaker host (to be confirmed)',
        fulfilmentPartnerName: 'Sremski Karlovci Cellar Host (Preview fixture)',
        languages: ['English', 'Serbian'],
        priceDisplay: 'Confirmed directly with host',
        inclusions: 'Guided pour of red & white bermet with local cellar notes',
        requestDeadline: `${offsetIsoDate(5)}T18:00`,
        minGuests: 2,
        maxGuests: 8,
        status: 'published',
        isPreviewFixture: true,
      },
      {
        id: 'ses-bermet-preview-2',
        date: offsetIsoDate(13),
        localTime: '17:30',
        timezone: 'Europe/Belgrade',
        venueName: 'Belgrade Guided Bermet Pour (Draft)',
        venueCity: 'Belgrade',
        venueAddress: 'Dorćol tasting venue (confirmation pending)',
        hostName: 'Partner sommelier (unconfirmed)',
        fulfilmentPartnerName: 'Belgrade Tasting Partner (Draft)',
        languages: ['English', 'Serbian'],
        priceDisplay: 'Confirmed directly with organiser',
        inclusions: 'Comparison tasting of Sremski Karlovci bermet hosted in Belgrade',
        requestDeadline: `${offsetIsoDate(12)}T16:00`,
        minGuests: 2,
        maxGuests: 10,
        status: 'draft',
        isPreviewFixture: true,
      },
    ],
    deliveryOffers: [
      {
        id: 'del-bermet-belgrade-draft',
        fulfilmentPartnerName: 'Belgrade Hotel Delivery Partner (Draft)',
        areaServed: 'Central Belgrade & New Belgrade hotels',
        whatTheySupply: 'Sealed 500 ml / 750 ml bottles sourced from Sremski Karlovci',
        leadTime: '24–48 hours notice',
        minimumOrder: '2 bottles (confirmed by partner)',
        deliveryFee: 'Confirmed directly with partner',
        notes: 'Held in Studio draft until a named Belgrade fulfilment partner confirms terms.',
        lastVerifiedAt: '2026-12-01',
        status: 'draft',
        isPreviewFixture: true,
      },
    ],
    travelGuidance: [
      {
        id: 'tg-bermet-liquids',
        kind: 'airline_liquids',
        verifiedSource: 'Standard ICAO / EU & Serbian airport cabin liquid security rules (100 ml limit)',
        text: {
          en: 'Standard airport security limits liquids in cabin baggage to 100 ml containers. Pack full-size bottles (500–750 ml) securely in checked luggage unless bought post-security.',
          sr: 'Standardna aerodromska pravila ograničavaju tečnosti u ručnom prtljagu na 100 ml. Cele boce (500–750 ml) spakujte u predati prtljag, osim ako nisu kupljene u bescarinskoj zoni.',
          es: 'La normativa aeroportuaria limita los líquidos en equipaje de mano a 100 ml. Empaque las botellas completas (500–750 ml) en el equipaje facturado.',
          de: 'Flughafen-Sicherheitsregeln begrenzen Flüssigkeiten im Handgepäck auf 100 ml. Verpacken Sie ganze Flaschen (500–750 ml) sicher im Aufgabegepäck.',
          ru: 'Правила авиабезопасности ограничивают жидкости в ручной клади до 100 мл. Полные бутылки (500–750 мл) следует перевозить в сдаваемом багаже.',
          zh: '航空安检规定随身行李液体单瓶不得超过 100 毫升。整瓶伯梅特酒（500–750 毫升）请妥善放入托运行李。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-06',
    translations: {
      en: {
        productName: 'Karlovci bermet',
        originPlace: 'Sremski Karlovci',
        originRegionLabel: 'Vojvodina',
        editorialLead: 'A local wine tradition, best discovered with the people who make it.',
        editorialStory:
          'Bermet is an aromatized dessert wine from the Danube slopes of Fruška Gora around Sremski Karlovci. Traditional cellars macerate red or white wine with more than twenty dried herbs, roots, and spices — including wormwood — producing a balanced bitter-sweet profile poured across Vojvodina for generations.',
        primaryLinkLabel: 'Explore Sremski Karlovci',
      },
      sr: {
        productName: 'Karlovački bermet',
        originPlace: 'Sremski Karlovci',
        originRegionLabel: 'Vojvodina',
        editorialLead: 'Lokalna vinska tradicija koju je najlepše upoznati uz ljude koji je čuvaju.',
        editorialStory:
          'Bermet je aromatizovano desertno vino sa obronaka Fruške gore oko Sremskih Karlovaca. Tradicionalni podrumi spajaju crveno ili belo vino sa više od dvadeset sušenih trava, korenja i začina, uključujući pelin, dajući prepoznatljivu gorko-slatku ravnotežu.',
        primaryLinkLabel: 'Istraži Sremske Karlovce',
      },
      es: {
        productName: 'Bermet de Karlovci',
        originPlace: 'Sremski Karlovci',
        originRegionLabel: 'Vojvodina',
        editorialLead: 'Una tradición vinícola local que se entiende mejor junto a quienes la elaboran.',
        editorialStory:
          'El bermet es un vino aromatizado de postre de las laderas de Fruška Gora en torno a Sremski Karlovci. Las bodegas tradicionales maceran vino tinto o blanco con más de veinte hierbas, raíces y especias, incluido el ajenjo.',
        primaryLinkLabel: 'Explorar Sremski Karlovci',
      },
      de: {
        productName: 'Karlovci-Bermet',
        originPlace: 'Sremski Karlovci',
        originRegionLabel: 'Vojvodina',
        editorialLead: 'Eine lokale Weintradition, die man am besten bei den Winzern selbst entdeckt.',
        editorialStory:
          'Bermet ist ein aromatisierter Dessertwein von den Donauhängen der Fruška Gora rund um Sremski Karlovci. Traditionelle Keller mazerieren Rot- oder Weißwein mit über zwanzig getrockneten Kräutern, Wurzeln und Gewürzen, darunter Wermut.',
        primaryLinkLabel: 'Sremski Karlovci entdecken',
      },
      ru: {
        productName: 'Карловацкий бермет',
        originPlace: 'Сремски-Карловци',
        originRegionLabel: 'Воеводина',
        editorialLead: 'Местная винная традиция, которую лучше всего узнавать у самих виноделов.',
        editorialStory:
          'Бермет — ароматизированное десертное вино со склонов Фрушка-Горы вокруг Сремских Карловцев. В традиционных погребах красное или белое вино настаивают более чем на двадцати травах, кореньях и специях, включая полынь.',
        primaryLinkLabel: 'Открыть Сремски-Карловци',
      },
      zh: {
        productName: '卡尔洛夫齐伯梅特酒',
        originPlace: '斯雷姆斯基·卡尔洛夫齐',
        originRegionLabel: '伏伊伏丁那',
        editorialLead: '一项地方酿酒传统，最适合与酿酒人面对面细细品味。',
        editorialStory:
          '伯梅特（Bermet）是产自弗鲁什卡山南坡斯雷姆斯基·卡尔洛夫齐的传统加香甜酒。当地酒窖以二十余种干草本、根茎与香料（含苦艾）浸渍红白葡萄酒，形成层次深沉的微苦回甘风味。',
        primaryLinkLabel: '探索斯雷姆斯基·卡尔洛夫齐',
      },
    },
  },
  {
    id: 'mis-mackat-prsuta',
    productName: 'Mačkat pršuta',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Mačkat',
    originRegionId: 'west_serbia',
    originRegionLabel: 'Zlatibor region',
    editorialLead:
      'Mountain-cured beef and pork shaped by cold Zlatibor air and slow beechwood smoke.',
    editorialStory:
      'The village of Mačkat on the slopes of Zlatibor sits where mountain winds meet crisp valley air, creating the microclimate behind western Serbia’s cured-meat craft. Cuts are dry-salted, slowly cold-smoked over beechwood, and air-dried in timber smokehouses — best tasted sliced thinly on site or paired with kaymak and warm bread.',
    heroImage: '/media/made-in-serbia/mackat_prsuta_board.jpg',
    heroAlt:
      'Traditional Mačkat smoked beef pršuta on a weathered oak cutting board with cured meats hanging in a stone smokehouse',
    linkedRecommendationIds: ['44', '22', '30', '82', '66', '8', 'G-01', '32', '12', 'PKG-008', '1'],
    primaryLinkedRecommendationId: '44',
    regionalSignature: true,
    plannerStopDurationMins: 35,
    stockists: [
      {
        id: 'stk-mackat-village-preview',
        venueName: 'Mačkat Smokehouse Counter (Preview)',
        venueType: 'tasting_room',
        city: 'Mačkat, Zlatibor',
        address: 'Mačkat village road (specific family smokehouse confirmed in Studio)',
        fulfilmentPartnerName: 'Mačkat family producer (confirmation pending)',
        hours: 'Seasonal mountain hours',
        notes: 'Origin production site in Mačkat. Named family smokehouse published once confirmed.',
        lastVerifiedAt: '2026-12-01',
        status: 'published',
        isPreviewFixture: true,
      },
      {
        id: 'stk-belgrade-deli-preview',
        venueName: 'Belgrade Delicatessen Counter (Preview)',
        venueType: 'shop',
        city: 'Belgrade',
        address: 'Central Belgrade (exact stockist confirmed in Studio)',
        fulfilmentPartnerName: 'Belgrade retail stockist (confirmation pending)',
        notes: 'Produced in Mačkat (Zlatibor region); stocked in Belgrade by a separate retail partner.',
        lastVerifiedAt: '2026-12-01',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [
      {
        id: 'ses-mackat-smokehouse-draft',
        date: offsetIsoDate(10),
        localTime: '12:30',
        timezone: 'Europe/Belgrade',
        venueName: 'Mačkat Smokehouse Tasting Table (Draft)',
        venueCity: 'Mačkat',
        venueAddress: 'Mačkat, Zlatibor region',
        hostName: 'Smokehouse host (unconfirmed)',
        fulfilmentPartnerName: 'Mačkat Host Partner (Draft)',
        languages: ['Serbian', 'English'],
        priceDisplay: 'Confirmed directly with host',
        inclusions: 'Tasting board of beef & pork pršuta, local kaymak, and cornmeal proja',
        requestDeadline: `${offsetIsoDate(9)}T17:00`,
        minGuests: 2,
        maxGuests: 6,
        status: 'draft',
        isPreviewFixture: true,
      },
    ],
    deliveryOffers: [
      {
        id: 'del-mackat-belgrade-draft',
        fulfilmentPartnerName: 'Belgrade Cold-Chain Courier Partner (Draft)',
        areaServed: 'Belgrade (hotel reception or residential address)',
        whatTheySupply: 'Vacuum-sealed Mačkat beef pršuta (250 g / 500 g) for local enjoyment in Serbia',
        leadTime: '48 hours notice',
        minimumOrder: '500 g (confirmed by partner)',
        deliveryFee: 'Confirmed directly with partner',
        notes: 'Intended for enjoyment during your stay in Serbia; note EU customs restrictions below.',
        lastVerifiedAt: '2026-12-01',
        status: 'draft',
        isPreviewFixture: true,
      },
    ],
    travelGuidance: [
      {
        id: 'tg-mackat-eu-customs',
        kind: 'customs_prohibition',
        verifiedSource: 'Commission Delegated Regulation (EU) 2019/2122 (personal consignments of animal products)',
        text: {
          en: 'EU customs law (Regulation (EU) 2019/2122) prohibits bringing meat or cured meat products from non-EU countries into the European Union in personal luggage. Enjoy pršuta locally in Serbia rather than packing it for EU entry.',
          sr: 'Carinski propisi EU (Uredba (EU) 2019/2122) zabranjuju unošenje mesa i suhomesnatih proizvoda iz zemalja van EU u ličnom prtljagu. Uživajte u pršuti tokom boravka u Srbiji.',
          es: 'La normativa aduanera de la UE (Reglamento (UE) 2019/2122) prohíbe introducir carne o embutidos de países no pertenecientes a la UE en el equipaje personal. Disfrútela durante su estancia en Serbia.',
          de: 'Das EU-Zollrecht (Verordnung (EU) 2019/2122) verbietet die Mitnahme von Fleisch und geräucherten Fleischwaren aus Nicht-EU-Ländern im persönlichen Gepäck in die EU. Genießen Sie Pršuta direkt vor Ort in Serbien.',
          ru: 'Таможенные правила ЕС (Регламент (EU) 2019/2122) запрещают ввоз мяса и вяленых мясных изделий из стран вне ЕС в личном багаже. Лучше насладиться пршутом во время поездки по Сербии.',
          zh: '根据欧盟海关法规（(EU) 2019/2122 号条例），严禁旅客在个人行李中携带非欧盟国家的肉类及熏肉制品入境欧盟。建议在塞尔维亚当地品尝享用。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-06',
    translations: {
      en: {
        productName: 'Mačkat pršuta',
        originPlace: 'Mačkat',
        originRegionLabel: 'Zlatibor region',
        editorialLead:
          'Mountain-cured beef and pork shaped by cold Zlatibor air and slow beechwood smoke.',
        editorialStory:
          'The village of Mačkat on the slopes of Zlatibor sits where mountain winds meet crisp valley air, creating the microclimate behind western Serbia’s cured-meat craft. Cuts are dry-salted, slowly cold-smoked over beechwood, and air-dried in timber smokehouses — best tasted sliced thinly on site or paired with kaymak and warm bread.',
        primaryLinkLabel: 'Explore Zlatibor & Sirogojno',
      },
      sr: {
        productName: 'Mačkatska pršuta',
        originPlace: 'Mačkat',
        originRegionLabel: 'Zlatiborski kraj',
        editorialLead:
          'Planinska goveđa i svinjska pršuta oblikovana zlatiborskim vazduhom i tihim dimom bukovine.',
        editorialStory:
          'Selo Mačkat na obroncima Zlatibora leži na susretu planinskih vetrova i čistog vazduha, što stvara posebnu mikroklimu za sušenje mesa. Komadi se suvo sole, polako hladno dime na bukovom drvetu i suše na promaji — najlepši su tanko sečeni uz kajmak i topao hleb.',
        primaryLinkLabel: 'Istraži Zlatibor i Sirogojno',
      },
      es: {
        productName: 'Pršuta de Mačkat',
        originPlace: 'Mačkat',
        originRegionLabel: 'Región de Zlatibor',
        editorialLead:
          'Carne curada de montaña moldeada por el aire frío de Zlatibor y humo lento de haya.',
        editorialStory:
          'La aldea de Mačkat, en las laderas de Zlatibor, reúne un microclima de vientos de montaña ideal para el curado tradicional. Los cortes se salan en seco, se ahúman lentamente con madera de haya y se secan al aire en ahumaderos de madera.',
        primaryLinkLabel: 'Explorar Zlatibor y Sirogojno',
      },
      de: {
        productName: 'Mačkat-Pršuta',
        originPlace: 'Mačkat',
        originRegionLabel: 'Region Zlatibor',
        editorialLead:
          'Im Gebirge gereiftes Rind- und Schweinefleisch, geprägt von klarer Zlatibor-Luft und Buchenrauch.',
        editorialStory:
          'Das Dorf Mačkat an den Hängen des Zlatibor liegt dort, wo klare Gebirgswinde aufeinander treffen. Die Stücke werden trocken gesalzen, langsam über Buchenholz kalt geräuchert und in hölzernen Räucherkammern luftgetrocknet.',
        primaryLinkLabel: 'Zlatibor & Sirogojno entdecken',
      },
      ru: {
        productName: 'Мачкатский пршут',
        originPlace: 'Мачкат',
        originRegionLabel: 'Регион Златибор',
        editorialLead:
          'Горное вяленое мясо, выдержанное на холодном воздухе Златибора и буковом дыму.',
        editorialStory:
          'Село Мачкат на склонах Златибора славится особым горным микроклиматом. Мясо подвергают сухому посолу, медленному холодному копчению на буковых дровах и проветриванию в деревянных коптильнях.',
        primaryLinkLabel: 'Открыть Златибор и Сирогойно',
      },
      zh: {
        productName: '马奇卡特风干熏肉',
        originPlace: '马奇卡特',
        originRegionLabel: '兹拉蒂博尔地区',
        editorialLead: '经兹拉蒂博尔清冷山风与山毛榉慢熏而成的塞尔维亚山地传统风干肉。',
        editorialStory:
          '坐落于兹拉蒂博尔山坡上的马奇卡特村拥有独特的山地微气候。精选牛肉与猪肉经干盐腌制、山毛榉木低温慢熏及木屋自然风干，适合在当地切薄片配奶油奶酪与热面包品尝。',
        primaryLinkLabel: '探索兹拉蒂博尔与西罗戈伊诺',
      },
    },
  },
  {
    id: 'mis-sumadija-rakia',
    productName: 'Šumadija plum rakia',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Topola',
    originRegionId: 'sumadija',
    originRegionLabel: 'Šumadija',
    editorialLead:
      'Double-distilled orchard plum brandy rested in Serbian oak — a cornerstone of hospitality.',
    editorialStory:
      'Across the rolling orchards of Šumadija, traditional šljivovica is fermented from ripe indigenous plum varieties such as Crvena Ranka and Požegača, double-distilled in copper pot stills, and aged slowly in Serbian oak barrels. Recognized by UNESCO for the social practices surrounding its craft, fine aged rakia is sipped unhurriedly at room temperature rather than taken as a shot.',
    heroImage: '/media/made-in-serbia/sumadija_plum_rakia.jpg',
    heroAlt:
      'Amber aged Serbian plum rakia poured into a crystal tulip glass on an oak barrel beside ripe plums and a copper pot still',
    linkedRecommendationIds: ['63', '56', '55', 'G-05', '11', '125', '10', '158', '161', '163', '38', '4', 'PKG-024'],
    primaryLinkedRecommendationId: '63',
    regionalSignature: true,
    plannerStopDurationMins: 45,
    stockists: [],
    tastingSessions: [],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-rakia-liquids',
        kind: 'airline_liquids',
        verifiedSource: 'Standard ICAO / EU & Serbian airport cabin liquid security rules (100 ml limit)',
        text: {
          en: 'Standard airport security limits liquids in cabin baggage to 100 ml containers. Pack full bottles (500–700 ml) securely in checked luggage unless purchased after security, and check your home country’s spirits duty allowance.',
          sr: 'Standardna aerodromska pravila ograničavaju tečnosti u ručnom prtljagu na 100 ml. Cele boce (500–700 ml) spakujte u predati prtljag, osim ako nisu kupljene u bescarinskoj zoni, i proverite carinski limit za žestoka pića pri povratku.',
          es: 'La normativa aeroportuaria limita los líquidos en equipaje de mano a 100 ml. Empaque las botellas completas (500–700 ml) en el equipaje facturado y verifique la franquicia aduanera de destilados de su país.',
          de: 'Flughafen-Sicherheitsregeln begrenzen Flüssigkeiten im Handgepäck auf 100 ml. Verpacken Sie ganze Flaschen (500–700 ml) im Aufgabegepäck und beachten Sie die Zollfreimenge für Spirituosen bei der Einreise.',
          ru: 'Правила авиабезопасности ограничивают жидкости в ручной клади до 100 мл. Полные бутылки (500–700 мл) следует перевозить в сдаваемом багаже с учётом таможенных норм на крепкий алкоголь.',
          zh: '航空安检规定随身行李液体单瓶不得超过 100 毫升。整瓶拉基亚果酒（500–700 毫升）请放入托运行李，并留意目的国烈酒免税携带额度。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-06',
    translations: {
      en: {
        productName: 'Šumadija plum rakia',
        originPlace: 'Topola',
        originRegionLabel: 'Šumadija',
        editorialLead:
          'Double-distilled orchard plum brandy rested in Serbian oak — a cornerstone of hospitality.',
        editorialStory:
          'Across the rolling orchards of Šumadija, traditional šljivovica is fermented from ripe indigenous plum varieties such as Crvena Ranka and Požegača, double-distilled in copper pot stills, and aged slowly in Serbian oak barrels. Recognized by UNESCO for the social practices surrounding its craft, fine aged rakia is sipped unhurriedly at room temperature rather than taken as a shot.',
        primaryLinkLabel: 'Explore Boutique Rakija Distilleries',
      },
      sr: {
        productName: 'Šumadijska šljivovica',
        originPlace: 'Topola',
        originRegionLabel: 'Šumadija',
        editorialLead:
          'Prepečena voćna rakija od autohtonih šljiva odležala u srpskom hrastu — temelj domaćeg gostoprimstva.',
        editorialStory:
          'U voćnjacima Šumadije tradicionalna šljivovica pravi se od zrelih autohtonih sorti poput crvene ranke i požegače, dvostruko se peče u bakarnim kazanima i polako odležava u buradima od srpskog hrasta. Znanja i običaji vezani za njenu pripremu upisani su na UNESCO listu, a odležala rakija pije se polako, na sobnoj temperaturi.',
        primaryLinkLabel: 'Istraži zanatske destilerije rakije',
      },
      es: {
        productName: 'Rakia de ciruela de Šumadija',
        originPlace: 'Topola',
        originRegionLabel: 'Šumadija',
        editorialLead:
          'Aguardiente de ciruela doblemente destilado y envejecido en roble serbio, símbolo de hospitalidad.',
        editorialStory:
          'En los huertos de Šumadija, la šljivovica tradicional se elabora con variedades autóctonas de ciruela, se destila dos veces en alambiques de cobre y reposa en barricas de roble serbio. Reconocida por la UNESCO como patrimonio cultural inmaterial, la rakia añeja se degusta despacio y a temperatura ambiente.',
        primaryLinkLabel: 'Explorar destilerías artesanales de rakia',
      },
      de: {
        productName: 'Šumadija-Pflaumenrakija',
        originPlace: 'Topola',
        originRegionLabel: 'Šumadija',
        editorialLead:
          'Zweifach destillierter Pflaumenbrand aus serbischer Eiche — ein Eckpfeiler lokaler Gastfreundschaft.',
        editorialStory:
          'In den Obstgärten der Šumadija entsteht traditionelle Šljivovica aus reifen heimischen Pflaumensorten, zweifach in Kupferbrennblasen destilliert und langsam in serbischen Eichenfässern gereift. Die handwerkliche Tradition zählt zum UNESCO-Kulturerbe; gereifter Rakija wird ruhig bei Zimmertemperatur genossen.',
        primaryLinkLabel: 'Handwerkliche Rakija-Brennereien entdecken',
      },
      ru: {
        productName: 'Шумадийская сливовая ракия',
        originPlace: 'Топола',
        originRegionLabel: 'Шумадия',
        editorialLead:
          'Двойная перегонка спелой сливы и выдержка в сербском дубе — основа местного гостеприимства.',
        editorialStory:
          'В садах Шумадии традиционную сливовицу готовят из автохтонных сортов сливы, дважды перегоняют в медных аламбиках и выдерживают в бочках из сербского дуба. Традиция её приготовления включена в список наследия ЮНЕСКО; выдержанную ракию пьют не спеша, при комнатной температуре.',
        primaryLinkLabel: 'Открыть ремесленные дистиллерии ракии',
      },
      zh: {
        productName: '舒马迪亚李子拉基亚',
        originPlace: '托波拉',
        originRegionLabel: '舒马迪亚',
        editorialLead: '以本土李子二次铜壶蒸馏、塞尔维亚橡木桶陈酿的传统待客佳酿。',
        editorialStory:
          '在舒马迪亚起伏的果园间，传统李子拉基亚（Šljivovica）选用本土成熟李子发酵，经紫铜蒸馏器两次蒸馏，再置于塞尔维亚橡木桶中缓慢陈化。其酿造与社交传统已入选联合国教科文组织非物质文化遗产名录，陈年拉基亚宜在室温下细酌慢品。',
        primaryLinkLabel: '探索精品拉基亚蒸馏厂',
      },
    },
  },
  {
    id: 'mis-pirot-kilim',
    productName: 'Pirot kilim',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Pirot',
    originRegionId: 'south_serbia',
    originRegionLabel: 'South Serbia',
    editorialLead:
      'Reversible flat-weave wool rugs handwoven on vertical looms from centuries-old geometric motifs.',
    editorialStory:
      'Woven by hand on upright wooden looms in Pirot beneath Stara Planina, authentic Pirot kilims are crafted from tightly spun regional sheep wool with identical faces on both sides and no backing. Master weavers work without printed templates, carrying historic geometric patterns such as the turtle, dove, and rose across generations — a single medium kilim can take weeks or months to finish.',
    heroImage: '/media/made-in-serbia/pirot_kilim_loom.jpg',
    heroAlt:
      'Handwoven Serbian Pirot kilim with crimson, indigo, and ivory geometric wool motifs stretched on a vertical wooden loom',
    linkedRecommendationIds: ['67', 'G-02', 'PKG-006', '52', '59', '26', '160', 'F1-02', 'F1-03', '45', '49', '154', 'G-07', 'PKG-016', '140', '106'],
    primaryLinkedRecommendationId: '67',
    regionalSignature: true,
    plannerStopDurationMins: 45,
    stockists: [],
    tastingSessions: [],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-pirot-kilim-handling',
        kind: 'handling',
        verifiedSource: 'Traditional Pirot kilim weaving & textile conservation guidelines',
        text: {
          en: 'Authentic Pirot kilims are dense, reversible wool flat-weaves. Roll a kilim loosely inside a cotton wrap rather than folding it sharply to avoid creasing the wool weft during travel.',
          sr: 'Autentični pirotski ćilimi su gusto tkani vuneni ćilimi sa dva identična lica. Za putovanje ih lagano urolajte u pamučnu tkaninu umesto oštrog presavijanja.',
          es: 'Los kilims auténticos de Pirot son tejidos planos y reversibles de lana densa. Enróllelos suavemente en una tela de algodón en lugar de doblarlos para evitar pliegues durante el viaje.',
          de: 'Authentische Pirot-Kelims sind dicht gewebte, beidseitig gleiche Wollflachgewebe. Rollen Sie den Kelim für den Transport locker in Baumwolltuch ein, statt ihn scharf zu falten.',
          ru: 'Подлинные пиротские килимы — плотные двусторонние шерстяные ковры без ворса. В дорогу их лучше свободно свернуть в хлопковую ткань, а не складывать с заломами.',
          zh: '正宗皮罗特基里姆挂毯为双面一致的紧致平织羊毛地毯。旅途携带时建议以棉布包裹后轻卷收纳，避免硬折压痕。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-06',
    translations: {
      en: {
        productName: 'Pirot kilim',
        originPlace: 'Pirot',
        originRegionLabel: 'South Serbia',
        editorialLead:
          'Reversible flat-weave wool rugs handwoven on vertical looms from centuries-old geometric motifs.',
        editorialStory:
          'Woven by hand on upright wooden looms in Pirot beneath Stara Planina, authentic Pirot kilims are crafted from tightly spun regional sheep wool with identical faces on both sides and no backing. Master weavers work without printed templates, carrying historic geometric patterns such as the turtle, dove, and rose across generations — a single medium kilim can take weeks or months to finish.',
        primaryLinkLabel: 'Explore Pirot Kilim Workshop',
      },
      sr: {
        productName: 'Pirotski ćilim',
        originPlace: 'Pirot',
        originRegionLabel: 'Južna Srbija',
        editorialLead:
          'Ručno tkani vuneni ćilimi sa dva jednaka lica i vekovnim geometrijskim šarama sa vertikalnog razboja.',
        editorialStory:
          'Tkani ručno na uspravnim drvenim razbojima u Pirotu, podno Stare planine, autentični pirotski ćilimi izrađuju se od čvrste domaće ovčije vune i imaju potpuno identično lice i naličje. Tkalje rade iz glave, prenoseći tradicionalne motive poput kornjače, gugutke i venaca kroz generacije.',
        primaryLinkLabel: 'Istraži radionicu pirotskog ćilima',
      },
      es: {
        productName: 'Kilim de Pirot',
        originPlace: 'Pirot',
        originRegionLabel: 'Sur de Serbia',
        editorialLead:
          'Tapices planos de lana reversibles tejidos a mano en telares verticales con motivos geométricos históricos.',
        editorialStory:
          'Tejidos a mano en telares verticales de madera en Pirot, al pie de Stara Planina, los auténticos kilims de Pirot se elaboran con lana regional de oveja y presentan dos caras idénticas sin reverso. Las tejedoras transmiten de generación en generación diseños geométricos tradicionales.',
        primaryLinkLabel: 'Explorar el taller de kilim de Pirot',
      },
      de: {
        productName: 'Pirot-Kelim',
        originPlace: 'Pirot',
        originRegionLabel: 'Südserbien',
        editorialLead:
          'Beidseitig gleiche, handgewebte Wollkelims vom vertikalen Webstuhl mit jahrhundertealten geometrischen Mustern.',
        editorialStory:
          'Auf aufrechten Holzwebstühlen in Pirot am Fuß der Stara Planina von Hand gewebt, bestehen echte Pirot-Kelims aus fest gesponnener regionaler Schafwolle mit zwei identischen Seiten. Meisterweberinnen fertigen die historischen geometrischen Ornamente über Wochen hinweg ganz ohne Vorlage.',
        primaryLinkLabel: 'Pirot-Kelim-Werkstatt entdecken',
      },
      ru: {
        productName: 'Пиротский килим',
        originPlace: 'Пирот',
        originRegionLabel: 'Южная Сербия',
        editorialLead:
          'Двусторонние безворсовые шерстяные ковры ручного ткачества на вертикальных станках со старинным геометрическим орнаментом.',
        editorialStory:
          'Сотканные вручную на вертикальных деревянных станках в Пироте у подножия Стара-Планины, подлинные пиротские килимы выполняются из местной овечьей шерсти и имеют две совершенно одинаковые стороны. Мастерицы ткут традиционные геометрические узоры по памяти, передавая ремесло из поколения в поколение.',
        primaryLinkLabel: 'Открыть мастерскую пиротского килима',
      },
      zh: {
        productName: '皮罗特基里姆手工毯',
        originPlace: '皮罗特',
        originRegionLabel: '塞尔维亚南部',
        editorialLead: '在立式木织机上手工平织而成的双面羊毛挂毯，承载数百年几何纹样传统。',
        editorialStory:
          '在老山山麓的皮罗特，匠人以当地绵羊毛在立式木织机上纯手工编织皮罗特基里姆（Pirotski ćilim）。织物正反两面纹样完全一致且无背衬，织娘凭借世代相传的记忆织出传统几何图案，一件中型作品往往需要数周乃至数月完成。',
        primaryLinkLabel: '探索皮罗特手工织毯工坊',
      },
    },
  },
  {
    id: 'mis-homolje-honey',
    productName: 'Homolje mountain honey',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Homolje',
    originRegionId: 'east_serbia',
    originRegionLabel: 'East Serbia',
    editorialLead:
      'Raw meadow, acacia, and lime honey gathered from the unspoiled karst valleys of Homolje.',
    editorialStory:
      'Protected by geographical origin in eastern Serbia, Homolje honey comes from sparsely populated mountain meadows, limestone valleys, and dense acacia and linden forests. Small family apiaries harvest unheated floral, acacia, and forest varieties whose aroma shifts noticeably with elevation and season — best tasted straight from the spoon or paired with aged sheep cheese.',
    heroImage: '/media/made-in-serbia/homolje_mountain_honey.jpg',
    heroAlt:
      'Pure golden Homolje mountain honey in an unlabelled glass jar beside a wooden honey dipper and raw honeycomb overlooking green Serbian hills',
    linkedRecommendationIds: ['107', '2', '46', 'F1-08', 'PKG-018', '19', '18', '20', 'F1-05', '83', '48', '28', 'F1-01', '16', '25', 'PKG-007', '53', '93', '160'],
    primaryLinkedRecommendationId: '107',
    regionalSignature: true,
    plannerStopDurationMins: 30,
    stockists: [],
    tastingSessions: [],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-honey-liquids',
        kind: 'airline_liquids',
        verifiedSource: 'Standard ICAO / EU & Serbian airport cabin liquid security rules (100 ml limit)',
        text: {
          en: 'Airport security classifies honey as a liquid/gel. Any jar larger than 100 ml must be packed well-cushioned inside checked luggage rather than cabin bags.',
          sr: 'Aerodromska kontrola svrstava med u tečnosti i gelove. Tegle veće od 100 ml moraju biti dobro zaštićene i spakovane u predati prtljag, a ne u ručni.',
          es: 'El control aeroportuario clasifica la miel como líquido o gel. Los tarros de más de 100 ml deben ir bien protegidos en el equipaje facturado.',
          de: 'Die Flughafensicherheit stuft Honig als Flüssigkeit/Gel ein. Gläser über 100 ml gehören gut gepolstert ins Aufgabegepäck und nicht ins Handgepäck.',
          ru: 'Служба авиабезопасности относит мёд к жидкостям и гелям. Банки объёмом свыше 100 мл необходимо надёжно упаковать в сдаваемый багаж.',
          zh: '机场安检将蜂蜜归类为液体/凝胶类物品。超过 100 毫升的蜂蜜玻璃罐须妥善防震包装并放入托运行李。',
        },
      },
      {
        id: 'tg-honey-eu-allowance',
        kind: 'handling',
        verifiedSource: 'Commission Delegated Regulation (EU) 2019/2122 (personal consignments — honey up to 2 kg)',
        text: {
          en: 'Unlike meat or dairy, EU customs rules (Regulation (EU) 2019/2122) allow travellers entering the EU from non-EU countries to carry up to 2 kg of honey per person for personal consumption.',
          sr: 'Za razliku od mesa i mlečnih proizvoda, propisi EU (Uredba (EU) 2019/2122) dozvoljavaju putnicima unos do 2 kg meda po osobi za ličnu upotrebu pri ulasku u EU.',
          es: 'A diferencia de la carne o los lácteos, el Reglamento (UE) 2019/2122 permite a los viajeros introducir hasta 2 kg de miel por persona para consumo personal en la UE.',
          de: 'Anders als bei Fleisch oder Milchprodukten erlaubt die EU-Verordnung (EU) 2019/2122 Reisenden die Mitnahme von bis zu 2 kg Honig pro Person für den Eigenbedarf in die EU.',
          ru: 'В отличие от мяса и молочных продуктов, Регламент ЕС (EU) 2019/2122 разрешает ввоз в ЕС до 2 кг мёда на человека для личного потребления.',
          zh: '与肉类及乳制品不同，根据欧盟法规（(EU) 2019/2122 号条例），旅客从非欧盟国家入境欧盟时每人可携带不超过 2 公斤的个人自用蜂蜜。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-06',
    translations: {
      en: {
        productName: 'Homolje mountain honey',
        originPlace: 'Homolje',
        originRegionLabel: 'East Serbia',
        editorialLead:
          'Raw meadow, acacia, and lime honey gathered from the unspoiled karst valleys of Homolje.',
        editorialStory:
          'Protected by geographical origin in eastern Serbia, Homolje honey comes from sparsely populated mountain meadows, limestone valleys, and dense acacia and linden forests. Small family apiaries harvest unheated floral, acacia, and forest varieties whose aroma shifts noticeably with elevation and season — best tasted straight from the spoon or paired with aged sheep cheese.',
        primaryLinkLabel: 'Explore Krupaj Spring & Homolje',
      },
      sr: {
        productName: 'Homoljski med',
        originPlace: 'Homolje',
        originRegionLabel: 'Istočna Srbija',
        editorialLead:
          'Prirodni livadski, bagremov i lipov med sa očuvanih planinskih pašnjaka i kraških dolina Homolja.',
        editorialStory:
          'Homoljski med sa zaštićenim geografskim poreklom potiče iz retko naseljenih planinskih livada i šuma bagrema i lipe u istočnoj Srbiji. Mali porodični pčelinjaci vrcaju sirovi cvetni, bagremov i šumski med čiji se miris menja sa nadmorskom visinom i godišnjim dobom.',
        primaryLinkLabel: 'Istraži Krupajsko vrelo i Homolje',
      },
      es: {
        productName: 'Miel de montaña de Homolje',
        originPlace: 'Homolje',
        originRegionLabel: 'Este de Serbia',
        editorialLead:
          'Miel cruda de pradera, acacia y tilo procedente de los valles kársticos vírgenes de Homolje.',
        editorialStory:
          'Con origen geográfico protegido en el este de Serbia, la miel de Homolje procede de praderas de montaña y bosques de acacia y tilo poco poblados. Pequeños colmenares familiares cosechan variedades florales, de acacia y de bosque sin calentar.',
        primaryLinkLabel: 'Explorar el manantial de Krupaj y Homolje',
      },
      de: {
        productName: 'Homolje-Berghonig',
        originPlace: 'Homolje',
        originRegionLabel: 'Ostserbien',
        editorialLead:
          'Naturbelassener Wiesen-, Akazien- und Lindenhonig aus den ursprünglichen Karsttälern des Homolje.',
        editorialStory:
          'Der geografisch geschützte Homolje-Honig aus Ostserbien stammt aus dünn besiedelten Bergwiesen sowie Akazien- und Lindenwäldern. Kleine Familienimkereien ernten unerhitzten Blüten-, Akazien- und Waldhonig, der pur oder zu gereiftem Schafskäse überzeugt.',
        primaryLinkLabel: 'Krupaj-Quelle & Homolje entdecken',
      },
      ru: {
        productName: 'Горный мёд Хомолье',
        originPlace: 'Хомолье',
        originRegionLabel: 'Восточная Сербия',
        editorialLead:
          'Натуральный луговой, акациевый и липовый мёд с нетронутых карстовых долин Хомолья.',
        editorialStory:
          'Мёд Хомолья с защищённым географическим происхождением собирают в малонаселённых горных лугах и лесах акации и липы на востоке Сербии. Небольшие семейные пасеки получают непастеризованный цветочный, акациевый и лесной мёд с насыщенным сезонным ароматом.',
        primaryLinkLabel: 'Открыть источник Крупай и Хомолье',
      },
      zh: {
        productName: '霍莫列山地蜂蜜',
        originPlace: '霍莫列',
        originRegionLabel: '塞尔维亚东部',
        editorialLead: '采自塞尔维亚东部霍莫列纯净喀斯特山谷与刺槐林的原生态山地蜂蜜。',
        editorialStory:
          '享有地理标志保护的霍莫列蜂蜜产自塞尔维亚东部人烟稀少的山地草甸与刺槐、椴树林区。当地小型家庭蜂场采收未经高温加工的百花蜜、刺槐蜜与森林蜜，风味随海拔与季节变化，宜直接品尝或搭配陈年羊奶酪。',
        primaryLinkLabel: '探索克鲁帕伊泉与霍莫列',
      },
    },
  },
];
