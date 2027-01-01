/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  getCanonicalRegionLabel,
  getPartnerTaxSpec,
  type CanonicalRegionId,
  type ServiceCoverageScope,
  type TransportArrangement,
  type TransportCapacityCategory,
} from './partnerPassportConfig';
import { findCountryConfigStrict } from '../config/countries';

export type PartnerPassportLang = 'sr' | 'en' | 'hu' | 'de' | 'es' | 'ru' | 'zh';

export interface PartnerPassportSummaryInput {
  lang: string;
  countryId?: string;
  partnerType: 'Individual' | 'Organisation';
  introText: string;
  hasPhoto: boolean;
  photoConsent: boolean;
  reviewStatus: string;
  reviewNote?: string | null;
  hasUnsavedChanges?: boolean;
  phone: string;
  email: string;
  guideLicence: string;
  website: string;
  pib: string;
  noticeWindow: string;
  languages: string[];
  transportArrangement: TransportArrangement | null;
  transportCapacities: TransportCapacityCategory[];
  canonicalRegion: string;
  serviceCoverageScope: ServiceCoverageScope | null;
  serviceCoverageRegions: CanonicalRegionId[] | null;
}

export interface PartnerPassportOverviewSummaries {
  introPhoto: string;
  contactLicence: string;
  transportNoticeLanguages: string;
  baseCoverage: string;
}

function normalizeLang(lang: string): PartnerPassportLang {
  const code = (lang || 'sr').trim().toLowerCase().slice(0, 2);
  if (code === 'hr' || code === 'me' || code === 'bs') return 'sr';
  if (
    code === 'sr' ||
    code === 'en' ||
    code === 'hu' ||
    code === 'de' ||
    code === 'es' ||
    code === 'ru' ||
    code === 'zh'
  ) {
    return code;
  }
  return 'en';
}

const LANGUAGE_DISPLAY_NAMES: Record<PartnerPassportLang, Record<string, string>> = {
  sr: {
    Serbian: 'srpski',
    Montenegrin: 'crnogorski',
    Croatian: 'hrvatski',
    Hungarian: 'mađarski',
    English: 'engleski',
    German: 'nemački',
    Russian: 'ruski',
    Italian: 'italijanski',
    French: 'francuski',
    Spanish: 'španski',
    Greek: 'grčki',
    Turkish: 'turski',
    Chinese: 'kineski',
  },
  en: {
    Serbian: 'Serbian',
    Montenegrin: 'Montenegrin',
    Croatian: 'Croatian',
    Hungarian: 'Hungarian',
    English: 'English',
    German: 'German',
    Russian: 'Russian',
    Italian: 'Italian',
    French: 'French',
    Spanish: 'Spanish',
    Greek: 'Greek',
    Turkish: 'Turkish',
    Chinese: 'Chinese',
  },
  hu: {
    Serbian: 'szerb',
    Montenegrin: 'montenegrói',
    Croatian: 'horvát',
    Hungarian: 'magyar',
    English: 'angol',
    German: 'német',
    Russian: 'orosz',
    Italian: 'olasz',
    French: 'francia',
    Spanish: 'spanyol',
    Greek: 'görög',
    Turkish: 'török',
    Chinese: 'kínai',
  },
  de: {
    Serbian: 'Serbisch',
    Montenegrin: 'Montenegrinisch',
    Croatian: 'Kroatisch',
    Hungarian: 'Ungarisch',
    English: 'Englisch',
    German: 'Deutsch',
    Russian: 'Russisch',
    Italian: 'Italienisch',
    French: 'Französisch',
    Spanish: 'Spanisch',
    Greek: 'Griechisch',
    Turkish: 'Türkisch',
    Chinese: 'Chinesisch',
  },
  es: {
    Serbian: 'serbio',
    Montenegrin: 'montenegrino',
    Croatian: 'croata',
    Hungarian: 'húngaro',
    English: 'inglés',
    German: 'alemán',
    Russian: 'ruso',
    Italian: 'italiano',
    French: 'francés',
    Spanish: 'español',
    Greek: 'griego',
    Turkish: 'turco',
    Chinese: 'chino',
  },
  ru: {
    Serbian: 'сербский',
    Montenegrin: 'черногорский',
    Croatian: 'хорватский',
    Hungarian: 'венгерский',
    English: 'английский',
    German: 'немецкий',
    Russian: 'русский',
    Italian: 'итальянский',
    French: 'французский',
    Spanish: 'испанский',
    Greek: 'греческий',
    Turkish: 'турецкий',
    Chinese: 'китайский',
  },
  zh: {
    Serbian: '塞尔维亚语',
    Montenegrin: '黑山语',
    Croatian: '克罗地亚语',
    Hungarian: '匈牙利语',
    English: '英语',
    German: '德语',
    Russian: '俄语',
    Italian: '意大利语',
    French: '法语',
    Spanish: '西班牙语',
    Greek: '希腊语',
    Turkish: '土耳其语',
    Chinese: '中文',
  },
};

