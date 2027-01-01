/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const Category = {
  WELLBEING: 'Wellbeing',
  MEDICAL: 'Medical',
  NATURE: 'Nature',
  HISTORY: 'History',
  GASTRONOMY: 'Gastronomy',
  TRAVEL: 'Travel',
  CLUBBING: 'Clubbing',
  SHOPPING: 'Shopping',
  NIGHTLIFE: 'Nightlife',
  CULTURE: 'Culture',
  MADE_IN_SERBIA: 'Made in Serbia',
} as const;

export type Category = (typeof Category)[keyof typeof Category];

export type RecommendationLifecycleStatus = 
  | 'RESEARCH_CANDIDATE' 
  | 'PROMOTED'
  | 'NEEDS_EDITORIAL_IMPROVEMENT' 
  | 'NEEDS_ADDITIONAL_RESEARCH' 
  | 'CANONICAL' 
  | 'PUBLISHED' 
  | 'DEFERRED' 
  | 'RETIRED';

export interface Recommendation {
  id: string;
  dbId?: string;
  countryCode?: 'RS' | 'ME' | 'HR' | 'HU' | (string & {});
  draftReservationId?: string;
  workflowWorkItemId?: string;
  title: string;
  category: Category | string;
  publicationStatus?: RecommendationLifecycleStatus;
  headerVisualState?: 'GREEN' | 'AMBER' | 'RED' | string;
  shortDescription: string; // ~50 words
  longDescription: string; // up to 200 words
  image: string;
  duration: string;
  travelTime: string;
  travelTimeMinutes: number;
  location: string;
  estimatedCost: string;
  preferredTransport: string;
  isLiked?: boolean;
  badge?: 'silver' | 'gold' | 'platinum';
  scheduledDate?: string; // ISO string
  coordinates?: { lat: number; lng: number };
  coordinateX?: number;
  coordinateY?: number;
  radius?: number;
  energy?: number;
  social?: number;
  luxury?: number;
  urbanity?: number;
  nature?: number;
  weatherDependency?: number;
  seasonality?: 'all' | 'summer' | 'winter' | 'spring-fall';
  familySuitability?: boolean;
  accessibility?: boolean;
  premiumLevel?: 'standard' | 'premium' | 'ultra';
  budgetLevel?: 'free' | 'low' | 'moderate' | 'high' | 'exclusive';
  recommendedVisitDuration?: number; // in minutes
  equivalents?: Record<string, string>;
  website?: string;
  phone?: string;
  conciergePhone?: string;
  serviceAreaId?: string;
  categories?: string[];
  expertiseIds?: string[];
  capabilityIds?: string[];
  titleEn?: string;
  titleSr?: string;
  shortDescriptionEn?: string;
  shortDescriptionSr?: string;
  longDescriptionEn?: string;
  longDescriptionSr?: string;
  locationEn?: string;
  locationSr?: string;
  bestTimeToVisitEn?: string;
  bestTimeToVisitSr?: string;
  insiderTipEn?: string;
  insiderTipSr?: string;
  curatorNote?: string;
  additionalCuratorNotes?: string;
  moods?: string[];
  practicalInfo?: {
    opening_hours?: string;
    contact_phone?: string;
    contact_email?: string;
    website?: string;
    admission_fee?: string;
  };
  provenance?: {
    source?: string;
    method?: string;
    license?: string;
    attributionRequired?: boolean;
    attributionText?: string;
    verificationStatus?: string;
    altText?: string;
  };
  translations?: Record<string, {
    title?: string;
    shortDescription?: string;
    longDescription?: string;
    location?: string;
    bestTimeToVisit?: string;
    insiderTip?: string;
    tagline?: string;
  }>;
  stagedPartners?: any[];
  publicationValidation?: any;
  curatorOverride?: any;
  finalPublicationDecision?: any;
  truthCuration?: {
    desiredOutcome?: Record<string, string>;
    whyItsWorthYourTime?: Record<string, string>;
    unlearn?: Record<string, string[]>;
    worthKnowing?: Record<string, string[]>;
    idealFor?: Record<string, string>;
    notIdealFor?: Record<string, string>;
    whyRecommended?: Record<string, string>;
    whatMakesItSpecial?: Record<string, string>;
    coreValue?: Record<string, string>;
  } | null;
  source?: string;
  proposedByPartnerId?: string;
  proposedByPartnerCode?: string;
  proposedByPartnerName?: string;
  proposalType?: 'RECOMMENDATION' | 'PACKAGE';
  exclusivePartnerId?: string | null;
  isPartnerProprietary?: boolean;
  sourceProposalId?: string | null;
  medicalClinic?: import('./lib/medicalTourismConfig').MedicalClinicMetadata;
  mediaApproval?: import('./lib/recommendationMediaService').PersistedMediaApprovalMeta | null;
  mediaGallery?: import('./lib/recommendationMediaService').PersistedMediaGalleryItem[] | null;
  mediaReviewStatus?: string | null;
  mandatoryRoots?: boolean;
}

