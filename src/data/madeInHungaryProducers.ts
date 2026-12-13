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
 * Canonical Made in Hungary ("Stvoreno u Mađarskoj") baseline editorial entries.
 *
 * Editorial & governance accuracy rules:
 * - Only verified Hungarian geographic, EU PDO/PGI, UNESCO, and Hungarikum facts are published.
 * - Named makers remain blank until explicitly confirmed in IDEMO Studio.
 * - Unconfirmed supplier sessions, stockists, and delivery offers are clearly flagged
 *   as `isPreviewFixture: true` or held as `status: 'draft'` in Studio.
 * - Customs & baggage guidance reflects Hungary’s EU / Schengen status and standard ICAO liquid rules.
 * - Zero Serbia/Montenegro/Croatia/Belgrade/Kotor/Dubrovnik/RSD references anywhere.
 */
export const DEFAULT_MADE_IN_HUNGARY_PRODUCERS: MadeInSerbiaProducer[] = [
  {
    id: 'mih-tokaji-aszu',
    countryId: 'hungary',
    productName: 'Tokaji Aszú Noble-Rot Wine (PDO)',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Tokaj & Mád Volcanic Slopes',
    originRegionId: 'tokaj_northeast',
    originRegionLabel: 'Tokaj & Zemplén Wine Country',
    editorialLead:
      'World-first classified wine region (1737) crafting amber Furmint Aszú in centuries-old volcanic tuff cellars.',
    editorialStory:
      'Where the Bodrog and Tisza rivers meet beneath Zemplén’s volcanic slopes, autumn river mists foster Botrytis cinerea ("noble rot") on late-harvested Furmint and Hárslevelű grapes. Hand-picked berry by berry and aged in narrow Gönc oak casks inside dark rhyolite-tuff cellars coated with Cladosporium cellare cellar mold, Tokaji Aszú balances electric volcanic acidity with honeyed apricot depth.',
    heroImage: '/media/made-in-hungary/tokaji_aszu_cellar.jpg',
    heroAlt:
      'Golden-amber Hungarian Tokaji Aszu dessert wine poured into a tulip tasting glass beside a traditional 500ml bottle and volcanic stone cellar cask in Tokaj',
    linkedRecommendationIds: ['hu-tokaj-01', 'hu-tokaj-04', 'hu-tokaj-05', 'hu-tokaj-02'],
    primaryLinkedRecommendationId: 'hu-tokaj-01',
    regionalSignature: true,
    plannerStopDurationMins: 45,
    stockists: [
      {
        id: 'stk-hu-tokaj-cellar-preview',
        venueName: 'Tokaj Historic Volcanic Cellar & Tasting Room (Preview)',
        venueType: 'cellar',
        city: 'Tokaj',
        address: 'Historic cellar row, Tokaj-Hegyalja (specific estate confirmed in Studio)',
        fulfilmentPartnerName: 'Tokaj family wine estate (confirmation pending)',
        hours: 'Year-round cool volcanic cellar tastings by reservation',
        notes: 'EU Protected Designation of Origin (Tokaj PDO). Look for official 500 ml bottle seal and Puttonyos designation.',
        lastVerifiedAt: '2026-12-11',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [
      {
        id: 'ses-hu-tokaji-preview-1',
        date: offsetIsoDate(6),
        localTime: '15:00',
        timezone: 'Europe/Budapest',
        venueName: 'Volcanic Tuff Cellar in Tokaj-Hegyalja (Preview)',
        venueCity: 'Tokaj',
        venueAddress: 'Tokaj-Hegyalja UNESCO Wine Region, Hungary',
        hostName: 'Family winemaker host (to be confirmed)',
        fulfilmentPartnerName: 'Tokaj Estate Cellar Host (Preview fixture)',
        languages: ['English', 'Hungarian'],
        priceDisplay: 'Confirmed directly with host',
        inclusions: 'Vertical tasting of dry single-vineyard Furmint, Szamorodni, and 5–6 Puttonyos Tokaji Aszú in historic tuff cellars',
        inclusionsTranslations: {
          en: 'Vertical tasting of dry single-vineyard Furmint, Szamorodni, and 5–6 Puttonyos Tokaji Aszú in historic tuff cellars',
          sr: 'Vertikalna degustacija suvog Furminta, Samorodnog i 5–6 Putonjos Tokajskog Asua u istorijskom podrumu od vulkanskog tufa',
          es: 'Cata vertical de Furmint seco, Szamorodni y Tokaji Aszú de 5–6 Puttonyos en bodega histórica de toba volcánica',
          de: 'Vertikalverkostung von trockenem Furmint, Szamorodni und 5–6 Puttonyos Tokaji Aszú im historischen Tuffsteinkeller',
          ru: 'Вертикальная дегустация сухого Фурминта, Самородни и Токайского Асу 5–6 путтоней в историческом туфовом погребе',
          zh: '在历史悠久的火山凝灰岩酒窖品鉴干型单园 Furmint、Szamorodni 及 5–6 筐托卡伊贵腐甜酒',
          hu: 'Vertikális kóstoló száraz dűlőszelektált Furmintból, Szamorodniból és 5–6 puttonyos Tokaji Aszúból történelmi tufapincében',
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
        id: 'tg-hu-tokaji-liquids',
        kind: 'liquids_carry_on',
        verifiedSource: 'EU & ICAO aviation security liquid regulations (100 ml cabin limit; checked baggage protective sleeves)',
        text: {
          en: 'Bottles over 100 ml (Tokaji Aszú is traditionally bottled in 500 ml) must travel in checked luggage using wine-bottle protectors, unless purchased after airport security. EU travelers face no intra-EU personal duty limit; non-EU visitors should verify home-country wine allowances.',
          sr: 'Boce preko 100 ml (Tokajski Asu je tradicionalno u boci od 500 ml) moraju u predati prtljag u zaštitnoj ambalaži. Putnici van EU treba da provere dozvoljenu količinu vina pri povratku.',
          es: 'Las botellas de más de 100 ml (el Tokaji Aszú viene en formato tradicional de 500 ml) deben viajar en equipaje facturado con funda protectora. Compruebe las franquicias aduaneras fuera de la UE.',
          de: 'Flaschen über 100 ml (Tokaji Aszú wird traditionell in 500 ml abgefüllt) gehören gut gepolstert ins Aufgabegepäck. Reisende außerhalb der EU sollten nationale Freimengen prüfen.',
          ru: 'Бутылки объёмом свыше 100 мл (Токайский Асу традиционно разливается в 500 мл) перевозятся в сдаваемом багаже в защитном чехле. Для стран вне ЕС проверьте норму провоза вина.',
          zh: '超过 100 毫升的瓶装酒（托卡伊 Aszú 传统规格为 500 毫升）须加装防震保护套放入托运行李；前往非欧盟国家请确认个人免税红酒额度。',
          hu: 'A 100 ml-nél nagyobb palackokat (a Tokaji Aszú hagyományosan 500 ml-es) védőtokban, feladott poggyászban szállítsa, kivéve, ha a repülőtéri biztonsági ellenőrzés után vásárolta. EU-n kívüli utazáskor ellenőrizze a célország vámszabályait.',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-11',
    translations: {
      en: {
        productName: 'Tokaji Aszú Noble-Rot Wine (PDO)',
        originPlace: 'Tokaj & Mád Volcanic Slopes',
        originRegionLabel: 'Tokaj & Zemplén Wine Country',
        editorialLead:
          'World-first classified wine region (1737) crafting amber Furmint Aszú in centuries-old volcanic tuff cellars.',
        editorialStory:
          'Where the Bodrog and Tisza rivers meet beneath Zemplén’s volcanic slopes, autumn river mists foster Botrytis cinerea ("noble rot") on late-harvested Furmint and Hárslevelű grapes. Hand-picked berry by berry and aged in narrow Gönc oak casks inside dark rhyolite-tuff cellars coated with Cladosporium cellare cellar mold, Tokaji Aszú balances electric volcanic acidity with honeyed apricot depth.',
        primaryLinkLabel: 'Explore Tokaj Historic Volcanic Cellars',
      },
      sr: {
        productName: 'Tokajski Asu — vino plemenite plesni (ZOI)',
        originPlace: 'Tokaj i vulkanske padine Mada',
        originRegionLabel: 'Tokaj i vinski Zemplen',
        editorialLead:
          'Prva klasifikovana vinska regija na svetu (1737), poznata po ćilibarnom Furmint Asuu iz podruma od vulkanskog tufa.',
        editorialStory:
          'Na sastavu reka Bodrog i Tise pod vulkanskim padinama Zemplena, jesenje magle stvaraju plemenitu plesan na kasno branim bobicama Furminta i Haršlevelija. Ručno brane bobica po bobica i odležavane u hrastovim buradima iz Genca u tamnim podrumima od tufa, daju vino izrazite svežine i raskošnih nota kajsije i meda.',
        primaryLinkLabel: 'Istraži istorijske podrume Tokaja',
      },
      es: {
        productName: 'Vino Tokaji Aszú de Podredumbre Noble (DOP)',
        originPlace: 'Tokaj y Laderas Volcánicas de Mád',
        originRegionLabel: 'Tokaj y Región Vinícola de Zemplén',
        editorialLead:
          'La primera región vinícola clasificada del mundo (1737), famosa por su Aszú ámbar envejecido en bodegas de toba volcánica.',
        editorialStory:
          'Donde confluyen los ríos Bodrog y Tisza bajo las laderas volcánicas de Zemplén, las brumas otoñales favorecen la botrytis noble en uvas Furmint y Hárslevelű. Vendimiadas baya a baya y criadas en barricas de roble Gönc en bodegas excavadas en toba, ofrecen un equilibrio extraordinario de acidez mineral y miel de albaricoque.',
        primaryLinkLabel: 'Explorar bodegas volcánicas de Tokaj',
      },
      de: {
        productName: 'Tokaji Aszú Edelsüßwein (g.U.)',
        originPlace: 'Tokaj & Vulkanhänge von Mád',
        originRegionLabel: 'Tokaj & Zemplén-Weinland',
        editorialLead:
          'Weltweit erste klassifizierte Weinregion (1737) – bernsteinfarbener Furmint Aszú aus jahrhundertealten Tuffsteinkellern.',
        editorialStory:
          'Am Zusammenfluss von Bodrog und Theiß begünstigen Herbstnebel die Edelfäule Botrytis cinerea auf spätreifen Furmint- und Hárslevelű-Trauben. Beere für Beere handverlesen und in Gönc-Eichenfässern in dunklen Rhyolith-Tuffkellern gereift, vereint Tokaji Aszú lebendige vulkanische Säure mit Honig- und Aprikosennoten.',
        primaryLinkLabel: 'Historische Weinkeller von Tokaj entdecken',
      },
      ru: {
        productName: 'Токайский Асу — вино благородной плесени (PDO)',
        originPlace: 'Токай и вулканические склоны Мада',
        originRegionLabel: 'Токай и винодельни Земплена',
        editorialLead:
          'Первый в мире классифицированный винный регион (1737) — янтарный Асу из вековых туфовых погребов.',
        editorialStory:
          'У слияния рек Бодрог и Тиса осенние туманы формируют благородную плесень на ягодах Фурминта и Харшлевелю. Собранные вручную по одной ягоде и выдержанные в дубовых бочках из Гёнца в тёмных погребах из вулканического туфа, вина Токай Асу соединяют живую кислотность с медово-абрикосовой глубиной.',
        primaryLinkLabel: 'Открыть исторические погреба Токая',
      },
      zh: {
        productName: '托卡伊贵腐甜酒 Tokaji Aszú（EU PDO）',
        originPlace: '托卡伊与马德火山坡',
        originRegionLabel: '托卡伊与泽姆普伦酒乡',
        editorialLead:
          '世界首个法定分级产区（1737年），在百年火山凝灰岩酒窖中陈酿的琥珀色贵腐佳酿。',
        editorialStory:
          '在泽姆普伦火山坡下的博德罗格河与蒂萨河交汇处，秋季晨雾为晚收的 Furmint 与 Hárslevelű 葡萄带来珍贵贵腐菌。逐粒手工采摘并置入火山岩洞的橡木桶中陈年，成就了兼具凛冽火山酸度与蜂蜜杏脯层次的传奇甜酒。',
        primaryLinkLabel: '探索托卡伊历史火山酒窖',
      },
      hu: {
        productName: 'Tokaji Aszú nemespenészes bor (OEM)',
        originPlace: 'Tokaj és Mád vulkáni dűlői',
        originRegionLabel: 'Tokaj és Zemplén borvidék',
        editorialLead:
          'A világ első klasszifikált borvidéke (1737), ahol évszázados vulkáni tufapincékben érlelődik az aranyszínű Furmint Aszú.',
        editorialStory:
          'A Bodrog és a Tisza találkozásánál, a zempléni vulkáni lejtők alatt az őszi folyóparti köd segíti a Botrytis cinerea („nemes penész”) kialakulását a késői szüretelésű Furmint és Hárslevelű szőlőn. Szemenként kézzel szüretelve, gönci tölgyfahordókban, nemespincés riolittufa pincékben érlelve a Tokaji Aszú élénk vulkáni savakkal és sárgabarackos-mézes mélységgel egyensúlyoz.',
        primaryLinkLabel: 'Tokaj történelmi vulkáni pincéinek felfedezése',
      },
    },
  },
  {
    id: 'mih-herend-zsolnay-porcelain',
    countryId: 'hungary',
    productName: 'Zsolnay Eosin & Herend Hand-Painted Porcelain',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Pécs Zsolnay Quarter & Transdanubia',
    originRegionId: 'pecs_villany',
    originRegionLabel: 'Pécs & Villány South',
    editorialLead:
      'Iridescent metallic-green Zsolnay eosin glaze and luminous Herend hand-painted porcelain—icons of Hungarian decorative art.',
    editorialStory:
      'Hungary’s porcelain legacy spans two distinct masterpieces: Pécs’s Zsolnay manufactory, celebrated since 1853 for iridescent eosin glazes and weatherproof pyrogranite roof tiles crowning Central Europe’s Art Nouveau landmarks, and Herend’s delicate hard-paste porcelain hand-painted with botanical motifs since 1826. Each studio piece carries an authentic underglaze manufactory stamp.',
    heroImage: '/media/made-in-hungary/zsolnay_herend_porcelain.jpg',
    heroAlt:
      'Iridescent emerald-gold Hungarian Zsolnay eosin ceramic vase beside a fine hand-painted porcelain teacup on warm limestone in sunlit atelier light',
    linkedRecommendationIds: ['hu-pecs-02', 'hu-pecs-01', 'hu-balaton-05', 'hu-budapest-01'],
    primaryLinkedRecommendationId: 'hu-pecs-02',
    regionalSignature: true,
    plannerStopDurationMins: 40,
    stockists: [
      {
        id: 'stk-hu-zsolnay-preview',
        venueName: 'Pécs Zsolnay Heritage Gallery & Porcelain Shop (Preview)',
        venueType: 'shop',
        city: 'Pécs',
        address: 'Zsolnay Cultural Quarter, Pécs (authorized showroom confirmed in Studio)',
        fulfilmentPartnerName: 'Pécs porcelain & ceramics showroom (confirmation pending)',
        hours: 'Tue–Sun gallery & boutique hours',
        notes: 'Check base for genuine manufactory backstamp and request foam-lined gift box for flight transport.',
        lastVerifiedAt: '2026-12-11',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-hu-porcelain-packing',
        kind: 'fragile_packing',
        verifiedSource: 'Airline cabin fragile-item guidance & EU VAT refund thresholds for non-EU residents',
        text: {
          en: 'Carry fine hand-painted porcelain or Zsolnay eosin pieces in padded cabin luggage rather than checked bags. Non-EU visitors may ask participating authorized boutiques for a Global Blue / Tax-Free form when spending above Hungary’s statutory VAT refund threshold.',
          sr: 'Ručno oslikani porcelan i Zsolnay eozin keramiku nosite dobro zaštićene u ručnom prtljagu. Posetioci van EU mogu zatražiti Tax-Free obrazac u ovlašćenim prodavnicama iznad zakonskog praga.',
          es: 'Lleve la porcelana pintada a mano y las piezas Zsolnay de eosina protegidas en el equipaje de mano. Los visitantes de fuera de la UE pueden solicitar formulario Tax-Free en boutiques adheridas.',
          de: 'Handbemaltes Porzellan und Zsolnay-Eosin-Stücke stets gut gepolstert im Handgepäck transportieren. Reisende außerhalb der EU können in teilnehmenden Boutiquen Tax-Free-Belege anfordern.',
          ru: 'Фарфор ручной росписи и керамику Жолнаи с эозиновой глазурью лучше перевозить в ручной клади в мягкой упаковке. Гости из стран вне ЕС могут оформить Tax-Free в официальных бутиках.',
          zh: '手绘瓷器与乔尔瑙伊虹彩釉瓷建议采用缓冲礼盒随身携带登机；非欧盟旅客在授权专柜消费满法定门槛可索取退税单。',
          hu: 'A kézzel festett porcelánt és a Zsolnay eozin darabokat párnázott díszdobozban, kézipoggyászban szállítsa. EU-n kívüli látogatók a törvényes értékhatár felett ÁFA-visszatérítési (Tax-Free) nyomtatványt kérhetnek a részt vevő szaküzletekben.',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-11',
    translations: {
      en: {
        productName: 'Zsolnay Eosin & Herend Hand-Painted Porcelain',
        originPlace: 'Pécs Zsolnay Quarter & Transdanubia',
        originRegionLabel: 'Pécs & Villány South',
        editorialLead:
          'Iridescent metallic-green Zsolnay eosin glaze and luminous Herend hand-painted porcelain—icons of Hungarian decorative art.',
        editorialStory:
          'Hungary’s porcelain legacy spans two distinct masterpieces: Pécs’s Zsolnay manufactory, celebrated since 1853 for iridescent eosin glazes and weatherproof pyrogranite roof tiles crowning Central Europe’s Art Nouveau landmarks, and Herend’s delicate hard-paste porcelain hand-painted with botanical motifs since 1826. Each studio piece carries an authentic underglaze manufactory stamp.',
        primaryLinkLabel: 'Explore Pécs Zsolnay Cultural Quarter',
      },
      sr: {
        productName: 'Zsolnay eozin keramika i Herend ručno oslikani porcelan',
        originPlace: 'Pečuj (Zsolnay kvart) i Zadunavlje',
        originRegionLabel: 'Pečuj i Vilanjski jug',
        editorialLead:
          'Prelivajuća zeleno-zlatna Zsolnay eozin glazura i delikatni ručno oslikani porcelan — simboli mađarske primenjene umetnosti.',
        editorialStory:
          'Mađarsko porcelansko nasleđe spaja dve slavne manufakture: pečujski Zsolnay, od 1853. čuven po eozin glazuri i pirogranitnim krovovima secesije, i Herend, čiji se fini porcelan od 1826. ručno oslikava botaničkim motivima. Svaki autentični komad nosi pečat manufakture.',
        primaryLinkLabel: 'Istraži Zsolnay kulturni kvart u Pečuju',
      },
      es: {
        productName: 'Cerámica Eosina Zsolnay y Porcelana Pintada de Herend',
        originPlace: 'Barrio Zsolnay de Pécs y Transdanubia',
        originRegionLabel: 'Pécs y Sur de Villány',
        editorialLead:
          'Esmalte metálico iridiscente Zsolnay y porcelana pintada a mano de Herend, iconos del arte decorativo húngaro.',
        editorialStory:
          'El legado cerámico de Hungría une dos hitos: la manufactura Zsolnay de Pécs, célebre desde 1853 por su esmalte eosina y tejas de pirogranito modernistas, y la delicada porcelana de Herend pintada a mano desde 1826.',
        primaryLinkLabel: 'Explorar el Barrio Cultural Zsolnay',
      },
      de: {
        productName: 'Zsolnay-Eosin & Handbemaltes Herend-Porzellan',
        originPlace: 'Zsolnay-Viertel Pécs & Transdanubien',
        originRegionLabel: 'Pécs & Villány-Süden',
        editorialLead:
          'Schimmernde metallische Zsolnay-Eosinglasur und feines handbemaltes Herend-Porzellan – Ikonen ungarischer Kunst.',
        editorialStory:
          'Ungarns Porzellantradition vereint zwei berühmte Manufakturen: Zsolnay in Pécs, seit 1853 für Eosinglasuren und Jugendstil-Pyrogranitdächer bekannt, sowie Herend, wo seit 1826 zartes Hartporzellan mit botanischen Dekoren von Hand bemalt wird.',
        primaryLinkLabel: 'Zsolnay-Kulturviertel in Pécs entdecken',
      },
      ru: {
        productName: 'Эозиновая керамика Жолнаи и фарфор Херенд',
        originPlace: 'Квартал Жолнаи в Пече и Задунавье',
        originRegionLabel: 'Печ и винный край Виллань',
        editorialLead:
          'Переливчатая эозиновая глазурь Жолнаи и тонкий фарфор Херенд ручной росписи — вершины венгерского искусства.',
        editorialStory:
          'Фарфоровое наследие Венгрии объединяет две легендарные мануфактуры: печскую Zsolnay (с 1853 года), прославленную эозином и черепицей стиля модерн, и Herend (с 1826 года) с изысканной ручной росписью.',
        primaryLinkLabel: 'Открыть культурный квартал Жолнаи',
      },
      zh: {
        productName: '乔尔瑙伊虹彩釉瓷与赫伦德手绘瓷器',
        originPlace: '佩奇乔尔瑙伊艺术区与外多瑙河',
        originRegionLabel: '佩奇与维拉尼南部',
        editorialLead:
          '泛着金属绿金光泽的乔尔瑙伊 Eosin 虹彩釉与温润典雅的赫伦德手绘硬质瓷，代表匈牙利工艺美术巅峰。',
        editorialStory:
          '匈牙利瓷器艺术凝聚两大百年名窑：1853年创立于佩奇的 Zsolnay 以独门 Eosin 虹彩釉与新艺术屋顶彩瓦闻名中欧；1826年创立的 Herend 则以细腻的手绘植物与蝴蝶纹样蜚声世界。',
        primaryLinkLabel: '探索佩奇乔尔瑙伊文化区',
      },
      hu: {
        productName: 'Zsolnay eozin és Herendi kézzel festett porcelán',
        originPlace: 'Pécsi Zsolnay Negyed és Dunántúl',
        originRegionLabel: 'Pécs és Villány déli vidéke',
        editorialLead:
          'Fémesen irizáló zöld Zsolnay eozinmáz és ragyogó, kézzel festett Herendi porcelán — a magyar iparművészet ikonjai.',
        editorialStory:
          'Magyarország porcelán- és kerámiaörökségét két ikonikus manufaktúra fémjelzi: az 1853 óta működő pécsi Zsolnay az irizáló eozinmázról és a közép-európai szecessziós épületeket díszítő fagyálló pirogránit tetőcserepekről híres, míg a Herendi Manufaktúra 1826 óta készít kézzel festett botanikai mintás porcelánt.',
        primaryLinkLabel: 'A pécsi Zsolnay Kulturális Negyed felfedezése',
      },
    },
  },
  {
    id: 'mih-szeged-kalocsa-paprika',
    countryId: 'hungary',
    productName: 'Kalocsa & Szeged Noble Sweet Paprika (PDO)',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Great Hungarian Plain & Northern Market Halls',
    originRegionId: 'eger_bukk',
    originRegionLabel: 'Eger, Bükk & Hortobágy',
    editorialLead:
      'Sun-ripened, stone-milled Hungarian crimson paprika carrying EU PDO protection for velvety sweetness and natural colour.',
    editorialStory:
      'Harvested in early autumn across Hungary’s sun-drenched plains, crimson paprika pods are braided into garlands to dry slowly before stone-milling into fragrant Édesnemes (noble sweet) or Csemege grades. Authentic Hungarian PDO paprika owes its ruby glow and floral aroma to high natural pigment—never artificial dye—and transforms goulash, paprikash, and fisherman’s soup.',
    heroImage: '/media/made-in-hungary/kalocsa_szeged_paprika.jpg',
    heroAlt:
      'Vibrant ruby-red stone-milled Hungarian noble sweet paprika in a handmade ceramic bowl beside braided sun-dried red paprika pods and linen sack on rustic oak',
    linkedRecommendationIds: ['hu-eger-05', 'hu-eger-02', 'hu-eger-01', 'hu-budapest-04'],
    primaryLinkedRecommendationId: 'hu-budapest-04',
    regionalSignature: true,
    plannerStopDurationMins: 25,
    stockists: [
      {
        id: 'stk-hu-paprika-hall-preview',
        venueName: 'Historic Spice Counter & PDO Paprika Merchant (Preview)',
        venueType: 'market',
        city: 'Budapest & Eger',
        address: 'Great Market Hall / regional spice merchants (specific vendor confirmed in Studio)',
        fulfilmentPartnerName: 'Certified Hungarian PDO paprika merchant (confirmation pending)',
        hours: 'Mon–Sat daytime market hours',
        notes: 'Look for current harvest year stamp, vacuum-sealed tins, and Kalocsai or Szegedi fűszerpaprika-őrlemény PDO seal.',
        lastVerifiedAt: '2026-12-11',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-hu-paprika-customs',
        kind: 'storage_heat',
        verifiedSource: 'Standard international air-baggage spice & agricultural declaration guidance',
        text: {
          en: 'Choose factory-sealed tins or airtight foil pouches of ground PDO paprika (rather than loose raw dried pods with seeds) for effortless passage through international customs and to protect the vibrant colour from sunlight.',
          sr: 'Birajte fabrički zatvorene limenke ili hermetičke kesice mlevene ZOI paprike (umesto celih suvih paprika sa semenom) radi lakšeg prolaza carine i očuvanja arome i boje.',
          es: 'Elija latas selladas de fábrica o sobres herméticos de pimentón molido DOP (mejor que vainas secas enteras con semillas) para pasar aduanas sin problemas y conservar su aroma.',
          de: 'Wählen Sie werkseitig versiegelte Dosen oder lichtdichte Beutel mit gemahlenem g.U.-Paprika (statt ganzer getrockneter Schoten mit Kernen) für problemlose Zollkontrollen und volles Aroma.',
          ru: 'Выбирайте фабрично запечатанные жестяные банки или фольгированные пакеты с молотой паприкой PDO (а не целые стручки с семенами) для беспрепятственного прохождения таможни и сохранности аромата.',
          zh: '建议选购原厂密封铁罐或避光铝箔袋装的 PDO 甜椒粉（而非带籽的整颗干辣椒），既利于海关快速通关，也能完好锁住色泽与香气。',
          hu: 'Válasszon gyárilag lezárt fémdobozt vagy fényvédő aromazáró tasakot az őrölt OEM fűszerpaprikából (a magvas egész szárított csövek helyett) a zökkenőmentes vámkezelés és a ragyogó szín megőrzése érdekében.',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-11',
    translations: {
      en: {
        productName: 'Kalocsa & Szeged Noble Sweet Paprika (PDO)',
        originPlace: 'Great Hungarian Plain & Northern Market Halls',
        originRegionLabel: 'Eger, Bükk & Hortobágy',
        editorialLead:
          'Sun-ripened, stone-milled Hungarian crimson paprika carrying EU PDO protection for velvety sweetness and natural colour.',
        editorialStory:
          'Harvested in early autumn across Hungary’s sun-drenched plains, crimson paprika pods are braided into garlands to dry slowly before stone-milling into fragrant Édesnemes (noble sweet) or Csemege grades. Authentic Hungarian PDO paprika owes its ruby glow and floral aroma to high natural pigment—never artificial dye—and transforms goulash, paprikash, and fisherman’s soup.',
        primaryLinkLabel: 'Explore Budapest Great Market Hall',
      },
      sr: {
        productName: 'Kaločka i segedinska plemenita slatka paprika (ZOI)',
        originPlace: 'Velika mađarska ravnica i istorijske pijace',
        originRegionLabel: 'Eger, Bik i Hortobađ',
        editorialLead:
          'Na suncu dozrela, na kamenu mlevena crvena paprika sa EU ZOI zaštitom, baršunaste slatkoće i duboke boje.',
        editorialStory:
          'Ubrana u ranu jesen na sunčanim ravnicama Mađarske, crvena paprika se niže u vence i sporo suši pre mlevenja u aromatične klase Édesnemes (plemenito slatka) ili Csemege. Svoju rubin boju i miris duguje prirodnom pigmentu — osnovi svakog pravog gulaša i paprikaša.',
        primaryLinkLabel: 'Istraži Veliku pijacu u Budimpešti',
      },
      es: {
        productName: 'Pimentón Dulce Noble de Kalocsa y Szeged (DOP)',
        originPlace: 'Gran Llanura Húngara y Mercados Históricos',
        originRegionLabel: 'Eger, Bükk y Hortobágy',
        editorialLead:
          'Pimentón carmesí madurado al sol y molido en piedra con DOP europea, célebre por su dulzor aterciopelado.',
        editorialStory:
          'Cosechado a principios de otoño en las llanuras soleadas de Hungría, el pimiento rojo se seca lentamente en ristras antes de molerse en categorías Édesnemes (dulce noble). Su brillo rubí natural es el alma del gulash y el paprikash.',
        primaryLinkLabel: 'Explorar el Mercado Central de Budapest',
      },
      de: {
        productName: 'Edelsüßer Kalocsa- & Szeged-Paprika (g.U.)',
        originPlace: 'Große Ungarische Tiefebene & Markthallen',
        originRegionLabel: 'Eger, Bükk & Hortobágy',
        editorialLead:
          'Sonnengereifter, steingemahlener ungarischer Paprika mit EU-g.U.-Schutz für samtige Süße und leuchtendes Rubinrot.',
        editorialStory:
          'Im Frühherbst geerntet und in Zöpfen schonend getrocknet, wird ungarischer Gewürzpaprika zu feinem Édesnemes (Edelsüß) gemahlen. Sein intensives Aroma und natürliches Pigment verleihen Gulasch und Paprikasch ihre unverwechselbare Tiefe.',
        primaryLinkLabel: 'Große Markthalle Budapest entdecken',
      },
      ru: {
        productName: 'Благородная сладкая паприка Калочи и Сегеда (PDO)',
        originPlace: 'Великая Венгерская равнина и исторические рынки',
        originRegionLabel: 'Эгер, Бюкк и Хортобадь',
        editorialLead:
          'Созревшая на солнце, смолотая на жерновах рубиновая паприка со статусом EU PDO — бархатная сладость и чистый аромат.',
        editorialStory:
          'Собранные ранней осенью стручки связывают в гирлянды для медленной сушки, а затем мелют в ароматный сорт Édesnemes. Насыщенный природный пигмент и цветочная сладость делают её сердцем венгерского гуляша и паприкаша.',
        primaryLinkLabel: 'Открыть Центральный рынок Будапешта',
      },
      zh: {
        productName: '考洛乔与塞格德贵族甜椒粉（EU PDO）',
        originPlace: '匈牙利大平原与历史市集大厅',
        originRegionLabel: '埃格尔、比克山与霍尔托巴吉',
        editorialLead:
          '阳光熟透、石磨细研的欧盟地理标志红甜椒粉，兼具天鹅绒般甘甜与天然宝石红光泽。',
        editorialStory:
          '初秋采收的红椒串成花环自然风干，再经石磨研成 Édesnemes（贵族甜）等传统等级。凭借极高的天然色素与花果香气，它是正宗匈牙利炖牛肉与红椒鸡不可或缺的灵魂。',
        primaryLinkLabel: '探索布达佩斯中央大市场',
      },
      hu: {
        productName: 'Kalocsai és szegedi édesnemes fűszerpaprika (OEM)',
        originPlace: 'Alföld és történelmi vásárcsarnokok',
        originRegionLabel: 'Eger, Bükk és Hortobágy',
        editorialLead:
          'Napon érlelt, kövön őrölt rubinvörös magyar fűszerpaprika EU OEM eredetvédelemmel, bársonyos édességgel és természetes színnel.',
        editorialStory:
          'A kora ősszel szüretelt bíborvörös paprikacsöveket füzérbe fonva lassan szárítják, mielőtt illatos Édesnemes vagy Csemege minőségre őrlik. A valódi magyar OEM fűszerpaprika rubinfényét és virágos aromáját a magas természetes színezékanyagnak köszönheti — ez a gulyás, a pörkölt és a halászlé lelke.',
        primaryLinkLabel: 'A budapesti Nagycsarnok felfedezése',
      },
    },
  },
  {
    id: 'mih-matyo-kalocsa-embroidery',
    countryId: 'hungary',
    productName: 'Matyó & Kalocsa Folk Embroidery (UNESCO)',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Budapest Folk Guilds & Northern Villages',
    originRegionId: 'budapest_danube',
    originRegionLabel: 'Budapest & Danube Bend',
    editorialLead:
      'UNESCO-inscribed hand-stitched floral linen and cotton textiles alive with crimson Matyó roses and sunlit Kalocsa motifs.',
    editorialStory:
      'Inscribed on UNESCO’s Representative List of the Intangible Cultural Heritage of Humanity, Matyó folk embroidery grew around Mezőkövesd in northern Hungary, distinguished by lush overlapping roses stitched in crimson, cobalt, and gold. Alongside Kalocsa’s floral needlework and Hollókő’s Palóc weaving, genuine hand-embroidered table runners and blouses remain living heirlooms crafted by certified folk-art masters.',
    heroImage: '/media/made-in-hungary/matyo_kalocsa_embroidery.jpg',
    heroAlt:
      'Hand-stitched Hungarian Matyo and Kalocsa floral embroidery on crisp natural white linen featuring crimson roses, cobalt petals, and embroidery hoop in daylight',
    linkedRecommendationIds: ['hu-budapest-04', 'hu-budapest-01', 'hu-eger-01', 'hu-eger-05'],
    primaryLinkedRecommendationId: 'hu-eger-05',
    regionalSignature: true,
    plannerStopDurationMins: 30,
    stockists: [
      {
        id: 'stk-hu-embroidery-preview',
        venueName: 'Hungarian Folk Art Craft House & Linen Guild (Preview)',
        venueType: 'shop',
        city: 'Budapest & Hollókő',
        address: 'Buda Castle / Folk Art Guild counter (certified workshop confirmed in Studio)',
        fulfilmentPartnerName: 'Certified Hungarian folk-art embroidery guild (confirmation pending)',
        hours: 'Tue–Sun daytime hours',
        notes: 'Inspect the reverse side of linen to verify authentic hand-stitching versus machine embroidery.',
        lastVerifiedAt: '2026-12-11',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [],
    deliveryOffers: [],
    travelGuidance: [
      {
        id: 'tg-hu-embroidery-pack',
        kind: 'fragile_packing',
        verifiedSource: 'Museum textile care & international air travel best practices',
        text: {
          en: 'Hand-embroidered linen folds flat and feather-light in any cabin bag—no customs restrictions apply. Wash gently in cool water and iron on the reverse side to preserve vibrant cotton thread colours.',
          sr: 'Ručno vezeni lan lako i lagano se pakuje u ručni prtljag bez carinskih ograničenja. Perite nežno u mlakoj vodi i peglajte sa naličja radi očuvanja boja konca.',
          es: 'El lino bordado a mano viaja ligero y plano en cualquier equipaje de mano sin restricciones aduaneras. Lávelo en agua fría y plánchelo del revés para cuidar los colores.',
          de: 'Handbesticktes Leinen reist federleicht und knitterarm im Handgepäck ohne Zollauflagen. Schonend kühl waschen und von links bügeln, damit die Farben lange leuchten.',
          ru: 'Лён с ручной вышивкой почти не занимает места в ручной клади и не требует декларирования. Стирайте бережно в прохладной воде и гладьте с изнанки.',
          zh: '手绣亚麻织品轻便易折叠，可无障碍随身携带登机。日常请冷水轻柔手洗并从反面低温熨烫，以保持彩线光泽。',
          hu: 'A kézzel hímzett lenvászon pehelykönnyű és laposan elfér bármely kézipoggyászban, vámkorlátozás nélkül. Hideg vízben kíméletesen mossa és visszájáról vasalja a fonalak élénk színének megőrzéséhez.',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-11',
    translations: {
      en: {
        productName: 'Matyó & Kalocsa Folk Embroidery (UNESCO)',
        originPlace: 'Budapest Folk Guilds & Northern Villages',
        originRegionLabel: 'Budapest & Danube Bend',
        editorialLead:
          'UNESCO-inscribed hand-stitched floral linen and cotton textiles alive with crimson Matyó roses and sunlit Kalocsa motifs.',
        editorialStory:
          'Inscribed on UNESCO’s Representative List of the Intangible Cultural Heritage of Humanity, Matyó folk embroidery grew around Mezőkövesd in northern Hungary, distinguished by lush overlapping roses stitched in crimson, cobalt, and gold. Alongside Kalocsa’s floral needlework and Hollókő’s Palóc weaving, genuine hand-embroidered table runners and blouses remain living heirlooms crafted by certified folk-art masters.',
        primaryLinkLabel: 'Explore Hollókő UNESCO Living Village',
      },
      sr: {
        productName: 'Matjo i kaločki narodni vez (UNESCO)',
        originPlace: 'Budimpeštanski cehovi i severna sela',
        originRegionLabel: 'Budimpešta i Okuka Dunava',
        editorialLead:
          'Ručno vezeni laneni tekstil sa UNESCO liste nematerijalnog nasleđa, prepoznatljiv po cvetnim ružama i živim bojama.',
        editorialStory:
          'Upisan na UNESCO listu nematerijalne kulturne baštine, Matjo vez iz severne Mađarske prepoznatljiv je po raskošnim crvenim ružama i gustim cvetnim šarama. Uz kaločki vez i paločko tkanje iz Holokea, autentični ručno vezeni stolnjaci ostaju trajno porodično nasleđe.',
        primaryLinkLabel: 'Istraži UNESCO selo Holoke',
      },
      es: {
        productName: 'Bordado Popular Matyó y Kalocsa (UNESCO)',
        originPlace: 'Gremios de Budapest y Pueblos del Norte',
        originRegionLabel: 'Budapest y Curva del Danubio',
        editorialLead:
          'Textiles de lino bordados a mano declarados Patrimonio UNESCO, célebres por sus rosas carmesí y motivos florales.',
        editorialStory:
          'Inscrito por la UNESCO como Patrimonio Cultural Inmaterial, el bordado Matyó del norte de Hungría deslumbra por sus densas rosas en carmesí, cobalto y oro. Junto a la labor floral de Kalocsa y el tejido de Hollókő, representa un legado vivo.',
        primaryLinkLabel: 'Explorar el pueblo UNESCO de Hollókő',
      },
      de: {
        productName: 'Matyó- & Kalocsa-Volksstickerei (UNESCO)',
        originPlace: 'Budapester Kunsthandwerk & Nordungarn',
        originRegionLabel: 'Budapest & Donauknie',
        editorialLead:
          'UNESCO-geschützte handgestickte Leinenkunst mit leuchtenden Matyó-Rosen und floralen Kalocsa-Motiven.',
        editorialStory:
          'Die auf der UNESCO-Liste des immateriellen Kulturerbes verzeichnete Matyó-Stickerei besticht durch dichte Rosen in Karminrot, Kobaltblau und Gold. Gemeinsam mit Kalocsa-Stickereien und Webkunst aus Hollókő bewahrt sie lebendige Handwerkstradition.',
        primaryLinkLabel: 'UNESCO-Dorf Hollókő entdecken',
      },
      ru: {
        productName: 'Народная вышивка Матьо и Калочи (ЮНЕСКО)',
        originPlace: 'Ремесленные гильдии Будапешта и северные сёла',
        originRegionLabel: 'Будапешт и Излучина Дуная',
        editorialLead:
          'Ручная вышивка по льну из списка нематериального наследия ЮНЕСКО — пышные розы Матьо и цветочные узоры Калочи.',
        editorialStory:
          'Включённая в список ЮНЕСКО вышивка Матьо славится плотными алыми розами и насыщенными цветочными орнаментами на натуральном льне. Наряду с традициями Калочи и Холлокё, подлинные ручные работы остаются ценными семейными реликвиями.',
        primaryLinkLabel: 'Открыть деревню ЮНЕСКО Холлокё',
      },
      zh: {
        productName: '马乔与考洛乔民间刺绣（UNESCO 非遗）',
        originPlace: '布达佩斯手工艺行会与北部村落',
        originRegionLabel: '布达佩斯与多瑙河弯',
        editorialLead:
          '列入联合国教科文组织非遗名录的手工亚麻刺绣，以浓郁绯红玫瑰与明快花卉纹样著称。',
        editorialStory:
          '源于匈牙利北部的马乔刺绣以层叠饱满的绯红、钴蓝与金黄玫瑰闻名，与考洛乔花卉刺绣及霍洛克传统织布共同构成匈牙利活态民间工艺瑰宝。',
        primaryLinkLabel: '探索霍洛克世界遗产古村',
      },
      hu: {
        productName: 'Matyó és kalocsai népi hímzés (UNESCO)',
        originPlace: 'Budapesti népművészeti céhek és északi falvak',
        originRegionLabel: 'Budapest és Dunakanyar',
        editorialLead:
          'UNESCO szellemi kulturális örökségként jegyzett, kézzel hímzett lenvászon textilek bíbor matyó rózsákkal és kalocsai virágmotívumokkal.',
        editorialStory:
          'Az UNESCO emberiség szellemi kulturális örökségének listáján szereplő matyó hímzés Mezőkövesd környékén virágzott ki, gazdag bíbor, kobalt és arany rózsáival. A kalocsai virágos hímzéssel és a hollókői palóc szövéssel együtt a népi iparművészek által készített darabok generációkon átívelő élő örökséget őriznek.',
        primaryLinkLabel: 'Hollókő UNESCO élő falu felfedezése',
      },
    },
  },
  {
    id: 'mih-pannonhalma-lavender-palinka',
    countryId: 'hungary',
    productName: 'Pannonhalma Abbey Botanicals & Fruit Pálinka (PGI)',
    namedMaker: '',
    makerVerified: false,
    originPlace: 'Pannonhalma Abbey Hill & Transdanubian Orchards',
    originRegionId: 'gyor_pannonhalma',
    originRegionLabel: 'Győr, Pannonhalma & Sopron',
    editorialLead:
      'Millennial Benedictine lavender distillations and 100% pure Hungarian orchard fruit Pálinka (EU PGI), crafted without added sugar.',
    editorialStory:
      'For over a thousand years, Benedictine monks on Pannonhalma’s hillside have cultivated medicinal herbs, lavender fields, and vineyards alongside Transdanubian apricot, plum, and sour-cherry orchards. Under strict Hungarian and EU PGI law, authentic Pálinka must be distilled solely from 100% Hungarian-grown fruit—never neutral grain spirit or sugar—resulting in crystalline, orchard-pure aromatics.',
    heroImage: '/media/made-in-hungary/pannonhalma_palinka_botanicals.jpg',
    heroAlt:
      'Crystalline Hungarian fruit palinka in a slender tulip glass beside fresh purple Pannonhalma lavender bundles, amber botanical essential oil vial, and orchard apricots on stone',
    linkedRecommendationIds: ['hu-gyor-01', 'hu-gyor-03', 'hu-balaton-01', 'hu-balaton-03'],
    primaryLinkedRecommendationId: 'hu-gyor-03',
    regionalSignature: true,
    plannerStopDurationMins: 40,
    stockists: [
      {
        id: 'stk-hu-pannonhalma-preview',
        venueName: 'Pannonhalma Abbey Herb Garden & Distillery Counter (Preview)',
        venueType: 'tasting_room',
        city: 'Pannonhalma',
        address: 'Vár 1 / Abbey Arboretum hillside, Pannonhalma (confirmed in Studio)',
        fulfilmentPartnerName: 'Pannonhalma botanical & orchard craft host (confirmation pending)',
        hours: 'Tue–Sun seasonal abbey garden & tasting hours',
        notes: 'EU PGI Pálinka carries a Hungarian excise tax band and must list 100% fruit distillate.',
        lastVerifiedAt: '2026-12-11',
        status: 'published',
        isPreviewFixture: true,
      },
    ],
    tastingSessions: [
      {
        id: 'ses-hu-pannonhalma-preview-1',
        date: offsetIsoDate(7),
        localTime: '14:00',
        timezone: 'Europe/Budapest',
        venueName: 'Pannonhalma Hillside Botanical & Tasting Room (Preview)',
        venueCity: 'Pannonhalma',
        venueAddress: 'Pannonhalma Archabbey District, Győr-Moson-Sopron, Hungary',
        hostName: 'Abbey botanical & tasting guide (to be confirmed)',
        fulfilmentPartnerName: 'Pannonhalma Heritage Host (Preview fixture)',
        languages: ['English', 'Hungarian', 'German'],
        priceDisplay: 'Confirmed directly with host',
        inclusions: 'Guided visit to lavender herb distillation & tasting of abbey herbal infusions and artisanal fruit Pálinka',
        inclusionsTranslations: {
          en: 'Guided visit to lavender herb distillation & tasting of abbey herbal infusions and artisanal fruit Pálinka',
          sr: 'Vođeni obilazak destilerije lavande i degustacija opatijskih biljnih čajeva i zanatske voćne palinke',
          es: 'Visita guiada a la destilación de lavanda y cata de infusiones monásticas y pálinka artesanal de fruta',
          de: 'Geführter Besuch der Lavendeldestillation mit Verkostung klösterlicher Kräuter und feiner Obst-Pálinka',
          ru: 'Экскурсия на дистилляцию лаванды и дегустация монастырских травяных настоев и фруктовой палинки',
          zh: '参观修道院薰衣草蒸馏工坊并品鉴草本茶饮与纯果蒸馏帕林卡',
          hu: 'Vezetett látogatás a levendulalepárlóban, apátsági gyógyteák és kisüsti gyümölcspálinkák kóstolójával',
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
        id: 'tg-hu-palinka-liquids',
        kind: 'liquids_carry_on',
        verifiedSource: 'EU & ICAO aviation liquid & spirit regulations',
        text: {
          en: 'Small lavender essential-oil vials under 100 ml fit in cabin liquid bags; Pálinka bottles over 100 ml must travel sealed in checked luggage. Verify destination spirit limits when flying outside the EU.',
          sr: 'Bočice etarskog ulja lavande do 100 ml mogu u ručni prtljag; boce palinke preko 100 ml moraju u predati prtljag. Za putovanja van EU proverite dozvoljenu količinu jakih pića.',
          es: 'Los frascos de aceite esencial de lavanda menores de 100 ml caben en el equipaje de mano; las botellas de pálinka de más de 100 ml deben facturarse.',
          de: 'Kleine Lavendelöl-Fläschchen unter 100 ml passen ins Handgepäck; Pálinka-Flaschen über 100 ml gehören gut verpackt ins Aufgabegepäck.',
          ru: 'Флаконы лавандового масла до 100 мл допускаются в ручную кладь; бутылки палинки свыше 100 мл сдаются в багаж. Для стран вне ЕС проверьте норму крепкого алкоголя.',
          zh: '100 毫升以下薰衣草精油可装入透明袋随身携带；超过 100 毫升的帕林卡烈酒须密封托运，出境欧盟请核对目的地免税烈酒额度。',
          hu: 'A 100 ml alatti levendula-illóolaj fiolák elférnek a kézipoggyász folyadékzsákjában; a 100 ml feletti pálinkás palackokat lezárva, feladott poggyászban szállítsa. EU-n kívüli repülésnél ellenőrizze a célország szeszesital-kvótáját.',
        },
      },
    ],
    publicationStatus: 'published',
    updatedAt: '2026-12-11',
    translations: {
      en: {
        productName: 'Pannonhalma Abbey Botanicals & Fruit Pálinka (PGI)',
        originPlace: 'Pannonhalma Abbey Hill & Transdanubian Orchards',
        originRegionLabel: 'Győr, Pannonhalma & Sopron',
        editorialLead:
          'Millennial Benedictine lavender distillations and 100% pure Hungarian orchard fruit Pálinka (EU PGI), crafted without added sugar.',
        editorialStory:
          'For over a thousand years, Benedictine monks on Pannonhalma’s hillside have cultivated medicinal herbs, lavender fields, and vineyards alongside Transdanubian apricot, plum, and sour-cherry orchards. Under strict Hungarian and EU PGI law, authentic Pálinka must be distilled solely from 100% Hungarian-grown fruit—never neutral grain spirit or sugar—resulting in crystalline, orchard-pure aromatics.',
        primaryLinkLabel: 'Explore Pannonhalma Abbey Distillery & Winery',
      },
      sr: {
        productName: 'Biljni ekstrakti opatije Panonhalma i voćna palinka (ZGO)',
        originPlace: 'Brdo Panonhalma i zadunavski voćnjaci',
        originRegionLabel: 'Đer, Panonhalma i Šopron',
        editorialLead:
          'Hiljadugodišnja benediktinska tradicija lavande i 100% čista mađarska voćna palinka (EU ZGO) bez dodatog šećera.',
        editorialStory:
          'Više od hiljadu godina benediktinci na brdu Panonhalma gaje lekovito bilje, polja lavande i vinograde. Prema strogom zakonu o geografskoj oznaci, prava mađarska palinka destiliše se isključivo od 100% domaćeg voća — kajsije, šljive ili višnje — dajući kristalno čistu aromu voćnjaka.',
        primaryLinkLabel: 'Istraži destileriju i vinariju Panonhalma',
      },
      es: {
        productName: 'Botánicos de la Abadía de Pannonhalma y Pálinka de Fruta (IGP)',
        originPlace: 'Colina de Pannonhalma y Huertos de Transdanubia',
        originRegionLabel: 'Győr, Pannonhalma y Sopron',
        editorialLead:
          'Destilaciones benedictinas milenarias de lavanda y pálinka húngara 100 % pura de fruta (IGP UE), sin azúcar añadido.',
        editorialStory:
          'Durante más de mil años los monjes benedictinos de Pannonhalma han cultivado lavanda, hierbas medicinales y viñedos. Según la normativa IGP, la auténtica pálinka se destila exclusivamente con fruta húngara 100 % natural, ofreciendo aromas nítidos de albaricoque, ciruela y guinda.',
        primaryLinkLabel: 'Explorar la destilería y bodega de Pannonhalma',
      },
      de: {
        productName: 'Pannonhalma Abtei-Kräuter & Obst-Pálinka (g.g.A.)',
        originPlace: 'Abteihügel Pannonhalma & Obstgärten Transdanubiens',
        originRegionLabel: 'Győr, Pannonhalma & Sopron',
        editorialLead:
          'Tausendjährige Benediktiner-Lavendelkunst und 100 % reiner ungarischer Frucht-Pálinka (EU g.g.A.) ohne Zuckerzusatz.',
        editorialStory:
          'Seit über tausend Jahren kultivieren die Benediktiner auf dem Hügel von Pannonhalma Lavendel, Heilkräuter und Wein. Echter ungarischer Pálinka darf laut EU-g.g.A.-Gesetz ausschließlich aus 100 % ungarischem Obst gebrannt werden – für glasklare Fruchtaromen.',
        primaryLinkLabel: 'Destillerie & Weingut Pannonhalma entdecken',
      },
      ru: {
        productName: 'Ботаника аббатства Паннонхальма и фруктовая палинка (PGI)',
        originPlace: 'Холм Паннонхальма и сады Задунавья',
        originRegionLabel: 'Дьёр, Паннонхальма и Шопрон',
        editorialLead:
          'Тысячелетние традиции лаванды бенедиктинского аббатства и 100% натуральная фруктовая палинка (EU PGI) без сахара.',
        editorialStory:
          'Более тысячи лет монахи-бенедиктинцы в Паннонхальме выращивают лекарственные травы, лаванду и виноградники. По строгому закону EU PGI настоящая палинка перегоняется исключительно из 100% венгерских фруктов, сохраняя чистый аромат абрикоса, сливы и вишни.',
        primaryLinkLabel: 'Открыть лавандовую дистиллерию и винодельню Паннонхальмы',
      },
      zh: {
        productName: '潘诺恩哈尔马修道院草本与纯果帕林卡（EU PGI）',
        originPlace: '潘诺恩哈尔马修道院山丘与果园',
        originRegionLabel: '杰尔、潘诺恩哈尔马与肖普朗',
        editorialLead:
          '千年本笃会薰衣草蒸馏传统与 100% 匈牙利纯果蒸馏帕林卡（EU PGI），绝不添加蔗糖。',
        editorialStory:
          '一千多年来，潘诺恩哈尔马山丘上的本笃会修士精心培育薰衣草、药草与葡萄园。依据欧盟 PGI 法规，正宗匈牙利帕林卡必须由 100% 本土水果纯酿蒸馏，呈现出清冽纯净的杏子、李子与酸樱桃果香。',
        primaryLinkLabel: '探索潘诺恩哈尔马修道院蒸馏工坊与酒庄',
      },
      hu: {
        productName: 'Pannonhalmi Apátsági gyógynövények és gyümölcspálinka (OFJ)',
        originPlace: 'Pannonhalmi Szent Márton-hegy és dunántúli gyümölcsösök',
        originRegionLabel: 'Győr, Pannonhalma és Sopron',
        editorialLead:
          'Ezeréves bencés levendulalepárlás és 100% tiszta magyar gyümölcspálinka (EU OFJ) hozzáadott cukor nélkül.',
        editorialStory:
          'A Pannonhalmi Főapátság bencés szerzetesei több mint ezer éve gondoznak gyógynövénykerteket, levendulamezőket és szőlőket a dunántúli kajszi-, szilva- és meggyültetvények szomszédságában. A szigorú magyar és uniós OFJ törvény értelmében a valódi pálinka kizárólag 100% magyar termesztésű gyümölcsből készülhet, kristálytiszta gyümölcsaromával.',
        primaryLinkLabel: 'A Pannonhalmi Apátsági Pincészet és Lepárló felfedezése',
      },
    },
  },
];