const SHORT_REGION_NAMES: Record<PartnerPassportLang, Record<string, string>> = {
  sr: {
    'sa-belgrade-001': 'Beograd',
    'sa-novisad-002': 'Novi Sad',
    'sa-west-003': 'Zapadna Srbija',
    'sa-sumadija-004': 'Šumadija',
    'sa-east-005': 'Istočna Srbija',
    'sa-south-006': 'Niš',
    'sa-me-boka-kotor': 'Boka i Kotor',
    'sa-me-budva-riviera': 'Budva i Primorje',
    'sa-me-lovcen-cetinje': 'Lovćen i Cetinje',
    'sa-me-durmitor-tara': 'Durmitor i Tara',
    'sa-me-skadar-podgorica': 'Skadar i Podgorica',
    'sa-me-ulcinj-bar': 'Ulcinj i Bar',
    'sa-hr-dubrovnik-south': 'Dubrovnik i Jug',
    'sa-hr-split-dalmatia': 'Split i Dalmacija',
    'sa-hr-istria-rovinj': 'Istra i Rovinj',
    'sa-hr-zagreb-continental': 'Zagreb i Zagorje',
    'sa-hr-kvarner-opatija': 'Kvarner i Opatija',
    'sa-hr-zadar-plitvice': 'Zadar i Plitvice',
    'sa-hu-budapest-danube': 'Budimpešta i Dunav',
    'sa-hu-balaton-tihany': 'Balaton i Tihanj',
    'sa-hu-tokaj-northeast': 'Tokaj i Zemplen',
    'sa-hu-eger-bukk': 'Eger i Bik',
    'sa-hu-pecs-villany': 'Pečuj i Vilanj',
    'sa-hu-gyor-pannonhalma': 'Đer i Panonhalma',
    'sa-es-madrid': 'Madrid i Kastilja',
    'sa-es-andalusia': 'Andaluzija',
    'sa-es-catalonia': 'Katalonija',
    'sa-es-basque-north': 'Baskija i sever',
    'sa-es-islands': 'Baleari i Kanari',
    'sa-it-rome-lazio': 'Rim i Lacio',
    'sa-it-florence-tuscany': 'Firenca i Toskana',
    'sa-it-venice-dolomites': 'Venecija i Dolomiti',
    'sa-it-milan-lakes': 'Milano i jezera',
    'sa-it-south-islands': 'Jug i ostrva',
    'sa-gr-athens-attica': 'Atina i Atika',
    'sa-gr-cyclades': 'Kikladi',
    'sa-gr-crete': 'Krit',
    'sa-gr-peloponnese': 'Peloponez',
    'sa-gr-northern-greece': 'Meteori i sever',
    'sa-tr-istanbul-bosphorus': 'Istanbul i Bosfor',
    'sa-tr-cappadocia-anatolia': 'Kapadokija i Anadolija',
    'sa-tr-aegean-ephesus': 'Egej i Efes',
    'sa-tr-turquoise-lycia': 'Tirkizna obala i Likija',
    'sa-tr-gaziantep-southeast': 'Gaziantep i jugoistok',
  },
  en: {
    'sa-belgrade-001': 'Belgrade',
    'sa-novisad-002': 'Novi Sad',
    'sa-west-003': 'Western Serbia',
    'sa-sumadija-004': 'Šumadija',
    'sa-east-005': 'Eastern Serbia',
    'sa-south-006': 'Niš',
    'sa-me-boka-kotor': 'Boka & Kotor',
    'sa-me-budva-riviera': 'Budva Riviera',
    'sa-me-lovcen-cetinje': 'Lovćen & Cetinje',
    'sa-me-durmitor-tara': 'Durmitor & Tara',
    'sa-me-skadar-podgorica': 'Skadar & Podgorica',
    'sa-me-ulcinj-bar': 'Ulcinj & Bar',
    'sa-hr-dubrovnik-south': 'Dubrovnik & South',
    'sa-hr-split-dalmatia': 'Split & Dalmatia',
    'sa-hr-istria-rovinj': 'Istria & Rovinj',
    'sa-hr-zagreb-continental': 'Zagreb & Zagorje',
    'sa-hr-kvarner-opatija': 'Kvarner & Opatija',
    'sa-hr-zadar-plitvice': 'Zadar & Plitvice',
    'sa-hu-budapest-danube': 'Budapest & Danube',
    'sa-hu-balaton-tihany': 'Balaton & Tihany',
    'sa-hu-tokaj-northeast': 'Tokaj & Zemplén',
    'sa-hu-eger-bukk': 'Eger & Bükk',
    'sa-hu-pecs-villany': 'Pécs & Villány',
    'sa-hu-gyor-pannonhalma': 'Győr & Pannonhalma',
    'sa-es-madrid': 'Madrid & Castile',
    'sa-es-andalusia': 'Andalusia',
    'sa-es-catalonia': 'Catalonia',
    'sa-es-basque-north': 'Basque & North',
    'sa-es-islands': 'Balearic & Canary Islands',
    'sa-it-rome-lazio': 'Rome & Lazio',
    'sa-it-florence-tuscany': 'Florence & Tuscany',
    'sa-it-venice-dolomites': 'Venice & Dolomites',
    'sa-it-milan-lakes': 'Milan & Lakes',
    'sa-it-south-islands': 'South & Islands',
    'sa-gr-athens-attica': 'Athens & Attica',
    'sa-gr-cyclades': 'Cyclades',
    'sa-gr-crete': 'Crete',
    'sa-gr-peloponnese': 'Peloponnese',
    'sa-gr-northern-greece': 'Meteora & North',
    'sa-tr-istanbul-bosphorus': 'Istanbul & Bosphorus',
    'sa-tr-cappadocia-anatolia': 'Cappadocia & Anatolia',
    'sa-tr-aegean-ephesus': 'Aegean & Ephesus',
    'sa-tr-turquoise-lycia': 'Turquoise Coast & Lycia',
    'sa-tr-gaziantep-southeast': 'Gaziantep & Southeast',
  },
  hu: {
    'sa-belgrade-001': 'Belgrád',
    'sa-novisad-002': 'Újvidék',
    'sa-west-003': 'Nyugat-Szerbia',
    'sa-sumadija-004': 'Šumadija',
    'sa-east-005': 'Kelet-Szerbia',
    'sa-south-006': 'Niš',
    'sa-me-boka-kotor': 'Kotori-öböl',
    'sa-me-budva-riviera': 'Budva Riviéra',
    'sa-me-lovcen-cetinje': 'Lovćen és Cetinje',
    'sa-me-durmitor-tara': 'Durmitor és Tara',
    'sa-me-skadar-podgorica': 'Skadari-tó és Podgorica',
    'sa-me-ulcinj-bar': 'Ulcinj és Bar',
    'sa-hr-dubrovnik-south': 'Dubrovnik és Dél-Dalmácia',
    'sa-hr-split-dalmatia': 'Split és Dalmácia',
    'sa-hr-istria-rovinj': 'Isztria és Rovinj',
    'sa-hr-zagreb-continental': 'Zágráb és Zagorje',
    'sa-hr-kvarner-opatija': 'Kvarner és Abbázia',
    'sa-hr-zadar-plitvice': 'Zára és Plitvice',
    'sa-hu-budapest-danube': 'Budapest és Dunakanyar',
    'sa-hu-balaton-tihany': 'Balaton és Tihany',
    'sa-hu-tokaj-northeast': 'Tokaj és Zemplén',
    'sa-hu-eger-bukk': 'Eger és Bükk',
    'sa-hu-pecs-villany': 'Pécs és Villány',
    'sa-hu-gyor-pannonhalma': 'Győr és Pannonhalma',
    'sa-es-madrid': 'Madrid és Kasztília',
    'sa-es-andalusia': 'Andalúzia',
    'sa-es-catalonia': 'Katalónia',
    'sa-es-basque-north': 'Baszkföld és Észak',
    'sa-es-islands': 'Baleár- és Kanári-szigetek',
    'sa-it-rome-lazio': 'Róma és Lazio',
    'sa-it-florence-tuscany': 'Firenze és Toszkána',
    'sa-it-venice-dolomites': 'Velence és Dolomitok',
    'sa-it-milan-lakes': 'Milánó és Tavak',
    'sa-it-south-islands': 'Dél és Szigetek',
    'sa-gr-athens-attica': 'Athén és Attika',
    'sa-gr-cyclades': 'Kükládok',
    'sa-gr-crete': 'Kréta',
    'sa-gr-peloponnese': 'Peloponnészosz',
    'sa-gr-northern-greece': 'Meteora és Észak',
    'sa-tr-istanbul-bosphorus': 'Isztambul és Boszporusz',
    'sa-tr-cappadocia-anatolia': 'Kappadókia és Anatólia',
    'sa-tr-aegean-ephesus': 'Égei-part és Efezus',
    'sa-tr-turquoise-lycia': 'Türkiz-part és Lükia',
    'sa-tr-gaziantep-southeast': 'Gaziantep és Délkelet',
  },
  de: {
    'sa-belgrade-001': 'Belgrad',
    'sa-novisad-002': 'Novi Sad',
    'sa-west-003': 'Westserbien',
    'sa-sumadija-004': 'Šumadija',
    'sa-east-005': 'Ostserbien',
    'sa-south-006': 'Niš',
    'sa-me-boka-kotor': 'Bucht von Kotor',
    'sa-me-budva-riviera': 'Budva Riviera',
    'sa-me-lovcen-cetinje': 'Lovćen & Cetinje',
    'sa-me-durmitor-tara': 'Durmitor & Tara',
    'sa-me-skadar-podgorica': 'Skutarisee & Podgorica',
    'sa-me-ulcinj-bar': 'Ulcinj & Bar',
    'sa-hr-dubrovnik-south': 'Dubrovnik & Süden',
    'sa-hr-split-dalmatia': 'Split & Dalmatien',
    'sa-hr-istria-rovinj': 'Istrien & Rovinj',
    'sa-hr-zagreb-continental': 'Zagreb & Zagorje',
    'sa-hr-kvarner-opatija': 'Kvarner & Opatija',
    'sa-hr-zadar-plitvice': 'Zadar & Plitvice',
    'sa-hu-budapest-danube': 'Budapest & Donauknie',
    'sa-hu-balaton-tihany': 'Balaton & Tihany',
    'sa-hu-tokaj-northeast': 'Tokaj & Zemplén',
    'sa-hu-eger-bukk': 'Eger & Bükk',
    'sa-hu-pecs-villany': 'Pécs & Villány',
    'sa-hu-gyor-pannonhalma': 'Győr & Pannonhalma',
    'sa-es-madrid': 'Madrid & Kastilien',
    'sa-es-andalusia': 'Andalusien',
    'sa-es-catalonia': 'Katalonien',
    'sa-es-basque-north': 'Baskenland & Norden',
    'sa-es-islands': 'Balearen & Kanaren',
    'sa-it-rome-lazio': 'Rom & Latium',
    'sa-it-florence-tuscany': 'Florenz & Toskana',
    'sa-it-venice-dolomites': 'Venedig & Dolomiten',
    'sa-it-milan-lakes': 'Mailand & Seen',
    'sa-it-south-islands': 'Süden & Inseln',
    'sa-gr-athens-attica': 'Athen & Attika',
    'sa-gr-cyclades': 'Kykladen',
    'sa-gr-crete': 'Kreta',
    'sa-gr-peloponnese': 'Peloponnes',
    'sa-gr-northern-greece': 'Meteora & Norden',
    'sa-tr-istanbul-bosphorus': 'Istanbul & Bosporus',
    'sa-tr-cappadocia-anatolia': 'Kappadokien & Anatolien',
    'sa-tr-aegean-ephesus': 'Ägäis & Ephesos',
    'sa-tr-turquoise-lycia': 'Türkisküste & Lykien',
    'sa-tr-gaziantep-southeast': 'Gaziantep & Südosten',
  },
  es: {
    'sa-belgrade-001': 'Belgrado',
    'sa-novisad-002': 'Novi Sad',
    'sa-west-003': 'Serbia Occidental',
    'sa-sumadija-004': 'Šumadija',
    'sa-east-005': 'Serbia Oriental',
    'sa-south-006': 'Niš',
    'sa-me-boka-kotor': 'Bahía de Kotor',
    'sa-me-budva-riviera': 'Riviera de Budva',
    'sa-me-lovcen-cetinje': 'Lovćen y Cetinje',
    'sa-me-durmitor-tara': 'Durmitor y Tara',
    'sa-me-skadar-podgorica': 'Skadar y Podgorica',
    'sa-me-ulcinj-bar': 'Ulcinj y Bar',
    'sa-hr-dubrovnik-south': 'Dubrovnik y Sur',
    'sa-hr-split-dalmatia': 'Split y Dalmacia',
    'sa-hr-istria-rovinj': 'Istria y Rovinj',
    'sa-hr-zagreb-continental': 'Zagreb y Zagorje',
    'sa-hr-kvarner-opatija': 'Kvarner y Opatija',
    'sa-hr-zadar-plitvice': 'Zadar y Plitvice',
    'sa-hu-budapest-danube': 'Budapest y Danubio',
    'sa-hu-balaton-tihany': 'Balatón y Tihany',
    'sa-hu-tokaj-northeast': 'Tokaj y Zemplén',
    'sa-hu-eger-bukk': 'Eger y Bükk',
    'sa-hu-pecs-villany': 'Pécs y Villány',
    'sa-hu-gyor-pannonhalma': 'Győr y Pannonhalma',
    'sa-es-madrid': 'Madrid y Castilla',
    'sa-es-andalusia': 'Andalucía',
    'sa-es-catalonia': 'Cataluña',
    'sa-es-basque-north': 'País Vasco y Norte',
    'sa-es-islands': 'Baleares y Canarias',
    'sa-it-rome-lazio': 'Roma y Lacio',
    'sa-it-florence-tuscany': 'Florencia y Toscana',
    'sa-it-venice-dolomites': 'Venecia y Dolomitas',
    'sa-it-milan-lakes': 'Milán y Lagos',
    'sa-it-south-islands': 'Sur e Islas',
    'sa-gr-athens-attica': 'Atenas y Ática',
    'sa-gr-cyclades': 'Cícladas',
    'sa-gr-crete': 'Creta',
    'sa-gr-peloponnese': 'Peloponeso',
    'sa-gr-northern-greece': 'Meteora y Norte',
    'sa-tr-istanbul-bosphorus': 'Estambul y Bósforo',
    'sa-tr-cappadocia-anatolia': 'Capadocia y Anatolia',
    'sa-tr-aegean-ephesus': 'Egeo y Éfeso',
    'sa-tr-turquoise-lycia': 'Costa Turquesa y Licia',
    'sa-tr-gaziantep-southeast': 'Gaziantep y Sureste',
  },
  ru: {
    'sa-belgrade-001': 'Белград',
    'sa-novisad-002': 'Нови-Сад',
    'sa-west-003': 'Западная Сербия',
    'sa-sumadija-004': 'Шумадия',
    'sa-east-005': 'Восточная Сербия',
    'sa-south-006': 'Ниш',
    'sa-me-boka-kotor': 'Бока и Котор',
    'sa-me-budva-riviera': 'Будванская ривьера',
    'sa-me-lovcen-cetinje': 'Ловчен и Цетине',
    'sa-me-durmitor-tara': 'Дурмитор и Тара',
    'sa-me-skadar-podgorica': 'Скадар и Подгорица',
    'sa-me-ulcinj-bar': 'Улцинь и Бар',
    'sa-hr-dubrovnik-south': 'Дубровник и Юг',
    'sa-hr-split-dalmatia': 'Сплит и Далмация',
    'sa-hr-istria-rovinj': 'Истрия и Ровинь',
    'sa-hr-zagreb-continental': 'Загреб и Загорье',
    'sa-hr-kvarner-opatija': 'Кварнер и Опатия',
    'sa-hr-zadar-plitvice': 'Задар и Плитвице',
    'sa-hu-budapest-danube': 'Будапешт и Дунай',
    'sa-hu-balaton-tihany': 'Балатон и Тихань',
    'sa-hu-tokaj-northeast': 'Токай и Земплен',
    'sa-hu-eger-bukk': 'Эгер и Бюкк',
    'sa-hu-pecs-villany': 'Печ и Виллань',
    'sa-hu-gyor-pannonhalma': 'Дьёр и Паннонхальма',
    'sa-es-madrid': 'Мадрид и Кастилия',
    'sa-es-andalusia': 'Андалусия',
    'sa-es-catalonia': 'Каталония',
    'sa-es-basque-north': 'Страна Басков и Север',
    'sa-es-islands': 'Балеары и Канары',
    'sa-it-rome-lazio': 'Рим и Лацио',
    'sa-it-florence-tuscany': 'Флоренция и Тоскана',
    'sa-it-venice-dolomites': 'Венеция и Доломиты',
    'sa-it-milan-lakes': 'Милан и Озёра',
    'sa-it-south-islands': 'Юг и Острова',
    'sa-gr-athens-attica': 'Афины и Аттика',
    'sa-gr-cyclades': 'Киклады',
    'sa-gr-crete': 'Крит',
    'sa-gr-peloponnese': 'Пелопоннес',
    'sa-gr-northern-greece': 'Метеоры и Север',
    'sa-tr-istanbul-bosphorus': 'Стамбул и Босфор',
    'sa-tr-cappadocia-anatolia': 'Каппадокия и Анатолия',
    'sa-tr-aegean-ephesus': 'Эгея и Эфес',
    'sa-tr-turquoise-lycia': 'Бирюзовый берег и Ликия',
    'sa-tr-gaziantep-southeast': 'Газиантеп и Юго-Восток',
  },
  zh: {
    'sa-belgrade-001': '贝尔格莱德',
    'sa-novisad-002': '诺维萨德',
    'sa-west-003': '塞尔维亚西部',
    'sa-sumadija-004': '舒马迪亚',
    'sa-east-005': '塞尔维亚东部',
    'sa-south-006': '尼什',
    'sa-me-boka-kotor': '科托尔湾',
    'sa-me-budva-riviera': '布德瓦海岸',
    'sa-me-lovcen-cetinje': '洛夫琴与采蒂涅',
    'sa-me-durmitor-tara': '杜米托尔与塔拉',
    'sa-me-skadar-podgorica': '斯库台湖与波德戈里察',
    'sa-me-ulcinj-bar': '乌尔齐尼与巴尔',
    'sa-hr-dubrovnik-south': '杜布罗夫尼克与南部',
    'sa-hr-split-dalmatia': '斯普利特与达尔马提亚',
    'sa-hr-istria-rovinj': '伊斯特拉与罗维尼',
    'sa-hr-zagreb-continental': '萨格勒布与内陆',
    'sa-hr-kvarner-opatija': '克瓦内尔与奥帕蒂亚',
    'sa-hr-zadar-plitvice': '扎达尔与普利特维采',
    'sa-hu-budapest-danube': '布达佩斯与多瑙河',
    'sa-hu-balaton-tihany': '巴拉顿湖与蒂豪尼',
    'sa-hu-tokaj-northeast': '托卡伊与泽姆普伦',
    'sa-hu-eger-bukk': '埃格尔与比克山',
    'sa-hu-pecs-villany': '佩奇与维拉尼',
    'sa-hu-gyor-pannonhalma': '杰尔与潘农哈尔马',
    'sa-es-madrid': '马德里与卡斯蒂利亚',
    'sa-es-andalusia': '安达卢西亚',
    'sa-es-catalonia': '加泰罗尼亚',
    'sa-es-basque-north': '巴斯克与北部',
    'sa-es-islands': '巴利阿里与加那利群岛',
    'sa-it-rome-lazio': '罗马与拉齐奥',
    'sa-it-florence-tuscany': '佛罗伦萨与托斯卡纳',
    'sa-it-venice-dolomites': '威尼斯与多洛米蒂',
    'sa-it-milan-lakes': '米兰与湖区',
    'sa-it-south-islands': '南部与海岛',
    'sa-gr-athens-attica': '雅典与阿提卡',
    'sa-gr-cyclades': '基克拉泽斯',
    'sa-gr-crete': '克里特岛',
    'sa-gr-peloponnese': '伯罗奔尼撒',
    'sa-gr-northern-greece': '迈泰奥拉与北部',
    'sa-tr-istanbul-bosphorus': '伊斯坦布尔与博斯普鲁斯',
    'sa-tr-cappadocia-anatolia': '卡帕多奇亚与安纳托利亚',
    'sa-tr-aegean-ephesus': '爱琴海与以弗所',
    'sa-tr-turquoise-lycia': '绿松石海岸与吕基亚',
    'sa-tr-gaziantep-southeast': '加济安泰普与东南部',
  },
};