export interface Partner {
  id: string;
  publicCode?: string;
  countryCode?: 'RS' | 'ME' | 'HR' | 'HU' | (string & {});
  pinHash: string;
  nameEn: string;
  nameSr: string;
  nameZh: string;
  category: string;
  partnerType: 'Individual' | 'Organisation';
  specialOfferEn?: string;
  specialOfferSr?: string;
  specialOfferZh?: string;
  descriptionEn?: string;
  descriptionSr?: string;
  descriptionZh?: string;
  locationEn?: string;
  locationSr?: string;
  locationZh?: string;
  phone?: string;
  whatsApp?: string;
  email?: string;
  website?: string;
  coordinateX?: number;
  coordinateY?: number;
  expertise?: string[];
  entityType?: string;
  candidateType?: string;
  verificationStatus?: string;
  verificationDetails?: string;
  lastVerified?: string;
  routingRole?: string;
  operationalRole?: string;
  conciergeRoutingEligible?: string;
  directContactAvailable?: string;
  directBookingPhone?: string;
  directBookingWhatsApp?: string;
  directBookingEmail?: string;
  directBookingUrl?: string;
  directBookingNotes?: string;
  linkedRecommendations?: string[];
  serviceAreas?: string[];
  is_open_for_inquiries?: boolean | string;
  guideLicence?: string;
  pib?: string;
  languages?: string[];
  transportCapacity?: 'none' | '1-4' | '5-8' | '9-19' | '20+' | string;
  transportArrangement?: 'own_fleet' | 'licensed_carriers' | 'own_and_licensed' | 'none' | null;
  transportCapacities?: string[] | null;
  canonicalRegion?: string | null;
  serviceCoverageScope?: 'regional' | 'nationwide' | null;
  serviceCoverageRegions?: string[] | null;
  noticeWindow?: 'same_day' | '24h' | '48h' | string;
  canPublishPrivileges?: boolean;
  canPublishPrivateEscapes?: boolean;
  stage?: 'Candidate' | 'Verification' | 'Approved' | 'Active' | 'Suspended' | 'Archived' | string;
  status?: 'invited' | 'active' | 'paused' | 'suspended' | 'closed' | string;
}

export interface UsefulTip {
  id: string;
  category: string;
  title: string;
  description: string;
  coordinateX?: number;
  coordinateY?: number;
  link?: string;
  androidLink?: string;
  iosLink?: string;
  equivalentPhrases?: string;
  translations?: Record<string, {
    title?: string;
    description?: string;
  }>;
}

export interface DidYouKnow {
  id: string;
  fact: string;
  whyItMatters: string;
  coordinateX?: number;
  coordinateY?: number;
  translations?: Record<string, {
    fact?: string;
    whyItMatters?: string;
  }>;
}

export type AppScreen = 'country-selector' | 'landing' | 'home' | 'details' | 'plan' | 'explore' | 'profile' | 'partners' | 'studio' | 'collection' | 'mis-review' | 'opening-review';

export interface CachedProposalRecord {
  match_id: string;
  response_id: string;
  response_type: string;
  message: string;
  proposed_start_at?: string | null;
  proposed_end_at?: string | null;
  visitor_read_at?: string | null;
  partner_name?: string;
  partner_code?: string;
  partner_category?: string;
  partner_photo_url?: string | null;
  partner_intro?: string | null;
  partner_languages?: string[];
  contact_phone?: string | null;
  contact_email?: string | null;
  cached_at: number;
  schema_version: 1;
}

