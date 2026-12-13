/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Recommendation } from '../types';
import type { CountryId } from '../config/countries';
import type { CuratedTimeBoxedPlan } from './timeBoxedPlanEngine';

export type MadeInSerbiaLang = 'en' | 'sr' | 'hu' | 'es' | 'de' | 'ru' | 'zh';

export type MadeInSerbiaRegionId =
  | 'all'
  | 'vojvodina'
  | 'west_serbia'
  | 'belgrade'
  | 'sumadija'
  | 'east_serbia'
  | 'south_serbia';

export type MadeInMontenegroRegionId =
  | 'all'
  | 'boka_kotor'
  | 'budva_riviera'
  | 'lovcen_cetinje'
  | 'durmitor_north'
  | 'skadar_podgorica'
  | 'ulcinj_bar';

export type MadeInCroatiaRegionId =
  | 'all'
  | 'dubrovnik_south'
  | 'split_dalmatia'
  | 'istria_rovinj'
  | 'zagreb_continental'
  | 'kvarner_opatija'
  | 'zadar_plitvice';

export type MadeInHungaryRegionId =
  | 'all'
  | 'budapest_danube'
  | 'balaton_tihany'
  | 'tokaj_northeast'
  | 'eger_bukk'
  | 'pecs_villany'
  | 'gyor_pannonhalma';

export type MadeInCountryRegionId =
  | MadeInSerbiaRegionId
  | MadeInMontenegroRegionId
  | MadeInCroatiaRegionId
  | MadeInHungaryRegionId;

export type MadeInSerbiaV1Role = 'producer' | 'retail_stockist' | 'tasting_host';

export type MadeInSerbiaVisitPolicy = 'walk_in' | 'appointment_only' | 'check_availability';

export type MadeInSerbiaOfferStatus =
  | 'published'
  | 'draft'
  | 'expired'
  | 'full'
  | 'cancelled'
  | 'suspended';

export interface MadeInSerbiaStockist {
  id: string;
  partnerId?: string;
  venueName: string;
  venueType: 'shop' | 'tasting_room' | 'restaurant' | 'cellar' | 'market';
  city: string;
  address?: string;
  /** Distinct fulfilment/retail partner when different from the producer */
  fulfilmentPartnerName: string;
  fulfilmentPartnerCode?: string;
  hours?: string;
  visitPolicy?: MadeInSerbiaVisitPolicy;
  notes?: string;
  translationOverrides?: Record<string, Record<string, string>>;
  /** ISO date YYYY-MM-DD when an editor last verified this stockist */
  lastVerifiedAt: string;
  status: MadeInSerbiaOfferStatus;
  /** Clearly marks unconfirmed preview fixtures so visitors never confuse them with confirmed suppliers */
  isPreviewFixture?: boolean;
}

export interface MadeInSerbiaTastingSession {
  id: string;
  partnerId?: string;
  productRoleId?: string;
  startsAtIso?: string;
  endsAtIso?: string;
  /** ISO calendar date YYYY-MM-DD */
  date: string;
  /** Local time in Serbia (Europe/Belgrade), HH:MM */
  localTime: string;
  timezone: string;
  venueName: string;
  venueCity: string;
  venueAddress?: string;
  hostName: string;
  /** Distinct organiser/fulfilment partner if hosted away from the producer's premises */
  fulfilmentPartnerName: string;
  fulfilmentPartnerCode?: string;
  languages: string[];
  priceDisplay?: string;
  inclusions?: string;
  inclusionsTranslations?: Partial<Record<MadeInSerbiaLang, string>>;
  /** ISO date-time string YYYY-MM-DDTHH:MM for request cutoff */
  requestDeadline?: string;
  minGuests?: number;
  maxGuests?: number;
  status: MadeInSerbiaOfferStatus;
  isPreviewFixture?: boolean;
}

export interface MadeInSerbiaDeliveryOffer {
  id: string;
  fulfilmentPartnerName: string;
  fulfilmentPartnerCode?: string;
  areaServed: string;
  whatTheySupply: string;
  leadTime: string;
  minimumOrder?: string;
  deliveryFee?: string;
  notes?: string;
  lastVerifiedAt: string;
  status: MadeInSerbiaOfferStatus;
  isPreviewFixture?: boolean;
}

export interface MadeInSerbiaTravelGuidance {
  id: string;
  kind: 'customs_prohibition' | 'airline_liquids' | 'handling';
  verifiedSource: string;
  text: Partial<Record<MadeInSerbiaLang, string>> & { en: string };
}

export interface MadeInSerbiaProducerTranslation {
  productName: string;
  originPlace: string;
  originRegionLabel: string;
  editorialLead: string;
  editorialStory: string;
  primaryLinkLabel?: string;
}

export interface MadeInSerbiaProducer {
  id: string;
  dbId?: string;
  countryId?: CountryId;
  productName: string;
  /** Named maker shown only when verified (makerVerified === true) */
  namedMaker?: string;
  makerVerified: boolean;
  /** Actual place of production (always displayed separately from stockist / venue / delivery partner) */
  originPlace: string;
  originRegionId: Exclude<MadeInCountryRegionId, 'all'>;
  originRegionLabel: string;
  editorialLead: string;
  editorialStory: string;
  heroImage: string;
  heroAlt?: string;
  /** Canonical bidirectional link list to existing & future Recommendations */
  linkedRecommendationIds: string[];
  /** Primary regional outing shown as the bottom editorial link (e.g., Explore Sremski Karlovci →) */
  primaryLinkedRecommendationId?: string;
  /** Studio opt-in flag allowing this product to surface as a capped Tier 2 regional signature */
  regionalSignature?: boolean;
  /** Approximate duration when added as an optional producer stop in Planner */
  plannerStopDurationMins?: number;
  stockists: MadeInSerbiaStockist[];
  tastingSessions: MadeInSerbiaTastingSession[];
  deliveryOffers: MadeInSerbiaDeliveryOffer[];
  travelGuidance: MadeInSerbiaTravelGuidance[];
  publicationStatus: 'published' | 'draft';
  updatedAt: string;
  translations?: Partial<Record<MadeInSerbiaLang, Partial<MadeInSerbiaProducerTranslation>>>;
}

export type ProducerPrimaryActionKind =
  | 'tasting_dates'
  | 'where_to_buy'
  | 'request_delivery'
  | 'editorial_only';

export type ProducerPlannerState =
  | 'saved_idea'
  | 'requested'
  | 'alternative_proposed'
  | 'confirmed'
  | 'declined'
  | 'cancelled';

export interface SavedProducerPlanItem {
  id: string;
  producerId: string;
  producerName: string;
  originDisplay: string;
  heroImage: string;
  kind: 'idea' | 'tasting' | 'delivery';
  state: ProducerPlannerState;
  savedAt: string;
  /** Linked recommendation ID used to route through the existing Concierge flow */
  linkedRecommendationId?: string;
  sessionId?: string;
  deliveryOfferId?: string;
  fulfilmentPartnerName?: string;
  /** Confirmed or requested details */
  agreedDate?: string;
  agreedLocalTime?: string;
  agreedVenue?: string;
  partySize?: number;
  inquiryReferenceCode?: string;
  inquiryLocalQueueId?: string;
  notes?: string;
}

export interface ProducerEnquiryDraftPayload {
  producerId: string;
  producerName: string;
  originDisplay: string;
  kind: 'tasting' | 'delivery';
  linkedRecommendationId?: string;
  fulfilmentPartnerName: string;
  fulfilmentPartnerCode?: string;
  preferredDate: string;
  preferredTime: string;
  venue?: string;
  partySize: number;
  visitorName: string;
  visitorEmail?: string;
  visitorPhone?: string;
  personalNote?: string;
  sessionId?: string;
  deliveryOfferId?: string;
  clientRequestId?: string;
  replyDeadlineIso?: string;
  structuredNotes: string;
}

export interface MadeInSerbiaCopy {
  categoryTitle: string;
  backToExplore: string;
  backToMadeInSerbia: string;
  acrossSerbia: string;
  regionSheetTitle: string;
  regions: Record<string, string>;
  seeTastingDates: string;
  whereToTasteOrBuy: string;
  requestDelivery: string;
  saveToPlanner: string;
  savedInPlanner: string;
  exploreOutingPrefix: string;
  madeInLabel: string;
  makerLabel: string;
  hostedByLabel: string;
  soldByLabel: string;
  deliveredByLabel: string;
  checkedOnLabel: string;
  previewFixtureBadge: string;
  previewFixtureNote: string;
  noConfirmedOffersNote: string;
  tastingDatesTitle: string;
  tastingDatesSubtitle: string;
  chooseSession: string;
  requestPlaces: string;
  sendDeliveryEnquiry: string;
  partySizeLabel: string;
  preferredNameLabel: string;
  preferredDateLabel: string;
  contactOptionalLabel: string;
  personalNoteLabel: string;
  requestDeadlineLabel: string;
  groupSizeLabel: string;
  languageLabel: string;
  inclusionsLabel: string;
  areaServedLabel: string;
  leadTimeLabel: string;
  minOrderLabel: string;
  deliveryFeeLabel: string;
  directTermsNotice: string;
  offlineEnquiryNotice: string;
  offlineReadableBadge: string;
  expiredSessionsNotice: string;
  sessionExpiredLabel: string;
  travelGuidanceHeading: string;
  relatedProducersHeading: string;
  relatedProducersSubtitle: string;
  regionalTakeHomeHeading: string;
  regionalTakeHomeSubtitle: string;
  relatedOutingsHeading: string;
  plannerOptionalStopPrefix: string;
  plannerAddStop: string;
  plannerStopAdded: string;
  plannerStateSaved: string;
  plannerStateRequested: string;
  plannerStateAlternative: string;
  plannerStateConfirmed: string;
  plannerSectionHeading: string;
  plannerRemove: string;
  enquirySentTitle: string;
  enquirySentSubtitle: string;
  viewInPlanner: string;
  emptyRegionNotice: string;
  showAllRegions: string;
  closeLabel: string;
  cancelLabel: string;
}

