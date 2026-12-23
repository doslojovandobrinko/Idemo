/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES VISITOR DISCOVERY & 4-STAGE DISCLOSURE COPY (GATE 3C)
 *
 * Complete 7-language localisation (en, sr, de, es, hu, ru, zh) and
 * differentiated editorial descriptions per active anonymous offer.
 * Preserves IDEMO's calm, understated, luxury editorial tone with zero hype.
 */

import {
  type AvailabilityPattern,
  type BoardBasis,
  type EscapeCurrency,
  type ExperienceCategory,
  type HospitalityProfileDraft,
  type PropertyCategory,
  type PublicPrivateEscapeCardPreview,
  type StarClassification,
  type SupportedLang,
  getMacroRegionLabel,
  getPrivateEscapesCopy,
  normalizeSupportedLang,
} from './privateEscapesConfig';

export type PrivateEscapeInquiryStatus =
  | 'submitted'
  | 'hotel_responded'
  | 'visitor_confirmed'
  | 'visitor_declined'
  | 'hotel_declined';

export type PrivateEscapeDisclosureStage =
  | 'locked_pre_response'
  | 'stage_3_proposal'
  | 'stage_4_confirmed'
  | 'hotel_declined'
  | 'visitor_declined';

/**
 * Immutable snapshot of applicable commercial terms and approved hospitality
 * credentials captured at the moment a visitor submits an inquiry.
 * Subsequent offer edits, pauses, resumes, or closures NEVER alter this snapshot.
 */
export interface PrivateEscapeCommercialSnapshot {
  offer_id: string;
  public_code: string;
  country_code: string;
  region_code: string;
  experience_category: ExperienceCategory;
  duration_nights: number;
  day_spa_access_duration_minutes: number | null;
  day_spa_access_label: string | null;
  occupancy_adults: number;
  occupancy_children: number;
  board_basis: BoardBasis;
  inclusions: string[];
  stay_window_start: string;
  stay_window_end: string;
  availability_pattern: AvailabilityPattern;
  currency_code: EscapeCurrency;
  regular_price_minor: number;
  preferential_price_minor: number;
  monetary_saving_minor: number;
  discount_percent: number;
  mandatory_charges_summary: string;
  cancellation_conditions: string;
  reference_price_basis: string;
  internal_hotel_ref: string;
  property_name_snapshot: string;
  property_intro_snapshot: string;
  hospitality_profile_snapshot: HospitalityProfileDraft;
  reservation_phone_snapshot: string | null;
  reservation_email_snapshot: string | null;
  official_website_snapshot: string | null;
  reservation_instructions_snapshot: string | null;
  snapshot_captured_at: string;
  private_label_snapshot?: string | null;
}

export interface VisitorPrivateEscapeInquiryInput {
  offerId: string;
  countryCode: string;
  visitorPreferredName: string;
  preferredArrivalDate: string;
  requestedAdults: number;
  requestedChildren: number;
  visitorNote?: string;
  /** Private visitor contact for live inquiry record (never shared with the property) */
  visitorEmail?: string;
  visitorPhone?: string;
  preferredLanguage?: string;
  /** Optional Stage 1 public card context used to compute exact UTC stay dates & local Stage 2 tracking */
  offerCard?: PublicPrivateEscapeCardPreview;
}

/**
 * Strict 4-Stage Visitor Disclosure Projection.
 * Mirrors supabase/functions/private_escapes/commercial.ts#projectPrivateEscapeVisitorDisclosure.
 *
 * - Stage 2 (locked_pre_response): anonymous summary only; identity, photos, prices, and contacts are null/empty.
 * - Stage 3 (stage_3_proposal): approved property identity, photos, and immutable commercial terms; contacts/reference strictly null.
 * - Stage 4 (stage_4_confirmed): releases direct reservation phone, email, website, instructions, and confidential reference.
 */
export interface VisitorPrivateEscapeDisclosure {
  inquiry_id: string;
  reference_code: string;
  offer_id: string;
  offer_public_code: string;
  country_code: string;
  status: PrivateEscapeInquiryStatus;
  disclosure_stage: PrivateEscapeDisclosureStage;
  created_at: string;
  updated_at: string;
  response_deadline_at: string;
  hotel_responded_at: string | null;
  visitor_decided_at: string | null;

  // Visitor request details
  visitor_preferred_name: string;
  preferred_arrival_date: string;
  requested_adults: number;
  requested_children: number;
  visitor_note: string | null;

  // Stage 1 public attributes (immutable from submission snapshot)
  region_code: string;
  experience_category: ExperienceCategory;
  duration_nights: number;
  day_spa_access_duration_minutes: number | null;
  day_spa_access_label: string | null;
  board_basis: BoardBasis;
  inclusions: string[];
  stay_window_start: string;
  stay_window_end: string;
  availability_pattern: AvailabilityPattern;
  discount_percent: number;

  // Stage 3 revealed fields (strictly null / empty during Stage 2)
  partner_name: string | null;
  introduction: string | null;
  property_category: PropertyCategory | null;
  star_classification: StarClassification | null;
  accommodation_categories: string[];
  facilities: string[];
  property_photos: string[];
  hotel_response_note: string | null;
  commercial_terms: {
    currency_code: EscapeCurrency;
    regular_price_minor: number;
    preferential_price_minor: number;
    monetary_saving_minor: number;
    discount_percent: number;
    mandatory_charges_summary: string;
    cancellation_conditions: string;
    snapshot_captured_at: string;
  } | null;

  // Stage 4 confidential handoff fields (strictly null prior to mutual handshake)
  contact_phone: string | null;
  contact_email: string | null;
  official_website: string | null;
  reservation_instructions: string | null;
  confidential_reference: string | null;
  confirmation_type: 'direct_property_introduction' | null;
  handoff_notice: string | null;

  /** Active server inquiry_matches.id when available (used for live Stage 3 confirm/decline) */
  match_id?: string | null;

  /** True only in DEV ?pe_demo=1 isolated demonstration environment */
  is_simulated_demo?: boolean;
}

export interface PartnerPrivateEscapeInquiryView {
  inquiry_id: string;
  reference_code: string;
  offer_id: string;
  offer_public_code: string;
  offer_private_label: string | null;
  country_code: string;
  status: PrivateEscapeInquiryStatus;
  created_at: string;
  updated_at: string;
  response_deadline_at: string;
  hotel_responded_at: string | null;
  visitor_decided_at: string | null;
  partner_acknowledged_at: string | null;
  visitor_preferred_name: string;
  preferred_arrival_date: string;
  requested_adults: number;
  requested_children: number;
  visitor_note: string | null;
  hotel_response_note: string | null;
  snapshot: PrivateEscapeCommercialSnapshot;
  /** Live server inquiry_matches.id when fetched from partner_resolution */
  match_id?: string | null;
}

export const STAGE_4_HANDOFF_EXACT_EN =
  'Introduction confirmed. Contact the property directly to complete your reservation.';

