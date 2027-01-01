/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner Card Carousel Engine
 * 14-Slot Twice-Daily (AM/PM) Schedule Across 7 Days a Week — Per Country (RS / ME / HR / HU)
 * Governed via IDEMO Studio with Canonical Offline-First Fallbacks
 */

import { safeStorage } from './safeStorage';
import { getOptimizedImageUrl } from '../utils/assetHelper';
import {
  findCountryConfigStrict,
  getCountryCapabilities,
  type CountryId,
} from '../config/countries';
import {
  STUDIO_NEUTRAL_MEDIA,
  isAssetForeignToCountry,
} from './studioCountryMedia';
import type {
  StudioCountryAccessEntry,
  StudioCountryScopeResult,
} from './studioCountryScopeService';
import type { StudioUserSession } from '../components/studio/types';

// ── SERBIA (RS) Curated Local Assets (resolved via canonical Supabase Storage CDN) ──
const uvacImg = getOptimizedImageUrl('/assets/images/uvac_meanders_1778841048759.webp');
const kalemegdanSunsetImg = getOptimizedImageUrl('/assets/images/kalemegdanska_terasa_sunset_1778843501085.webp');
const golubacImg = getOptimizedImageUrl('/assets/images/golubac_fortress_danube_1778842880053.webp');
const silosiNightImg = getOptimizedImageUrl('/assets/images/silosi_belgrade_industrial_night_1778842947193.webp');
const manasijaImg = getOptimizedImageUrl('/assets/images/manasija_monastery_1778841065960.webp');
const salon1905Img = getOptimizedImageUrl('/assets/images/salon_1905_interior_1778845083168.webp');
const taraForestImg = getOptimizedImageUrl('/assets/images/tara_forest_reset_hike_1778848171218.webp');
const zemunKafanaImg = getOptimizedImageUrl('/assets/images/zemun_danube_kafana_1778846414640.webp');
const fruskaVineyardImg = getOptimizedImageUrl('/assets/images/fruska_gora_monastery_vineyard_1778842911981.webp');
const hypeSplavImg = getOptimizedImageUrl('/assets/images/hype_belgrade_splav_luxury_1778844082665.webp');
const ovcarKablarImg = getOptimizedImageUrl('/assets/images/ovcar_kablar_gorge_monastery_1778844065335.webp');
const rajackePimniceImg = getOptimizedImageUrl('/assets/images/rajacke_pimnice_village_1778843436699.webp');
const vrnjackaBanjaImg = getOptimizedImageUrl('/assets/images/vrnjacka_banja_1778841098566.webp');
const saintSavaInteriorImg = getOptimizedImageUrl('/assets/images/saint_sava_temple_interior_1778845911761.webp');

export interface PartnerCarouselSlide {
  id: string;
  dayIndex: number; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  slotTime: 'AM' | 'PM'; // AM: 06:00 - 18:00, PM: 18:00 - 06:00
  slotLabelEn: string;
  slotLabelSr: string;
  slotLabelHu?: string;
  titleEn: string;
  titleSr: string;
  titleHu?: string;
  locationEn: string;
  locationSr: string;
  locationHu?: string;
  tagEn: string;
  tagSr: string;
  tagHu?: string;
  imageUrl: string;
  isCustom?: boolean;
}

export const PARTNER_COMMUNITY_HERO_BY_COUNTRY: Record<
  CountryId,
  { imageUrl: string; fallbackUrl?: string; alt: string }
> = {
  serbia: {
    imageUrl: getOptimizedImageUrl('/assets/images/ovcar_kablar_gorge_monastery_1778844065335.webp'),
    fallbackUrl: getOptimizedImageUrl('/assets/images/banjska_stena_outlook_1778841232535.webp'),
    alt: 'Kablar Viewpoint & Ovčar-Kablar Gorge Serbia Landscape',
  },
  montenegro: {
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro-hero/boka.jpg'),
    alt: 'Bay of Kotor & Perast Montenegro Adriatic Landscape',
  },
  croatia: {
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia-hero/dubrovnik.jpg'),
    alt: 'Dubrovnik Old Town & Adriatic Coast Croatia Landscape',
  },
  hungary: {
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary-hero/budapest.jpg'),
    alt: 'Budapest Parliament & Danube Riverfront Hungary Landscape',
  },
};

export const PARTNER_ROTATING_IMAGES_BY_COUNTRY: Record<CountryId, string[]> = {
  serbia: [
    salon1905Img,
    getOptimizedImageUrl('/assets/images/banjska_stena_outlook_1778841232535.webp'),
    getOptimizedImageUrl('/assets/images/mokra_gora_sargan_eight_1778842930420.webp'),
    silosiNightImg,
  ],
  montenegro: [
    getOptimizedImageUrl('/assets/countries/montenegro/me-boka-01.jpg'),
    getOptimizedImageUrl('/assets/countries/montenegro/me-budva-01.jpg'),
    getOptimizedImageUrl('/assets/countries/montenegro/me-durmitor-01.jpg'),
    getOptimizedImageUrl('/assets/countries/montenegro/me-skadar-01.jpg'),
  ],
  croatia: [
    getOptimizedImageUrl('/assets/countries/croatia/hr-dubrovnik-01.jpg'),
    getOptimizedImageUrl('/assets/countries/croatia/hr-split-01.jpg'),
    getOptimizedImageUrl('/assets/countries/croatia/hr-istria-01.jpg'),
    getOptimizedImageUrl('/assets/countries/croatia/hr-zadar-01.jpg'),
  ],
  hungary: [
    getOptimizedImageUrl('/assets/countries/hungary/hu-budapest-01.jpg'),
    getOptimizedImageUrl('/assets/countries/hungary/hu-budapest-03.jpg'),
    getOptimizedImageUrl('/assets/countries/hungary/hu-balaton-01.jpg'),
    getOptimizedImageUrl('/assets/countries/hungary/hu-tokaj-01.jpg'),
  ],
};

// =============================================================================
// 1. SERBIA — CANONICAL 14-SLOT PARTNER CAROUSEL (100% PRESERVED)
// =============================================================================
export const CANONICAL_PARTNER_CAROUSEL_SLIDES: PartnerCarouselSlide[] = [
  // MONDAY (Day Index 1)
  {
    id: 'mon-am',
    dayIndex: 1,
    slotTime: 'AM',
    slotLabelEn: 'MONDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'PONEDELJAK DAN • 06:00–18:00',
    titleEn: 'Uvac Canyon Meanders',
    titleSr: 'Meandri Kanjona Uvca',
    locationEn: 'Sjenica & Pešter Plateau',
    locationSr: 'Sjenica i Pešterska Visoravan',
    tagEn: 'WILD NATURE & HABITAT',
    tagSr: 'DIVLJA PRIRODA I STANIŠTE',
    imageUrl: uvacImg,
  },
  {
    id: 'mon-pm',
    dayIndex: 1,
    slotTime: 'PM',
    slotLabelEn: 'MONDAY EVENING • 18:00–06:00',
    slotLabelSr: 'PONEDELJAK VEČE • 18:00–06:00',
    titleEn: 'Kalemegdan Sunset Confluence',
    titleSr: 'Zalazak Sunca na Kalemegdanu',
    locationEn: 'Belgrade Fortress & Terrace',
    locationSr: 'Beogradska Tvrđava i Terasa',
    tagEn: 'GOLDEN HOUR PANORAMA',
    tagSr: 'PANORAMA ZLATNOG ČASA',
    imageUrl: kalemegdanSunsetImg,
  },

  // TUESDAY (Day Index 2)
  {
    id: 'tue-am',
    dayIndex: 2,
    slotTime: 'AM',
    slotLabelEn: 'TUESDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'UTORAK DAN • 06:00–18:00',
    titleEn: 'Golubac Danube Fortress',
    titleSr: 'Golubačka Tvrđava na Dunavu',
    locationEn: 'Djerdap Gorge & Iron Gates',
    locationSr: 'Đerdapska Klisura i Gvozdena Vrata',
    tagEn: 'MEDIEVAL WATER CITADEL',
    tagSr: 'SREDNJEVEKOVNA VODENA TVRĐAVA',
    imageUrl: golubacImg,
  },
  {
    id: 'tue-pm',
    dayIndex: 2,
    slotTime: 'PM',
    slotLabelEn: 'TUESDAY EVENING • 18:00–06:00',
    slotLabelSr: 'UTORAK VEČE • 18:00–06:00',
    titleEn: 'Silosi Belgrade Riverside Arts',
    titleSr: 'Silosi Beograd i Dunavska Umetnost',
    locationEn: 'Dorćol Danube Waterfront',
    locationSr: 'Dorćolsko Dunavsko Priobalje',
    tagEn: 'CULTURAL LIGHTS & GATHERING',
    tagSr: 'KULTURNA RASVETA I SUSRETI',
    imageUrl: silosiNightImg,
  },

  // WEDNESDAY (Day Index 3)
  {
    id: 'wed-am',
    dayIndex: 3,
    slotTime: 'AM',
    slotLabelEn: 'WEDNESDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'SREDA DAN • 06:00–18:00',
    titleEn: 'Manasija Royal Monastery',
    titleSr: 'Kraljevski Manastir Manasija',
    locationEn: 'Despotovac, Resava Valley',
    locationSr: 'Despotovac, Resavska Dolina',
    tagEn: 'ROYAL HERITAGE & TOWERS',
    tagSr: 'KRALJEVSKA BAŠTINA I KULE',
    imageUrl: manasijaImg,
  },
  {
    id: 'wed-pm',
    dayIndex: 3,
    slotTime: 'PM',
    slotLabelEn: 'WEDNESDAY EVENING • 18:00–06:00',
    slotLabelSr: 'SREDA VEČE • 18:00–06:00',
    titleEn: 'Salon 1905 Heritage Dining',
    titleSr: 'Salon 1905 Istorijska Gastronomija',
    locationEn: 'Geozavod Palace, Belgrade',
    locationSr: 'Palata Geozavoda, Beograd',
    tagEn: 'BELLE ÉPOQUE LUXURY',
    tagSr: 'BELLE ÉPOQUE EKSKLUZIVA',
    imageUrl: salon1905Img,
  },

  // THURSDAY (Day Index 4)
  {
    id: 'thu-am',
    dayIndex: 4,
    slotTime: 'AM',
    slotLabelEn: 'THURSDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'ČETVRTAK DAN • 06:00–18:00',
    titleEn: 'Tara National Park Forest Reset',
    titleSr: 'Nacionalni Park Tara i Šumski Mir',
    locationEn: 'Bajina Bašta & Tara Canopy',
    locationSr: 'Bajina Bašta i Tarine Šume',
    tagEn: 'PRISTINE ALPINE RESIDENTIAL',
    tagSr: 'AUTENTIČNI PLANINSKI MIR',
    imageUrl: taraForestImg,
  },
  {
    id: 'thu-pm',
    dayIndex: 4,
    slotTime: 'PM',
    slotLabelEn: 'THURSDAY EVENING • 18:00–06:00',
    slotLabelSr: 'ČETVRTAK VEČE • 18:00–06:00',
    titleEn: 'Zemun Danube Quay at Twilight',
    titleSr: 'Zemunski Kej u Sumrak',
    locationEn: 'Gardoš Promenade & Riverfront',
    locationSr: 'Gardoš Promenada i Dunav',
    tagEn: 'TRADITIONAL KAFANA WARMTH',
    tagSr: 'TRADICIONALNA KAFANSKA TOPLINA',
    imageUrl: zemunKafanaImg,
  },

  // FRIDAY (Day Index 5)
  {
    id: 'fri-am',
    dayIndex: 5,
    slotTime: 'AM',
    slotLabelEn: 'FRIDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'PETAK DAN • 06:00–18:00',
    titleEn: 'Fruška Gora Monastic Vineyards',
    titleSr: 'Fruškogorski Manastirski Vinogradi',
    locationEn: 'Sremski Karlovci & Fruška Gora',
    locationSr: 'Sremski Karlovci i Fruška Gora',
    tagEn: 'ROLLING VINEYARDS & TERROIR',
    tagSr: 'VINORODNA BRDA I TEROAR',
    imageUrl: fruskaVineyardImg,
  },
  {
    id: 'fri-pm',
    dayIndex: 5,
    slotTime: 'PM',
    slotLabelEn: 'FRIDAY EVENING • 18:00–06:00',
    slotLabelSr: 'PETAK VEČE • 18:00–06:00',
    titleEn: 'Belgrade Waterfront Splav Lounge',
    titleSr: 'Beogradski Rečni Splav Saloni',
    locationEn: 'Sava Riverbank, Belgrade',
    locationSr: 'Savski Kej, Beograd',
    tagEn: 'RIVERSIDE NIGHTLIFE PRESTIGE',
    tagSr: 'REČNA NOĆNA EKSKLUZIVA',
    imageUrl: hypeSplavImg,
  },

  // SATURDAY (Day Index 6)
  {
    id: 'sat-am',
    dayIndex: 6,
    slotTime: 'AM',
    slotLabelEn: 'SATURDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'SUBOTA DAN • 06:00–18:00',
    titleEn: 'Ovčar-Kablar Gorge & Monasteries',
    titleSr: 'Ovčarsko-Kablarska Klisura i Manastiri',
    locationEn: 'West Morava River & Summit',
    locationSr: 'Zapadna Morava i Kablarski Vrh',
    tagEn: 'PANORAMIC GORGE VISTA',
    tagSr: 'PANORAMSKI POGLED NA KLISURU',
    imageUrl: ovcarKablarImg,
  },
  {
    id: 'sat-pm',
    dayIndex: 6,
    slotTime: 'PM',
    slotLabelEn: 'SATURDAY EVENING • 18:00–06:00',
    slotLabelSr: 'SUBOTA VEČE • 18:00–06:00',
    titleEn: 'Rajačke Pimnice Medieval Cellars',
    titleSr: 'Rajačke Pimnice i Kameni Podrumi',
    locationEn: 'Negotin Valley, Eastern Serbia',
    locationSr: 'Negotinska Krajina',
    tagEn: 'STONE ARCHITECTURE & WINE LORE',
    tagSr: 'KAMENA ARHITEKTURA I VINA',
    imageUrl: rajackePimniceImg,
  },

  // SUNDAY (Day Index 0)
  {
    id: 'sun-am',
    dayIndex: 0,
    slotTime: 'AM',
    slotLabelEn: 'SUNDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'NEDELJA DAN • 06:00–18:00',
    titleEn: 'Vrnjačka Banja Historic Spa Park',
    titleSr: 'Vrnjačka Banja i Istorijski Park',
    locationEn: 'Central Serbia Thermal Springs',
    locationSr: 'Termalni Izvori Centralne Srbije',
    tagEn: 'SERENE ROMAN THERMAL PROMENADE',
    tagSr: 'MIRNA PROMENADA I MINERALNI IZVORI',
    imageUrl: vrnjackaBanjaImg,
  },
  {
    id: 'sun-pm',
    dayIndex: 0,
    slotTime: 'PM',
    slotLabelEn: 'SUNDAY EVENING • 18:00–06:00',
    slotLabelSr: 'NEDELJA VEČE • 18:00–06:00',
    titleEn: 'Saint Sava Temple Gold Mosaics',
    titleSr: 'Hram Svetog Save i Zlatni Mozaici',
    locationEn: 'Vračar Plateau, Belgrade',
    locationSr: 'Vračarski Plato, Beograd',
    tagEn: 'BYZANTINE DOME ILLUMINATION',
    tagSr: 'VIZANTIJSKA KUPOLA I TIŠINA',
    imageUrl: saintSavaInteriorImg,
  },
];

