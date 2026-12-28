/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { calculateTaxiFare, locationService, type TransitMetrics } from './locationService';
import { normalizeCountryId, type CountryId } from '../config/countries';
import {
  isHubIdActive,
  resolveCanonicalHub,
  type HubAvailabilityConfig,
  type JourneyOriginContext,
} from './journeyOrigin';

export interface Hub {
  id: string;
  name: { en: string; sr: string; hu?: string; es: string; de: string; ru: string; zh: string };
  coordinates: { lat: number; lng: number };
}

export const BASE_HUBS: Hub[] = [
  { id: 'republic_square', name: { en: 'Republic Square (City Center)', sr: 'Trg Republike (Centar grada)', es: 'Plaza de la República (Centro)', de: 'Republiksplatz (Stadtzentrum)', ru: 'Площадь Республики (Центр)', zh: '共和国广场（市中心）' }, coordinates: { lat: 44.8154, lng: 20.4607 } },
  { id: 'expo_hub', name: { en: 'EXPO 2027 Belgrade Site', sr: 'Kompleks EXPO 2027 Beograd', es: 'Recinto de la EXPO 2027', de: 'EXPO 2027 Belgrad Gelände', ru: 'Площадка ЭКСПО 2027', zh: '2027年贝尔格莱德世博会场' }, coordinates: { lat: 44.7176, lng: 20.2794 } },
  { id: 'zemun', name: { en: 'Zemun Old Quarter', sr: 'Zemun - Staro jezgro', es: 'Barrio Antiguo de Zemun', de: 'Zemun Altstadt', ru: 'Старый квартал Земун', zh: '泽蒙老城区' }, coordinates: { lat: 44.8415, lng: 20.4136 } }
];

export const REGIONS = [
  { id: 'belgrade_historic', name: { en: 'Historic Center', sr: 'Istorijsko jezgro', es: 'Centro Histórico', de: 'Historisches Zentrum', ru: 'Исторический центр', zh: '历史中心' }, icon: '🏛️', locations: ['Belgrade Historic Center', 'Stari Grad', 'Dorćol', 'Kosančićev Venac'] },
  { id: 'sava_waterfront', name: { en: 'Sava Waterfront', sr: 'Savski kej i pristan', es: 'Ribeira del Sava', de: 'Sava-Uferpromenade', ru: 'Набережная Савы', zh: '萨瓦河滨' }, icon: '🌊', locations: ['Belgrade Waterfront Clubbing', 'Sava Confluence', 'Beton Hala', 'Savamala'] },
  { id: 'zemun_novi', name: { en: 'Zemun & Novi Beograd', sr: 'Zemun i Novi Beograd', es: 'Zemun y Nuevo Belgrado', de: 'Zemun & Neu-Belgrad', ru: 'Земун и Нови Белград', zh: '泽蒙与新贝尔格莱德' }, icon: '🧱', locations: ['Zemun Quay', 'Novi Beograd', 'Zemun'] },
  { id: 'fruska_gora', name: { en: 'Vojvodina & North', sr: 'Vojvodina i Fruška gora', es: 'Vojvodina y el Norte', de: 'Vojvodina & Norden', ru: 'Воеводина и север', zh: '伏伊伏丁那与北部' }, icon: '🍷', locations: ['Sremski Karlovci', 'Fruška Gora', 'Novi Sad'] },
  { id: 'wilderness', name: { en: 'Serbian Wilderness', sr: 'Divljina i planine Srbije', es: 'Naturaleza Serbia', de: 'Serbische Wildnis', ru: 'Заповедная Сербия', zh: '塞尔维亚荒野' }, icon: '🦅', locations: ['Sjenica', 'Despotovac', 'Western Serbia', 'Tara', 'Uvac'] }
];

export function isLocationInRegion(location: string, regionId: string): boolean {
  if (!location) return false;
  const loc = location.toLowerCase();

  switch (regionId) {
    case 'belgrade_historic':
      if (
        loc.includes('stari grad') ||
        loc.includes('dorćol') ||
        loc.includes('dorcol') ||
        loc.includes('kosančićev') ||
        loc.includes('kosancicev') ||
        loc.includes('kalemegdan') ||
        loc.includes('skadarlija') ||
        loc.includes('vračar') ||
        loc.includes('vracar') ||
        loc.includes('senjak') ||
        loc.includes('palilula') ||
        loc.includes('city center') ||
        loc.includes('belgrade center') ||
        loc.includes('central belgrade') ||
        loc.includes('belgrade, v') ||
        loc.includes('belgrade v')
      ) {
        return true;
      }
      if (loc.includes('belgrade') || loc.includes('beograd')) {
        const otherBeogradKeywords = [
          'waterfront', 'sava', 'confluence', 'ušće', 'usce', 'silosi',
          'zemun', 'novi beograd', 'neu-belgrad', 'nuevo belgrado', 'surčin', 'surcin'
        ];
        return !otherBeogradKeywords.some(kw => loc.includes(kw));
      }
      return false;

    case 'sava_waterfront':
      return (
        loc.includes('waterfront') ||
        loc.includes('sava') ||
        loc.includes('beton hala') ||
        loc.includes('savamala') ||
        loc.includes('confluence') ||
        loc.includes('ušće') ||
        loc.includes('usce') ||
        loc.includes('silosi') ||
        loc.includes('danube riverside') ||
        loc.includes('danube river')
      );

    case 'zemun_novi':
      return (
        loc.includes('zemun') ||
        loc.includes('novi beograd') ||
        loc.includes('neu-belgrad') ||
        loc.includes('nuevo belgrado') ||
        loc.includes('surčin') ||
        loc.includes('surcin')
      );

    case 'fruska_gora':
      return (
        loc.includes('sremski karlovci') ||
        loc.includes('fruška gora') ||
        loc.includes('fruska gora') ||
        loc.includes('novi sad') ||
        loc.includes('subotica') ||
        loc.includes('palić') ||
        loc.includes('palic') ||
        loc.includes('zrenjanin') ||
        loc.includes('pančevo') ||
        loc.includes('pancevo') ||
        loc.includes('vojvodina') ||
        loc.includes('sremska mitrovica')
      );

    case 'wilderness':
      return (
        loc.includes('sjenica') ||
        loc.includes('despotovac') ||
        loc.includes('western serbia') ||
        loc.includes('tara') ||
        loc.includes('uvac') ||
        loc.includes('zlatibor') ||
        loc.includes('mokra gora') ||
        loc.includes('kosjerić') ||
        loc.includes('kosjeric') ||
        loc.includes('kuršumlija') ||
        loc.includes('kursumlija') ||
        loc.includes('kopaonik') ||
        loc.includes('national park') ||
        loc.includes('wilderness') ||
        loc.includes('mountain') ||
        loc.includes('gorge') ||
        loc.includes('guca') ||
        loc.includes('guča') ||
        loc.includes('southeastern serbia') ||
        loc.includes('eastern serbia') ||
        loc.includes('southern serbia') ||
        loc.includes('central serbia') ||
        loc.includes('valleys') ||
        loc.includes('village') ||
        loc.includes('rural') ||
        loc.includes('šumadija') ||
        loc.includes('sumadija') ||
        loc.includes('topola') ||
        loc.includes('sirogojno') ||
        loc.includes('pirot') ||
        loc.includes('bor') ||
        loc.includes('niš') ||
        loc.includes('nis') ||
        loc.includes('gamzigrad') ||
        loc.includes('zaječar') ||
        loc.includes('zajecar') ||
        loc.includes('kostolac') ||
        loc.includes('požarevac') ||
        loc.includes('pozarevac') ||
        loc.includes('golubac') ||
        loc.includes('donji milanovac') ||
        loc.includes('djerdap') ||
        loc.includes('đerdap') ||
        loc.includes('canyon') ||
        loc.includes('kragujevac')
      );

    default:
      return false;
  }
}