export interface PrivateEscapesVisitorCopy {
  homeEntryTitle: (count: number) => string;
  homeEntrySubtitle: (maxDiscount: number, count: number) => string;
  homeCardTitle: string;
  homeCardSubtitle: string;
  homeCardMeta: (count: number, maxDiscount: number) => string;
  modalEyebrow: string;
  modalTitle: string;
  modalSubtitle: string;
  tabAvailable: (count: number) => string;
  tabMyRequests: (count: number) => string;
  noActiveOffersNotice: string;
  simulatedDemoPrivacyBanner: string;

  // Stage 2 Anonymous Inquiry Form
  inquiryFormHeading: string;
  inquiryFormNotice: string;
  preferredNameLabel: string;
  preferredNamePlaceholder: string;
  privateContactLabel: string;
  privateContactPlaceholder: string;
  privateContactHint: string;
  preferredDateLabel: string;
  adultsLabel: string;
  childrenLabel: string;
  optionalNoteLabel: string;
  optionalNotePlaceholder: string;
  submitInquiryBtn: string;
  cancelBtn: string;
  nameRequiredError: string;
  contactRequiredError: string;
  dateWindowError: string;

  // Stage Labels & Statuses
  stage2Badge: string;
  stage2Title: string;
  stage2Body: string;
  stage2LockedNotice: string;
  stage3Badge: string;
  stage3Title: string;
  stage3Subtitle: string;
  stage4Badge: string;
  stage4HandoffHeadline: string;
  stage4NotBookingNote: string;
  declinedByHotelBadge: string;
  declinedByHotelBody: string;
  declinedByVisitorBadge: string;
  declinedByVisitorBody: string;

  // Stage 3 Commercial & Property Details
  propertyDetailsHeading: string;
  accommodationHeading: string;
  facilitiesHeading: string;
  propertyPhotosHeading: string;
  commercialTermsHeading: string;
  regularPriceLabel: string;
  preferentialPriceLabel: string;
  yourSavingLabel: string;
  mandatoryChargesLabel: string;
  cancellationLabel: string;
  hotelNoteLabel: string;
  snapshotPreservedNote: string;
  confirmHandshakeBtn: string;
  declineOfferBtn: string;

  // Stage 4 Direct Reservation Handoff
  directReservationHeading: string;
  reservationPhoneLabel: string;
  reservationEmailLabel: string;
  officialWebsiteLabel: string;
  reservationInstructionsLabel: string;
  confidentialRefLabel: string;
  copyRefBtn: string;
  copiedLabel: string;
  referenceLabel: string;
  requestedStayLabel: string;

  // Planner Preserved Inquiries Panel
  plannerSectionEyebrow: string;
  plannerSectionTitle: string;
  plannerSectionSubtitle: string;
  plannerReviewAction: string;
  plannerViewHandoffAction: string;
  plannerViewStatusAction: string;

  // Partner (UNO1) Inquiry Queue in PartnerPrivateEscapesSection
  partnerInquiriesHeading: string;
  partnerInquiriesSubtitle: string;
  partnerStatusNew: string;
  partnerStatusAwaitingVisitor: string;
  partnerStatusConfirmed: string;
  partnerStatusDeclined: string;
  partnerWelcomeNoteLabel: string;
  partnerWelcomeNotePlaceholder: string;
  partnerRespondPositiveBtn: string;
  partnerDeclineBtn: string;
  partnerAwaitingVisitorNotice: string;
  partnerConfirmedBannerTitle: string;
  partnerConfirmedBannerBody: string;
  partnerAcknowledgeBtn: string;
  partnerAcknowledgedLabel: string;
  partnerOfferRemainsLiveNote: string;
}