export interface ConfirmedArrangementRecord {
  match_id: string;
  partner_name: string;
  partner_code: string;
  category?: string;
  verification_status?: string;
  photo_url?: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  introduction: string | null;
  languages?: string[];
  service_areas?: string[];
  capabilities?: string[];
  portfolio_items?: Array<{ title?: string; capability_id?: string; description?: string; item_type?: string }>;
  confirmed_terms: string;
  proposed_start_at: string | null;
  proposed_end_at?: string | null;
  confirmed_at: number;
}

export interface InquiryRecordV2 {
  local_queue_id: string;
  recommendation_id: string; // UI item.id (source_id)
  recommendation_db_id?: string; // public.recommendations.id UUID
  recommendation_title: string;
  visitor_name: string;
  email?: string;
  phone_number?: string;
  visitor_notes: string;
  requested_start_at: string;
  requested_end_at: string;
  preferred_date: string;
  preferred_time: string;
  language_requirements?: string;
  pickup_place?: string;
  party_size?: string;
  transport_mode?: string;
  date_flexibility?: string;
  orb_time_available?: string;
  orb_budget_available?: string;
  status: 'draft' | 'submitting' | 'submitted' | 'failed';
  server_inquiry_id?: string;
  public_reference_code?: string;
  is_server_authoritative: boolean;
  created_at: string;
  submitted_at?: string;
  last_error?: string;
  client_request_id: string;
  cached_proposal?: CachedProposalRecord | null;
  confirmed_arrangement?: ConfirmedArrangementRecord | null;
  country_id?: 'serbia' | 'montenegro' | 'croatia' | 'hungary' | (string & {});
  country_code?: 'RS' | 'ME' | 'HR' | 'HU' | (string & {});
  routing_reason?: string;
  requested_language_code?: string;
  requested_language_name?: string;
  available_service_languages?: Array<{ id: string; code: string; name: string }>;
  server_status?: string;
  visitor_status_label?: string;
  candidates_count?: number;
}

export interface VisitorStatusResult {
  success: boolean;
  inquiry_id?: string;
  public_reference_code?: string;
  status?: string;
  visitor_status_label?: string;
  requested_start_at?: string;
  requested_end_at?: string;
  created_at?: string;
  error?: string;
  retryAfter?: number;
}

export interface VisitorProposalResult {
  success: boolean;
  proposal_found?: boolean;
  match_id?: string;
  response_id?: string;
  response_type?: string;
  message?: string;
  proposed_start_at?: string;
  proposed_end_at?: string;
  created_at?: string;
  visitor_read_at?: string | null;
  unread_count?: number;
  has_countered?: boolean;
  error?: string;
  retryAfter?: number;
}

export interface VisitorActionResult {
  success: boolean;
  inquiry_id?: string;
  match_id?: string;
  response_id?: string;
  status?: string;
  visitor_read_at?: string | null;
  unread_count?: number;
  error?: string;
}

export const EditorialCollectionCategory = {
  HISTORY_HERITAGE: 'History & Heritage',
  SPIRITUAL_CULTURE: 'Spiritual & Culture',
  NATURE_TRAILS: 'Nature & Trails',
  URBAN_MODERN: 'Urban & Modern',
  GASTRONOMY_WINE: 'Gastronomy & Wine',
  SPECIAL_JOURNEY: 'Special Journey',
} as const;

export type EditorialCollectionCategory = (typeof EditorialCollectionCategory)[keyof typeof EditorialCollectionCategory];

export interface EditorialCollectionMapRouteItem {
  latitude: number;
  longitude: number;
  label?: string;
  recommendationId?: string;
}

export type EditorialCollectionPresentationMode = 'curated_selection' | 'ordered_journey';

export interface EditorialPillarTranslation {
  label: string;
  tagline?: string;
}

export interface EditorialPillar {
  code: string;
  sortOrder: number;
  translations: Record<string, EditorialPillarTranslation>;
  isActive: boolean;
}