// =============================================================================
// 2. MONTENEGRO (ME) — 14-SLOT PARTNER CAROUSEL (CREATOR-APPROVED CDN ASSETS)
// =============================================================================
export const MONTENEGRO_PARTNER_CAROUSEL_SLIDES: PartnerCarouselSlide[] = [
  // MONDAY (Day Index 1)
  {
    id: 'me-mon-am',
    dayIndex: 1,
    slotTime: 'AM',
    slotLabelEn: 'MONDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'PONEDELJAK DAN • 06:00–18:00',
    titleEn: 'Perast & Our Lady of the Rocks',
    titleSr: 'Perast i Gospa od Škrpjela',
    locationEn: 'Perast, Boka Bay',
    locationSr: 'Perast, Boka Kotorska',
    tagEn: 'BAROQUE MARITIME HERITAGE',
    tagSr: 'BAROKNA POMORSKA BAŠTINA',
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro/me-boka-01.jpg'),
  },
  {
    id: 'me-mon-pm',
    dayIndex: 1,
    slotTime: 'PM',
    slotLabelEn: 'MONDAY EVENING • 18:00–06:00',
    slotLabelSr: 'PONEDELJAK VEČE • 18:00–06:00',
    titleEn: 'Sveti Stefan & Miločer Pine Walk',
    titleSr: 'Sveti Stefan i Miločerski Park',
    locationEn: 'Sveti Stefan, Budva Riviera',
    locationSr: 'Sveti Stefan, Budvanska Rivijera',
    tagEn: 'ADRIATIC GOLDEN HOUR',
    tagSr: 'JADRANSKI ZLATNI ČAS',
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro/me-budva-01.jpg'),
  },

  // TUESDAY (Day Index 2)
  {
    id: 'me-tue-am',
    dayIndex: 2,
    slotTime: 'AM',
    slotLabelEn: 'TUESDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'UTORAK DAN • 06:00–18:00',
    titleEn: 'Black Lake Glacial Forest Circuit',
    titleSr: 'Crno Jezero i Durmitorske Šume',
    locationEn: 'Žabljak, Durmitor National Park',
    locationSr: 'Žabljak, Nacionalni Park Durmitor',
    tagEn: 'ALPINE GLACIAL SANCTUARY',
    tagSr: 'PLANINSKO GLACIJALNO JEZERO',
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro/me-durmitor-01.jpg'),
  },
  {
    id: 'me-tue-pm',
    dayIndex: 2,
    slotTime: 'PM',
    slotLabelEn: 'TUESDAY EVENING • 18:00–06:00',
    slotLabelSr: 'UTORAK VEČE • 18:00–06:00',
    titleEn: 'Budva Citadel & Venetian Ramparts',
    titleSr: 'Budvanska Citadela i Bedemi',
    locationEn: 'Budva Old Town',
    locationSr: 'Stari Grad Budva',
    tagEn: 'COASTAL CITADEL TWILIGHT',
    tagSr: 'PRIMORSKA CITADELA U SUMRAK',
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro/me-budva-02.jpg'),
  },

  // WEDNESDAY (Day Index 3)
  {
    id: 'me-wed-am',
    dayIndex: 3,
    slotTime: 'AM',
    slotLabelEn: 'WEDNESDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'SREDA DAN • 06:00–18:00',
    titleEn: 'Pavlova Strana & Rijeka Crnojevića',
    titleSr: 'Pavlova Strana i Rijeka Crnojevića',
    locationEn: 'Lake Skadar National Park',
    locationSr: 'Skadarsko Jezero',
    tagEn: 'RIVER BEND & WOODEN BOATS',
    tagSr: 'MEANDRI I DRVENI ČUNOVI',
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro/me-skadar-01.jpg'),
  },
  {
    id: 'me-wed-pm',
    dayIndex: 3,
    slotTime: 'PM',
    slotLabelEn: 'WEDNESDAY EVENING • 18:00–06:00',
    slotLabelSr: 'SREDA VEČE • 18:00–06:00',
    titleEn: 'Šipčanik Underground Wine Vault',
    titleSr: 'Podzemni Vinski Podrum Šipčanik',
    locationEn: 'Ćemovsko Polje, Podgorica',
    locationSr: 'Ćemovsko Polje, Podgorica',
    tagEn: 'VRANAC RESERVE & CELLAR',
    tagSr: 'VRANAC REZERVA I PODRUM',
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro/me-skadar-04.jpg'),
  },

  // THURSDAY (Day Index 4)
  {
    id: 'me-thu-am',
    dayIndex: 4,
    slotTime: 'AM',
    slotLabelEn: 'THURSDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'ČETVRTAK DAN • 06:00–18:00',
    titleEn: 'San Giovanni Fortress Dawn Ascent',
    titleSr: 'Tvrđava San Đovani iznad Kotora',
    locationEn: 'Kotor Old Town',
    locationSr: 'Stari Grad Kotor',
    tagEn: 'FJORD SUMMIT PANORAMA',
    tagSr: 'PANORAMA BOKOKOTORSKOG ZALIVA',
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro/me-boka-02.jpg'),
  },
  {
    id: 'me-thu-pm',
    dayIndex: 4,
    slotTime: 'PM',
    slotLabelEn: 'THURSDAY EVENING • 18:00–06:00',
    slotLabelSr: 'ČETVRTAK VEČE • 18:00–06:00',
    titleEn: 'Ljuta Oyster & Mussel Tasting',
    titleSr: 'Degustacija Ostriga u Ljutoj',
    locationEn: 'Ljuta & Orahovac, Boka Bay',
    locationSr: 'Ljuta i Orahovac, Boka Kotorska',
    tagEn: 'SEA-TO-TABLE BOKA GASTRONOMY',
    tagSr: 'BOKELJSKA GASTRONOMIJA NA MORU',
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro/me-boka-03.jpg'),
  },

  // FRIDAY (Day Index 5)
  {
    id: 'me-fri-am',
    dayIndex: 5,
    slotTime: 'AM',
    slotLabelEn: 'FRIDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'PETAK DAN • 06:00–18:00',
    titleEn: 'Njegoš Mausoleum on Jezerski Peak',
    titleSr: 'Njegošev Mauzolej na Lovćenu',
    locationEn: 'Lovćen National Park',
    locationSr: 'Nacionalni Park Lovćen',
    tagEn: 'MOUNTAIN CROWN & HERITAGE',
    tagSr: 'PLANINSKI VRH I BAŠTINA',
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro/me-lovcen-01.jpg'),
  },
  {
    id: 'me-fri-pm',
    dayIndex: 5,
    slotTime: 'PM',
    slotLabelEn: 'FRIDAY EVENING • 18:00–06:00',
    slotLabelSr: 'PETAK VEČE • 18:00–06:00',
    titleEn: 'Njeguši Village Smokehouse & Pršut',
    titleSr: 'Njeguška Sušara, Pršut i Sir',
    locationEn: 'Njeguši Village, Lovćen',
    locationSr: 'Selo Njeguši, Lovćen',
    tagEn: 'HIGHLAND CULINARY CRAFT',
    tagSr: 'PLANINSKA GASTRONOMSKA TRADICIJA',
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro/me-lovcen-03.jpg'),
  },

  // SATURDAY (Day Index 6)
  {
    id: 'me-sat-am',
    dayIndex: 6,
    slotTime: 'AM',
    slotLabelEn: 'SATURDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'SUBOTA DAN • 06:00–18:00',
    titleEn: 'Tara River Canyon & Đurđevića Bridge',
    titleSr: 'Kanjon Tare i Đurđevića Most',
    locationEn: 'Đurđevića Tara, North Montenegro',
    locationSr: 'Đurđevića Tara, Sever Crne Gore',
    tagEn: 'EUROPE’S DEEPEST CANYON',
    tagSr: 'NAJDUBLJI KANJON EVROPE',
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro/me-durmitor-02.jpg'),
  },
  {
    id: 'me-sat-pm',
    dayIndex: 6,
    slotTime: 'PM',
    slotLabelEn: 'SATURDAY EVENING • 18:00–06:00',
    slotLabelSr: 'SUBOTA VEČE • 18:00–06:00',
    titleEn: 'Ulcinj Old Town Sea-Cliff Ramparts',
    titleSr: 'Stari Grad Ulcinj nad Liticama',
    locationEn: 'Ulcinj Old Town, South Coast',
    locationSr: 'Stari Grad Ulcinj',
    tagEn: 'MEDITERRANEAN CLIFF SUNSET',
    tagSr: 'ZALAZAK NAD MORSKIM LITICAMA',
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro/me-ulcinj-02.jpg'),
  },

  // SUNDAY (Day Index 0)
  {
    id: 'me-sun-am',
    dayIndex: 0,
    slotTime: 'AM',
    slotLabelEn: 'SUNDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'NEDELJA DAN • 06:00–18:00',
    titleEn: 'Biogradska Gora Primeval Forest',
    titleSr: 'Prašuma Biogradska Gora i Jezero',
    locationEn: 'Biogradska Gora, Kolašin',
    locationSr: 'Biogradska Gora, Kolašin',
    tagEn: 'ANCIENT RAINFOREST SANCTUARY',
    tagSr: 'DREVNA PRAŠUMA I MIR',
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro/me-durmitor-04.jpg'),
  },
  {
    id: 'me-sun-pm',
    dayIndex: 0,
    slotTime: 'PM',
    slotLabelEn: 'SUNDAY EVENING • 18:00–06:00',
    slotLabelSr: 'NEDELJA VEČE • 18:00–06:00',
    titleEn: 'Stari Bar Citadel & Ancient Olive Tree',
    titleSr: 'Stari Bar i Maslina stara 2.200 god.',
    locationEn: 'Stari Bar & Mirovica, Bar Coast',
    locationSr: 'Stari Bar i Mirovica, Bar',
    tagEn: 'STONE RUINS & OLIVE GROVES',
    tagSr: 'KAMENA BAŠTINA I MASLINJACI',
    imageUrl: getOptimizedImageUrl('/assets/countries/montenegro/me-ulcinj-01.jpg'),
  },
];

