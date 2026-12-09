/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  MadeInSerbiaRegionId,
  MadeInSerbiaV1Role,
  MadeInSerbiaVisitPolicy,
} from '../lib/madeInSerbiaConfig';

export type CandidateCategoryId = 'wine_spirits' | 'artisan_food' | 'craft';

export type CandidateRegionId = Exclude<MadeInSerbiaRegionId, 'all'>;

export type CandidateVenueType = 'shop' | 'tasting_room' | 'restaurant' | 'cellar' | 'market';

export type CandidateTravelGuidanceKind = 'customs_prohibition' | 'airline_liquids' | 'handling';

export type CandidateReviewDecision =
  | 'pending_review'
  | 'sent_to_associate'
  | 'changes_requested'
  | 'approved_for_release';

export interface CandidateBelgradeSalesPartner {
  name: string | null;
  website: string | null;
  contactPerson: string | null;
  notes: string | null;
}

export interface CandidateEditorialLocale {
  productName: string;
  editorialLead: string;
  editorialStory: string;
  partnerIntroDraft: string;
  practicalVisitorNotes: string;
}

export interface MadeInSerbiaCandidateAssociate {
  productSlug: string;
  originRegionId: CandidateRegionId;
  category: CandidateCategoryId;
  selectionRationale: string;
  associate: {
    legalOrBrandName: string;
    partnerType: 'Organisation' | 'Individual';
    v1Roles: MadeInSerbiaV1Role[];
    originPlace: string;
    belgradeSalesOrViewingPartner: CandidateBelgradeSalesPartner;
    publicWebsite: string | null;
    publicEmail: string | null;
    publicPhone: string | null;
    publicAddress: string;
    languagesSpoken: string[];
    visitPolicy: MadeInSerbiaVisitPolicy;
    openingHours: string;
    noticeWindow: string;
    venueType: CandidateVenueType;
  };
  editorial: {
    en: CandidateEditorialLocale;
    sr: CandidateEditorialLocale;
  };
  travelGuidance: {
    kind: CandidateTravelGuidanceKind;
    en: string;
    sr: string;
  };
  heroImageStatus: 'pending_partner_approval';
  verifiedSources: string[];
  fieldsToConfirm: string[];
  /** Strictly enforced unpublished marker — never surfaced to public visitors */
  publicationStatus: 'draft_review_only';
}

export const CANDIDATE_REGIONS: Array<{
  id: CandidateRegionId;
  labelEn: string;
  labelSr: string;
}> = [
  { id: 'belgrade', labelEn: 'Belgrade', labelSr: 'Beograd' },
  { id: 'vojvodina', labelEn: 'Vojvodina', labelSr: 'Vojvodina' },
  { id: 'west_serbia', labelEn: 'Zlatibor & West Serbia', labelSr: 'Zlatibor i Zapadna Srbija' },
  { id: 'sumadija', labelEn: 'Šumadija & Central Serbia', labelSr: 'Šumadija i Centralna Srbija' },
  { id: 'east_serbia', labelEn: 'East Serbia', labelSr: 'Istočna Srbija' },
  { id: 'south_serbia', labelEn: 'South Serbia', labelSr: 'Južna Srbija' },
];

export const CANDIDATE_CATEGORIES: Array<{
  id: CandidateCategoryId;
  labelEn: string;
  labelSr: string;
}> = [
  { id: 'wine_spirits', labelEn: 'Wine & Spirits', labelSr: 'Vino i rakija' },
  { id: 'artisan_food', labelEn: 'Artisan Food', labelSr: 'Zanatska hrana' },
  { id: 'craft', labelEn: 'Craft & Heritage', labelSr: 'Zanati i nasleđe' },
];

export const CANDIDATE_DOSSIER_META = {
  schemaVersion: 'idemo-mis-candidates-v1',
  generatedDate: '2026-12-08',
  isPublished: false as const,
};

/**
 * Strictly unpublished review dossier of 18 Made in Serbia candidate associates
 * (6 canonical regions x 3 categories; Pirot kilim strictly exclusive to South Serbia).
 * Held in draft_review_only state until individual associate confirmation and
 * explicit Creator authorization.
 */