export const MONTENEGRO_BASE_HUBS: Hub[] = [
  { id: 'podgorica_center', name: { en: 'Podgorica Capital', sr: 'Podgorica Centar', hu: 'Podgorica főváros', es: 'Centro de Podgorica', de: 'Podgorica Zentrum', ru: 'Подгорица', zh: '波德戈里察' }, coordinates: { lat: 42.4410, lng: 19.2627 } },
  { id: 'kotor_old_town', name: { en: 'Kotor Old Town', sr: 'Stari grad Kotor', hu: 'Kotor óváros', es: 'Casco Antiguo de Kotor', de: 'Altstadt Kotor', ru: 'Старый город Котор', zh: '科托尔老城' }, coordinates: { lat: 42.4247, lng: 18.7712 } },
  { id: 'budva_riviera', name: { en: 'Budva Coast', sr: 'Budva Primorje', hu: 'Budva partvidék', es: 'Costa de Budva', de: 'Budva Küste', ru: 'Будва', zh: '布德瓦海岸' }, coordinates: { lat: 42.2864, lng: 18.8400 } },
];

export const CROATIA_BASE_HUBS: Hub[] = [
  { id: 'zagreb_center', name: { en: 'Zagreb Capital', sr: 'Zagreb Centar', hu: 'Zágráb főváros', es: 'Centro de Zagreb', de: 'Zagreb Zentrum', ru: 'Загреб', zh: '萨格勒布' }, coordinates: { lat: 45.8150, lng: 15.9819 } },
  { id: 'dubrovnik_old_town', name: { en: 'Dubrovnik Old Town', sr: 'Stari grad Dubrovnik', hu: 'Dubrovnik óváros', es: 'Dubrovnik', de: 'Altstadt Dubrovnik', ru: 'Дубровник', zh: '杜布罗夫尼克' }, coordinates: { lat: 42.6412, lng: 18.1086 } },
  { id: 'split_riva', name: { en: 'Split Riva', sr: 'Split Riva', hu: 'Split Riva', es: 'Split', de: 'Split Riva', ru: 'Сплит', zh: '斯普利特' }, coordinates: { lat: 43.5081, lng: 16.4402 } },
];

export const HUNGARY_BASE_HUBS: Hub[] = [
  { id: 'budapest_deak', name: { en: 'Budapest Capital (Deák Ferenc tér)', hu: 'Budapest belváros (Deák Ferenc tér)', sr: 'Budimpešta Centar (Deák tér)', es: 'Centro de Budapest', de: 'Budapest Zentrum', ru: 'Центр Будапешта', zh: '布达佩斯市中心' }, coordinates: { lat: 47.4979, lng: 19.0402 } },
  { id: 'balaton_tihany', name: { en: 'Balatonfüred & Tihany Hub', hu: 'Balatonfüred és Tihany központ', sr: 'Balatonfired i Tihanj', es: 'Balatonfüred y Tihany', de: 'Balatonfüred & Tihany', ru: 'Балатонфюред и Тихань', zh: '巴拉顿菲赖德与蒂豪尼' }, coordinates: { lat: 46.9599, lng: 17.8881 } },
  { id: 'tokaj_center', name: { en: 'Tokaj Historic Square', hu: 'Tokaj történelmi főtere', sr: 'Istorijski trg Tokaja', es: 'Plaza Histórica de Tokaj', de: 'Historisches Zentrum Tokaj', ru: 'Исторический центр Токая', zh: '托卡伊老城广场' }, coordinates: { lat: 48.1243, lng: 21.4097 } },
];

export const MONTENEGRO_REGIONS = [
  { id: 'me_boka_kotor', name: { en: 'Boka Bay & Kotor', sr: 'Boka Kotorska i Kotor', es: 'Bahía de Kotor', de: 'Bucht von Kotor', ru: 'Которский залив', zh: '科托尔湾与科托尔' }, icon: '⛵', locations: ['Boka Bay', 'Kotor', 'Perast', 'Tivat', 'Luštica', 'Ljuta', 'Herceg Novi', 'Porto Montenegro'] },
  { id: 'me_budva_riviera', name: { en: 'Budva & Coastal Riviera', sr: 'Budva i Primorje', es: 'Riviera de Budva', de: 'Budva & Riviera', ru: 'Будванская ривьера', zh: '布德瓦海岸线' }, icon: '🌊', locations: ['Budva', 'Sveti Stefan', 'Miločer', 'Reževići', 'Paštrovići', 'Petrovac', 'Bečići'] },
  { id: 'me_lovcen_cetinje', name: { en: 'Lovćen & Cetinje', sr: 'Lovćen i Cetinje', es: 'Lovćen y Cetiña', de: 'Lovćen & Cetinje', ru: 'Ловчен и Цетине', zh: '洛夫琴与采蒂涅' }, icon: '🏔️', locations: ['Lovćen', 'Lovcen', 'Cetinje', 'Njeguši', 'Njegusi', 'Lipa Cave', 'Ivanova Korita'] },
  { id: 'me_durmitor_tara', name: { en: 'Durmitor & Tara North', sr: 'Durmitor i kanjon Tare', es: 'Durmitor y Tara', de: 'Durmitor & Tara', ru: 'Дурмитор и Тара', zh: '杜米托尔与塔拉' }, icon: '🌲', locations: ['Durmitor', 'Žabljak', 'Zabljak', 'Black Lake', 'Crno Jezero', 'Tara', 'Đurđevića', 'Biogradska', 'Kolašin', 'Kolasin', 'Sedlo'] },
  { id: 'me_skadar_podgorica', name: { en: 'Skadar Lake & Podgorica', sr: 'Skadarsko jezero i Podgorica', es: 'Lago Skadar y Podgorica', de: 'Skutarisee & Podgorica', ru: 'Скадарское озеро и Подгорица', zh: '斯库台湖与波德戈里察' }, icon: '🍷', locations: ['Skadar', 'Virpazar', 'Rijeka Crnojevića', 'Pavlova Strana', 'Crmnica', 'Godinje', 'Podgorica', 'Šipčanik', 'Sipcanik', 'Ostrog', 'Danilovgrad'] },
  { id: 'me_ulcinj_bar', name: { en: 'Ulcinj & Bar Coast', sr: 'Ulcinj i Bar', es: 'Costa de Ulcinj y Bar', de: 'Ulcinj & Bar Küste', ru: 'Улцинь и Бар', zh: '乌尔齐尼与巴尔海岸' }, icon: '🫒', locations: ['Ulcinj', 'Stari Bar', 'Bar Coast', 'Ada Bojana', 'Valdanos', 'Salina', 'Solana', 'Mirovica'] },
];