// =============================================================================
// 3. CROATIA (HR) — 14-SLOT PARTNER CAROUSEL (CREATOR-APPROVED CDN ASSETS)
// =============================================================================
export const CROATIA_PARTNER_CAROUSEL_SLIDES: PartnerCarouselSlide[] = [
  // MONDAY (Day Index 1)
  {
    id: 'hr-mon-am',
    dayIndex: 1,
    slotTime: 'AM',
    slotLabelEn: 'MONDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'PONEDJELJAK DAN • 06:00–18:00',
    titleEn: 'Dubrovnik City Walls & Fort Lovrijenac',
    titleSr: 'Dubrovačke Zidine i Tvrđava Lovrijenac',
    locationEn: 'Dubrovnik Old Town',
    locationSr: 'Stari Grad Dubrovnik',
    tagEn: 'ADRIATIC MARITIME RAMPARTS',
    tagSr: 'JADRANSKI KAMENI BEDEMI',
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia/hr-dubrovnik-01.jpg'),
  },
  {
    id: 'hr-mon-pm',
    dayIndex: 1,
    slotTime: 'PM',
    slotLabelEn: 'MONDAY EVENING • 18:00–06:00',
    slotLabelSr: 'PONEDJELJAK VEČER • 18:00–06:00',
    titleEn: 'Zadar Sea Organ & Roman Forum Sunset',
    titleSr: 'Zadarske Morske Orgulje i Zalazak',
    locationEn: 'Zadar Old Town Peninsula',
    locationSr: 'Poluotok Zadar',
    tagEn: 'ADRIATIC SUNSET SYMPHONY',
    tagSr: 'SIMFONIJA ZALASKA SUNCA',
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia/hr-zadar-02.jpg'),
  },

  // TUESDAY (Day Index 2)
  {
    id: 'hr-tue-am',
    dayIndex: 2,
    slotTime: 'AM',
    slotLabelEn: 'TUESDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'UTORAK DAN • 06:00–18:00',
    titleEn: 'Plitvice Lakes Travertine Waterfalls',
    titleSr: 'Plitvička Jezera i Sedreni Slapovi',
    locationEn: 'Plitvice Lakes National Park',
    locationSr: 'Nacionalni Park Plitvička Jezera',
    tagEn: 'UNESCO TURQUOISE CASCADES',
    tagSr: 'UNESCO TIRKIZNI SLAPOVI',
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia/hr-zadar-01.jpg'),
  },
  {
    id: 'hr-tue-pm',
    dayIndex: 2,
    slotTime: 'PM',
    slotLabelEn: 'TUESDAY EVENING • 18:00–06:00',
    slotLabelSr: 'UTORAK VEČER • 18:00–06:00',
    titleEn: 'Rovinj Bell Tower & Batana Harbour',
    titleSr: 'Rovinjski Zvonik i Luka Batana',
    locationEn: 'Rovinj Old Town, Istria',
    locationSr: 'Stari Grad Rovinj, Istra',
    tagEn: 'ISTRIAN TWILIGHT WATERFRONT',
    tagSr: 'ISTARSKA RIVA U SUMRAK',
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia/hr-istria-01.jpg'),
  },

  // WEDNESDAY (Day Index 3)
  {
    id: 'hr-wed-am',
    dayIndex: 3,
    slotTime: 'AM',
    slotLabelEn: 'WEDNESDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'SRIJEDA DAN • 06:00–18:00',
    titleEn: 'Diocletian’s Palace & Peristyle Walk',
    titleSr: 'Dioklecijanova Palača i Peristil',
    locationEn: 'Split Old Town',
    locationSr: 'Stari Grad Split',
    tagEn: 'IMPERIAL ROMAN HERITAGE',
    tagSr: 'RIMSKA CARSKA BAŠTINA',
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia/hr-split-01.jpg'),
  },
  {
    id: 'hr-wed-pm',
    dayIndex: 3,
    slotTime: 'PM',
    slotLabelEn: 'WEDNESDAY EVENING • 18:00–06:00',
    slotLabelSr: 'SRIJEDA VEČER • 18:00–06:00',
    titleEn: 'Krk Island Vrbnik Žlahtina Cellars',
    titleSr: 'Vrbnik na Krku i Podrumi Žlahtine',
    locationEn: 'Vrbnik, Krk Island',
    locationSr: 'Vrbnik, Otok Krk',
    tagEn: 'CLIFFTOP WINE & TERROIR',
    tagSr: 'VINSKI PODRUMI NA LITICI',
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia/hr-kvarner-03.jpg'),
  },

  // THURSDAY (Day Index 4)
  {
    id: 'hr-thu-am',
    dayIndex: 4,
    slotTime: 'AM',
    slotLabelEn: 'THURSDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'ČETVRTAK DAN • 06:00–18:00',
    titleEn: 'Zagreb Upper Town & Dolac Market',
    titleSr: 'Zagrebački Gornji Grad i Dolac',
    locationEn: 'Gornji Grad, Zagreb',
    locationSr: 'Gornji Grad, Zagreb',
    tagEn: 'CAPITAL HERITAGE & CULTURE',
    tagSr: 'BAŠTINA GLAVNOGA GRADA',
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia/hr-zagreb-01.jpg'),
  },
  {
    id: 'hr-thu-pm',
    dayIndex: 4,
    slotTime: 'PM',
    slotLabelEn: 'THURSDAY EVENING • 18:00–06:00',
    slotLabelSr: 'ČETVRTAK VEČER • 18:00–06:00',
    titleEn: 'Opatija Lungomare & Villa Angiolina',
    titleSr: 'Opatijski Lungomare i Villa Angiolina',
    locationEn: 'Opatija, Kvarner Bay',
    locationSr: 'Opatija, Kvarner',
    tagEn: 'BELLE ÉPOQUE RIVIERA',
    tagSr: 'BELLE ÉPOQUE RIVIJERA',
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia/hr-kvarner-01.jpg'),
  },

  // FRIDAY (Day Index 5)
  {
    id: 'hr-fri-am',
    dayIndex: 5,
    slotTime: 'AM',
    slotLabelEn: 'FRIDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'PETAK DAN • 06:00–18:00',
    titleEn: 'Hvar Fortica & Pakleni Islands Cove',
    titleSr: 'Hvarska Fortica i Pakleni Otoci',
    locationEn: 'Hvar Town & Pakleni Islands',
    locationSr: 'Grad Hvar i Pakleni Otoci',
    tagEn: 'ISLAND SAILING & CITADEL',
    tagSr: 'OTOČKA PLOVIDBA I TVRĐAVA',
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia/hr-split-03.jpg'),
  },
  {
    id: 'hr-fri-pm',
    dayIndex: 5,
    slotTime: 'PM',
    slotLabelEn: 'FRIDAY EVENING • 18:00–06:00',
    slotLabelSr: 'PETAK VEČER • 18:00–06:00',
    titleEn: 'Pula Roman Amphitheatre & Arch',
    titleSr: 'Pulska Rimska Arena u Sumrak',
    locationEn: 'Pula, Southern Istria',
    locationSr: 'Pula, Južna Istra',
    tagEn: 'CLASSICAL STONE ARENA',
    tagSr: 'ANTIČKA KAMENA ARENA',
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia/hr-istria-02.jpg'),
  },

  // SATURDAY (Day Index 6)
  {
    id: 'hr-sat-am',
    dayIndex: 6,
    slotTime: 'AM',
    slotLabelEn: 'SATURDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'SUBOTA DAN • 06:00–18:00',
    titleEn: 'Motovun Forest Truffle Hunt & Konoba',
    titleSr: 'Lov na Tartufe u Motovunu',
    locationEn: 'Motovun & Mirna Valley, Istria',
    locationSr: 'Motovun i Dolina Mirne, Istra',
    tagEn: 'ISTRIAN GASTRONOMY & WOODS',
    tagSr: 'ISTARSKI TARTUFI I ŠUME',
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia/hr-istria-03.jpg'),
  },
  {
    id: 'hr-sat-pm',
    dayIndex: 6,
    slotTime: 'PM',
    slotLabelEn: 'SATURDAY EVENING • 18:00–06:00',
    slotLabelSr: 'SUBOTA VEČER • 18:00–06:00',
    titleEn: 'Korčula Stone Alleys & Moreška Lore',
    titleSr: 'Stari Grad Korčula i Moreška',
    locationEn: 'Korčula Old Town, South Dalmatia',
    locationSr: 'Stari Grad Korčula, Dalmacija',
    tagEn: 'ISLAND STONE HERITAGE',
    tagSr: 'OTOČKA KAMENA BAŠTINA',
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia/hr-dubrovnik-05.jpg'),
  },

  // SUNDAY (Day Index 0)
  {
    id: 'hr-sun-am',
    dayIndex: 0,
    slotTime: 'AM',
    slotLabelEn: 'SUNDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'NEDJELJA DAN • 06:00–18:00',
    titleEn: 'Lokrum Island Botanical Sanctuary',
    titleSr: 'Otok Lokrum i Benediktinski Vrtovi',
    locationEn: 'Lokrum Island, Dubrovnik',
    locationSr: 'Otok Lokrum, Dubrovnik',
    tagEn: 'CYPRESS ISLAND SANCTUARY',
    tagSr: 'OTOK ČEMPRESA I BOTANIKE',
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia/hr-dubrovnik-02.jpg'),
  },
  {
    id: 'hr-sun-pm',
    dayIndex: 0,
    slotTime: 'PM',
    slotLabelEn: 'SUNDAY EVENING • 18:00–06:00',
    slotLabelSr: 'NEDJELJA VEČER • 18:00–06:00',
    titleEn: 'Trakošćan Lakeside Castle & Zagorje',
    titleSr: 'Dvorac Trakošćan i Hrvatsko Zagorje',
    locationEn: 'Trakošćan, Hrvatsko Zagorje',
    locationSr: 'Trakošćan, Hrvatsko Zagorje',
    tagEn: 'CONTINENTAL HILLTOP CASTLE',
    tagSr: 'DVORAC I ZAGORSKI BREGI',
    imageUrl: getOptimizedImageUrl('/assets/countries/croatia/hr-zagreb-03.jpg'),
  },
];

