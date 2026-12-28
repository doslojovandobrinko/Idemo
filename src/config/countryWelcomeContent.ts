/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Group — Country Welcome Card Content Registry (Step 4)
 *
 * Preserves Serbia's frozen Welcome Card standard 100% untouched while providing
 * localized 2-line oxblood headlines, 7-day rotating Montenegro regional hero
 * portraits, and clean editorial preview states for expansion countries
 * (Montenegro & Croatia) before their first published recommendations arrive.
 */

import { CountryId, findCountryConfigStrict } from './countries';

export interface CountryDailyHeroCard {
  dayIndex: number;
  dayNameEn: string;
  dayNameHu?: string;
  dayNameSr: string;
  dayNameEs?: string;
  dayNameDe?: string;
  dayNameRu?: string;
  dayNameZh?: string;
  titleEn: string;
  titleHu?: string;
  titleSr: string;
  titleEs?: string;
  titleDe?: string;
  titleRu?: string;
  titleZh?: string;
  locationEn: string;
  locationHu?: string;
  locationSr: string;
  locationEs?: string;
  locationDe?: string;
  locationRu?: string;
  locationZh?: string;
  src: string;
  isCustomHeroPng?: boolean;
}

export interface TwoLineHeadline {
  line1: string;
  line2: string;
}

export const COUNTRY_WELCOME_HEADLINES: Record<
  Exclude<CountryId, 'serbia'>,
  Record<string, TwoLineHeadline>
> = {
  montenegro: {
    en: {
      line1: 'BECAUSE THE BEST OF MONTENEGRO',
      line2: 'SHOULD BE EASY TO FIND',
    },
    sr: {
      line1: 'ZATO ŠTO NAJBOLJE IZ CRNE GORE',
      line2: 'TREBA DA BUDE LAKO PRONAĆI',
    },
    es: {
      line1: 'PORQUE LO MEJOR DE MONTENEGRO',
      line2: 'DEBERÍA SER FÁCIL DE ENCONTRAR',
    },
    de: {
      line1: 'WEIL DAS BESTE MONTENEGROS',
      line2: 'LEICHT ZU FINDEN SEIN SOLLTE',
    },
    ru: {
      line1: 'ПОТОМУ ЧТО ЛУЧШЕЕ В ЧЕРНОГОРИИ',
      line2: 'ДОЛЖНО БЫТЬ ЛЕГКО НАЙТИ',
    },
    zh: {
      line1: '因为黑山最美好的一切',
      line2: '本应触手可及',
    },
  },
  croatia: {
    en: {
      line1: 'BECAUSE THE BEST OF CROATIA',
      line2: 'SHOULD BE EASY TO FIND',
    },
    sr: {
      line1: 'ZATO ŠTO NAJBOLJE IZ HRVATSKE',
      line2: 'TREBA DA BUDE LAKO PRONAĆI',
    },
    es: {
      line1: 'PORQUE LO MEJOR DE CROACIA',
      line2: 'DEBERÍA SER FÁCIL DE ENCONTRAR',
    },
    de: {
      line1: 'WEIL DAS BESTE KROATIENS',
      line2: 'LEICHT ZU FINDEN SEIN SOLLTE',
    },
    ru: {
      line1: 'ПОТОМУ ЧТО ЛУЧШЕЕ В ХОРВАТИИ',
      line2: 'ДОЛЖНО БЫТЬ ЛЕГКО НАЙТИ',
    },
    zh: {
      line1: '因为克罗地亚最美好的一切',
      line2: '本应触手可及',
    },
  },
  hungary: {
    en: {
      line1: 'BECAUSE THE BEST OF HUNGARY',
      line2: 'SHOULD BE EASY TO FIND',
    },
    hu: {
      line1: 'MERT MAGYARORSZÁG LEGJAVA',
      line2: 'KÖNNYEN ELÉRHETŐ KELL, HOGY LEGYEN',
    },
    sr: {
      line1: 'ZATO ŠTO NAJBOLJE IZ MAĐARSKE',
      line2: 'TREBA DA BUDE LAKO PRONAĆI',
    },
    es: {
      line1: 'PORQUE LO MEJOR DE HUNGRÍA',
      line2: 'DEBERÍA SER FÁCIL DE ENCONTRAR',
    },
    de: {
      line1: 'WEIL DAS BESTE UNGARNS',
      line2: 'LEICHT ZU FINDEN SEIN SOLLTE',
    },
    ru: {
      line1: 'ПОТОМУ ЧТО ЛУЧШЕЕ В ВЕНГРИИ',
      line2: 'ДОЛЖНО БЫТЬ ЛЕГКО НАЙТИ',
    },
    zh: {
      line1: '因为匈牙利最美好的一切',
      line2: '本应触手可及',
    },
  },
  turkey: {
    en: {
      line1: 'BECAUSE THE BEST OF TURKEY',
      line2: 'SHOULD BE EASY TO FIND',
    },
    sr: {
      line1: 'ZATO ŠTO NAJBOLJE IZ TURSKE',
      line2: 'TREBA DA BUDE LAKO PRONAĆI',
    },
    hu: {
      line1: 'MERT TÖRÖKORSZÁG LEGJAVA',
      line2: 'KÖNNYEN ELÉRHETŐ KELL, HOGY LEGYEN',
    },
    es: {
      line1: 'PORQUE LO MEJOR DE TURQUÍA',
      line2: 'DEBERÍA SER FÁCIL DE ENCONTRAR',
    },
    de: {
      line1: 'WEIL DAS BESTE DER TÜRKEI',
      line2: 'LEICHT ZU FINDEN SEIN SOLLTE',
    },
    ru: {
      line1: 'ПОТОМУ ЧТО ЛУЧШЕЕ В ТУРЦИИ',
      line2: 'ДОЛЖНО БЫТЬ ЛЕГКО НАЙТИ',
    },
    zh: {
      line1: '因为土耳其最美好的一切',
      line2: '本应触手可及',
    },
  },
};