export const CROATIA_REGIONS = [
  { id: 'hr_dubrovnik', name: { en: 'Dubrovnik & South Dalmatia', sr: 'Dubrovnik i Južna Dalmacija', es: 'Dubrovnik y Dalmacia Sur', de: 'Dubrovnik & Süddalmatien', ru: 'Дубровник и Южная Далмация', zh: '杜布罗夫尼克与南达尔马提亚' }, icon: '🏰', locations: ['Dubrovnik', 'Lokrum', 'Cavtat', 'Ston', 'Mali Ston', 'Pelješac', 'Dingač', 'Korčula', 'Mljet'] },
  { id: 'hr_split', name: { en: 'Split & Central Islands', sr: 'Split i Srednja Dalmacija', es: 'Split e Islas Centrales', de: 'Split & Mitteldalmatien', ru: 'Сплит и Центральные острова', zh: '斯普利特与中部群岛' }, icon: '⛵', locations: ['Split', 'Diocletian', 'Trogir', 'Hvar', 'Pakleni', 'Brač', 'Pučišća', 'Škrip', 'Vis', 'Stiniva'] },
  { id: 'hr_istria', name: { en: 'Istria', sr: 'Istra', es: 'Istria', de: 'Istrien', ru: 'Истрия', zh: '伊斯特拉半岛' }, icon: '🍷', locations: ['Istria', 'Istra', 'Rovinj', 'Pula', 'Motovun', 'Mirna', 'Grožnjan', 'Buje', 'Brijuni', 'Fažana', 'Poreč'] },
  { id: 'hr_zagreb', name: { en: 'Zagreb & Zagorje', sr: 'Zagreb i Zagorje', es: 'Zagreb y Zagorje', de: 'Zagreb & Zagorje', ru: 'Загреб и Загорье', zh: '萨格勒布与扎戈列' }, icon: '🏛️', locations: ['Zagreb', 'Gornji Grad', 'Dolac', 'Trakošćan', 'Zagorje', 'Samobor', 'Plešivica', 'Varaždin'] },
  { id: 'hr_kvarner', name: { en: 'Kvarner & Opatija', sr: 'Kvarner i Opatija', es: 'Kvarner y Opatija', de: 'Kvarner & Opatija', ru: 'Кварнер и Опатия', zh: '克瓦内尔与奥帕蒂亚' }, icon: '🌊', locations: ['Kvarner', 'Opatija', 'Lungomare', 'Volosko', 'Krk', 'Vrbnik', 'Lošinj', 'Mali Lošinj', 'Učka', 'Vojak', 'Rijeka', 'Cres'] },
  { id: 'hr_zadar_plitvice', name: { en: 'Zadar & Plitvice Lakes', sr: 'Zadar i Plitvička jezera', es: 'Zadar y Lagos de Plitvice', de: 'Zadar & Plitvicer Seen', ru: 'Задар и Плитвицкие озёра', zh: '扎达尔与普利特维采湖' }, icon: '🌿', locations: ['Zadar', 'Plitvice', 'Plitvička', 'Kornati', 'Murter', 'Šibenik', 'Sibenik', 'Pag', 'Kolan', 'Krka'] },
];

export const HUNGARY_REGIONS = [
  { id: 'hu_budapest', name: { en: 'Budapest & Danube Bend', hu: 'Budapest és a Dunakanyar', sr: 'Budimpešta i okućnica Dunava', es: 'Budapest y Recodo del Danubio', de: 'Budapest & Donauknie', ru: 'Будапешт и Излучина Дуная', zh: '布达佩斯与多瑙河湾' }, icon: '🏛️', locations: ['Budapest', 'Buda', 'Pest', 'Szentendre', 'Visegrád', 'Esztergom', 'Széchenyi', 'Danube Bend'] },
  { id: 'hu_balaton', name: { en: 'Lake Balaton & Tihany', hu: 'Balaton és Tihany', sr: 'Jezero Balaton i Tihanj', es: 'Lago Balatón y Tihany', de: 'Balaton & Tihany', ru: 'Озеро Балатон и Тихань', zh: '巴拉顿湖与蒂豪尼' }, icon: '⛵', locations: ['Balaton', 'Tihany', 'Balatonfüred', 'Badacsony', 'Hévíz', 'Keszthely', 'Festetics'] },
  { id: 'hu_tokaj', name: { en: 'Tokaj & Zemplén Wine Country', hu: 'Tokaj-Hegyalja és Zemplén', sr: 'Tokaj i Zemplen', es: 'Tokaj y Zemplén', de: 'Tokaj & Zemplén', ru: 'Токай и Земплен', zh: '托卡伊与泽姆普伦酒乡' }, icon: '🍷', locations: ['Tokaj', 'Zemplén', 'Sárospatak', 'Boldogkő', 'Hercegkút', 'Mád', 'Tarcal'] },
  { id: 'hu_eger', name: { en: 'Eger, Bükk & Hortobágy', hu: 'Eger, Bükk és Hortobágy', sr: 'Eger, Bik i Hortobađ', es: 'Eger, Bükk y Hortobágy', de: 'Eger, Bükk & Hortobágy', ru: 'Эгер, Бюкк и Хортобадь', zh: '埃格尔、比克山与霍尔托巴吉' }, icon: '🐎', locations: ['Eger', 'Egerszalók', 'Szilvásvárad', 'Bükk', 'Hortobágy', 'Puszta', 'Szépasszonyvölgy'] },
  { id: 'hu_pecs', name: { en: 'Pécs & Villány South', hu: 'Pécs és Villány', sr: 'Pečuj i Vilanj', es: 'Pécs y Villány', de: 'Pécs & Villány', ru: 'Печ и Виллань', zh: '佩奇与维拉尼南部' }, icon: '🏺', locations: ['Pécs', 'Villány', 'Zsolnay', 'Siklós', 'Szekszárd', 'Gemenc', 'Baranya'] },
  { id: 'hu_gyor', name: { en: 'Győr, Pannonhalma & Sopron', hu: 'Győr, Pannonhalma és Sopron', sr: 'Đer, Panonhalma i Šopron', es: 'Győr, Pannonhalma y Sopron', de: 'Győr, Pannonhalma & Sopron', ru: 'Дьёр, Паннонхалма и Шопрон', zh: '杰尔、潘诺恩哈尔马与肖普朗' }, icon: '⛪', locations: ['Győr', 'Pannonhalma', 'Sopron', 'Fertőd', 'Esterházy', 'Fertő', 'Neusiedl'] },
];