// =============================================================================
// 4. HUNGARY (HU) — 14-SLOT PARTNER CAROUSEL (CREATOR-APPROVED CDN ASSETS + HU)
// =============================================================================
export const HUNGARY_PARTNER_CAROUSEL_SLIDES: PartnerCarouselSlide[] = [
  // MONDAY (Day Index 1)
  {
    id: 'hu-mon-am',
    dayIndex: 1,
    slotTime: 'AM',
    slotLabelEn: 'MONDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'PONEDELJAK DAN • 06:00–18:00',
    slotLabelHu: 'HÉTFŐ NAPPAL • 06:00–18:00',
    titleEn: 'Buda Castle & Fisherman’s Bastion',
    titleSr: 'Budimski Zamak i Ribarski Bastion',
    titleHu: 'Budai Várnegyed és Halászbástya',
    locationEn: 'Buda Castle Hill, Budapest',
    locationSr: 'Budimsko Brdo, Budimpešta',
    locationHu: 'Várhegy, Budapest',
    tagEn: 'ROYAL DANUBE PANORAMA',
    tagSr: 'KRALJEVSKA PANORAMA DUNAVA',
    tagHu: 'KIRÁLYI DUNAI PANORÁMA',
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary/hu-budapest-01.jpg'),
  },
  {
    id: 'hu-mon-pm',
    dayIndex: 1,
    slotTime: 'PM',
    slotLabelEn: 'MONDAY EVENING • 18:00–06:00',
    slotLabelSr: 'PONEDELJAK VEČE • 18:00–06:00',
    slotLabelHu: 'HÉTFŐ ESTE • 18:00–06:00',
    titleEn: 'Hungarian Parliament Evening Glow',
    titleSr: 'Mađarski Parlament i Večernji Dunav',
    titleHu: 'Országház és esti Duna-korzó',
    locationEn: 'Kossuth Lajos tér, Budapest',
    locationSr: 'Trg Košuta Lajoša, Budimpešta',
    locationHu: 'Kossuth Lajos tér, Budapest',
    tagEn: 'DANUBE ARCHITECTURAL LIGHTS',
    tagSr: 'DUNAVSKA ARHITEKTURA U SVETLU',
    tagHu: 'KIVILÁGÍTOTT DUNA-PART',
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary/hu-budapest-03.jpg'),
  },

  // TUESDAY (Day Index 2)
  {
    id: 'hu-tue-am',
    dayIndex: 2,
    slotTime: 'AM',
    slotLabelEn: 'TUESDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'UTORAK DAN • 06:00–18:00',
    slotLabelHu: 'KEDD NAPPAL • 06:00–18:00',
    titleEn: 'Tihany Abbey & Lavender Peninsula',
    titleSr: 'Opatija Tihanj i Poluostrvo Lavande',
    titleHu: 'Tihanyi Bencés Apátság és levendulás',
    locationEn: 'Tihany Peninsula, Lake Balaton',
    locationSr: 'Poluostrvo Tihanj, Jezero Balaton',
    locationHu: 'Tihanyi-félsziget, Balaton',
    tagEn: 'BALATON HERITAGE & LAVENDER',
    tagSr: 'BALATONSKA BAŠTINA I LAVANDA',
    tagHu: 'BALATONI ÖRÖKSÉG ÉS LEVENDULA',
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary/hu-balaton-01.jpg'),
  },
  {
    id: 'hu-tue-pm',
    dayIndex: 2,
    slotTime: 'PM',
    slotLabelEn: 'TUESDAY EVENING • 18:00–06:00',
    slotLabelSr: 'UTORAK VEČE • 18:00–06:00',
    slotLabelHu: 'KEDD ESTE • 18:00–06:00',
    titleEn: 'Tokaj Historic Volcanic Aszú Cellars',
    titleSr: 'Vulkanski Podrumi Tokaja i Asu Vino',
    titleHu: 'Tokaji történelmi vulkáni borospincék',
    locationEn: 'Tokaj Historic Wine Country',
    locationSr: 'Istorijski Centar Tokaja',
    locationHu: 'Tokaj-Hegyalja',
    tagEn: 'ROYAL ASZÚ TERROIR',
    tagSr: 'KRALJEVSKI VINSKI TEROAR',
    tagHu: 'TOKAJI ASZÚ BORVIDÉK',
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary/hu-tokaj-01.jpg'),
  },

  // WEDNESDAY (Day Index 3)
  {
    id: 'hu-wed-am',
    dayIndex: 3,
    slotTime: 'AM',
    slotLabelEn: 'WEDNESDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'SREDA DAN • 06:00–18:00',
    slotLabelHu: 'SZERDA NAPPAL • 06:00–18:00',
    titleEn: 'Széchenyi & Rudas Thermal Baths',
    titleSr: 'Termalne Banje Sečenji i Rudaš',
    titleHu: 'Széchenyi és Rudas gyógyfürdők',
    locationEn: 'City Park & Gellért, Budapest',
    locationSr: 'Gradski Park i Gelert, Budimpešta',
    locationHu: 'Városliget és Gellért-part, Budapest',
    tagEn: 'THERMAL WELLBEING RITUAL',
    tagSr: 'TERMALNI VELNES RITUAL',
    tagHu: 'GYÓGYFÜRDŐ-HAGYOMÁNY',
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary/hu-budapest-02.jpg'),
  },
  {
    id: 'hu-wed-pm',
    dayIndex: 3,
    slotTime: 'PM',
    slotLabelEn: 'WEDNESDAY EVENING • 18:00–06:00',
    slotLabelSr: 'SREDA VEČE • 18:00–06:00',
    slotLabelHu: 'SZERDA ESTE • 18:00–06:00',
    titleEn: 'Villány Red Wine Row & Cellars',
    titleSr: 'Vinska Ulica Vilanja i Podrumi',
    titleHu: 'Villányi pincesor és vörösborok',
    locationEn: 'Villány & Siklós, South Hungary',
    locationSr: 'Vilanj i Šikloš, Južna Mađarska',
    locationHu: 'Villány és Siklós, Baranya',
    tagEn: 'SOUTHERN WINE CELLAR ROW',
    tagSr: 'JUŽNA VINSKA ULICA',
    tagHu: 'DÉL-DUNÁNTÚLI PINCESOR',
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary/hu-pecs-03.jpg'),
  },

  // THURSDAY (Day Index 4)
  {
    id: 'hu-thu-am',
    dayIndex: 4,
    slotTime: 'AM',
    slotLabelEn: 'THURSDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'ČETVRTAK DAN • 06:00–18:00',
    slotLabelHu: 'CSÜTÖRTÖK NAPPAL • 06:00–18:00',
    titleEn: 'Pannonhalma Archabbey & Library',
    titleSr: 'Opatija Panonhalma i Biblioteka',
    titleHu: 'Pannonhalmi Főapátság és Könyvtár',
    locationEn: 'Pannonhalma, West Transdanubia',
    locationSr: 'Panonhalma, Zapadna Mađarska',
    locationHu: 'Pannonhalma, Győr-Moson-Sopron',
    tagEn: 'MILLENNIAL MONASTIC HERITAGE',
    tagSr: 'MILENIJUMSKA MANASTIRSKA BAŠTINA',
    tagHu: 'EZERÉVES APÁTSÁGI ÖRÖKSÉG',
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary/hu-gyor-01.jpg'),
  },
  {
    id: 'hu-thu-pm',
    dayIndex: 4,
    slotTime: 'PM',
    slotLabelEn: 'THURSDAY EVENING • 18:00–06:00',
    slotLabelSr: 'ČETVRTAK VEČE • 18:00–06:00',
    slotLabelHu: 'CSÜTÖRTÖK ESTE • 18:00–06:00',
    titleEn: 'Eger Castle & Baroque Old Town',
    titleSr: 'Tvrđava Eger i Barokni Stari Grad',
    titleHu: 'Egri Vár és barokk belváros',
    locationEn: 'Eger Historic Old Town',
    locationSr: 'Stari Grad Eger',
    locationHu: 'Eger történelmi belvárosa',
    tagEn: 'BAROQUE TOWN & BIKAVÉR',
    tagSr: 'BAROKNI GRAD I VINO BIKAVER',
    tagHu: 'BAROKK BELVÁROS ÉS BIKAVÉR',
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary/hu-eger-01.jpg'),
  },

  // FRIDAY (Day Index 5)
  {
    id: 'hu-fri-am',
    dayIndex: 5,
    slotTime: 'AM',
    slotLabelEn: 'FRIDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'PETAK DAN • 06:00–18:00',
    slotLabelHu: 'PÉNTEK NAPPAL • 06:00–18:00',
    titleEn: 'Szentendre & Visegrád Danube Bend',
    titleSr: 'Sentandreja i Višegrad na Dunavu',
    titleHu: 'Szentendre és Visegrád a Dunakanyarban',
    locationEn: 'Danube Bend, North of Budapest',
    locationSr: 'Okuka Dunava, Severno od Budimpešte',
    locationHu: 'Dunakanyar, Szentendre és Visegrád',
    tagEn: 'ARTISTS’ TOWN & RIVER BEND',
    tagSr: 'UMETNIČKI GRAD I OKUKA DUNAVA',
    tagHu: 'MŰVÉSZVÁROS ÉS DUNAKANYAR',
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary/hu-budapest-05.jpg'),
  },
  {
    id: 'hu-fri-pm',
    dayIndex: 5,
    slotTime: 'PM',
    slotLabelEn: 'FRIDAY EVENING • 18:00–06:00',
    slotLabelSr: 'PETAK VEČE • 18:00–06:00',
    slotLabelHu: 'PÉNTEK ESTE • 18:00–06:00',
    titleEn: 'Badacsony Volcanic Wine Terraces',
    titleSr: 'Bazaltne Vinske Terase Badačonja',
    titleHu: 'Badacsonyi bazaltorgonák és borteraszok',
    locationEn: 'Badacsony, North Lake Balaton',
    locationSr: 'Badačonj, Severni Balaton',
    locationHu: 'Badacsony, Észak-Balaton',
    tagEn: 'VOLCANIC LAKE SUNSET',
    tagSr: 'VULKANSKI ZALAZAK NAD BALATONOM',
    tagHu: 'VULKÁNI NAPLEMENTE A BALATONON',
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary/hu-balaton-02.jpg'),
  },

  // SATURDAY (Day Index 6)
  {
    id: 'hu-sat-am',
    dayIndex: 6,
    slotTime: 'AM',
    slotLabelEn: 'SATURDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'SUBOTA DAN • 06:00–18:00',
    slotLabelHu: 'SZOMBAT NAPPAL • 06:00–18:00',
    titleEn: 'Lillafüred Forest Palace & Lake Hámori',
    titleSr: 'Šumski Dvorac Lilafired i Jezero Hamori',
    titleHu: 'Lillafüredi Palotaszálló és Hámori-tó',
    locationEn: 'Lillafüred, Bükk National Park',
    locationSr: 'Lilafired, Nacionalni Park Bik',
    locationHu: 'Lillafüred, Bükki Nemzeti Park',
    tagEn: 'FOREST PALACE & MOUNTAIN AIR',
    tagSr: 'ŠUMSKI DVORAC I PLANINSKI MIR',
    tagHu: 'ERDEI PALOTA ÉS BÜKKI TÚRÁK',
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary/hu-eger-03.jpg'),
  },
  {
    id: 'hu-sat-pm',
    dayIndex: 6,
    slotTime: 'PM',
    slotLabelEn: 'SATURDAY EVENING • 18:00–06:00',
    slotLabelSr: 'SUBOTA VEČE • 18:00–06:00',
    slotLabelHu: 'SZOMBAT ESTE • 18:00–06:00',
    titleEn: 'Pécs UNESCO Necropolis & Old Town',
    titleSr: 'Pečuj: UNESCO Nekropola i Stari Grad',
    titleHu: 'Pécsi ókeresztény sírkamrák és belváros',
    locationEn: 'Pécs Historic Center',
    locationSr: 'Stari Grad Pečuj',
    locationHu: 'Pécs belvárosa',
    tagEn: 'MEDITERRANEAN SOUTHERN HERITAGE',
    tagSr: 'JUŽNA KULTURNA BAŠTINA',
    tagHu: 'VILÁGÖRÖKSÉGI BELVÁROS',
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary/hu-pecs-01.jpg'),
  },

  // SUNDAY (Day Index 0)
  {
    id: 'hu-sun-am',
    dayIndex: 0,
    slotTime: 'AM',
    slotLabelEn: 'SUNDAY DAYLIGHT • 06:00–18:00',
    slotLabelSr: 'NEDELJA DAN • 06:00–18:00',
    slotLabelHu: 'VASÁRNAP NAPPAL • 06:00–18:00',
    titleEn: 'Sárospatak Rákóczi Castle & Library',
    titleSr: 'Tvrđava Rakoci u Šarošpataku',
    titleHu: 'Sárospataki Rákóczi-vár és Nagykönyvtár',
    locationEn: 'Sárospatak, Zemplén Hills',
    locationSr: 'Šarošpatak, Zemplen',
    locationHu: 'Sárospatak, Zemplén',
    tagEn: 'RENAISSANCE FORTRESS & BOOKS',
    tagSr: 'RENESANSNA TVRĐAVA I BIBLIOTEKA',
    tagHu: 'RENESZÁNSZ VÁR ÉS KÖNYVTÁR',
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary/hu-tokaj-03.jpg'),
  },
  {
    id: 'hu-sun-pm',
    dayIndex: 0,
    slotTime: 'PM',
    slotLabelEn: 'SUNDAY EVENING • 18:00–06:00',
    slotLabelSr: 'NEDELJA VEČE • 18:00–06:00',
    slotLabelHu: 'VASÁRNAP ESTE • 18:00–06:00',
    titleEn: 'Fertőd Esterházy Palace & Lake Fertő',
    titleSr: 'Dvorac Esterhazi u Ferteedu',
    titleHu: 'Fertődi Esterházy-kastély és Fertő-tó',
    locationEn: 'Fertőd & Lake Fertő, West Hungary',
    locationSr: 'Ferteed i Jezero Ferte',
    locationHu: 'Fertőd és Fertő-tó',
    tagEn: 'ROCOCO PALACE & REEDLANDS',
    tagSr: 'ROKOKO DVORAC I OBALE JEZERA',
    tagHu: 'ROKOKÓ KASTÉLY ÉS TÓVIDÉK',
    imageUrl: getOptimizedImageUrl('/assets/countries/hungary/hu-gyor-05.jpg'),
  },
];