const EN_VISITOR: PrivateEscapesVisitorCopy = {
  homeEntryTitle: (count) => `Private Escapes (${count})`,
  homeEntrySubtitle: (maxDiscount, count) =>
    count === 1
      ? `Up to ${maxDiscount}% private saving · Identity revealed upon hotel response`
      : `${count} discreet hospitality offers · Up to ${maxDiscount}% private saving`,
  homeCardTitle: 'Private Escapes',
  homeCardSubtitle: 'Exceptional stays. Privately offered.',
  homeCardMeta: (count, maxDiscount) => `${count} available · Up to ${maxDiscount}% savings`,
  modalEyebrow: 'Discreet Hospitality Offers',
  modalTitle: 'Private Escapes',
  modalSubtitle:
    'Selected luxury hotels, boutique stays, resorts and spas sharing preferential rates privately. Zero commission. Direct relationship with the property.',
  tabAvailable: (count) => `Available Escapes (${count})`,
  tabMyRequests: (count) => `My Requests (${count})`,
  noActiveOffersNotice: 'No active Private Escapes are available for this destination right now.',
  simulatedDemoPrivacyBanner:
    'Development preview demonstration (UNO1): privacy stages are simulated locally in this browser. In production, property identity, pricing, photos, and reservation contacts are strictly withheld server-side until each disclosure stage.',

  inquiryFormHeading: 'Request this private offer',
  inquiryFormNotice:
    'Your request is sent anonymously without registration or payment. The property has up to 12 hours to confirm availability and reveal its identity, photographs, and preferential price.',
  preferredNameLabel: 'Preferred name',
  preferredNamePlaceholder: 'e.g. Elena',
  privateContactLabel: 'Private contact (email or phone)',
  privateContactPlaceholder: 'e.g. elena@example.com or +381 60 123 4567',
  privateContactHint: 'Kept private for your inquiry record only — never shared with the property.',
  preferredDateLabel: 'Preferred arrival / date',
  adultsLabel: 'Adults',
  childrenLabel: 'Children',
  optionalNoteLabel: 'Optional note for the property',
  optionalNotePlaceholder: 'e.g. Late arrival, spa time preference, quiet room',
  submitInquiryBtn: 'Send anonymous request',
  cancelBtn: 'Cancel',
  nameRequiredError: 'Please enter your preferred name.',
  contactRequiredError: 'Please enter an email address or phone number for your private inquiry record.',
  dateWindowError: 'Please choose a date within the offer stay window.',

  stage2Badge: 'Stage 2 · Awaiting property response',
  stage2Title: 'Anonymous inquiry sent',
  stage2Body:
    'The hospitality partner has up to 12 hours to confirm availability. Property identity, photographs, and exact preferential pricing remain concealed until a positive response arrives.',
  stage2LockedNotice: 'Identity, property photographs, prices, and direct contacts are currently withheld.',
  stage3Badge: 'Stage 3 · Property responded',
  stage3Title: 'Review property & commercial terms',
  stage3Subtitle:
    'The property confirmed availability for your request. Review the full property identity, photographs, and binding commercial terms below before completing the mutual introduction.',
  stage4Badge: 'Stage 4 · Introduction confirmed',
  stage4HandoffHeadline: STAGE_4_HANDOFF_EXACT_EN,
  stage4NotBookingNote:
    'IDEMO facilitates the direct introduction only and does not process payments or hold bookings. Your reservation is finalised directly with the property using the reference below.',
  declinedByHotelBadge: 'Unavailable for requested dates',
  declinedByHotelBody:
    'The property could not accommodate these dates. Your inquiry record remains preserved in your history.',
  declinedByVisitorBadge: 'Introduction declined',
  declinedByVisitorBody:
    'You declined this private offer. Direct reservation contact details were not released.',

  propertyDetailsHeading: 'Approved property profile',
  accommodationHeading: 'Accommodation categories',
  facilitiesHeading: 'Facilities',
  propertyPhotosHeading: 'Private property photographs',
  commercialTermsHeading: 'Locked commercial terms',
  regularPriceLabel: 'Regular comparable rate',
  preferentialPriceLabel: 'Preferential IDEMO rate',
  yourSavingLabel: 'Private saving',
  mandatoryChargesLabel: 'Mandatory charges',
  cancellationLabel: 'Cancellation conditions',
  hotelNoteLabel: 'Message from the property',
  snapshotPreservedNote: 'These terms were locked when your inquiry was submitted and cannot change retrospectively.',
  confirmHandshakeBtn: 'Confirm introduction & reveal reservation desk',
  declineOfferBtn: 'Decline offer',

  directReservationHeading: 'Direct reservation details',
  reservationPhoneLabel: 'Reservation telephone',
  reservationEmailLabel: 'Reservation email',
  officialWebsiteLabel: 'Official website',
  reservationInstructionsLabel: 'Direct reservation instructions',
  confidentialRefLabel: 'Confidential redemption reference',
  copyRefBtn: 'Copy reference',
  copiedLabel: 'Copied',
  referenceLabel: 'Inquiry ref',
  requestedStayLabel: 'Requested date',

  plannerSectionEyebrow: 'Direct Hospitality Introductions',
  plannerSectionTitle: 'Your Private Escape Requests',
  plannerSectionSubtitle:
    'Your submitted inquiries and locked commercial terms remain preserved here even if an offer is later paused or closed.',
  plannerReviewAction: 'Review property & terms',
  plannerViewHandoffAction: 'View reservation details',
  plannerViewStatusAction: 'View request status',

  partnerInquiriesHeading: 'Private Escape Guest Inquiries',
  partnerInquiriesSubtitle:
    'Respond within 12 hours. A positive response reveals your approved property profile, photos, and locked pricing to the guest for final handshake.',
  partnerStatusNew: 'Awaiting your response (12h window)',
  partnerStatusAwaitingVisitor: 'Property & terms revealed · Awaiting guest confirmation',
  partnerStatusConfirmed: 'Mutual handshake completed',
  partnerStatusDeclined: 'Closed / Declined',
  partnerWelcomeNoteLabel: 'Optional personal note for the guest',
  partnerWelcomeNotePlaceholder: 'e.g. We would be pleased to welcome you for your selected dates.',
  partnerRespondPositiveBtn: 'Accept & reveal property & offer terms',
  partnerDeclineBtn: 'Decline',
  partnerAwaitingVisitorNotice:
    'Your property identity, approved photos, and locked preferential terms have been revealed to the guest. Reservation contacts will be released once the guest confirms the introduction.',
  partnerConfirmedBannerTitle: 'Guest confirmed — Direct reservation handoff released',
  partnerConfirmedBannerBody:
    'The guest has received your reservation desk contact details, instructions, and confidential reference to complete the booking directly with your property.',
  partnerAcknowledgeBtn: 'Acknowledge confirmation',
  partnerAcknowledgedLabel: 'Confirmation acknowledged',
  partnerOfferRemainsLiveNote:
    'Completing an introduction never withdraws your offer automatically. Use Pause or Close above whenever you wish to change availability.',
};