const NATIONWIDE_LABELS_BY_ISO: Record<string, Record<PartnerPassportLang, string>> = {
  RS: {
    sr: 'Cela Srbija',
    en: 'All of Serbia',
    hu: 'Egész Szerbia',
    de: 'Ganz Serbien',
    es: 'Toda Serbia',
    ru: 'Вся Сербия',
    zh: '塞尔维亚全境',
  },
  ME: {
    sr: 'Cijela Crna Gora',
    en: 'All of Montenegro',
    hu: 'Egész Montenegró',
    de: 'Ganz Montenegro',
    es: 'Todo Montenegro',
    ru: 'Вся Черногория',
    zh: '黑山全境',
  },
  HR: {
    sr: 'Cijela Hrvatska',
    en: 'All of Croatia',
    hu: 'Egész Horvátország',
    de: 'Ganz Kroatien',
    es: 'Toda Croacia',
    ru: 'Вся Хорватия',
    zh: '克罗地亚全境',
  },
  HU: {
    sr: 'Cela Mađarska',
    en: 'All of Hungary',
    hu: 'Egész Magyarország',
    de: 'Ganz Ungarn',
    es: 'Toda Hungría',
    ru: 'Вся Венгрия',
    zh: '匈牙利全境',
  },
  ES: {
    sr: 'Cela Španija',
    en: 'All of Spain',
    hu: 'Egész Spanyolország',
    de: 'Ganz Spanien',
    es: 'Toda España',
    ru: 'Вся Испания',
    zh: '西班牙全境',
  },
  IT: {
    sr: 'Cela Italija',
    en: 'All of Italy',
    hu: 'Egész Olaszország',
    de: 'Ganz Italien',
    es: 'Toda Italia',
    ru: 'Вся Италия',
    zh: '意大利全境',
  },
  GR: {
    sr: 'Cela Grčka',
    en: 'All of Greece',
    hu: 'Egész Görögország',
    de: 'Ganz Griechenland',
    es: 'Toda Grecia',
    ru: 'Вся Греция',
    zh: '希腊全境',
  },
  TR: {
    sr: 'Cela Turska',
    en: 'All of Turkey',
    hu: 'Egész Törökország',
    de: 'Gesamte Türkei',
    es: 'Toda Turquía',
    ru: 'Вся Турция',
    zh: '土耳其全境',
  },
};