export interface EditorialCollectionTranslation {
  title?: string;
  subtitle?: string;
  introduction?: string;
  estimatedDuration?: string;
  geographicScope?: string;
  estimatedBudget?: string;
  recommendedSeasonLabel?: string;
  visitorTakeaway?: string;
  journeyRationale?: Record<string, string>;
}

export interface EditorialCollection {
  id: string;
  dbId?: string;
  countryCode?: string;
  slug?: string;
  pillarCodes?: string[];
  pillars?: EditorialPillar[];
  presentationMode?: EditorialCollectionPresentationMode;
  sortOrder?: number;
  titleEn: string;
  titleSr?: string;
  titleZh?: string;
  subtitleEn: string;
  subtitleSr?: string;
  subtitleZh?: string;
  introductionEn: string;
  introductionSr?: string;
  introductionZh?: string;
  heroImage: string;
  gallery?: string[];
  category: EditorialCollectionCategory | string;
  estimatedDuration?: string;
  visitorProfile?: string[];
  recommendedSeason?: string[];
  estimatedBudget?: string;
  geographicScope?: string;
  recommendationIds: string[];
  recommendedOrder?: number[];
  mapRoute?: EditorialCollectionMapRouteItem[];
  visitorTakeawayEn?: string;
  visitorTakeawaySr?: string;
  visitorTakeawayZh?: string;
  journeyRationale?: Record<string, string>;
  translations?: Record<string, EditorialCollectionTranslation>;
  isPublished?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LoadEditorialCollectionsResult {
  data: EditorialCollection[] | null;
  pillars?: EditorialPillar[];
  error: string | null;
  isLive: boolean;
}

export interface SupabaseEditorialPillarRow {
  code: string;
  sort_order?: number | null;
  translations?: Record<string, EditorialPillarTranslation> | null;
  is_active?: boolean | null;
}

export interface SupabaseEditorialCollectionRow {
  id: string;
  source_id?: string | null;
  country_code?: string | null;
  slug?: string | null;
  presentation_mode?: EditorialCollectionPresentationMode | null;
  sort_order?: number | null;
  title_en?: string | null;
  title_sr?: string | null;
  title_zh?: string | null;
  subtitle_en?: string | null;
  subtitle_sr?: string | null;
  subtitle_zh?: string | null;
  introduction_en?: string | null;
  introduction_sr?: string | null;
  introduction_zh?: string | null;
  hero_image?: string | null;
  gallery?: string[] | null;
  category?: string | null;
  estimated_duration?: string | null;
  visitor_profile?: string[] | null;
  recommended_season?: string[] | null;
  estimated_budget?: string | null;
  geographic_scope?: string | null;
  recommendation_ids?: string[] | null;
  recommended_order?: number[] | null;
  map_route?: any | null;
  translations?: Record<string, EditorialCollectionTranslation> | null;
  editorial_collection_pillars?: Array<{
    pillar_code: string;
    editorial_pillars?: SupabaseEditorialPillarRow | SupabaseEditorialPillarRow[] | null;
  }> | null;
  is_published?: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export type PublicationWorkflowStage = 
  | 'draft'
  | 'editorial_review'
  | 'engineering_validation'
  | 'approved'
  | 'published'
  | 'archived';

export interface DestinationManifest {
  destinationId: string;
  destinationName: string;
  contentVersion: string;
  packageVersion: string;
  schemaVersion: string;
  publishedAt: string;
  minSupportedAppVersion: string;
  sha256: string;
  packageSizeBytes: number;
  itemCount: {
    recommendations: number;
    collections: number;
    partners: number;
  };
  status: PublicationWorkflowStage;
}

export interface DestinationPackage {
  manifest: DestinationManifest;
  recommendations: Recommendation[];
  editorialCollections: EditorialCollection[];
  partners: Partner[];
}

export interface SyncStatus {
  isOnline: boolean;
  currentPackageVersion: string;
  latestPackageVersion: string | null;
  lastCheckedAt: string | null;
  lastSyncAt: string | null;
  syncState: 'idle' | 'checking' | 'downloading' | 'validating' | 'active' | 'error';
  syncError: string | null;
  availableDestinations: string[];
}