export const MONTENEGRO_HERO_DAILY_COLLECTION: CountryDailyHeroCard[] = [
  {
    dayIndex: 0, // Sunday — Universal IDEMO Swiss Army Knife Emblem
    dayNameEn: 'SUNDAY FEATURE',
    dayNameSr: 'NEDELJA IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL DOMINGO',
    dayNameDe: 'SONNTAGS-HIGHLIGHT',
    dayNameRu: 'ВОСКРЕСЕНЬЕ В ФОКУСЕ',
    dayNameZh: '周日精选',
    titleEn: 'Master Montenegro Travel Pass Map',
    titleSr: 'Glavna Karta Crne Gore i Putna Propusnica',
    titleEs: 'Mapa Maestro y Pase de Viaje de Montenegro',
    titleDe: 'Master-Karte Montenegro & Reisepass',
    titleRu: 'Главная Карта Черногории и Проездной',
    titleZh: '黑山全景旅行通票地图',
    locationEn: 'National Montenegro Network',
    locationSr: 'Nacionalna Mreža Crne Gore',
    locationEs: 'Red Nacional de Montenegro',
    locationDe: 'Nationales Netzwerk Montenegro',
    locationRu: 'Национальная Сеть Черногории',
    locationZh: '黑山国家网络',
    src: '/idemo_hero_custom.png?v=2',
    isCustomHeroPng: true,
  },
  {
    dayIndex: 1, // Monday — Boka Bay & Kotor
    dayNameEn: 'MONDAY HIGHLIGHT',
    dayNameSr: 'PONEDELJAK IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL LUNES',
    dayNameDe: 'MONTAGS-HIGHLIGHT',
    dayNameRu: 'ПОНЕДЕЛЬНИК В ФОКУСЕ',
    dayNameZh: '周一亮点',
    titleEn: 'Perast & Our Lady of the Rocks',
    titleSr: 'Perast i Gospa od Škrpjela',
    titleEs: 'Perast y Nuestra Señora de las Rocas',
    titleDe: 'Perast & Maria am Felsen',
    titleRu: 'Пераст и Остров Богородицы на Рифе',
    titleZh: '佩拉斯特与岩石圣母岛',
    locationEn: 'Boka Bay & Kotor',
    locationSr: 'Boka Kotorska i Kotor',
    locationEs: 'Bahía de Kotor',
    locationDe: 'Bucht von Kotor',
    locationRu: 'Которский Залив',
    locationZh: '科托尔湾',
    src: '/assets/countries/montenegro-hero/boka.jpg',
  },
  {
    dayIndex: 2, // Tuesday — Budva & Coastal Riviera
    dayNameEn: 'TUESDAY HIGHLIGHT',
    dayNameSr: 'UTORAK IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL MARTES',
    dayNameDe: 'DIENSTAGS-HIGHLIGHT',
    dayNameRu: 'ВТОРНИК В ФОКУСЕ',
    dayNameZh: '周二亮点',
    titleEn: 'Sveti Stefan Adriatic Peninsula',
    titleSr: 'Poluostrvo Sveti Stefan',
    titleEs: 'Península de Sveti Stefan',
    titleDe: 'Halbinsel Sveti Stefan',
    titleRu: 'Полуостров Свети-Стефан',
    titleZh: '圣斯特凡亚得里亚半岛',
    locationEn: 'Budva & Coastal Riviera',
    locationSr: 'Budva i Primorje',
    locationEs: 'Riviera de Budva',
    locationDe: 'Budva & Küstenriviera',
    locationRu: 'Будванская Ривьера',
    locationZh: '布德瓦海岸线',
    src: '/assets/countries/montenegro-hero/budva.jpg',
  },
  {
    dayIndex: 3, // Wednesday — Lovćen & Cetinje
    dayNameEn: 'WEDNESDAY HIGHLIGHT',
    dayNameSr: 'SREDA IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL MIÉRCOLES',
    dayNameDe: 'MITTWOCHS-HIGHLIGHT',
    dayNameRu: 'СРЕДА В ФОКУСЕ',
    dayNameZh: '周三亮点',
    titleEn: 'Mount Lovćen & Kotor Serpentine',
    titleSr: 'Lovćen i Kotorske Serpentine',
    titleEs: 'Monte Lovćen y Serpentina de Kotor',
    titleDe: 'Berg Lovćen & Kotor-Serpentinen',
    titleRu: 'Гора Ловчен и Серпантин Котора',
    titleZh: '洛夫琴山与科托尔盘山公路',
    locationEn: 'Lovćen & Cetinje',
    locationSr: 'Lovćen i Cetinje',
    locationEs: 'Lovćen y Cetiña',
    locationDe: 'Lovćen & Cetinje',
    locationRu: 'Ловчен и Цетине',
    locationZh: '洛夫琴与采蒂涅',
    src: '/assets/countries/montenegro-hero/lovcen.jpg',
  },
  {
    dayIndex: 4, // Thursday — Durmitor & Tara North
    dayNameEn: 'THURSDAY HIGHLIGHT',
    dayNameSr: 'ČETVRTAK IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL JUEVES',
    dayNameDe: 'DONNERSTAGS-HIGHLIGHT',
    dayNameRu: 'ЧЕТВЕРГ В ФОКУСЕ',
    dayNameZh: '周四亮点',
    titleEn: 'Black Lake & Durmitor Peaks',
    titleSr: 'Crno Jezero i Vrhovi Durmitora',
    titleEs: 'Lago Negro y Cumbres de Durmitor',
    titleDe: 'Schwarzer See & Durmitor-Gipfel',
    titleRu: 'Чёрное Озеро и Вершины Дурмитора',
    titleZh: '黑湖与杜米托尔山峰',
    locationEn: 'Durmitor & Tara North',
    locationSr: 'Durmitor i Kanjon Tare',
    locationEs: 'Parque Nacional Durmitor y Tara',
    locationDe: 'Nationalpark Durmitor & Tara',
    locationRu: 'Дурмитор и Каньон Тары',
    locationZh: '杜米托尔与塔拉峡谷',
    src: '/assets/countries/montenegro-hero/durmitor.jpg',
  },
  {
    dayIndex: 5, // Friday — Skadar Lake & Podgorica
    dayNameEn: 'FRIDAY HIGHLIGHT',
    dayNameSr: 'PETAK IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL VIERNES',
    dayNameDe: 'FREITAGS-HIGHLIGHT',
    dayNameRu: 'ПЯТНИЦА В ФОКУСЕ',
    dayNameZh: '周五亮点',
    titleEn: 'Pavlova Strana & Lake Skadar',
    titleSr: 'Pavlova Strana i Skadarsko Jezero',
    titleEs: 'Pavlova Strana y Lago Skadar',
    titleDe: 'Pavlova Strana & Skutarisee',
    titleRu: 'Павлова Страна и Скадарское Озеро',
    titleZh: '帕夫洛瓦河湾与斯库台湖',
    locationEn: 'Skadar Lake & Podgorica',
    locationSr: 'Skadarsko Jezero i Podgorica',
    locationEs: 'Lago Skadar y Podgorica',
    locationDe: 'Skutarisee & Podgorica',
    locationRu: 'Скадарское Озеро и Подгорица',
    locationZh: '斯库台湖与波德戈里察',
    src: '/assets/countries/montenegro-hero/skadar.jpg',
  },
  {
    dayIndex: 6, // Saturday — Ulcinj & Bar Coast
    dayNameEn: 'SATURDAY HIGHLIGHT',
    dayNameSr: 'SUBOTA IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL SÁBADO',
    dayNameDe: 'SAMSTAGS-HIGHLIGHT',
    dayNameRu: 'СУББОТА В ФОКУСЕ',
    dayNameZh: '周六亮点',
    titleEn: 'Stari Bar Citadel & Olive Groves',
    titleSr: 'Stari Bar i Drevni Maslinjaci',
    titleEs: 'Ciudadela de Stari Bar y Olivares',
    titleDe: 'Zitadelle Stari Bar & Olivenhaine',
    titleRu: 'Цитадель Старый Бар и Оливковые Рощи',
    titleZh: '老巴尔古堡与千年橄榄林',
    locationEn: 'Ulcinj & Bar Coast',
    locationSr: 'Ulcinj i Barsko Primorje',
    locationEs: 'Costa de Ulcinj y Bar',
    locationDe: 'Küste von Ulcinj & Bar',
    locationRu: 'Побережье Улциня и Бара',
    locationZh: '乌尔齐尼与巴尔海岸',
    src: '/assets/countries/montenegro-hero/ulcinj.jpg',
  },
];