export const MADE_IN_SERBIA_COPY: Record<MadeInSerbiaLang, MadeInSerbiaCopy> = {
  en: {
    categoryTitle: 'Made in Serbia',
    backToExplore: 'Explore',
    backToMadeInSerbia: 'Made in Serbia',
    acrossSerbia: 'Across Serbia',
    regionSheetTitle: 'Filter by region',
    regions: {
      all: 'Across Serbia',
      vojvodina: 'Vojvodina',
      west_serbia: 'Zlatibor & West Serbia',
      belgrade: 'Belgrade',
      sumadija: 'Šumadija & Central Serbia',
      east_serbia: 'East Serbia',
      south_serbia: 'South Serbia',
    },
    seeTastingDates: 'See tasting dates',
    whereToTasteOrBuy: 'Where to taste or buy',
    requestDelivery: 'Request delivery',
    saveToPlanner: 'Save to Planner',
    savedInPlanner: 'Saved in Planner',
    exploreOutingPrefix: 'Explore',
    madeInLabel: 'Made in',
    makerLabel: 'Producer',
    hostedByLabel: 'Hosted by',
    soldByLabel: 'Stockist / venue',
    deliveredByLabel: 'Delivered by',
    checkedOnLabel: 'Checked',
    previewFixtureBadge: 'Preview fixture · confirmation pending',
    previewFixtureNote:
      'Shown as an editorial preview while final supplier terms are confirmed in IDEMO Studio.',
    noConfirmedOffersNote:
      'Verified tastings and stockists appear here once confirmed directly with local producers.',
    tastingDatesTitle: 'Tasting dates',
    tastingDatesSubtitle:
      'Choose a prearranged session to send your party size directly to the host.',
    chooseSession: 'Select session',
    requestPlaces: 'Request places',
    sendDeliveryEnquiry: 'Send delivery enquiry',
    partySizeLabel: 'Party size',
    preferredNameLabel: 'Preferred name',
    preferredDateLabel: 'Preferred date',
    contactOptionalLabel: 'Email or phone (shared only on mutual confirmation)',
    personalNoteLabel: 'Note for the host or partner (optional)',
    requestDeadlineLabel: 'Request by',
    groupSizeLabel: 'Group size',
    languageLabel: 'Language',
    inclusionsLabel: 'Includes',
    areaServedLabel: 'Area served',
    leadTimeLabel: 'Lead time',
    minOrderLabel: 'Minimum order',
    deliveryFeeLabel: 'Delivery fee',
    directTermsNotice:
      'Price, stock, and payment are agreed directly with the partner. IDEMO takes no commission.',
    offlineEnquiryNotice:
      'You appear to be offline. Editorial details remain readable offline, while sending a live request requires a connection.',
    offlineReadableBadge: 'Available offline',
    expiredSessionsNotice: 'Past tasting dates have ended and are hidden from booking.',
    sessionExpiredLabel: 'Session ended',
    travelGuidanceHeading: 'Travel & baggage note',
    relatedProducersHeading: 'Made in Serbia · Regional craft',
    relatedProducersSubtitle: 'Local products linked to this destination',
    regionalTakeHomeHeading: 'Worth bringing home from this region',
    regionalTakeHomeSubtitle: 'A signature Serbian craft from this area to look for on your trip',
    relatedOutingsHeading: 'Linked regional outings',
    plannerOptionalStopPrefix: 'Optional Made in Serbia stop',
    plannerAddStop: 'Add stop',
    plannerStopAdded: 'Added to Planner',
    plannerStateSaved: 'Saved idea',
    plannerStateRequested: 'Tasting request sent',
    plannerStateAlternative: 'Alternative proposed',
    plannerStateConfirmed: 'Confirmed session',
    plannerSectionHeading: 'Made in Serbia stops & requests',
    plannerRemove: 'Remove',
    enquirySentTitle: 'Request sent via Concierge',
    enquirySentSubtitle:
      'Your request is now tracked in Planner. The host will respond with confirmation or an alternative.',
    viewInPlanner: 'Open in Planner',
    emptyRegionNotice: 'No published producers in this region yet.',
    showAllRegions: 'Show across Serbia',
    closeLabel: 'Close',
    cancelLabel: 'Cancel',
  },
  sr: {
    categoryTitle: 'Stvoreno u Srbiji',
    backToExplore: 'Istraži',
    backToMadeInSerbia: 'Stvoreno u Srbiji',
    acrossSerbia: 'Širom Srbije',
    regionSheetTitle: 'Izaberi region',
    regions: {
      all: 'Širom Srbije',
      vojvodina: 'Vojvodina',
      west_serbia: 'Zlatibor i Zapadna Srbija',
      belgrade: 'Beograd',
      sumadija: 'Šumadija i Centralna Srbija',
      east_serbia: 'Istočna Srbija',
      south_serbia: 'Južna Srbija',
    },
    seeTastingDates: 'Pogledaj termine degustacija',
    whereToTasteOrBuy: 'Gde probati ili kupiti',
    requestDelivery: 'Zatraži dostavu',
    saveToPlanner: 'Sačuvaj u Planer',
    savedInPlanner: 'Sačuvano u Planeru',
    exploreOutingPrefix: 'Istraži',
    madeInLabel: 'Proizvedeno u',
    makerLabel: 'Proizvođač',
    hostedByLabel: 'Domaćin',
    soldByLabel: 'Prodajno mesto / degustacija',
    deliveredByLabel: 'Dostavlja partner',
    checkedOnLabel: 'Provereno',
    previewFixtureBadge: 'Urednički prikaz · čeka potvrdu',
    previewFixtureNote:
      'Prikazano kao urednički pregled dok se konačni uslovi ne potvrde u IDEMO Studiju.',
    noConfirmedOffersNote:
      'Proverene degustacije i prodajna mesta pojavljuju se nakon direktne potvrde sa proizvođačima.',
    tastingDatesTitle: 'Termini degustacija',
    tastingDatesSubtitle:
      'Izaberite zakazani termin i pošaljite broj gostiju direktno domaćinu.',
    chooseSession: 'Izaberi termin',
    requestPlaces: 'Zatraži mesta',
    sendDeliveryEnquiry: 'Pošalji upit za dostavu',
    partySizeLabel: 'Broj gostiju',
    preferredNameLabel: 'Ime za kontakt',
    preferredDateLabel: 'Željeni datum',
    contactOptionalLabel: 'Imejl ili telefon (deli se tek nakon obostrane potvrde)',
    personalNoteLabel: 'Poruka za domaćina ili partnera (opciono)',
    requestDeadlineLabel: 'Prijava do',
    groupSizeLabel: 'Veličina grupe',
    languageLabel: 'Jezik',
    inclusionsLabel: 'Uključuje',
    areaServedLabel: 'Područje dostave',
    leadTimeLabel: 'Rok najave',
    minOrderLabel: 'Minimalna porudžbina',
    deliveryFeeLabel: 'Cena dostave',
    directTermsNotice:
      'Cenu, dostupnost i plaćanje dogovarate direktno sa partnerom. IDEMO ne uzima proviziju.',
    offlineEnquiryNotice:
      'Trenutno ste van mreže. Priče o proizvodima su dostupne oflajn, dok slanje upita zahteva internet.',
    offlineReadableBadge: 'Dostupno oflajn',
    expiredSessionsNotice: 'Prošli termini degustacija su završeni i skriveni.',
    sessionExpiredLabel: 'Termin završen',
    travelGuidanceHeading: 'Napomena za putovanje i prtljag',
    relatedProducersHeading: 'Stvoreno u Srbiji · Regionalno poreklo',
    relatedProducersSubtitle: 'Lokalni proizvodi povezani sa ovom destinacijom',
    regionalTakeHomeHeading: 'Šta poneti iz ovog kraja',
    regionalTakeHomeSubtitle: 'Prepoznatljiv proizvod ovog regiona koji vredi potražiti na putovanju',
    relatedOutingsHeading: 'Povezani izleti u regionu',
    plannerOptionalStopPrefix: 'Opciona stanica · Stvoreno u Srbiji',
    plannerAddStop: 'Dodaj stanicu',
    plannerStopAdded: 'Dodato u Planer',
    plannerStateSaved: 'Sačuvana ideja',
    plannerStateRequested: 'Upit za degustaciju poslat',
    plannerStateAlternative: 'Predložena alternativa',
    plannerStateConfirmed: 'Potvrđen termin',
    plannerSectionHeading: 'Stvoreno u Srbiji · stanice i upiti',
    plannerRemove: 'Ukloni',
    enquirySentTitle: 'Upit je poslat',
    enquirySentSubtitle:
      'Vaš upit se sada prati u Planeru. Domaćin će odgovoriti potvrdom ili alternativnim predlogom.',
    viewInPlanner: 'Otvori u Planeru',
    emptyRegionNotice: 'U ovom regionu još nema objavljenih proizvođača.',
    showAllRegions: 'Prikaži celu Srbiju',
    closeLabel: 'Zatvori',
    cancelLabel: 'Otkaži',
  },
  es: {
    categoryTitle: 'Hecho en Serbia',
    backToExplore: 'Explorar',
    backToMadeInSerbia: 'Hecho en Serbia',
    acrossSerbia: 'En toda Serbia',
    regionSheetTitle: 'Filtrar por región',
    regions: {
      all: 'En toda Serbia',
      vojvodina: 'Vojvodina',
      west_serbia: 'Zlatibor y Serbia Occidental',
      belgrade: 'Belgrado',
      sumadija: 'Šumadija y Serbia Central',
      east_serbia: 'Serbia Oriental',
      south_serbia: 'Serbia del Sur',
    },
    seeTastingDates: 'Ver fechas de cata',
    whereToTasteOrBuy: 'Dónde probar o comprar',
    requestDelivery: 'Solicitar entrega',
    saveToPlanner: 'Guardar en Planificador',
    savedInPlanner: 'Guardado en Planificador',
    exploreOutingPrefix: 'Explorar',
    madeInLabel: 'Elaborado en',
    makerLabel: 'Productor',
    hostedByLabel: 'Organizado por',
    soldByLabel: 'Tienda / espacio',
    deliveredByLabel: 'Entregado por',
    checkedOnLabel: 'Verificado',
    previewFixtureBadge: 'Vista previa · confirmación pendiente',
    previewFixtureNote:
      'Mostrado como vista previa editorial mientras se confirman las condiciones en IDEMO Studio.',
    noConfirmedOffersNote:
      'Las catas y puntos de venta verificados aparecen aquí cuando los productores los confirman.',
    tastingDatesTitle: 'Fechas de cata',
    tastingDatesSubtitle:
      'Elija una sesión programada para enviar su número de asistentes al anfitrión.',
    chooseSession: 'Elegir sesión',
    requestPlaces: 'Solicitar plazas',
    sendDeliveryEnquiry: 'Enviar consulta de entrega',
    partySizeLabel: 'Personas',
    preferredNameLabel: 'Nombre',
    preferredDateLabel: 'Fecha preferida',
    contactOptionalLabel: 'Correo o teléfono (solo tras confirmación mutua)',
    personalNoteLabel: 'Nota para el anfitrión o socio (opcional)',
    requestDeadlineLabel: 'Solicitar antes de',
    groupSizeLabel: 'Tamaño del grupo',
    languageLabel: 'Idioma',
    inclusionsLabel: 'Incluye',
    areaServedLabel: 'Zona de entrega',
    leadTimeLabel: 'Plazo previo',
    minOrderLabel: 'Pedido mínimo',
    deliveryFeeLabel: 'Tarifa de entrega',
    directTermsNotice:
      'Precio, disponibilidad y pago se acuerdan directamente con el socio. IDEMO no cobra comisión.',
    offlineEnquiryNotice:
      'Sin conexión. El contenido editorial sigue disponible sin conexión; enviar solicitudes requiere red.',
    offlineReadableBadge: 'Legible sin conexión',
    expiredSessionsNotice: 'Las fechas pasadas han finalizado y no admiten reservas.',
    sessionExpiredLabel: 'Sesión finalizada',
    travelGuidanceHeading: 'Nota de viaje y equipaje',
    relatedProducersHeading: 'Hecho en Serbia · Origen regional',
    relatedProducersSubtitle: 'Productos locales vinculados a este destino',
    regionalTakeHomeHeading: 'Qué llevar a casa de esta región',
    regionalTakeHomeSubtitle: 'Un producto artesanal característico de esta zona para descubrir en tu viaje',
    relatedOutingsHeading: 'Salidas regionales vinculadas',
    plannerOptionalStopPrefix: 'Parada opcional · Hecho en Serbia',
    plannerAddStop: 'Añadir parada',
    plannerStopAdded: 'Añadido al Planificador',
    plannerStateSaved: 'Idea guardada',
    plannerStateRequested: 'Solicitud enviada',
    plannerStateAlternative: 'Alternativa propuesta',
    plannerStateConfirmed: 'Sesión confirmada',
    plannerSectionHeading: 'Paradas y solicitudes · Hecho en Serbia',
    plannerRemove: 'Quitar',
    enquirySentTitle: 'Solicitud enviada',
    enquirySentSubtitle:
      'Su solicitud figura ahora en el Planificador. El anfitrión responderá con confirmación o alternativa.',
    viewInPlanner: 'Ver en Planificador',
    emptyRegionNotice: 'Aún no hay productores publicados en esta región.',
    showAllRegions: 'Ver toda Serbia',
    closeLabel: 'Cerrar',
    cancelLabel: 'Cancelar',
  },
  de: {
    categoryTitle: 'Made in Serbia',
    backToExplore: 'Entdecken',
    backToMadeInSerbia: 'Made in Serbia',
    acrossSerbia: 'Ganz Serbien',
    regionSheetTitle: 'Nach Region filtern',
    regions: {
      all: 'Ganz Serbien',
      vojvodina: 'Vojvodina',
      west_serbia: 'Zlatibor & Westserbien',
      belgrade: 'Belgrad',
      sumadija: 'Šumadija & Zentralserbien',
      east_serbia: 'Ostserbien',
      south_serbia: 'Südserbien',
    },
    seeTastingDates: 'Verkostungstermine ansehen',
    whereToTasteOrBuy: 'Wo probieren oder kaufen',
    requestDelivery: 'Lieferung anfragen',
    saveToPlanner: 'Im Planer speichern',
    savedInPlanner: 'Im Planer gespeichert',
    exploreOutingPrefix: 'Entdecken:',
    madeInLabel: 'Hergestellt in',
    makerLabel: 'Erzeuger',
    hostedByLabel: 'Gastgeber',
    soldByLabel: 'Verkauf / Verkostung',
    deliveredByLabel: 'Geliefert von',
    checkedOnLabel: 'Geprüft am',
    previewFixtureBadge: 'Vorschau · Bestätigung ausstehend',
    previewFixtureNote:
      'Redaktionelle Vorschau, bis die endgültigen Partnerangaben im IDEMO Studio bestätigt sind.',
    noConfirmedOffersNote:
      'Geprüfte Termine und Bezugsquellen erscheinen hier nach direkter Bestätigung durch die Erzeuger.',
    tastingDatesTitle: 'Verkostungstermine',
    tastingDatesSubtitle:
      'Wählen Sie einen festen Termin und senden Sie Ihre Gruppengröße direkt an den Gastgeber.',
    chooseSession: 'Termin wählen',
    requestPlaces: 'Plätze anfragen',
    sendDeliveryEnquiry: 'Lieferanfrage senden',
    partySizeLabel: 'Personenzahl',
    preferredNameLabel: 'Name',
    preferredDateLabel: 'Wunschdatum',
    contactOptionalLabel: 'E-Mail oder Telefon (erst nach beiderseitiger Bestätigung geteilt)',
    personalNoteLabel: 'Hinweis für Gastgeber oder Partner (optional)',
    requestDeadlineLabel: 'Anfrage bis',
    groupSizeLabel: 'Gruppengröße',
    languageLabel: 'Sprache',
    inclusionsLabel: 'Enthält',
    areaServedLabel: 'Liefergebiet',
    leadTimeLabel: 'Vorlaufzeit',
    minOrderLabel: 'Mindestbestellwert',
    deliveryFeeLabel: 'Liefergebühr',
    directTermsNotice:
      'Preis, Verfügbarkeit und Zahlung werden direkt mit dem Partner vereinbart. IDEMO erhebt keine Provision.',
    offlineEnquiryNotice:
      'Sie sind offline. Redaktionelle Inhalte bleiben offline lesbar; Live-Anfragen erfordern eine Verbindung.',
    offlineReadableBadge: 'Offline lesbar',
    expiredSessionsNotice: 'Vergangene Termine sind abgelaufen und nicht mehr buchbar.',
    sessionExpiredLabel: 'Termin beendet',
    travelGuidanceHeading: 'Reise- & Gepäckhinweis',
    relatedProducersHeading: 'Made in Serbia · Regionales Handwerk',
    relatedProducersSubtitle: 'Regionale Erzeugnisse passend zu diesem Ziel',
    regionalTakeHomeHeading: 'Mitbringsel aus dieser Region',
    regionalTakeHomeSubtitle: 'Ein typisches Handwerks- oder Genussprodukt aus dieser Gegend',
    relatedOutingsHeading: 'Verknüpfte Ausflüge in der Region',
    plannerOptionalStopPrefix: 'Optionaler Halt · Made in Serbia',
    plannerAddStop: 'Halt hinzufügen',
    plannerStopAdded: 'Im Planer ergänzt',
    plannerStateSaved: 'Gespeicherte Idee',
    plannerStateRequested: 'Anfrage gesendet',
    plannerStateAlternative: 'Alternative vorgeschlagen',
    plannerStateConfirmed: 'Bestätigter Termin',
    plannerSectionHeading: 'Made in Serbia · Halte & Anfragen',
    plannerRemove: 'Entfernen',
    enquirySentTitle: 'Anfrage gesendet',
    enquirySentSubtitle:
      'Ihre Anfrage wird im Planer verfolgt. Der Gastgeber antwortet mit Bestätigung oder Alternative.',
    viewInPlanner: 'Im Planer öffnen',
    emptyRegionNotice: 'In dieser Region sind noch keine Erzeuger veröffentlicht.',
    showAllRegions: 'Ganz Serbien anzeigen',
    closeLabel: 'Schließen',
    cancelLabel: 'Abbrechen',
  },
  ru: {
    categoryTitle: 'Сделано в Сербии',
    backToExplore: 'Обзор',
    backToMadeInSerbia: 'Сделано в Сербии',
    acrossSerbia: 'По всей Сербии',
    regionSheetTitle: 'Фильтр по региону',
    regions: {
      all: 'По всей Сербии',
      vojvodina: 'Воеводина',
      west_serbia: 'Златибор и Западная Сербия',
      belgrade: 'Белград',
      sumadija: 'Шумадия и Центральная Сербия',
      east_serbia: 'Восточная Сербия',
      south_serbia: 'Южная Сербия',
    },
    seeTastingDates: 'Даты дегустаций',
    whereToTasteOrBuy: 'Где попробовать или купить',
    requestDelivery: 'Запросить доставку',
    saveToPlanner: 'Сохранить в Планировщик',
    savedInPlanner: 'Сохранено в Планировщике',
    exploreOutingPrefix: 'Открыть',
    madeInLabel: 'Произведено в',
    makerLabel: 'Производитель',
    hostedByLabel: 'Организатор',
    soldByLabel: 'Место продажи / дегустации',
    deliveredByLabel: 'Доставка партнёром',
    checkedOnLabel: 'Проверено',
    previewFixtureBadge: 'Предпросмотр · ожидает подтверждения',
    previewFixtureNote:
      'Редакционный предпросмотр до подтверждения финальных условий в IDEMO Studio.',
    noConfirmedOffersNote:
      'Проверенные дегустации и точки продаж появляются после прямого подтверждения производителем.',
    tastingDatesTitle: 'Даты дегустаций',
    tastingDatesSubtitle:
      'Выберите запланированный сеанс и отправьте количество гостей напрямую организатору.',
    chooseSession: 'Выбрать сеанс',
    requestPlaces: 'Запросить места',
    sendDeliveryEnquiry: 'Отправить запрос на доставку',
    partySizeLabel: 'Количество гостей',
    preferredNameLabel: 'Имя',
    preferredDateLabel: 'Желаемая дата',
    contactOptionalLabel: 'Email или телефон (передаётся только после взаимного подтверждения)',
    personalNoteLabel: 'Комментарий организатору или партнёру (необязательно)',
    requestDeadlineLabel: 'Запрос до',
    groupSizeLabel: 'Размер группы',
    languageLabel: 'Язык',
    inclusionsLabel: 'Включает',
    areaServedLabel: 'Зона доставки',
    leadTimeLabel: 'Срок предзаказа',
    minOrderLabel: 'Минимальный заказ',
    deliveryFeeLabel: 'Стоимость доставки',
    directTermsNotice:
      'Цена, наличие и оплата согласуются напрямую с партнёром. IDEMO не берёт комиссию.',
    offlineEnquiryNotice:
      'Вы не в сети. Редакционные материалы доступны офлайн, но для отправки запроса нужна сеть.',
    offlineReadableBadge: 'Доступно офлайн',
    expiredSessionsNotice: 'Прошедшие даты дегустаций завершены и скрыты.',
    sessionExpiredLabel: 'Сеанс завершён',
    travelGuidanceHeading: 'Памятка по багажу и таможне',
    relatedProducersHeading: 'Сделано в Сербии · Региональное ремесло',
    relatedProducersSubtitle: 'Местные продукты, связанные с этим направлением',
    regionalTakeHomeHeading: 'Что привезти из этого региона',
    regionalTakeHomeSubtitle: 'Характерный местный продукт этого края, который стоит найти в поездке',
    relatedOutingsHeading: 'Связанные маршруты в регионе',
    plannerOptionalStopPrefix: 'Доп. остановка · Сделано в Сербии',
    plannerAddStop: 'Добавить',
    plannerStopAdded: 'Добавлено в Планировщик',
    plannerStateSaved: 'Сохранённая идея',
    plannerStateRequested: 'Запрос отправлен',
    plannerStateAlternative: 'Предложена альтернатива',
    plannerStateConfirmed: 'Сеанс подтверждён',
    plannerSectionHeading: 'Остановки и запросы · Сделано в Сербии',
    plannerRemove: 'Удалить',
    enquirySentTitle: 'Запрос отправлен',
    enquirySentSubtitle:
      'Запрос отображается в Планировщике. Организатор ответит подтверждением или альтернативой.',
    viewInPlanner: 'Открыть в Планировщике',
    emptyRegionNotice: 'В этом регионе пока нет опубликованных производителей.',
    showAllRegions: 'Показать всю Сербию',
    closeLabel: 'Закрыть',
    cancelLabel: 'Отмена',
  },
  zh: {
    categoryTitle: '塞尔维亚匠造',
    backToExplore: '探索',
    backToMadeInSerbia: '塞尔维亚匠造',
    acrossSerbia: '塞尔维亚全境',
    regionSheetTitle: '按地区筛选',
    regions: {
      all: '塞尔维亚全境',
      vojvodina: '伏伊伏丁那',
      west_serbia: '兹拉蒂博尔与塞尔维亚西部',
      belgrade: '贝尔格莱德',
      sumadija: '舒马迪亚与中部',
      east_serbia: '塞尔维亚东部',
      south_serbia: '塞尔维亚南部',
    },
    seeTastingDates: '查看品鉴日期',
    whereToTasteOrBuy: '品鉴与购买地点',
    requestDelivery: '咨询配送',
    saveToPlanner: '保存到行程',
    savedInPlanner: '已存入行程',
    exploreOutingPrefix: '探索',
    madeInLabel: '产地',
    makerLabel: '匠人 / 酒庄',
    hostedByLabel: '主办方',
    soldByLabel: '售卖 / 品鉴场所',
    deliveredByLabel: '配送合作方',
    checkedOnLabel: '核验日期',
    previewFixtureBadge: '编辑预览 · 待合作方确认',
    previewFixtureNote: '此为编辑预览条目，待合作方在 IDEMO Studio 确认最终条款。',
    noConfirmedOffersNote: '经核实的品鉴日期与售卖点将在与当地生产者直接确认后显示。',
    tastingDatesTitle: '品鉴日期',
    tastingDatesSubtitle: '选择已排期的场次，并直接向主办方提交人数预约。',
    chooseSession: '选择场次',
    requestPlaces: '申请席位',
    sendDeliveryEnquiry: '发送配送咨询',
    partySizeLabel: '同行人数',
    preferredNameLabel: '称呼',
    preferredDateLabel: '期望日期',
    contactOptionalLabel: '邮箱或电话（仅在双方确认后共享）',
    personalNoteLabel: '给主办方或合作方的备注（选填）',
    requestDeadlineLabel: '截止申请',
    groupSizeLabel: '团队人数',
    languageLabel: '语言',
    inclusionsLabel: '包含内容',
    areaServedLabel: '配送范围',
    leadTimeLabel: '提前预约时间',
    minOrderLabel: '最低起订量',
    deliveryFeeLabel: '配送费',
    directTermsNotice: '价格、库存与付款均直接与合作方商定。IDEMO 不收取任何佣金。',
    offlineEnquiryNotice: '当前处于离线状态。编辑内容可离线阅读，发送实时预约需要网络连接。',
    offlineReadableBadge: '支持离线阅读',
    expiredSessionsNotice: '已过期的品鉴日期已自动隐藏。',
    sessionExpiredLabel: '场次已结束',
    travelGuidanceHeading: '出行与行李提示',
    relatedProducersHeading: '塞尔维亚匠造 · 地域风物',
    relatedProducersSubtitle: '与该目的地相关的本地匠造风物',
    regionalTakeHomeHeading: '本地区值得带回家的风物',
    regionalTakeHomeSubtitle: '旅途中值得留意的本地区代表性手作与风味',
    relatedOutingsHeading: '关联地区行程',
    plannerOptionalStopPrefix: '可选风物停留点',
    plannerAddStop: '加入行程',
    plannerStopAdded: '已加入行程',
    plannerStateSaved: '已保存灵感',
    plannerStateRequested: '已发送品鉴申请',
    plannerStateAlternative: '合作方已提议备选',
    plannerStateConfirmed: '已双方确认场次',
    plannerSectionHeading: '塞尔维亚匠造停留与预约',
    plannerRemove: '移除',
    enquirySentTitle: '已发送预约请求',
    enquirySentSubtitle: '您的请求已同步至行程规划页，主办方将回复确认或替代方案。',
    viewInPlanner: '前往行程查看',
    emptyRegionNotice: '该地区暂未发布匠造条目。',
    showAllRegions: '查看塞尔维亚全境',
    closeLabel: '关闭',
    cancelLabel: '取消',
  },
  hu: {
    categoryTitle: 'Magyarországon készült',
    backToExplore: 'Felfedezés',
    backToMadeInSerbia: 'Magyarországon készült',
    acrossSerbia: 'Egész Magyarországon',
    regionSheetTitle: 'Szűrés régió szerint',
    regions: {
      all: 'Egész Magyarországon',
      vojvodina: 'Vajdaság',
      west_serbia: 'Zlatibor és Nyugat-Szerbia',
      belgrade: 'Belgrád',
      sumadija: 'Šumadija és Közép-Szerbia',
      east_serbia: 'Kelet-Szerbia',
      south_serbia: 'Dél-Szerbia',
    },
    seeTastingDates: 'Kóstoló időpontok megtekintése',
    whereToTasteOrBuy: 'Hol kóstolható vagy vásárolható',
    requestDelivery: 'Kiszállítás kérése',
    saveToPlanner: 'Mentés a Tervezőbe',
    savedInPlanner: 'Elmentve a Tervezőbe',
    exploreOutingPrefix: 'Felfedezés:',
    madeInLabel: 'Készült:',
    makerLabel: 'Termelő / Készítő',
    hostedByLabel: 'Házigazda',
    soldByLabel: 'Üzlet / kóstolóhely',
    deliveredByLabel: 'Kiszállító partner',
    checkedOnLabel: 'Ellenőrizve',
    previewFixtureBadge: 'Szerkesztői előnézet · megerősítés folyamatban',
    previewFixtureNote:
      'Szerkesztői előnézetként jelenik meg, amíg a végső partneri feltételek megerősítésre nem kerülnek az IDEMO Studióban.',
    noConfirmedOffersNote:
      'A hitelesített kóstolók és üzletek közvetlen termelői visszaigazolás után jelennek meg itt.',
    tastingDatesTitle: 'Kóstoló időpontok',
    tastingDatesSubtitle:
      'Válasszon meghirdetett időpontot, és küldje el a létszámot közvetlenül a házigazdának.',
    chooseSession: 'Időpont választása',
    requestPlaces: 'Helyek igénylése',
    sendDeliveryEnquiry: 'Kiszállítási érdeklődés küldése',
    partySizeLabel: 'Létszám',
    preferredNameLabel: 'Megszólítás / név',
    preferredDateLabel: 'Kívánt dátum',
    contactOptionalLabel: 'E-mail vagy telefon (csak kölcsönös megerősítés után osztjuk meg)',
    personalNoteLabel: 'Üzenet a házigazdának vagy partnernek (opcionális)',
    requestDeadlineLabel: 'Jelentkezési határidő',
    groupSizeLabel: 'Csoportlétszám',
    languageLabel: 'Nyelv',
    inclusionsLabel: 'Tartalmazza',
    areaServedLabel: 'Kiszállítási terület',
    leadTimeLabel: 'Előzetes átfutási idő',
    minOrderLabel: 'Minimum rendelés',
    deliveryFeeLabel: 'Kiszállítási díj',
    directTermsNotice:
      'Az árat, készletet és fizetést közvetlenül a partnerrel egyezteti. Az IDEMO nem számít fel jutalékot.',
    offlineEnquiryNotice:
      'Úgy tűnik, offline állapotban van. A szerkesztői tartalom offline is olvasható, de élő kérés küldéséhez internetkapcsolat szükséges.',
    offlineReadableBadge: 'Offline is olvasható',
    expiredSessionsNotice: 'A múltbeli kóstoló időpontok lejártak és rejtve vannak.',
    sessionExpiredLabel: 'Időpont lejárt',
    travelGuidanceHeading: 'Utazási és poggyász-tanács',
    relatedProducersHeading: 'Magyarországon készült · Regionális kézművesség',
    relatedProducersSubtitle: 'Ehhez az úti célhoz kapcsolódó helyi termékek',
    regionalTakeHomeHeading: 'Mit érdemes hazavinni ebből a régióból',
    regionalTakeHomeSubtitle: 'A térség jellegzetes magyar terméke, amelyet érdemes felkutatni az út során',
    relatedOutingsHeading: 'Kapcsolódó regionális kirándulások',
    plannerOptionalStopPrefix: 'Opcionális megálló · Magyarországon készült',
    plannerAddStop: 'Megálló hozzáadása',
    plannerStopAdded: 'Hozzáadva a Tervezőhöz',
    plannerStateSaved: 'Mentett ötlet',
    plannerStateRequested: 'Kóstolókérés elküldve',
    plannerStateAlternative: 'Alternatíva javasolva',
    plannerStateConfirmed: 'Megerősített időpont',
    plannerSectionHeading: 'Magyarországon készült · megállók és kérések',
    plannerRemove: 'Eltávolítás',
    enquirySentTitle: 'Kérés elküldve a Concierge-en keresztül',
    enquirySentSubtitle:
      'Kérését mostantól a Tervezőben követheti. A házigazda megerősítéssel vagy alternatívával válaszol.',
    viewInPlanner: 'Megnyitás a Tervezőben',
    emptyRegionNotice: 'Ebben a régióban még nincs közzétett termelő.',
    showAllRegions: 'Egész Magyarország megjelenítése',
    closeLabel: 'Bezárás',
    cancelLabel: 'Mégse',
  },
};

