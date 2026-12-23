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
          : BASE_HUBS;

  if (!hubAvailability) return baseList;
  const filtered = baseList.filter((hub) => isHubIdActive(hub.id, hubAvailability));
  return filtered.length > 0 ? filtered : baseList;
}

export function getRegionsForCountry(countryId?: string | null) {
  if (countryId === 'montenegro') return MONTENEGRO_REGIONS;
  if (countryId === 'croatia') return CROATIA_REGIONS;
  if (countryId === 'hungary') return HUNGARY_REGIONS;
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
): { rsd: string; eur: string; localDisplay: string; currencyCode: 'RSD' | 'EUR' | 'HUF' } {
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