const NEUTRAL_NATIONWIDE_LABELS: Record<PartnerPassportLang, string> = {
  sr: 'Cela zemlja',
  en: 'Nationwide',
  hu: 'Országos lefedettség',
  de: 'Landesweit',
  es: 'Todo el país',
  ru: 'Вся страна',
  zh: '全国范围',
};

function inferCountryIsoForSummary(canonicalRegion?: string | null, countryId?: string | null): string | null {
  const region = String(canonicalRegion || '').trim().toLowerCase();
  if (region.startsWith('sa-me-')) return 'ME';
  if (region.startsWith('sa-hr-')) return 'HR';
  if (region.startsWith('sa-hu-')) return 'HU';
  if (region.startsWith('sa-es-')) return 'ES';
  if (region.startsWith('sa-it-')) return 'IT';
  if (region.startsWith('sa-gr-')) return 'GR';
  if (region.startsWith('sa-tr-')) return 'TR';
  if (
    region === 'sa-belgrade-001' ||
    region === 'sa-novisad-002' ||
    region === 'sa-west-003' ||
    region === 'sa-sumadija-004' ||
    region === 'sa-east-005' ||
    region === 'sa-south-006'
  ) {
    return 'RS';
  }
  const c = String(countryId || '').trim().toLowerCase();
  if (!c) return null;
  if (c === 'zz' || c === 'zedland') return null;
  if (c === 'rs' || c === 'serbia') return 'RS';
  if (c === 'me' || c === 'montenegro') return 'ME';
  if (c === 'hr' || c === 'croatia') return 'HR';
  if (c === 'hu' || c === 'hungary') return 'HU';
  if (c === 'es' || c === 'spain') return 'ES';
  if (c === 'it' || c === 'italy') return 'IT';
  if (c === 'gr' || c === 'greece') return 'GR';
  if (c === 'tr' || c === 'turkey') return 'TR';
  const cfg = findCountryConfigStrict(c);
  if (cfg && cfg.isTestCountry !== true && cfg.countryCode !== 'ZZ') {
    return cfg.countryCode.toUpperCase();
  }
  return null;
}