export const SPAIN_BASE_HUBS: Hub[] = [
  { id: 'madrid_sol', name: { en: 'Puerta del Sol, Madrid', es: 'Puerta del Sol, Madrid', sr: 'Puerta del Sol, Madrid', hu: 'Puerta del Sol, Madrid', de: 'Puerta del Sol, Madrid', ru: 'Пуэрта-дель-Соль, Мадрид', zh: '马德里太阳门广场' }, coordinates: { lat: 40.4169, lng: -3.7035 } },
  { id: 'barcelona_gotic', name: { en: 'Barri Gòtic, Barcelona', es: 'Barri Gòtic, Barcelona', sr: 'Gotska četvrt, Barselona', hu: 'Gótikus negyed, Barcelona', de: 'Barri Gòtic, Barcelona', ru: 'Готический квартал, Барселона', zh: '巴塞罗那哥特区' }, coordinates: { lat: 41.3833, lng: 2.1769 } },
  { id: 'seville_santa_cruz', name: { en: 'Santa Cruz, Seville', es: 'Santa Cruz, Sevilla', sr: 'Santa Kruz, Sevilja', hu: 'Santa Cruz, Sevilla', de: 'Santa Cruz, Sevilla', ru: 'Санта-Крус, Севилья', zh: '塞维利亚圣克鲁斯区' }, coordinates: { lat: 37.3861, lng: -5.9922 } },
  { id: 'san_sebastian_concha', name: { en: 'La Concha, San Sebastián', es: 'La Concha, San Sebastián', sr: 'La Konča, San Sebastijan', hu: 'La Concha, San Sebastián', de: 'La Concha, San Sebastián', ru: 'Ла-Конча, Сан-Себастьян', zh: '圣塞巴斯蒂安贝壳湾' }, coordinates: { lat: 43.3183, lng: -1.9812 } },
  { id: 'madrid_barajas', name: { en: 'Madrid Barajas Airport (MAD)', es: 'Aeropuerto Madrid-Barajas (MAD)', sr: 'Aerodrom Madrid-Barahas (MAD)', hu: 'Madrid-Barajas repülőtér (MAD)', de: 'Flughafen Madrid-Barajas (MAD)', ru: 'Аэропорт Мадрид-Барахас (MAD)', zh: '马德里巴拉哈斯机场 (MAD)' }, coordinates: { lat: 40.4983, lng: -3.5676 } },
];

export const GREECE_BASE_HUBS: Hub[] = [
  { id: 'athens_syntagma', name: { en: 'Syntagma & Plaka, Athens', sr: 'Sintagma i Plaka, Atina', hu: 'Szintagma és Plaka, Athén', es: 'Syntagma y Plaka, Atenas', de: 'Syntagma & Plaka, Athen', ru: 'Синтагма и Плака, Афины', zh: '雅典宪法广场与普拉卡' }, coordinates: { lat: 37.9755, lng: 23.7348 } },
  { id: 'santorini_oia', name: { en: 'Oia & Fira, Santorini', sr: 'Ija i Fira, Santorini', hu: 'Oia és Fira, Szantorini', es: 'Oia y Fira, Santorini', de: 'Oia & Fira, Santorin', ru: 'Ия и Фира, Санторини', zh: '圣托里尼伊亚与费拉' }, coordinates: { lat: 36.4618, lng: 25.3753 } },
  { id: 'crete_chania', name: { en: 'Chania Old Harbour, Crete', sr: 'Stara luka Hanja, Krit', hu: 'Hania régi kikötő, Kréta', es: 'Puerto Viejo de Chania, Creta', de: 'Alter Hafen Chania, Kreta', ru: 'Старая гавань Ханьи, Крит', zh: '克里特岛干尼亚旧港' }, coordinates: { lat: 35.5180, lng: 24.0180 } },
  { id: 'thessaloniki_waterfront', name: { en: 'Thessaloniki Waterfront', sr: 'Solunska obala', hu: 'Szaloniki tengerpart', es: 'Paseo marítimo de Tesalónica', de: 'Uferpromenade Thessaloniki', ru: 'Набережная Салоник', zh: '塞萨洛尼基海滨大道' }, coordinates: { lat: 40.6320, lng: 22.9400 } },
  { id: 'athens_airport', name: { en: 'Athens Intl. Airport (ATH)', sr: 'Aerodrom Atina (ATH)', hu: 'Athéni repülőtér (ATH)', es: 'Aeropuerto de Atenas (ATH)', de: 'Flughafen Athen (ATH)', ru: 'Аэропорт Афин (ATH)', zh: '雅典国际机场 (ATH)' }, coordinates: { lat: 37.9364, lng: 23.9445 } },
];

export const SPAIN_REGIONS = [
  { id: 'es_andalusia', name: { en: 'Andalusia', es: 'Andalucía', sr: 'Andaluzija', hu: 'Andalúzia', de: 'Andalusien', ru: 'Андалусия', zh: '安达卢西亚' }, icon: '🏛️', locations: ['Granada', 'Seville', 'Sevilla', 'Córdoba', 'Cordoba', 'Ronda', 'Málaga', 'Malaga', 'Cádiz', 'Cadiz', 'Jerez', 'Alhambra', 'Andalusia', 'Andalucía'] },
  { id: 'es_madrid_castile', name: { en: 'Madrid & Castile', es: 'Madrid y Castilla', sr: 'Madrid i Kastilja', hu: 'Madrid és Kasztília', de: 'Madrid & Kastilien', ru: 'Мадрид и Кастилия', zh: '马德里与卡斯蒂利亚' }, icon: '👑', locations: ['Madrid', 'Toledo', 'Segovia', 'Salamanca', 'Ávila', 'Avila', 'Cuenca', 'Ribera del Duero', 'Castile', 'Castilla'] },
  { id: 'es_catalonia', name: { en: 'Catalonia & Levant', es: 'Cataluña y Levante', sr: 'Katalonija i Levante', hu: 'Katalónia és Levante', de: 'Katalonien & Levante', ru: 'Каталония и Левант', zh: '加泰罗尼亚与瓦伦西亚' }, icon: '🎨', locations: ['Barcelona', 'Girona', 'Priorat', 'Costa Brava', 'Tarragona', 'Valencia', 'Catalonia', 'Cataluña', 'Montserrat'] },
  { id: 'es_north_basque', name: { en: 'Basque Country, Rioja & North', es: 'País Vasco, Rioja y Norte', sr: 'Baskija, Rioha i Sever', hu: 'Baszkföld, Rioja és Észak', de: 'Baskenland, Rioja & Norden', ru: 'Страна Басков, Риоха и Север', zh: '巴斯克、里奥哈与北部' }, icon: '🍷', locations: ['San Sebastián', 'San Sebastian', 'Donostia', 'Bilbao', 'Rioja', 'La Rioja', 'Santiago', 'Galicia', 'Asturias', 'Picos de Europa', 'Cantabria', 'Basque'] },
  { id: 'es_islands', name: { en: 'Balearic & Canary Islands', es: 'Islas Baleares y Canarias', sr: 'Balearska i Kanarska ostrva', hu: 'Baleár- és Kanári-szigetek', de: 'Balearen & Kanaren', ru: 'Балеарские и Канарские острова', zh: '巴利阿里与加那利群岛' }, icon: '🏝️', locations: ['Mallorca', 'Menorca', 'Ibiza', 'Formentera', 'Tenerife', 'Lanzarote', 'Gran Canaria', 'La Palma', 'Balearic', 'Canary'] },
];