export const MADE_IN_MONTENEGRO_COPY: Record<MadeInSerbiaLang, MadeInSerbiaCopy> = {
  en: {
    ...MADE_IN_SERBIA_COPY.en,
    categoryTitle: 'Made in Montenegro',
    backToMadeInSerbia: 'Made in Montenegro',
    acrossSerbia: 'Across Montenegro',
    regions: {
      all: 'Across Montenegro',
      boka_kotor: 'Boka Bay & Kotor',
      budva_riviera: 'Budva & Coastal Riviera',
      lovcen_cetinje: 'Lovćen & Cetinje',
      durmitor_north: 'Durmitor & Tara North',
      skadar_podgorica: 'Skadar Lake & Podgorica',
      ulcinj_bar: 'Ulcinj & Bar Coast',
    },
    relatedProducersHeading: 'Made in Montenegro · Regional craft',
    regionalTakeHomeSubtitle: 'A signature Montenegrin craft from this area to look for on your trip',
    plannerOptionalStopPrefix: 'Optional Made in Montenegro stop',
    plannerSectionHeading: 'Made in Montenegro stops & requests',
    showAllRegions: 'Show across Montenegro',
  },
  sr: {
    ...MADE_IN_SERBIA_COPY.sr,
    categoryTitle: 'Stvoreno u Crnoj Gori',
    backToMadeInSerbia: 'Stvoreno u Crnoj Gori',
    acrossSerbia: 'Širom Crne Gore',
    regions: {
      all: 'Širom Crne Gore',
      boka_kotor: 'Boka Kotorska i Kotor',
      budva_riviera: 'Budva i primorska rivijera',
      lovcen_cetinje: 'Lovćen i Cetinje',
      durmitor_north: 'Durmitor i sjever Tare',
      skadar_podgorica: 'Skadarsko jezero i Podgorica',
      ulcinj_bar: 'Ulcinjska i barska obala',
    },
    relatedProducersHeading: 'Stvoreno u Crnoj Gori · Regionalno porijeklo',
    regionalTakeHomeSubtitle: 'Prepoznatljiv crnogorski proizvod ovog kraja koji vrijedi potražiti na putovanju',
    plannerOptionalStopPrefix: 'Opciona stanica · Stvoreno u Crnoj Gori',
    plannerSectionHeading: 'Stvoreno u Crnoj Gori · stanice i upiti',
    showAllRegions: 'Prikaži cijelu Crnu Goru',
  },
  es: {
    ...MADE_IN_SERBIA_COPY.es,
    categoryTitle: 'Hecho en Montenegro',
    backToMadeInSerbia: 'Hecho en Montenegro',
    acrossSerbia: 'En todo Montenegro',
    regions: {
      all: 'En todo Montenegro',
      boka_kotor: 'Bahía de Boka y Kotor',
      budva_riviera: 'Budva y Riviera Costera',
      lovcen_cetinje: 'Lovćen y Cetinje',
      durmitor_north: 'Durmitor y Norte del Tara',
      skadar_podgorica: 'Lago Skadar y Podgorica',
      ulcinj_bar: 'Costa de Ulcinj y Bar',
    },
    relatedProducersHeading: 'Hecho en Montenegro · Origen regional',
    regionalTakeHomeSubtitle: 'Un producto artesanal característico de esta zona de Montenegro',
    plannerOptionalStopPrefix: 'Parada opcional · Hecho en Montenegro',
    plannerSectionHeading: 'Paradas y solicitudes · Hecho en Montenegro',
    showAllRegions: 'Ver todo Montenegro',
  },
  de: {
    ...MADE_IN_SERBIA_COPY.de,
    categoryTitle: 'Made in Montenegro',
    backToMadeInSerbia: 'Made in Montenegro',
    acrossSerbia: 'Ganz Montenegro',
    regions: {
      all: 'Ganz Montenegro',
      boka_kotor: 'Bucht von Kotor',
      budva_riviera: 'Budva & Küstenriviera',
      lovcen_cetinje: 'Lovćen & Cetinje',
      durmitor_north: 'Durmitor & Tara-Norden',
      skadar_podgorica: 'Skadarsee & Podgorica',
      ulcinj_bar: 'Küste von Ulcinj & Bar',
    },
    relatedProducersHeading: 'Made in Montenegro · Regionales Handwerk',
    regionalTakeHomeSubtitle: 'Ein typisches montenegrinisches Handwerks- oder Genussprodukt aus dieser Gegend',
    plannerOptionalStopPrefix: 'Optionaler Halt · Made in Montenegro',
    plannerSectionHeading: 'Made in Montenegro · Halte & Anfragen',
    showAllRegions: 'Ganz Montenegro anzeigen',
  },
  ru: {
    ...MADE_IN_SERBIA_COPY.ru,
    categoryTitle: 'Сделано в Черногории',
    backToMadeInSerbia: 'Сделано в Черногории',
    acrossSerbia: 'По всей Черногории',
    regions: {
      all: 'По всей Черногории',
      boka_kotor: 'Бока-Которская и Котор',
      budva_riviera: 'Будва и Приморская Ривьера',
      lovcen_cetinje: 'Ловчен и Цетине',
      durmitor_north: 'Дурмитор и север Тары',
      skadar_podgorica: 'Скадарское озеро и Подгорица',
      ulcinj_bar: 'Побережье Улциня и Бара',
    },
    relatedProducersHeading: 'Сделано в Черногории · Региональное ремесло',
    regionalTakeHomeSubtitle: 'Характерный черногорский продукт этого края, который стоит найти в поездке',
    plannerOptionalStopPrefix: 'Доп. остановка · Сделано в Черногории',
    plannerSectionHeading: 'Остановки и запросы · Сделано в Черногории',
    showAllRegions: 'Показать всю Черногорию',
  },
  zh: {
    ...MADE_IN_SERBIA_COPY.zh,
    categoryTitle: '黑山匠造',
    backToMadeInSerbia: '黑山匠造',
    acrossSerbia: '黑山全境',
    regions: {
      all: '黑山全境',
      boka_kotor: '博卡湾与科托尔',
      budva_riviera: '布德瓦与海岸里维埃拉',
      lovcen_cetinje: '洛夫琴与采蒂涅',
      durmitor_north: '杜米托尔与塔拉北部',
      skadar_podgorica: '斯库台湖与波德戈里察',
      ulcinj_bar: '乌尔齐尼与巴尔海岸',
    },
    relatedProducersHeading: '黑山匠造 · 地域风物',
    regionalTakeHomeSubtitle: '旅途中值得留意的黑山代表性手作与风味',
    plannerOptionalStopPrefix: '可选风物停留点 · 黑山匠造',
    plannerSectionHeading: '黑山匠造停留与预约',
    showAllRegions: '查看黑山全境',
  },
  hu: {
    ...MADE_IN_SERBIA_COPY.hu,
    categoryTitle: 'Montenegróban készült',
    backToMadeInSerbia: 'Montenegróban készült',
    acrossSerbia: 'Egész Montenegróban',
    regions: {
      all: 'Egész Montenegróban',
      boka_kotor: 'Kotori-öböl és Kotor',
      budva_riviera: 'Budva és a tengerpart',
      lovcen_cetinje: 'Lovćen és Cetinje',
      durmitor_north: 'Durmitor és Tara-kanyon',
      skadar_podgorica: 'Szkadari-tó és Podgorica',
      ulcinj_bar: 'Ulcinj és Bar partvidék',
    },
    relatedProducersHeading: 'Montenegróban készült · Regionális kézművesség',
    regionalTakeHomeSubtitle: 'Jellegzetes montenegrói helyi termék ebből a régióból',
    plannerOptionalStopPrefix: 'Opcionális megálló · Montenegróban készült',
    plannerSectionHeading: 'Montenegróban készült · megállók és kérések',
    showAllRegions: 'Egész Montenegró megjelenítése',
  },
};

