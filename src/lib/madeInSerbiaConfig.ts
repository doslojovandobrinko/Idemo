/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Recommendation } from '../types';
import type { CuratedTimeBoxedPlan } from './timeBoxedPlanEngine';

export type MadeInSerbiaLang = 'en' | 'sr' | 'es' | 'de' | 'ru' | 'zh';

export type MadeInSerbiaRegionId =
  | 'all'
  | 'vojvodina'
  | 'west_serbia'
  | 'belgrade'
  | 'sumadija'
  | 'east_serbia'
  | 'south_serbia';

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
  text: Record<MadeInSerbiaLang, string>;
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
  productName: string;
  /** Named maker shown only when verified (makerVerified === true) */
  namedMaker?: string;
  makerVerified: boolean;
  /** Actual place of production (always displayed separately from stockist / venue / delivery partner) */
  originPlace: string;
  originRegionId: Exclude<MadeInSerbiaRegionId, 'all'>;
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
  regions: Record<MadeInSerbiaRegionId, string>;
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
};

export function normalizeMadeInSerbiaLang(language?: string): MadeInSerbiaLang {
  const code = String(language || 'en').toLowerCase().slice(0, 2);
  if (code === 'sr' || code === 'es' || code === 'de' || code === 'ru' || code === 'zh') {
    return code;
  }
  return 'en';
}

export function getMadeInSerbiaCopy(language?: string): MadeInSerbiaCopy {
  return MADE_IN_SERBIA_COPY[normalizeMadeInSerbiaLang(language)];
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
  regionId: Exclude<MadeInSerbiaRegionId, 'all'> | null;
  producers: MadeInSerbiaProducer[];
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
  options?: { maxCurated?: number; maxRegional?: number }
): RecommendationMadeInSerbiaResolution {
  const maxCurated = options?.maxCurated ?? 2;
  const maxRegional = options?.maxRegional ?? 1;

  const curated = getLinkedProducersForRecommendation(recommendation.id, producers);
  if (curated.length > 0) {
    return {
      tier: 'curated',
      regionId: curated[0].originRegionId,
      producers: curated.slice(0, Math.max(1, maxCurated)),
    };
  }

  const inferredRegion = inferRecommendationMadeInSerbiaRegion(recommendation);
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

  if (kind === 'tasting' && session) {
    const venueDisplay = [session.venueName, session.venueCity].filter(Boolean).join(', ');
    const fulfilment = session.fulfilmentPartnerName || session.hostName;
    const header = `[Guest: ${cleanName} | Party: ${cleanParty} | Lang: ${cleanLang} | Date: ${session.date} ${session.localTime} | Flex: Fixed session | Transport: Self-arranged | Pickup: ${venueDisplay}]`;
    const bodyLines = [
      `Made in Serbia Tasting Request: ${producer.productName} (Made in ${originDisplay})`,
      `Session: ${session.date} at ${session.localTime} (${session.timezone || 'Europe/Belgrade'})`,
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
  const area = deliveryOffer?.areaServed || 'Belgrade';
  const header = `[Guest: ${cleanName} | Party: ${cleanParty} | Lang: ${cleanLang} | Date: ${dateStr} ${timeStr} | Flex: Flexible | Transport: Delivery | Pickup: ${area}]`;
  const bodyLines = [
    `Made in Serbia Delivery Enquiry: ${producer.productName} (Made in ${originDisplay})`,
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