export const CANONICAL_PARTNER_CAROUSEL_BY_COUNTRY: Record<CountryId, PartnerCarouselSlide[]> = {
  serbia: CANONICAL_PARTNER_CAROUSEL_SLIDES,
  montenegro: MONTENEGRO_PARTNER_CAROUSEL_SLIDES,
  croatia: CROATIA_PARTNER_CAROUSEL_SLIDES,
  hungary: HUNGARY_PARTNER_CAROUSEL_SLIDES,
};

const STORAGE_KEY = 'idemo_partner_carousel_config_v1';
const DRAFT_STORAGE_KEY = 'idemo_partner_carousel_draft_v1';
export const EVENT_PARTNER_CAROUSEL_UPDATED = 'idemo_partner_carousel_updated';
export const EVENT_PARTNER_CAROUSEL_DRAFT_UPDATED = 'idemo_partner_carousel_draft_updated';

function normalizeCarouselCountryKey(countryId?: CountryId | string | null): string {
  const raw = String(countryId ?? '').trim().toLowerCase();
  if (!raw) return '';
  if (raw === 'rs' || raw === 'serbia') return 'serbia';
  if (raw === 'me' || raw === 'montenegro') return 'montenegro';
  if (raw === 'hr' || raw === 'croatia') return 'croatia';
  if (raw === 'hu' || raw === 'hungary') return 'hungary';
  if (raw === 'es' || raw === 'spain') return 'spain';
  if (raw === 'gr' || raw === 'greece') return 'greece';
  if (raw === 'it' || raw === 'italy') return 'italy';
  if (raw === 'tr' || raw === 'turkey') return 'turkey';
  if (raw === 'zz' || raw === 'zedland') return 'zz';
  return raw;
}

function getStorageKeyForCountry(countryId: CountryId = 'serbia'): string {
  const key = normalizeCarouselCountryKey(countryId) || 'serbia';
  return key === 'serbia' ? STORAGE_KEY : `${STORAGE_KEY}_${key}`;
}

function getDraftStorageKeyForCountry(countryId: CountryId = 'serbia'): string {
  const key = normalizeCarouselCountryKey(countryId) || 'serbia';
  return key === 'serbia' ? DRAFT_STORAGE_KEY : `${DRAFT_STORAGE_KEY}_${key}`;
}

function resolveCarouselIsoCode(countryId?: CountryId | string | null): string {
  const key = normalizeCarouselCountryKey(countryId);
  if (!key) return '';
  if (key === 'zz') return 'ZZ';
  const cfg = findCountryConfigStrict(countryId);
  if (cfg?.countryCode) return cfg.countryCode.toUpperCase();
  const map: Record<string, string> = {
    serbia: 'RS',
    montenegro: 'ME',
    croatia: 'HR',
    hungary: 'HU',
    spain: 'ES',
    greece: 'GR',
    italy: 'IT',
    turkey: 'TR',
  };
  return map[key] || (/^[a-z]{2,8}$/.test(key) ? key.toUpperCase() : '');
}

const SERBIA_EXTRA_CAROUSEL_ASSET_MARKERS: readonly string[] = [
  'silosi_belgrade',
  'salon_1905',
  'tara_forest',
  'zemun_danube',
  'fruska_gora',
  'hype_belgrade',
  'rajacke_pimnice',
  'vrnjacka_banja',
  'saint_sava',
  'felix_romuliana',
  'kopaonik_mountain',
  'stara_planina',
  'banjska_stena',
  'mokra_gora',
  'sargan_eight',
];