export const CROATIA_HERO_DAILY_COLLECTION: CountryDailyHeroCard[] = [
  {
    dayIndex: 0, // Sunday — Universal IDEMO Swiss Army Knife Emblem
    dayNameEn: 'SUNDAY FEATURE',
    dayNameSr: 'NEDJELJA IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL DOMINGO',
    dayNameDe: 'SONNTAGS-HIGHLIGHT',
    dayNameRu: 'ВОСКРЕСЕНЬЕ В ФОКУСЕ',
    dayNameZh: '周日精选',
    titleEn: 'Master Croatia Travel Pass Map',
    titleSr: 'Glavna Karta Hrvatske i Putna Propusnica',
    titleEs: 'Mapa Maestro y Pase de Viaje de Croacia',
    titleDe: 'Master-Karte Kroatien & Reisepass',
    titleRu: 'Главная Карта Хорватии и Проездной',
    titleZh: '克罗地亚全景旅行通票地图',
    locationEn: 'National Croatia Network',
    locationSr: 'Nacionalna Mreža Hrvatske',
    locationEs: 'Red Nacional de Croacia',
    locationDe: 'Nationales Netzwerk Kroatien',
    locationRu: 'Национальная Сеть Хорватии',
    locationZh: '克罗地亚国家网络',
    src: '/idemo_hero_custom.png?v=2',
    isCustomHeroPng: true,
  },
  {
    dayIndex: 1, // Monday — Dubrovnik & South Dalmatia
    dayNameEn: 'MONDAY HIGHLIGHT',
    dayNameSr: 'PONEDJELJAK IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL LUNES',
    dayNameDe: 'MONTAGS-HIGHLIGHT',
    dayNameRu: 'ПОНЕДЕЛЬНИК В ФОКУСЕ',
    dayNameZh: '周一亮点',
    titleEn: 'Dubrovnik Walls & Lokrum Island',
    titleSr: 'Dubrovačke Zidine i Otok Lokrum',
    titleEs: 'Murallas de Dubrovnik e Isla de Lokrum',
    titleDe: 'Stadtmauern von Dubrovnik & Insel Lokrum',
    titleRu: 'Стены Дубровника и Остров Локрум',
    titleZh: '杜布罗夫尼克古城墙与洛克鲁姆岛',
    locationEn: 'Dubrovnik & South Dalmatia',
    locationSr: 'Dubrovnik i Južna Dalmacija',
    locationEs: 'Dubrovnik y Dalmacia Sur',
    locationDe: 'Dubrovnik & Süddalmatien',
    locationRu: 'Дубровник и Южная Далмация',
    locationZh: '杜布罗夫尼克与南达尔马提亚',
    src: '/assets/countries/croatia-hero/dubrovnik.jpg',
  },
  {
    dayIndex: 2, // Tuesday — Split & Central Islands
    dayNameEn: 'TUESDAY HIGHLIGHT',
    dayNameSr: 'UTORAK IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL MARTES',
    dayNameDe: 'DIENSTAGS-HIGHLIGHT',
    dayNameRu: 'ВТОРНИК В ФОКУСЕ',
    dayNameZh: '周二亮点',
    titleEn: 'Diocletian’s Palace & Dalmatian Islands',
    titleSr: 'Dioklecijanova Palača i Dalmatinski Otoci',
    titleEs: 'Palacio de Diocleciano e Islas Dálmatas',
    titleDe: 'Diokletianpalast & Dalmatinische Inseln',
    titleRu: 'Дворец Диоклетиана и Острова Далмации',
    titleZh: '戴克里先宫与达尔马提亚群岛',
    locationEn: 'Split & Central Islands',
    locationSr: 'Split i Srednja Dalmacija',
    locationEs: 'Split e Islas Centrales',
    locationDe: 'Split & Mitteldalmatien',
    locationRu: 'Сплит и Центральные Острова',
    locationZh: '斯普利特与中部群岛',
    src: '/assets/countries/croatia-hero/split.jpg',
  },
  {
    dayIndex: 3, // Wednesday — Istria
    dayNameEn: 'WEDNESDAY HIGHLIGHT',
    dayNameSr: 'SRIJEDA IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL MIÉRCOLES',
    dayNameDe: 'MITTWOCHS-HIGHLIGHT',
    dayNameRu: 'СРЕДА В ФОКУСЕ',
    dayNameZh: '周三亮点',
    titleEn: 'Rovinj Campanile & Venetian Harbour',
    titleSr: 'Rovinjski Zvonik i Mletačka Luka',
    titleEs: 'Campanario de Rovinj y Puerto Veneciano',
    titleDe: 'Rovinj Glockenturm & Venezianischer Hafen',
    titleRu: 'Колокольня Ровиня и Венецианская Гавань',
    titleZh: '罗维尼钟楼与威尼斯海港',
    locationEn: 'Istria',
    locationSr: 'Istra',
    locationEs: 'Istria',
    locationDe: 'Istrien',
    locationRu: 'Истрия',
    locationZh: '伊斯特拉半岛',
    src: '/assets/countries/croatia-hero/istria.jpg',
  },
  {
    dayIndex: 4, // Thursday — Zagreb & Zagorje
    dayNameEn: 'THURSDAY HIGHLIGHT',
    dayNameSr: 'ČETVRTAK IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL JUEVES',
    dayNameDe: 'DONNERSTAGS-HIGHLIGHT',
    dayNameRu: 'ЧЕТВЕРГ В ФОКУСЕ',
    dayNameZh: '周四亮点',
    titleEn: 'Zagreb Upper Town & St. Mark’s Roof',
    titleSr: 'Gornji Grad i Crkva Sv. Marka',
    titleEs: 'Ciudad Alta de Zagreb y San Marcos',
    titleDe: 'Zagreber Oberstadt & St.-Markus-Kirche',
    titleRu: 'Верхний Город Загреба и Церковь Св. Марка',
    titleZh: '萨格勒布上城与圣马可教堂',
    locationEn: 'Zagreb & Zagorje',
    locationSr: 'Zagreb i Zagorje',
    locationEs: 'Zagreb y Zagorje',
    locationDe: 'Zagreb & Zagorje',
    locationRu: 'Загреб и Загорье',
    locationZh: '萨格勒布与扎戈列',
    src: '/assets/countries/croatia-hero/zagreb.jpg',
  },
  {
    dayIndex: 5, // Friday — Kvarner & Opatija
    dayNameEn: 'FRIDAY HIGHLIGHT',
    dayNameSr: 'PETAK IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL VIERNES',
    dayNameDe: 'FREITAGS-HIGHLIGHT',
    dayNameRu: 'ПЯТНИЦА В ФОКУСЕ',
    dayNameZh: '周五亮点',
    titleEn: 'Opatija Lungomare & Kvarner Villas',
    titleSr: 'Opatijski Lungomare i Kvarnerske Vile',
    titleEs: 'Paseo Lungomare de Opatija y Kvarner',
    titleDe: 'Opatija Lungomare & Kvarner Villen',
    titleRu: 'Набережная Лунгомаре в Опатии и Кварнер',
    titleZh: '奥帕蒂亚海滨长廊与克瓦内尔海湾',
    locationEn: 'Kvarner & Opatija',
    locationSr: 'Kvarner i Opatija',
    locationEs: 'Kvarner y Opatija',
    locationDe: 'Kvarner & Opatija',
    locationRu: 'Кварнер и Опатия',
    locationZh: '克瓦内尔与奥帕蒂亚',
    src: '/assets/countries/croatia-hero/kvarner.jpg',
  },
  {
    dayIndex: 6, // Saturday — Zadar & Plitvice Lakes
    dayNameEn: 'SATURDAY HIGHLIGHT',
    dayNameSr: 'SUBOTA IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL SÁBADO',
    dayNameDe: 'SAMSTAGS-HIGHLIGHT',
    dayNameRu: 'СУББОТА В ФОКУСЕ',
    dayNameZh: '周六亮点',
    titleEn: 'Plitvice Lakes Travertine Waterfalls',
    titleSr: 'Plitvička Jezera i Sedreni Slapovi',
    titleEs: 'Lagos de Plitvice y Cascadas de Travertino',
    titleDe: 'Plitvicer Seen & Travertin-Wasserfälle',
    titleRu: 'Плитвицкие Озёра и Водопады',
    titleZh: '普利特维采湖群与钙华瀑布',
    locationEn: 'Zadar & Plitvice Lakes',
    locationSr: 'Zadar i Plitvička Jezera',
    locationEs: 'Zadar y Lagos de Plitvice',
    locationDe: 'Zadar & Plitvicer Seen',
    locationRu: 'Задар и Плитвицкие Озёра',
    locationZh: '扎达尔与普利特维采湖',
    src: '/assets/countries/croatia-hero/zadar.jpg',
  },
];