export const MADE_IN_CROATIA_COPY: Record<MadeInSerbiaLang, MadeInSerbiaCopy> = {
  en: {
    ...MADE_IN_SERBIA_COPY.en,
    categoryTitle: 'Made in Croatia',
    backToMadeInSerbia: 'Made in Croatia',
    acrossSerbia: 'Across Croatia',
    regions: {
      all: 'Across Croatia',
      dubrovnik_south: 'Dubrovnik & Southern Dalmatia',
      split_dalmatia: 'Split, Hvar & Central Dalmatia',
      istria_rovinj: 'Istria, Rovinj & Pula',
      zagreb_continental: 'Zagreb & Continental Croatia',
      kvarner_opatija: 'Kvarner Bay & Opatija',
      zadar_plitvice: 'Zadar, Plitvice & Northern Dalmatia',
    },
    relatedProducersHeading: 'Made in Croatia · Regional craft',
    regionalTakeHomeSubtitle: 'A signature Croatian craft from this area to look for on your trip',
    plannerOptionalStopPrefix: 'Optional Made in Croatia stop',
    plannerSectionHeading: 'Made in Croatia stops & requests',
    showAllRegions: 'Show across Croatia',
  },
  sr: {
    ...MADE_IN_SERBIA_COPY.sr,
    categoryTitle: 'Stvoreno u Hrvatskoj',
    backToMadeInSerbia: 'Stvoreno u Hrvatskoj',
    acrossSerbia: 'Diljem Hrvatske',
    regions: {
      all: 'Diljem Hrvatske',
      dubrovnik_south: 'Dubrovnik i južna Dalmacija',
      split_dalmatia: 'Split, Hvar i srednja Dalmacija',
      istria_rovinj: 'Istra, Rovinj i Pula',
      zagreb_continental: 'Zagreb i kontinentalna Hrvatska',
      kvarner_opatija: 'Kvarner i Opatija',
      zadar_plitvice: 'Zadar, Plitvice i sjeverna Dalmacija',
    },
    relatedProducersHeading: 'Stvoreno u Hrvatskoj · Regionalno podrijetlo',
    regionalTakeHomeSubtitle: 'Prepoznatljiv hrvatski proizvod ovog kraja koji vrijedi potražiti na putovanju',
    plannerOptionalStopPrefix: 'Opcionalna postaja · Stvoreno u Hrvatskoj',
    plannerSectionHeading: 'Stvoreno u Hrvatskoj · postaje i upiti',
    showAllRegions: 'Prikaži cijelu Hrvatsku',
  },
  es: {
    ...MADE_IN_SERBIA_COPY.es,
    categoryTitle: 'Hecho en Croacia',
    backToMadeInSerbia: 'Hecho en Croacia',
    acrossSerbia: 'En toda Croacia',
    regions: {
      all: 'En toda Croacia',
      dubrovnik_south: 'Dubrovnik y Dalmacia Sur',
      split_dalmatia: 'Split, Hvar y Dalmacia Central',
      istria_rovinj: 'Istria, Rovinj y Pula',
      zagreb_continental: 'Zagreb y Croacia Continental',
      kvarner_opatija: 'Bahía de Kvarner y Opatija',
      zadar_plitvice: 'Zadar, Plitvice y Dalmacia Norte',
    },
    relatedProducersHeading: 'Hecho en Croacia · Origen regional',
    regionalTakeHomeSubtitle: 'Un producto artesanal característico de esta zona de Croacia',
    plannerOptionalStopPrefix: 'Parada opcional · Hecho en Croacia',
    plannerSectionHeading: 'Paradas y solicitudes · Hecho en Croacia',
    showAllRegions: 'Ver toda Croacia',
  },
  de: {
    ...MADE_IN_SERBIA_COPY.de,
    categoryTitle: 'Made in Croatia',
    backToMadeInSerbia: 'Made in Croatia',
    acrossSerbia: 'Ganz Kroatien',
    regions: {
      all: 'Ganz Kroatien',
      dubrovnik_south: 'Dubrovnik & Süddalmatien',
      split_dalmatia: 'Split, Hvar & Mitteldalmatien',
      istria_rovinj: 'Istrien, Rovinj & Pula',
      zagreb_continental: 'Zagreb & Kontinentalkroatien',
      kvarner_opatija: 'Kvarner Bucht & Opatija',
      zadar_plitvice: 'Zadar, Plitvice & Norddalmatien',
    },
    relatedProducersHeading: 'Made in Croatia · Regionales Handwerk',
    regionalTakeHomeSubtitle: 'Ein typisches kroatisches Handwerks- oder Genussprodukt aus dieser Region',
    plannerOptionalStopPrefix: 'Optionaler Halt · Made in Croatia',
    plannerSectionHeading: 'Made in Croatia · Halte & Anfragen',
    showAllRegions: 'Ganz Kroatien anzeigen',
  },
  ru: {
    ...MADE_IN_SERBIA_COPY.ru,
    categoryTitle: 'Сделано в Хорватии',
    backToMadeInSerbia: 'Сделано в Хорватии',
    acrossSerbia: 'По всей Хорватии',
    regions: {
      all: 'По всей Хорватии',
      dubrovnik_south: 'Дубровник и Южная Далмация',
      split_dalmatia: 'Сплит, Хвар и Средняя Далмация',
      istria_rovinj: 'Истрия, Ровинь и Пула',
      zagreb_continental: 'Загреб и континентальная Хорватия',
      kvarner_opatija: 'Кварнер и Опатия',
      zadar_plitvice: 'Задар, Плитвицы и Северная Далмация',
    },
    relatedProducersHeading: 'Сделано в Хорватии · Региональное ремесло',
    regionalTakeHomeSubtitle: 'Характерный хорватский продукт этого края, который стоит найти в поездке',
    plannerOptionalStopPrefix: 'Доп. остановка · Сделано в Хорватии',
    plannerSectionHeading: 'Остановки и запросы · Сделано в Хорватии',
    showAllRegions: 'Показать всю Хорватию',
  },
  zh: {
    ...MADE_IN_SERBIA_COPY.zh,
    categoryTitle: '克罗地亚匠造',
    backToMadeInSerbia: '克罗地亚匠造',
    acrossSerbia: '克罗地亚全境',
    regions: {
      all: '克罗地亚全境',
      dubrovnik_south: '杜布罗夫尼克与南达尔马提亚',
      split_dalmatia: '斯普利特、赫瓦尔与中达尔马提亚',
      istria_rovinj: '伊斯特拉、罗维尼与普拉',
      zagreb_continental: '萨格勒布与内陆克罗地亚',
      kvarner_opatija: '克瓦内尔湾与奥帕蒂亚',
      zadar_plitvice: '扎达尔、十六湖与北达尔马提亚',
    },
    relatedProducersHeading: '克罗地亚匠造 · 地域风物',
    regionalTakeHomeSubtitle: '旅途中值得留意的克罗地亚代表性手作与风味',
    plannerOptionalStopPrefix: '可选风物停留点 · 克罗地亚匠造',
    plannerSectionHeading: '克罗地亚匠造停留与预约',
    showAllRegions: '查看克罗地亚全境',
  },
  hu: {
    ...MADE_IN_SERBIA_COPY.hu,
    categoryTitle: 'Horvátországban készült',
    backToMadeInSerbia: 'Horvátországban készült',
    acrossSerbia: 'Egész Horvátországban',
    regions: {
      all: 'Egész Horvátországban',
      dubrovnik_south: 'Dubrovnik és Dél-Dalmácia',
      split_dalmatia: 'Split, Hvar és Közép-Dalmácia',
      istria_rovinj: 'Isztria, Rovinj és Pula',
      zagreb_continental: 'Zágráb és kontinentális Horvátország',
      kvarner_opatija: 'Kvarner-öböl és Opatija',
      zadar_plitvice: 'Zadar, Plitvice és Észak-Dalmácia',
    },
    relatedProducersHeading: 'Horvátországban készült · Regionális kézművesség',
    regionalTakeHomeSubtitle: 'Jellegzetes horvát helyi termék ebből a régióból',
    plannerOptionalStopPrefix: 'Opcionális megálló · Horvátországban készült',
    plannerSectionHeading: 'Horvátországban készült · megállók és kérések',
    showAllRegions: 'Egész Horvátország megjelenítése',
  },
};