const CAROUSEL_TEXT_GEO_MARKERS: Record<string, readonly string[]> = {
  RS: [
    'uvac',
    'sjenica',
    'pešter',
    'pester',
    'kalemegdan',
    'belgrade',
    'beograd',
    'golubac',
    'silosi',
    'manasija',
    'salon 1905',
    'zemun',
    'fruška gora',
    'fruska gora',
    'ovčar-kablar',
    'ovcar-kablar',
    'rajačke pimnice',
    'rajacke pimnice',
    'vrnjačka banja',
    'vrnjacka banja',
    'saint sava',
    'sveti sava',
    'felix romuliana',
    'subotica',
    'kopaonik',
    'stara planina',
    ', serbia',
    ', srbija',
  ],
  ME: [
    'perast',
    'boka bay',
    'boka kotorska',
    'kotor',
    'durmitor',
    'lovćen',
    'lovcen',
    'sveti stefan',
    'skadar lake',
    'ada bojana',
    ', montenegro',
    ', crna gora',
  ],
  HR: [
    'dubrovnik',
    'plitvice',
    'rovinj',
    'hvar',
    'korčula',
    'korcula',
    'trogir',
    'opatijski',
    'opatija, kvarner',
    'opatija riviera',
    ', croatia',
    ', hrvatska',
  ],
  HU: [
    'budapest',
    'buda castle',
    'balaton',
    'tihany',
    'tokaj',
    'hortobágy',
    'hortobagy',
    'lillafüred',
    'sárospatak',
    'fertőd',
    ', hungary',
    ', mađarska',
  ],
};

const SLIDE_ID_COUNTRY_PREFIX_MAP: Record<string, string> = {
  rs: 'RS',
  serbia: 'RS',
  me: 'ME',
  montenegro: 'ME',
  hr: 'HR',
  croatia: 'HR',
  hu: 'HU',
  hungary: 'HU',
  es: 'ES',
  spain: 'ES',
  gr: 'GR',
  greece: 'GR',
  it: 'IT',
  italy: 'IT',
  tr: 'TR',
  turkey: 'TR',
};

export interface PartnerCarouselSlideValidationResult {
  valid: boolean;
  reason?: string;
}

export interface PartnerCarouselCollectionValidationResult {
  valid: boolean;
  reason?: string;
  rejectedSlideIds: string[];
}

function isSafeCarouselImageUrl(rawUrl: string): boolean {
  const clean = rawUrl.trim();
  if (!clean) return false;
  const lower = clean.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:') ||
    lower.startsWith('data:text/html')
  ) {
    return false;
  }
  return (
    clean.startsWith('/') ||
    clean.startsWith('https://') ||
    clean.startsWith('http://') ||
    clean.startsWith('data:image/') ||
    clean.startsWith('blob:')
  );
}

/**
 * Validates a single carousel slide against its target country.
 * Rejects malformed schemas, unsafe URLs, cross-country slide IDs, foreign
 * media asset paths, and foreign geographic copy while preserving legitimate
 * country-specific custom slides and neutral illustrations.
 */
export function validatePartnerCarouselSlideForCountry(
  slide: unknown,
  countryId: CountryId | string
): PartnerCarouselSlideValidationResult {
  const key = normalizeCarouselCountryKey(countryId);
  const targetIso = resolveCarouselIsoCode(countryId);
  const cfg = findCountryConfigStrict(countryId);
  if (!key || !targetIso || key === 'zz' || targetIso === 'ZZ' || cfg?.isTestCountry === true) {
    return { valid: false, reason: 'TARGET_COUNTRY_INVALID_OR_TEST' };
  }

  if (!slide || typeof slide !== 'object' || Array.isArray(slide)) {
    return { valid: false, reason: 'MALFORMED_SLIDE_OBJECT' };
  }
  const s = slide as Partial<PartnerCarouselSlide>;

  const id = typeof s.id === 'string' ? s.id.trim() : '';
  if (!id || id.length > 120) {
    return { valid: false, reason: 'INVALID_SLIDE_ID' };
  }
  if (typeof s.dayIndex !== 'number' || !Number.isInteger(s.dayIndex) || s.dayIndex < 0 || s.dayIndex > 6) {
    return { valid: false, reason: 'INVALID_DAY_INDEX' };
  }
  if (s.slotTime !== 'AM' && s.slotTime !== 'PM') {
    return { valid: false, reason: 'INVALID_SLOT_TIME' };
  }
  const titleEn = typeof s.titleEn === 'string' ? s.titleEn.trim() : '';
  const locationEn = typeof s.locationEn === 'string' ? s.locationEn.trim() : '';
  const imageUrl = typeof s.imageUrl === 'string' ? s.imageUrl.trim() : '';
  if (!titleEn || titleEn.length > 180) {
    return { valid: false, reason: 'INVALID_TITLE_EN' };
  }
  if (!locationEn || locationEn.length > 180) {
    return { valid: false, reason: 'INVALID_LOCATION_EN' };
  }
  if (!isSafeCarouselImageUrl(imageUrl)) {
    return { valid: false, reason: 'INVALID_OR_UNSAFE_IMAGE_URL' };
  }

  // 1. Cross-country slide ID ownership check
  const lowerId = id.toLowerCase();
  if (/^(mon|tue|wed|thu|fri|sat|sun)-(am|pm)$/.test(lowerId) && targetIso !== 'RS') {
    return { valid: false, reason: 'FOREIGN_CANONICAL_SERBIA_SLIDE_ID' };
  }
  const prefixMatch = lowerId.match(/^([a-z]+)-/);
  if (prefixMatch) {
    const ownerIso = SLIDE_ID_COUNTRY_PREFIX_MAP[prefixMatch[1]];
    if (ownerIso && ownerIso !== targetIso) {
      return { valid: false, reason: `FOREIGN_SLIDE_ID_OWNER_${ownerIso}` };
    }
  }

  // 2. Cross-country media URL check (reuses canonical SSOT isAssetForeignToCountry + extra RS carousel assets)
  if (isAssetForeignToCountry(imageUrl, targetIso)) {
    return { valid: false, reason: 'FOREIGN_MEDIA_ASSET_URL' };
  }
  if (targetIso !== 'RS') {
    const lowerUrl = imageUrl.toLowerCase();
    for (const marker of SERBIA_EXTRA_CAROUSEL_ASSET_MARKERS) {
      if (lowerUrl.includes(marker)) {
        return { valid: false, reason: 'FOREIGN_SERBIA_CAROUSEL_ASSET' };
      }
    }
  }

  // 3. Cross-country geographic text check
  const combinedText = `${titleEn} ${String(s.titleSr || '')} ${locationEn} ${String(s.locationSr || '')}`.toLowerCase();
  for (const [ownerIso, markers] of Object.entries(CAROUSEL_TEXT_GEO_MARKERS)) {
    if (ownerIso === targetIso) continue;
    for (const marker of markers) {
      if (combinedText.includes(marker)) {
        return { valid: false, reason: `FOREIGN_GEO_TEXT_${ownerIso}` };
      }
    }
  }

  return { valid: true };
}

/**
 * Validates an entire stored/submitted carousel slide array against its target country.
 * Fails closed if empty, non-array, or if any slide is malformed or foreign.
 */
export function validatePartnerCarouselSlidesForCountry(
  slides: unknown,
  countryId: CountryId | string
): PartnerCarouselCollectionValidationResult {
  if (!Array.isArray(slides) || slides.length === 0) {
    return { valid: false, reason: 'EMPTY_OR_NON_ARRAY_SLIDES', rejectedSlideIds: [] };
  }

  const rejectedSlideIds: string[] = [];
  let firstReason: string | undefined;
  for (let i = 0; i < slides.length; i++) {
    const item = slides[i];
    const res = validatePartnerCarouselSlideForCountry(item, countryId);
    if (!res.valid) {
      const id =
        item && typeof item === 'object' && typeof (item as any).id === 'string'
          ? (item as any).id
          : `index-${i}`;
      rejectedSlideIds.push(id);
      if (!firstReason) firstReason = res.reason;
    }
  }

  if (rejectedSlideIds.length > 0) {
    return {
      valid: false,
      reason: firstReason || 'INVALID_SLIDES',
      rejectedSlideIds,
    };
  }
  return { valid: true, rejectedSlideIds: [] };
}

// =============================================================================
// WAVE 3A — AUTHORITATIVE STUDIO CAROUSEL OPERATOR AUTHORITY ENFORCEMENT
// =============================================================================

const CAROUSEL_EDIT_DELEGATED_ROLES = new Set<string>([
  'country_super_admin',
  'editorial_lead',
  'partner_manager',
  'release_manager',
]);

export type StudioCarouselAuthorityCode =
  | 'AUTHORIZED_GLOBAL_CREATOR'
  | 'AUTHORIZED_SUPER_ADMIN'
  | 'AUTHORIZED_COUNTRY_OPERATOR'
  | 'DENIED_MISSING_AUTHORITY'
  | 'DENIED_UNAUTHENTICATED'
  | 'DENIED_COUNTRY_OUT_OF_SCOPE'
  | 'DENIED_ROLE_READ_ONLY'
  | 'DENIED_TEST_COUNTRY_BLOCKED';

export interface StudioCarouselAuthorityDecision {
  authorized: boolean;
  canView: boolean;
  canEditDraft: boolean;
  canReset: boolean;
  canSaveLocalPreview: boolean;
  /** Always false in Wave 3A until Wave 3B authoritative cross-device publication exists */
  canPublishAuthoritative: false;
  isGlobalCreator: boolean;
  isSuperAdmin: boolean;
  isCountryScoped: boolean;
  allowedCountryIds: CountryId[];
  assignedRole: string | null;
  code: StudioCarouselAuthorityCode;
  reason: string;
}

/**
 * Evaluates authoritative Studio carousel permissions from the server-resolved
 * `StudioCountryScopeResult`. Strictly fails closed whenever `countryScope` is
 * missing, unauthenticated, or not sourced from Supabase. Never elevates from
 * client-side `session.role` alone.
 */