export const GREECE_REGIONS = [
  { id: 'gr_athens_attica', name: { en: 'Athens & Attica', sr: 'Atina i Atika', hu: 'Athén és Attika', es: 'Atenas y Ática', de: 'Athen & Attika', ru: 'Афины и Аттика', zh: '雅典与阿提卡' }, icon: '🏛️', locations: ['Athens', 'Atina', 'Attica', 'Acropolis', 'Plaka', 'Sounion', 'Hydra', 'Aegina', 'Delphi', 'Riviera'] },
  { id: 'gr_cyclades', name: { en: 'Cyclades & Aegean Islands', sr: 'Kikladi i Egejska ostrva', hu: 'Kükládok és Égei-szigetek', es: 'Cícladas e Islas del Egeo', de: 'Kykladen & Ägäis', ru: 'Киклады и Эгейские острова', zh: '基克拉泽斯与爱琴海群岛' }, icon: '🌅', locations: ['Santorini', 'Mykonos', 'Paros', 'Naxos', 'Milos', 'Sifnos', 'Folegandros', 'Syros', 'Delos', 'Rhodes', 'Symi', 'Cyclades', 'Aegean'] },
  { id: 'gr_crete', name: { en: 'Crete', sr: 'Krit', hu: 'Kréta', es: 'Creta', de: 'Kreta', ru: 'Крит', zh: '克里特岛' }, icon: '⛰️', locations: ['Crete', 'Krit', 'Chania', 'Rethymno', 'Heraklion', 'Knossos', 'Samaria', 'Elounda', 'Balos', 'Elafonisi'] },
  { id: 'gr_peloponnese', name: { en: 'Peloponnese & Ionian', sr: 'Peloponez i Jonska ostrva', hu: 'Peloponnészosz és Jón-szigetek', es: 'Peloponeso e Islas Jónicas', de: 'Peloponnes & Ionische Inseln', ru: 'Пелопоннес и Ионические острова', zh: '伯罗奔尼撒与爱奥尼亚群岛' }, icon: '🏺', locations: ['Peloponnese', 'Nafplio', 'Monemvasia', 'Mystras', 'Mani', 'Epidaurus', 'Olympia', 'Nemea', 'Corfu', 'Kefalonia', 'Zakynthos', 'Lefkada', 'Paxos', 'Ionian'] },
  { id: 'gr_north_epirus', name: { en: 'Meteora, Epirus & North', sr: 'Meteori, Epir i Sever', hu: 'Meteora, Epirusz és Észak', es: 'Meteora, Epiro y Norte', de: 'Meteora, Epirus & Norden', ru: 'Метеоры, Эпир и Север', zh: '迈泰奥拉、伊庇鲁斯与北部' }, icon: '🌲', locations: ['Meteora', 'Zagori', 'Vikos', 'Ioannina', 'Epirus', 'Thessaloniki', 'Halkidiki', 'Mount Olympus', 'Olympus', 'Pelion', 'Naoussa', 'Kavala'] },
];

export const TURKEY_BASE_HUBS: Hub[] = [
  { id: 'istanbul_sultanahmet', name: { en: 'Sultanahmet & Historic Peninsula, Istanbul', sr: 'Sultanahmet i Istorijsko poluostrvo, Istanbul', hu: 'Sultanahmet és a Történelmi Félsziget, Isztambul', es: 'Sultanahmet y Península Histórica, Estambul', de: 'Sultanahmet & Historische Halbinsel, Istanbul', ru: 'Султанахмет и Исторический полуостров, Стамбул', zh: '伊斯坦布尔苏丹阿合麦特老城' }, coordinates: { lat: 41.0082, lng: 28.9784 } },
  { id: 'istanbul_karakoy', name: { en: 'Karaköy & Galata, Istanbul', sr: 'Karakoj i Galata, Istanbul', hu: 'Karaköy és Galata, Isztambul', es: 'Karaköy y Gálata, Estambul', de: 'Karaköy & Galata, Istanbul', ru: 'Каракёй и Галата, Стамбул', zh: '伊斯坦布尔卡拉柯伊与加拉太' }, coordinates: { lat: 41.0256, lng: 28.9742 } },
  { id: 'cappadocia_goreme', name: { en: 'Göreme & Uçhisar, Cappadocia', sr: 'Goreme i Učhisar, Kapadokija', hu: 'Göreme és Uçhisar, Kappadókia', es: 'Göreme y Uçhisar, Capadocia', de: 'Göreme & Uçhisar, Kappadokien', ru: 'Гёреме и Учхисар, Каппадокия', zh: '卡帕多奇亚格雷梅与乌奇萨尔' }, coordinates: { lat: 38.6431, lng: 34.8289 } },
  { id: 'izmir_ephesus', name: { en: 'Izmir & Urla Aegean Coast', sr: 'Izmir i Urla, Egejska obala', hu: 'Izmir és Urla égei partvidék', es: 'Esmirna y Urla, Costa del Egeo', de: 'Izmir & Urla, Ägäisküste', ru: 'Измир и Урла, Эгейское побережье', zh: '伊兹密尔与乌尔拉爱琴海海岸' }, coordinates: { lat: 38.4237, lng: 27.1428 } },
  { id: 'istanbul_airport', name: { en: 'Istanbul Airport (IST)', sr: 'Aerodrom Istanbul (IST)', hu: 'Isztambuli repülőtér (IST)', es: 'Aeropuerto de Estambul (IST)', de: 'Flughafen Istanbul (IST)', ru: 'Аэропорт Стамбула (IST)', zh: '伊斯坦布尔国际机场 (IST)' }, coordinates: { lat: 41.2753, lng: 28.7519 } },
];