export const HUNGARY_HERO_DAILY_COLLECTION: CountryDailyHeroCard[] = [
  {
    dayIndex: 0, // Sunday — Universal IDEMO Swiss Army Knife Emblem
    dayNameEn: 'SUNDAY FEATURE',
    dayNameHu: 'VASÁRNAPI KIEMELT',
    dayNameSr: 'NEDELJA IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL DOMINGO',
    dayNameDe: 'SONNTAGS-HIGHLIGHT',
    dayNameRu: 'ВОСКРЕСЕНЬЕ В ФОКУСЕ',
    dayNameZh: '周日精选',
    titleEn: 'Master Hungary Travel Pass Map',
    titleHu: 'Magyarország Főtérkép és Utazási Útlevél',
    titleSr: 'Glavna Karta Mađarske i Putna Propusnica',
    titleEs: 'Mapa Maestro y Pase de Viaje de Hungría',
    titleDe: 'Master-Karte Ungarn & Reisepass',
    titleRu: 'Главная Карта Венгрии и Проездной',
    titleZh: '匈牙利全景旅行通票地图',
    locationEn: 'National Hungary Network',
    locationHu: 'Országos Magyarországi Hálózat',
    locationSr: 'Nacionalna Mreža Mađarske',
    locationEs: 'Red Nacional de Hungría',
    locationDe: 'Nationales Netzwerk Ungarn',
    locationRu: 'Национальная Сеть Венгрии',
    locationZh: '匈牙利国家网络',
    src: '/idemo_hero_custom.png?v=2',
    isCustomHeroPng: true,
  },
  {
    dayIndex: 1, // Monday — Budapest & Danube Bend
    dayNameEn: 'MONDAY HIGHLIGHT',
    dayNameHu: 'HÉTFŐI KIEMELT',
    dayNameSr: 'PONEDELJAK IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL LUNES',
    dayNameDe: 'MONTAGS-HIGHLIGHT',
    dayNameRu: 'ПОНЕДЕЛЬНИК В ФОКУСЕ',
    dayNameZh: '周一亮点',
    titleEn: 'Budapest Parliament & Castle Hill',
    titleHu: 'Budapesti Országház és a Budai Várnegyed',
    titleSr: 'Budimpeštanski Parlament i Budimski zamak',
    titleEs: 'Parlamento de Budapest y Colina del Castillo',
    titleDe: 'Parlament Budapest & Burgviertel',
    titleRu: 'Парламент Будапешта и Крепостная гора',
    titleZh: '布达佩斯国会大厦与城堡山',
    locationEn: 'Budapest & Danube Bend',
    locationHu: 'Budapest és a Dunakanyar',
    locationSr: 'Budimpešta i okućnica Dunava',
    locationEs: 'Budapest y Recodo del Danubio',
    locationDe: 'Budapest & Donauknie',
    locationRu: 'Будапешт и Излучина Дуная',
    locationZh: '布达佩斯与多瑙河湾',
    src: '/assets/countries/hungary-hero/budapest.jpg',
  },
  {
    dayIndex: 2, // Tuesday — Lake Balaton & Tihany
    dayNameEn: 'TUESDAY HIGHLIGHT',
    dayNameHu: 'KEDDI KIEMELT',
    dayNameSr: 'UTORAK IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL MARTES',
    dayNameDe: 'DIENSTAGS-HIGHLIGHT',
    dayNameRu: 'ВТОРНИК В ФОКУСЕ',
    dayNameZh: '周二亮点',
    titleEn: 'Tihany Abbey & Lake Balaton Sailboats',
    titleHu: 'Tihanyi Apátság és a Balaton vitorlásai',
    titleSr: 'Opatija Tihanj i jedrilice na Balatonu',
    titleEs: 'Abadía de Tihany y Lago Balatón',
    titleDe: 'Abtei Tihany & Plattensee',
    titleRu: 'Аббатство Тихань и озеро Балатон',
    titleZh: '蒂豪尼修道院与巴拉顿湖',
    locationEn: 'Lake Balaton & Tihany',
    locationHu: 'Balaton és Tihany',
    locationSr: 'Jezero Balaton i Tihanj',
    locationEs: 'Lago Balatón y Tihany',
    locationDe: 'Balaton & Tihany',
    locationRu: 'Озеро Балатон и Тихань',
    locationZh: '巴拉顿湖与蒂豪尼半岛',
    src: '/assets/countries/hungary-hero/balaton.jpg',
  },
  {
    dayIndex: 3, // Wednesday — Tokaj & Zemplén Wine Country
    dayNameEn: 'WEDNESDAY HIGHLIGHT',
    dayNameHu: 'SZERDAI KIEMELT',
    dayNameSr: 'SREDA IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL MIÉRCOLES',
    dayNameDe: 'MITTWOCHS-HIGHLIGHT',
    dayNameRu: 'СРЕДА В ФОКУСЕ',
    dayNameZh: '周三亮点',
    titleEn: 'Tokaj Volcanic Vineyards & Aszú Cellars',
    titleHu: 'Tokaji vulkáni dűlők és aszúpincék',
    titleSr: 'Vinogradi Tokaja i podrumi Aszú vina',
    titleEs: 'Viñedos Volcánicos de Tokaj y Bodegas Aszú',
    titleDe: 'Weinberge von Tokaj & Aszú-Keller',
    titleRu: 'Вулканические виноградники Токая',
    titleZh: '托卡伊火山葡萄园与贵腐酒窖',
    locationEn: 'Tokaj & Zemplén Wine Country',
    locationHu: 'Tokaj-Hegyalja és Zemplén',
    locationSr: 'Tokaj i vinska regija Zemplen',
    locationEs: 'Tokaj y Zemplén',
    locationDe: 'Tokaj & Zemplén',
    locationRu: 'Токай и Земплен',
    locationZh: '托卡伊与泽姆普伦酒乡',
    src: '/assets/countries/hungary-hero/tokaj.jpg',
  },
  {
    dayIndex: 4, // Thursday — Eger, Bükk & Hortobágy
    dayNameEn: 'THURSDAY HIGHLIGHT',
    dayNameHu: 'CSÜTÖRTÖKI KIEMELT',
    dayNameSr: 'ČETVRTAK IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL JUEVES',
    dayNameDe: 'DONNERSTAGS-HIGHLIGHT',
    dayNameRu: 'ЧЕТВЕРГ В ФОКУСЕ',
    dayNameZh: '周四亮点',
    titleEn: 'Eger Baroque Citadel & Hortobágy Puszta',
    titleHu: 'Egri barokk belváros és a Hortobágyi puszta',
    titleSr: 'Barokni Eger i ravnica Hortobađ',
    titleEs: 'Ciudadela Barroca de Eger y Puszta de Hortobágy',
    titleDe: 'Barockstadt Eger & Hortobágy-Puszta',
    titleRu: 'Барочный Эгер и пуста Хортобадь',
    titleZh: '埃格尔巴洛克古城与霍尔托巴吉草原',
    locationEn: 'Eger, Bükk & Hortobágy',
    locationHu: 'Eger, Bükk és Hortobágy',
    locationSr: 'Eger, Bik i Hortobađ',
    locationEs: 'Eger, Bükk y Hortobágy',
    locationDe: 'Eger, Bükk & Hortobágy',
    locationRu: 'Эгер, Бюкк и Хортобадь',
    locationZh: '埃格尔、比克山与霍尔托巴吉',
    src: '/assets/countries/hungary-hero/eger.jpg',
  },
  {
    dayIndex: 5, // Friday — Pécs & Villány South
    dayNameEn: 'FRIDAY HIGHLIGHT',
    dayNameHu: 'PÉNTEKI KIEMELT',
    dayNameSr: 'PETAK IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL VIERNES',
    dayNameDe: 'FREITAGS-HIGHLIGHT',
    dayNameRu: 'ПЯТНИЦА В ФОКУСЕ',
    dayNameZh: '周五亮点',
    titleEn: 'Pécs Zsolnay Quarter & Villány Cellars',
    titleHu: 'Pécsi Zsolnay Negyed és villányi pincék',
    titleSr: 'Kvart Žolnai u Pečuju i podrumi Vilanja',
    titleEs: 'Barrio Zsolnay de Pécs y Bodegas de Villány',
    titleDe: 'Zsolnay-Viertel Pécs & Villány-Weinkeller',
    titleRu: 'Квартал Жолнаи в Пече и Виллань',
    titleZh: '佩奇乔纳伊艺术区与维拉尼酒窖',
    locationEn: 'Pécs & Villány South',
    locationHu: 'Pécs és Villány',
    locationSr: 'Pečuj i Vilanj',
    locationEs: 'Pécs y Villány',
    locationDe: 'Pécs & Villány',
    locationRu: 'Печ и Виллань',
    locationZh: '佩奇与维拉尼南部',
    src: '/assets/countries/hungary-hero/pecs.jpg',
  },
  {
    dayIndex: 6, // Saturday — Győr, Pannonhalma & Sopron
    dayNameEn: 'SATURDAY HIGHLIGHT',
    dayNameHu: 'SZOMBATI KIEMELT',
    dayNameSr: 'SUBOTA IZDVAJAMO',
    dayNameEs: 'DESTACADO DEL SÁBADO',
    dayNameDe: 'SAMSTAGS-HIGHLIGHT',
    dayNameRu: 'СУББОТА В ФОКУСЕ',
    dayNameZh: '周六亮点',
    titleEn: 'Pannonhalma Archabbey & Fertőd Palace',
    titleHu: 'Pannonhalmi Főapátság és a fertődi Esterházy-kastély',
    titleSr: 'Opatija Panonhalma i dvorac Esterhazi',
    titleEs: 'Archiabadía de Pannonhalma y Palacio Fertőd',
    titleDe: 'Erzabtei Pannonhalma & Schloss Esterházy',
    titleRu: 'Аббатство Паннонхалма и дворец Эстерхази',
    titleZh: '潘诺恩哈尔马千年修道院与埃斯特哈齐宫',
    locationEn: 'Győr, Pannonhalma & Sopron',
    locationHu: 'Győr, Pannonhalma és Sopron',
    locationSr: 'Đer, Panonhalma i Šopron',
    locationEs: 'Győr, Pannonhalma y Sopron',
    locationDe: 'Győr, Pannonhalma & Sopron',
    locationRu: 'Дьёр, Паннонхалма и Шопрон',
    locationZh: '杰尔、潘诺恩哈尔马与肖普朗',
    src: '/assets/countries/hungary-hero/pannonhalma.jpg',
  },
];