export const MADE_IN_SERBIA_CANDIDATE_DOSSIER: MadeInSerbiaCandidateAssociate[] = [
  {
    productSlug: 'mis-belgrade-tamjanika',
    originRegionId: 'belgrade',
    category: 'wine_spirits',
    selectionRationale:
      'Plavinci makes wine in the City of Belgrade and offers a bookable tasting in Zaklopača.',
    associate: {
      legalOrBrandName: 'Plavinci d.o.o.',
      partnerType: 'Organisation',
      v1Roles: ['producer', 'retail_stockist', 'tasting_host'],
      originPlace: 'Zaklopača, Grocka',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: 'https://www.plavinci.rs/',
      publicEmail: 'info@plavinci.rs',
      publicPhone: '+381 66 292827',
      publicAddress: 'Zavojice 3. prilaz 151, 11352 Zaklopača',
      languagesSpoken: ['sr'],
      visitPolicy: 'appointment_only',
      openingHours: 'Tuesday–Sunday 12:00–20:00',
      noticeWindow: 'Book tastings at least one day ahead.',
      venueType: 'tasting_room',
    },
    editorial: {
      en: {
        productName: 'Selena Tamjanika',
        editorialLead: 'Tamjanika from Zaklopača above the Danube.',
        editorialStory:
          'Plavinci grows vines in Zaklopača. Its tastings take place in the hosts’ dining room or on the terrace.',
        partnerIntroDraft:
          'We make wine in Zaklopača. Come taste what we have open and ask us how it was made.',
        practicalVisitorNotes:
          'Book directly for two or more guests. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Selena Tamjanika',
        editorialLead: 'Tamjanika iz Zaklopače, iznad Dunava.',
        editorialStory:
          'Plavinci gaji vinovu lozu u Zaklopači. Degustacije se održavaju u trpezariji domaćina ili na terasi.',
        partnerIntroDraft:
          'Vino pravimo u Zaklopači. Probajte vina koja smo otvorili i pitajte nas kako su nastala.',
        practicalVisitorNotes:
          'Termin za najmanje dve osobe dogovorite direktno. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'airline_liquids',
      en: 'Belgrade Airport publishes a 100 ml cabin liquid limit per container. Check airline and destination rules before packing a full bottle.',
      sr: 'Aerodrom Beograd navodi ograničenje od 100 ml po posudi u ručnom prtljagu. Za celu bocu proverite pravila avio-kompanije i odredišta.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://www.plavinci.rs/degustacije/',
      'https://www.plavinci.rs/proizvod/degustacija/',
      'https://beg.aero/eng/practical-informations/baggage',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'tastingAvailability',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-belgrade-pralines',
    originRegionId: 'belgrade',
    category: 'artisan_food',
    selectionRationale:
      'Adoré makes its pralines by hand and sells them at the same Belgrade address.',
    associate: {
      legalOrBrandName: 'Adore Chocolat d.o.o.',
      partnerType: 'Organisation',
      v1Roles: ['producer', 'retail_stockist'],
      originPlace: 'Belgrade',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: 'https://adore.rs/',
      publicEmail: 'katarina@adorechocolat.net',
      publicPhone: '+381 66 456456',
      publicAddress: 'Čakorska 2a, Beograd',
      languagesSpoken: ['sr'],
      visitPolicy: 'walk_in',
      openingHours: '[TO CONFIRM] Published hours overlap. Call the shop.',
      noticeWindow: 'No notice for shop purchases.',
      venueType: 'shop',
    },
    editorial: {
      en: {
        productName: 'Handmade chocolate pralines',
        editorialLead: 'Handmade pralines from a Belgrade chocolate workshop.',
        editorialStory:
          'Adoré makes pralines by hand at its House of Chocolate. Its shop is on the same premises.',
        partnerIntroDraft:
          'We make our pralines here in Belgrade. We can help you choose a box in the shop.',
        practicalVisitorNotes:
          'Buy at Čakorska 2a and ask how to store the fillings. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Ručno rađene praline',
        editorialLead: 'Ručno rađene praline iz beogradske radionice.',
        editorialStory:
          'Adoré ručno pravi praline u Kući čokolade. Na istoj adresi je i prodavnica.',
        partnerIntroDraft:
          'Praline pravimo ovde u Beogradu. U prodavnici vam možemo pomoći da izaberete kutiju.',
        practicalVisitorNotes:
          'Kupite u Čakorskoj 2a i pitajte kako se čuvaju izabrana punjenja. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'handling',
      en: 'Keep pralines in their box, away from sun and heat.',
      sr: 'Praline držite u kutiji, dalje od sunca i toplote.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://adore.rs/kuca-cokolade/',
      'https://adore.rs/prodajna-mesta/',
      'https://adore.rs/wp-content/uploads/2024/10/Adore-novogodisnji-katalog-2025.pdf#page=35',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'openingHours',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-belgrade-opanci',
    originRegionId: 'belgrade',
    category: 'craft',
    selectionRationale:
      'KIRI makes traditional footwear in Kaluđerica and publishes workshop contact hours.',
    associate: {
      legalOrBrandName: 'KIRI — Radionica za izradu opanaka i nošnji',
      partnerType: 'Organisation',
      v1Roles: ['producer', 'retail_stockist'],
      originPlace: 'Kaluđerica, Grocka',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: 'https://opanci.com/',
      publicEmail: 'info@opanci.com',
      publicPhone: '+381 63 200585',
      publicAddress: '7. jula II levi prilaz 3a, 11130 Kaluđerica',
      languagesSpoken: ['sr'],
      visitPolicy: 'check_availability',
      openingHours: 'Monday–Saturday 08:00–16:00',
      noticeWindow: '[TO CONFIRM] Call a day ahead for a fitting.',
      venueType: 'shop',
    },
    editorial: {
      en: {
        productName: 'Leather opanci',
        editorialLead: 'Traditional leather footwear made in Kaluđerica.',
        editorialStory:
          'Opanci are part of Serbian folk dress. KIRI makes them alongside traditional costumes at its workshop.',
        partnerIntroDraft:
          'We make opanci and folk costumes in Kaluđerica. Ask us about styles and sizes.',
        practicalVisitorNotes:
          'Contact the workshop directly about sizing and fittings. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Kožni opanci',
        editorialLead: 'Tradicionalna kožna obuća izrađena u Kaluđerici.',
        editorialStory:
          'Opanci su deo srpske narodne nošnje. U radionici KIRI nastaju zajedno sa tradicionalnim nošnjama.',
        partnerIntroDraft:
          'Izrađujemo opanke i narodne nošnje u Kaluđerici. Pitajte nas za modele i veličine.',
        practicalVisitorNotes:
          'Za veličinu i probu javite se direktno radionici. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'handling',
      en: 'Keep leather dry and try the pair on before buying.',
      sr: 'Čuvajte kožu od vlage i probajte opanke pre kupovine.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: ['https://opanci.com/sr/kontakt/', 'https://opanci.com/rs/'],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'noticeWindow',
      'visitPolicy',
      'venueType',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-karlovci-bermet',
    originRegionId: 'vojvodina',
    category: 'wine_spirits',
    selectionRationale:
      'Kiš makes both red and white Bermet and hosts tastings in Sremski Karlovci.',
    associate: {
      legalOrBrandName: 'Vinarija Kiš 1801',
      partnerType: 'Organisation',
      v1Roles: ['producer', 'retail_stockist', 'tasting_host'],
      originPlace: 'Sremski Karlovci',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: 'https://kis1801.com/',
      publicEmail: 'vinarijakisturizam@gmail.com',
      publicPhone: '+381 62 482000',
      publicAddress: 'Karlovačkog mira 46, 21205 Sremski Karlovci',
      languagesSpoken: ['sr'],
      visitPolicy: 'appointment_only',
      openingHours: '[TO CONFIRM] Arrange visiting hours with the winery.',
      noticeWindow: '[TO CONFIRM] Request a tasting one day ahead.',
      venueType: 'tasting_room',
    },
    editorial: {
      en: {
        productName: 'Karlovci Bermet',
        editorialLead: 'Red and white Bermet from a Sremski Karlovci family winery.',
        editorialStory:
          'Bermet is an aromatised wine associated with Sremski Karlovci. Kiš makes both red and white versions and has an on-site tasting room.',
        partnerIntroDraft:
          'We are the Kiš family winery. At a tasting we can show you how our two Bermets differ.',
        practicalVisitorNotes:
          'Book with the winery and ask which Bermets are open. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Karlovački bermet',
        editorialLead: 'Crni i beli bermet iz porodične vinarije u Sremskim Karlovcima.',
        editorialStory:
          'Bermet je aromatizovano vino vezano za Sremske Karlovce. Kiš pravi crni i beli bermet i ima salu za degustaciju.',
        partnerIntroDraft:
          'Mi smo porodična vinarija Kiš. Na degustaciji možemo da vam pokažemo po čemu se naša dva bermeta razlikuju.',
        practicalVisitorNotes:
          'Termin dogovorite sa vinarijom i pitajte koji su bermeti otvoreni. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'airline_liquids',
      en: 'Belgrade Airport publishes a 100 ml cabin liquid limit per container. Check airline and destination rules before packing a full bottle.',
      sr: 'Aerodrom Beograd navodi ograničenje od 100 ml po posudi u ručnom prtljagu. Za celu bocu proverite pravila avio-kompanije i odredišta.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://kis1801.com/kontakt/',
      'https://kis1801.com/istorija/',
      'https://vojvodina.travel/atrakcije/vinarija-kis-sremski-karlovci/',
      'https://beg.aero/eng/practical-informations/baggage',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'openingHours',
      'noticeWindow',
      'tastingAvailability',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-vojvodina-srem-kulen',
    originRegionId: 'vojvodina',
    category: 'artisan_food',
    selectionRationale:
      'But & Co produces Sremski kulen using a family curing tradition in Laćarak.',
    associate: {
      legalOrBrandName: 'But & Co',
      partnerType: 'Organisation',
      v1Roles: ['producer'],
      originPlace: 'Laćarak, Sremska Mitrovica',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: 'https://butco.rs/',
      publicEmail: 'info@butco.rs',
      publicPhone: '+381 62 248498',
      publicAddress: 'Železnička 64, Laćarak',
      languagesSpoken: ['sr'],
      visitPolicy: 'check_availability',
      openingHours: 'Business hours Monday–Friday 08:00–16:00, Saturday 08:00–15:00',
      noticeWindow: '[TO CONFIRM] Call ahead for collection.',
      venueType: 'shop',
    },
    editorial: {
      en: {
        productName: 'Sremski kulen',
        editorialLead: 'Paprika-seasoned cured sausage from a Laćarak family producer.',
        editorialStory:
          'But & Co makes kulen in Laćarak. Slow natural drying is part of its approach to the Srem curing tradition.',
        partnerIntroDraft:
          'We make cured meats in Laćarak. Ask us how we dry our kulen and how we like to serve it.',
        practicalVisitorNotes:
          'Order directly by phone or email. [TO CONFIRM] Ask about pickup and sealed portions. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Sremski kulen',
        editorialLead: 'Sremski kulen sa paprikom iz porodične proizvodnje u Laćarku.',
        editorialStory:
          'But & Co pravi kulen u Laćarku. Sporo prirodno sušenje deo je njihovog načina rada.',
        partnerIntroDraft:
          'Suhomesnate proizvode pravimo u Laćarku. Pitajte nas kako sušimo kulen i kako ga rado služimo.',
        practicalVisitorNotes:
          'Poručite direktno telefonom ili mejlom. [TO CONFIRM] Pitajte za preuzimanje i zatvorena pakovanja. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'customs_prohibition',
      en: 'EU rules generally prohibit personal imports of meat products from Serbia, including cured products.',
      sr: 'Pravila EU uglavnom zabranjuju unos proizvoda od mesa iz Srbije u ličnom prtljagu, uključujući suhomesnate proizvode.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://butco.rs/',
      'https://butco.rs/kontakt/',
      'https://butco.rs/o-porodici/',
      'https://food.ec.europa.eu/animals/animal-products-movements/personal-imports_en',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'noticeWindow',
      'visitPolicy',
      'venueType',
      'retailAvailability',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-vojvodina-wood-marquetry',
    originRegionId: 'vojvodina',
    category: 'craft',
    selectionRationale:
      'Homo Faber profiles Dušan Rakić and lists his wood-inlay studio as open by appointment.',
    associate: {
      legalOrBrandName: 'Marquetry Design — Dušan Rakić',
      partnerType: 'Organisation',
      v1Roles: ['producer'],
      originPlace: 'Temerin',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: null,
      publicEmail: 'atelier.for.marquetry.artwork@gmail.com',
      publicPhone: '+381 63 1904218',
      publicAddress: 'Železnička 8, 21235 Temerin',
      languagesSpoken: ['sr', 'en', 'ru'],
      visitPolicy: 'appointment_only',
      openingHours: '[TO CONFIRM] Agree a studio viewing time.',
      noticeWindow: '[TO CONFIRM] Request a viewing two days ahead.',
      venueType: 'shop',
    },
    editorial: {
      en: {
        productName: 'Wood marquetry panels',
        editorialLead: 'Decorative wood inlay by Dušan Rakić in Temerin.',
        editorialStory:
          'Marquetry builds a picture from pieces of veneer. Rakić uses each piece’s grain and colour as part of the composition.',
        partnerIntroDraft:
          'I am Dušan Rakić and I make marquetry in Temerin. I can show you how the grain shapes a piece.',
        practicalVisitorNotes:
          'Arrange a studio appointment directly. [TO CONFIRM] Ask which works are available and whether rigid packaging can be provided. [TO CONFIRM] Agree payment and protective packing directly.',
      },
      sr: {
        productName: 'Drvene intarzije',
        editorialLead: 'Dekorativne intarzije u drvetu Dušana Rakića iz Temerina.',
        editorialStory:
          'Intarzija nastaje slaganjem komada furnira. Rakić koristi boju i smer godova kao deo kompozicije.',
        partnerIntroDraft:
          'Ja sam Dušan Rakić i izrađujem intarzije u Temerinu. Mogu da vam pokažem kako smer godova oblikuje rad.',
        practicalVisitorNotes:
          'Termin dogovorite direktno. [TO CONFIRM] Pitajte koji su radovi dostupni i da li je moguće čvrsto pakovanje. [TO CONFIRM] Dogovorite plaćanje i zaštitno pakovanje direktno.',
      },
    },
    travelGuidance: {
      kind: 'handling',
      en: 'Protect the piece with rigid packing and cushioning.',
      sr: 'Predmet zaštitite čvrstim pakovanjem i materijalom koji ublažava udarce.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://www.homofaber.com/it/artisans/duan-raki-wood-marquetry-serbia',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'publicWebsite',
      'openingHours',
      'noticeWindow',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-west_serbia-klekovaca',
    originRegionId: 'west_serbia',
    category: 'wine_spirits',
    selectionRationale:
      'BB Klekovača makes the local juniper-flavoured plum rakia and offers guided cellar visits.',
    associate: {
      legalOrBrandName: 'BB Klekovača d.o.o.',
      partnerType: 'Organisation',
      v1Roles: ['producer', 'retail_stockist', 'tasting_host'],
      originPlace: 'Bajina Bašta',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: 'https://bbklekovaca.rs/',
      publicEmail: 'visit@bbklekovaca.rs',
      publicPhone: '+381 62 615738',
      publicAddress: 'Carice Milice 5, 31250 Bajina Bašta',
      languagesSpoken: ['sr'],
      visitPolicy: 'appointment_only',
      openingHours: 'Weekdays 09:00–14:30 for visits',
      noticeWindow: '[TO CONFIRM] Book at least a day ahead. Advance booking is required.',
      venueType: 'cellar',
    },
    editorial: {
      en: {
        productName: 'Bajina Bašta klekovača',
        editorialLead: 'Juniper-scented plum rakia tasted in a Bajina Bašta cellar.',
        editorialStory:
          'Klekovača combines plum rakia and juniper. The distillery introduces visitors to it among copper stills and oak barrels.',
        partnerIntroDraft:
          'We make klekovača in Bajina Bašta. When you visit, ask us what juniper adds to the plum spirit.',
        practicalVisitorNotes:
          'Reserve directly with the distillery, which lists tastings and on-site bottle sales. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Bajinobaštanska klekovača',
        editorialLead: 'Šljivovica sa klekom uz degustaciju u podrumu u Bajinoj Bašti.',
        editorialStory:
          'Klekovača spaja šljivovicu i kleku. Destilerija je predstavlja posetiocima među bakarnim kazanima i hrastovim buradima.',
        partnerIntroDraft:
          'Klekovaču pravimo u Bajinoj Bašti. Kada dođete, pitajte nas šta kleka daje šljivovici.',
        practicalVisitorNotes:
          'Termin dogovorite direktno sa destilerijom, koja navodi degustacije i prodaju na licu mesta. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'airline_liquids',
      en: 'Belgrade Airport publishes a 100 ml cabin liquid limit per container. Check airline and destination rules before packing a full bottle.',
      sr: 'Aerodrom Beograd navodi ograničenje od 100 ml po posudi u ručnom prtljagu. Za celu bocu proverite pravila avio-kompanije i odredišta.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://bbklekovaca.rs/',
      'https://bbklekovaca.rs/posetite-nas/',
      'https://beg.aero/eng/practical-informations/baggage',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'noticeWindow',
      'tastingAvailability',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-mackat-prsuta',
    originRegionId: 'west_serbia',
    category: 'artisan_food',
    selectionRationale:
      'Šopalović produces cured meats in Mačkat and describes traditional processing and drying.',
    associate: {
      legalOrBrandName: 'Mesar Šopalović Mačkat',
      partnerType: 'Organisation',
      v1Roles: ['producer'],
      originPlace: 'Mačkat, Čajetina',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: 'https://mesarsopalovicmackat.com/',
      publicEmail: 'kontakt@mesarsopalovicmackat.com',
      publicPhone: null,
      publicAddress: 'Solunska 10 and 12, 31312 Mačkat',
      languagesSpoken: ['sr'],
      visitPolicy: 'check_availability',
      openingHours: '[TO CONFIRM] Ask about daytime collection on business days.',
      noticeWindow: '[TO CONFIRM] Email a day ahead to confirm collection and stock.',
      venueType: 'shop',
    },
    editorial: {
      en: {
        productName: 'Mačkat beef pršuta',
        editorialLead: 'Dry-cured beef from Mačkat in the Zlatibor district.',
        editorialStory:
          'Mačkat is associated with Zlatibor’s cured-meat tradition. Šopalović describes traditional processing and drying for its beef range.',
        partnerIntroDraft:
          'We make cured meats in Mačkat. Contact us to ask what is ready and where you can collect it.',
        practicalVisitorNotes:
          'Contact the producer. [TO CONFIRM] Verify the collection address and ask about small portions and vacuum packing. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Mačkatska goveđa pršuta',
        editorialLead: 'Sušena govedina iz Mačkata, u Zlatiborskom okrugu.',
        editorialStory:
          'Mačkat je vezan za tradiciju sušenja mesa na Zlatiboru. Šopalović navodi tradicionalnu preradu i sušenje goveđeg programa.',
        partnerIntroDraft:
          'Suhomesnate proizvode pravimo u Mačkatu. Javite se da proverimo šta je spremno i gde možete da preuzmete porudžbinu.',
        practicalVisitorNotes:
          'Javite se proizvođaču. [TO CONFIRM] Proverite adresu preuzimanja i pitajte za manje količine i vakuumsko pakovanje. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'customs_prohibition',
      en: 'EU rules generally prohibit personal imports of meat products from Serbia, including cured products.',
      sr: 'Pravila EU uglavnom zabranjuju unos proizvoda od mesa iz Srbije u ličnom prtljagu, uključujući suhomesnate proizvode.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://mesarsopalovicmackat.com/',
      'https://mesarsopalovicmackat.com/?page_id=989',
      'https://food.ec.europa.eu/animals/animal-products-movements/personal-imports_en',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'publicPhone',
      'openingHours',
      'noticeWindow',
      'visitPolicy',
      'venueType',
      'retailAvailability',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-west_serbia-zlakusa-cookware',
    originRegionId: 'west_serbia',
    category: 'craft',
    selectionRationale:
      'The workshop documents Zlakusa’s clay-and-calcite method and sells directly in the village.',
    associate: {
      legalOrBrandName: 'Original grnčarija Zlakusa — Petar Šunjevarić',
      partnerType: 'Organisation',
      v1Roles: ['producer', 'retail_stockist'],
      originPlace: 'Zlakusa, Užice',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: 'https://original-grncarija-zlakusa.com/',
      publicEmail: 'original.grncarija.zlakusa@gmail.com',
      publicPhone: '+381 63 1083505',
      publicAddress: 'Zlakusa, Užice. [TO CONFIRM] Request the workshop pin.',
      languagesSpoken: ['sr'],
      visitPolicy: 'check_availability',
      openingHours: '[TO CONFIRM] Agree daytime visits with the workshop.',
      noticeWindow: '[TO CONFIRM] Allow a day. The workshop recommends calling ahead.',
      venueType: 'shop',
    },
    editorial: {
      en: {
        productName: 'Zlakusa earthenware cookware',
        editorialLead: 'Clay and calcite cooking pots formed on a hand-turned wheel.',
        editorialStory:
          'The workshop blends clay from Vranjani with ground calcite from Rupeljevo. The potter builds the vessel in coils while turning the wheel by hand.',
        partnerIntroDraft:
          'I’m Petar Šunjevarić and I make cooking vessels in Zlakusa. Ask me how to prepare a pot before its first use.',
        practicalVisitorNotes:
          'Call ahead for direct purchase. [TO CONFIRM] Ask about a demonstration and protective packing. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Zlakusko zemljano posuđe',
        editorialLead: 'Posude od gline i kalcita oblikovane na ručnom kolu.',
        editorialStory:
          'Radionica spaja glinu iz Vranjana sa mlevenim kalcitom iz Rupeljeva. Grnčar zida posudu od valjčića i rukom okreće kolo.',
        partnerIntroDraft:
          'Ja sam Petar Šunjevarić i pravim posude u Zlakusi. Pitajte me kako se posuda priprema za prvu upotrebu.',
        practicalVisitorNotes:
          'Najavite se za direktnu kupovinu. [TO CONFIRM] Pitajte za demonstraciju i zaštitno pakovanje. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'handling',
      en: 'Protect the piece with rigid packing and cushioning.',
      sr: 'Predmet zaštitite čvrstim pakovanjem i materijalom koji ublažava udarce.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://original-grncarija-zlakusa.com/',
      'https://original-grncarija-zlakusa.com/kontakt/',
      'https://original-grncarija-zlakusa.com/o-nama/',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'publicAddress',
      'openingHours',
      'noticeWindow',
      'visitPolicy',
      'venueType',
      'demonstrationAvailability',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-sumadija-rakia',
    originRegionId: 'sumadija',
    category: 'wine_spirits',
    selectionRationale:
      'Pevac lists an oak-aged blend of plum varieties and appears on Kragujevac’s local wine and rakia routes.',
    associate: {
      legalOrBrandName: 'Podrum Pevac',
      partnerType: 'Organisation',
      v1Roles: ['producer', 'tasting_host'],
      originPlace: 'Cvetojevac, Kragujevac',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: 'https://podrumpevac.rs/',
      publicEmail: 'office@podrumpevac.rs',
      publicPhone: '+381 64 2235301',
      publicAddress: 'Cvetojevac, Kragujevac. [TO CONFIRM] Confirm the guest entrance.',
      languagesSpoken: ['sr'],
      visitPolicy: 'appointment_only',
      openingHours: '[TO CONFIRM] Ask the cellar for visit times.',
      noticeWindow: '[TO CONFIRM] Request a tasting one or two days ahead.',
      venueType: 'cellar',
    },
    editorial: {
      en: {
        productName: 'Žuta Šljiva rakia',
        editorialLead: 'Oak-aged plum rakia from Cvetojevac near Kragujevac.',
        editorialStory:
          'Žuta Šljiva brings several plum varieties together. Pevac ages the spirit in oak barrels.',
        partnerIntroDraft:
          'We make Žuta Šljiva in Cvetojevac. Ask us why we blend plum varieties and what resting in oak adds.',
        practicalVisitorNotes:
          'Arrange directly. [TO CONFIRM] Check tasting availability, pricing and bottle sales. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Rakija Žuta Šljiva',
        editorialLead: 'Šljivovica odležala u hrastu iz Cvetojevca kod Kragujevca.',
        editorialStory:
          'Žuta Šljiva spaja nekoliko sorti šljive. U Podrumu Pevac rakija odležava u hrastovim buradima.',
        partnerIntroDraft:
          'Žutu Šljivu pravimo u Cvetojevcu. Pitajte nas zašto mešamo sorte šljiva i šta rakija dobija odležavanjem u hrastu.',
        practicalVisitorNotes:
          'Dogovorite direktno. [TO CONFIRM] Proverite dostupnost i cenu degustacije i kupovinu boca. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'airline_liquids',
      en: 'Belgrade Airport publishes a 100 ml cabin liquid limit per container. Check airline and destination rules before packing a full bottle.',
      sr: 'Aerodrom Beograd navodi ograničenje od 100 ml po posudi u ručnom prtljagu. Za celu bocu proverite pravila avio-kompanije i odredišta.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://www.posetikragujevac.rs/podrum-pevac/',
      'https://podrumpevac.rs/wp-content/uploads/2024/07/Podrum-PEVAC-Katalog-2024-ENG-WEB.pdf#page=13',
      'https://podrumpevac.rs/wp-content/uploads/2024/07/Podrum-PEVAC-Katalog-2024-ENG-WEB.pdf#page=19',
      'https://beg.aero/eng/practical-informations/baggage',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'publicAddress',
      'openingHours',
      'noticeWindow',
      'tastingAvailability',
      'tastingPrice',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-sumadija-quince-slatko',
    originRegionId: 'sumadija',
    category: 'artisan_food',
    selectionRationale:
      'The Opornica farm lists quince slatko and has a dated December 2026 market appearance.',
    associate: {
      legalOrBrandName: 'Naša čarolija — Gazdinstvo Stevanović',
      partnerType: 'Organisation',
      v1Roles: ['producer', 'retail_stockist'],
      originPlace: 'Opornica, Kragujevac',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: null,
      publicEmail: 'nasacarolijaa@gmail.com',
      publicPhone: '+381 69 3120550',
      publicAddress: 'Opornica, Kragujevac. [TO CONFIRM] Request the pickup address.',
      languagesSpoken: ['sr'],
      visitPolicy: 'check_availability',
      openingHours: '[TO CONFIRM] Use dated market listings or arrange pickup.',
      noticeWindow: '[TO CONFIRM] Enquire a day ahead for pickup.',
      venueType: 'market',
    },
    editorial: {
      en: {
        productName: 'Quince slatko',
        editorialLead: 'Quince spoon preserve from the Stevanović family farm in Opornica.',
        editorialStory:
          'Slatko is a fruit preserve served a spoonful at a time. The Opornica farm lists quince alongside other preserves.',
        partnerIntroDraft:
          'I’m Stefan from Naša čarolija. Ask us what we prepared this season and where you can collect a jar.',
        practicalVisitorNotes:
          'Use the organiser’s dated market listing or contact the farm directly. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Slatko od dunje',
        editorialLead: 'Slatko od dunje sa gazdinstva Stevanović u Opornici.',
        editorialStory:
          'Slatko je voćna zimnica koja se služi na kašičicu. Gazdinstvo iz Opornice nudi slatko od dunje i druge vrste zimnice.',
        partnerIntroDraft:
          'Ja sam Stefan iz Naše čarolije. Pitajte nas šta smo pripremili i gde možete da preuzmete teglu.',
        practicalVisitorNotes:
          'Pogledajte datirani raspored organizatora ili se javite direktno gazdinstvu. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'airline_liquids',
      en: 'Check cabin liquid restrictions and destination food import rules. Protect the sealed jar in transit.',
      sr: 'Proverite ograničenja za tečnosti u ručnom prtljagu i pravila unosa hrane. Zaštitite zatvorenu teglu tokom puta.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://hranasasela.rs/kalendar/nasa-carolija-9/',
      'https://maliproizvodjaci.rs/proizvodjaci/nasa-carolija/',
      'https://beg.aero/eng/practical-informations/baggage',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'publicWebsite',
      'publicAddress',
      'openingHours',
      'noticeWindow',
      'visitPolicy',
      'venueType',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-sumadija-art-ceramics',
    originRegionId: 'sumadija',
    category: 'craft',
    selectionRationale:
      'Furunović publishes his traditional and artistic craft certification and makes studio ceramics in Kragujevac.',
    associate: {
      legalOrBrandName: 'Grnčarska radionica Goran Furunović PR Kragujevac',
      partnerType: 'Organisation',
      v1Roles: ['producer'],
      originPlace: 'Kragujevac',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: 'https://www.goranfurunovic.com/',
      publicEmail: 'gfurunovic@gmail.com',
      publicPhone: '+381 64 2388208',
      publicAddress: 'Radovana Mićovića 84, Kragujevac',
      languagesSpoken: ['sr'],
      visitPolicy: 'check_availability',
      openingHours: '[TO CONFIRM] Request a daytime studio viewing.',
      noticeWindow: '[TO CONFIRM] Call one or two days ahead.',
      venueType: 'shop',
    },
    editorial: {
      en: {
        productName: 'Studio art ceramics',
        editorialLead: 'Original ceramic objects from a certified Kragujevac craft workshop.',
        editorialStory:
          'Furunović makes functional ceramics, ceremonial objects and sculpture. The workshop publishes its traditional and artistic craft certification.',
        partnerIntroDraft:
          'I’m Goran Furunović and I work with clay in Kragujevac. If we arrange a visit, I can show you what I’m making.',
        practicalVisitorNotes:
          'Contact the studio directly. [TO CONFIRM] Ask which pieces are available for viewing and purchase. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Ateljejska umetnička keramika',
        editorialLead: 'Autorska keramika iz sertifikovane zanatske radionice u Kragujevcu.',
        editorialStory:
          'Furunović izrađuje upotrebnu keramiku, obredne predmete i skulpture. Radionica navodi sertifikat starih i umetničkih zanata.',
        partnerIntroDraft:
          'Ja sam Goran Furunović i radim sa glinom u Kragujevcu. Ako dogovorimo posetu, mogu da vam pokažem šta izrađujem.',
        practicalVisitorNotes:
          'Javite se direktno radionici. [TO CONFIRM] Pitajte koje radove možete pogledati i kupiti. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'handling',
      en: 'Protect the piece with rigid packing and cushioning.',
      sr: 'Predmet zaštitite čvrstim pakovanjem i materijalom koji ublažava udarce.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://www.goranfurunovic.com/',
      'https://www.goranfurunovic.com/kontakt/',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'openingHours',
      'noticeWindow',
      'visitPolicy',
      'venueType',
      'retailAvailability',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-east_serbia-crna-tamjanika',
    originRegionId: 'east_serbia',
    category: 'wine_spirits',
    selectionRationale:
      'Raj makes Crna Tamjanika and offers guided visits to its production and barrel rooms.',
    associate: {
      legalOrBrandName: 'Vinarija Raj',
      partnerType: 'Organisation',
      v1Roles: ['producer', 'tasting_host'],
      originPlace: 'Rajac, Negotin',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: 'https://www.vinarija-raj.com/',
      publicEmail: 'office@vinarija-raj.com',
      publicPhone: '+381 63 7205748',
      publicAddress: 'Rajac bb, 19314 Negotin',
      languagesSpoken: ['sr'],
      visitPolicy: 'appointment_only',
      openingHours: '[TO CONFIRM] Use the visit form to agree a time.',
      noticeWindow:
        'Lunch confirmation and payment at least two days ahead. [TO CONFIRM] Ask about tasting-only notice.',
      venueType: 'cellar',
    },
    editorial: {
      en: {
        productName: 'Crna Tamjanika',
        editorialLead: 'Crna Tamjanika from Rajac, matured in steel and oak before blending.',
        editorialStory:
          'Crna Tamjanika is characteristic of Negotinska Krajina. Vinarija Raj blends the portions aged in steel and oak.',
        partnerIntroDraft:
          'We make Crna Tamjanika in Rajac. At a tasting we can explain why we use steel and oak.',
        practicalVisitorNotes:
          'Request a tasting directly. The form lists a two-person minimum. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Crna tamjanika',
        editorialLead: 'Crna tamjanika iz Rajca, odležala u inoksu i hrastu pre kupažiranja.',
        editorialStory:
          'Crna tamjanika je karakteristična za Negotinsku Krajinu. Vinarija Raj spaja delove vina odležale u inoksu i hrastu.',
        partnerIntroDraft:
          'Crnu tamjaniku pravimo u Rajcu. Na degustaciji možemo da objasnimo zašto koristimo inoks i hrast.',
        practicalVisitorNotes:
          'Termin zatražite direktno. Obrazac navodi minimum od dve osobe. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'airline_liquids',
      en: 'Belgrade Airport publishes a 100 ml cabin liquid limit per container. Check airline and destination rules before packing a full bottle.',
      sr: 'Aerodrom Beograd navodi ograničenje od 100 ml po posudi u ručnom prtljagu. Za celu bocu proverite pravila avio-kompanije i odredišta.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://www.vinarija-raj.com/en/kontakt',
      'https://www.vinarija-raj.com/poseta-vinariji',
      'https://www.vinarija-raj.com/en/nasa-vina/crna-tamjanika',
      'https://beg.aero/eng/practical-informations/baggage',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'openingHours',
      'noticeWindow',
      'tastingAvailability',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-homolje-honey',
    originRegionId: 'east_serbia',
    category: 'artisan_food',
    selectionRationale:
      'The Miladinović family produces its own honey and offers arranged pickup in Petrovac na Mlavi.',
    associate: {
      legalOrBrandName: 'Pčelarstvo Miladinović — Homoljski med',
      partnerType: 'Organisation',
      v1Roles: ['producer', 'retail_stockist'],
      originPlace: 'Petrovac na Mlavi',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: 'https://www.homoljskimed.rs/',
      publicEmail: 'milan@homoljskimed.rs',
      publicPhone: '+381 65 8945789',
      publicAddress: 'Milana Ristića 51, Petrovac na Mlavi',
      languagesSpoken: ['sr'],
      visitPolicy: 'appointment_only',
      openingHours: '[TO CONFIRM] Collection at an agreed time.',
      noticeWindow: 'Arrange pickup by phone or Viber.',
      venueType: 'shop',
    },
    editorial: {
      en: {
        productName: 'Homolje forest honey',
        editorialLead: 'Dark forest honey from the Miladinović family apiary.',
        editorialStory:
          'The family extracts and packs its own honey. Ask the beekeeper about the forage and year of harvest.',
        partnerIntroDraft:
          'I’m Milan Miladinović and I extract and pack our honey. Ask me about the forage and what is available.',
        practicalVisitorNotes:
          'Arrange pickup directly. Online card payment, domestic delivery and periodic direct Belgrade deliveries are listed. [TO CONFIRM] Ask for the next Belgrade date. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Homoljski šumski med',
        editorialLead: 'Tamni šumski med sa porodičnog pčelinjaka Miladinović.',
        editorialStory:
          'Porodica vrca i pakuje sopstveni med. Pčelara možete pitati za pašu i godinu vrcanja.',
        partnerIntroDraft:
          'Ja sam Milan Miladinović i vrcam i pakujem naš med. Pitajte me za pašu i šta je dostupno.',
        practicalVisitorNotes:
          'Preuzimanje dogovorite direktno. Navedeni su onlajn plaćanje karticom, dostava u Srbiji i periodična dostava u Beograd. [TO CONFIRM] Proverite sledeći termin za Beograd. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'airline_liquids',
      en: 'Check cabin liquid restrictions and destination food import rules. Protect the sealed jar in transit.',
      sr: 'Proverite ograničenja za tečnosti u ručnom prtljagu i pravila unosa hrane. Zaštitite zatvorenu teglu tokom puta.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://www.homoljskimed.rs/pcelarstvo-miladinovic-kontakt/',
      'https://www.homoljskimed.rs/cesta-pitanja/',
      'https://www.homoljskimed.rs/proizvod/med-od-borovih-iglica/',
      'https://beg.aero/eng/practical-informations/baggage',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'openingHours',
      'belgradeDeliveryDate',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-east_serbia-knitted-socks',
    originRegionId: 'east_serbia',
    category: 'craft',
    selectionRationale:
      'Etno centar and Suzana Ilić practise two-strand sock knitting documented by the 1000 Women craft programme.',
    associate: {
      legalOrBrandName: 'Etno centar — Knjaževac',
      partnerType: 'Organisation',
      v1Roles: ['producer'],
      originPlace: 'Knjaževac',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: null,
      publicEmail: 'etnocentarknjazevac@yahoo.com',
      publicPhone: '+381 19 732920',
      publicAddress: 'Svetozara Markovića 7, 19530 Knjaževac (registered address)',
      languagesSpoken: ['sr'],
      visitPolicy: 'check_availability',
      openingHours: '[TO CONFIRM] Request a meeting time and location.',
      noticeWindow: '[TO CONFIRM] Allow two or three days to arrange a meeting.',
      venueType: 'shop',
    },
    editorial: {
      en: {
        productName: 'Knjaževac two-strand socks',
        editorialLead: 'Patterned socks knitted in the two-strand tradition of Knjaževac.',
        editorialStory:
          'Contrasting strands form the patterns. Knitter Suzana Ilić and Etno centar connect living practice with examples in the local museum.',
        partnerIntroDraft:
          'I’m Suzana Ilić from Etno centar. I learned this technique in my family and can explain how the two strands form the pattern.',
        practicalVisitorNotes:
          'Contact the association. [TO CONFIRM] Ask if a maker can meet you and whether finished pairs are available. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Knjaževačke dvopređne čarape',
        editorialLead: 'Šarene čarape pletene dvopređnom tehnikom knjaževačkog kraja.',
        editorialStory:
          'Kontrastne niti grade šaru. Suzana Ilić i Etno centar povezuju živu praksu sa primercima u zavičajnom muzeju.',
        partnerIntroDraft:
          'Ja sam Suzana Ilić iz Etno centra. Ovu tehniku sam naučila u porodici i mogu da objasnim kako dve niti grade šaru.',
        practicalVisitorNotes:
          'Javite se udruženju. [TO CONFIRM] Pitajte za susret sa pletiljom i dostupnost gotovih pari. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'handling',
      en: 'Pack the socks dry and ask the maker about care.',
      sr: 'Čarape spakujte suve i pitajte izrađivača kako se održavaju.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://1000zena.rs/en/tehnike.php',
      'https://www.companywall.rs/firma/etno-centar---knjazevac/MMqhduNY',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'publicWebsite',
      'publicAddress',
      'openingHours',
      'noticeWindow',
      'visitPolicy',
      'venueType',
      'retailAvailability',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-south_serbia-prokupac',
    originRegionId: 'south_serbia',
    category: 'wine_spirits',
    selectionRationale:
      'Aleksić bottles a single-variety Prokupac and accepts visit requests at its Vranje winery.',
    associate: {
      legalOrBrandName: 'Vinarija Aleksić',
      partnerType: 'Organisation',
      v1Roles: ['producer', 'tasting_host'],
      originPlace: 'Vranje',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: 'Aleksić lists its own Belgrade distribution centre. [TO CONFIRM] Verify visitor pickup.',
      },
      publicWebsite: 'https://aleksicvinarija.rs/',
      publicEmail: 'vina@podrumaleksic.rs',
      publicPhone: '+381 62 8800956',
      publicAddress: 'Industrijski blok 9/1, 17500 Vranje',
      languagesSpoken: ['sr'],
      visitPolicy: 'appointment_only',
      openingHours: '[TO CONFIRM] Ask for available visit slots.',
      noticeWindow: '[TO CONFIRM] Send a request at least a day ahead.',
      venueType: 'tasting_room',
    },
    editorial: {
      en: {
        productName: 'Aleksić Prokupac',
        editorialLead: 'Dry red made entirely from Prokupac in Vranje.',
        editorialStory:
          'Prokupac is a Serbian red grape variety. Aleksić bottles it on its own in the winery’s limited range.',
        partnerIntroDraft:
          'We make wine in Vranje and bottle this Prokupac on its own. Ask us what we can pour when you visit.',
        practicalVisitorNotes:
          'Request a visit through the winery. [TO CONFIRM] Ask about Prokupac tasting availability and visitor pickup at its Belgrade distribution centre. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Aleksić Prokupac',
        editorialLead: 'Suvo crveno vino iz Vranja, napravljeno isključivo od prokupca.',
        editorialStory:
          'Prokupac je srpska sorta crnog grožđa. Aleksić ga puni kao sortno vino u ograničenoj seriji.',
        partnerIntroDraft:
          'Vino pravimo u Vranju, a ovaj prokupac punimo kao sortno vino. Pitajte nas šta možemo da vam ponudimo na degustaciji.',
        practicalVisitorNotes:
          'Posetu zatražite preko vinarije. [TO CONFIRM] Pitajte da li je prokupac u degustaciji i da li je moguće lično preuzimanje u beogradskom distributivnom centru. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'airline_liquids',
      en: 'Belgrade Airport publishes a 100 ml cabin liquid limit per container. Check airline and destination rules before packing a full bottle.',
      sr: 'Aerodrom Beograd navodi ograničenje od 100 ml po posudi u ručnom prtljagu. Za celu bocu proverite pravila avio-kompanije i odredišta.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://aleksicvinarija.rs/kontakt/',
      'https://aleksicvinarija.rs/product/prokupac/',
      'https://beg.aero/eng/practical-informations/baggage',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'openingHours',
      'noticeWindow',
      'tastingAvailability',
      'belgradeSalesOrViewingPartner.notes',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-south_serbia-radan-ajvar',
    originRegionId: 'south_serbia',
    category: 'artisan_food',
    selectionRationale:
      'Radanska ruža makes hand-torn ajvar in Lebane using produce from the Radan slopes.',
    associate: {
      legalOrBrandName: 'Radanska ruža',
      partnerType: 'Organisation',
      v1Roles: ['producer', 'retail_stockist'],
      originPlace: 'Lebane',
      belgradeSalesOrViewingPartner: {
        name: null,
        website: null,
        contactPerson: null,
        notes: null,
      },
      publicWebsite: 'https://www.radanskaruza.rs/',
      publicEmail: 'office@radanskaruza.rs',
      publicPhone: '+381 65 8444114',
      publicAddress: '16230 Lebane. [TO CONFIRM] Ask for the pickup pin.',
      languagesSpoken: ['sr'],
      visitPolicy: 'check_availability',
      openingHours: '[TO CONFIRM] Ask about daytime pickup.',
      noticeWindow: '[TO CONFIRM] Call a day ahead for collection.',
      venueType: 'shop',
    },
    editorial: {
      en: {
        productName: 'Hand-torn Radan ajvar',
        editorialLead: 'Hand-torn pepper ajvar from Lebane, with produce from Radan’s slopes.',
        editorialStory:
          'Radanska ruža makes preserves from produce grown on small plots. In its hand-torn ajvar, the roasted pepper stays in pieces.',
        partnerIntroDraft:
          'We make our zimnica in Lebane. Ask us how our mild and hot ajvar differ.',
        practicalVisitorNotes:
          'The producer’s shop lists 370 g and 600 g jars. [TO CONFIRM] Ask about local collection. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Cepkani ajvar sa Radana',
        editorialLead: 'Cepkani ajvar iz Lebana, od povrća sa obronaka Radana.',
        editorialStory:
          'Radanska ruža pravi zimnicu od povrća sa malih parcela. U cepkanom ajvaru pečena paprika ostaje u komadima.',
        partnerIntroDraft:
          'Zimnicu pravimo u Lebanu. Pitajte nas po čemu se razlikuju naš blagi i ljuti ajvar.',
        practicalVisitorNotes:
          'U prodavnici proizvođača navedene su tegle od 370 g i 600 g. [TO CONFIRM] Pitajte za lično preuzimanje. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'airline_liquids',
      en: 'Check cabin liquid restrictions and destination food import rules. Protect the sealed jar in transit.',
      sr: 'Proverite ograničenja za tečnosti u ručnom prtljagu i pravila unosa hrane. Zaštitite zatvorenu teglu tokom puta.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://www.radanskaruza.rs/o-nama/',
      'https://www.radanskaruza.rs/kategorija-proizvoda/ajvari/',
      'https://beg.aero/eng/practical-informations/baggage',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'publicAddress',
      'openingHours',
      'noticeWindow',
      'visitPolicy',
      'venueType',
    ],
    publicationStatus: 'draft_review_only',
  },
  {
    productSlug: 'mis-pirot-kilim',
    originRegionId: 'south_serbia',
    category: 'craft',
    selectionRationale:
      'Damsko srce preserves traditional Pirot weaving. Its Belgrade retail partner offers appointments and describes bilingual authenticity certificates.',
    associate: {
      legalOrBrandName: 'Zadruga Damsko srce Pirot',
      partnerType: 'Organisation',
      v1Roles: ['producer', 'retail_stockist'],
      originPlace: 'Pirot',
      belgradeSalesOrViewingPartner: {
        name: 'Kilim Arts&Crafts doo Beograd',
        website: 'https://www.kilim.rs/',
        contactPerson: 'Jelena Martinoli, Director',
        notes:
          'The documented Belgrade retail partner offers viewing appointments and describes a Serbian-English authenticity certificate with each piece. [TO CONFIRM] Confirm stock and its physical location, invoice or cash payment, and shipping to the buyer’s country.',
      },
      publicWebsite: 'https://www.damskosrce.com/',
      publicEmail: 'info@damskosrce.com',
      publicPhone: '+381 10 342244',
      publicAddress: 'Srpskih vladara 106, 18300 Pirot',
      languagesSpoken: ['sr'],
      visitPolicy: 'check_availability',
      openingHours: '[TO CONFIRM] Ask for presentation times in Pirot.',
      noticeWindow: '[TO CONFIRM] Request a presentation or Belgrade viewing two or three days ahead.',
      venueType: 'shop',
    },
    editorial: {
      en: {
        productName: 'Pirot kilim',
        editorialLead: 'Handwoven Pirot wool kilim, with a separate Belgrade viewing option.',
        editorialStory:
          'Damsko srce continues traditional weaving on vertical looms in Pirot. Interlaced wool forms a flat, reversible surface with motifs built into the weave.',
        partnerIntroDraft:
          'We are the Damsko srce weaving cooperative in Pirot. During an arranged presentation, we can explain how the design takes shape.',
        practicalVisitorNotes:
          'Contact the cooperative for a Pirot presentation or Kilim Arts & Crafts to view a piece in Belgrade. Retain the authenticity certificate. [TO CONFIRM] Ask about spoken English, payment and travel packaging.',
      },
      sr: {
        productName: 'Pirotski ćilim',
        editorialLead: 'Ručno tkani vuneni ćilim iz Pirota, uz mogućnost gledanja u Beogradu.',
        editorialStory:
          'Damsko srce nastavlja tradiciju tkanja na uspravnom razboju u Pirotu. Preplitanjem vunenih niti nastaje dvostrana površina sa utkanim motivima.',
        partnerIntroDraft:
          'Mi smo tkačka zadruga Damsko srce iz Pirota. Tokom dogovorenog predstavljanja možemo da objasnimo kako nastaje šara.',
        practicalVisitorNotes:
          'Za predstavljanje u Pirotu javite se zadruzi, a za gledanje u Beogradu partneru Kilim Arts & Crafts. Sačuvajte sertifikat autentičnosti. [TO CONFIRM] Pitajte za razgovor na engleskom, način plaćanja i pakovanje za put.',
      },
    },
    travelGuidance: {
      kind: 'handling',
      en: 'Ask for packed dimensions and retain the invoice and authenticity certificate.',
      sr: 'Zatražite dimenzije paketa i sačuvajte račun i sertifikat autentičnosti.',
    },
    heroImageStatus: 'pending_partner_approval',
    verifiedSources: [
      'https://www.damskosrce.com/kontakt.html',
      'https://www.damskosrce.com/',
      'https://kilim.rs/o-nama/',
      'https://kilim.rs/kontakt/',
      'https://kilim.rs/najcesca-pitanja/',
      'https://www.companywall.rs/firma/kilim-arts--crafts-doo/MMx1yfjJR/osobe-i-vlasnistvo',
    ],
    fieldsToConfirm: [
      'paymentMethods',
      'travelPackaging',
      'languagesSpoken',
      'openingHours',
      'noticeWindow',
      'visitPolicy',
      'venueType',
      'belgradeSalesOrViewingPartner.notes',
      'presentationAvailability',
      'shipping',
    ],
    publicationStatus: 'draft_review_only',
  },
];

export interface CandidateDossierValidationResult {
  valid: boolean;
  totalCount: number;
  missingSlots: string[];
  kilimViolations: string[];
  mediaViolations: string[];
  publicationViolations: string[];
}

export function validateCandidateDossier(
  items: MadeInSerbiaCandidateAssociate[]
): CandidateDossierValidationResult {
  const missingSlots: string[] = [];
  for (const reg of CANDIDATE_REGIONS) {
    for (const cat of CANDIDATE_CATEGORIES) {
      const found = items.filter(
        (item) => item.originRegionId === reg.id && item.category === cat.id
      );
      if (found.length !== 1) {
        missingSlots.push(`${reg.id}/${cat.id} (found ${found.length})`);
      }
    }
  }

  const kilimPattern = /kilim|ćilim|cilim/i;
  const kilimViolations: string[] = [];
  const mediaViolations: string[] = [];
  const publicationViolations: string[] = [];

  for (const item of items) {
    const searchable = [
      item.productSlug,
      item.associate.legalOrBrandName,
      item.editorial.en.productName,
      item.editorial.sr.productName,
      item.editorial.en.editorialLead,
      item.editorial.en.editorialStory,
    ].join(' ');
    const isKilim = kilimPattern.test(searchable);
    if (isKilim && !(item.originRegionId === 'south_serbia' && item.category === 'craft')) {
      kilimViolations.push(`${item.productSlug} (${item.originRegionId}/${item.category})`);
    }
    if (item.heroImageStatus !== 'pending_partner_approval') {
      mediaViolations.push(item.productSlug);
    }
    if (item.publicationStatus !== 'draft_review_only') {
      publicationViolations.push(item.productSlug);
    }
  }

  return {
    valid:
      items.length === 18 &&
      missingSlots.length === 0 &&
      kilimViolations.length === 0 &&
      mediaViolations.length === 0 &&
      publicationViolations.length === 0,
    totalCount: items.length,
    missingSlots,
    kilimViolations,
    mediaViolations,
    publicationViolations,
  };
}

const CONFIRM_FIELD_LABELS: Record<string, { en: string; sr: string }> = {
  paymentMethods: {
    en: 'Accepted payment methods (cash, card, bank invoice)',
    sr: 'Načini plaćanja (gotovina, kartica, uplata preko računa)',
  },
  travelPackaging: {
    en: 'Protective travel/luggage packaging availability',
    sr: 'Zaštitno pakovanje za put / prtljag',
  },
  languagesSpoken: {
    en: 'Languages spoken when hosting visitors (e.g. Serbian, English)',
    sr: 'Jezici na kojima možete ugostiti posetioce (npr. srpski, engleski)',
  },
  tastingAvailability: {
    en: 'Tasting availability, group size, and indicative price',
    sr: 'Dostupnost degustacija, veličina grupe i okvirna cena',
  },
  tastingPrice: {
    en: 'Indicative tasting price',
    sr: 'Okvirna cena degustacije',
  },
  openingHours: {
    en: 'Current visiting / opening hours',
    sr: 'Aktuelno radno vreme / termini posete',
  },
  noticeWindow: {
    en: 'Required advance notice for visits or pickup',
    sr: 'Potrebna najava unapred za posetu ili preuzimanje',
  },
  visitPolicy: {
    en: 'Visit policy (walk-in vs. appointment only)',
    sr: 'Pravila posete (bez najave ili isključivo uz najavu)',
  },
  venueType: {
    en: 'Visitor location type (shop, tasting room, workshop, pickup)',
    sr: 'Tip prostora za posetioce (prodavnica, sala, radionica, preuzimanje)',
  },
  publicWebsite: {
    en: 'Official website or preferred public link',
    sr: 'Zvanični sajt ili željeni javni link',
  },
  publicPhone: {
    en: 'Preferred visitor contact phone number',
    sr: 'Željeni kontakt telefon za posetioce',
  },
  publicAddress: {
    en: 'Exact visitor/pickup address or map pin',
    sr: 'Tačna adresa ili lokacija za posetu / preuzimanje',
  },
  retailAvailability: {
    en: 'Direct on-site purchase availability',
    sr: 'Mogućnost direktne kupovine na licu mesta',
  },
  demonstrationAvailability: {
    en: 'Availability of live craft demonstration during visits',
    sr: 'Mogućnost prikaza izrade tokom posete',
  },
  belgradeDeliveryDate: {
    en: 'Schedule or process for direct Belgrade deliveries',
    sr: 'Raspored ili način direktnih isporuka za Beograd',
  },
  'belgradeSalesOrViewingPartner.notes': {
    en: 'Belgrade viewing/pickup arrangement and terms',
    sr: 'Uslovi razgledanja ili preuzimanja u Beogradu',
  },
  presentationAvailability: {
    en: 'Visitor presentation schedule in Pirot',
    sr: 'Termini prezentacija za posetioce u Pirotu',
  },
  shipping: {
    en: 'International shipping options and terms',
    sr: 'Mogućnost i uslovi slanja u inostranstvo',
  },
};

export function getConfirmFieldLabel(field: string, lang: 'en' | 'sr'): string {
  return CONFIRM_FIELD_LABELS[field]?.[lang] || field;
}

/**
 * Generates a concise, polite, ready-to-forward review & confirmation message
 * for the selected associate (zero mention of calls/video, zero commission,
 * explicit human photo authorization request).
 */
export function formatCandidateReviewSheet(
  item: MadeInSerbiaCandidateAssociate,
  lang: 'en' | 'sr',
  creatorNote?: string
): string {
  const ed = item.editorial[lang];
  const a = item.associate;
  const confirmLines = item.fieldsToConfirm.map(
    (f, idx) => `${idx + 1}. ${getConfirmFieldLabel(f, lang)}`
  );

  if (lang === 'sr') {
    const lines = [
      `Predmet: IDEMO Serbia — Nacrt predstavljanja (${a.legalOrBrandName})`,
      '',
      `Poštovani (${a.legalOrBrandName}),`,
      '',
      'pripremili smo nacrt vašeg predstavljanja u okviru celine „Stvoreno u Srbiji“ (Made in Serbia) u aplikaciji IDEMO Serbia — kuriranom vodiču za domaće i strane posetioce Srbije (6 jezika, bez provizije i bez prodaje unutar aplikacije; sav kontakt i dogovor posetilac obavlja direktno sa vama).',
      '',
      '--- NACRT ZA VAŠ PREGLED (JOŠ NIJE OBJAVLJENO) ---',
      `Naziv proizvoda: ${ed.productName}`,
      `Proizvođač / partner: ${a.legalOrBrandName}`,
      `Mesto porekla: ${a.originPlace}`,
      `Kratak opis: ${ed.editorialLead}`,
      `Priča: ${ed.editorialStory}`,
      `Predlog predstavljanja u prvom licu: „${ed.partnerIntroDraft}“`,
      `Praktična napomena: ${ed.practicalVisitorNotes}`,
      `Napomena za putovanje: ${item.travelGuidance.sr}`,
      `Javna adresa: ${a.publicAddress}`,
      `Radno vreme: ${a.openingHours}`,
      `Najava: ${a.noticeWindow}`,
      `Sajt / kontakt: ${a.publicWebsite || 'Nije navedeno'} | ${a.publicEmail || 'Nije navedeno'} | ${a.publicPhone || 'Nije navedeno'}`,
    ];

    if (a.belgradeSalesOrViewingPartner.name || a.belgradeSalesOrViewingPartner.notes) {
      lines.push(
        `Beograd (prodaja / preuzimanje): ${[
          a.belgradeSalesOrViewingPartner.name,
          a.belgradeSalesOrViewingPartner.website,
          a.belgradeSalesOrViewingPartner.contactPerson,
          a.belgradeSalesOrViewingPartner.notes,
        ]
          .filter(Boolean)
          .join(' — ')}`
      );
    }

    lines.push(
      '',
      '--- MOLIMO VAS DA MEJLOM POTVRDITE ILI ISPRAVITE ---',
      ...confirmLines,
      `${confirmLines.length + 1}. Odobrene fotografije: U IDEMO aplikaciji nikada ne koristimo fotografije bez izričitog odobrenja. Ako želite, pošaljite nam 2–3 originalne fotografije koje odobravate za objavu.`
    );

    if (creatorNote && creatorNote.trim()) {
      lines.push('', `Dodatna napomena: ${creatorNote.trim()}`);
    }

    lines.push(
      '',
      'Ništa neće biti objavljeno bez vaše potvrde. Dovoljan je kratak odgovor mejlom sa eventualnim izmenama.',
      '',
      'Srdačan pozdrav,',
      'IDEMO Serbia'
    );
    return lines.join('\n');
  }

  const lines = [
    `Subject: IDEMO Serbia — Draft Listing for Review (${a.legalOrBrandName})`,
    '',
    `Hello ${a.legalOrBrandName} team,`,
    '',
    'We have prepared a draft feature for the "Made in Serbia" section of IDEMO Serbia — a curated offline-first travel guide for international and local visitors (6 languages, zero commission, and all visits, orders, and payments stay directly with you).',
    '',
    '--- UNPUBLISHED DRAFT FOR YOUR REVIEW ---',
    `Product: ${ed.productName}`,
    `Associate: ${a.legalOrBrandName}`,
    `Origin: ${a.originPlace}`,
    `Lead: ${ed.editorialLead}`,
    `Editorial story: ${ed.editorialStory}`,
    `Draft partner introduction: "${ed.partnerIntroDraft}"`,
    `Practical visitor notes: ${ed.practicalVisitorNotes}`,
    `Travel & baggage note: ${item.travelGuidance.en}`,
    `Public address: ${a.publicAddress}`,
    `Opening hours: ${a.openingHours}`,
    `Advance notice: ${a.noticeWindow}`,
    `Website / contact: ${a.publicWebsite || 'Not listed'} | ${a.publicEmail || 'Not listed'} | ${a.publicPhone || 'Not listed'}`,
  ];

  if (a.belgradeSalesOrViewingPartner.name || a.belgradeSalesOrViewingPartner.notes) {
    lines.push(
      `Belgrade viewing / sales: ${[
        a.belgradeSalesOrViewingPartner.name,
        a.belgradeSalesOrViewingPartner.website,
        a.belgradeSalesOrViewingPartner.contactPerson,
        a.belgradeSalesOrViewingPartner.notes,
      ]
        .filter(Boolean)
        .join(' — ')}`
    );
  }

  lines.push(
    '',
    '--- PLEASE CONFIRM OR CORRECT BY EMAIL ---',
    ...confirmLines,
    `${confirmLines.length + 1}. Approved photos: IDEMO never publishes photos without explicit partner permission. Please attach 2–3 original photos you authorize us to use.`
  );

  if (creatorNote && creatorNote.trim()) {
    lines.push('', `Additional note: ${creatorNote.trim()}`);
  }

  lines.push(
    '',
    'Nothing will be published without your explicit confirmation. A brief email reply with any corrections is all we need.',
    '',
    'Warm regards,',
    'IDEMO Serbia'
  );
  return lines.join('\n');
}