export const TURKEY_REGIONS = [
  { id: 'tr_istanbul', name: { en: 'Istanbul & Bosphorus', sr: 'Istanbul i Bosfor', hu: 'Isztambul és a Boszporusz', es: 'Estambul y el Bósforo', de: 'Istanbul & Bosporus', ru: 'Стамбул и Босфор', zh: '伊斯坦布尔与博斯普鲁斯' }, icon: '🕌', locations: ['Istanbul', 'Sultanahmet', 'Bosphorus', 'Galata', 'Karaköy', 'Karakoy', 'Beyoğlu', 'Beyoglu', 'Kadıköy', 'Kadikoy', 'Üsküdar', 'Uskudar', 'Balat', 'Princes', 'Golden Horn'] },
  { id: 'tr_cappadocia', name: { en: 'Cappadocia & Central Anatolia', sr: 'Kapadokija i Centralna Anadolija', hu: 'Kappadókia és Közép-Anatólia', es: 'Capadocia y Anatolia Central', de: 'Kappadokien & Zentralanatolien', ru: 'Каппадокия и Центральная Анатолия', zh: '卡帕多奇亚与安纳托利亚中部' }, icon: '🎈', locations: ['Cappadocia', 'Kapadokija', 'Göreme', 'Goreme', 'Uçhisar', 'Uchisar', 'Ürgüp', 'Urgup', 'Avanos', 'Derinkuyu', 'Ihlara', 'Konya', 'Ankara', 'Hattusha', 'Gordion'] },
  { id: 'tr_aegean', name: { en: 'Aegean Coast & Ephesus', sr: 'Egejska obala i Efes', hu: 'Égei-part és Epheszosz', es: 'Costa del Egeo y Éfeso', de: 'Ägäisküste & Ephesos', ru: 'Эгейское побережье и Эфес', zh: '爱琴海海岸与以弗所' }, icon: '🏛️', locations: ['Ephesus', 'Efes', 'Selçuk', 'Selcuk', 'Şirince', 'Sirince', 'Izmir', 'İzmir', 'Urla', 'Alaçatı', 'Alacati', 'Çeşme', 'Cesme', 'Bodrum', 'Pergamon', 'Bergama', 'Ayvalık', 'Ayvalik', 'Bozcaada', 'Troy', 'Troya', 'Pamukkale', 'Hierapolis', 'Aphrodisias'] },
  { id: 'tr_turquoise', name: { en: 'Turquoise Coast & Lycia', sr: 'Tirkizna obala i Likija', hu: 'Türkiz-part és Lükia', es: 'Costa Turquesa y Licia', de: 'Türkisküste & Lykien', ru: 'Бирюзовый берег и Ликия', zh: '绿松石海岸与吕基亚' }, icon: '⛵', locations: ['Antalya', 'Kaleiçi', 'Kaleici', 'Kaş', 'Kas', 'Kalkan', 'Kekova', 'Fethiye', 'Göcek', 'Gocek', 'Ölüdeniz', 'Oludeniz', 'Patara', 'Olympos', 'Çıralı', 'Cirali', 'Datça', 'Datca', 'Bozburun', 'Marmaris', 'Aspendos', 'Side', 'Lycia'] },
  { id: 'tr_southeast_blacksea', name: { en: 'Gaziantep, Mesopotamia & North', sr: 'Gaziantep, Mesopotamija i Sever', hu: 'Gaziantep, Mezopotámia és Észak', es: 'Gaziantep, Mesopotamia y Norte', de: 'Gaziantep, Mesopotamien & Norden', ru: 'Газиантеп, Месопотамия и Север', zh: '加济安泰普、美索不达米亚与北部' }, icon: '🏺', locations: ['Gaziantep', 'Şanlıurfa', 'Sanliurfa', 'Göbekli Tepe', 'Gobekli Tepe', 'Mardin', 'Nemrut', 'Mount Nemrut', 'Adıyaman', 'Adiyaman', 'Trabzon', 'Sümela', 'Sumela', 'Rize', 'Kaçkar', 'Kackar', 'Safranbolu', 'Amasya', 'Van'] },
];

export const ITALY_BASE_HUBS: Hub[] = [
  { id: 'rome_centro', name: { en: 'Centro Storico & Piazza Navona, Rome', sr: 'Istorijski centar i Pjaca Navona, Rim', hu: 'Centro Storico és Piazza Navona, Róma', es: 'Centro Storico y Piazza Navona, Roma', de: 'Centro Storico & Piazza Navona, Rom', ru: 'Чентро Сторико и Пьяцца Навона, Рим', zh: '罗马历史中心与纳沃纳广场' }, coordinates: { lat: 41.8992, lng: 12.4731 } },
  { id: 'florence_duomo', name: { en: 'Duomo & Santa Maria Novella, Florence', sr: 'Duomo i Santa Marija Novela, Firenca', hu: 'Dóm és Santa Maria Novella, Firenze', es: 'Duomo y Santa Maria Novella, Florencia', de: 'Dom & Santa Maria Novella, Florenz', ru: 'Дуомо и Санта-Мария-Новелла, Флоренция', zh: '佛罗伦萨圣母百花大教堂与新圣母车站' }, coordinates: { lat: 43.7731, lng: 11.2560 } },
  { id: 'venice_grand_canal', name: { en: 'Piazzale Roma & Grand Canal, Venice', sr: 'Pjacale Roma i Kanal Grande, Venecija', hu: 'Piazzale Roma és Canal Grande, Velence', es: 'Piazzale Roma y Gran Canal, Venecia', de: 'Piazzale Roma & Canal Grande, Venedig', ru: 'Пьяццале Рома и Гранд-канал, Венеция', zh: '威尼斯罗马广场与大运河' }, coordinates: { lat: 45.4381, lng: 12.3186 } },
  { id: 'milan_brera', name: { en: 'Brera & Milano Centrale, Milan', sr: 'Brera i Milano Čentrale, Milano', hu: 'Brera és Milano Centrale, Milánó', es: 'Brera y Milano Centrale, Milán', de: 'Brera & Milano Centrale, Mailand', ru: 'Брера и Милано Чентрале, Милан', zh: '米兰布雷拉与中央车站' }, coordinates: { lat: 45.4722, lng: 9.1878 } },
  { id: 'rome_fiumicino', name: { en: 'Rome Fiumicino Airport (FCO)', sr: 'Aerodrom Rim Fjumičino (FCO)', hu: 'Róma-Fiumicino repülőtér (FCO)', es: 'Aeropuerto de Roma-Fiumicino (FCO)', de: 'Flughafen Rom-Fiumicino (FCO)', ru: 'Аэропорт Рим Фьюмичино (FCO)', zh: '罗马菲乌米奇诺国际机场 (FCO)' }, coordinates: { lat: 41.8003, lng: 12.2389 } },
];