const SR_VISITOR: PrivateEscapesVisitorCopy = {
  homeEntryTitle: (count) => `Privatni begovi (${count})`,
  homeEntrySubtitle: (maxDiscount, count) =>
    count === 1
      ? `Do ${maxDiscount}% privatne uštede · Identitet hotela nakon odgovora`
      : `${count} diskretne hotelske ponude · Do ${maxDiscount}% privatne uštede`,
  homeCardTitle: 'Privatni begovi',
  homeCardSubtitle: 'Izuzetni boravci. Ponuđeni privatno.',
  homeCardMeta: (count, maxDiscount) => `${count} dostupno · Do ${maxDiscount}% uštede`,
  modalEyebrow: 'Diskretne ugostiteljske ponude',
  modalTitle: 'Privatni begovi',
  modalSubtitle:
    'Odabrani luksuzni hoteli, butik smeštaji, rizorti i spa centri sa povlašćenim cenama bez provizije. Direktan odnos sa objektom.',
  tabAvailable: (count) => `Aktivne ponude (${count})`,
  tabMyRequests: (count) => `Moji upiti (${count})`,
  noActiveOffersNotice: 'Trenutno nema aktivnih Privatnih begova za ovu destinaciju.',
  simulatedDemoPrivacyBanner:
    'Demonstracija u razvojnom pregledu (UNO1): faze otkrivanja su simulirane lokalno u ovom pregledaču. U produkciji server strogo čuva identitet objekta, cene, fotografije i kontakte do svake faze.',

  inquiryFormHeading: 'Zatražite ovu privatnu ponudu',
  inquiryFormNotice:
    'Upit se šalje anonimno bez registracije i plaćanja. Objekat ima do 12 sati da potvrdi raspoloživost i otkrije identitet, fotografije i povlašćenu cenu.',
  preferredNameLabel: 'Vaše ime',
  preferredNamePlaceholder: 'npr. Jelena',
  privateContactLabel: 'Privatni kontakt (email ili telefon)',
  privateContactPlaceholder: 'npr. jelena@primer.rs ili +381 60 123 4567',
  privateContactHint: 'Čuva se isključivo za vaš privatni zapis upita — nikada se ne deli sa objektom.',
  preferredDateLabel: 'Željeni datum dolaska',
  adultsLabel: 'Odrasli',
  childrenLabel: 'Deca',
  optionalNoteLabel: 'Opciono zapažanje za objekat',
  optionalNotePlaceholder: 'npr. Kasniji dolazak, željeni termin za spa, mirnija soba',
  submitInquiryBtn: 'Pošalji anonimni upit',
  cancelBtn: 'Otkaži',
  nameRequiredError: 'Unesite vaše ime.',
  contactRequiredError: 'Unesite email adresu ili broj telefona za vaš privatni zapis upita.',
  dateWindowError: 'Izaberite datum unutar perioda važenja ponude.',

  stage2Badge: 'Faza 2 · Čeka se odgovor objekta',
  stage2Title: 'Anonimni upit je poslat',
  stage2Body:
    'Ugostiteljski partner ima do 12 sati da potvrdi dostupnost. Identitet objekta, fotografije i tačna povlašćena cena ostaju skriveni do pozitivnog odgovora.',
  stage2LockedNotice: 'Identitet objekta, fotografije, cene i direktni kontakti su trenutno zaštićeni.',
  stage3Badge: 'Faza 3 · Objekat je odgovorio',
  stage3Title: 'Pregledajte objekat i komercijalne uslove',
  stage3Subtitle:
    'Objekat je potvrdio raspoloživost za vaš upit. Pregledajte identitet hotela, fotografije i zaključane uslove pre obostrane potvrde upoznavanja.',
  stage4Badge: 'Faza 4 · Upoznavanje potvrđeno',
  stage4HandoffHeadline:
    'Upoznavanje je potvrđeno. Kontaktirajte objekat direktno kako biste dovršili rezervaciju.',
  stage4NotBookingNote:
    'IDEMO obezbeđuje isključivo direktno povezivanje i ne obrađuje uplate niti potvrđuje rezervacije. Rezervaciju završavate direktno sa objektom uz poverljivu referencu ispod.',
  declinedByHotelBadge: 'Nedostupno za tražene datume',
  declinedByHotelBody:
    'Objekat nije u mogućnosti da prihvati tražene datume. Zapis vašeg upita ostaje sačuvan u istoriji.',
  declinedByVisitorBadge: 'Ponuda odbijena',
  declinedByVisitorBody:
    'Odbili ste ovu privatnu ponudu. Direktni kontakti za rezervaciju nisu prosleđeni.',

  propertyDetailsHeading: 'Odobreni profil objekta',
  accommodationHeading: 'Kategorije smeštaja',
  facilitiesHeading: 'Sadržaji objekta',
  propertyPhotosHeading: 'Privatne fotografije objekta',
  commercialTermsHeading: 'Zaključani komercijalni uslovi',
  regularPriceLabel: 'Redovna uporediva cena',
  preferentialPriceLabel: 'Povlašćena IDEMO cena',
  yourSavingLabel: 'Privatna ušteda',
  mandatoryChargesLabel: 'Obavezne doplate',
  cancellationLabel: 'Uslovi otkazivanja',
  hotelNoteLabel: 'Poruka iz objekta',
  snapshotPreservedNote: 'Ovi uslovi su zaključani u trenutku slanja upita i ne mogu se naknadno menjati.',
  confirmHandshakeBtn: 'Potvrdi upoznavanje i prikaži službu rezervacija',
  declineOfferBtn: 'Odbij ponudu',

  directReservationHeading: 'Podaci za direktnu rezervaciju',
  reservationPhoneLabel: 'Telefon za rezervacije',
  reservationEmailLabel: 'Email za rezervacije',
  officialWebsiteLabel: 'Zvanični veb-sajt',
  reservationInstructionsLabel: 'Uputstvo za direktnu rezervaciju',
  confidentialRefLabel: 'Poverljiva referenca ponude',
  copyRefBtn: 'Kopiraj referencu',
  copiedLabel: 'Kopirano',
  referenceLabel: 'Šifra upita',
  requestedStayLabel: 'Traženi datum',

  plannerSectionEyebrow: 'Direktna hotelska upoznavanja',
  plannerSectionTitle: 'Vaši upiti za Privatne begove',
  plannerSectionSubtitle:
    'Poslati upiti i zaključani uslovi ostaju sačuvani ovde čak i ako objekat kasnije pauzira ili zatvori ponudu.',
  plannerReviewAction: 'Pregledaj objekat i uslove',
  plannerViewHandoffAction: 'Prikaži podatke za rezervaciju',
  plannerViewStatusAction: 'Prikaži status upita',

  partnerInquiriesHeading: 'Upiti gostiju · Privatni begovi',
  partnerInquiriesSubtitle:
    'Odgovorite u roku od 12 sati. Pozitivan odgovor otkriva gostu vaš odobreni profil, fotografije i zaključane cene za konačnu potvrdu.',
  partnerStatusNew: 'Čeka vaš odgovor (rok 12 sati)',
  partnerStatusAwaitingVisitor: 'Objekat i uslovi otkriveni · Čeka potvrdu gosta',
  partnerStatusConfirmed: 'Obostrano upoznavanje potvrđeno',
  partnerStatusDeclined: 'Zatvoreno / Odbijeno',
  partnerWelcomeNoteLabel: 'Opciona lična poruka za gosta',
  partnerWelcomeNotePlaceholder: 'npr. Biće nam zadovoljstvo da vas ugostimo u izabranom terminu.',
  partnerRespondPositiveBtn: 'Prihvati i otkrij objekat i uslove',
  partnerDeclineBtn: 'Odbij',
  partnerAwaitingVisitorNotice:
    'Identitet vašeg objekta, odobrene fotografije i zaključani uslovi otkriveni su gostu. Kontakti za rezervaciju biće prosleđeni kada gost potvrdi upoznavanje.',
  partnerConfirmedBannerTitle: 'Gost je potvrdio — Prosleđeni podaci za direktnu rezervaciju',
  partnerConfirmedBannerBody:
    'Gost je dobio kontakte vaše službe rezervacija, uputstvo i poverljivu referencu kako bi direktno završio rezervaciju u vašem objektu.',
  partnerAcknowledgeBtn: 'Potvrdi prijem obaveštenja',
  partnerAcknowledgedLabel: 'Potvrda evidentirana',
  partnerOfferRemainsLiveNote:
    'Potvrđeno upoznavanje nikada automatski ne povlači vašu ponudu. Koristite Pauziraj ili Zatvori iznad kad god želite izmenu dostupnosti.',
};

function makeVisitorOverlay(
  overrides: Partial<PrivateEscapesVisitorCopy>
): PrivateEscapesVisitorCopy {
  return { ...EN_VISITOR, ...overrides };
}