function buildDynamicCountryHeadline(countryName: string, language: string): TwoLineHeadline {
  const upper = countryName.trim().toUpperCase();
  switch (language) {
    case 'sr':
      return { line1: `ZATO ŠTO NAJBOLJE — ${upper}`, line2: 'TREBA DA BUDE LAKO PRONAĆI' };
    case 'hu':
      return { line1: `MERT ${upper} LEGJAVA`, line2: 'KÖNNYEN MEGTALÁLHATÓ KELL LEGYEN' };
    case 'es':
      return { line1: `PORQUE LO MEJOR DE ${upper}`, line2: 'DEBERÍA SER FÁCIL DE ENCONTRAR' };
    case 'de':
      return { line1: `WEIL DAS BESTE VON ${upper}`, line2: 'LEICHT ZU FINDEN SEIN SOLLTE' };
    case 'ru':
      return { line1: `ПОТОМУ ЧТО ЛУЧШЕЕ В ${upper}`, line2: 'ДОЛЖНО БЫТЬ ЛЕГКО НАЙТИ' };
    case 'zh':
      return { line1: `因为${countryName.trim()}最美好的一切`, line2: '本应触手可及' };
    case 'en':
    default:
      return { line1: `BECAUSE THE BEST OF ${upper}`, line2: 'SHOULD BE EASY TO FIND' };
  }
}