export function resolveStudioCarouselAuthority(
  countryId: CountryId | string,
  countryScope?: StudioCountryScopeResult | null,
  _session?: StudioUserSession | null
): StudioCarouselAuthorityDecision {
  const deniedBase = (
    code: StudioCarouselAuthorityCode,
    reason: string,
    overrides?: Partial<StudioCarouselAuthorityDecision>
  ): StudioCarouselAuthorityDecision => ({
    authorized: false,
    canView: false,
    canEditDraft: false,
    canReset: false,
    canSaveLocalPreview: false,
    canPublishAuthoritative: false,
    isGlobalCreator: false,
    isSuperAdmin: false,
    isCountryScoped: false,
    allowedCountryIds: [],
    assignedRole: null,
    code,
    reason,
    ...overrides,
  });

  if (!countryScope || countryScope.source !== 'supabase') {
    return deniedBase(
      'DENIED_MISSING_AUTHORITY',
      'Authoritative Studio country scope is unavailable or unresolved. Carousel editing is locked (fail-closed).'
    );
  }

  if (!countryScope.authenticated) {
    return deniedBase(
      'DENIED_UNAUTHENTICATED',
      'Operator session is not authenticated with authoritative Studio scope.'
    );
  }

  const targetKey = normalizeCarouselCountryKey(countryId);
  const targetIso = resolveCarouselIsoCode(countryId);
  const strictCfg = findCountryConfigStrict(countryId);

  const allowedEntries: StudioCountryAccessEntry[] = Array.isArray(countryScope.allowedCountries)
    ? countryScope.allowedCountries.filter((entry) => entry && entry.isTestCountry !== true)
    : [];

  const allowedCountryIds: CountryId[] = Array.from(
    new Set(
      allowedEntries
        .map((entry) => normalizeCarouselCountryKey(entry.slug || entry.countryCode))
        .filter((id): id is CountryId => Boolean(id && id !== 'zz'))
    )
  );

  const isGlobalCreator = countryScope.isCreator === true;
  const isSuperAdmin = countryScope.isSuperAdmin === true;

  if (!targetKey || !targetIso || targetKey === 'zz' || targetIso === 'ZZ' || strictCfg?.isTestCountry === true) {
    return deniedBase(
      'DENIED_TEST_COUNTRY_BLOCKED',
      'Test or unresolved countries (including ZZ) are permanently blocked from Partner Carousel management.',
      {
        isGlobalCreator,
        isSuperAdmin,
        allowedCountryIds,
      }
    );
  }

  const matchingEntry = allowedEntries.find(
    (entry) =>
      String(entry.countryCode || '').trim().toUpperCase() === targetIso ||
      normalizeCarouselCountryKey(entry.slug) === targetKey
  );

  const capabilities = getCountryCapabilities(targetKey);
  const canSaveLocalPreviewForCountry = capabilities.partnerCarouselConfigured === true;

  if (isGlobalCreator) {
    return {
      authorized: true,
      canView: true,
      canEditDraft: true,
      canReset: true,
      canSaveLocalPreview: canSaveLocalPreviewForCountry,
      canPublishAuthoritative: false,
      isGlobalCreator: true,
      isSuperAdmin: true,
      isCountryScoped: false,
      allowedCountryIds: allowedCountryIds.length > 0 ? allowedCountryIds : [targetKey],
      assignedRole: 'creator',
      code: 'AUTHORIZED_GLOBAL_CREATOR',
      reason: 'Global Creator authority verified.',
    };
  }

  if (isSuperAdmin) {
    return {
      authorized: true,
      canView: true,
      canEditDraft: true,
      canReset: true,
      canSaveLocalPreview: canSaveLocalPreviewForCountry,
      canPublishAuthoritative: false,
      isGlobalCreator: false,
      isSuperAdmin: true,
      isCountryScoped: false,
      allowedCountryIds: allowedCountryIds.length > 0 ? allowedCountryIds : [targetKey],
      assignedRole: 'super_admin',
      code: 'AUTHORIZED_SUPER_ADMIN',
      reason: 'Global Super Admin authority verified.',
    };
  }

  if (!matchingEntry) {
    return deniedBase(
      'DENIED_COUNTRY_OUT_OF_SCOPE',
      `Operator is not assigned to ${targetIso}. Cross-country carousel access is blocked.`,
      {
        isCountryScoped: true,
        allowedCountryIds,
      }
    );
  }

  const roleNorm = String(matchingEntry.assignedRole || '').trim().toLowerCase();
  const canManageCarousel =
    matchingEntry.isCountrySuperAdmin === true ||
    matchingEntry.canManageCountryDrafts === true ||
    CAROUSEL_EDIT_DELEGATED_ROLES.has(roleNorm);

  if (!canManageCarousel) {
    return deniedBase(
      'DENIED_ROLE_READ_ONLY',
      `Role "${roleNorm || 'unknown'}" for ${targetIso} has read-only carousel access.`,
      {
        canView: true,
        isCountryScoped: true,
        allowedCountryIds,
        assignedRole: roleNorm || null,
      }
    );
  }

  return {
    authorized: true,
    canView: true,
    canEditDraft: true,
    canReset: true,
    canSaveLocalPreview: canSaveLocalPreviewForCountry,
    canPublishAuthoritative: false,
    isGlobalCreator: false,
    isSuperAdmin: false,
    isCountryScoped: true,
    allowedCountryIds,
    assignedRole: matchingEntry.isCountrySuperAdmin ? 'country_super_admin' : roleNorm,
    code: 'AUTHORIZED_COUNTRY_OPERATOR',
    reason: `Country-scoped operator authority verified for ${targetIso}.`,
  };
}

// =============================================================================
// WAVE 3A — NEUTRAL IMAGE FAILURE RECOVERY (ZERO INFINITE RETRY)
// =============================================================================

export interface CarouselFallbackImageElementLike {
  src: string;
  dataset: Record<string, string | undefined>;
  onerror: ((...args: any[]) => any) | null;
  style: { opacity?: string; display?: string };
}

export type NeutralImageFallbackOutcome =
  | 'neutral_applied'
  | 'terminal_failed'
  | 'already_failed';

/**
 * Deterministic `onError` recovery handler for Partner Portal and Studio carousel
 * `<img>` elements:
 *   1. First load error swaps once to `STUDIO_NEUTRAL_MEDIA.landscapeCard`.
 *   2. If the neutral fallback itself fails, enters terminal failed state, detaches
 *      `onerror`, hides the broken image cleanly, and invokes `onTerminalFailure`
 *      — guaranteeing zero infinite retry loops.
 */
export function applyNeutralCarouselImageFallback(
  img: CarouselFallbackImageElementLike | null | undefined,
  onTerminalFailure?: () => void
): NeutralImageFallbackOutcome {
  if (!img) return 'already_failed';
  const state = img.dataset?.carouselImgFallback;
  if (state === 'failed') {
    img.onerror = null;
    return 'already_failed';
  }
  const neutralSrc = STUDIO_NEUTRAL_MEDIA.landscapeCard;
  const currentSrc = String(img.src || '');
  const alreadyUsingNeutral =
    state === 'neutral' || (Boolean(neutralSrc) && currentSrc.endsWith(neutralSrc));

  if (!alreadyUsingNeutral && neutralSrc) {
    img.dataset.carouselImgFallback = 'neutral';
    img.src = neutralSrc;
    return 'neutral_applied';
  }

  img.dataset.carouselImgFallback = 'failed';
  img.onerror = null;
  if (img.style) {
    img.style.opacity = '0';
  }
  onTerminalFailure?.();
  return 'terminal_failed';
}

export function resetCarouselImageFallbackState(
  img: CarouselFallbackImageElementLike | null | undefined
): void {
  if (!img) return;
  if (img.dataset) {
    delete img.dataset.carouselImgFallback;
  }
  if (img.style) {
    img.style.opacity = '';
  }
}

/**
 * Returns canonical offline-first carousel slides ONLY for countries with an
 * approved canonical schedule (RS, ME, HR, HU). Strictly returns `[]` for
 * unconfigured expansion countries (ES, GR, IT, TR), unknown, or `ZZ` test
 * countries — NEVER falls back to Serbia slides.
 */
export function getCanonicalPartnerCarouselSlides(
  countryId: CountryId = 'serbia'
): PartnerCarouselSlide[] {
  const key = normalizeCarouselCountryKey(countryId);
  if (!key || key === 'zz') return [];
  const list = CANONICAL_PARTNER_CAROUSEL_BY_COUNTRY[key];
  return Array.isArray(list) ? list : [];
}

/**
 * Strictly country-scoped rotating showcase images. Returns `[]` when the country
 * has no curated asset set (never leaks Serbia photos).
 */
export function getPartnerCarouselRotatingImages(countryId: CountryId = 'serbia'): string[] {
  const key = normalizeCarouselCountryKey(countryId);
  if (!key || key === 'zz') return [];
  const list = PARTNER_ROTATING_IMAGES_BY_COUNTRY[key];
  return Array.isArray(list) ? list : [];
}

/**
 * Calculates current active slot index based on local device day and hour.
 * AM slot: 06:00 to 17:59:59 (6:00 AM - 5:59 PM)
 * PM slot: 18:00 to 05:59:59 (6:00 PM - 5:59 AM)
 */
export function getActiveSlotIndex(slides: PartnerCarouselSlide[], customDate?: Date): number {
  if (!slides || slides.length === 0) return 0;

  const d = customDate || new Date();
  const currentDay = d.getDay(); // 0 = Sunday, 1 = Monday ... 6 = Saturday
  const currentHour = d.getHours();
  const currentSlotTime: 'AM' | 'PM' = currentHour >= 6 && currentHour < 18 ? 'AM' : 'PM';

  const matchIdx = slides.findIndex(
    (s) => s.dayIndex === currentDay && s.slotTime === currentSlotTime
  );

  return matchIdx >= 0 ? matchIdx : 0;
}

/**
 * Loads active carousel slides scoped per country (browser-local preview override
 * if valid for this country, otherwise compiled canonical schedule).
 * Strictly fails closed (`[]`) when the country is `ZZ`/test or when
 * `getCountryCapabilities(countryId).partnerCarouselConfigured === false`.
 * Rejects foreign, malformed, or cross-country cached overrides without mutating
 * unrelated countries. Never falls back to Serbia for non-Serbia destinations.
 */
export function getPartnerCarouselSlides(countryId: CountryId = 'serbia'): PartnerCarouselSlide[] {
  const key = normalizeCarouselCountryKey(countryId);
  const cfg = findCountryConfigStrict(countryId);
  if (!key || key === 'zz' || cfg?.isTestCountry === true) {
    return [];
  }
  const caps = getCountryCapabilities(countryId);
  if (!caps.partnerCarouselConfigured) {
    return [];
  }
  try {
    const raw = safeStorage.getItem(getStorageKeyForCountry(countryId));
    if (raw) {
      const parsed = JSON.parse(raw);
      const validation = validatePartnerCarouselSlidesForCountry(parsed, countryId);
      if (validation.valid) {
        return parsed as PartnerCarouselSlide[];
      }
      console.warn(
        `[PartnerCarousel] Rejected invalid/foreign local override for "${key}" (${validation.reason || 'invalid'}); serving canonical baseline.`
      );
    }
  } catch (err) {
    console.warn('[PartnerCarousel] Failed to parse local override, using canonical', err);
  }
  return getCanonicalPartnerCarouselSlides(countryId);
}

/**
 * Returns true when a valid, country-isolated browser-local preview override
 * is currently stored for `countryId` (distinct from authoritative server publication).
 */
export function hasPartnerCarouselLocalPreviewOverride(countryId: CountryId = 'serbia'): boolean {
  const key = normalizeCarouselCountryKey(countryId);
  const cfg = findCountryConfigStrict(countryId);
  if (!key || key === 'zz' || cfg?.isTestCountry === true) return false;
  if (!getCountryCapabilities(countryId).partnerCarouselConfigured) return false;
  try {
    const raw = safeStorage.getItem(getStorageKeyForCountry(countryId));
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return validatePartnerCarouselSlidesForCountry(parsed, countryId).valid;
  } catch {
    return false;
  }
}