const DE_VISITOR = makeVisitorOverlay({
  homeEntryTitle: (count) => `Private Escapes (${count})`,
  homeEntrySubtitle: (maxDiscount, count) =>
    count === 1
      ? `Bis zu ${maxDiscount}% privater Vorteil · Hotelname nach Antwort`
      : `${count} diskrete Hotelangebote · Bis zu ${maxDiscount}% privater Vorteil`,
  homeCardTitle: 'Private Escapes',
  homeCardSubtitle: 'Außergewöhnliche Aufenthalte. Privat angeboten.',
  homeCardMeta: (count, maxDiscount) => `${count} verfügbar · Bis zu ${maxDiscount}% Vorteil`,
  modalEyebrow: 'Diskrete Hotelangebote',
  modalTitle: 'Private Escapes',
  modalSubtitle:
    'Ausgewählte Luxushotels, Boutique-Häuser, Resorts und Spas mit privaten Vorzugskonditionen. Ohne Provision, direkter Kontakt.',
  tabAvailable: (count) => `Verfügbare Angebote (${count})`,
  tabMyRequests: (count) => `Meine Anfragen (${count})`,
  noActiveOffersNotice: 'Für dieses Reiseziel sind derzeit keine aktiven Private Escapes verfügbar.',
  inquiryFormHeading: 'Dieses private Angebot anfragen',
  inquiryFormNotice:
    'Ihre Anfrage erfolgt anonym ohne Registrierung oder Zahlung. Das Haus hat bis zu 12 Stunden Zeit, die Verfügbarkeit zu bestätigen und Identität, Fotos sowie Vorzugspreis offenzulegen.',
  preferredNameLabel: 'Ihr Name',
  privateContactLabel: 'Privater Kontakt (E-Mail oder Telefon)',
  privateContactHint: 'Nur für Ihren privaten Anfragenachweis — wird niemals an das Haus weitergegeben.',
  contactRequiredError: 'Bitte geben Sie eine E-Mail-Adresse oder Telefonnummer an.',
  preferredDateLabel: 'Gewünschtes Anreisedatum',
  adultsLabel: 'Erwachsene',
  childrenLabel: 'Kinder',
  optionalNoteLabel: 'Optionale Notiz für das Haus',
  submitInquiryBtn: 'Anonyme Anfrage senden',
  cancelBtn: 'Abbrechen',
  stage2Badge: 'Stufe 2 · Warten auf Antwort des Hauses',
  stage2Title: 'Anonyme Anfrage gesendet',
  stage3Badge: 'Stufe 3 · Positive Antwort erhalten',
  stage3Title: 'Haus & Konditionen prüfen',
  stage4Badge: 'Stufe 4 · Vorstellung bestätigt',
  stage4HandoffHeadline:
    'Vorstellung bestätigt. Kontaktieren Sie das Haus direkt, um Ihre Reservierung abzuschließen.',
  stage4NotBookingNote:
    'IDEMO vermittelt ausschließlich den direkten Kontakt und nimmt keine Buchungen oder Zahlungen entgegen.',
  regularPriceLabel: 'Regulärer Vergleichspreis',
  preferentialPriceLabel: 'Privater IDEMO-Vorzugspreis',
  yourSavingLabel: 'Private Ersparnis',
  mandatoryChargesLabel: 'Verbindliche Nebenkosten',
  cancellationLabel: 'Stornierungsbedingungen',
  confirmHandshakeBtn: 'Vorstellung bestätigen & Reservierungskontakt freigeben',
  declineOfferBtn: 'Angebot ablehnen',
  directReservationHeading: 'Direkte Reservierungskontakte',
  confidentialRefLabel: 'Vertrauliche Referenz',
  copyRefBtn: 'Referenz kopieren',
  copiedLabel: 'Kopiert',
  plannerSectionTitle: 'Ihre Private-Escapes-Anfragen',
  plannerReviewAction: 'Haus & Konditionen prüfen',
  plannerViewHandoffAction: 'Reservierungsdaten ansehen',
  plannerViewStatusAction: 'Anfragestatus ansehen',
  partnerInquiriesHeading: 'Private Escapes · Gästeanfragen',
  partnerRespondPositiveBtn: 'Zusagen & Profil sowie Konditionen freigeben',
  partnerDeclineBtn: 'Ablehnen',
  partnerAcknowledgeBtn: 'Bestätigung quittieren',
});

const ES_VISITOR = makeVisitorOverlay({
  homeEntryTitle: (count) => `Escapadas Privadas (${count})`,
  homeEntrySubtitle: (maxDiscount, count) =>
    count === 1
      ? `Hasta ${maxDiscount}% de ahorro privado · Identidad revelada tras respuesta`
      : `${count} ofertas hoteleras discretas · Hasta ${maxDiscount}% de ahorro`,
  homeCardTitle: 'Escapadas Privadas',
  homeCardSubtitle: 'Estancias excepcionales. Ofrecidas en privado.',
  homeCardMeta: (count, maxDiscount) =>
    count === 1
      ? `1 disponible · Hasta ${maxDiscount}% de ahorro`
      : `${count} disponibles · Hasta ${maxDiscount}% de ahorro`,
  modalEyebrow: 'Ofertas hoteleras discretas',
  modalTitle: 'Escapadas Privadas',
  modalSubtitle:
    'Hoteles de lujo, boutique, resorts y spas seleccionados con tarifas preferentes privadas. Sin comisiones y trato directo.',
  tabAvailable: (count) => `Escapadas disponibles (${count})`,
  tabMyRequests: (count) => `Mis solicitudes (${count})`,
  noActiveOffersNotice: 'No hay Escapadas Privadas activas para este destino en este momento.',
  inquiryFormHeading: 'Solicitar esta oferta privada',
  inquiryFormNotice:
    'Su solicitud se envía de forma anónima, sin registro ni pago. El establecimiento dispone de hasta 12 horas para responder y revelar su identidad, fotografías y precio preferente.',
  preferredNameLabel: 'Nombre preferido',
  privateContactLabel: 'Contacto privado (correo o teléfono)',
  privateContactHint: 'Solo para su registro privado — nunca se comparte con el establecimiento.',
  contactRequiredError: 'Introduzca un correo electrónico o número de teléfono.',
  preferredDateLabel: 'Fecha de llegada preferida',
  adultsLabel: 'Adultos',
  childrenLabel: 'Niños',
  optionalNoteLabel: 'Nota opcional para el establecimiento',
  submitInquiryBtn: 'Enviar solicitud anónima',
  cancelBtn: 'Cancelar',
  stage2Badge: 'Etapa 2 · Esperando respuesta del establecimiento',
  stage2Title: 'Solicitud anónima enviada',
  stage3Badge: 'Etapa 3 · El establecimiento respondió',
  stage3Title: 'Revisar alojamiento y condiciones',
  stage4Badge: 'Etapa 4 · Presentación confirmada',
  stage4HandoffHeadline:
    'Presentación confirmada. Contacte directamente con el establecimiento para completar su reserva.',
  stage4NotBookingNote:
    'IDEMO facilita únicamente la presentación directa y no gestiona reservas ni pagos.',
  regularPriceLabel: 'Tarifa habitual comparable',
  preferentialPriceLabel: 'Tarifa preferente IDEMO',
  yourSavingLabel: 'Ahorro privado',
  mandatoryChargesLabel: 'Cargos obligatorios',
  cancellationLabel: 'Condiciones de cancelación',
  confirmHandshakeBtn: 'Confirmar presentación y ver contacto de reservas',
  declineOfferBtn: 'Rechazar oferta',
  directReservationHeading: 'Datos de reserva directa',
  confidentialRefLabel: 'Referencia confidencial',
  copyRefBtn: 'Copiar referencia',
  copiedLabel: 'Copiado',
  plannerSectionTitle: 'Sus solicitudes de Escapadas Privadas',
  plannerReviewAction: 'Revisar alojamiento y condiciones',
  plannerViewHandoffAction: 'Ver datos de reserva',
  plannerViewStatusAction: 'Ver estado',
  partnerInquiriesHeading: 'Solicitudes de huéspedes · Escapadas Privadas',
  partnerRespondPositiveBtn: 'Aceptar y revelar alojamiento y condiciones',
  partnerDeclineBtn: 'Rechazar',
  partnerAcknowledgeBtn: 'Confirmar recepción',
});