export function getWelcomeHeadlineForCountry(
  countryId: CountryId,
  language: string,
  serbiaFallback: TwoLineHeadline
): TwoLineHeadline {
  if (countryId === 'serbia') {
    return serbiaFallback;
  }
  const byCountry = COUNTRY_WELCOME_HEADLINES[countryId];
  if (byCountry) {
    return byCountry[language] || byCountry.en || serbiaFallback;
  }
  const dynamicCfg = findCountryConfigStrict(countryId);
  if (dynamicCfg) {
    const customLine = String(
      dynamicCfg.heroHeadline?.[language] || dynamicCfg.heroHeadline?.en || ''
    ).trim();
    if (customLine) {
      const splitIdx = customLine.toUpperCase().indexOf(' SHOULD BE ');
      if (splitIdx > 0) {
        return {
          line1: customLine.slice(0, splitIdx).trim(),
          line2: customLine.slice(splitIdx + 1).trim(),
        };
      }
      const parts = customLine.split(/\n|\s*\|\s*/).map((s) => s.trim()).filter(Boolean);
      if (parts.length >= 2) {
        return { line1: parts[0], line2: parts.slice(1).join(' ') };
      }
    }
    const localizedName =
      dynamicCfg.name[language] ||
      dynamicCfg.name.en ||
      dynamicCfg.nativeName ||
      countryId.toUpperCase();
    return buildDynamicCountryHeadline(localizedName, language);
  }
  return buildDynamicCountryHeadline(countryId, language);
}