export const MADE_IN_HUNGARY_COPY: Record<MadeInSerbiaLang, MadeInSerbiaCopy> = {
  en: {
    ...MADE_IN_SERBIA_COPY.en,
    categoryTitle: 'Made in Hungary',
    backToMadeInSerbia: 'Made in Hungary',
    acrossSerbia: 'Across Hungary',
    regions: {
      all: 'Across Hungary',
      budapest_danube: 'Budapest & Danube Bend',
      balaton_tihany: 'Lake Balaton & Tihany',
      tokaj_northeast: 'Tokaj & Zemplén Wine Country',
      eger_bukk: 'Eger, Bükk & Hortobágy',
      pecs_villany: 'Pécs & Villány South',
      gyor_pannonhalma: 'Győr, Pannonhalma & Sopron',
    },
    relatedProducersHeading: 'Made in Hungary · Regional Craft',
    regionalTakeHomeSubtitle: 'A signature Hungarian product from this region worth discovering along the way',
    plannerOptionalStopPrefix: 'Optional Made in Hungary stop',
    plannerSectionHeading: 'Made in Hungary stops & requests',
    showAllRegions: 'Show all of Hungary',
  },
  sr: {
    ...MADE_IN_SERBIA_COPY.sr,
    categoryTitle: 'Stvoreno u Mađarskoj',
    backToMadeInSerbia: 'Stvoreno u Mađarskoj',
    acrossSerbia: 'Širom Mađarske',
    regions: {
      all: 'Širom Mađarske',
      budapest_danube: 'Budimpešta i Okuka Dunava',
      balaton_tihany: 'Jezero Balaton i Tihanj',
      tokaj_northeast: 'Tokaj i vinski Zemplen',
      eger_bukk: 'Eger, Bik i Hortobađ',
      pecs_villany: 'Pečuj i Vilanjski jug',
      gyor_pannonhalma: 'Đer, Panonhalma i Šopron',
    },
    relatedProducersHeading: 'Stvoreno u Mađarskoj · Regionalni zanat',
    regionalTakeHomeSubtitle: 'Prepoznatljiv mađarski proizvod iz ovog kraja koji vredi otkriti usput',
    plannerOptionalStopPrefix: 'Opcionalna stanica · Stvoreno u Mađarskoj',
    plannerSectionHeading: 'Stvoreno u Mađarskoj · stanice i upiti',
    showAllRegions: 'Prikaži celu Mađarsku',
  },
  es: {
    ...MADE_IN_SERBIA_COPY.es,
    categoryTitle: 'Hecho en Hungría',
    backToMadeInSerbia: 'Hecho en Hungría',
    acrossSerbia: 'En toda Hungría',
    regions: {
      all: 'En toda Hungría',
      budapest_danube: 'Budapest y Curva del Danubio',
      balaton_tihany: 'Lago Balatón y Tihany',
      tokaj_northeast: 'Tokaj y Región Vinícola de Zemplén',
      eger_bukk: 'Eger, Bükk y Hortobágy',
      pecs_villany: 'Pécs y Sur de Villány',
      gyor_pannonhalma: 'Győr, Pannonhalma y Sopron',
    },
    relatedProducersHeading: 'Hecho en Hungría · Origen regional',
    regionalTakeHomeSubtitle: 'Un producto artesanal característico de esta región de Hungría',
    plannerOptionalStopPrefix: 'Parada opcional · Hecho en Hungría',
    plannerSectionHeading: 'Paradas y solicitudes · Hecho en Hungría',
    showAllRegions: 'Ver toda Hungría',
  },
  de: {
    ...MADE_IN_SERBIA_COPY.de,
    categoryTitle: 'Made in Hungary',
    backToMadeInSerbia: 'Made in Hungary',
    acrossSerbia: 'Ganz Ungarn',
    regions: {
      all: 'Ganz Ungarn',
      budapest_danube: 'Budapest & Donauknie',
      balaton_tihany: 'Balaton & Tihany',
      tokaj_northeast: 'Tokaj & Zemplén-Weinland',
      eger_bukk: 'Eger, Bükk & Hortobágy',
      pecs_villany: 'Pécs & Villány-Süden',
      gyor_pannonhalma: 'Győr, Pannonhalma & Sopron',
    },
    relatedProducersHeading: 'Made in Hungary · Regionales Handwerk',
    regionalTakeHomeSubtitle: 'Ein typisches ungarisches Handwerks- oder Genussprodukt aus dieser Region',
    plannerOptionalStopPrefix: 'Optionaler Halt · Made in Hungary',
    plannerSectionHeading: 'Made in Hungary · Halte & Anfragen',
    showAllRegions: 'Ganz Ungarn anzeigen',
  },
  ru: {
    ...MADE_IN_SERBIA_COPY.ru,
    categoryTitle: 'Сделано в Венгрии',
    backToMadeInSerbia: 'Сделано в Венгрии',
    acrossSerbia: 'По всей Венгрии',
    regions: {
      all: 'По всей Венгрии',
      budapest_danube: 'Будапешт и Излучина Дуная',
      balaton_tihany: 'Озеро Балатон и Тихань',
      tokaj_northeast: 'Токай и винодельни Земплена',
      eger_bukk: 'Эгер, Бюкк и Хортобадь',
      pecs_villany: 'Печ и винный край Виллань',
      gyor_pannonhalma: 'Дьёр, Паннонхальма и Шопрон',
    },
    relatedProducersHeading: 'Сделано в Венгрии · Региональное ремесло',
    regionalTakeHomeSubtitle: 'Характерный венгерский продукт этого края, который стоит найти в поездке',
    plannerOptionalStopPrefix: 'Доп. остановка · Сделано в Венгрии',
    plannerSectionHeading: 'Остановки и запросы · Сделано в Венгрии',
    showAllRegions: 'Показать всю Венгрию',
  },
  zh: {
    ...MADE_IN_SERBIA_COPY.zh,
    categoryTitle: '匈牙利匠造',
    backToMadeInSerbia: '匈牙利匠造',
    acrossSerbia: '匈牙利全境',
    regions: {
      all: '匈牙利全境',
      budapest_danube: '布达佩斯与多瑙河弯',
      balaton_tihany: '巴拉顿湖与蒂豪尼',
      tokaj_northeast: '托卡伊与泽姆普伦酒乡',
      eger_bukk: '埃格尔、比克山与霍尔托巴吉',
      pecs_villany: '佩奇与维拉尼南部',
      gyor_pannonhalma: '杰尔、潘诺恩哈尔马与肖普朗',
    },
    relatedProducersHeading: '匈牙利匠造 · 地域风物',
    regionalTakeHomeSubtitle: '旅途中值得留意的匈牙利代表性手作与风味',
    plannerOptionalStopPrefix: '可选风物停留点 · 匈牙利匠造',
    plannerSectionHeading: '匈牙利匠造停留与预约',
    showAllRegions: '查看匈牙利全境',
  },
  hu: {
    ...MADE_IN_SERBIA_COPY.hu,
    categoryTitle: 'Magyarországon készült',
    backToMadeInSerbia: 'Magyarországon készült',
    acrossSerbia: 'Egész Magyarországon',
    regions: {
      all: 'Egész Magyarországon',
      budapest_danube: 'Budapest és Dunakanyar',
      balaton_tihany: 'Balaton és Tihany',
      tokaj_northeast: 'Tokaj és Zemplén borvidék',
      eger_bukk: 'Eger, Bükk és Hortobágy',
      pecs_villany: 'Pécs és Villány déli vidéke',
      gyor_pannonhalma: 'Győr, Pannonhalma és Sopron',
    },
    relatedProducersHeading: 'Magyarországon készült · Regionális kézművesség',
    regionalTakeHomeSubtitle: 'Jellegzetes magyar termék ebből a régióból, amelyet érdemes felfedezni útközben',
    plannerOptionalStopPrefix: 'Opcionális megálló · Magyarországon készült',
    plannerSectionHeading: 'Magyarországon készült · megállók és kérések',
    showAllRegions: 'Egész Magyarország megjelenítése',
  },
};