export const ITALY_REGIONS = [
  { id: 'it_rome_lazio', name: { en: 'Rome & Lazio', sr: 'Rim i Lacio', hu: 'Róma és Lazio', es: 'Roma y Lacio', de: 'Rom & Latium', ru: 'Рим и Лацио', zh: '罗马与拉齐奥' }, icon: '🏛️', locations: ['Rome', 'Roma', 'Rim', 'Lazio', 'Vatican', 'Trastevere', 'Tivoli', 'Ostia', 'Appia', 'Colosseum', 'Castelli Romani', 'Civita', 'Orvieto', 'Umbria', 'Assisi', 'Perugia'] },
  { id: 'it_florence_tuscany', name: { en: 'Florence & Tuscany', sr: 'Firenca i Toskana', hu: 'Firenze és Toszkána', es: 'Florencia y Toscana', de: 'Florenz & Toskana', ru: 'Флоренция и Тоскана', zh: '佛罗伦萨与托斯卡纳' }, icon: '🍷', locations: ['Florence', 'Firenze', 'Firenca', 'Tuscany', 'Toscana', 'Toskana', 'Siena', 'Chianti', 'Val d’Orcia', 'Val d\'Orcia', 'Montalcino', 'Montepulciano', 'Pienza', 'Lucca', 'Pisa', 'San Gimignano', 'Cortona', 'Bolgheri', 'Cinque Terre', 'Liguria', 'Portofino', 'Genoa', 'Bologna', 'Emilia', 'Modena', 'Parma'] },
  { id: 'it_venice_dolomites', name: { en: 'Venice, Veneto & Dolomites', sr: 'Venecija, Veneto i Dolomiti', hu: 'Velence, Veneto és Dolomitok', es: 'Venecia, Véneto y Dolomitas', de: 'Venedig, Venetien & Dolomiten', ru: 'Венеция, Венето и Доломиты', zh: '威尼斯、威尼托与多洛米蒂' }, icon: '🏔️', locations: ['Venice', 'Venezia', 'Venecija', 'Veneto', 'Murano', 'Burano', 'Verona', 'Padua', 'Padova', 'Vicenza', 'Valpolicella', 'Prosecco', 'Dolomites', 'Dolomiti', 'Cortina', 'Bolzano', 'Trentino', 'Alto Adige', 'South Tyrol', 'Trieste', 'Friuli'] },
  { id: 'it_milan_lakes', name: { en: 'Milan, Lakes & Piedmont', sr: 'Milano, Jezera i Pijemont', hu: 'Milánó, Tavak és Piemont', es: 'Milán, Lagos y Piamonte', de: 'Mailand, Seen & Piemont', ru: 'Милан, Озёра и Пьемонт', zh: '米兰、北部湖区与皮埃蒙特' }, icon: '⛵', locations: ['Milan', 'Milano', 'Lombardy', 'Lombardia', 'Lake Como', 'Como', 'Bellagio', 'Lake Garda', 'Garda', 'Lake Maggiore', 'Bergamo', 'Mantua', 'Piedmont', 'Piemonte', 'Turin', 'Torino', 'Langhe', 'Barolo', 'Barbaresco', 'Alba', 'Aosta'] },
  { id: 'it_south_islands', name: { en: 'Naples, Amalfi, Puglia & Sicily', sr: 'Napulj, Amalfi, Pulja i Sicilija', hu: 'Nápoly, Amalfi, Puglia és Szicília', es: 'Nápoles, Amalfi, Apulia y Sicilia', de: 'Neapel, Amalfi, Apulien & Sizilien', ru: 'Неаполь, Амальфи, Апулия и Сицилия', zh: '那不勒斯、阿马尔菲、普利亚与西西里' }, icon: '🍋', locations: ['Naples', 'Napoli', 'Campania', 'Amalfi', 'Positano', 'Ravello', 'Capri', 'Ischia', 'Sorrento', 'Pompeii', 'Paestum', 'Matera', 'Basilicata', 'Puglia', 'Apulia', 'Alberobello', 'Ostuni', 'Lecce', 'Polignano', 'Monopoli', 'Sicily', 'Sicilia', 'Palermo', 'Taormina', 'Etna', 'Syracuse', 'Siracusa', 'Noto', 'Agrigento', 'Cefalù', 'Sardinia', 'Sardegna', 'Cagliari', 'Costa Smeralda'] },
];

export function getBaseHubsForCountry(
  countryId?: string | null,
  hubAvailability?: HubAvailabilityConfig | readonly string[]
): Hub[] {
  const baseList =
    countryId === 'montenegro'
      ? MONTENEGRO_BASE_HUBS
      : countryId === 'croatia'
        ? CROATIA_BASE_HUBS
        : countryId === 'hungary'
          ? HUNGARY_BASE_HUBS
          : countryId === 'spain'
            ? SPAIN_BASE_HUBS
            : countryId === 'greece'
              ? GREECE_BASE_HUBS
              : countryId === 'turkey'
                ? TURKEY_BASE_HUBS
                : countryId === 'italy'
                  ? ITALY_BASE_HUBS
                  : BASE_HUBS;

  if (!hubAvailability) return baseList;
  const filtered = baseList.filter((hub) => isHubIdActive(hub.id, hubAvailability));
  return filtered.length > 0 ? filtered : baseList;
}

export function getRegionsForCountry(countryId?: string | null) {
  if (countryId === 'montenegro') return MONTENEGRO_REGIONS;
  if (countryId === 'croatia') return CROATIA_REGIONS;
  if (countryId === 'hungary') return HUNGARY_REGIONS;
  if (countryId === 'spain') return SPAIN_REGIONS;
  if (countryId === 'greece') return GREECE_REGIONS;
  if (countryId === 'turkey') return TURKEY_REGIONS;
  if (countryId === 'italy') return ITALY_REGIONS;
  return REGIONS;
}

