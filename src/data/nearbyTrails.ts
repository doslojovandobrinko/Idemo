/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface LocalizedText {
  en: string;
  sr: string;
  de: string;
  es: string;
  ru: string;
  zh: string;
}

export interface NearbyTrailEntry {
  trailId: string;
  sourceUrl: string; // Verified direct link: https://zelenestaze.yettel.rs/walks/{uuid}
  title: LocalizedText;
  curatorIntro: LocalizedText;
  activityType: 'hiking' | 'walking' | 'cycling';
  difficulty: 'easy' | 'moderate' | 'challenging';
  guideEligible: boolean;
}

export const NEARBY_TRAILS_BY_REC_ID: Record<string, NearbyTrailEntry[]> = {
  // 1. [F1-03] Suva Planina Ridge Traverse & Trem Peak
  'F1-03': [
    {
      trailId: 'yettel-trem-suva-planina',
      sourceUrl: 'https://zelenestaze.yettel.rs/walks/255c1b8c-eeea-4727-922a-89b004ca2431',
      title: {
        en: 'Bojanine Vode to Trem Summit Ascent',
        sr: 'Uspon sa Bojaninih voda na vrh Trem',
        de: 'Aufstieg von Bojanine Vode zum Trem-Gipfel',
        es: 'Ascenso al pico Trem desde Bojanine Vode',
        ru: 'Подъем на вершину Трем от Бояниных вод',
        zh: '博亚尼纳水域至特雷姆峰登顶步道',
      },
      curatorIntro: {
        en: 'Classic mountain ascent along the dramatic limestone crest of Suva Planina to its highest precipice (1,810 m).',
        sr: 'Klasičan planinarski uspon duž krečnjačkog grebena Suve planine do najvišeg vrha (1.810 mnv).',
        de: 'Klassischer Berganstieg entlang des Kalksteingrats der Suva Planina zum höchsten Gipfel (1.810 m).',
        es: 'Ascenso de montaña clásico a lo largo de la cresta caliza de Suva Planina hasta su punto más alto (1.810 m).',
        ru: 'Классический горный подъем вдоль известнякового хребта Сува-Планины к высшей точке (1810 м).',
        zh: '沿着苏瓦山壮丽的石灰岩山脊攀登至最高峰（海拔 1,810 米）的经典高山步道。',
      },
      activityType: 'hiking',
      difficulty: 'challenging',
      guideEligible: true,
    },
  ],

  // 2. [106] Serbia’s Layered Canyon (Rosomača Canyon)
  '106': [
    {
      trailId: 'yettel-slavinja-rosomacki-lonci',
      sourceUrl: 'https://zelenestaze.yettel.rs/walks/29719443-e4c7-4988-84e4-b302d6cbf4be',
      title: {
        en: 'Slavinja to Rosomača Flumes Nature Walk',
        sr: 'Staza Slavinja – Rosomački lonci',
        de: 'Naturpfad Slavinja – Rosomački lonci',
        es: 'Sendero natural Slavinja – Rosomački lonci',
        ru: 'Эко-тропа Славиня – Росомачки лонци',
        zh: '斯拉维尼亚至罗索马恰壶穴自然步道',
      },
      curatorIntro: {
        en: 'Gentle valley walk leading from the stone village of Slavinja directly to the layered canyon cauldrons.',
        sr: 'Prijatna šetnja koja vodi iz kamenog sela Slavinja pravo do slojevitih kamenih lonaca Rosomače.',
        de: 'Sanfter Talweg vom Steindorf Slavinja direkt zu den geschichteten Felskesseln der Rosomača.',
        es: 'Suave paseo desde el pueblo de piedra de Slavinja hacia los calderos rocosos estratificados.',
        ru: 'Несложная прогулка от каменной деревни Славиня к слоистым каменным купелям Росомачи.',
        zh: '从石头村庄斯拉维尼亚出发，直达层叠石锅峡谷壶穴的轻松山谷步道。',
      },
      activityType: 'walking',
      difficulty: 'easy',
      guideEligible: false,
    },
  ],

  // 3. [103] The Wild Karst of Eastern Serbia (Lazarev Canyon + Zlot Caves)
  '103': [
    {
      trailId: 'yettel-vidikovci-lazarevog-kanjona',
      sourceUrl: 'https://zelenestaze.yettel.rs/walks/2ffd50dd-fa62-46fd-b872-e899cbe22679',
      title: {
        en: 'Lazarev Canyon Rim Viewpoints Trail',
        sr: 'Staza do vidikovaca Lazarevog kanjona',
        de: 'Aussichtspfad Lazarev-Schlucht',
        es: 'Sendero de los miradores del Cañón de Lázaro',
        ru: 'Тропа к смотровым площадкам Лазарева каньона',
        zh: '拉扎尔峡谷边缘观景步道',
      },
      curatorIntro: {
        en: "Scenic trail from the Zlot cave complex up to dramatic panoramic bluffs above Serbia's deepest gorge.",
        sr: 'Panoramska staza od Lazareve pećine do litica sa pogledom na najdublji kanjon istočne Srbije.',
        de: 'Aussichtsreicher Weg von der Höhle Lazareva pećina zu Felskanzeln über Serbiens tiefster Schlucht.',
        es: 'Sendero panorámico desde la cueva de Zlot hacia impresionantes miradores sobre el cañón más profundo.',
        ru: 'Живописная тропа от пещеры к скалистым утесам над глубочайшим каньоном восточной Сербии.',
        zh: '从兹洛特洞穴出发，通往俯瞰塞尔维亚最深峡谷边缘全景悬崖的壮丽步道。',
      },
      activityType: 'hiking',
      difficulty: 'moderate',
      guideEligible: true,
    },
  ],

  // 4. [108] The Clear River Escape (Gradac River Gorge)
  '108': [
    {
      trailId: 'yettel-gradac-valjevo',
      sourceUrl: 'https://zelenestaze.yettel.rs/walks/3cc5770a-0f55-4d2d-abc7-08041371f4a8',
      title: {
        en: 'Gradac River Protected Canyon Path',
        sr: 'Pešačka staza kroz klisuru reke Gradac',
        de: 'Wanderpfad durch die Gradac-Schlucht',
        es: 'Sendero por el cañón del río Gradac',
        ru: 'Пешеходная тропа вдоль ущелья реки Градац',
        zh: '格拉达茨河峡谷保护区步道',
      },
      curatorIntro: {
        en: 'Shaded riverside walk along crystal karst pools, historic watermills, and wild trout waters near Valjevo.',
        sr: 'Zasenčena staza uz kristalno bistre karstne virove, stare vodenice i prirodne brzake kod Valjeva.',
        de: 'Schattiger Pfad entlang kristallklarer Karstquellen, historischer Mühlen und wilder Forellengewässer.',
        es: 'Sendero sombreado junto a pozas cristalinas, molinos históricos y aguas trucheras cerca de Valjevo.',
        ru: 'Тенистая прогулка вдоль кристальных карстовых заводей, старинных мельниц и чистейшей реки.',
        zh: '沿着瓦列沃附近清澈见底的喀斯特水潭、历史水磨坊和野生鳟鱼水域前行的林荫水畔步道。',
      },
      activityType: 'walking',
      difficulty: 'easy',
      guideEligible: false,
    },
  ],

  // 5. [110] Above the Meanders (Kablar Viewpoint Experience)
  '110': [
    {
      trailId: 'yettel-kablar-lookout',
      sourceUrl: 'https://zelenestaze.yettel.rs/walks/5ffd4c3c-9d54-4cc1-a8c0-82f803381c7b',
      title: {
        en: 'Kablar Mountain Summit Lookout Trail',
        sr: 'Planinarska staza do vidikovca Kablar',
        de: 'Kablar-Gipfelsteig zum Panoramablick',
        es: 'Sendero a la cima y mirador de Kablar',
        ru: 'Подъем на вершину горы Кабlar',
        zh: '卡布拉尔山顶全景眺望步道',
      },
      curatorIntro: {
        en: 'Steady climb through Ovčar-Kablar Gorge opening onto celebrated 360-degree views of West Morava meanders.',
        sr: 'Planinarski uspon kroz Ovčarsko-kablarsku klisuru do čuvenog vidikovca na meandre Zapadne Morave.',
        de: 'Stetiger Aufstieg durch die Schlucht zu den berühmten Weitblicken auf die Mäander der Westmorava.',
        es: 'Ascenso constante por el desfiladero que desemboca en célebres vistas de los meandros del Morava.',
        ru: 'Уверенный подъем через Овчарско-Кабларское ущелье к панораме меандров Западной Моравы.',
        zh: '穿越奥夫查尔-卡布拉尔峡谷，登顶俯瞰西摩拉瓦河S型大回环壮美全景的徒步山道。',
      },
      activityType: 'hiking',
      difficulty: 'moderate',
      guideEligible: true,
    },
  ],

  // 6. [F1-02] Midžor High-Peak Summit Ridge
  'F1-02': [
    {
      trailId: 'yettel-midzor-stara-planina',
      sourceUrl: 'https://zelenestaze.yettel.rs/walks/05c0a921-caa5-4794-b723-aaa6e9e97596',
      title: {
        en: 'Babin Zub to Midžor Border Crest Traverse',
        sr: 'Greben od Babinog zuba do Midžora',
        de: 'Kammwanderung vom Babin Zub zum Midžor',
        es: 'Travesía por la cresta de Babin Zub a Midžor',
        ru: 'Хребтовый переход от Бабиного зуба к Миджору',
        zh: '巴宾祖布至米焦尔界脊横跨步道',
      },
      curatorIntro: {
        en: 'Expansive high-alpine grassland ridge traverse reaching the highest peak in Central Serbia (2,169 m).',
        sr: 'Prostrani visokoplaninski uspon duž graničnog grebena do najvišeg vrha u Centralnoj Srbiji (2.169 mnv).',
        de: 'Weitläufige Hochkammwanderung über Almwiesen zum höchsten Gipfel Zentralserbiens (2.169 m).',
        es: 'Travesía alpina por pastizales de alta montaña hasta la cumbre más alta de Serbia Central (2.169 m).',
        ru: 'Высокогорный переход по альпийским лугам к высочайшей вершине Центральной Сербии (2169 м).',
        zh: '穿过广袤高山草甸山脊，直达塞尔维亚中南部最高峰米焦尔（海拔 2,169 米）的高山徒步路线。',
      },
      activityType: 'hiking',
      difficulty: 'moderate',
      guideEligible: true,
    },
  ],

  // 7. [F1-08] Beljanica Plateau & Waterfall Crest Trail
  'F1-08': [
    {
      trailId: 'yettel-lisine-resavska-pecina',
      sourceUrl: 'https://zelenestaze.yettel.rs/walks/8b956045-9abb-4780-87aa-d0cc973f3398',
      title: {
        en: 'Lisine Waterfall to Resava Cave Trail',
        sr: 'Staza od vodopada Lisine do Resavske pećine',
        de: 'Pfad vom Lisine-Wasserfall zur Resava-Höhle',
        es: 'Ruta de la cascada de Lisine a la cueva de Resava',
        ru: 'Маршрут от водопада Лисине к Ресавской пещере',
        zh: '利辛内瀑布至雷萨瓦溶洞徒步小径',
      },
      curatorIntro: {
        en: "Connecting the turquoise pool of Veliki Buk with Serbia's prime limestone cave through ancient beech woods.",
        sr: 'Spaja tirkizni amfiteatar vodopada Veliki Buk sa Resavskom pećinom kroz bukove šume Beljanice.',
        de: 'Verbindet den türkisfarbenen Wasserfall Veliki Buk mit der Resava-Höhle durch alte Buchenwälder.',
        es: 'Une el anfiteatro turquesa de Veliki Buk con la cueva de Resava entre hayedos autóctonos.',
        ru: 'Соединяет бирюзовую чашу водопада Велики Бук с Ресавской пещерой через реликтовый бук.',
        zh: '穿过古老山毛榉森林，连接维利基布克瀑布绿松石水潭与雷萨瓦经典喀斯特溶洞的山林步道。',
      },
      activityType: 'hiking',
      difficulty: 'moderate',
      guideEligible: false,
    },
  ],

  // 8. [F1-07] Divčibare Twin Peaks Trail
  'F1-07': [
    {
      trailId: 'yettel-divcibare-crni-vrh',
      sourceUrl: 'https://zelenestaze.yettel.rs/walks/33609354-fe44-499a-bc22-cfd7cb28f9e7',
      title: {
        en: 'Crni Vrh and Velika Pleća Ridge Loop',
        sr: 'Kružna staza Crni vrh – Velika pleća',
        de: 'Rundweg Crni vrh – Velika pleća',
        es: 'Circuito de cresta Crni vrh – Velika pleća',
        ru: 'Кольцевая тропа Црни врх – Велика плеча',
        zh: '黑峰与大普莱恰山脊环形步道',
      },
      curatorIntro: {
        en: 'Gentle alpine plateau loop through fragrant Maljen pine forests to panoramic vantage points over western valleys.',
        sr: 'Pitom planinski krug kroz borove šume Maljena sa otvorenim pogledima na valjevske i zapadne planine.',
        de: 'Sanfter Rundweg durch die Kiefernwälder des Maljen-Plateaus mit weiten Blicken ins Westland.',
        es: 'Plácido circuito alpino a través de pinares aromáticos con miradores hacia los valles occidentales.',
        ru: 'Уютный круговой маршрут через сосновые леса Мальена с панорамными видами на западные долины.',
        zh: '穿过芬芳马连松林、通往俯瞰西部山谷开阔观景点的轻松高山高原环线步道。',
      },
      activityType: 'walking',
      difficulty: 'easy',
      guideEligible: false,
    },
  ],
};

export const TRAILS_FALLBACK_URL = 'https://zelenestaze.yettel.rs/walks';