export function normalizeMadeInSerbiaLang(language?: string): MadeInSerbiaLang {
  const code = String(language || 'en').toLowerCase().slice(0, 2);
  if (code === 'sr' || code === 'hu' || code === 'es' || code === 'de' || code === 'ru' || code === 'zh') {
    return code;
  }
  return 'en';
}

export function getMadeInSerbiaCopy(language?: string): MadeInSerbiaCopy {
  return MADE_IN_SERBIA_COPY[normalizeMadeInSerbiaLang(language)];
}

export function getMadeInCountryCopy(
  language?: string,
  countryId: CountryId = 'serbia'
): MadeInSerbiaCopy {
  const lang = normalizeMadeInSerbiaLang(language);
  if (countryId === 'montenegro') {
    return MADE_IN_MONTENEGRO_COPY[lang];
  }
  if (countryId === 'croatia') {
    return MADE_IN_CROATIA_COPY[lang];
  }
  if (countryId === 'hungary') {
    return MADE_IN_HUNGARY_COPY[lang];
  }
  return MADE_IN_SERBIA_COPY[lang];
}

export function getMadeInCountryRegionOrder(
  countryId: CountryId = 'serbia'
): MadeInCountryRegionId[] {
  if (countryId === 'montenegro') {
    return [
      'all',
      'boka_kotor',
      'lovcen_cetinje',
      'skadar_podgorica',
      'ulcinj_bar',
      'durmitor_north',
      'budva_riviera',
    ];
  }
  if (countryId === 'croatia') {
    return [
      'all',
      'zadar_plitvice',
      'istria_rovinj',
      'dubrovnik_south',
      'split_dalmatia',
      'zagreb_continental',
      'kvarner_opatija',
    ];
  }
  if (countryId === 'hungary') {
    return [
      'all',
      'tokaj_northeast',
      'pecs_villany',
      'eger_bukk',
      'budapest_danube',
      'gyor_pannonhalma',
      'balaton_tihany',
    ];
  }
  return [
    'all',
    'vojvodina',
    'west_serbia',
    'belgrade',
    'sumadija',
    'east_serbia',
    'south_serbia',
  ];
}

export function getLocalizedProducerFields(
  producer: MadeInSerbiaProducer,
  language?: string
): MadeInSerbiaProducerTranslation {
  const lang = normalizeMadeInSerbiaLang(language);
  const tr = producer.translations?.[lang];
  return {
    productName: tr?.productName || producer.productName,
    originPlace: tr?.originPlace || producer.originPlace,
    originRegionLabel: tr?.originRegionLabel || producer.originRegionLabel,
    editorialLead: tr?.editorialLead || producer.editorialLead,
    editorialStory: tr?.editorialStory || producer.editorialStory,
    primaryLinkLabel: tr?.primaryLinkLabel,
  };
}

/**
 * Parses a session's local date + time (or explicit requestDeadline) into a timestamp
 * so expired sessions are consistently detected both online and offline using the device clock.
 */
export function isTastingSessionExpired(
  session: MadeInSerbiaTastingSession,
  now: Date = new Date()
): boolean {
  if (session.status === 'expired') return true;
  const deadlineRaw = session.requestDeadline || `${session.date}T${session.localTime || '23:59'}`;
  const parsed = Date.parse(deadlineRaw);
  if (Number.isNaN(parsed)) {
    const fallbackParsed = Date.parse(`${session.date}T23:59:59`);
    if (Number.isNaN(fallbackParsed)) return false;
    return fallbackParsed < now.getTime();
  }
  return parsed < now.getTime();
}

export function getActivePublishedTastingSessions(
  producer: MadeInSerbiaProducer,
  now: Date = new Date(),
  options?: { excludePreviewFixtures?: boolean }
): MadeInSerbiaTastingSession[] {
  return (producer.tastingSessions || [])
    .filter((session) => {
      if (options?.excludePreviewFixtures && session.isPreviewFixture) return false;
      return session.status === 'published' && !isTastingSessionExpired(session, now);
    })
    .sort((a, b) => `${a.date}T${a.localTime}`.localeCompare(`${b.date}T${b.localTime}`));
}

export function getExpiredPublishedTastingSessions(
  producer: MadeInSerbiaProducer,
  now: Date = new Date()
): MadeInSerbiaTastingSession[] {
  return (producer.tastingSessions || []).filter(
    (session) =>
      session.status === 'expired' ||
      (session.status === 'published' && isTastingSessionExpired(session, now))
  );
}

export function getActivePublishedStockists(
  producer: MadeInSerbiaProducer,
  options?: { excludePreviewFixtures?: boolean }
): MadeInSerbiaStockist[] {
  return (producer.stockists || []).filter((s) => {
    if (options?.excludePreviewFixtures && s.isPreviewFixture) return false;
    return s.status === 'published';
  });
}

export function getActivePublishedDeliveryOffers(
  producer: MadeInSerbiaProducer
): MadeInSerbiaDeliveryOffer[] {
  return (producer.deliveryOffers || []).filter((d) => d.status === 'published');
}

/**
 * Enforces the V1 single-primary-CTA visual hierarchy (Delivery is deferred from V1):
 * 1. Upcoming published sessions -> 'tasting_dates' (oxblood primary button)
 * 2. Else active published stockists -> 'where_to_buy' (prominent primary action)
 * 3. Else -> 'editorial_only' (calm editorial story + Save to Planner / linked outing)
 */
export function getPrimaryProducerAction(
  producer: MadeInSerbiaProducer,
  now: Date = new Date(),
  options?: { excludePreviewFixtures?: boolean }
): ProducerPrimaryActionKind {
  if (getActivePublishedTastingSessions(producer, now, options).length > 0) {
    return 'tasting_dates';
  }
  if (getActivePublishedStockists(producer, options).length > 0) {
    return 'where_to_buy';
  }
  return 'editorial_only';
}

/**
 * Bidirectional relationship lookup: finds all published Made in Serbia producers
 * linked to a given canonical recommendation ID from the single Studio producer record.
 */
export function getLinkedProducersForRecommendation(
  recommendationId: string,
  producers: MadeInSerbiaProducer[]
): MadeInSerbiaProducer[] {
  const normId = String(recommendationId || '').trim();
  if (!normId) return [];
  return producers.filter(
    (p) =>
      p.publicationStatus === 'published' &&
      Array.isArray(p.linkedRecommendationIds) &&
      p.linkedRecommendationIds.some((id) => String(id).trim() === normId)
  );
}

export interface RecommendationMadeInSerbiaResolution {
  tier: 'curated' | 'regional';
  regionId: Exclude<MadeInCountryRegionId, 'all'> | null;
  producers: MadeInSerbiaProducer[];
}

/**
 * Deterministically maps a Montenegro recommendation's id/location metadata to a canonical
 * Made in Montenegro region. Returns null for Serbia or non-Montenegro entries.
 */