export function getWelcomeDailyCollectionForCountry<T extends CountryDailyHeroCard>(
  countryId: CountryId,
  serbiaCollection: T[]
): CountryDailyHeroCard[] {
  if (countryId === 'serbia') {
    return serbiaCollection;
  }
  if (countryId === 'montenegro') {
    return MONTENEGRO_HERO_DAILY_COLLECTION;
  }
  if (countryId === 'croatia') {
    return CROATIA_HERO_DAILY_COLLECTION;
  }
  if (countryId === 'hungary') {
    return HUNGARY_HERO_DAILY_COLLECTION;
  }
  const dynamicCfg = findCountryConfigStrict(countryId);
  const nameEn = dynamicCfg?.brandTitle?.replace(/^IDEMO\s+/i, '') || countryId.toUpperCase();
  const artworkSrc =
    dynamicCfg?.wheelImage && !dynamicCfg.wheelImage.includes('serbia')
      ? dynamicCfg.wheelImage
      : '/idemo_hero_custom.png?v=2';
  const isCustomHeroPng = artworkSrc.includes('idemo_hero_custom.png');
  if (countryId === 'turkey') {
    return [
      {
        dayIndex: 0,
        dayNameEn: 'SUNDAY FEATURE',
        dayNameHu: 'VASÁRNAPI KIEMELT',
        dayNameSr: 'NEDELJA IZDVAJAMO',
        dayNameEs: 'DESTACADO DEL DOMINGO',
        dayNameDe: 'SONNTAGS-HIGHLIGHT',
        dayNameRu: 'ВОСКРЕСЕНЬЕ В ФОКУСЕ',
        dayNameZh: '周日精选',
        titleEn: 'Master Turkey Curated Edition',
        titleHu: 'Törökország Kurátori Kiadás',
        titleSr: 'Glavno Kurirano Izdanje Turske',
        titleEs: 'Edición Curada de Turquía',
        titleDe: 'Kuratierte Türkei-Ausgabe',
        titleRu: 'Главная Кураторская Коллекция Турции',
        titleZh: '土耳其编辑精选全景指南',
        locationEn: 'National Turkey Network',
        locationHu: 'Törökország Kurátori Hálózat',
        locationSr: 'Nacionalna Mreža Turske',
        locationEs: 'Red Curada de Turquía',
        locationDe: 'Kuratiertes Türkei-Netzwerk',
        locationRu: 'Национальная Сеть Турции',
        locationZh: '土耳其精选网络',
        src: '/idemo_hero_custom.png?v=2',
        isCustomHeroPng: true,
      },
      {
        dayIndex: 1,
        dayNameEn: 'MONDAY IN ISTANBUL',
        dayNameHu: 'HÉTFŐ ISZTAMBULBAN',
        dayNameSr: 'PONEDELJAK U ISTANBULU',
        dayNameEs: 'LUNES EN ESTAMBUL',
        dayNameDe: 'MONTAG IN ISTANBUL',
        dayNameRu: 'ПОНЕДЕЛЬНИК В СТАМБУЛЕ',
        dayNameZh: '周一 · 伊斯坦布尔',
        titleEn: 'Istanbul & The Bosphorus',
        titleHu: 'Isztambul és a Boszporusz',
        titleSr: 'Istanbul i Bosfor',
        titleEs: 'Estambul y el Bósforo',
        titleDe: 'Istanbul & der Bosporus',
        titleRu: 'Стамбул и Босфор',
        titleZh: '伊斯坦布尔与博斯普鲁斯海峡',
        locationEn: 'Historic Peninsula & Galata',
        locationHu: 'Történelmi Félsziget és Galata',
        locationSr: 'Istorijsko poluostrvo i Galata',
        locationEs: 'Península Histórica y Gálata',
        locationDe: 'Historische Halbinsel & Galata',
        locationRu: 'Исторический полуостров и Галата',
        locationZh: '历史半岛与加拉太',
        src: artworkSrc,
        isCustomHeroPng,
      },
      {
        dayIndex: 2,
        dayNameEn: 'TUESDAY IN CAPPADOCIA',
        dayNameHu: 'KEDD KAPPADÓKIÁBAN',
        dayNameSr: 'UTORAK U KAPADOKIJI',
        dayNameEs: 'MARTES EN CAPADOCIA',
        dayNameDe: 'DIENSTAG IN KAPPADOKIEN',
        dayNameRu: 'ВТОРНИК В КАППАДОКИИ',
        dayNameZh: '周二 · 卡帕多奇亚',
        titleEn: 'Cappadocia Rock Valleys',
        titleHu: 'Kappadókia sziklavölgyei',
        titleSr: 'Kamene doline Kapadokije',
        titleEs: 'Valles de Capadocia',
        titleDe: 'Felsentäler Kappadokiens',
        titleRu: 'Долины Каппадокии',
        titleZh: '卡帕多奇亚奇岩山谷',
        locationEn: 'Göreme, Uçhisar & Central Anatolia',
        locationHu: 'Göreme, Uçhisar és Közép-Anatólia',
        locationSr: 'Goreme, Učhisar i Centralna Anadolija',
        locationEs: 'Göreme, Uçhisar y Anatolia Central',
        locationDe: 'Göreme, Uçhisar & Zentralanatolien',
        locationRu: 'Гёреме, Учхисар и Центральная Анатолия',
        locationZh: '格雷梅、乌奇萨尔与安纳托利亚',
        src: artworkSrc,
        isCustomHeroPng,
      },
      {
        dayIndex: 3,
        dayNameEn: 'WEDNESDAY ON THE AEGEAN',
        dayNameHu: 'SZERDA AZ ÉGEI-PARTON',
        dayNameSr: 'SREDA NA EGEJU',
        dayNameEs: 'MIÉRCOLES EN EL EGEO',
        dayNameDe: 'MITTWOCH AN DER ÄGÄIS',
        dayNameRu: 'СРЕДА НА ЭГЕЙСКОМ ПОБЕРЕЖЬЕ',
        dayNameZh: '周三 · 爱琴海海岸',
        titleEn: 'Ephesus & Aegean Vineyards',
        titleHu: 'Epheszosz és az égei borvidék',
        titleSr: 'Efes i egejski vinogradi',
        titleEs: 'Éfeso y Viñedos del Egeo',
        titleDe: 'Ephesos & Ägäis-Weingüter',
        titleRu: 'Эфес и винодельни Эгеиды',
        locationEn: 'Ephesus, Urla & Alaçatı',
        locationHu: 'Epheszosz, Urla és Alaçatı',
        locationSr: 'Efes, Urla i Alačati',
        locationEs: 'Éfeso, Urla y Alaçatı',
        locationDe: 'Ephesos, Urla & Alaçatı',
        locationRu: 'Эфес, Урла и Алачаты',
        locationZh: '以弗所、乌尔拉与阿拉恰特',
        src: artworkSrc,
        isCustomHeroPng,
      },
      {
        dayIndex: 4,
        dayNameEn: 'THURSDAY ON THE TURQUOISE COAST',
        dayNameHu: 'CSÜTÖRTÖK A TÜRKIZ-PARTON',
        dayNameSr: 'ČETVRTAK NA TIRKIZNOJ OBALI',
        dayNameEs: 'JUEVES EN LA COSTA TURQUESA',
        dayNameDe: 'DONNERSTAG AN DER TÜRKISKÜSTE',
        dayNameRu: 'ЧЕТВЕРГ НА БИРЮЗОВОМ БЕРЕГУ',
        dayNameZh: '周四 · 绿松石海岸',
        titleEn: 'Lycia & Sunken Coves',
        titleHu: 'Lükia és rejtett öblök',
        titleSr: 'Likija i skrivene uvale',
        titleEs: 'Licia y Calas Turquesas',
        titleDe: 'Lykien & einsame Buchten',
        titleRu: 'Ликия и бирюзовые бухты',
        titleZh: '吕基亚与秘境海湾',
        locationEn: 'Kaş, Kekova & Fethiye',
        locationHu: 'Kaş, Kekova és Fethiye',
        locationSr: 'Kaš, Kekova i Fetije',
        locationEs: 'Kaş, Kekova y Fethiye',
        locationDe: 'Kaş, Kekova & Fethiye',
        locationRu: 'Каш, Кекова и Фетхие',
        locationZh: '卡什、凯科瓦与费特希耶',
        src: artworkSrc,
        isCustomHeroPng,
      },
      {
        dayIndex: 5,
        dayNameEn: 'FRIDAY IN ANATOLIA',
        dayNameHu: 'PÉNTEK ANATÓLIÁBAN',
        dayNameSr: 'PETAK U ANADOLIJI',
        dayNameEs: 'VIERNES EN ANATOLIA',
        dayNameDe: 'FREITAG IN ANATOLIEN',
        dayNameRu: 'ПЯТНИЦА В АНАТОЛИИ',
        dayNameZh: '周五 · 安纳托利亚',
        titleEn: 'Pamukkale & Ancient Hierapolis',
        titleHu: 'Pamukkale és az ókori Hierapolisz',
        titleSr: 'Pamukale i drevni Hijerapolis',
        titleEs: 'Pamukkale y la Antigua Hierápolis',
        titleDe: 'Pamukkale & das antike Hierapolis',
        titleRu: 'Памуккале и древний Иераполис',
        titleZh: '棉花堡与希拉波利斯古城',
        locationEn: 'Denizli & Thermal Terraces',
        locationHu: 'Denizli és mészkőteraszok',
        locationSr: 'Denizli i termalne terase',
        locationEs: 'Denizli y Terrazas Termales',
        locationDe: 'Denizli & Sinterterrassen',
        locationRu: 'Денизли и термальные террасы',
        locationZh: '代尼兹利与钙华温泉梯田',
        src: artworkSrc,
        isCustomHeroPng,
      },
      {
        dayIndex: 6,
        dayNameEn: 'SATURDAY IN MESOPOTAMIA',
        dayNameHu: 'SZOMBAT MEZOPOTÁMIÁBAN',
        dayNameSr: 'SUBOTA U MESOPOTAMIJI',
        dayNameEs: 'SÁBADO EN MESOPOTAMIA',
        dayNameDe: 'SAMSTAG IN MESOPOTAMIEN',
        dayNameRu: 'СУББОТА В МЕСОПОТАМИИ',
        dayNameZh: '周六 · 美索不达米亚',
        titleEn: 'Gaziantep & Göbekli Tepe',
        titleHu: 'Gaziantep és Göbekli Tepe',
        titleSr: 'Gaziantep i Gebekli Tepe',
        titleEs: 'Gaziantep y Göbekli Tepe',
        titleDe: 'Gaziantep & Göbekli Tepe',
        titleRu: 'Газиантеп и Гёбекли-Тепе',
        titleZh: '加济安泰普与哥贝克力石阵',
        locationEn: 'Southeastern Culinary & Neolithic Heritage',
        locationHu: 'Délkelet-Anatólia gasztronómiája és öröksége',
        locationSr: 'Jugoistočna gastronomija i drevno nasleđe',
        locationEs: 'Patrimonio culinario y neolítico del sureste',
        locationDe: 'Südostanatolische Küche & Weltkulturerbe',
        locationRu: 'Гастрономия и древнейшее наследие юго-востока',
        locationZh: '东南安纳托利亚美食与史前遗迹',
        src: artworkSrc,
        isCustomHeroPng,
      },
    ];
  }
  return [
    {
      dayIndex: 0,
      dayNameEn: 'CURATED EDITION',
      dayNameHu: 'KURÁTORI KIADÁS',
      dayNameSr: 'KURIRANO IZDANJE',
      dayNameEs: 'EDICIÓN CURADA',
      dayNameDe: 'KURATIERTE AUSGABE',
      dayNameRu: 'КУРАТОРСКОЕ ИЗДАНИЕ',
      dayNameZh: '编辑精选版',
      titleEn: `IDEMO ${nameEn}`,
      titleHu: `IDEMO ${nameEn}`,
      titleSr: `IDEMO ${nameEn}`,
      titleEs: `IDEMO ${nameEn}`,
      titleDe: `IDEMO ${nameEn}`,
      titleRu: `IDEMO ${nameEn}`,
      titleZh: `IDEMO ${nameEn}`,
      locationEn: `${nameEn} Curated Network`,
      locationHu: `${nameEn} Hálózat`,
      locationSr: `${nameEn} Mreža`,
      locationEs: `Red Curada de ${nameEn}`,
      locationDe: `${nameEn} Netzwerk`,
      locationRu: `Сеть ${nameEn}`,
      locationZh: `${nameEn} 精选网络`,
      src: artworkSrc,
      isCustomHeroPng,
    },
  ];
}