const HU_VISITOR = makeVisitorOverlay({
  homeEntryTitle: (count) => `Privát kikapcsolódások (${count})`,
  homeEntrySubtitle: (maxDiscount, count) =>
    count === 1
      ? `Akár ${maxDiscount}% privát megtakarítás · Szállásnév válasz után`
      : `${count} diszkrét szállásajánlat · Akár ${maxDiscount}% privát megtakarítás`,
  homeCardTitle: 'Privát kikapcsolódások',
  homeCardSubtitle: 'Kivételes pihenések. Privát ajánlatként.',
  homeCardMeta: (count, maxDiscount) => `${count} elérhető · Akár ${maxDiscount}% megtakarítás`,
  modalEyebrow: 'Diszkrét szálláshely-ajánlatok',
  modalTitle: 'Privát kikapcsolódások',
  modalSubtitle:
    'Kiválasztott luxusszállodák, boutique hotelek és spa központok diszkrét kedvezményes ajánlatai. Jutalék nélkül, közvetlen kapcsolat.',
  tabAvailable: (count) => `Elérhető ajánlatok (${count})`,
  tabMyRequests: (count) => `Kéréseim (${count})`,
  noActiveOffersNotice: 'Ehhez az úti célhoz jelenleg nincs aktív Privát kikapcsolódás ajánlat.',
  inquiryFormHeading: 'Privát ajánlat kérése',
  inquiryFormNotice:
    'A kérés regisztráció és fizetés nélkül, anonim módon érkezik meg. A szálláshely 12 órán belül válaszol és fedi fel adatait, fotóit és kedvezményes árát.',
  preferredNameLabel: 'Az Ön neve',
  privateContactLabel: 'Privát elérhetőség (e-mail vagy telefon)',
  privateContactHint: 'Kizárólag az Ön saját nyilvántartásához — soha nem osztjuk meg a szálláshellyel.',
  contactRequiredError: 'Kérjük, adjon meg egy e-mail-címet vagy telefonszámot.',
  preferredDateLabel: 'Kívánt érkezési dátum',
  adultsLabel: 'Felnőttek',
  childrenLabel: 'Gyermekek',
  optionalNoteLabel: 'Opcionális megjegyzés a szálláshelynek',
  submitInquiryBtn: 'Anonim kérés küldése',
  cancelBtn: 'Mégse',
  stage2Badge: '2. szakasz · Szálláshely válaszára vár',
  stage2Title: 'Anonim kérés elküldve',
  stage3Badge: '3. szakasz · A szálláshely válaszolt',
  stage3Title: 'Szálláshely és feltételek áttekintése',
  stage4Badge: '4. szakasz · Bemutatkozás megerősítve',
  stage4HandoffHeadline:
    'Bemutatkozás megerősítve. A foglalás véglegesítéséhez lépjen kapcsolatba közvetlenül a szálláshellyel.',
  stage4NotBookingNote:
    'Az IDEMO kizárólag a közvetlen kapcsolatfelvételt segíti, nem kezel foglalást vagy fizetést.',
  regularPriceLabel: 'Hasonlítható listaár',
  preferentialPriceLabel: 'Kedvezményes IDEMO ár',
  yourSavingLabel: 'Privát megtakarítás',
  mandatoryChargesLabel: 'Kötelező díjak',
  cancellationLabel: 'Lemondási feltételek',
  confirmHandshakeBtn: 'Bemutatkozás megerősítése és elérhetőségek megnyitása',
  declineOfferBtn: 'Ajánlat elutasítása',
  directReservationHeading: 'Közvetlen foglalási adatok',
  confidentialRefLabel: 'Bizalmas hivatkozási kód',
  copyRefBtn: 'Kód másolása',
  copiedLabel: 'Másolva',
  plannerSectionTitle: 'Privát kikapcsolódás kérései',
  plannerReviewAction: 'Szállás és feltételek áttekintése',
  plannerViewHandoffAction: 'Foglalási adatok megnyitása',
  plannerViewStatusAction: 'Állapot megtekintése',
  partnerInquiriesHeading: 'Vendégkérések · Privát kikapcsolódások',
  partnerRespondPositiveBtn: 'Elfogadás és szállásadatok megosztása',
  partnerDeclineBtn: 'Elutasítás',
  partnerAcknowledgeBtn: 'Visszaigazolás nyugtázása',
});

const RU_VISITOR = makeVisitorOverlay({
  homeEntryTitle: (count) => `Private Escapes (${count})`,
  homeEntrySubtitle: (maxDiscount, count) =>
    count === 1
      ? `Приватная выгода до ${maxDiscount}% · Название после ответа отеля`
      : `${count} дискретных предложения · Выгода до ${maxDiscount}%`,
  homeCardTitle: 'Private Escapes',
  homeCardSubtitle: 'Исключительные отели. Приватное предложение.',
  homeCardMeta: (count, maxDiscount) => `${count} доступно · Выгода до ${maxDiscount}%`,
  modalEyebrow: 'Дискретные предложения отелей и спа',
  modalTitle: 'Private Escapes',
  modalSubtitle:
    'Отобранные отели, курорты и спа-центры с приватными условиями без комиссии. Прямой контакт с объектом.',
  tabAvailable: (count) => `Доступные предложения (${count})`,
  tabMyRequests: (count) => `Мои запросы (${count})`,
  noActiveOffersNotice: 'Для этого направления сейчас нет активных предложений Private Escapes.',
  inquiryFormHeading: 'Запросить приватное предложение',
  inquiryFormNotice:
    'Запрос отправляется анонимно без регистрации и оплаты. У объекта есть до 12 часов, чтобы подтвердить наличие и раскрыть название, фотографии и специальную цену.',
  preferredNameLabel: 'Ваше имя',
  privateContactLabel: 'Приватный контакт (email или телефон)',
  privateContactHint: 'Только для вашей записи запроса — никогда не передаётся объекту.',
  contactRequiredError: 'Укажите адрес электронной почты или номер телефона.',
  preferredDateLabel: 'Желаемая дата заезда',
  adultsLabel: 'Взрослые',
  childrenLabel: 'Дети',
  optionalNoteLabel: 'Пожелание для объекта (необязательно)',
  submitInquiryBtn: 'Отправить анонимный запрос',
  cancelBtn: 'Отмена',
  stage2Badge: 'Этап 2 · Ожидание ответа объекта',
  stage2Title: 'Анонимный запрос отправлен',
  stage3Badge: 'Этап 3 · Объект ответил',
  stage3Title: 'Проверьте объект и условия',
  stage4Badge: 'Этап 4 · Знакомство подтверждено',
  stage4HandoffHeadline:
    'Знакомство подтверждено. Свяжитесь с объектом напрямую, чтобы завершить бронирование.',
  stage4NotBookingNote:
    'IDEMO обеспечивает только прямое знакомство и не оформляет бронирования и платежи.',
  regularPriceLabel: 'Стандартная сопоставимая цена',
  preferentialPriceLabel: 'Специальная цена IDEMO',
  yourSavingLabel: 'Приватная выгода',
  mandatoryChargesLabel: 'Обязательные сборы',
  cancellationLabel: 'Условия отмены',
  confirmHandshakeBtn: 'Подтвердить знакомство и открыть контакты бронирования',
  declineOfferBtn: 'Отклонить предложение',
  directReservationHeading: 'Прямые контакты для бронирования',
  confidentialRefLabel: 'Конфиденциальный код предложения',
  copyRefBtn: 'Скопировать код',
  copiedLabel: 'Скопировано',
  plannerSectionTitle: 'Ваши запросы Private Escapes',
  plannerReviewAction: 'Посмотреть объект и условия',
  plannerViewHandoffAction: 'Открыть данные для бронирования',
  plannerViewStatusAction: 'Посмотреть статус',
  partnerInquiriesHeading: 'Запросы гостей · Private Escapes',
  partnerRespondPositiveBtn: 'Принять и раскрыть объект и условия',
  partnerDeclineBtn: 'Отклонить',
  partnerAcknowledgeBtn: 'Подтвердить получение',
});