export function localizeLanguageName(canonicalLang: string, uiLang: string): string {
  const l = normalizeLang(uiLang);
  return LANGUAGE_DISPLAY_NAMES[l][canonicalLang] || canonicalLang;
}

export function formatLocalizedLanguageList(languages: string[], uiLang: string): string {
  const clean = (Array.isArray(languages) ? languages : []).filter((v) => typeof v === 'string' && v.trim().length > 0);
  if (clean.length === 0) return '';
  const l = normalizeLang(uiLang);
  const mapped = clean.map((name) => localizeLanguageName(name, l));
  const visible = mapped.slice(0, 2);
  const rest = mapped.length - visible.length;

  const separator = l === 'zh' ? '、' : ', ';
  let joined = visible.join(separator);
  if ((l === 'sr' || l === 'hu' || l === 'es' || l === 'ru') && joined.length > 0) {
    joined = joined.charAt(0).toUpperCase() + joined.slice(1);
  }
  return rest > 0 ? `${joined} +${rest}` : joined;
}

export function getShortRegionName(regionId: string, uiLang: string): string {
  const l = normalizeLang(uiLang);
  return (
    SHORT_REGION_NAMES[l][regionId] ||
    SHORT_REGION_NAMES.en[regionId] ||
    getCanonicalRegionLabel(regionId, false) ||
    regionId
  );
}