/**
 * Loads Studio working LOCAL DRAFT slides if valid unpublished local changes exist,
 * otherwise returns the active local/canonical slides (or `[]` for unconfigured destinations).
 * Rejects malformed or foreign draft entries safely without corrupting other countries.
 */
export function getPartnerCarouselDraftSlides(countryId: CountryId = 'serbia'): PartnerCarouselSlide[] {
  const key = normalizeCarouselCountryKey(countryId);
  const cfg = findCountryConfigStrict(countryId);
  if (!key || key === 'zz' || cfg?.isTestCountry === true) {
    return [];
  }
  try {
    const raw = safeStorage.getItem(getDraftStorageKeyForCountry(countryId));
    if (raw) {
      const parsed = JSON.parse(raw);
      const validation = validatePartnerCarouselSlidesForCountry(parsed, countryId);
      if (validation.valid) {
        return parsed as PartnerCarouselSlide[];
      }
      console.warn(
        `[PartnerCarousel] Rejected invalid/foreign local draft for "${key}" (${validation.reason || 'invalid'}).`
      );
    }
  } catch (err) {
    console.warn('[PartnerCarousel] Failed to parse local draft config', err);
  }
  return getPartnerCarouselSlides(countryId);
}

export function hasPartnerCarouselUnpublishedDraft(countryId: CountryId = 'serbia'): boolean {
  const key = normalizeCarouselCountryKey(countryId);
  const cfg = findCountryConfigStrict(countryId);
  if (!key || key === 'zz' || cfg?.isTestCountry === true) return false;
  try {
    const raw = safeStorage.getItem(getDraftStorageKeyForCountry(countryId));
    if (!raw || raw.trim().length === 0) return false;
    const parsed = JSON.parse(raw);
    return validatePartnerCarouselSlidesForCountry(parsed, countryId).valid;
  } catch {
    return false;
  }
}

/**
 * Saves Studio edits to isolated browser-local DRAFT storage ONLY — never modifies
 * active portal slides or independent devices. Rejects malformed, foreign, or ZZ slides.
 */
export function savePartnerCarouselDraftSlides(
  slides: PartnerCarouselSlide[],
  countryId: CountryId = 'serbia'
): boolean {
  const key = normalizeCarouselCountryKey(countryId);
  const cfg = findCountryConfigStrict(countryId);
  if (!key || key === 'zz' || cfg?.isTestCountry === true) return false;
  const validation = validatePartnerCarouselSlidesForCountry(slides, countryId);
  if (!validation.valid) {
    console.warn(
      `[PartnerCarousel] Blocked local draft save for "${key}": ${validation.reason || 'invalid'}`
    );
    return false;
  }
  try {
    safeStorage.setItem(getDraftStorageKeyForCountry(countryId), JSON.stringify(slides));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(EVENT_PARTNER_CAROUSEL_DRAFT_UPDATED, { detail: { countryId, slides } })
      );
    }
    return true;
  } catch (err) {
    console.error('[PartnerCarousel] Local draft save failed', err);
    return false;
  }
}

export function discardPartnerCarouselDraft(countryId: CountryId = 'serbia'): PartnerCarouselSlide[] {
  try {
    safeStorage.removeItem(getDraftStorageKeyForCountry(countryId));
    const active = getPartnerCarouselSlides(countryId);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(EVENT_PARTNER_CAROUSEL_DRAFT_UPDATED, {
          detail: { countryId, slides: active },
        })
      );
    }
    return active;
  } catch (err) {
    console.error('[PartnerCarousel] Local draft discard failed', err);
    return getPartnerCarouselSlides(countryId);
  }
}

/**
 * Saves a validated browser-local preview override and clears any pending local draft.
 * NOTE (Wave 3A): This persists strictly to browser-local `safeStorage` (local preview
 * only — NOT authoritative cross-device public publication, which requires Wave 3B).
 * Refuses `ZZ`/test, unconfigured destinations (`partnerCarouselConfigured: false`),
 * and any malformed or foreign-country slide records.
 */
export function savePartnerCarouselSlides(
  slides: PartnerCarouselSlide[],
  countryId: CountryId = 'serbia'
): boolean {
  const key = normalizeCarouselCountryKey(countryId);
  const cfg = findCountryConfigStrict(countryId);
  if (!key || key === 'zz' || cfg?.isTestCountry === true) {
    return false;
  }
  if (!getCountryCapabilities(countryId).partnerCarouselConfigured) {
    return false;
  }
  const validation = validatePartnerCarouselSlidesForCountry(slides, countryId);
  if (!validation.valid) {
    console.warn(
      `[PartnerCarousel] Blocked local preview save for "${key}": ${validation.reason || 'invalid'}`
    );
    return false;
  }
  try {
    safeStorage.setItem(getStorageKeyForCountry(countryId), JSON.stringify(slides));
    safeStorage.removeItem(getDraftStorageKeyForCountry(countryId));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(EVENT_PARTNER_CAROUSEL_UPDATED, { detail: { countryId, slides } })
      );
    }
    return true;
  } catch (err) {
    console.error('[PartnerCarousel] Local preview save failed', err);
    return false;
  }
}

/**
 * Promotes the current browser-local Studio draft to browser-local preview storage
 * when the country is capability-configured (`partnerCarouselConfigured: true`)
 * and all slides pass country-isolation validation.
 * NOTE: Does NOT perform cross-device authoritative publication.
 */
export function publishPartnerCarouselDraft(countryId: CountryId = 'serbia'): {
  published: boolean;
  localPreviewApplied: boolean;
  slides: PartnerCarouselSlide[];
} {
  const draft = getPartnerCarouselDraftSlides(countryId);
  if (!getCountryCapabilities(countryId).partnerCarouselConfigured) {
    return { published: false, localPreviewApplied: false, slides: draft };
  }
  if (!Array.isArray(draft) || draft.length === 0) {
    return { published: false, localPreviewApplied: false, slides: [] };
  }
  const ok = savePartnerCarouselSlides(draft, countryId);
  return { published: ok, localPreviewApplied: ok, slides: ok ? draft : [] };
}

/**
 * Resets local preview override & local draft configuration to canonical IDEMO curation
 * strictly for the specified country without touching any other country's storage keys.
 */
export function resetPartnerCarouselSlides(countryId: CountryId = 'serbia'): void {
  try {
    const canonical = getCanonicalPartnerCarouselSlides(countryId);
    safeStorage.removeItem(getStorageKeyForCountry(countryId));
    safeStorage.removeItem(getDraftStorageKeyForCountry(countryId));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(EVENT_PARTNER_CAROUSEL_UPDATED, { detail: { countryId, slides: canonical } })
      );
      window.dispatchEvent(
        new CustomEvent(EVENT_PARTNER_CAROUSEL_DRAFT_UPDATED, { detail: { countryId, slides: canonical } })
      );
    }
  } catch (err) {
    console.error('[PartnerCarousel] Reset failed', err);
  }
}

// =============================================================================
// WAVE 3A — AUTHORIZED STUDIO MUTATION WRAPPERS (BUSINESS-LOGIC ENFORCEMENT)
// =============================================================================

export interface AuthorizedCarouselActionResult {
  ok: boolean;
  code: StudioCarouselAuthorityCode | 'INVALID_CONTENT' | 'UNCONFIGURED_COUNTRY' | 'STORAGE_ERROR';
  reason: string;
  slides?: PartnerCarouselSlide[];
}

export function savePartnerCarouselDraftSlidesAuthorized(
  slides: PartnerCarouselSlide[],
  countryId: CountryId,
  countryScope?: StudioCountryScopeResult | null,
  session?: StudioUserSession | null
): AuthorizedCarouselActionResult {
  const auth = resolveStudioCarouselAuthority(countryId, countryScope, session);
  if (!auth.authorized || !auth.canEditDraft) {
    return { ok: false, code: auth.code, reason: auth.reason };
  }
  const validation = validatePartnerCarouselSlidesForCountry(slides, countryId);
  if (!validation.valid) {
    return {
      ok: false,
      code: 'INVALID_CONTENT',
      reason: `Slide rejected for ${countryId}: ${validation.reason || 'invalid content'}`,
    };
  }
  const saved = savePartnerCarouselDraftSlides(slides, countryId);
  return saved
    ? { ok: true, code: auth.code, reason: 'Saved to local browser draft.', slides }
    : { ok: false, code: 'STORAGE_ERROR', reason: 'Could not save local draft.' };
}

export function discardPartnerCarouselDraftAuthorized(
  countryId: CountryId,
  countryScope?: StudioCountryScopeResult | null,
  session?: StudioUserSession | null
): AuthorizedCarouselActionResult {
  const auth = resolveStudioCarouselAuthority(countryId, countryScope, session);
  if (!auth.authorized || !auth.canEditDraft) {
    return { ok: false, code: auth.code, reason: auth.reason };
  }
  const active = discardPartnerCarouselDraft(countryId);
  return { ok: true, code: auth.code, reason: 'Local draft discarded.', slides: active };
}

export function resetPartnerCarouselSlidesAuthorized(
  countryId: CountryId,
  countryScope?: StudioCountryScopeResult | null,
  session?: StudioUserSession | null
): AuthorizedCarouselActionResult {
  const auth = resolveStudioCarouselAuthority(countryId, countryScope, session);
  if (!auth.authorized || !auth.canReset) {
    return { ok: false, code: auth.code, reason: auth.reason };
  }
  resetPartnerCarouselSlides(countryId);
  const canonical = getPartnerCarouselSlides(countryId);
  return { ok: true, code: auth.code, reason: 'Country carousel reset to canonical baseline.', slides: canonical };
}

export function savePartnerCarouselLocalPreviewAuthorized(
  slides: PartnerCarouselSlide[],
  countryId: CountryId,
  countryScope?: StudioCountryScopeResult | null,
  session?: StudioUserSession | null
): AuthorizedCarouselActionResult {
  const auth = resolveStudioCarouselAuthority(countryId, countryScope, session);
  if (!auth.authorized || !auth.canEditDraft) {
    return { ok: false, code: auth.code, reason: auth.reason };
  }
  if (!auth.canSaveLocalPreview || !getCountryCapabilities(countryId).partnerCarouselConfigured) {
    return {
      ok: false,
      code: 'UNCONFIGURED_COUNTRY',
      reason: `${countryId} does not have approved carousel capability yet (fail-closed).`,
    };
  }
  const validation = validatePartnerCarouselSlidesForCountry(slides, countryId);
  if (!validation.valid) {
    return {
      ok: false,
      code: 'INVALID_CONTENT',
      reason: `Local preview rejected for ${countryId}: ${validation.reason || 'invalid content'}`,
    };
  }
  const ok = savePartnerCarouselSlides(slides, countryId);
  return ok
    ? {
        ok: true,
        code: auth.code,
        reason: 'Applied to this browser only (local preview — cross-device sync unavailable).',
        slides,
      }
    : { ok: false, code: 'STORAGE_ERROR', reason: 'Could not persist local preview override.' };
}