const ZH_VISITOR = makeVisitorOverlay({
  homeEntryTitle: (count) => `私密礼遇 (${count})`,
  homeEntrySubtitle: (maxDiscount, count) =>
    count === 1
      ? `私享立省高达 ${maxDiscount}% · 酒店回应后揭晓`
      : `${count} 项低调精选礼遇 · 私享立省高达 ${maxDiscount}%`,
  homeCardTitle: '私密礼遇',
  homeCardSubtitle: '非凡居停，私密呈现。',
  homeCardMeta: (count, maxDiscount) => `${count} 项可选 · 最高立省 ${maxDiscount}%`,
  modalEyebrow: '低调奢华酒店与水疗礼遇',
  modalTitle: '私密礼遇 (Private Escapes)',
  modalSubtitle:
    '精选奢华酒店、精品居停、度假村与水疗中心私下分享的礼遇价格。零佣金，与酒店直接沟通。',
  tabAvailable: (count) => `可选礼遇 (${count})`,
  tabMyRequests: (count) => `我的申请 (${count})`,
  noActiveOffersNotice: '该目的地当前暂无可申请的私密礼遇。',
  inquiryFormHeading: '申请此私密礼遇',
  inquiryFormNotice:
    '申请无需注册或付款，匿名发送至酒店。酒店将在 12 小时内确认房态并私密揭晓酒店名称、真实照片及礼遇价格。',
  preferredNameLabel: '您的称呼',
  privateContactLabel: '私密联系方式（邮箱或电话）',
  privateContactHint: '仅用于保存您的个人申请记录，绝不会分享给酒店。',
  contactRequiredError: '请填写电子邮箱或联系电话。',
  preferredDateLabel: '期望入住 / 到访日期',
  adultsLabel: '成人',
  childrenLabel: '儿童',
  optionalNoteLabel: '给酒店的备注（选填）',
  submitInquiryBtn: '发送匿名申请',
  cancelBtn: '取消',
  stage2Badge: '第 2 阶段 · 等待酒店回应',
  stage2Title: '匿名申请已发送',
  stage3Badge: '第 3 阶段 · 酒店已积极回应',
  stage3Title: '查看酒店信息与礼遇条款',
  stage4Badge: '第 4 阶段 · 引荐已确认',
  stage4HandoffHeadline: '引荐已确认。请直接联系酒店以完成您的预订。',
  stage4NotBookingNote: 'IDEMO 仅提供直接引荐服务，不处理付款，也不代为确认预订。',
  regularPriceLabel: '常规可比价格',
  preferentialPriceLabel: 'IDEMO 礼遇价格',
  yourSavingLabel: '私享节省',
  mandatoryChargesLabel: '必缴费用说明',
  cancellationLabel: '取消政策',
  confirmHandshakeBtn: '确认引荐并获取直接预订方式',
  declineOfferBtn: '婉拒此礼遇',
  directReservationHeading: '酒店直接预订信息',
  confidentialRefLabel: '私密礼遇参考码',
  copyRefBtn: '复制参考码',
  copiedLabel: '已复制',
  plannerSectionTitle: '您的私密礼遇申请',
  plannerReviewAction: '查看酒店与条款',
  plannerViewHandoffAction: '查看预订信息',
  plannerViewStatusAction: '查看状态',
  partnerInquiriesHeading: '宾客申请 · 私密礼遇',
  partnerRespondPositiveBtn: '接受并向宾客展示酒店信息与条款',
  partnerDeclineBtn: '婉拒',
  partnerAcknowledgeBtn: '确认知悉',
});

const VISITOR_COPY_BY_LANG: Record<SupportedLang, PrivateEscapesVisitorCopy> = {
  en: EN_VISITOR,
  sr: SR_VISITOR,
  de: DE_VISITOR,
  es: ES_VISITOR,
  hu: HU_VISITOR,
  ru: RU_VISITOR,
  zh: ZH_VISITOR,
};

export function getPrivateEscapesVisitorCopy(lang?: string): PrivateEscapesVisitorCopy {
  return VISITOR_COPY_BY_LANG[normalizeSupportedLang(lang)] || EN_VISITOR;
}

/**
 * Generates a differentiated, calm, understated editorial description per active
 * anonymous offer across all 7 languages. Relies strictly on Stage 1 public
 * attributes (never exposes hotel identity, exact location, or prices).
 */