export function formatNoticeWindowShort(noticeWindow: string, uiLang: string): string {
  const l = normalizeLang(uiLang);
  const dict: Record<PartnerPassportLang, Record<string, string>> = {
    sr: { same_day: 'Isti dan', '24h': '24 sata', '48h': '48+ sati' },
    en: { same_day: 'Same day', '24h': '24 hours', '48h': '48+ hours' },
    hu: { same_day: 'Aznap', '24h': '24 óra', '48h': '48+ óra' },
    de: { same_day: 'Am selben Tag', '24h': '24 Std.', '48h': '48+ Std.' },
    es: { same_day: 'Mismo día', '24h': '24 horas', '48h': '48+ horas' },
    ru: { same_day: 'В тот же день', '24h': '24 часа', '48h': '48+ часов' },
    zh: { same_day: '当天', '24h': '24小时', '48h': '48小时以上' },
  };
  return dict[l][noticeWindow] || '';
}

export function formatRegionCountLabel(count: number, uiLang: string): string {
  const l = normalizeLang(uiLang);
  if (l === 'sr') {
    if (count === 1) return '1 oblast';
    return `${count} oblasti`;
  }
  if (l === 'hu') return `${count} régió`;
  if (l === 'de') return count === 1 ? '1 Region' : `${count} Regionen`;
  if (l === 'es') return count === 1 ? '1 región' : `${count} regiones`;
  if (l === 'ru') {
    if (count === 1) return '1 регион';
    if (count >= 2 && count <= 4) return `${count} региона`;
    return `${count} регионов`;
  }
  if (l === 'zh') return `${count}个区域`;
  return count === 1 ? '1 region' : `${count} regions`;
}