export function inferRecommendationMadeInMontenegroRegion(
  recommendation: Pick<Recommendation, 'id' | 'title' | 'location'>
): Exclude<MadeInMontenegroRegionId, 'all'> | null {
  const recId = String(recommendation.id || '').toLowerCase();
  if (recId.startsWith('me-boka-')) return 'boka_kotor';
  if (recId.startsWith('me-budva-')) return 'boka_kotor'; // Coastal Riviera pairs with Adriatic Boka craft when no Budva-specific producer exists
  if (recId.startsWith('me-lovcen-')) return 'lovcen_cetinje';
  if (recId.startsWith('me-durmitor-')) return 'durmitor_north';
  if (recId.startsWith('me-skadar-')) return 'skadar_podgorica';
  if (recId.startsWith('me-ulcinj-')) return 'ulcinj_bar';

  const haystack = `${recommendation.location || ''} ${recommendation.title || ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (!haystack.trim() || haystack.includes('serbia') || haystack.includes('belgrade')) {
    return null;
  }

  if (/(durmitor|zabljak|kolasin|biogradska|tara river|djurdjevic|sedlo|katun)/.test(haystack)) {
    return 'durmitor_north';
  }
  if (/(lovcen|cetinje|njegus|lipa cave|lipa karst|jezerski)/.test(haystack)) {
    return 'lovcen_cetinje';
  }
  if (/(skadar|virpazar|crmnica|rijeka crnojevica|pavlova strana|podgorica|sipcanik|ostrog)/.test(haystack)) {
    return 'skadar_podgorica';
  }
  if (/(ulcinj|stari bar|\bbar\b|valdanos|ada bojana|salina)/.test(haystack)) {
    return 'ulcinj_bar';
  }
  if (/(kotor|perast|boka|tivat|porto montenegro|lustica|dobrota|ljuta|budva|sveti stefan|petrovac|rezevici|pastrovici)/.test(haystack)) {
    return 'boka_kotor';
  }

  return null;
}

/**
 * Deterministically maps a Croatia recommendation's id/location metadata to a canonical
 * Made in Croatia region. Returns null for non-Croatia entries.
 */
export function inferRecommendationMadeInCroatiaRegion(
  recommendation: Pick<Recommendation, 'id' | 'title' | 'location'>
): Exclude<MadeInCroatiaRegionId, 'all'> | null {
  const recId = String(recommendation.id || '').toLowerCase();
  if (recId.startsWith('hr-dubrovnik-')) return 'dubrovnik_south';
  if (recId.startsWith('hr-split-')) return 'split_dalmatia';
  if (recId.startsWith('hr-istria-')) return 'istria_rovinj';
  if (recId.startsWith('hr-zagreb-')) return 'zagreb_continental';
  if (recId.startsWith('hr-kvarner-')) return 'istria_rovinj'; // Kvarner pairs with neighboring Istria/Pag craft when no Kvarner-only producer is present
  if (recId.startsWith('hr-zadar-')) return 'zadar_plitvice';

  const haystack = `${recommendation.location || ''} ${recommendation.title || ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (
    !haystack.trim() ||
    haystack.includes('serbia') ||
    haystack.includes('belgrade') ||
    haystack.includes('montenegro')
  ) {
    return null;
  }

  if (/(dubrovnik|lokrum|peljesac|dingac|potomje|mali ston|korcula)/.test(haystack)) {
    return 'dubrovnik_south';
  }
  if (/(split|diocletian|dioklecijan|trogir|hvar|pakleni|brac|pucisca|skrip|stiniva|\bvis\b)/.test(haystack)) {
    return 'split_dalmatia';
  }
  if (/(istria|istra|rovinj|pula|motovun|groznjan|brijuni|buzet|vodnjan|opatija|volosko|kvarner|vrbnik|krk|losinj|ucka)/.test(haystack)) {
    return 'istria_rovinj';
  }
  if (/(zagreb|gornji grad|dolac|trakoscan|zagorje|samobor|plesivica|varazdin|lepoglava)/.test(haystack)) {
    return 'zagreb_continental';
  }
  if (/(zadar|plitvice|plitvick|kornati|sibenik|kolan|paski|\bpag\b)/.test(haystack)) {
    return 'zadar_plitvice';
  }

  return null;
}

/**
 * Deterministically maps a Hungary recommendation's id/location metadata to a canonical
 * Made in Hungary region. Returns null for non-Hungary entries.
 */
export function inferRecommendationMadeInHungaryRegion(
  recommendation: Pick<Recommendation, 'id' | 'title' | 'location'>
): Exclude<MadeInHungaryRegionId, 'all'> | null {
  const recId = String(recommendation.id || '').toLowerCase();
  if (recId.startsWith('hu-budapest-')) return 'budapest_danube';
  if (recId.startsWith('hu-balaton-')) return 'gyor_pannonhalma'; // Balaton pairs with Pannonhalma/Transdanubian botanical & porcelain crafts
  if (recId.startsWith('hu-tokaj-')) return 'tokaj_northeast';
  if (recId.startsWith('hu-eger-')) return 'eger_bukk';
  if (recId.startsWith('hu-pecs-')) return 'pecs_villany';
  if (recId.startsWith('hu-gyor-')) return 'gyor_pannonhalma';

  const haystack = `${recommendation.location || ''} ${recommendation.title || ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (
    !haystack.trim() ||
    haystack.includes('serbia') ||
    haystack.includes('belgrade') ||
    haystack.includes('montenegro') ||
    haystack.includes('croatia')
  ) {
    return null;
  }

  if (/(tokaj|mad\b|tarcal|bodrog|zemplen|sarospatak|hercegkut|aggtelek)/.test(haystack)) {
    return 'tokaj_northeast';
  }
  if (/(pecs|villany|zsolnay|mecsek|siklos|harkany|mohacs)/.test(haystack)) {
    return 'pecs_villany';
  }
  if (/(eger|szepasszony|bukk|lillafured|szilvasvarad|hortobagy|debrecen|kalocsa|szeged|holloko|matyo)/.test(haystack)) {
    return 'eger_bukk';
  }
  if (/(gyor|pannonhalma|sopron|ferto|esterhazy|koszeg|heviz|tihany|balaton|badacsony|keszthely|herend)/.test(haystack)) {
    return 'gyor_pannonhalma';
  }
  if (/(budapest|buda|pest|szechenyi|gellert|szentendre|visegrad|esztergom|danube bend|dunakanyar)/.test(haystack)) {
    return 'budapest_danube';
  }

  return null;
}

/**
 * Deterministically maps a recommendation's location metadata to a canonical
 * Made in Serbia region. Returns null for multi-region, out-of-Serbia, or
 * ambiguous entries so Tier 2 regional fallback never guesses across borders.
 */
export function inferRecommendationMadeInSerbiaRegion(
  recommendation: Pick<Recommendation, 'id' | 'title' | 'location'>
): Exclude<MadeInSerbiaRegionId, 'all'> | null {
  const haystack = `${recommendation.location || ''} ${recommendation.title || ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (
    !haystack.trim() ||
    haystack.includes('montenegro') ||
    haystack.includes('durmitor') ||
    haystack.includes('multi-region') ||
    haystack.includes('multiple')
  ) {
    return null;
  }

  if (
    /(vojvodin|novi sad|frusk|karlovc|subotic|palic|sombor|zrenjanin|banat|backa|srem|kovacic|pancev|vrdnik|zasavic|mali idjos)/.test(
      haystack
    )
  ) {
    return 'vojvodina';
  }
  if (
    /(zlatibor|tara|mokra gora|sirogojn|drvengrad|uzic|zlakus|uvac|sjenic|pester|bajina basta|drina|divcibar|maljen|valjev|povlen|gradac|mionic|kosjeric|mackat|west serbia|western serbia|banja koviljaca)/.test(
      haystack
    )
  ) {
    return 'west_serbia';
  }
  if (
    /(pirot|stara planina|suva planina|nis\b|niska|mediana|knjazevac|gostus|kursumlij|djavolja|prolom|kopaonik|south serbia|southern serbia|southeastern serbia|se serbia)/.test(
      haystack
    )
  ) {
    return 'south_serbia';
  }
  if (
    /(homolj|despotovac|manasij|resav|beljanic|golubac|djerdap|derdap|donji milanovac|lepenski|rtanj|sokobanj|boljevac|bor\b|lazarev|zajecar|gamzigrad|romulian|negotin|rajack|kostolac|pozarevac|east serbia|eastern serbia)/.test(
      haystack
    )
  ) {
    return 'east_serbia';
  }
  if (
    /(sumadij|topol|oplenac|kragujevac|vrnjack|cacak|ovcar|kablar|kraljev|stolov|velika plana|ljig|suvobor|rajac|lazarevac|guca|central serbia)/.test(
      haystack
    )
  ) {
    return 'sumadija';
  }
  if (/(belgrade|beograd|zemun|dorcol|vracar|skadarlij|kalemegdan|avala|surcin|barajev)/.test(haystack)) {
    return 'belgrade';
  }

  return null;
}

/**
 * Two-tier safe cross-reference resolver for Explore recommendation detail screens:
 * - Tier 1 ('curated'): Exact Studio-linked published products, capped at max 2 items.
 * - Tier 2 ('regional'): Only when Tier 1 is empty, returns at most 1 Studio-approved
 *   regionalSignature published product matching the destination's canonical region.
 */
export function resolveRecommendationMadeInSerbiaLinks(
  recommendation: Pick<Recommendation, 'id' | 'title' | 'location'>,
  producers: MadeInSerbiaProducer[],
  options?: { maxCurated?: number; maxRegional?: number; countryId?: CountryId }
): RecommendationMadeInSerbiaResolution {
  const maxCurated = options?.maxCurated ?? 2;
  const maxRegional = options?.maxRegional ?? 1;
  const countryId: CountryId = options?.countryId || 'serbia';

  const curated = getLinkedProducersForRecommendation(recommendation.id, producers);
  if (curated.length > 0) {
    return {
      tier: 'curated',
      regionId: curated[0].originRegionId,
      producers: curated.slice(0, Math.max(1, maxCurated)),
    };
  }

  const inferredRegion =
    countryId === 'montenegro'
      ? inferRecommendationMadeInMontenegroRegion(recommendation)
      : countryId === 'croatia'
        ? inferRecommendationMadeInCroatiaRegion(recommendation)
        : countryId === 'hungary'
          ? inferRecommendationMadeInHungaryRegion(recommendation)
          : inferRecommendationMadeInSerbiaRegion(recommendation);
  if (!inferredRegion) {
    return { tier: 'regional', regionId: null, producers: [] };
  }

  const regionalMatches = producers.filter(
    (p) =>
      p.publicationStatus === 'published' &&
      p.regionalSignature === true &&
      p.originRegionId === inferredRegion
  );

  return {
    tier: 'regional',
    regionId: inferredRegion,
    producers: regionalMatches.slice(0, Math.max(1, maxRegional)),
  };
}

/**
 * Resolves linked Recommendation objects from a producer's canonical linkedRecommendationIds.
 */
export function getLinkedRecommendationsForProducer(
  producer: MadeInSerbiaProducer,
  allRecommendations: Recommendation[]
): Recommendation[] {
  const ids = (producer.linkedRecommendationIds || []).map((id) => String(id).trim());
  const byId = new Map(allRecommendations.map((r) => [String(r.id).trim(), r]));
  const result: Recommendation[] = [];
  for (const id of ids) {
    const rec = byId.get(id);
    if (rec) result.push(rec);
  }
  return result;
}

/**
 * Determines whether a relevant Made in Serbia producer stop fits an active Planner outing
 * based on linked recommendation IDs and available time headroom.
 */
export function findSuggestedProducerStopForPlan(
  plan: CuratedTimeBoxedPlan,
  producers: MadeInSerbiaProducer[],
  windowHours: number
): MadeInSerbiaProducer | null {
  const published = producers.filter((p) => p.publicationStatus === 'published');
  if (published.length === 0 || !plan || !Array.isArray(plan.stops)) return null;

  const stopIds = new Set(plan.stops.map((s) => String(s.id).trim()));
  const stopLocations = plan.stops
    .map((s) => `${s.title || ''} ${s.location || ''}`.toLowerCase())
    .join(' ');

  const remainingBufferMins = Math.max(0, windowHours * 60 - (plan.totalMinutes || 0));

  // First check exact canonical recommendation link match
  for (const producer of published) {
    const hasExactLink = producer.linkedRecommendationIds.some((id) => stopIds.has(String(id).trim()));
    const stopDuration = producer.plannerStopDurationMins ?? 35;
    if (hasExactLink && (remainingBufferMins >= 25 || windowHours >= 4)) {
      if (stopDuration <= Math.max(remainingBufferMins + 25, 60)) {
        return producer;
      }
    }
  }

  // Second check verified regional/stockist corridor match (e.g., Belgrade tasting venue / Vojvodina / Zlatibor)
  if (remainingBufferMins >= 30 || windowHours >= 4) {
    if (/karlovci|fruška|fruska|novi sad|vojvodina|rakia|wine|vino/i.test(stopLocations)) {
      const bermet = published.find((p) => p.id === 'mis-karlovci-bermet');
      if (bermet) return bermet;
    }
    if (/zlatibor|sirogojno|drvengrad|tara|uvac|užice|uzice/i.test(stopLocations)) {
      const prsuta = published.find((p) => p.id === 'mis-mackat-prsuta');
      if (prsuta) return prsuta;
    }
    if (/šumadija|sumadija|topola|oplenac|aranđelovac|arandjelovac|kragujevac/i.test(stopLocations)) {
      const rakia = published.find((p) => p.id === 'mis-sumadija-rakia');
      if (rakia) return rakia;
    }
    if (/pirot|stara planina|rosoma|niš|nis/i.test(stopLocations)) {
      const kilim = published.find((p) => p.id === 'mis-pirot-kilim');
      if (kilim) return kilim;
    }
    if (/homolje|krupaj|manasija|resava|žagubica|zagubica|đerdap|djerdap/i.test(stopLocations)) {
      const honey = published.find((p) => p.id === 'mis-homolje-honey');
      if (honey) return honey;
    }
    // Montenegro regional artisan corridors
    if (/crmnica|skadar|virpazar|podgorica|šipčanik|sipcanik|rijeka crnojevića|rijeka crnojevica/i.test(stopLocations)) {
      const vranac = published.find((p) => p.id === 'mim-crmnica-vranac');
      if (vranac) return vranac;
    }
    if (/njeguši|njegusi|lovćen|lovcen|cetinje|lipa/i.test(stopLocations)) {
      const prsut = published.find((p) => p.id === 'mim-njegusi-prsut');
      if (prsut) return prsut;
    }
    if (/stari bar|ulcinj|valdanos|bojana|salina/i.test(stopLocations)) {
      const oliveOil = published.find((p) => p.id === 'mim-bar-olive-oil');
      if (oliveOil) return oliveOil;
    }
    if (/durmitor|žabljak|zabljak|kolašin|kolasin|biogradska|đurđevića|djurdjevica/i.test(stopLocations)) {
      const skorup = published.find((p) => p.id === 'mim-durmitor-skorup');
      if (skorup) return skorup;
    }
    if (/kotor|perast|boka|dobrota|tivat|porto montenegro|budva|sveti stefan|petrovac/i.test(stopLocations)) {
      const lace = published.find((p) => p.id === 'mim-dobrota-lace');
      if (lace) return lace;
    }
    // Croatia regional artisan corridors
    if (/pag|paški|paski|zadar|plitvice|plitvička|kornati|šibenik|sibenik/i.test(stopLocations)) {
      const pagCheese = published.find((p) => p.id === 'mic-pag-cheese');
      if (pagCheese) return pagCheese;
    }
    if (/istria|istra|rovinj|pula|motovun|grožnjan|groznjan|brijuni|opatija|volosko|kvarner|krk|lošinj|učka/i.test(stopLocations)) {
      const istriaTruffle = published.find((p) => p.id === 'mic-istria-truffle-oil');
      if (istriaTruffle) return istriaTruffle;
    }
    if (/dubrovnik|lokrum|pelješac|peljesac|dingač|dingac|mali ston|korčula|korcula/i.test(stopLocations)) {
      const dingac = published.find((p) => p.id === 'mic-peljesac-dingac');
      if (dingac) return dingac;
    }
    if (/split|diocletian|dioklecijan|trogir|hvar|pakleni|brač|brac|pučišća|škrip|vis|stiniva/i.test(stopLocations)) {
      const bracStone = published.find((p) => p.id === 'mic-brac-stone');
      if (bracStone) return bracStone;
    }
    if (/zagreb|trakošćan|trakoscan|samobor|plešivica|varaždin|varazdin|dolac/i.test(stopLocations)) {
      const laceLicitar = published.find((p) => p.id === 'mic-pag-lace-licitar');
      if (laceLicitar) return laceLicitar;
    }
    // Hungary regional artisan corridors
    if (/tokaj|mád|\bmad\b|tarcal|bodrog|zemplén|zemplen|sárospatak|hercegkút|aggtelek/i.test(stopLocations)) {
      const tokaji = published.find((p) => p.id === 'mih-tokaji-aszu');
      if (tokaji) return tokaji;
    }
    if (/pécs|pecs|zsolnay|villány|villany|herend|mecsek|keszthely|festetics/i.test(stopLocations)) {
      const porcelain = published.find((p) => p.id === 'mih-herend-zsolnay-porcelain');
      if (porcelain) return porcelain;
    }
    if (/eger|szépasszony|bükk|bukk|lillafüred|hortobágy|hortobagy|hollókő|kalocsa|szeged/i.test(stopLocations)) {
      const paprika = published.find((p) => p.id === 'mih-szeged-kalocsa-paprika');
      if (paprika) return paprika;
    }
    if (/pannonhalma|győr|gyor|sopron|fertő|tihany|balaton|badacsony|hévíz|heviz/i.test(stopLocations)) {
      const botanicals = published.find((p) => p.id === 'mih-pannonhalma-lavender-palinka');
      if (botanicals) return botanicals;
    }
    if (/budapest|buda|széchenyi|szentendre|visegrád|visegrad|esztergom|great market/i.test(stopLocations)) {
      const embroidery = published.find((p) => p.id === 'mih-matyo-kalocsa-embroidery');
      if (embroidery) return embroidery;
    }
  }

  return null;
}

/**
 * Formats a clean structured Concierge inquiry payload prefilled with producer, session/offer,
 * venue, date, time, party size, and fulfilment partner — compatible with Principle 41's
 * deterministic structured-header parser and no-commission model.
 */
export function buildProducerEnquiryPayload(params: {
  producer: MadeInSerbiaProducer;
  kind: 'tasting' | 'delivery';
  session?: MadeInSerbiaTastingSession;
  deliveryOffer?: MadeInSerbiaDeliveryOffer;
  partySize: number;
  visitorName: string;
  visitorEmail?: string;
  visitorPhone?: string;
  preferredDate?: string;
  preferredTime?: string;
  personalNote?: string;
  clientRequestId?: string;
  replyDeadlineIso?: string;
  language?: string;
}): ProducerEnquiryDraftPayload {
  const {
    producer,
    kind,
    session,
    deliveryOffer,
    partySize,
    visitorName,
    visitorEmail,
    visitorPhone,
    preferredDate,
    preferredTime,
    personalNote,
    clientRequestId,
    replyDeadlineIso,
    language = 'en',
  } = params;

  const originDisplay = `${producer.originPlace} · ${producer.originRegionLabel}`;
  const linkedRecommendationId =
    producer.primaryLinkedRecommendationId || producer.linkedRecommendationIds[0] || undefined;

  const cleanName = visitorName.trim() || 'Guest';
  const cleanParty = Math.max(1, Math.min(20, Math.round(partySize || 2)));
  const cleanLang = normalizeMadeInSerbiaLang(language).toUpperCase();

  const isMontenegroProducer =
    producer.countryId === 'montenegro' || String(producer.id || '').startsWith('mim-');
  const isCroatiaProducer =
    producer.countryId === 'croatia' || String(producer.id || '').startsWith('mic-');
  const isHungaryProducer =
    producer.countryId === 'hungary' || String(producer.id || '').startsWith('mih-');
  const brandLabel = isMontenegroProducer
    ? 'Made in Montenegro'
    : isCroatiaProducer
      ? 'Made in Croatia'
      : isHungaryProducer
        ? 'Made in Hungary'
        : 'Made in Serbia';
  const defaultTz = isMontenegroProducer
    ? 'Europe/Podgorica'
    : isCroatiaProducer
      ? 'Europe/Zagreb'
      : isHungaryProducer
        ? 'Europe/Budapest'
        : 'Europe/Belgrade';
  const defaultArea = isMontenegroProducer
    ? 'Podgorica'
    : isCroatiaProducer
      ? 'Zagreb'
      : isHungaryProducer
        ? 'Budapest'
        : 'Belgrade';

  if (kind === 'tasting' && session) {
    const venueDisplay = [session.venueName, session.venueCity].filter(Boolean).join(', ');
    const fulfilment = session.fulfilmentPartnerName || session.hostName;
    const header = `[Guest: ${cleanName} | Party: ${cleanParty} | Lang: ${cleanLang} | Date: ${session.date} ${session.localTime} | Flex: Fixed session | Transport: Self-arranged | Pickup: ${venueDisplay}]`;
    const bodyLines = [
      `${brandLabel} Tasting Request: ${producer.productName} (Made in ${originDisplay})`,
      `Session: ${session.date} at ${session.localTime} (${session.timezone || defaultTz})`,
      `Venue: ${venueDisplay}`,
      `Host / Fulfilment Partner: ${fulfilment}`,
      session.priceDisplay ? `Published guide price: ${session.priceDisplay}` : '',
      personalNote?.trim() ? `Visitor note: ${personalNote.trim()}` : '',
      'Commercial terms, payment, and fulfilment are agreed directly with the partner (IDEMO takes no commission).',
    ].filter(Boolean);

    return {
      producerId: producer.id,
      producerName: producer.productName,
      originDisplay,
      kind: 'tasting',
      linkedRecommendationId,
      fulfilmentPartnerName: fulfilment,
      fulfilmentPartnerCode: session.fulfilmentPartnerCode,
      preferredDate: session.date,
      preferredTime: session.localTime,
      venue: venueDisplay,
      partySize: cleanParty,
      visitorName: cleanName,
      visitorEmail: visitorEmail?.trim() || undefined,
      visitorPhone: visitorPhone?.trim() || undefined,
      personalNote: personalNote?.trim() || undefined,
      sessionId: session.id,
      clientRequestId,
      replyDeadlineIso,
      structuredNotes: `${header}\n${bodyLines.join('\n')}`,
    };
  }

  const fulfilment = deliveryOffer?.fulfilmentPartnerName || 'Confirmed fulfilment partner';
  const dateStr = preferredDate || new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  const timeStr = preferredTime || '14:00';
  const area = deliveryOffer?.areaServed || defaultArea;
  const header = `[Guest: ${cleanName} | Party: ${cleanParty} | Lang: ${cleanLang} | Date: ${dateStr} ${timeStr} | Flex: Flexible | Transport: Delivery | Pickup: ${area}]`;
  const bodyLines = [
    `${brandLabel} Delivery Enquiry: ${producer.productName} (Made in ${originDisplay})`,
    `Fulfilment Partner: ${fulfilment}`,
    `Area served: ${area}`,
    deliveryOffer?.whatTheySupply ? `Offer scope: ${deliveryOffer.whatTheySupply}` : '',
    deliveryOffer?.leadTime ? `Lead time: ${deliveryOffer.leadTime}` : '',
    deliveryOffer?.minimumOrder ? `Minimum order: ${deliveryOffer.minimumOrder}` : '',
    deliveryOffer?.deliveryFee ? `Delivery fee: ${deliveryOffer.deliveryFee}` : '',
    personalNote?.trim() ? `Visitor note: ${personalNote.trim()}` : '',
    'Partner confirms stock, timing, and total price directly with the visitor (IDEMO takes no commission).',
  ].filter(Boolean);

  return {
    producerId: producer.id,
    producerName: producer.productName,
    originDisplay,
    kind: 'delivery',
    linkedRecommendationId,
    fulfilmentPartnerName: fulfilment,
    fulfilmentPartnerCode: deliveryOffer?.fulfilmentPartnerCode,
    preferredDate: dateStr,
    preferredTime: timeStr,
    venue: area,
    partySize: cleanParty,
    visitorName: cleanName,
    visitorEmail: visitorEmail?.trim() || undefined,
    visitorPhone: visitorPhone?.trim() || undefined,
    personalNote: personalNote?.trim() || undefined,
    deliveryOfferId: deliveryOffer?.id,
    structuredNotes: `${header}\n${bodyLines.join('\n')}`,
  };
}