export function buildPrivateEscapeEditorialDescription(
  card: PublicPrivateEscapeCardPreview,
  langInput?: string
): string {
  const lang = normalizeSupportedLang(langInput);
  const copy = getPrivateEscapesCopy(lang);
  const region = getMacroRegionLabel(card.country_code, card.region_code, lang);
  const exp = card.experience_category as ExperienceCategory;
  const isDaySpa = card.duration_nights === 0 || exp === 'day_spa_escape';
  const board = (copy.boardBases[card.board_basis as BoardBasis] || '').toLowerCase();
  const isWeekdays = card.availability_pattern === 'weekdays_only';
  const isWeekends = card.availability_pattern === 'weekends_only';

  if (lang === 'sr') {
    if (isDaySpa) {
      return `Mirni jednodnevni velnes boravak u regionu ${region}, sa uključenim spa tretmanom i laganim velnes ručkom za odabrane termine.`;
    }
    if (exp === 'thermal_wellness') {
      return `${card.duration_nights === 3 ? 'Trodnevni' : 'Višednevni'} termalni boravak u regionu ${region} ${isWeekdays ? 'tokom mirnijih radnih dana' : 'za odabrane datume'}, uz ${board || 'polupansion'} i neograničen pristup spa zoni.`;
    }
    if (exp === 'spa_sanctuary') {
      return `Intiman dvodnevni spa predah za dvoje u regionu ${region} ${isWeekends ? 'tokom odabranih vikenda' : 'za odabrane datume'}, uz ${board || 'doručak'}, privatni spa termin, vino dobrodošlice i kasnu odjavu.`;
    }
    if (exp === 'mountain_retreat') {
      return `Povučeni planinski odmor u regionu ${region} za ${card.duration_nights} noćenja, sa pažljivo pripremljenim sadržajima za miran boravak.`;
    }
    if (exp === 'coastal_escape') {
      return `Miran boravak uz obalu u regionu ${region} za ${card.duration_nights} noćenja ${isWeekends ? 'tokom vikenda' : 'u odabranim terminima'}, uz ${board || 'doručak'}.`;
    }
    return `Pažljivo odabran boravak od ${card.duration_nights} noćenja u regionu ${region} uz ${board || 'uključene pogodnosti'} i direktnu rezervaciju bez provizije.`;
  }

  if (lang === 'de') {
    if (isDaySpa) {
      return `Ein ruhiger Tages-Spa-Aufenthalt in der Region ${region} mit Wellness-Anwendung und leichtem Mittagessen an ausgewählten Terminen.`;
    }
    if (exp === 'thermal_wellness') {
      return `Ein ${card.duration_nights}-tägiger Thermalaufenthalt in der Region ${region} ${isWeekdays ? 'unter der Woche' : 'an ausgewählten Terminen'} mit ${copy.boardBases[card.board_basis as BoardBasis] || 'Halbpension'} und Spa-Zugang.`;
    }
    if (exp === 'spa_sanctuary') {
      return `Ein diskreter Kurzurlaub über ${card.duration_nights} Nächte in der Region ${region} mit ${copy.boardBases[card.board_basis as BoardBasis] || 'Frühstück'} und Zugang zu Pool und Spa.`;
    }
    return `Ein sorgfältig zusammengestellter Aufenthalt über ${card.duration_nights} Nächte in der Region ${region} mit direkter Hotelreservierung ohne Provision.`;
  }

  if (lang === 'es') {
    if (isDaySpa) {
      return `Una jornada tranquila de spa privado en ${region}, con tratamiento de bienestar y almuerzo ligero en fechas seleccionadas.`;
    }
    if (exp === 'thermal_wellness') {
      return `Una estancia termal de ${card.duration_nights} noches en ${region} ${isWeekdays ? 'entre semana' : 'en fechas seleccionadas'}, con ${board || 'media pensión'} y acceso ilimitado al spa.`;
    }
    if (exp === 'spa_sanctuary') {
      return `Una escapada serena de ${card.duration_nights} noches en ${region} con ${board || 'desayuno'} y acceso al circuito de spa e instalaciones termales.`;
    }
    return `Una estancia seleccionada de ${card.duration_nights} noches en ${region} con condiciones preferentes privadas y reserva directa sin comisiones.`;
  }

  if (lang === 'hu') {
    if (isDaySpa) {
      return `Csendes, egynapos privát spa pihenés ${region} térségében, wellness kezeléssel és könnyű ebéddel kiválasztott napokon.`;
    }
    if (exp === 'thermal_wellness') {
      return `${card.duration_nights} éjszakás termál kikapcsolódás ${region} térségében ${isWeekdays ? 'hétköznapokon' : 'kiválasztott dátumokon'}, ${board || 'félpanzióval'} és korlátlan spa használattal.`;
    }
    if (exp === 'spa_sanctuary') {
      return `Diszkrét, ${card.duration_nights} éjszakás spa pihenés ${region} térségében ${board || 'reggelivel'} és belső medence-, valamint wellness-használattal.`;
    }
    return `Válogatott ${card.duration_nights} éjszakás pihenés ${region} térségében, közvetlen szálláshelyi foglalással és jutalék nélkül.`;
  }

  if (lang === 'ru') {
    if (isDaySpa) {
      return `Спокойный дневной спа-отдых в регионе ${region} с оздоровительной процедурой и лёгким обедом на выбранные даты.`;
    }
    if (exp === 'thermal_wellness') {
      return `Термальный отдых на ${card.duration_nights} ночи в регионе ${region} ${isWeekdays ? 'в спокойные будние дни' : 'на выбранные даты'}, с питанием (${board || 'полупансион'}) и доступом в спа.`;
    }
    if (exp === 'spa_sanctuary') {
      return `Уединённый спа-отдых на ${card.duration_nights} ночи в регионе ${region} с завтраком и доступом в крытый бассейн и велнес-зону.`;
    }
    return `Отобранное проживание на ${card.duration_nights} ночи в регионе ${region} с прямым бронированием в объекте без комиссии.`;
  }

  if (lang === 'zh') {
    if (isDaySpa) {
      return `位于${region}的静谧私享日间水疗体验，包含康养护理与轻食午餐，适用于精选日期。`;
    }
    if (exp === 'thermal_wellness') {
      return `位于${region}的 ${card.duration_nights} 晚温泉康养居停，${isWeekdays ? '适合静谧工作日出行' : '适用于精选日期'}，含${copy.boardBases[card.board_basis as BoardBasis] || '早晚餐'}及不限次水疗体验。`;
    }
    if (exp === 'spa_sanctuary') {
      return `位于${region}的 ${card.duration_nights} 晚静谧水疗居停，含${copy.boardBases[card.board_basis as BoardBasis] || '早餐'}及室内泳池与水疗礼遇。`;
    }
    return `位于${region}的精选 ${card.duration_nights} 晚私密居停，零佣金，与酒店直接完成预订。`;
  }

  // English (default)
  if (isDaySpa) {
    return `An unhurried full-day private spa retreat in ${region}, combining thermal wellness access, a signature treatment, and a curated wellness lunch.`;
  }
  if (exp === 'thermal_wellness') {
    return `A restorative ${card.duration_nights}-night thermal stay in ${region} ${isWeekdays ? 'during quieter midweek dates' : 'for selected dates'}, pairing ${board || 'half board'} with unlimited thermal spa and sauna access.`;
  }
  if (exp === 'spa_sanctuary') {
    return `An intimate ${card.duration_nights}-night couples retreat in ${region} ${isWeekends ? 'for selected weekends' : 'across selected dates'}, pairing ${board || 'breakfast'} with a private spa suite session, local welcome wine, and an unhurried late check-out.`;
  }
  if (exp === 'mountain_retreat') {
    return `A secluded ${card.duration_nights}-night mountain stay in ${region} with thoughtful inclusions and direct property confirmation.`;
  }
  if (exp === 'coastal_escape') {
    return `A discreet ${card.duration_nights}-night coastal stay in ${region} ${isWeekends ? 'for selected weekends' : 'across selected dates'}, with ${board || 'breakfast'} included.`;
  }
  return `A curated ${card.duration_nights}-night private hospitality stay in ${region} with ${board || 'selected inclusions'} and direct, commission-free reservation.`;
}