export function buildIntroPhotoSummary(
  input: Pick<PartnerPassportSummaryInput, 'lang' | 'introText' | 'hasPhoto' | 'reviewStatus' | 'hasUnsavedChanges'>
): string {
  const l = normalizeLang(input.lang);
  const hasIntro = input.introText.trim().length > 0;

  if (!hasIntro && !input.hasPhoto) {
    const empty: Record<PartnerPassportLang, string> = {
      sr: 'Dodajte predstavljanje i fotografiju',
      en: 'Add introduction and portrait',
      hu: 'Adjon hozzá bemutatkozást és portrét',
      de: 'Vorstellung und Foto hinzufügen',
      es: 'Añade presentación y foto',
      ru: 'Добавьте описание и фото',
      zh: '添加简介和照片',
    };
    return empty[l];
  }

  if (input.reviewStatus === 'approved') {
    const approved: Record<PartnerPassportLang, string> = {
      sr: 'Predstavljanje odobreno',
      en: 'Introduction approved',
      hu: 'Bemutatkozás jóváhagyva',
      de: 'Vorstellung genehmigt',
      es: 'Presentación aprobada',
      ru: 'Представление одобрено',
      zh: '简介已通过审核',
    };
    return approved[l];
  }
  if (input.reviewStatus === 'pending_review') {
    const pending: Record<PartnerPassportLang, string> = {
      sr: 'Poslato na urednički pregled',
      en: 'Submitted for editorial review',
      hu: 'Szerkesztői ellenőrzésre beküldve',
      de: 'Zur redaktionellen Prüfung eingereicht',
      es: 'Enviado a revisión editorial',
      ru: 'Отправлено на проверку',
      zh: '已提交编辑审核',
    };
    return pending[l];
  }
  if (input.reviewStatus === 'changes_requested') {
    const changes: Record<PartnerPassportLang, string> = {
      sr: 'Zatražene izmene urednika',
      en: 'Editorial changes requested',
      hu: 'Módosítás szükséges',
      de: 'Änderungen angefordert',
      es: 'Cambios solicitados',
      ru: 'Требуются правки',
      zh: '需要修改',
    };
    return changes[l];
  }

  const draft: Record<PartnerPassportLang, string> = {
    sr: 'Nacrt sačuvan',
    en: 'Draft saved',
    hu: 'Piszkozat mentve',
    de: 'Entwurf gespeichert',
    es: 'Borrador guardado',
    ru: 'Черновик сохранён',
    zh: '已保存草稿',
  };
  return draft[l];
}

