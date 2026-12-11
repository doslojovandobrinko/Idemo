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
 * Canonical Made in Croatia ("Stvoreno u Hrvatskoj") baseline editorial entries.
 *
 * Editorial & governance accuracy rules:
 * - Only verified Croatian geographic, EU PDO/PGI, UNESCO, and regulatory facts are published.
 * - Named makers remain blank until explicitly confirmed in IDEMO Studio.
 * - Unconfirmed supplier sessions, stockists, and delivery offers are clearly flagged
 *   as `isPreviewFixture: true` or held as `status: 'draft'` in Studio.
 * - Customs & baggage guidance reflects Croatia’s EU / Schengen status and standard ICAO liquid rules.
 * - Zero Serbia/Montenegro/Belgrade/RSD/HRK/Kuna references anywhere.
 */
export const DEFAULT_MADE_IN_CROATIA_PRODUCERS: MadeInSerbiaProducer[] = [
  {
    id: 'mic-pag-cheese',
    countryId: 'croatia',
    productName: 'Pag Island Paški Sir (PDO)',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Kolan & Island of Pag',
    originRegionId: 'zadar_plitvice',
    originRegionLabel: 'Zadar, Plitvice & Northern Dalmatia',
    editorialLead:
      'EU Protected Designation of Origin sheep cheese shaped by Pag’s salt-laden bura wind and wild coastal sage.',
    editorialStory:
      'On the stark white karst pastures of the Island of Pag, small native Paška ovca sheep graze on wild sage, immortelle, and rosemary dusted with Adriatic sea salt carried by winter bura gales. Aged wheels of Paški sir develop a crystalline, richly aromatic texture prized across Croatia — traditionally served with figs, olives, and a glass of Dalmatian red wine.',
    heroImage: '/media/made-in-croatia/pag_paski_sir.jpg',
    heroAlt:
      'Aged golden wedges and an intact wheel of Croatian Paski sir sheep cheese resting on an olive-wood board with wild sage, figs, and sea salt over sunlit Pag limestone',
    linkedRecommendationIds: ['hr-zadar-05', 'hr-zadar-02', 'hr-zadar-04', 'hr-zadar-01'],
    primaryLinkedRecommendationId: 'hr-zadar-05',
    regionalSignature: true,
    plannerStopDurationMins: 40,
    stockists: [
      {
        id: 'stk-hr-pag-dairy-preview',
        venueName: 'Kolan Family Cheese Dairy & Tasting Counter (Preview)',
        venueType: 'tasting_room',
        city: 'Kolan, Island of Pag',
        address: 'Kolan sheep-dairy road (specific family dairy confirmed in Studio)',
        fulfilmentPartnerName: 'Pag Island family cheese dairy (confirmation pending)',
        hours: 'Year-round indoor dairy tastings & vacuum-packed wheels',
        notes: 'Producer origin on the Island of Pag. EU PDO certification mark verified on authentic wheels.',
        lastVerifiedAt: '2026-12-10',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [
      {
        id: 'ses-hr-pag-cheese-preview-1',
        date: offsetIsoDate(6),
        localTime: '11:30',
        timezone: 'Europe/Zagreb',
        venueName: 'Kolan Island Cheese Cellar (Preview)',
        venueCity: 'Kolan, Island of Pag',
        venueAddress: 'Kolan, Zadar County, Croatia',
        hostName: 'Family cheesemaker host (to be confirmed)',
        fulfilmentPartnerName: 'Pag Cheese Dairy Host (Preview fixture)',
        languages: ['English', 'Croatian'],
        priceDisplay: 'Confirmed directly with host',
        inclusions: 'Guided vertical tasting of young (6-month) and mature (12+ month) Paški sir PDO with Pag honey and olives',
        inclusionsTranslations: {
          en: 'Guided tasting of 6-month and mature 12+ month Paški sir PDO with Pag sage honey and olives',
          sr: 'Vođeno kušanje mladog i zrelog Paškog sira ZOI uz paški med od kadulje i masline',
          es: 'Cata guiada de Paški sir DOP joven y curado con miel de salvia de Pag y aceitunas',
          de: 'Geführte Verkostung von jungem und gereiftem Paški Sir g.U. mit Salbeihonig von Pag und Oliven',
          ru: 'Дегустация молодого и выдержанного Пажского сыра PDO с шалфейным мёдом и оливками',
          zh: '品鉴帕格岛 6 个月及 12 个月以上陈酿 PDO 绵羊奶酪，搭配鼠尾草蜂蜜与橄榄',
        },
        requestDeadline: `${offsetIsoDate(5)}T18:00`,
        minGuests: 2,
        maxGuests: 10,
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-hr-pag-cheese-customs',
        kind: 'customs_prohibition',
        verifiedSource: 'EU single-market personal baggage rules & non-EU (US/UK/AU/CA) hard-cheese import guidance',
        text: {
          en: 'Croatia is an EU member state, so travelers flying within the EU may carry vacuum-sealed Paški sir in luggage. Travelers returning to non-EU countries (such as Australia, Canada, or the US) should check destination dairy rules and request factory vacuum-sealing.',
          sr: 'Hrvatska je članica EU-a pa putnici unutar EU-a mogu ponijeti vakuumirani Paški sir u prtljagu. Za letove izvan EU-a provjerite carinska pravila odredišne zemlje za tvrde sireve.',
          es: 'Croacia pertenece a la UE, por lo que dentro de la UE puede llevar Paški sir envasado al vacío. Para destinos fuera de la UE, consulte las normas locales sobre lácteos.',
          de: 'Kroatien ist EU-Mitglied – innerhalb der EU darf vakuumverpackter Paški Sir im Gepäck mitgeführt werden. Bei Reisen außerhalb der EU bitte die jeweiligen Einfuhrregeln für Käse prüfen.',
          ru: 'Хорватия входит в ЕС, поэтому при перелётах внутри ЕС вакуумный Пажский сыр можно везти в багаже. Для стран вне ЕС проверьте местные правила ввоза сыров.',
          zh: '克罗地亚为欧盟成员国，欧盟境内航班可随行李携带真空包装的帕格奶酪；前往欧盟以外国家请提前查询当地硬质奶酪入境规定。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-10',
    translations: {
      en: {
        productName: 'Pag Island Paški Sir (PDO)',
        originPlace: 'Kolan & Island of Pag',
        originRegionLabel: 'Zadar, Plitvice & Northern Dalmatia',
        editorialLead:
          'EU Protected Designation of Origin sheep cheese shaped by Pag’s salt-laden bura wind and wild coastal sage.',
        editorialStory:
          'On the stark white karst pastures of the Island of Pag, small native Paška ovca sheep graze on wild sage, immortelle, and rosemary dusted with Adriatic sea salt carried by winter bura gales. Aged wheels of Paški sir develop a crystalline, richly aromatic texture prized across Croatia — traditionally served with figs, olives, and a glass of Dalmatian red wine.',
        primaryLinkLabel: 'Explore Pag Island Cheese & Salt Flats',
      },
      sr: {
        productName: 'Paški sir (ZOI)',
        originPlace: 'Kolan i otok Pag',
        originRegionLabel: 'Zadar, Plitvice i sjeverna Dalmacija',
        editorialLead:
          'Zaštićeni ovčji sir s oznakom izvornosti, oblikovan paškom burom, morskom soli i samoniklom kaduljom.',
        editorialStory:
          'Na bijelom kršu otoka Paga autohtone paške ovce pasu ljekovitu kadulju i smilje posuto morskom soli koju donosi zimska bura. Zreli kolutovi Paškog sira prepoznatljivi su po kristalnoj strukturi i bogatoj aromi.',
        primaryLinkLabel: 'Istraži otok Pag i sirane',
      },
      es: {
        productName: 'Queso Paški Sir de Pag (DOP)',
        originPlace: 'Kolan e Isla de Pag',
        originRegionLabel: 'Zadar, Plitvice y Dalmacia Norte',
        editorialLead:
          'Queso de oveja con Denominación de Origen Protegida de la UE, marcado por el viento bura y la salvia silvestre.',
        editorialStory:
          'En los pastos kársticos de la isla de Pag, las ovejas autóctonas pastan salvia e inmortelle cubiertas de sal marina por el viento bura. Curado durante meses, el Paški sir ofrece una textura cristalina y aromática.',
        primaryLinkLabel: 'Explorar la Isla de Pag',
      },
      de: {
        productName: 'Paški Sir von der Insel Pag (g.U.)',
        originPlace: 'Kolan & Insel Pag',
        originRegionLabel: 'Zadar, Plitvice & Norddalmatien',
        editorialLead:
          'EU-geschützter Schafskäse, geprägt vom salzigen Bura-Wind und wildem Küstensalbei der Insel Pag.',
        editorialStory:
          'Auf den kargen Kalksteinweiden der Insel Pag weiden heimische Schafe auf wildem Salbei und Strohblumen, bestäubt von Adria-Meersalz. Gereifter Paški Sir besticht durch seine kristalline Textur und feine Würze.',
        primaryLinkLabel: 'Insel Pag entdecken',
      },
      ru: {
        productName: 'Пажский сыр с острова Паг (PDO)',
        originPlace: 'Колан и остров Паг',
        originRegionLabel: 'Задар, Плитвицы и Северная Далмация',
        editorialLead:
          'Овечий сыр с защищённым происхождением ЕС, созданный ветром бура, морской солью и диким шалфеем.',
        editorialStory:
          'На белых карстовых пастбищах острова Паг местные овцы пасутся на диком шалфее и бессмертнике, покрытом морской солью. Выдержанный Пажский сыр славится плотной кристальной текстурой и насыщенным ароматом.',
        primaryLinkLabel: 'Открыть остров Паг',
      },
      zh: {
        productName: '帕格岛帕什基绵羊奶酪（EU PDO）',
        originPlace: '科兰与帕格岛',
        originRegionLabel: '扎达尔、十六湖与北达尔马提亚',
        editorialLead:
          '欧盟原产地保护绵羊奶酪，风味源于帕格岛裹挟海盐的布拉季风与野生鼠尾草牧场。',
        editorialStory:
          '在帕格岛苍白的喀斯特石坡上，本土绵羊啃食着沾染亚得里亚海盐分的野生鼠尾草与蜡菊。经数月窖藏熟成的帕什基奶酪质地酥脆、晶体细密、香气浓郁，是克罗地亚最具代表性的风土奶酪。',
        primaryLinkLabel: '探索帕格岛奶酪与盐田',
      },
    },
  },
  {
    id: 'mic-istria-truffle-oil',
    countryId: 'croatia',
    productName: 'Istrian White Truffle & Extra-Virgin Olive Oil (PDO)',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Motovun, Buzet & Vodnjan',
    originRegionId: 'istria_rovinj',
    originRegionLabel: 'Istria, Rovinj & Pula',
    editorialLead:
      'Autumn white truffles from the oak forests of the Mirna valley paired with award-winning cold-pressed Istrian olive oil.',
    editorialStory:
      'Beneath the hilltop towns of Motovun and Buzet, damp oak woods shelter Croatia’s prized Istrian white truffle (Tuber magnatum pico), foraged each autumn with trained dogs. Across the sunlit red-earth hills toward Vodnjan and Rovinj, native Buža and Istarska Bjelica groves yield vibrant, intensely peppery EU PDO Istra extra-virgin olive oil.',
    heroImage: '/media/made-in-croatia/istria_truffle_olive.jpg',
    heroAlt:
      'Freshly foraged Istrian white truffles on natural linen beside vibrant emerald-gold Istrian extra-virgin olive oil, green olives, and rustic country bread inside a Motovun stone konoba',
    linkedRecommendationIds: ['hr-istria-03', 'hr-istria-04', 'hr-istria-01', 'hr-istria-05'],
    primaryLinkedRecommendationId: 'hr-istria-03',
    regionalSignature: true,
    plannerStopDurationMins: 45,
    stockists: [
      {
        id: 'stk-hr-istria-oil-preview',
        venueName: 'Motovun & Vodnjan Tasting House (Preview)',
        venueType: 'tasting_room',
        city: 'Motovun & Vodnjan, Istria',
        address: 'Istrian olive oil & truffle road (specific family mill confirmed in Studio)',
        fulfilmentPartnerName: 'Istrian family olive mill & truffle host (confirmation pending)',
        hours: 'Year-round olive oil tastings; peak white truffle season Oct–Dec',
        notes: 'Producer origin in central & southern Istria. Fresh olive oil harvest begins in late October.',
        lastVerifiedAt: '2026-12-10',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [
      {
        id: 'ses-hr-istria-truffle-preview-1',
        date: offsetIsoDate(7),
        localTime: '12:30',
        timezone: 'Europe/Zagreb',
        venueName: 'Motovun Valley Tasting Table (Preview)',
        venueCity: 'Motovun, Istria',
        venueAddress: 'Mirna Valley & Motovun Hills, Croatia',
        hostName: 'Istrian truffle & olive oil host (to be confirmed)',
        fulfilmentPartnerName: 'Istria Olive & Truffle Host (Preview fixture)',
        languages: ['English', 'Croatian', 'Italian'],
        priceDisplay: 'Confirmed directly with host',
        inclusions: 'Guided tasting of single-cultivar Istrian PDO olive oils paired with seasonal truffle specialties and Malvazija',
        inclusionsTranslations: {
          en: 'Guided tasting of single-cultivar Istrian PDO olive oils paired with seasonal truffle dishes and Malvazija',
          sr: 'Vođeno kušanje monosortnih istarskih maslinovih ulja ZOI uz sezonske delicije s tartufima i Malvaziju',
          es: 'Cata guiada de aceites de oliva DOP de Istria con especialidades de trufa de temporada y Malvazija',
          de: 'Geführte Verkostung sortenreiner istrischer g.U.-Olivenöle mit saisonalen Trüffel-Spezialitäten und Malvazija',
          ru: 'Дегустация моносортовых истрийских оливковых масел PDO с сезонными блюдами из трюфеля и Мальвазией',
          zh: '品鉴伊斯特拉单一品种 EU PDO 特级初榨橄榄油、时令松露小食与马尔瓦齐亚白葡萄酒',
        },
        requestDeadline: `${offsetIsoDate(6)}T18:00`,
        minGuests: 2,
        maxGuests: 8,
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-hr-olive-liquids',
        kind: 'airline_liquids',
        verifiedSource: 'Standard ICAO / EU airport cabin liquid security rules (100 ml limit)',
        text: {
          en: 'Olive oil and truffle oil count as liquids at airport security (100 ml cabin limit). Pack 250 ml–750 ml dark glass bottles or tins padded inside checked baggage.',
          sr: 'Maslinovo ulje i ulja s tartufima ubrajaju se u tekućine (ograničenje 100 ml u ručnoj prtljazi). Boce od 250–750 ml spakirajte u predanu prtljagu.',
          es: 'El aceite de oliva se considera líquido en seguridad aeroportuaria (límite de 100 ml en cabina). Empaque botellas de 250–750 ml en el equipaje facturado.',
          de: 'Olivenöl zählt als Flüssigkeit im Handgepäck (100-ml-Grenze). Verpacken Sie Flaschen (250–750 ml) gut gepolstert im Aufgabegepäck.',
          ru: 'Оливковое и трюфельное масло относятся к жидкостям (лимит 100 мл в ручной клади). Бутылки 250–750 мл везите в сдаваемом багаже.',
          zh: '橄榄油及松露油均属航空液态物品（随身限 100 毫升）。250–750 毫升深色玻璃瓶请妥善包裹后办理托运。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-10',
    translations: {
      en: {
        productName: 'Istrian White Truffle & Extra-Virgin Olive Oil (PDO)',
        originPlace: 'Motovun, Buzet & Vodnjan',
        originRegionLabel: 'Istria, Rovinj & Pula',
        editorialLead:
          'Autumn white truffles from the oak forests of the Mirna valley paired with award-winning cold-pressed Istrian olive oil.',
        editorialStory:
          'Beneath the hilltop towns of Motovun and Buzet, damp oak woods shelter Croatia’s prized Istrian white truffle (Tuber magnatum pico), foraged each autumn with trained dogs. Across the sunlit red-earth hills toward Vodnjan and Rovinj, native Buža and Istarska Bjelica groves yield vibrant, intensely peppery EU PDO Istra extra-virgin olive oil.',
        primaryLinkLabel: 'Explore Motovun Forest & Istrian Hills',
      },
      sr: {
        productName: 'Istarski bijeli tartuf i ekstra djevičansko maslinovo ulje (ZOI)',
        originPlace: 'Motovun, Buzet i Vodnjan',
        originRegionLabel: 'Istra, Rovinj i Pula',
        editorialLead:
          'Jesenski bijeli tartufi iz hrastovih šuma doline Mirne uz nagrađivana hladno prešana istarska maslinova ulja.',
        editorialStory:
          'Podno Motovuna i Buzeta vlažne hrastove šume čuvaju dragocjeni istarski bijeli tartuf, dok sunčani crvenkasti brežuljci prema Vodnjanu daju vrhunsko ekstra djevičansko ulje autohtonih sorti Buža i Istarska bjelica.',
        primaryLinkLabel: 'Istraži Motovun i istarske brežuljke',
      },
      es: {
        productName: 'Trufa Blanca y Aceite de Oliva Virgen Extra de Istria (DOP)',
        originPlace: 'Motovun, Buzet y Vodnjan',
        originRegionLabel: 'Istria, Rovinj y Pula',
        editorialLead:
          'Trufa blanca otoñal de los robledales del valle del Mirna junto al premiado aceite de oliva virgen extra de Istria.',
        editorialStory:
          'Bajo Motovun y Buzet crecen las preciadas trufas blancas de Istria, mientras que los olivares autóctonos de Buža e Istarska Bjelica producen un aceite virgen extra con DOP Istra de aromas verdes e intensos.',
        primaryLinkLabel: 'Explorar Motovun e Istria',
      },
      de: {
        productName: 'Istrischer Weißer Trüffel & Natives Olivenöl Extra (g.U.)',
        originPlace: 'Motovun, Buzet & Vodnjan',
        originRegionLabel: 'Istrien, Rovinj & Pula',
        editorialLead:
          'Herbstliche weiße Trüffel aus den Eichenwäldern des Mirna-Tals und preisgekröntes kaltgepresstes istrisches Olivenöl.',
        editorialStory:
          'Unterhalb von Motovun und Buzet gedeiht der kostbare istrische weiße Trüffel, während sonnige Haine rund um Vodnjan aus heimischen Sorten wie Buža und Istarska Bjelica pfeffriges Olivenöl extra mit EU-Siegel g.U. hervorbringen.',
        primaryLinkLabel: 'Motovun & Istrien entdecken',
      },
      ru: {
        productName: 'Истрийский белый трюфель и оливковое масло Extra Virgin (PDO)',
        originPlace: 'Мотовун, Бузет и Воднян',
        originRegionLabel: 'Истрия, Ровинь и Пула',
        editorialLead:
          'Осенние белые трюфели дубовых лесов долины Мирны и титулованное оливковое масло холодного отжима Истрии.',
        editorialStory:
          'В дубовых рощах под Мотовуном и Бузетом осенью собирают редкий белый трюфель, а из местных сортов оливок Бужа и Истарска Бьелица получают яркое перечное масло категории EU PDO.',
        primaryLinkLabel: 'Открыть Мотовун и Истрию',
      },
      zh: {
        productName: '伊斯特拉白松露与特级初榨橄榄油（EU PDO）',
        originPlace: '莫托文、布泽特与沃德年',
        originRegionLabel: '伊斯特拉、罗维尼与普拉',
        editorialLead:
          '米尔纳河谷橡木林秋季珍稀白松露，邂逅屡获国际金奖的冷榨伊斯特拉特级初榨橄榄油。',
        editorialStory:
          '在莫托文与布泽特山城脚下的湿润橡木林中，每年秋季由猎犬寻获珍贵的伊斯特拉白松露；而向阳红土山坡上的本土橄榄品种则冷榨出翠绿辛香的欧盟 PDO 特级初榨橄榄油。',
        primaryLinkLabel: '探索莫托文森林与伊斯特拉山城',
      },
    },
  },
  {
    id: 'mic-peljesac-dingac',
    countryId: 'croatia',
    productName: 'Pelješac Dingač Plavac Mali Wine (PDO)',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Potomje & Dingač, Pelješac',
    originRegionId: 'dubrovnik_south',
    originRegionLabel: 'Dubrovnik & Southern Dalmatia',
    editorialLead:
      'Croatia’s first protected wine appellation (1961): hand-tended Plavac Mali vines cascading down 45° coastal cliffs above the Adriatic.',
    editorialStory:
      'Accessible through a narrow stone tunnel carved straight through the Pelješac ridge, the sun-drenched Dingač slopes receive triple solar reflection — direct sun, glowing white limestone, and shimmering Adriatic water. Harvested entirely by hand, Dingač Plavac Mali yields velvety, full-bodied garnet reds layered with dark fig, carob, and Mediterranean herbs.',
    heroImage: '/media/made-in-croatia/peljesac_dingac_wine.jpg',
    heroAlt:
      'Crystal glass of deep garnet Peljesac Dingac Plavac Mali red wine on a weathered oak barrel beside dark grapes inside a stone cellar framing sunlit Adriatic coastal vineyards',
    linkedRecommendationIds: ['hr-dubrovnik-04', 'hr-dubrovnik-03', 'hr-dubrovnik-05', 'hr-dubrovnik-01'],
    primaryLinkedRecommendationId: 'hr-dubrovnik-04',
    regionalSignature: true,
    plannerStopDurationMins: 45,
    stockists: [
      {
        id: 'stk-hr-dingac-cellar-preview',
        venueName: 'Potomje & Dingač Family Stone Cellars (Preview)',
        venueType: 'cellar',
        city: 'Potomje, Pelješac Peninsula',
        address: 'Pelješac wine road (specific family winery confirmed in Studio)',
        fulfilmentPartnerName: 'Pelješac family winery (confirmation pending)',
        hours: 'Year-round indoor stone cellar tastings by appointment',
        notes: 'Producer origin on the Pelješac Peninsula (approx. 1h 15m scenic drive northwest of Dubrovnik).',
        lastVerifiedAt: '2026-12-10',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [
      {
        id: 'ses-hr-dingac-preview-1',
        date: offsetIsoDate(8),
        localTime: '16:30',
        timezone: 'Europe/Zagreb',
        venueName: 'Potomje Stone Wine Cellar (Preview)',
        venueCity: 'Potomje, Pelješac',
        venueAddress: 'Dingač Tunnel Road, Pelješac, Croatia',
        hostName: 'Family winemaker host (to be confirmed)',
        fulfilmentPartnerName: 'Pelješac Cellar Host (Preview fixture)',
        languages: ['English', 'Croatian'],
        priceDisplay: 'Confirmed directly with host',
        inclusions: 'Guided cellar tasting of single-slope Dingač, Postup & Pošip wines with Dalmatian olives and cheese',
        inclusionsTranslations: {
          en: 'Guided cellar tasting of single-slope Dingač, Postup & Pošip wines with Dalmatian olives and cheese',
          sr: 'Vođeno kušanje vrhunskog Dingača, Postupa i Pošipa u kamenom podrumu uz dalmatinske masline i sir',
          es: 'Cata en bodega de vinos Dingač, Postup y Pošip con aceitunas y queso dálmata',
          de: 'Geführte Kellerverkostung von Dingač, Postup & Pošip mit dalmatinischen Oliven und Käse',
          ru: 'Погребная дегустация вин Дингач, Поступ и Пошип с далматинскими оливками и сыром',
          zh: '石窖品鉴单一坡地丁加奇、波斯图普干红与波希普干白葡萄酒，佐以达尔马提亚橄榄与奶酪',
        },
        requestDeadline: `${offsetIsoDate(7)}T18:00`,
        minGuests: 2,
        maxGuests: 8,
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-hr-dingac-liquids',
        kind: 'airline_liquids',
        verifiedSource: 'Standard ICAO / EU airport cabin liquid security rules (100 ml limit)',
        text: {
          en: 'Airport security limits liquids in cabin baggage to 100 ml containers. Pack full-size Dingač bottles (750 ml) securely padded inside checked luggage unless bought post-security.',
          sr: 'Zračna sigurnost ograničava tekućine u ručnoj prtljazi na 100 ml. Cijele boce Dingača (750 ml) dobro zaštitite u predanoj prtljazi.',
          es: 'La seguridad aeroportuaria limita los líquidos en cabina a 100 ml. Empaque las botellas de Dingač (750 ml) protegidas en el equipaje facturado.',
          de: 'Flughafensicherheitsregeln begrenzen Flüssigkeiten im Handgepäck auf 100 ml. Verpacken Sie ganze Dingač-Flaschen (750 ml) sicher im Aufgabegepäck.',
          ru: 'Правила авиабезопасности ограничивают жидкости в ручной клади до 100 мл. Полные бутылки Дингача (750 мл) перевозите в сдаваемом багаже.',
          zh: '机场安检规定随身液态物品单瓶不超过 100 毫升。整瓶丁加奇红酒（750 毫升）请加厚防震包裹后办理托运。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-10',
    translations: {
      en: {
        productName: 'Pelješac Dingač Plavac Mali Wine (PDO)',
        originPlace: 'Potomje & Dingač, Pelješac',
        originRegionLabel: 'Dubrovnik & Southern Dalmatia',
        editorialLead:
          'Croatia’s first protected wine appellation (1961): hand-tended Plavac Mali vines cascading down 45° coastal cliffs above the Adriatic.',
        editorialStory:
          'Accessible through a narrow stone tunnel carved straight through the Pelješac ridge, the sun-drenched Dingač slopes receive triple solar reflection — direct sun, glowing white limestone, and shimmering Adriatic water. Harvested entirely by hand, Dingač Plavac Mali yields velvety, full-bodied garnet reds layered with dark fig, carob, and Mediterranean herbs.',
        primaryLinkLabel: 'Explore Pelješac Dingač Cellars',
      },
      sr: {
        productName: 'Pelješki Dingač — Plavac mali (ZOI)',
        originPlace: 'Potomje i Dingač, Pelješac',
        originRegionLabel: 'Dubrovnik i južna Dalmacija',
        editorialLead:
          'Prvo hrvatsko vino sa zaštićenim podrijetlom (1961.): ručno obrađivani vinogradi Plavca malog na strmim padinama iznad mora.',
        editorialStory:
          'Iza kamenog tunela Dingač spuštaju se osunčane padine s trostrukom insolacijom — sunca, bijelog kamena i odsjaja Jadrana. Ručno ubrani Plavac mali daje snažna, baršunasta crna vina s notama suhe smokve i rogača.',
        primaryLinkLabel: 'Istraži podrume Dingača na Pelješcu',
      },
      es: {
        productName: 'Vino Dingač Plavac Mali de Pelješac (DOP)',
        originPlace: 'Potomje y Dingač, Pelješac',
        originRegionLabel: 'Dubrovnik y Dalmacia Sur',
        editorialLead:
          'Primera denominación de vino protegida de Croacia (1961): cepas de Plavac Mali cultivadas a mano sobre acantilados frente al Adriático.',
        editorialStory:
          'Tras el túnel de piedra de Dingač, las empinadas laderas reciben triple reflejo solar del cielo, la caliza y el mar, dando tintos intensos de higo maduro, algarroba y hierbas mediterráneas.',
        primaryLinkLabel: 'Explorar bodegas de Pelješac',
      },
      de: {
        productName: 'Pelješac Dingač Plavac Mali Wein (g.U.)',
        originPlace: 'Potomje & Dingač, Pelješac',
        originRegionLabel: 'Dubrovnik & Süddalmatien',
        editorialLead:
          'Kroatiens erste geschützte Weinlage (1961): handgelesener Plavac Mali von steilen Kalksteinhängen direkt über der Adria.',
        editorialStory:
          'Durch den Steintunnel von Dingač erreichbar, genießen die sonnenverwöhnten Steillagen dreifache Sonneneinstrahlung von Himmel, Fels und Meer — für tiefgründige Rotweine mit Feigen- und Kräuternoten.',
        primaryLinkLabel: 'Weinkeller auf Pelješac entdecken',
      },
      ru: {
        productName: 'Вино Дингач Плавац Мали с Пелешаца (PDO)',
        originPlace: 'Потомье и Дингач, Пелешац',
        originRegionLabel: 'Дубровник и Южная Далмация',
        editorialLead:
          'Первое защищённое вино Хорватии (1961): лозы Плавац Мали на крутых прибрежных склонах над Адриатикой.',
        editorialStory:
          'За каменным туннелем Дингач крутые виноградники получают тройное отражение солнца от неба, известняка и моря, рождая бархатистые красные вина с оттенками инжира и средиземноморских трав.',
        primaryLinkLabel: 'Открыть погреба Пелешаца',
      },
      zh: {
        productName: '佩列沙茨丁加奇普拉瓦茨红酒（EU PDO）',
        originPlace: '波托姆耶与丁加奇，佩列沙茨',
        originRegionLabel: '杜布罗夫尼克与南达尔马提亚',
        editorialLead:
          '克罗地亚首个法定保护葡萄酒产区（1961年），45度临海峭壁上手工采摘的普拉瓦茨·马里干红。',
        editorialStory:
          '穿过佩列沙茨山脊石砌隧道，向阳峭壁上的丁加奇葡萄园享有阳光、白色石灰岩与亚得里亚海面三重反射光照，纯手工采收酿造出醇厚丝滑、带有无花果与地中海香草风味的干红佳酿。',
        primaryLinkLabel: '探索佩列沙茨丁加奇酒窖',
      },
    },
  },
  {
    id: 'mic-brac-stone',
    countryId: 'croatia',
    productName: 'Brač White Limestone Craft & Olive Oil (PDO)',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Pučišća & Škrip, Island of Brač',
    originRegionId: 'split_dalmatia',
    originRegionLabel: 'Split, Hvar & Central Dalmatia',
    editorialLead:
      'Hand-chiseled luminous white Brač stone from Pučišća’s historic masonry tradition alongside island Oblica olive oil.',
    editorialStory:
      'Quarried on the Island of Brač since Roman times — when it built Emperor Diocletian’s Palace in Split — radiant white Brač limestone is still shaped by hand with traditional forged chisels at Pučišća’s renowned Stonemasonry School. Just inland in the ancient village of Škrip, historic stone mills celebrate Brač’s native Oblica extra-virgin olive oil (EU PDO).',
    heroImage: '/media/made-in-croatia/brac_stone_craft.jpg',
    heroAlt:
      'Hand-carved luminous white Brac limestone rosette and vessel beside forged stonemason chisels and a wooden mallet inside a sunlit Dalmatian workshop in Pucisca',
    linkedRecommendationIds: ['hr-split-04', 'hr-split-01', 'hr-split-02', 'hr-split-03'],
    primaryLinkedRecommendationId: 'hr-split-04',
    regionalSignature: true,
    plannerStopDurationMins: 40,
    stockists: [
      {
        id: 'stk-hr-brac-stone-preview',
        venueName: 'Pučišća Stone Workshop & Škrip Olive Mill (Preview)',
        venueType: 'shop',
        city: 'Pučišća & Škrip, Island of Brač',
        address: 'Pučišća harbour & Škrip heritage village (verified atelier confirmed in Studio)',
        fulfilmentPartnerName: 'Brač island craft workshop (confirmation pending)',
        hours: 'Year-round indoor stonemasonry gallery & Škrip Olive Oil Museum',
        notes: 'Producer origin on the Island of Brač, easily reached by ferry from Split.',
        lastVerifiedAt: '2026-12-10',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-hr-brac-stone-handling',
        kind: 'handling',
        verifiedSource: 'Standard airline cabin & checked baggage weight/fragility guidelines for stone crafts',
        text: {
          en: 'Small carved Brač limestone keepsakes (mortars, candle holders, bookends) are non-liquid and cabin-friendly, though heavy — wrap in soft clothing and check your airline’s carry-on weight limit.',
          sr: 'Manji predmeti od bračkog kamena nemaju ograničenje za tekućine i mogu u ručnu prtljagu, ali su teži — zamotajte ih u meku odjeću i pripazite na dopuštenu težinu prtljage.',
          es: 'Las piezas pequeñas de piedra de Brač no tienen restricción de líquidos, pero pesan: envuélvalas bien y revise el límite de peso de su equipaje.',
          de: 'Kleine geschnitzte Objekte aus Brač-Stein sind flüssigkeitsfrei und handgepäcktauglich, jedoch schwer – gut polstern und das Gewichtslimit beachten.',
          ru: 'Небольшие изделия из брачского камня не содержат жидкостей, но довольно тяжелы — оберните их мягкой тканью и учтите лимит веса багажа.',
          zh: '布拉奇白石手工器皿不含液体、可随身携带，但自重较沉，建议用软衣物包裹并留意航空公司手提行李限重。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-10',
    translations: {
      en: {
        productName: 'Brač White Limestone Craft & Olive Oil (PDO)',
        originPlace: 'Pučišća & Škrip, Island of Brač',
        originRegionLabel: 'Split, Hvar & Central Dalmatia',
        editorialLead:
          'Hand-chiseled luminous white Brač stone from Pučišća’s historic masonry tradition alongside island Oblica olive oil.',
        editorialStory:
          'Quarried on the Island of Brač since Roman times — when it built Emperor Diocletian’s Palace in Split — radiant white Brač limestone is still shaped by hand with traditional forged chisels at Pučišća’s renowned Stonemasonry School. Just inland in the ancient village of Škrip, historic stone mills celebrate Brač’s native Oblica extra-virgin olive oil (EU PDO).',
        primaryLinkLabel: 'Explore Brač Stonemasonry & Škrip',
      },
      sr: {
        productName: 'Brački bijeli kamen i bračko maslinovo ulje (ZOI)',
        originPlace: 'Pučišća i Škrip, otok Brač',
        originRegionLabel: 'Split, Hvar i srednja Dalmacija',
        editorialLead:
          'Ručno klesani bijeli brački kamen iz stoljetne pučiške klesarske tradicije i zaštićeno bračko ulje sorte Oblica.',
        editorialStory:
          'Vađen na Braču još od antičkih vremena kada je gradio Dioklecijanovu palaču u Splitu, blistavi brački kamen i danas se ručno obrađuje u čuvenoj Klesarskoj školi u Pučišćima, nedaleko od starog muzeja maslinarstva u Škripu.',
        primaryLinkLabel: 'Istraži Pučišća i Škrip na Braču',
      },
      es: {
        productName: 'Piedra Blanca de Brač y Aceite de Oliva (DOP)',
        originPlace: 'Pučišća y Škrip, Isla de Brač',
        originRegionLabel: 'Split, Hvar y Dalmacia Central',
        editorialLead:
          'Piedra caliza blanca tallada a mano en la histórica escuela de cantería de Pučišća junto al aceite de oliva DOP de Brač.',
        editorialStory:
          'Extraída desde época romana para levantar el Palacio de Diocleciano en Split, la luminosa piedra de Brač sigue esculpiéndose a cincel en Pučišća, a pocos minutos de los molinos históricos de Škrip.',
        primaryLinkLabel: 'Explorar Pučišća y Škrip en Brač',
      },
      de: {
        productName: 'Weißer Brač-Kalkstein & Brač-Olivenöl (g.U.)',
        originPlace: 'Pučišća & Škrip, Insel Brač',
        originRegionLabel: 'Split, Hvar & Mitteldalmatien',
        editorialLead:
          'Handbehauener weißer Brač-Stein aus der Steinmetztradition von Pučišća und inseltypischem Oblica-Olivenöl.',
        editorialStory:
          'Seit römischer Zeit für den Diokletianpalast in Split abgebaut, wird der leuchtend weiße Brač-Kalkstein in der Steinmetzschule von Pučišća noch immer von Hand gemeißelt – unweit der historischen Ölmühle von Škrip.',
        primaryLinkLabel: 'Brač & Pučišća entdecken',
      },
      ru: {
        productName: 'Белый камень Брача и оливковое масло (PDO)',
        originPlace: 'Пучишча и Шкрип, остров Брач',
        originRegionLabel: 'Сплит, Хвар и Средняя Далмация',
        editorialLead:
          'Белый известняк ручной резки из знаменитой школы каменотёсов Пучишчи и островное оливковое масло Обрица.',
        editorialStory:
          'Сияющий белый камень Брача добывается со времён постройки дворца Диоклетиана в Сплите и по сей день обрабатывается вручную в Пучишче рядом со старинным музеем оливкового масла в Шкрипе.',
        primaryLinkLabel: 'Открыть Пучишчу и Шкрип',
      },
      zh: {
        productName: '布拉奇白石雕刻工艺与橄榄油（EU PDO）',
        originPlace: '普契什查与什克里普，布拉奇岛',
        originRegionLabel: '斯普利特、赫瓦尔与中达尔马提亚',
        editorialLead:
          '源自普契什查百年石雕学校的手工白石灰岩雕刻，以及布拉奇岛本土 Oblica 品种 PDO 橄榄油。',
        editorialStory:
          '自古罗马时期为戴克里先宫采石以来，洁白温润的布拉奇石灰岩至今仍在普契什查传统石雕学校以手工钢凿精雕细琢；不远处的古村什克里普则保留着悠久的岛屿橄榄榨油传统。',
        primaryLinkLabel: '探索布拉奇石雕学校与橄榄油博物馆',
      },
    },
  },
  {
    id: 'mic-pag-lace-licitar',
    countryId: 'croatia',
    productName: 'UNESCO Croatian Lace & Zagreb Licitar Heart',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Zagreb, Lepoglava & Pag',
    originRegionId: 'zagreb_continental',
    originRegionLabel: 'Zagreb & Continental Croatia',
    editorialLead:
      'Two UNESCO Intangible Cultural Heritage icons: hand-glazed crimson Licitar hearts and intricate Croatian needle & bobbin lace.',
    editorialStory:
      'Inscribed on UNESCO’s Representative List of the Intangible Cultural Heritage of Humanity, northern Croatia’s glazed crimson Licitar gingerbread hearts (medicarstvo) have been handcrafted by guild workshops in Zagreb, Samobor, and Varaždin since the 16th century as tokens of affection. Alongside them, Croatia’s UNESCO lacemaking traditions of Lepoglava, Pag, and Hvar represent centuries of patient geometric artistry.',
    heroImage: '/media/made-in-croatia/croatia_lace_licitar.jpg',
    heroAlt:
      'Intricate handmade ivory Croatian needlepoint lace draped on natural linen beside a traditional crimson glazed Zagreb Licitar heart decorated with white icing filigree',
    linkedRecommendationIds: ['hr-zagreb-01', 'hr-zagreb-05', 'hr-zagreb-02', 'hr-zagreb-04'],
    primaryLinkedRecommendationId: 'hr-zagreb-01',
    regionalSignature: true,
    plannerStopDurationMins: 35,
    stockists: [
      {
        id: 'stk-hr-zagreb-craft-preview',
        venueName: 'Zagreb Upper Town & Varaždin Heritage Craft Guild (Preview)',
        venueType: 'shop',
        city: 'Zagreb & Varaždin',
        address: 'Zagreb Upper Town & Radićeva Street (verified family guild confirmed in Studio)',
        fulfilmentPartnerName: 'Croatian heritage craft guild (confirmation pending)',
        hours: 'Year-round indoor craft atelier & museum shop',
        notes: 'Producer origin in Zagreb, Samobor, Lepoglava & Pag. Traditional Licitar hearts are decorative keepsakes.',
        lastVerifiedAt: '2026-12-10',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-hr-lace-licitar-handling',
        kind: 'handling',
        verifiedSource: 'Standard airline cabin baggage rules for textiles & decorative non-liquid craft keepsakes',
        text: {
          en: 'Lightweight, non-liquid, and cabin-baggage friendly. Keep handmade lace flat inside tissue paper and place glazed Licitar hearts in a small rigid box inside your carry-on so icing filigree stays pristine.',
          sr: 'Lagano, bez tekućina i idealno za ručnu prtljagu. Čipku čuvajte ravno u papiru, a licitarsko srce u čvrstoj kutijici u kabinskoj prtljazi kako bi ukrasi ostali netaknuti.',
          es: 'Ligero, sin líquidos y apto para cabina. Guarde el encaje plano en papel de seda y el corazón Licitar en una caja rígida pequeña.',
          de: 'Leicht, flüssigkeitsfrei und ideal fürs Handgepäck. Bewahren Sie Spitze flach in Seidenpapier und das Licitar-Herz in einer kleinen festen Schachtel auf.',
          ru: 'Лёгкое, без жидкостей и удобно для ручной клади. Храните кружево в тонкой бумаге, а сердце Лицитар — в небольшой жёсткой коробочке.',
          zh: '轻巧无液体，非常适合随身携带登机。手工蕾丝建议平放于软纸中，红心姜饼饰品放入硬质小盒以防糖霜纹饰压损。',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-10',
    translations: {
      en: {
        productName: 'UNESCO Croatian Lace & Zagreb Licitar Heart',
        originPlace: 'Zagreb, Lepoglava & Pag',
        originRegionLabel: 'Zagreb & Continental Croatia',
        editorialLead:
          'Two UNESCO Intangible Cultural Heritage icons: hand-glazed crimson Licitar hearts and intricate Croatian needle & bobbin lace.',
        editorialStory:
          'Inscribed on UNESCO’s Representative List of the Intangible Cultural Heritage of Humanity, northern Croatia’s glazed crimson Licitar gingerbread hearts (medicarstvo) have been handcrafted by guild workshops in Zagreb, Samobor, and Varaždin since the 16th century as tokens of affection. Alongside them, Croatia’s UNESCO lacemaking traditions of Lepoglava, Pag, and Hvar represent centuries of patient geometric artistry.',
        primaryLinkLabel: 'Explore Zagreb Upper Town & Craft Heritage',
      },
      sr: {
        productName: 'Hrvatsko čipkarstvo i zagrebačko licitarsko srce (UNESCO)',
        originPlace: 'Zagreb, Lepoglava i Pag',
        originRegionLabel: 'Zagreb i kontinentalna Hrvatska',
        editorialLead:
          'Dva bisera UNESCO-ove nematerijalne baštine: ručno ukrašeno crveno licitarsko srce i profinjena hrvatska čipka.',
        editorialStory:
          'Upisana na UNESCO-ov popis nematerijalne kulturne baštine, sjevernohrvatska medičarska tradicija izrade licitarskih srca njeguje se u Zagrebu, Samoboru i Varaždinu od 16. stoljeća, uz jedinstveno čipkarstvo Lepoglave, Paga i Hvara.',
        primaryLinkLabel: 'Istraži zagrebački Gornji grad',
      },
      es: {
        productName: 'Encaje Croata UNESCO y Corazón Licitar de Zagreb',
        originPlace: 'Zagreb, Lepoglava y Pag',
        originRegionLabel: 'Zagreb y Croacia Continental',
        editorialLead:
          'Dos iconos Patrimonio Inmaterial de la UNESCO: corazones Licitar esmaltados en rojo y encaje tradicional croata.',
        editorialStory:
          'Reconocidos por la UNESCO, los corazones artesanales Licitar se elaboran en Zagreb, Samobor y Varaždin desde el siglo XVI como símbolo de afecto, junto al exquisito arte del encaje de Lepoglava, Pag y Hvar.',
        primaryLinkLabel: 'Explorar la Ciudad Alta de Zagreb',
      },
      de: {
        productName: 'UNESCO-Kroatische Spitze & Zagreber Licitar-Herz',
        originPlace: 'Zagreb, Lepoglava & Pag',
        originRegionLabel: 'Zagreb & Kontinentalkroatien',
        editorialLead:
          'Zwei Ikonen des UNESCO-Kulturerbes: handverzierte rote Licitar-Herzen und kunstvolle kroatische Spitzenklöppelei.',
        editorialStory:
          'Die seit dem 16. Jahrhundert in Zagreb, Samobor und Varaždin gefertigten roten Licitar-Herzen sowie die Spitzenkunst aus Lepoglava, Pag und Hvar gehören zum immateriellen UNESCO-Kulturerbe Kroatiens.',
        primaryLinkLabel: 'Zagrebs Oberstadt entdecken',
      },
      ru: {
        productName: 'Хорватское кружево ЮНЕСКО и загребское сердце Лицитар',
        originPlace: 'Загреб, Лепоглава и Паг',
        originRegionLabel: 'Загреб и континентальная Хорватия',
        editorialLead:
          'Два шедевра нематериального наследия ЮНЕСКО: алые пряничные сердца Лицитар и тончайшее хорватское кружево.',
        editorialStory:
          'С XVI века мастера Загреба, Самобора и Вараждина вручную расписывают алые сердца Лицитар, а кружевоплетение Лепоглавы, Пага и Хвара бережно сохраняет многовековую геометрию нити.',
        primaryLinkLabel: 'Открыть Верхний город Загреба',
      },
      zh: {
        productName: '克罗地亚联合国非遗蕾丝与萨格勒布红心（Licitar）',
        originPlace: '萨格勒布、莱波格拉瓦与帕格',
        originRegionLabel: '萨格勒布与内陆克罗地亚',
        editorialLead:
          '两项联合国教科文组织非物质文化遗产瑰宝：手工朱红姜饼红心（Licitar）与精致克罗地亚手工蕾丝。',
        editorialStory:
          '自 16 世纪起，萨格勒布、萨莫博尔与瓦拉日丁的传统作坊便以手绘朱红釉面姜饼红心传递爱意；与此同时，莱波格拉瓦、帕格岛与赫瓦尔岛的手工蕾丝技艺凝聚了数百年匠心几何之美。',
        primaryLinkLabel: '探索萨格勒布上城与非遗工坊',
      },
    },
  },
];