export interface CountrySwitchCopy {
  switchLabel: string;
  curationKicker: string;
  curationTitle: (countryName: string) => string;
  curationBody: (countryName: string) => string;
  regionsLabel: string;
  switchCountryCta: string;
  exploreSerbiaCta: string;
}

export const COUNTRY_SWITCH_COPY: Record<string, CountrySwitchCopy> = {
  en: {
    switchLabel: 'Countries',
    curationKicker: 'IDEMO Studio · Active Curation',
    curationTitle: (name) => `${name} Editorial Edition`,
    curationBody: (name) =>
      `${name} is active in our curation studio. As vetted local recommendations and partners are published, they appear here automatically—with zero cross-country bleed.`,
    regionsLabel: 'Canonical regions',
    switchCountryCta: 'Switch Country',
    exploreSerbiaCta: 'Explore Serbia Live',
  },
  hu: {
    switchLabel: 'Országok',
    curationKicker: 'IDEMO Studio · Aktív válogatás',
    curationTitle: (name) => `${name} – Szerkesztőségi kiadás`,
    curationBody: (name) =>
      `${name} aktív a szerkesztőségi stúdiónkban. Az ellenőrzött helyi ajánlások és partnerek közzétételük után automatikusan megjelennek itt.`,
    regionsLabel: 'Hivatalos régiók',
    switchCountryCta: 'Ország váltása',
    exploreSerbiaCta: 'Szerbia felfedezése',
  },
  sr: {
    switchLabel: 'Države',
    curationKicker: 'IDEMO Studio · Aktivna selekcija',
    curationTitle: (name) => `${name} — Uredničko izdanje`,
    curationBody: (name) =>
      `${name} je aktivna u našem uredničkom studiju. Čim proverene lokalne preporuke i partneri budu objavljeni, automatski se prikazuju ovde.`,
    regionsLabel: 'Kanonizovane regije',
    switchCountryCta: 'Promeni državu',
    exploreSerbiaCta: 'Istraži Srbiju uživo',
  },
  es: {
    switchLabel: 'Países',
    curationKicker: 'IDEMO Studio · Curaduría activa',
    curationTitle: (name) => `Edición Editorial · ${name}`,
    curationBody: (name) =>
      `${name} está activa en nuestro estudio editorial. Las recomendaciones y socios verificados aparecerán aquí automáticamente en cuanto se publiquen.`,
    regionsLabel: 'Regiones canónicas',
    switchCountryCta: 'Cambiar país',
    exploreSerbiaCta: 'Explorar Serbia en vivo',
  },
  de: {
    switchLabel: 'Länder',
    curationKicker: 'IDEMO Studio · Aktive Kuration',
    curationTitle: (name) => `Redaktionsausgabe · ${name}`,
    curationBody: (name) =>
      `${name} ist in unserem Kurationsstudio aktiv. Geprüfte Empfehlungen und lokale Partner erscheinen hier automatisch nach der Veröffentlichung.`,
    regionsLabel: 'Kanonische Regionen',
    switchCountryCta: 'Land wechseln',
    exploreSerbiaCta: 'Serbien live entdecken',
  },
  ru: {
    switchLabel: 'Страны',
    curationKicker: 'IDEMO Studio · Активный отбор',
    curationTitle: (name) => `Редакция · ${name}`,
    curationBody: (name) =>
      `${name} активна в редакционной студии. Проверенные рекомендации и партнёры появятся здесь автоматически после публикации.`,
    regionsLabel: 'Основные регионы',
    switchCountryCta: 'Сменить страну',
    exploreSerbiaCta: 'Открыть Сербию',
  },
  zh: {
    switchLabel: '国家',
    curationKicker: 'IDEMO Studio · 精选筹备中',
    curationTitle: (name) => `${name} 编辑精选版`,
    curationBody: (name) =>
      `${name} 已在编辑工作室启用。经审核的本地推荐与合作伙伴发布后将自动呈现于此。`,
    regionsLabel: '核心区域',
    switchCountryCta: '切换国家',
    exploreSerbiaCta: '探索塞尔维亚实时指南',
  },
};