export function buildContactLicenceSummary(
  input: Pick<
    PartnerPassportSummaryInput,
    'lang' | 'countryId' | 'partnerType' | 'phone' | 'email' | 'guideLicence' | 'website' | 'pib'
  >
): string {
  const l = normalizeLang(input.lang);
  const parts: string[] = [];

  if (input.phone.trim()) {
    parts.push(input.phone.trim());
  } else if (input.email.trim()) {
    parts.push(input.email.trim());
  }

  if (input.partnerType === 'Individual') {
    if (input.guideLicence.trim()) {
      parts.push(
        l === 'sr'
          ? `Licenca ${input.guideLicence.trim()}`
          : l === 'hu'
            ? `Engedély ${input.guideLicence.trim()}`
            : l === 'de'
              ? `Lizenz ${input.guideLicence.trim()}`
              : `Licence ${input.guideLicence.trim()}`
      );
    }
  } else {
    if (input.pib.trim()) {
      const taxLabel = input.countryId ? getPartnerTaxSpec(input.countryId).taxCode : 'PIB';
      parts.push(`${taxLabel} ${input.pib.trim()}`);
    } else if (input.website.trim()) {
      parts.push(input.website.trim().replace(/^https?:\/\//i, '').replace(/\/$/, ''));
    }
  }

  if (parts.length > 0) {
    return parts.join(' · ');
  }

  if (input.partnerType === 'Organisation') {
    const emptyOrg: Record<PartnerPassportLang, string> = {
      sr: 'Dodajte kontakt i podatke agencije',
      en: 'Add contact and agency details',
      hu: 'Adja meg az elérhetőséget és cégadatokat',
      de: 'Kontakt- und Agenturdaten hinzufügen',
      es: 'Añade contacto y datos de agencia',
      ru: 'Добавьте контакты и данные агентства',
      zh: '添加联系信息和机构资料',
    };
    return emptyOrg[l];
  }

  const emptyInd: Record<PartnerPassportLang, string> = {
    sr: 'Dodajte kontakt i broj licence',
    en: 'Add contact and guide licence',
    hu: 'Adja meg az elérhetőséget és engedélyszámot',
    de: 'Kontakt und Führerlizenz hinzufügen',
    es: 'Añade contacto y licencia de guía',
    ru: 'Добавьте контакты и лицензию гида',
    zh: '添加联系信息和导游证',
  };
  return emptyInd[l];
}

export function buildTransportNoticeLanguagesSummary(
  input: Pick<PartnerPassportSummaryInput, 'lang' | 'noticeWindow' | 'languages' | 'transportArrangement'>
): string {
  const l = normalizeLang(input.lang);
  const noticePart = formatNoticeWindowShort(input.noticeWindow, l);
  const langsPart = formatLocalizedLanguageList(input.languages, l);

  if (noticePart && langsPart) {
    return `${noticePart} · ${langsPart}`;
  }
  if (langsPart) {
    return langsPart;
  }
  if (noticePart) {
    const addLangs: Record<PartnerPassportLang, string> = {
      sr: 'Dodajte jezike',
      en: 'Add languages',
      hu: 'Adjon hozzá nyelveket',
      de: 'Sprachen hinzufügen',
      es: 'Añade idiomas',
      ru: 'Добавьте языки',
      zh: '添加语言',
    };
    return `${noticePart} · ${addLangs[l]}`;
  }

  const empty: Record<PartnerPassportLang, string> = {
    sr: 'Dodajte prevoz, najavu i jezike',
    en: 'Add transport, notice, and languages',
    hu: 'Adja meg a szállítást, előjelzést és nyelveket',
    de: 'Transport, Vorlauf und Sprachen hinzufügen',
    es: 'Añade transporte, aviso e idiomas',
    ru: 'Добавьте транспорт, уведомление и языки',
    zh: '添加交通、提前通知和语言',
  };
  return empty[l];
}

export function buildBaseCoverageSummary(
  input: Pick<
    PartnerPassportSummaryInput,
    'lang' | 'countryId' | 'canonicalRegion' | 'serviceCoverageScope' | 'serviceCoverageRegions'
  >
): string {
  const l = normalizeLang(input.lang);
  const base = input.canonicalRegion ? getShortRegionName(input.canonicalRegion, l) : '';

  let coverage = '';
  if (input.serviceCoverageScope === 'nationwide') {
    const iso = inferCountryIsoForSummary(input.canonicalRegion, input.countryId);
    if (iso && NATIONWIDE_LABELS_BY_ISO[iso]) {
      coverage = NATIONWIDE_LABELS_BY_ISO[iso][l];
    } else {
      // Never silently substitute Serbia for unknown, future, or test countries
      coverage = NEUTRAL_NATIONWIDE_LABELS[l];
    }
  } else if (
    input.serviceCoverageScope === 'regional' &&
    Array.isArray(input.serviceCoverageRegions) &&
    input.serviceCoverageRegions.length > 0
  ) {
    coverage = formatRegionCountLabel(input.serviceCoverageRegions.length, l);
  } else {
    const pickArea: Record<PartnerPassportLang, string> = {
      sr: 'Izaberite područje rada',
      en: 'Select service area',
      hu: 'Válassza ki a működési területet',
      de: 'Einsatzgebiet wählen',
      es: 'Elige área de servicio',
      ru: 'Выберите регион работы',
      zh: '选择服务区域',
    };
    coverage = pickArea[l];
  }

  return base ? `${base} · ${coverage}` : coverage;
}

export function buildMadeInSerbiaSummary(input: {
  lang: string;
  enabledRoles: string[];
  linkedProductsCount: number;
  verifiedCount: number;
  pendingCount: number;
}): string {
  const l = normalizeLang(input.lang);
  if (!input.enabledRoles || input.enabledRoles.length === 0) {
    const optionalText: Record<PartnerPassportLang, string> = {
      sr: 'Opciono · Za proizvođače, prodavnice i domaćine degustacija',
      en: 'Optional · For producers, stockists & tasting hosts',
      hu: 'Opcionális · Termelőknek, boltoknak és kóstolóházigazdáknak',
      de: 'Optional · Für Erzeuger, Händler & Gastgeber',
      es: 'Opcional · Para productores, tiendas y anfitriones',
      ru: 'Опционально · Для производителей, магазинов и дегустаций',
      zh: '选填 · 面向生产者、售卖点与品鉴主办方',
    };
    return optionalText[l];
  }

  const roleLabels: Record<PartnerPassportLang, Record<string, string>> = {
    sr: { producer: 'Proizvođač', retail_stockist: 'Prodajno mesto', tasting_host: 'Degustacije' },
    en: { producer: 'Producer', retail_stockist: 'Stockist', tasting_host: 'Tasting host' },
    hu: { producer: 'Termelő', retail_stockist: 'Kereskedő', tasting_host: 'Kóstoló' },
    de: { producer: 'Erzeuger', retail_stockist: 'Händler', tasting_host: 'Verkostung' },
    es: { producer: 'Productor', retail_stockist: 'Tienda', tasting_host: 'Catas' },
    ru: { producer: 'Производитель', retail_stockist: 'Продажа', tasting_host: 'Дегустации' },
    zh: { producer: '生产者', retail_stockist: '售卖点', tasting_host: '品鉴主办方' },
  };

  const rolesText = input.enabledRoles
    .map((r) => roleLabels[l][r] || r)
    .slice(0, 2)
    .join(', ');

  const statusText =
    input.verifiedCount > 0 && input.pendingCount > 0
      ? l === 'sr'
        ? `${input.verifiedCount} verifikovano · ${input.pendingCount} na pregledu`
        : l === 'hu'
          ? `${input.verifiedCount} jóváhagyva · ${input.pendingCount} ellenőrzés alatt`
          : `${input.verifiedCount} verified · ${input.pendingCount} pending`
      : input.verifiedCount > 0
        ? l === 'sr'
          ? 'Verifikovano'
          : l === 'hu'
            ? 'Jóváhagyva'
            : 'Verified'
        : l === 'sr'
          ? 'Na pregledu'
          : l === 'hu'
            ? 'Ellenőrzés alatt'
            : 'Pending review';

  return [rolesText, statusText].filter(Boolean).join(' · ');
}

export function buildPartnerPassportOverviewSummaries(
  input: PartnerPassportSummaryInput
): PartnerPassportOverviewSummaries {
  return {
    introPhoto: buildIntroPhotoSummary(input),
    contactLicence: buildContactLicenceSummary(input),
    transportNoticeLanguages: buildTransportNoticeLanguagesSummary(input),
    baseCoverage: buildBaseCoverageSummary(input),
  };
}