export function isLocationInCountryRegion(
  location: string,
  regionId: string,
  countryId?: string | null,
  recId?: string
): boolean {
  if (!countryId || countryId === 'serbia') {
    return isLocationInRegion(location, regionId);
  }
  const loc = String(location || '').toLowerCase();
  const idLower = String(recId || '').toLowerCase();

  if (countryId === 'montenegro') {
    if (regionId === 'me_boka_kotor') {
      return idLower.startsWith('me-boka-') || /boka|kotor|perast|tivat|luštica|lustica|ljuta|dražin|drazin|herceg novi|porto montenegro|dobrota|prčanj|prcanj/.test(loc);
    }
    if (regionId === 'me_budva_riviera') {
      return idLower.startsWith('me-budva-') || /budva|sveti stefan|miločer|milocer|reževići|rezevici|paštrovići|pastrovici|petrovac|bečići|becici|čelobrdo|celobrdo|tudorovići|tudorovici/.test(loc);
    }
    if (regionId === 'me_lovcen_cetinje') {
      return idLower.startsWith('me-lovcen-') || /lovćen|lovcen|cetinje|njeguši|njegusi|lipa|jezerski|ivanova korita/.test(loc);
    }
    if (regionId === 'me_durmitor_tara') {
      return idLower.startsWith('me-durmitor-') || /durmitor|žabljak|zabljak|black lake|crno jezero|tara|đurđevića|djurdjevica|biogradska|kolašin|kolasin|sedlo|katun/.test(loc);
    }
    if (regionId === 'me_skadar_podgorica') {
      return idLower.startsWith('me-skadar-') || /skadar|virpazar|rijeka crnojevića|rijeka crnojevica|pavlova strana|crmnica|godinje|podgorica|šipčanik|sipcanik|ćemovsko|cemovsko|ostrog|danilovgrad|bjelopavlići|bjelopavlici|beška|beska/.test(loc);
    }
    if (regionId === 'me_ulcinj_bar') {
      return idLower.startsWith('me-ulcinj-') || /ulcinj|stari bar|\bbar\b|bar coast|ada bojana|valdanos|salina|solana|mirovica/.test(loc);
    }
  }

  if (countryId === 'croatia') {
    if (regionId === 'hr_dubrovnik') {
      return idLower.startsWith('hr-dubrovnik-') || /dubrovnik|lokrum|cavtat|ston|mali ston|pelješac|peljesac|dingač|dingac|korčula|korcula|mljet|konavle/.test(loc);
    }
    if (regionId === 'hr_split') {
      return idLower.startsWith('hr-split-') || /split|diocletian|dioklecijan|trogir|hvar|pakleni|brač|brac|pučišća|pucisca|škrip|skrip|vis\b|stiniva|komiža|komiza|šolta|solta/.test(loc);
    }
    if (regionId === 'hr_istria') {
      return idLower.startsWith('hr-istria-') || /istria|istra|rovinj|pula|motovun|mirna|grožnjan|groznjan|buje|brijuni|fažana|fazana|poreč|porec|hum/.test(loc);
    }
    if (regionId === 'hr_zagreb') {
      return idLower.startsWith('hr-zagreb-') || /zagreb|gornji grad|dolac|trakošćan|trakoscan|zagorje|samobor|plešivica|plesivica|varaždin|varazdin/.test(loc);
    }
    if (regionId === 'hr_kvarner') {
      return idLower.startsWith('hr-kvarner-') || /kvarner|opatija|lungomare|volosko|krk\b|vrbnik|lošinj|losinj|učka|ucka|vojak|rijeka|cres|rab\b/.test(loc);
    }
    if (regionId === 'hr_zadar_plitvice') {
      return idLower.startsWith('hr-zadar-') || /zadar|plitvice|plitvička|plitvicka|kornati|murter|šibenik|sibenik|pag\b|kolan|krka/.test(loc);
    }
  }

  if (countryId === 'hungary') {
    if (regionId === 'hu_budapest') {
      return idLower.startsWith('hu-budapest-') || /budapest|buda\b|pest\b|szentendre|visegrád|visegrad|esztergom|danube bend|széchenyi|szechenyi|gellért|gellert|rudas|parliament/.test(loc);
    }
    if (regionId === 'hu_balaton') {
      return idLower.startsWith('hu-balaton-') || /balaton|tihany|balatonfüred|balatonfured|badacsony|hévíz|heviz|keszthely|festetics|káli|kali/.test(loc);
    }
    if (regionId === 'hu_tokaj') {
      return idLower.startsWith('hu-tokaj-') || /tokaj|zemplén|zemplen|sárospatak|sarospatak|boldogkő|boldogko|hercegkút|hercegkut|mád|tarcal|bodrog/.test(loc);
    }
    if (regionId === 'hu_eger') {
      return idLower.startsWith('hu-eger-') || /eger|egerszalók|egerszalok|szilvásvárad|szilvasvarad|bükk|bukk|hortobágy|hortobagy|puszta|szépasszony|lillafüred|lillafured|hollókő|holloko/.test(loc);
    }
    if (regionId === 'hu_pecs') {
      return idLower.startsWith('hu-pecs-') || /pécs|pecs|villány|villany|zsolnay|siklós|siklos|szekszárd|szekszard|gemenc|baranya|mecsek|orfű|orfu|harkány|harkany/.test(loc);
    }
    if (regionId === 'hu_gyor') {
      return idLower.startsWith('hu-gyor-') || /győr|gyor|pannonhalma|sopron|fertőd|fertod|esterházy|esterhazy|fertő|ferto|neusiedl/.test(loc);
    }
  }

  const regions = getRegionsForCountry(countryId);
  const found = regions.find((r) => r.id === regionId);
  if (!found) return false;
  return found.locations.some((kw) => loc.includes(kw.toLowerCase()));
}

// Haversine formula for distance
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

// Scam-Free Taxi Estimator (SSOT delegated to locationService.calculateTaxiFare for capital-specific tariffs)
export function getTaxiEstimation(
  distanceKm: number,
  countryId?: string | null
): { rsd: string; eur: string; localDisplay: string; currencyCode: 'RSD' | 'EUR' | 'HUF' | 'TRY' } {
  const normalized = normalizeCountryId(countryId);
  const fare = calculateTaxiFare(distanceKm, normalized);
  return {
    rsd: fare.rsd,
    eur: fare.eur,
    localDisplay: fare.localDisplay,
    currencyCode: fare.currencyCode,
  };
}

export interface LocalTransitResolution {
  transit: TransitMetrics;
  usingJourneyOrigin: boolean;
  effectiveOriginLabel: string;
  effectiveOriginLabels: Record<string, string>;
  effectiveHubId?: string;
}

/**
 * Resolves transit metrics for a recommendation detail or LocalTransitCard view.
 * When a transient JourneyOriginContext matches the active country, calculates transit
 * statelessly from that origin (never mutating global locationService state).
 * Otherwise calculates from the supplied fallback Hub or active locationService origin.
 */
export function resolveLocalTransitForRecommendation(
  recCoords: { lat: number; lng: number } | null | undefined,
  countryId?: string | null,
  journeyOrigin?: JourneyOriginContext | null,
  fallbackHub?: Hub | null
): LocalTransitResolution {
  const normalizedCountry: CountryId = normalizeCountryId(countryId);

  if (
    journeyOrigin &&
    journeyOrigin.countryId === normalizedCountry &&
    journeyOrigin.coords &&
    Number.isFinite(journeyOrigin.coords.lat) &&
    Number.isFinite(journeyOrigin.coords.lng)
  ) {
    const canonicalHub = journeyOrigin.hubId
      ? resolveCanonicalHub(journeyOrigin.hubId, normalizedCountry)
      : null;
    const labels: Record<string, string> =
      journeyOrigin.labels ||
      canonicalHub?.labels || {
        en: journeyOrigin.label,
        sr: journeyOrigin.label,
        hu: journeyOrigin.label,
        es: journeyOrigin.label,
        de: journeyOrigin.label,
        ru: journeyOrigin.label,
        zh: journeyOrigin.label,
      };
    const transit = locationService.calculateTransitFromOrigin(
      {
        coords: journeyOrigin.coords,
        labelEn: labels.en || journeyOrigin.label,
        labelSr: labels.sr || journeyOrigin.label,
        labels,
        isLiveGps: journeyOrigin.source === 'live_gps',
        isWatching: false,
        isAbroad: false,
      },
      recCoords,
      normalizedCountry
    );
    return {
      transit,
      usingJourneyOrigin: true,
      effectiveOriginLabel: journeyOrigin.label,
      effectiveOriginLabels: labels,
      effectiveHubId: journeyOrigin.hubId,
    };
  }

  if (fallbackHub) {
    const labels: Record<string, string> = {
      en: fallbackHub.name.en,
      sr: fallbackHub.name.sr,
      hu: fallbackHub.name.hu || fallbackHub.name.en,
      es: fallbackHub.name.es,
      de: fallbackHub.name.de,
      ru: fallbackHub.name.ru,
      zh: fallbackHub.name.zh,
    };
    const transit = locationService.calculateTransitFromOrigin(
      {
        coords: fallbackHub.coordinates,
        labelEn: labels.en,
        labelSr: labels.sr,
        labels,
        isLiveGps: false,
        isWatching: false,
        isAbroad: false,
      },
      recCoords,
      normalizedCountry
    );
    return {
      transit,
      usingJourneyOrigin: false,
      effectiveOriginLabel: labels.en,
      effectiveOriginLabels: labels,
      effectiveHubId: fallbackHub.id,
    };
  }

  const transit = locationService.calculateTransitTo(recCoords, normalizedCountry);
  return {
    transit,
    usingJourneyOrigin: false,
    effectiveOriginLabel: transit.originLabelEn,
    effectiveOriginLabels: transit.originLabels,
  };
}

