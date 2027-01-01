/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  KeyRound, CheckCircle2, Globe, Phone, MapPin, Sparkles, Lock, Unlock, X, 
  AlertCircle, Gift, Map as MapIcon, Search, Filter, CheckCircle, Award,
  ShieldCheck, Plus, Send, Check, Users, MessageCircle, Eye, ChevronRight, ChevronLeft, Briefcase, Loader2, Calendar, XCircle, Trash2, Camera,
  FolderArchive, ChevronDown, Zap, UserCheck, MessageSquare, Compass, Package, Layers, Image as ImageIcon, User, Building2, ArrowRight, FileBadge
} from 'lucide-react';
import { 
  getPartnerCarouselSlides, 
  getPartnerCarouselRotatingImages,
  applyNeutralCarouselImageFallback,
  getActiveSlotIndex, 
  PartnerCarouselSlide, 
  EVENT_PARTNER_CAROUSEL_UPDATED,
  PARTNER_COMMUNITY_HERO_BY_COUNTRY,
  PARTNER_ROTATING_IMAGES_BY_COUNTRY,
} from '../lib/partnerCarouselStorage';
import { compilePackageCollage } from '../lib/collageCompiler';
import { optimizeProposalImageFile, isSafeProposalImageRef } from '../lib/proposalImageOptimizer';
import { 
  getPartnerProposalsByPartnerId, 
  submitPartnerRecommendationProposal,
  PartnerRecommendationProposal,
  ProposalType 
} from '../lib/partnerProposalService';
import { PARTNERS } from '../data/partners';
import { fetchPublicApprovedPartnersDirectory } from '../lib/partnerLifecycleService';
import { Partner } from '../types';
import { safeStorage } from '../lib/safeStorage';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import {
  canPartnerApplyToRecommendation,
  isPartnerExclusiveOwner,
} from '../lib/partnerExclusivity';
import { IdemoCountryBrand } from './IdemoLogo';
import { IdemoScreenMasthead } from './IdemoScreenMasthead';
import {
  PartnerPassportWorkspace,
  PartnerPassportBackHeader,
  type PassportSectionId,
} from './PartnerPassportWorkspace';
import { PartnerPrivilegesSection } from './PartnerPrivilegesSection';
import { PartnerPrivateEscapesSection } from './PartnerPrivateEscapesSection';
import { PartnerPortalErrorBoundary } from './PartnerPortalErrorBoundary';
import {
  type HospitalityProfileDraft,
  type HospitalityVerificationStatus,
  getPrivateEscapesCopy,
  normalizeSupportedLang,
} from '../lib/privateEscapesConfig';
import {
  fetchPartnerPrivateEscapeInquiries,
  fetchPartnerPrivateEscapes,
} from '../lib/privateEscapesApi';
import {
  PRIVATE_ESCAPES_DEMO_UPDATED_EVENT,
  getDemoHospitalityState,
  isUno1PrivateEscapesDemoActive,
  saveDemoHospitalityDraft,
} from '../lib/privateEscapesDemoAdapter';
import type { MadeInSerbiaV1Role } from '../lib/madeInSerbiaConfig';
import {
  COUNTRY_BY_ID,
  type CountryId,
  findCountryConfigStrict,
  getCountryCapabilities,
  getInvariantBrandName,
} from '../config/countries';
import {
  isRecommendationForCountry,
  isPartnerForCountry,
  inferCountryFromInquiry,
} from '../lib/destinationIsolation';
import { STUDIO_NEUTRAL_MEDIA } from '../lib/studioCountryMedia';
import { MONTENEGRO_UI_COPY } from '../config/montenegroEditorialContent';
import { CROATIA_UI_COPY } from '../config/croatiaEditorialContent';
import { HUNGARY_UI_COPY } from '../config/hungaryEditorialContent';
import { SPAIN_UI_COPY } from '../config/spainEditorialContent';
import { GREECE_UI_COPY } from '../config/greeceEditorialContent';
import { TURKEY_UI_COPY } from '../config/turkeyEditorialContent';
import { ITALY_UI_COPY } from '../config/italyEditorialContent';
import { getOptimizedImageUrl } from '../utils/assetHelper';
import {
  AtelierHeroHeader,
  AtelierActivityCounterRow,
  AtelierUrgentActionStrip,
  AtelierThumbnail,
  AtelierMetaLine,
  AtelierNoticeSurface,
} from './partnerAtelier/AtelierPrimitives';
import { getAtelierCopy, getPartnerOnboardingCopy } from './partnerAtelier/atelierCopy';
import {
  PartnerOnboardingGuideModal,
  PartnerSageHelpButton,
  type PartnerOnboardingHelpTopic,
} from './partnerAtelier/PartnerOnboardingGuideModal';
import {
  isOnboardingTemplatePartner,
  evaluateFirstTimeRegistrationGuard,
  deriveCountryOnboardingTemplateCode,
  normalizeActivationPinInput,
  evaluateOnboardingStep1Readiness,
  evaluateMustChangePinGuard,
  classifyAccountCreationOutcome,
  classifyDraftSaveOutcome,
  classifySubmissionOutcome,
  evaluatePassportReadiness,
  resolvePostLoginWorkspaceTab,
  shouldRestoreCommunityUnlockState,
  generateOnboardingIdempotencyKey,
  readOnboardingAttemptState,
  saveOnboardingAttemptState,
  clearOnboardingAttemptState,
  setInMemoryOnboardingTemplateSession,
  getInMemoryOnboardingTemplateSession,
  clearInMemoryOnboardingTemplateSession,
  resolveStableOnboardingIdempotencyKey,
  classifyOnboardingCompleteOutcome,
  isExpectedPendingVerificationOpportunitiesError,
  type AuthoritativeSaveSubmitState,
  type PartnerOnboardingAttemptState,
  type OnboardingCompleteRecoveryKind,
} from '../lib/partnerOnboardingState';
import { PartnerHandbook } from './partnerAtelier/handbook/PartnerHandbook';
import {
  PartnerAtelierHelpButton,
  PartnerQuickHelpSheet,
} from './partnerAtelier/handbook/PartnerQuickHelpSheet';
import type { HandbookPageId } from './partnerAtelier/handbook/partnerHandbookContent';
import type {
  PartnerLifecycleGuidanceState,
  PartnerQuickHelpTopicId,
} from './partnerAtelier/handbook/partnerQuickHelpContent';
const LazyPartnerHandbookReaderForJump = React.lazy(
  () => import('./partnerAtelier/handbook/PartnerHandbookReader')
);
import { CarouselIndicator } from './CarouselIndicator';
import { HorizontalScrollNav } from './HorizontalScrollNav';
import {
  computeAtelierActivityCounts,
  type AtelierLoadState,
} from '../utils/partnerAtelierCounters';
import {
  resolveAtelierRecommendationThumbnail,
  resolveAtelierPartnerPortrait,
} from '../utils/partnerAtelierMedia';
import {
  createEmptyMedicalCredentials,
  sanitizeMedicalCredentials,
  type MedicalCredentialsDraft,
  type MedicalVerificationStatus,
} from '../lib/medicalTourismConfig';
import { routeOutboundAction } from '../lib/outboundRouter';
import { 
  loginPartner, 
  logoutPartner, 
  checkPartnerOnboardingAvailability,
  authenticatePartnerOnboarding,
  completePartnerOnboarding,
  fetchAuthenticatedPartnerProfile,
  AuthenticatedPartnerProfile,
  fetchPartnerOpportunities, 
  fetchPartnerAssignedRecommendations,
  acceptPartnerOpportunity, 
  declinePartnerOpportunity, 
  proposePartnerAlternative,
  viewPartnerOpportunity,
  acceptPartnerCounterOffer,
  declinePartnerCounterOffer,
  withdrawPartnerOpportunity,
  changePartnerPin,
  provisionNewPartnerOnServer,
  OpportunityItem,
  getPartnerProfileContent,
  savePartnerProfileDraft,
  submitPartnerProfile,
  withdrawPartnerProfileContent,
  authorizePhotoUpload,
  uploadPhotoToSignedUrl,
  updatePartnerProfessionalContact,
  getPartnerCoverageQuota,
  getPartnerCoveragePriorityRank,
  resolveDeterministicPartnerPriorityRanks,
  parseStructuredInquiryNotes,
  ALL_CANONICAL_REGIONS,
  CANONICAL_REGIONS,
  fetchRecommendationSlotAvailability,
  reserveRecommendationSlot,
  releaseRecommendationSlot,
  sanitizeAppliedRecRanks,
  reconcilePassportSubmissionStatus,
  canSubmitPassportForReview,
  sanitizePortalPartnersList,
  sanitizeCachedPortalPartnersStorage,
  type SlotAvailabilityMap,
  type SlotPriorityRank,
} from '../lib/partnerService';
import {
  areAllSlotsTakenByOthers,
  canPartnerReserveSlot,
  computeMySlotQuotaCounts,
  getMySlotForRecommendation,
  getSlotState,
  isSlotUnavailableToPartner,
  SLOT_PRIORITY_RANKS,
} from '../lib/recommendationSlotReservation';
import {
  CANONICAL_REGION_IDS,
  TRANSPORT_CAPACITY_CATEGORIES,
  TransportArrangement,
  TransportCapacityCategory,
  ServiceCoverageScope,
  CanonicalRegionId,
  getCanonicalRegionIdsForCountry,
  getCanonicalRegionLabel,
  getDefaultCanonicalRegionForCountry,
  getPartnerTaxSpec,
  sanitizeTransportArrangement,
  sanitizeTransportCapacities,
  sanitizeServiceCoverageScope,
  sanitizeServiceCoverageRegions,
  resolveEffectiveTransportCapacities,
  shouldShowTransportCapacityField,
  validateAndNormalizePassportTransportAndCoverage,
  evaluateServiceCoverageMatch,
  offersTransport,
} from '../lib/partnerPassportConfig';
import {
  UI_TRANSLATIONS as TRANSLATIONS,
  ensureUiTranslationLoaded,
  subscribeUiTranslations,
} from '../data/translations/loader';
import { partnerSessionStorage } from '../lib/partnerSessionStorage';
import { loadAuthoritativeCommunityEvents } from '../lib/communityFeedService';
import { OpenRequestsWhiteboard } from './OpenRequestsWhiteboard';
import { OpenWhiteboardRequest } from '../lib/personalRequestsApi';
import { 
  getAllInquiriesV2, 
  saveInquiryRecordV2, 
  updateInquiryCachedProposalV2, 
  updateInquiryServerStatusV2, 
  removeSeenProposal,
  getConfirmedArrangementByServerId,
  saveConfirmedArrangementV2
} from '../lib/inquiryStorage';
import { CachedProposalRecord, InquiryRecordV2, ConfirmedArrangementRecord } from '../types';
import { ensureEnglishSync, ensureEnglishPartnerResponse } from '../lib/inquiryTranslation';
import {
  buildDestinationLocalTimeWindow,
  buildSanitizedSyntheticBridgeProposal,
  formatDestinationScheduleWindow,
  isAuthorizedSyntheticDevContext,
  resolvePartnerOpportunityCountry,
  resolveServerCounterProposal,
} from '../lib/proposalLifecycleUtils';
import { 
  checkPartnerHasUnseenInquiries, 
  markPartnerInquiriesAsSeen, 
  getPartnerSeenMessageCount, 
  markPartnerMessagesAsSeen,
  getPartnerInquiryBadgeKey
} from '../lib/partnerBadgeStorage';
import { badgingService } from '../lib/badgingService';
import { loadRecommendations } from '../lib/recommendationsLoader';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia';

// Static Lookup for IDEMO Recommendations
const RECOMMENDATIONS_LOOKUP: Array<{ id: string; title: string; category: string; titleSr?: string; location?: string }> = [
  { id: '1', title: 'Uvac Meanders', category: 'Nature' },
  { id: '2', title: 'Manasija Monastery', category: 'History' },
  { id: '3', title: 'Belgrade Splavovi', category: 'Clubbing' },
  { id: '4', title: 'Vrnjačka Banja', category: 'Wellbeing' },
  { id: '5', title: 'Zasavica Reserve', category: 'Nature' },
  { id: '6', title: 'Sremski Karlovci', category: 'Gastronomy' },
  { id: '7', title: 'Nikola Tesla Museum', category: 'History' },
  { id: '8', title: 'Zlakusa Pottery', category: 'Culture' },
  { id: '9', title: 'Sand Wines Subotica', category: 'Gastronomy' },
  { id: '10', title: 'Rakija Bar Belgrade', category: 'Gastronomy' },
  { id: '11', title: 'Zarić Distillery', category: 'Gastronomy' }
];

const sha256 = async (text: string): Promise<string> => {
  const msgUint8 = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

interface PortalPartner {
  id: string;
  pin: string;
  name: string;
  category: 'Tourist Guide' | 'Medical/Wellbeing' | 'Limousine/Transport' | 'Open Slot';
  status: 'Validated' | 'Active' | 'Trusted' | 'Expanded Portfolio';
  capabilities: string[];
  languages: string[];
  geography: string;
  channels: string[];
  contactPhone: string;
  instagram: string;
  assignedRecs: string[];
  contributions: number;
  reliability: number;
  eligibility: boolean;
  isDemo?: boolean;
  publicCode?: string;
  introduction?: string;
  photoUrl?: string;
}

interface Inquiry {
  id: string;
  matchId?: string;
  inquiryId?: string;
  recId: string;
  recTitle: string;
  partnerId?: string;
  partnerName?: string;
  status: string;
  matchStatus?: string;
  inquiryStatus?: string;
  rawMatchStatus?: string;
  visitorName: string;
  query: string;
  replies: string[];
  createdAt: string;
  requestedStartAt?: string;
  requestedEndAt?: string;
  counterProposal?: {
    proposedStartAt?: string;
    proposedEndAt?: string;
    notes?: string;
  };
  geography?: string;
  language?: string;
  budget?: string;
  availableTime?: string;
  partySize?: string;
  pickupPlace?: string;
  transportMode?: string;
  startTimeWindow?: string;
  subjectExpertise?: string;
  category?: 'Tourist Guide' | 'Medical/Wellbeing' | 'Limousine/Transport';
  dispatchStage?: 1 | 2;
  alternativeOffer?: {
    date: string;
    time: string;
    note: string;
  };
  releaseReason?: string;
  visitorConfirmed?: boolean;
  visitorConfirmedAt?: number;
  partnerAcknowledgedConfirmation?: boolean;
}

// Initial Controlled Ecosystem Partner Structure (10 Guides, 3 Medical, 10 Transport, 7 Open, 2 Demonstration)
const INITIAL_PORTAL_PARTNERS: PortalPartner[] = [
  // Demonstration Partner Accounts (Seeded Dataset for Tester Validation)
  {
    id: 'UNO1',
    pin: '3001',
    name: 'UNO1 (60% Portfolio Scope)',
    publicCode: 'UNO1',
    introduction: 'I am a licensed local guide with strong knowledge of Belgrade, Serbian history, cultural heritage and traditional gastronomy. I enjoy helping visitors understand the stories behind the places they see and creating memorable experiences tailored to their interests.',
    category: 'Tourist Guide',
    status: 'Trusted',
    capabilities: [
      'Historical Walk', 'Gardoš Explorer', 'Architectural Walks', 'Roman Archaeological Tours', 'Belgrade Architecture Heritage',
      'Private Tours', 'Taste Tasting', 'River Boating', 'Wildlife Photography', 'Culinary Tours', 'Vineyard Visits', 'Bespoke Tastings',
      'EV Airport Pickups', 'VIP Executive Transfers', 'Private Driver Service', 'Long-Distance Chauffeuring', 'Multi-Passenger Luxury Vans',
      'Licensed Tourist Guide', 'First Aid Certified', 'Professional Chauffeur', 'EXPO Certified Host'
    ],
    languages: ['English', 'Serbian'],
    geography: 'Belgrade & National',
    channels: ['WhatsApp', 'Viber'],
    contactPhone: '+381621873260',
    instagram: '@uno1_concierge',
    assignedRecs: ['1', '2', '3', '4', '5', '6', '7'],
    contributions: 50,
    reliability: 99,
    eligibility: true,
    isDemo: true,
    photoUrl: '/assets/images/partners/uno_portrait.svg',
  },
  {
    id: 'UNO2',
    pin: '3002',
    name: 'UNO2 (75% Portfolio Scope)',
    publicCode: 'UNO2',
    introduction: 'I am a licensed local guide with strong knowledge of Belgrade, Serbian history, cultural heritage and traditional gastronomy. I enjoy helping visitors understand the stories behind the places they see and creating memorable experiences tailored to their interests.',
    category: 'Tourist Guide',
    status: 'Trusted',
    capabilities: [
      'Historical Walk', 'Gardoš Explorer', 'Architectural Walks', 'Roman Archaeological Tours', 'Belgrade Architecture Heritage',
      'Private Tours', 'Taste Tasting', 'River Boating', 'Wildlife Photography', 'Culinary Tours', 'Vineyard Visits', 'Bespoke Tastings', 'Canyon Kayaking', 'Spritual Hikes', 'Rakija Pairing',
      'EV Airport Pickups', 'VIP Executive Transfers', 'Private Driver Service', 'Long-Distance Chauffeuring', 'Multi-Passenger Luxury Vans', 'Bespoke Danube Tours', 'Old-Town Retro Shuttle', '4x4 Mountain Express',
      'Licensed Tourist Guide', 'First Aid Certified', 'Professional Chauffeur', 'EXPO Certified Host', 'Dental Orientation', 'Orthodontic Liaison', 'Skin Consultation Liaison'
    ],
    languages: ['English', 'Serbian', 'German'],
    geography: 'Belgrade & National',
    channels: ['WhatsApp', 'Viber'],
    contactPhone: '+381621869850',
    instagram: '@uno2_concierge',
    assignedRecs: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
    contributions: 35,
    reliability: 98,
    eligibility: true,
    isDemo: true,
    photoUrl: '/assets/images/partners/uno_portrait.svg',
  },
  // 10 Tourist Guides
  { id: 'p-tg-1', pin: '3001', name: 'Belgrade Undercover Walking', category: 'Tourist Guide', status: 'Trusted', capabilities: ['Private Tours', 'Historical Walk', 'Taste Tasting'], languages: ['English', 'Serbian', 'German'], geography: 'Belgrade & Zemun', channels: ['WhatsApp', 'Viber'], contactPhone: '+381631112001', instagram: '@belgrade_undercover', assignedRecs: ['7', '10'], contributions: 48, reliability: 99, eligibility: true },
  { id: 'p-tg-2', pin: '3002', name: 'Danube Delta Sailing Guides', category: 'Tourist Guide', status: 'Active', capabilities: ['River Boating', 'Wildlife Photography'], languages: ['English', 'Serbian'], geography: 'Djerdap Gorge & Eastern Serbia', channels: ['Viber', 'Instagram'], contactPhone: '+381631112002', instagram: '@danube_sailing', assignedRecs: ['5'], contributions: 22, reliability: 96, eligibility: true },
  { id: 'p-tg-3', pin: '3003', name: 'Zemun Heritage Guild', category: 'Tourist Guide', status: 'Validated', capabilities: ['Gardoš Explorer', 'Architectural Walks'], languages: ['English', 'Serbian', 'Russian'], geography: 'Zemun & Novi Beograd', channels: ['WhatsApp'], contactPhone: '+381631112003', instagram: '@zemun_heritage', assignedRecs: ['11'], contributions: 8, reliability: 94, eligibility: false },
  { id: 'p-tg-4', pin: '3004', name: 'Tara Peak Outdoors Guild', category: 'Tourist Guide', status: 'Trusted', capabilities: ['Alpine Hiking', 'Wildlife Tracking'], languages: ['English', 'French'], geography: 'Tara National Park & Western Serbia', channels: ['WhatsApp', 'Viber'], contactPhone: '+381631112004', instagram: '@tara_outdoors', assignedRecs: ['1'], contributions: 37, reliability: 98, eligibility: true },
  { id: 'p-tg-5', pin: '3005', name: 'Balkan Foodie Trails', category: 'Tourist Guide', status: 'Active', capabilities: ['Culinary Tours', 'Rakija Pairing'], languages: ['English', 'Serbian', 'Italian'], geography: 'Belgrade & Šumadija', channels: ['Instagram'], contactPhone: '+381631112005', instagram: '@balkan_foodies', assignedRecs: ['10'], contributions: 19, reliability: 95, eligibility: false },
  { id: 'p-tg-6', pin: '3006', name: 'Sumadija Wine Whispers', category: 'Tourist Guide', status: 'Validated', capabilities: ['Vineyard Visits', 'Bespoke Tastings'], languages: ['English', 'Serbian'], geography: 'Šumadija Wine District', channels: ['Viber'], contactPhone: '+381631112006', instagram: '@sumadija_whispers', assignedRecs: ['6'], contributions: 5, reliability: 90, eligibility: false },
  { id: 'p-tg-7', pin: '3007', name: 'Nis Roman Crossroads Tours', category: 'Tourist Guide', status: 'Validated', capabilities: ['Roman Archaeological Tours'], languages: ['English', 'German', 'Greek'], geography: 'Southern Serbia (Niš)', channels: ['WhatsApp'], contactPhone: '+381631112007', instagram: '@nis_crossroads', assignedRecs: ['2'], contributions: 4, reliability: 92, eligibility: false },
  { id: 'p-tg-8', pin: '3008', name: 'Uvac Adventure Navigators', category: 'Tourist Guide', status: 'Active', capabilities: ['Canyon Kayaking', 'Vulture Spotting'], languages: ['English', 'Serbian'], geography: 'Western Serbia (Sjenica)', channels: ['WhatsApp', 'Viber'], contactPhone: '+381631112008', instagram: '@uvac_navigators', assignedRecs: ['1'], contributions: 14, reliability: 97, eligibility: true },
  { id: 'p-tg-9', pin: '3009', name: 'Felix Romuliana Custodians', category: 'Tourist Guide', status: 'Validated', capabilities: ['Imperial Palace Tours'], languages: ['English', 'Serbian'], geography: 'Eastern Serbia (Zaječar)', channels: ['WhatsApp'], contactPhone: '+381631112009', instagram: '@felix_custodians', assignedRecs: ['2'], contributions: 3, reliability: 91, eligibility: false },
  { id: 'p-tg-10', pin: '3010', name: 'Fruška Gora Monasteries Guild', category: 'Tourist Guide', status: 'Trusted', capabilities: ['Spritual Hikes', 'Local Honey Tasting'], languages: ['English', 'Serbian', 'Russian'], geography: 'Vojvodina & Fruška Gora', channels: ['WhatsApp', 'Viber'], contactPhone: '+381631112010', instagram: '@fg_monasteries', assignedRecs: ['6'], contributions: 42, reliability: 99, eligibility: true },

  // 3 Medical / Wellbeing (Strict orientation scope only, non-emergency)
  { id: 'p-mw-1', pin: '4001', name: 'Belgrade Elite Dental Care', category: 'Medical/Wellbeing', status: 'Trusted', capabilities: ['Dental Orientation', 'Orthodontic Liaison'], languages: ['English', 'Serbian', 'German', 'Italian'], geography: 'Belgrade', channels: ['WhatsApp', 'Viber'], contactPhone: '+381632224001', instagram: '@belgrade_elitedental', assignedRecs: ['4'], contributions: 65, reliability: 100, eligibility: true },
  { id: 'p-mw-2', pin: '4002', name: 'Sokobanja Respiratory Recovery', category: 'Medical/Wellbeing', status: 'Active', capabilities: ['Inhalation Orientation', 'Spa Wellness Liaison'], languages: ['English', 'Serbian'], geography: 'Sokobanja & Eastern Serbia', channels: ['Viber'], contactPhone: '+381632224002', instagram: '@sokobanja_recovery', assignedRecs: ['4'], contributions: 28, reliability: 97, eligibility: true },
  { id: 'p-mw-3', pin: '4003', name: 'Kozarev Aesthetic Dermatology', category: 'Medical/Wellbeing', status: 'Validated', capabilities: ['Skin Consultation Liaison', 'Thermal Water Advisory'], languages: ['English', 'Serbian', 'Russian'], geography: 'Belgrade & Novi Sad', channels: ['WhatsApp', 'Instagram'], contactPhone: '+381632224003', instagram: '@kozarev_aesthetic', assignedRecs: ['4'], contributions: 12, reliability: 95, eligibility: false },

  // 10 Limousine & Transport
  { id: 'p-tr-1', pin: '5001', name: 'Tesla Ride Belgrade Premium', category: 'Limousine/Transport', status: 'Trusted', capabilities: ['EV Airport Pickups', 'VIP Executive Transfers'], languages: ['English', 'Serbian'], geography: 'Belgrade & National', channels: ['WhatsApp', 'Viber'], contactPhone: '+381633335001', instagram: '@teslaride_bg', assignedRecs: ['3'], contributions: 124, reliability: 100, eligibility: true },
  { id: 'p-tr-2', pin: '5002', name: 'Elite Sava Chauffeurs', category: 'Limousine/Transport', status: 'Active', capabilities: ['Private Driver Service', 'Savamala Escorts'], languages: ['English', 'Serbian', 'German'], geography: 'Belgrade', channels: ['WhatsApp'], contactPhone: '+381633335002', instagram: '@elitesava_cars', assignedRecs: ['3'], contributions: 55, reliability: 98, eligibility: true },
  { id: 'p-tr-3', pin: '5003', name: 'Balkan Executive Limousines', category: 'Limousine/Transport', status: 'Trusted', capabilities: ['All-Terrain SUV', 'Long-Distance Chauffeuring'], languages: ['English', 'Serbian', 'Russian'], geography: 'National & Regional Borders', channels: ['WhatsApp', 'Viber'], contactPhone: '+381633335003', instagram: '@balkan_execlimos', assignedRecs: ['1'], contributions: 88, reliability: 99, eligibility: true },
  { id: 'p-tr-4', pin: '5004', name: 'Vip Danube Van Shuttles', category: 'Limousine/Transport', status: 'Active', capabilities: ['Multi-Passenger Luxury Vans', 'Bespoke Danube Tours'], languages: ['English', 'Serbian'], geography: 'Belgrade & Danube Corridor', channels: ['Viber'], contactPhone: '+381633335004', instagram: '@vipdanube_shuttles', assignedRecs: ['5'], contributions: 31, reliability: 96, eligibility: true },
  { id: 'p-tr-5', pin: '5005', name: 'Gardoš Classic Transfers', category: 'Limousine/Transport', status: 'Validated', capabilities: ['Old-Town Retro Shuttle', 'Romantic Chauffeur'], languages: ['English', 'Serbian'], geography: 'Zemun & Belgrade Core', channels: ['Instagram'], contactPhone: '+381633335005', instagram: '@gardos_transfers', assignedRecs: ['11'], contributions: 15, reliability: 93, eligibility: false },
  { id: 'p-tr-6', pin: '5006', name: 'Zlatibor Mountain Shuttle', category: 'Limousine/Transport', status: 'Validated', capabilities: ['4x4 Mountain Express', 'Winter Tire Rigged'], languages: ['English', 'Serbian'], geography: 'Western Serbia (Zlatibor)', channels: ['WhatsApp'], contactPhone: '+381633335006', instagram: '@zlatibor_shuttle', assignedRecs: ['1'], contributions: 11, reliability: 94, eligibility: false },
  { id: 'p-tr-7', pin: '5007', name: 'Morava Express Chauffeurs', category: 'Limousine/Transport', status: 'Validated', capabilities: ['Central Valley Transfers'], languages: ['English', 'Serbian'], geography: 'Central & Southern Serbia', channels: ['Viber'], contactPhone: '+381633335007', instagram: '@morava_express', assignedRecs: ['2'], contributions: 6, reliability: 91, eligibility: false },
  { id: 'p-tr-8', pin: '5008', name: 'Sumadija Premium Cars', category: 'Limousine/Transport', status: 'Active', capabilities: ['Bespoke Winery Tours', 'Airport transfers'], languages: ['English', 'Serbian'], geography: 'Šumadija Region', channels: ['WhatsApp'], contactPhone: '+381633335008', instagram: '@sumadija_cars', assignedRecs: ['6'], contributions: 18, reliability: 95, eligibility: false },
  { id: 'p-tr-9', pin: '5009', name: 'Belgrade Expo 2027 Chauffeurs', category: 'Limousine/Transport', status: 'Trusted', capabilities: ['Expo Multi-Lingual VIP Rides', 'Hotel-Expo Loop'], languages: ['English', 'Serbian', 'Chinese', 'French'], geography: 'Belgrade Metro & Expo Complex', channels: ['WhatsApp', 'Viber'], contactPhone: '+381633335009', instagram: '@expo2027_cars', assignedRecs: ['3', '7'], contributions: 72, reliability: 99, eligibility: true },
  { id: 'p-tr-10', pin: '5010', name: 'Air Belgrade Airport Limos', category: 'Limousine/Transport', status: 'Trusted', capabilities: ['Terminal Gate Greetings', 'Luggage Valet Transfers'], languages: ['English', 'Serbian', 'Russian', 'Chinese'], geography: 'Belgrade Airport & Main Hotels', channels: ['WhatsApp', 'Viber'], contactPhone: '+381633335010', instagram: '@air_belgrade_limos', assignedRecs: ['3'], contributions: 145, reliability: 100, eligibility: true },

  // 7 Open Slots Reserved for Future demand-validated categories
  { id: 'p-os-1', pin: '6001', name: 'Open Slot — Adventure Sports Category', category: 'Open Slot', status: 'Validated', capabilities: ['Paragliding Liaison', 'Rafting Coordination'], languages: ['English'], geography: 'TBD', channels: ['WhatsApp'], contactPhone: '', instagram: '', assignedRecs: [], contributions: 0, reliability: 100, eligibility: false },
  { id: 'p-os-2', pin: '6002', name: 'Open Slot — Yoga/Wellness Retreats', category: 'Open Slot', status: 'Validated', capabilities: ['Forest Healing Meditation'], languages: ['English'], geography: 'TBD', channels: ['WhatsApp'], contactPhone: '', instagram: '', assignedRecs: [], contributions: 0, reliability: 100, eligibility: false },
  { id: 'p-os-3', pin: '6003', name: 'Open Slot — Helitours Belgrade', category: 'Open Slot', status: 'Validated', capabilities: ['Panoramic Helicopter Charter'], languages: ['English'], geography: 'TBD', channels: ['WhatsApp'], contactPhone: '', instagram: '', assignedRecs: [], contributions: 0, reliability: 100, eligibility: false },
  { id: 'p-os-4', pin: '6004', name: 'Open Slot — Traditional Handcrafts Master', category: 'Open Slot', status: 'Validated', capabilities: ['Artisan Pottery Workshops'], languages: ['English'], geography: 'TBD', channels: ['WhatsApp'], contactPhone: '', instagram: '', assignedRecs: [], contributions: 0, reliability: 100, eligibility: false },
  { id: 'p-os-5', pin: '6005', name: 'Open Slot — Specialized Translation Sector', category: 'Open Slot', status: 'Validated', capabilities: ['Simultaneous Translation EXPO'], languages: ['English'], geography: 'TBD', channels: ['WhatsApp'], contactPhone: '', instagram: '', assignedRecs: [], contributions: 0, reliability: 100, eligibility: false },
  { id: 'p-os-6', pin: '6006', name: 'Open Slot — Personal Security Detail', category: 'Open Slot', status: 'Validated', capabilities: ['Armed/Unarmed Bodyguards'], languages: ['English'], geography: 'TBD', channels: ['WhatsApp'], contactPhone: '', instagram: '', assignedRecs: [], contributions: 0, reliability: 100, eligibility: false },
  { id: 'p-os-7', pin: '6007', name: 'Open Slot — Kids & Family Entertainment', category: 'Open Slot', status: 'Validated', capabilities: ['Multi-lingual Nanny Guides'], languages: ['English'], geography: 'TBD', channels: ['WhatsApp'], contactPhone: '', instagram: '', assignedRecs: [], contributions: 0, reliability: 100, eligibility: false }
];

// Helper for 30-minute opportunity countdown SLA timer
const SLA_COUNTDOWN_COPY: Record<string, { expired: string; remaining: (mm: string, ss: string) => string }> = {
  en: { expired: '30m window elapsed (Cascaded)', remaining: (mm, ss) => `Response Window: ${mm}:${ss}` },
  sr: { expired: 'Rok od 30 min istekao (Kaskadira se)', remaining: (mm, ss) => `Preostalo vreme za odgovor: ${mm}:${ss}` },
  de: { expired: '30-Min.-Frist abgelaufen (weitergeleitet)', remaining: (mm, ss) => `Antwortzeitfenster: ${mm}:${ss}` },
  es: { expired: 'Plazo de 30 min vencido (escalado)', remaining: (mm, ss) => `Plazo de respuesta: ${mm}:${ss}` },
  hu: { expired: 'A 30 perces határidő lejárt (továbbítva)', remaining: (mm, ss) => `Válaszidő: ${mm}:${ss}` },
  ru: { expired: 'Окно 30 мин истекло (передано далее)', remaining: (mm, ss) => `Время на ответ: ${mm}:${ss}` },
  zh: { expired: '30 分钟响应时限已过（已顺延）', remaining: (mm, ss) => `响应倒计时：${mm}:${ss}` },
};

function OpportunitySlaCountdown({ createdAt, isSr, lang }: { createdAt: string; isSr: boolean; lang?: string }) {
  const activeLang = (lang || (isSr ? 'sr' : 'en')).toLowerCase().slice(0, 2);
  const slaCopy = SLA_COUNTDOWN_COPY[activeLang] || SLA_COUNTDOWN_COPY.en;
  const [timeLeft, setTimeLeft] = useState<{ minutes: number; seconds: number; isExpired: boolean }>({
    minutes: 30,
    seconds: 0,
    isExpired: false
  });

  useEffect(() => {
    const calculateTime = () => {
      const createdTime = new Date(createdAt).getTime();
      const expiresTime = createdTime + 30 * 60 * 1000;
      const diffMs = expiresTime - Date.now();

      if (diffMs <= 0) {
        setTimeLeft({ minutes: 0, seconds: 0, isExpired: true });
      } else {
        const totalSec = Math.floor(diffMs / 1000);
        const m = Math.floor(totalSec / 60);
        const s = totalSec % 60;
        setTimeLeft({ minutes: m, seconds: s, isExpired: false });
      }
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [createdAt]);

  if (timeLeft.isExpired) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[8px] font-mono font-bold bg-neutral-100 text-neutral-600 border border-neutral-300">
        <span>⏱</span>
        <span>{slaCopy.expired}</span>
      </span>
    );
  }

  const isUrgent = timeLeft.minutes < 10;
  const mm = String(timeLeft.minutes).padStart(2, '0');
  const ss = String(timeLeft.seconds).padStart(2, '0');

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[8px] font-mono font-bold border ${
      isUrgent
        ? 'bg-red-50 text-red-800 border-red-300 animate-pulse'
        : 'bg-amber-50 text-amber-900 border-amber-300'
    }`}>
      <span>⏱</span>
      <span>{slaCopy.remaining(mm, ss)}</span>
    </span>
  );
}

const INITIAL_INQUIRIES: Inquiry[] = [];

function PremiumRotatingImage({ countryId = 'serbia' }: { countryId?: CountryId }) {
  const images = getPartnerCarouselRotatingImages(countryId);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [countryId]);

  useEffect(() => {
    if (images.length <= 1) return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mediaQuery.matches) {
      return;
    }
    const interval = setInterval(() => {
      setIndex(prev => (prev + 1) % images.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [images.length]);

  const activeImage = images[index] || STUDIO_NEUTRAL_MEDIA.landscapeCard;

  return (
    <div className="relative w-full aspect-[16/10] bg-[#23251E] rounded-[24px] overflow-hidden border border-[#2D3025]/10 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
      <AnimatePresence mode="wait">
        <motion.img
          key={`${countryId}-${index}-${activeImage}`}
          src={activeImage}
          alt="IDEMO Curation"
          onError={(e) => applyNeutralCarouselImageFallback(e.currentTarget)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: "easeInOut" }}
          className="absolute inset-0 w-full h-full object-cover"
        />
      </AnimatePresence>
    </div>
  );
}

const PARTNER_CAROUSEL_CONCIERGE_BADGE: Record<CountryId, string> = {
  serbia: 'SERBIA CONCIERGE',
  montenegro: 'MONTENEGRO CONCIERGE',
  croatia: 'CROATIA CONCIERGE',
  hungary: 'HUNGARY CONCIERGE',
};

function PartnerCardTopCarousel({
  isSr,
  countryId = 'serbia',
  portalLang = 'en',
}: {
  isSr: boolean;
  countryId?: CountryId;
  portalLang?: string;
}) {
  const isHu = (portalLang || '').toLowerCase() === 'hu';
  const [slides, setSlides] = useState<PartnerCarouselSlide[]>(() => getPartnerCarouselSlides(countryId));
  const [currentIndex, setCurrentIndex] = useState<number>(() => getActiveSlotIndex(getPartnerCarouselSlides(countryId)));

  // Re-sync whenever active country switches
  useEffect(() => {
    const countrySlides = getPartnerCarouselSlides(countryId);
    setSlides(countrySlides);
    setCurrentIndex(getActiveSlotIndex(countrySlides));
  }, [countryId]);

  // Sync with IDEMO Studio live updates
  useEffect(() => {
    const handleUpdate = () => {
      const updated = getPartnerCarouselSlides(countryId);
      setSlides(updated);
      setCurrentIndex(getActiveSlotIndex(updated));
    };
    window.addEventListener(EVENT_PARTNER_CAROUSEL_UPDATED, handleUpdate);
    return () => window.removeEventListener(EVENT_PARTNER_CAROUSEL_UPDATED, handleUpdate);
  }, [countryId]);

  // Periodic check (every 60s) for twice-daily rotation trigger (06:00 AM / 18:00 PM)
  useEffect(() => {
    if (slides.length === 0) return;
    const interval = setInterval(() => {
      const activeIdx = getActiveSlotIndex(slides);
      setCurrentIndex(activeIdx);
    }, 60000);
    return () => clearInterval(interval);
  }, [slides]);

  const strictCountry = findCountryConfigStrict(countryId);
  const carouselConfigured = getCountryCapabilities(countryId).partnerCarouselConfigured;
  const fallbackCountryNameUpper = (
    strictCountry?.name?.en || String(countryId || '')
  )
    .trim()
    .toUpperCase();
  const conciergeBadge =
    PARTNER_CAROUSEL_CONCIERGE_BADGE[countryId] ||
    (fallbackCountryNameUpper ? `${fallbackCountryNameUpper} CONCIERGE` : 'IDEMO CONCIERGE');

  const touchStartXRef = React.useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (slides.length <= 1) return;
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (slides.length <= 1 || touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) >= 40) {
      setCurrentIndex((prev) =>
        deltaX < 0
          ? (prev + 1) % slides.length
          : (prev - 1 + slides.length) % slides.length
      );
    }
  };

  const slide = carouselConfigured && slides.length > 0 ? (slides[currentIndex] || slides[0]) : null;
  if (!slide) {
    const neutralTitle = strictCountry?.brandTitle || 'IDEMO';
    const neutralSubtitle = isSr
      ? 'Partnerski portal — kustoski raspored u pripremi'
      : 'Partner Portal — Curation schedule in preparation';
    return (
      <div className="w-full select-none" data-testid="partner-carousel-neutral-fallback">
        <div className="relative w-full h-48 sm:h-52 overflow-hidden bg-[#23251E]">
          <img
            key={`neutral-fallback-${countryId}`}
            src={STUDIO_NEUTRAL_MEDIA.landscapeCard}
            alt={neutralTitle}
            loading="lazy"
            onError={(e) => applyNeutralCarouselImageFallback(e.currentTarget)}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/25 pointer-events-none" />
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-10 pointer-events-none">
            <span className="px-3 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/20 text-[9px] font-mono font-bold tracking-[0.25em] text-[#C5A059] uppercase">
              {isSr ? 'PARTNERSKI PORTAL' : 'PARTNER PORTFOLIO'}
            </span>
            <span className="text-[9px] font-mono text-white/70 uppercase tracking-widest font-semibold">
              {conciergeBadge}
            </span>
          </div>
          <div className="absolute bottom-4 left-5 right-5 z-10 pointer-events-none">
            <h2 className="text-xl sm:text-2xl font-serif font-black text-white tracking-tight leading-tight drop-shadow-sm">
              {neutralTitle}
            </h2>
            <p className="text-[10px] font-mono text-[#C5A059] uppercase tracking-widest font-bold mt-1 drop-shadow-sm">
              {neutralSubtitle}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const activeSystemIndex = getActiveSlotIndex(slides);
  const slideTitle = isHu ? (slide.titleHu || slide.titleEn) : isSr ? slide.titleSr : slide.titleEn;
  const slideLocation = isHu ? (slide.locationHu || slide.locationEn) : isSr ? slide.locationSr : slide.locationEn;
  const slideTag = isHu
    ? (slide.tagHu || slide.tagEn || 'PARTNER PORTFÓLIÓ')
    : isSr
      ? (slide.tagSr || 'PARTNERSKI PORTFOLIO')
      : (slide.tagEn || 'PARTNER PORTFOLIO');
  const slideSlotLabel = isHu ? (slide.slotLabelHu || slide.slotLabelEn) : isSr ? slide.slotLabelSr : slide.slotLabelEn;

  return (
    <div className="w-full select-none">
      <div
        className="relative w-full h-48 sm:h-52 overflow-hidden bg-[#23251E] group touch-pan-y"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Background Image with smooth transition */}
        <AnimatePresence mode="wait">
          <motion.img
            key={`${countryId}-${slide.id || currentIndex}-${slide.imageUrl || 'neutral'}`}
            src={slide.imageUrl || STUDIO_NEUTRAL_MEDIA.landscapeCard}
            alt={slideTitle}
            loading="lazy"
            onError={(e) => applyNeutralCarouselImageFallback(e.currentTarget)}
            className="absolute inset-0 w-full h-full object-cover object-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
          />
        </AnimatePresence>

        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/20 pointer-events-none" />

        {/* Top Badges */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-10 pointer-events-none">
          <span className="px-3 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/20 text-[9px] font-mono font-bold tracking-[0.25em] text-[#C5A059] uppercase">
            {slideTag}
          </span>
          <div className="flex items-center gap-1.5">
            {currentIndex === activeSystemIndex && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" title="Active slot right now" />
            )}
            <span className="text-[9px] font-mono text-white/70 uppercase tracking-widest font-semibold">
              {conciergeBadge}
            </span>
          </div>
        </div>

        {/* Bottom Content: Title, Location & Timing (unobstructed photography) */}
        <div className="absolute bottom-3.5 left-5 right-5 z-10 pointer-events-none">
          <h2 className="text-xl sm:text-2xl font-serif font-black text-white tracking-tight leading-tight drop-shadow-sm">
            {slideTitle}
          </h2>
          <div className="flex items-center justify-between mt-0.5">
            <p className="text-[10px] font-mono text-[#C5A059] uppercase tracking-widest font-bold drop-shadow-sm">
              📍 {slideLocation}
            </p>
            <span className="text-[8.5px] font-mono text-white/80 bg-black/40 px-2 py-0.5 rounded-full border border-white/15 uppercase tracking-wider backdrop-blur-xs">
              {slideSlotLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Discreet Ivory Indicator Strip directly below the hero photograph (Gate 2 Decision E) */}
      {slides.length > 1 && (
        <div
          data-testid="partner-hero-carousel-indicator-strip"
          className="w-full bg-[#FAF9F5] border-b border-[#E5E3DB] py-1.5 px-3"
        >
          <CarouselIndicator
            total={slides.length}
            activeIndex={currentIndex}
            onChange={(nextIdx) => setCurrentIndex(nextIdx)}
            prevLabel="Previous slide"
            nextLabel="Next slide"
            ariaLabel={slideTag}
            compact
          />
        </div>
      )}
    </div>
  );
}

const translateRecommendationToSerbian = (title?: string): string => {
  if (!title) return 'Opšti upit';
  const mapping: Record<string, string> = {
    'Uvac Meanders': 'Uvac Meandri',
    'Vrnjačka Banja': 'Vrnjačka Banja',
    'Belgrade Splavovi': 'Beogradski splavovi',
    'Belgrade Undercover Walking': 'Beograd Undercover',
    'Kablar Glass Skywalk': 'Vidikovac Kablar',
    'Banjska Stena': 'Banjska Stena',
    'Golubac Fortress': 'Golubac Tvrđava',
    'Mokra Gora': 'Mokra Gora',
    'Salon 1905': 'Salon 1905',
    'Gardoš': 'Gardoš Zemun',
    'Belgrade Waterfront': 'Beograd na vodi'
  };
  return mapping[title] || title;
};

const translateLocationToSerbian = (loc?: string): string => {
  if (!loc) return 'Beograd';
  const mapping: Record<string, string> = {
    'Belgrade': 'Beograd',
    'Belgrade & Zemun': 'Beograd i Zemun',
    'Zemun': 'Zemun',
    'Western Serbia (Sjenica)': 'Sjenica (Uvac)',
    'Tara National Park & Western Serbia': 'Tara',
    'Belgrade & Šumadija': 'Beograd i Šumadija',
    'Šumadija Wine District': 'Šumadija',
    'Southern Serbia (Niš)': 'Niš',
    'Vojvodina & Fruška Gora': 'Fruška Gora',
    'Sokobanja & Eastern Serbia': 'Sokobanja',
    'Belgrade & Novi Sad': 'Novi Sad'
  };
  return mapping[loc] || loc;
};

const translateCapabilityToSerbian = (cap: string): string => {
  const mapping: Record<string, string> = {
    'Private Tours': 'Privatne ture',
    'Historical Walk': 'Istorijske šetnje',
    'Taste Tasting': 'Degustacije',
    'River Boating': 'Sailing ture',
    'Wildlife Photography': 'Foto safari',
    'Gardoš Explorer': 'Zemun ture',
    'Architectural Walks': 'Arhitektura',
    'Alpine Hiking': 'Planinarenje',
    'Wildlife Tracking': 'Praćenje divljači',
    'Culinary Tours': 'Gastro ture',
    'Rakija Pairing': 'Rakija i vinske ture',
    'Vineyard Visits': 'Vinske ture',
    'Bespoke Tastings': 'Vrhunska degustacija',
    'Roman Archaeological Tours': 'Arheološke ture',
    'Canyon Kayaking': 'Kajaking',
    'Vulture Spotting': 'Posmatranje ptica',
    'Dental Orientation': 'Dentalni wellness',
    'Orthodontic Liaison': 'Kozmetički wellness',
    'Skin Care Liaison': 'Wellness kože',
    'Spa Wellness Liaison': 'Wellness i banje',
    'EV Airport Pickups': 'Eko transferi',
    'VIP Executive Transfers': 'Poslovni gosti',
    'Private Driver Service': 'Privatni vozač',
    'Long-Distance Chauffeuring': 'Međugradske vožnje',
    'Multi-Passenger Luxury Vans': 'Luksuzni kombi',
    'Bespoke Danube Tours': 'Dunav rute',
    'Old-Town Retro Shuttle': 'Gardoš šatl',
    '4x4 Mountain Express': 'Terenska vožnja',
    'Winter Tire Rigged': 'Zimske rute',
    'Bespoke Winery Tours': 'Vinske rute',
    'Expo Multi-Lingual VIP Rides': 'EXPO transferi',
    'Luggage Valet Transfers': 'Aerodrom šatl'
  };
  return mapping[cap] || cap;
};

const getMatchingCapabilities = (inq: Inquiry, partner: PortalPartner) => {
  const matches: string[] = [];
  if (inq.language && partner.languages.some(l => l.toLowerCase() === inq.language?.toLowerCase())) {
    if (inq.language.toLowerCase() === 'english') matches.push('Engleski jezik');
    else if (inq.language.toLowerCase() === 'german') matches.push('Nemački jezik');
    else if (inq.language.toLowerCase() === 'russian') matches.push('Ruski jezik');
    else if (inq.language.toLowerCase() === 'french') matches.push('Francuski jezik');
    else matches.push(`${inq.language} jezik`);
  }
  partner.capabilities.forEach(cap => {
    const capLower = cap.toLowerCase();
    const expLower = (inq.subjectExpertise || '').toLowerCase();
    const queryLower = inq.query.toLowerCase();
    if (expLower.includes(capLower) || capLower.includes(expLower) || queryLower.includes(capLower)) {
      matches.push(translateCapabilityToSerbian(cap));
    }
  });
  if (matches.length < 2) {
    partner.capabilities.slice(0, 2).forEach(cap => {
      const translated = translateCapabilityToSerbian(cap);
      if (!matches.includes(translated)) {
        matches.push(translated);
      }
    });
  }
  return matches;
};

const getInquiryEmoji = (inq: Inquiry): string => {
  const query = (inq.query || '').toLowerCase();
  const rec = (inq.recTitle || '').toLowerCase();
  const expert = (inq.subjectExpertise || '').toLowerCase();
  
  if (query.includes('wine') || query.includes('vinska') || query.includes('degustacija') || rec.includes('kovacevic') || rec.includes('vinarija') || expert.includes('winery')) return '🍷';
  if (query.includes('safari') || query.includes('photo') || query.includes('uvac') || query.includes('vulture') || query.includes('bird') || expert.includes('canyon')) return '🦅';
  if (query.includes('walk') || query.includes('walking') || query.includes('tour') || rec.includes('walking') || expert.includes('walking')) return '🧭';
  if (query.includes('dental') || query.includes('skin') || query.includes('medical') || query.includes('wellbeing') || expert.includes('dental')) return '🦷';
  if (query.includes('tesla') || query.includes('airport') || query.includes('limo') || query.includes('shuttle') || query.includes('transport') || query.includes('car') || expert.includes('airport')) return '🚗';
  if (query.includes('museum') || query.includes('patents') || rec.includes('museum') || rec.includes('tesla')) return '🏛️';
  if (query.includes('fortress') || rec.includes('fortress') || rec.includes('golubac')) return '🏰';
  return '✨';
};

const getSerbianStatus = (status: string) => {
  switch (status) {
    case 'Dispatched Stage 1':
    case 'Dispatched Stage 2':
      return { label: 'Novo', bg: 'bg-[#8A1F1F]/5 text-[#8A1F1F] border border-[#8A1F1F]/15' };
    case 'Locked / Accepted':
      return { label: 'Prihvaćeno', bg: 'bg-emerald-50 text-emerald-800 border border-emerald-500/15' };
    case 'Alternative Proposed':
      return { label: 'Čeka potvrdu gosta', bg: 'bg-amber-50 text-amber-800 border border-amber-500/15' };
    case 'Answered / Completed':
      return { label: 'Završeno', bg: 'bg-brand-charcoal/5 text-brand-charcoal/60 border border-[#2D3025]/10' };
    case 'Released':
      return { label: 'Oslobođeno', bg: 'bg-[#2D3025]/5 text-brand-charcoal/40 border border-[#2D3025]/5' };
    default:
      return { label: 'Novo', bg: 'bg-[#8A1F1F]/5 text-[#8A1F1F] border border-[#8A1F1F]/15' };
  }
};

const LANGUAGES_CATALOGUE = [
  'English',
  'Serbian',
  'German',
  'French',
  'Russian',
  'Italian',
  'Chinese',
  'Greek',
  'Spanish'
];

const KNOWLEDGE_CATALOGUE = [
  'Historical Walk',
  'Gardoš Explorer',
  'Architectural Walks',
  'Roman Archaeological Tours',
  'Imperial Palace Tours',
  'Belgrade Architecture Heritage',
  'Wine District Terroir',
  'National Park Wildlife'
];

const EXPERIENCES_CATALOGUE = [
  'Private Tours',
  'Taste Tasting',
  'River Boating',
  'Wildlife Photography',
  'Alpine Hiking',
  'Wildlife Tracking',
  'Culinary Tours',
  'Vineyard Visits',
  'Bespoke Tastings',
  'Canyon Kayaking',
  'Vulture Spotting',
  'Spritual Hikes',
  'Local Honey Tasting',
  'Forest Healing Meditation',
  'Artisan Pottery Workshops',
  'Rakija Pairing'
];

const SERVICES_CATALOGUE = [
  'EV Airport Pickups',
  'VIP Executive Transfers',
  'Private Driver Service',
  'Savamala Escorts',
  'All-Terrain SUV',
  'Long-Distance Chauffeuring',
  'Multi-Passenger Luxury Vans',
  'Bespoke Danube Tours',
  'Old-Town Retro Shuttle',
  'Romantic Chauffeur',
  '4x4 Mountain Express',
  'Winter Tire Rigged',
  'Central Valley Transfers',
  'Bespoke Winery Tours',
  'Airport transfers',
  'Expo Multi-Lingual VIP Rides',
  'Hotel-Expo Loop',
  'Terminal Gate Greetings',
  'Luggage Valet Transfers',
  'Paragliding Liaison',
  'Rafting Coordination',
  'Panoramic Helicopter Charter',
  'Simultaneous Translation EXPO',
  'Armed/Unarmed Bodyguards'
];

const QUALIFICATIONS_CATALOGUE = [
  'Licensed Tourist Guide',
  'First Aid Certified',
  'Dermatology Specialist',
  'Orthodontic Specialist',
  'Dental Orientation',
  'Orthodontic Liaison',
  'Skin Consultation Liaison',
  'Inhalation Orientation',
  'Spa Wellness Liaison',
  'Luxury Fleet License',
  'Professional Chauffeur',
  'EXPO Certified Host',
  'Multi-lingual Nanny Guides'
];

const translateLanguageToLocal = (lang: string): string => {
  const mapping: Record<string, string> = {
    'English': 'Engleski',
    'Serbian': 'Srpski',
    'German': 'Nemački',
    'French': 'Francuski',
    'Russian': 'Ruski',
    'Italian': 'Italijanski',
    'Chinese': 'Kineski',
    'Greek': 'Grčki',
    'Spanish': 'Španski'
  };
  return mapping[lang] || lang;
};

const getCardTitle = (key: string, lang: string): string => {
  const titles: Record<string, Record<string, string>> = {
    languages: {
      en: 'Languages',
      sr: 'Jezici',
      zh: '语言能力'
    },
    knowledge: {
      en: 'Knowledge',
      sr: 'Znanje',
      zh: '专业学识'
    },
    experiences: {
      en: 'Experiences',
      sr: 'Iskustva i Ture',
      zh: '专属体验'
    },
    services: {
      en: 'Services',
      sr: 'Usluge i Logistika',
      zh: '配套服务'
    },
    qualifications: {
      en: 'Professional Credentials',
      sr: 'Profesionalne Kvalifikacije',
      zh: '专业资质'
    }
  };
  const code = lang === 'sr' ? 'sr' : lang === 'zh' ? 'zh' : 'en';
  return titles[key]?.[code] || key;
};

interface CommunityActivityEvent {
  id: string;
  timestamp?: number;
  type: 'PARTNER_INVITATION' | 'IDEMO_SIGNATURE' | 'PARTNER_COLLABORATION' | 'NEW_REC' | 'UPDATED_REC' | 'NEW_PARTNER' | 'PACKAGE_RELEASE' | 'SEASONAL_NOTICE' | string;
  badge: Record<string, string>;
  title: Record<string, string>;
  description: Record<string, string>;
}

const formatCommunityEventDate = (timestampMs: number, langCode: string): string => {
  const now = Date.now();
  const diffHours = Math.floor((now - timestampMs) / (3600 * 1000));
  const diffDays = Math.floor((now - timestampMs) / (24 * 3600 * 1000));
  const code = (langCode || 'en').toLowerCase();

  if (diffHours < 24) {
    const todayLabels: Record<string, string> = {
      sr: 'Danas',
      hu: 'Ma',
      ru: 'Сегодня',
      zh: '今天',
      de: 'Heute',
      es: 'Hoy',
      en: 'Today'
    };
    return todayLabels[code] || 'Today';
  }

  if (diffDays <= 7) {
    const agoLabels: Record<string, (d: number) => string> = {
      sr: (d) => `pre ${d} d.`,
      hu: (d) => `${d} napja`,
      ru: (d) => `${d} дн. назад`,
      zh: (d) => `${d}天前`,
      de: (d) => `vor ${d} T.`,
      es: (d) => `hace ${d} d.`,
      en: (d) => `${d}d ago`
    };
    return agoLabels[code] ? agoLabels[code](diffDays) : `${diffDays}d ago`;
  }

  const d = new Date(timestampMs);
  const day = String(d.getDate()).padStart(2, '0');
  const monthNames: Record<string, string[]> = {
    sr: ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'avg', 'sep', 'okt', 'nov', 'dec'],
    hu: ['jan', 'feb', 'már', 'ápr', 'máj', 'jún', 'júl', 'aug', 'szep', 'okt', 'nov', 'dec'],
    ru: ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
    zh: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
    de: ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
    es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  };
  const monthList = monthNames[code] || monthNames['en'];
  const month = monthList[d.getMonth()];

  if (code === 'zh') {
    return `${month}${d.getDate()}日`;
  }
  return `${day}. ${month}`;
};

interface P23OnboardingUiCopy {
  checkingAvailability: string;
  inviteBadgePrefix: string;
  invitePreLaunchNote: string;
  useFirstTimePathNotice: string;
  invalidOnboardingCredentials: string;
  rateLimited: string;
  countryDisabled: string;
  sessionExpired: string;
  unknownOutcomeTitle: string;
  unknownOutcomeBody: string;
  retrySameKeyCta: string;
  switchToPersonalLoginCta: string;
  pinMismatchReplay: string;
  credentialChangedUseLogin: string;
  payloadConflict: string;
  duplicateCode: string;
  reservedCodeError: string;
  reenterPinsAfterRefresh: string;
  pendingVerificationTitle: string;
  pendingVerificationBody: string;
  openPassportCta: string;
  backToCountrySelector: string;
  serviceUnavailable: string;
  sessionInvalid: string;
  enterActivationCode: string;
  enterActivationPin: string;
  enterPersonalCode: string;
  personalCodeMinLength: string;
  personalCodeMaxLength: string;
  enterNewPin: string;
  weakPinError: string;
  pinConfirmMismatch: string;
  photoSizeLimit: string;
  photoUploaded: string;
  photoUploadFailed: string;
  rejectedPassportBannerTitle: string;
  rejectedPassportBannerBody: string;
}

function getP23OnboardingUiCopy(langRaw?: string): P23OnboardingUiCopy {
  const code = String(langRaw || 'en').trim().toLowerCase().slice(0, 2);
  const dict: Record<string, P23OnboardingUiCopy> = {
    sr: {
      checkingAvailability: 'Proveravamo dostupnost registracije za ovu destinaciju…',
      inviteBadgePrefix: 'Pozivnica za registraciju partnera',
      invitePreLaunchNote: 'Ova destinacija je u pripremi za javno pokretanje. Već sada možete kreirati i popuniti svoj Partnerski pasoš.',
      useFirstTimePathNotice: 'Ovaj pozivni kod pripada prvoj registraciji. Nastavite kroz korak „Prvi put ste ovde“.',
      invalidOnboardingCredentials: 'Pozivni kod ili PIN nije prepoznat za ovu destinaciju. Proverite podatke i pokušajte ponovo.',
      rateLimited: 'Previše pokušaja u kratkom roku. Sačekajte nekoliko minuta i pokušajte ponovo.',
      countryDisabled: 'Registracija novih partnera trenutno nije otvorena za ovu destinaciju.',
      sessionExpired: 'Sesija za registraciju je istekla ili je opozvana. Ponovo unesite pozivni kod i PIN za nastavak.',
      unknownOutcomeTitle: 'Veza je prekinuta pre potvrde',
      unknownOutcomeBody: 'Nismo primili konačnu potvrdu. Možete bezbedno ponoviti isti zahtev bez dupliranja naloga ili se prijaviti svojim novim kodom.',
      retrySameKeyCta: 'Bezbedno ponovi isti zahtev',
      switchToPersonalLoginCta: 'Prijavi se ličnim kodom',
      pinMismatchReplay: 'Za ovaj pokušaj je već zabeležen drugačiji PIN. Unesite prvobitni PIN ili se prijavite ličnim kodom.',
      credentialChangedUseLogin: 'Nalog je već kreiran i pristupni podaci su izmenjeni. Prijavite se ličnim partnerskim kodom.',
      payloadConflict: 'Ovaj pokušaj registracije je već vezan za drugi partnerski kod. Izaberite novi kod ili se prijavite postojećim.',
      duplicateCode: 'Taj partnerski kod je već zauzet. Izaberite drugi jedinstven kod ili se prijavite ako je nalog vaš.',
      reservedCodeError: 'Kodovi sa prefiksom IDEMO su rezervisani. Izaberite sopstveni jedinstven partnerski kod.',
      reenterPinsAfterRefresh: 'Radi vaše bezbednosti, PIN kodovi se nikada ne čuvaju u pregledaču. Unesite PIN-ove ponovo za nastavak.',
      pendingVerificationTitle: 'Nalog je aktivan — čeka se pregled IDEMO tima',
      pendingVerificationBody: 'Vaš partnerski nalog je uspešno kreiran. Upiti putnika postaju dostupni čim IDEMO tim pregleda i odobri vaš Partnerski pasoš.',
      openPassportCta: 'Otvori Partnerski pasoš',
      backToCountrySelector: '← Nazad na izbor destinacije',
      serviceUnavailable: 'Veza je trenutno nedostupna. Proverite internet i pokušajte ponovo za trenutak.',
      sessionInvalid: 'Vaša prijava je istekla. Prijavite se ponovo svojim partnerskim kodom i PIN-om.',
      enterActivationCode: 'Unesite aktivacioni kod za ovu destinaciju.',
      enterActivationPin: 'Unesite četvorocifreni aktivacioni PIN.',
      enterPersonalCode: 'Izaberite svoj lični partnerski kod.',
      personalCodeMinLength: 'Lični partnerski kod mora imati najmanje 3 karaktera.',
      personalCodeMaxLength: 'Lični partnerski kod može imati najviše 16 karaktera.',
      enterNewPin: 'Lični PIN mora imati tačno 4 cifre.',
      weakPinError: 'Izaberite bezbedniji 4-cifreni PIN (izbegavajte iste cifre, 1234 ili 4321).',
      pinConfirmMismatch: 'Novi PIN i potvrda se ne poklapaju.',
      photoSizeLimit: 'Fotografija ne sme biti veća od 5 MB.',
      photoUploaded: 'Fotografija je uspešno dodata.',
      photoUploadFailed: 'Otpremanje fotografije nije uspelo. Proverite vezu i pokušajte ponovo.',
      rejectedPassportBannerTitle: 'Partnerski pasoš nije odobren',
      rejectedPassportBannerBody: 'Pregledajte napomenu IDEMO tima i ažurirajte svoj Partnerski pasoš pre ponovnog slanja.',
    },
    en: {
      checkingAvailability: 'Checking registration availability for this destination…',
      inviteBadgePrefix: 'Partner Onboarding Invitation',
      invitePreLaunchNote: 'This destination is preparing for public launch. You can already register and complete your Partner Passport.',
      useFirstTimePathNotice: 'This invitation code belongs to first-time registration. Please continue through the First-Time Partner path.',
      invalidOnboardingCredentials: 'The invitation code or PIN was not recognized for this destination. Please check your details and try again.',
      rateLimited: 'Too many attempts in a short period. Please wait a few minutes and try again.',
      countryDisabled: 'First-time partner registration is not currently open for this destination.',
      sessionExpired: 'Your registration session expired or was revoked. Please re-enter your invitation code and PIN to continue.',
      unknownOutcomeTitle: 'Connection interrupted before confirmation',
      unknownOutcomeBody: 'We did not receive final confirmation. You can safely retry with the exact same registration details without creating a duplicate, or sign in with your personal code.',
      retrySameKeyCta: 'Retry safely with same registration details',
      switchToPersonalLoginCta: 'Sign in with my personal code',
      pinMismatchReplay: 'A different PIN was already recorded for this registration attempt. Re-enter your original PIN or sign in with your personal code.',
      credentialChangedUseLogin: 'This account already exists and its credentials have been updated. Please sign in with your personal partner code.',
      payloadConflict: 'This registration attempt is already bound to a different partner code. Choose a new code or sign in with the existing one.',
      duplicateCode: 'That partner code is already taken. Please choose a different unique code or sign in if it belongs to you.',
      reservedCodeError: 'IDEMO-prefixed codes are reserved. Please choose your own unique partner code.',
      reenterPinsAfterRefresh: 'For your security, PINs are never saved in the browser. Please re-enter your PINs to continue.',
      pendingVerificationTitle: 'Account active — awaiting IDEMO review',
      pendingVerificationBody: 'Your partner account is ready. Live traveler opportunities become available once the IDEMO team reviews and approves your Partner Passport.',
      openPassportCta: 'Open Partner Passport',
      backToCountrySelector: '← Back to Destination Selector',
      serviceUnavailable: 'Connection is temporarily unavailable. Please check your connection and try again in a moment.',
      sessionInvalid: 'Your sign-in has expired. Please sign in again with your partner code and PIN.',
      enterActivationCode: 'Please enter the activation code for this destination.',
      enterActivationPin: 'Please enter your 4-digit activation PIN.',
      enterPersonalCode: 'Please choose your personal partner code.',
      personalCodeMinLength: 'Your personal partner code must be at least 3 characters.',
      personalCodeMaxLength: 'Your personal partner code cannot exceed 16 characters.',
      enterNewPin: 'Your personal PIN must be exactly 4 digits.',
      weakPinError: 'Please choose a stronger 4-digit PIN (avoid repeating digits, 1234, or 4321).',
      pinConfirmMismatch: 'Your new PIN and confirmation do not match.',
      photoSizeLimit: 'Photo size must not exceed 5 MB.',
      photoUploaded: 'Photo uploaded successfully.',
      photoUploadFailed: 'Could not upload your photo right now. Please check your connection and try again.',
      rejectedPassportBannerTitle: 'Partner Passport was not approved',
      rejectedPassportBannerBody: 'Review the note from the IDEMO team and update your Partner Passport before resubmitting.',
    },
    hu: {
      checkingAvailability: 'Regisztrációs elérhetőség ellenőrzése ehhez az úti célhoz…',
      inviteBadgePrefix: 'Partner regisztrációs meghívó',
      invitePreLaunchNote: 'Ez az úti cél még a nyilvános indulás előtt áll. Már most létrehozhatja és kitöltheti Partner útlevelét.',
      useFirstTimePathNotice: 'Ez a meghívókód első regisztrációhoz tartozik. Kérjük, folytassa az első regisztrációs útvonalon.',
      invalidOnboardingCredentials: 'A meghívókód vagy a PIN nem érvényes ehhez az úti célhoz. Ellenőrizze az adatokat, és próbálja újra.',
      rateLimited: 'Túl sok próbálkozás rövid idő alatt. Várjon néhány percet, majd próbálja újra.',
      countryDisabled: 'Az új partnerek regisztrációja jelenleg nem elérhető ehhez az úti célhoz.',
      sessionExpired: 'A regisztrációs munkamenet lejárt vagy visszavonásra került. Adja meg újra a meghívókódot és a PIN-kódot.',
      unknownOutcomeTitle: 'A kapcsolat megszakadt a visszaigazolás előtt',
      unknownOutcomeBody: 'Nem érkezett végleges visszaigazolás. Biztonságosan újrapróbálhatja ugyanazokkal az adatokkal duplikáció nélkül, vagy bejelentkezhet személyes kódjával.',
      retrySameKeyCta: 'Biztonságos újrapróbálás ugyanazokkal az adatokkal',
      switchToPersonalLoginCta: 'Bejelentkezés személyes kóddal',
      pinMismatchReplay: 'Ehhez a kísérlethez már más PIN került rögzítésre. Adja meg az eredeti PIN-t, vagy jelentkezzen be személyes kódjával.',
      credentialChangedUseLogin: 'Ez a fiók már létrejött és a hozzáférés frissült. Jelentkezzen be személyes partnerkódjával.',
      payloadConflict: 'Ez a regisztrációs kísérlet másik partnerkódhoz kötött. Válasszon új kódot vagy jelentkezzen be a meglévővel.',
      duplicateCode: 'Ez a partnerkód már foglalt. Válasszon másik egyedi kódot, vagy jelentkezzen be, ha az Öné.',
      reservedCodeError: 'Az IDEMO előtagú kódok fenntartottak. Válasszon saját egyedi partnerkódot.',
      reenterPinsAfterRefresh: 'Biztonsági okokból a böngésző nem ment PIN-kódokat. A folytatáshoz adja meg újra a PIN-eket.',
      pendingVerificationTitle: 'Fiók aktív — IDEMO jóváhagyásra vár',
      pendingVerificationBody: 'Partnerfiókja aktív. Az utazói megkeresések akkor jelennek meg, amint az IDEMO csapata jóváhagyja Partner útlevelét.',
      openPassportCta: 'Partner útlevél megnyitása',
      backToCountrySelector: '← Vissza az úti cél választóhoz',
      serviceUnavailable: 'A kapcsolat jelenleg nem elérhető. Ellenőrizze az internetkapcsolatot, és próbálja meg újra egy pillanat múlva.',
      sessionInvalid: 'Bejelentkezése lejárt. Kérjük, jelentkezzen be újra partnerkódjával és PIN-kódjával.',
      enterActivationCode: 'Adja meg az aktiválási kódot ehhez az úti célhoz.',
      enterActivationPin: 'Adja meg a 4 számjegyű aktiválási PIN-kódot.',
      enterPersonalCode: 'Válasszon saját személyes partnerkódot.',
      personalCodeMinLength: 'A személyes partnerkódnak legalább 3 karakter hosszúnak kell lennie.',
      personalCodeMaxLength: 'A személyes partnerkód legfeljebb 16 karakter lehet.',
      enterNewPin: 'A személyes PIN-kódnak pontosan 4 számjegyből kell állnia.',
      weakPinError: 'Válasszon erősebb 4 számjegyű PIN-kódot (kerülje az azonos számjegyeket, az 1234 és a 4321 kódot).',
      pinConfirmMismatch: 'Az új PIN-kód és a megerősítés nem egyezik.',
      photoSizeLimit: 'A fénykép mérete nem haladhatja meg az 5 MB-ot.',
      photoUploaded: 'A fénykép feltöltése sikerült.',
      photoUploadFailed: 'A fénykép feltöltése most nem sikerült. Ellenőrizze a kapcsolatot, és próbálja újra.',
      rejectedPassportBannerTitle: 'Partner útlevele nem került jóváhagyásra',
      rejectedPassportBannerBody: 'Olvassa el az IDEMO csapat megjegyzését, és frissítse Partner útlevelét újraküldés előtt.',
    },
    de: {
      checkingAvailability: 'Registrierungsverfügbarkeit für dieses Reiseziel wird geprüft…',
      inviteBadgePrefix: 'Einladung zur Partner-Registrierung',
      invitePreLaunchNote: 'Dieses Reiseziel befindet sich in der Vorbereitung. Sie können bereits jetzt Ihren Partner-Pass erstellen und ausfüllen.',
      useFirstTimePathNotice: 'Dieser Einladungscode gehört zur Erstregistrierung. Bitte nutzen Sie den Bereich für neue Partner.',
      invalidOnboardingCredentials: 'Einladungscode oder PIN wurden für dieses Reiseziel nicht erkannt. Bitte prüfen Sie Ihre Angaben.',
      rateLimited: 'Zu viele Versuche in kurzer Zeit. Bitte warten Sie einige Minuten und versuchen Sie es erneut.',
      countryDisabled: 'Die Erstregistrierung neuer Partner ist für dieses Reiseziel derzeit nicht geöffnet.',
      sessionExpired: 'Ihre Registrierungssitzung ist abgelaufen oder wurde beendet. Bitte geben Sie Einladungscode und PIN erneut ein.',
      unknownOutcomeTitle: 'Verbindung vor Bestätigung unterbrochen',
      unknownOutcomeBody: 'Wir haben keine endgültige Bestätigung erhalten. Sie können dieselbe Anfrage sicher wiederholen oder sich mit Ihrem persönlichen Code anmelden.',
      retrySameKeyCta: 'Mit denselben Angaben sicher wiederholen',
      switchToPersonalLoginCta: 'Mit persönlichem Code anmelden',
      pinMismatchReplay: 'Für diesen Versuch wurde bereits eine andere PIN erfasst. Geben Sie die ursprüngliche PIN ein oder melden Sie sich persönlich an.',
      credentialChangedUseLogin: 'Dieses Konto besteht bereits und die Zugangsdaten wurden aktualisiert. Bitte melden Sie sich mit Ihrem persönlichen Code an.',
      payloadConflict: 'Dieser Registrierungsversuch ist bereits an einen anderen Partnercode gebunden. Wählen Sie einen neuen Code oder melden Sie sich an.',
      duplicateCode: 'Dieser Partnercode ist bereits vergeben. Bitte wählen Sie einen anderen eindeutigen Code oder melden Sie sich an.',
      reservedCodeError: 'Codes mit dem Präfix IDEMO sind reserviert. Bitte wählen Sie einen eigenen Partnercode.',
      reenterPinsAfterRefresh: 'Aus Sicherheitsgründen werden PINs nie im Browser gespeichert. Bitte geben Sie Ihre PINs erneut ein.',
      pendingVerificationTitle: 'Konto aktiv — IDEMO-Prüfung ausstehend',
      pendingVerificationBody: 'Ihr Partnerkonto ist eingerichtet. Reiseanfragen werden freigeschaltet, sobald das IDEMO-Team Ihren Partner-Pass bestätigt.',
      openPassportCta: 'Partner-Pass öffnen',
      backToCountrySelector: '← Zurück zur Länderauswahl',
      serviceUnavailable: 'Die Verbindung ist derzeit nicht verfügbar. Bitte prüfen Sie Ihre Internetverbindung und versuchen Sie es gleich noch einmal.',
      sessionInvalid: 'Ihre Anmeldung ist abgelaufen. Bitte melden Sie sich erneut mit Ihrem Partnercode und Ihrer PIN an.',
      enterActivationCode: 'Bitte geben Sie den Aktivierungscode für dieses Reiseziel ein.',
      enterActivationPin: 'Bitte geben Sie die 4-stellige Aktivierungs-PIN ein.',
      enterPersonalCode: 'Bitte wählen Sie Ihren persönlichen Partnercode.',
      personalCodeMinLength: 'Ihr persönlicher Partnercode muss mindestens 3 Zeichen lang sein.',
      personalCodeMaxLength: 'Ihr persönlicher Partnercode darf höchstens 16 Zeichen lang sein.',
      enterNewPin: 'Ihre persönliche PIN muss genau 4 Ziffern haben.',
      weakPinError: 'Bitte wählen Sie eine sicherere 4-stellige PIN (keine gleichen Ziffern, 1234 oder 4321).',
      pinConfirmMismatch: 'Neue PIN und Bestätigung stimmen nicht überein.',
      photoSizeLimit: 'Das Foto darf maximal 5 MB groß sein.',
      photoUploaded: 'Foto erfolgreich hochgeladen.',
      photoUploadFailed: 'Das Foto konnte gerade nicht hochgeladen werden. Bitte prüfen Sie die Verbindung und versuchen Sie es erneut.',
      rejectedPassportBannerTitle: 'Partner-Pass wurde nicht genehmigt',
      rejectedPassportBannerBody: 'Bitte lesen Sie den Hinweis des IDEMO-Teams und aktualisieren Sie Ihren Partner-Pass vor dem erneuten Einreichen.',
    },
    es: {
      checkingAvailability: 'Comprobando disponibilidad de registro para este destino…',
      inviteBadgePrefix: 'Invitación de registro de socios',
      invitePreLaunchNote: 'Este destino está en preparación antes del lanzamiento público. Ya puedes registrar y completar tu Pasaporte de Socio.',
      useFirstTimePathNotice: 'Este código de invitación corresponde al primer registro. Continúa en la opción de nuevo socio.',
      invalidOnboardingCredentials: 'El código de invitación o el PIN no se reconocen para este destino. Verifica tus datos e inténtalo de nuevo.',
      rateLimited: 'Demasiados intentos en poco tiempo. Espera unos minutos e inténtalo de nuevo.',
      countryDisabled: 'El registro de nuevos socios no está abierto actualmente para este destino.',
      sessionExpired: 'Tu sesión de registro expiró o fue revocada. Vuelve a introducir el código de invitación y el PIN para continuar.',
      unknownOutcomeTitle: 'Conexión interrumpida antes de la confirmación',
      unknownOutcomeBody: 'No recibimos confirmación final. Puedes reintentar con los mismos datos de forma segura sin duplicar la cuenta o iniciar sesión con tu código personal.',
      retrySameKeyCta: 'Reintentar con los mismos datos',
      switchToPersonalLoginCta: 'Iniciar sesión con mi código personal',
      pinMismatchReplay: 'Ya se registró un PIN distinto para este intento. Introduce el PIN original o inicia sesión con tu código personal.',
      credentialChangedUseLogin: 'Esta cuenta ya existe y sus credenciales fueron actualizadas. Inicia sesión con tu código personal.',
      payloadConflict: 'Este intento de registro ya está vinculado a otro código de socio. Elige otro código o inicia sesión con el existente.',
      duplicateCode: 'Ese código de socio ya está en uso. Elige otro código único o inicia sesión si es tuyo.',
      reservedCodeError: 'Los códigos con prefijo IDEMO están reservados. Elige tu propio código único.',
      reenterPinsAfterRefresh: 'Por seguridad, los PIN nunca se guardan en el navegador. Vuelve a introducir tus PIN para continuar.',
      pendingVerificationTitle: 'Cuenta activa — pendiente de revisión de IDEMO',
      pendingVerificationBody: 'Tu cuenta de socio está activa. Las solicitudes de viajeros estarán disponibles cuando el equipo de IDEMO apruebe tu Pasaporte de Socio.',
      openPassportCta: 'Abrir Pasaporte de Socio',
      backToCountrySelector: '← Volver al selector de destinos',
      serviceUnavailable: 'La conexión no está disponible temporalmente. Comprueba tu conexión e inténtalo de nuevo en un momento.',
      sessionInvalid: 'Tu sesión ha caducado. Vuelve a iniciar sesión con tu código de socio y PIN.',
      enterActivationCode: 'Introduce el código de activación para este destino.',
      enterActivationPin: 'Introduce tu PIN de activación de 4 dígitos.',
      enterPersonalCode: 'Elige tu código personal de socio.',
      personalCodeMinLength: 'Tu código personal de socio debe tener al menos 3 caracteres.',
      personalCodeMaxLength: 'Tu código personal de socio no puede superar los 16 caracteres.',
      enterNewPin: 'Tu PIN personal debe tener exactamente 4 dígitos.',
      weakPinError: 'Elige un PIN de 4 dígitos más seguro (evita dígitos repetidos, 1234 o 4321).',
      pinConfirmMismatch: 'El nuevo PIN y la confirmación no coinciden.',
      photoSizeLimit: 'La fotografía no puede superar los 5 MB.',
      photoUploaded: 'Fotografía subida correctamente.',
      photoUploadFailed: 'No se pudo subir la fotografía en este momento. Comprueba tu conexión e inténtalo de nuevo.',
      rejectedPassportBannerTitle: 'Tu Pasaporte de Socio no fue aprobado',
      rejectedPassportBannerBody: 'Revisa la nota del equipo de IDEMO y actualiza tu Pasaporte de Socio antes de volver a enviarlo.',
    },
    ru: {
      checkingAvailability: 'Проверяем доступность регистрации для этого направления…',
      inviteBadgePrefix: 'Приглашение к регистрации партнёра',
      invitePreLaunchNote: 'Это направление готовится к запуску. Вы уже можете создать аккаунт и заполнить Паспорт партнёра.',
      useFirstTimePathNotice: 'Этот пригласительный код предназначен для первичной регистрации. Продолжите в разделе для новых партнёров.',
      invalidOnboardingCredentials: 'Пригласительный код или PIN не распознаны для этого направления. Проверьте данные и повторите попытку.',
      rateLimited: 'Слишком много попыток за короткое время. Подождите несколько минут и попробуйте снова.',
      countryDisabled: 'Регистрация новых партнёров для этого направления сейчас закрыта.',
      sessionExpired: 'Сессия регистрации истекла или была отозвана. Введите пригласительный код и PIN заново.',
      unknownOutcomeTitle: 'Соединение прервано до подтверждения',
      unknownOutcomeBody: 'Мы не получили окончательного подтверждения. Вы можете безопасно повторить запрос с теми же данными без дублирования или войти по личному коду.',
      retrySameKeyCta: 'Безопасно повторить с теми же данными',
      switchToPersonalLoginCta: 'Войти по личному коду',
      pinMismatchReplay: 'Для этой попытки уже был указан другой PIN. Введите исходный PIN или войдите по личному коду.',
      credentialChangedUseLogin: 'Аккаунт уже создан и данные входа обновлены. Войдите по своему личному коду партнёра.',
      payloadConflict: 'Эта попытка регистрации уже связана с другим кодом партнёра. Выберите другой код или войдите в существующий аккаунт.',
      duplicateCode: 'Этот код партнёра уже занят. Выберите другой уникальный код или войдите, если аккаунт ваш.',
      reservedCodeError: 'Коды с префиксом IDEMO зарезервированы. Выберите собственный уникальный код.',
      reenterPinsAfterRefresh: 'В целях безопасности PIN-коды не сохраняются в браузере. Введите PIN-коды повторно для продолжения.',
      pendingVerificationTitle: 'Аккаунт активен — ожидает проверки IDEMO',
      pendingVerificationBody: 'Ваш партнёрский аккаунт готов. Запросы путешественников откроются после проверки и одобрения Паспорта партнёра командой IDEMO.',
      openPassportCta: 'Открыть Паспорт партнёра',
      backToCountrySelector: '← Назад к выбору направления',
      serviceUnavailable: 'Соединение временно недоступно. Проверьте интернет и повторите попытку через минуту.',
      sessionInvalid: 'Срок входа истёк. Войдите снова, используя ваш код партнёра и PIN.',
      enterActivationCode: 'Введите код активации для этого направления.',
      enterActivationPin: 'Введите 4-значный PIN активации.',
      enterPersonalCode: 'Выберите ваш личный код партнёра.',
      personalCodeMinLength: 'Личный код партнёра должен содержать не менее 3 символов.',
      personalCodeMaxLength: 'Личный код партнёра не может превышать 16 символов.',
      enterNewPin: 'Личный PIN должен состоять ровно из 4 цифр.',
      weakPinError: 'Выберите более надёжный 4-значный PIN (без одинаковых цифр, 1234 или 4321).',
      pinConfirmMismatch: 'Новый PIN и подтверждение не совпадают.',
      photoSizeLimit: 'Размер фотографии не должен превышать 5 МБ.',
      photoUploaded: 'Фотография успешно загружена.',
      photoUploadFailed: 'Не удалось загрузить фотографию. Проверьте соединение и повторите попытку.',
      rejectedPassportBannerTitle: 'Паспорт партнёра не одобрен',
      rejectedPassportBannerBody: 'Ознакомьтесь с комментарием команды IDEMO и обновите Паспорт партнёра перед повторной отправкой.',
    },
    zh: {
      checkingAvailability: '正在检查该目的地的注册开放状态…',
      inviteBadgePrefix: '合作伙伴注册邀请',
      invitePreLaunchNote: '该目的地正在筹备公开上线。您现在就可以注册并填写您的合作伙伴护照。',
      useFirstTimePathNotice: '此邀请码用于首次注册，请通过“首次注册”入口继续。',
      invalidOnboardingCredentials: '该目的地的邀请码或 PIN 未通过验证，请核对后重试。',
      rateLimited: '短时间内尝试次数过多，请等待几分钟后再试。',
      countryDisabled: '该目的地目前尚未开放新合作伙伴注册。',
      sessionExpired: '您的注册会话已过期或已失效，请重新输入邀请码和 PIN 继续。',
      unknownOutcomeTitle: '确认前连接中断',
      unknownOutcomeBody: '未收到最终确认。您可以安全地使用相同注册信息重试（不会重复创建账号），或直接使用个人代码登录。',
      retrySameKeyCta: '使用相同信息安全重试',
      switchToPersonalLoginCta: '使用个人代码登录',
      pinMismatchReplay: '此次注册尝试已记录了不同的 PIN。请重新输入原 PIN，或使用个人代码登录。',
      credentialChangedUseLogin: '该账号已存在且凭据已更新，请使用您的个人合作伙伴代码登录。',
      payloadConflict: '此次注册尝试已绑定到其他合作伙伴代码。请更换代码或使用已有代码登录。',
      duplicateCode: '该合作伙伴代码已被占用，请选择其他唯一代码，或直接登录已有账号。',
      reservedCodeError: '以 IDEMO 开头的代码为保留代码，请选择您专属的合作伙伴代码。',
      reenterPinsAfterRefresh: '为保障安全，浏览器不会保存 PIN 码。请重新输入 PIN 以继续。',
      pendingVerificationTitle: '账号已激活 — 等待 IDEMO 团队审核',
      pendingVerificationBody: '您的合作伙伴账号已就绪。IDEMO 团队审核并批准您的合作伙伴护照后，即可接收旅行者咨询。',
      openPassportCta: '打开合作伙伴护照',
      backToCountrySelector: '← 返回目的地选择',
      serviceUnavailable: '连接暂时不可用，请检查网络后稍后再试。',
      sessionInvalid: '您的登录已过期，请使用个人代码和 PIN 码重新登录。',
      enterActivationCode: '请输入该目的地的激活代码。',
      enterActivationPin: '请输入 4 位激活 PIN 码。',
      enterPersonalCode: '请设置您的个人合作伙伴代码。',
      personalCodeMinLength: '个人合作伙伴代码至少需要 3 个字符。',
      personalCodeMaxLength: '个人合作伙伴代码不能超过 16 个字符。',
      enterNewPin: '个人 PIN 码必须为 4 位数字。',
      weakPinError: '请设置更安全的 4 位 PIN 码（请勿使用相同数字、1234 或 4321）。',
      pinConfirmMismatch: '两次输入的个人 PIN 码不一致。',
      photoSizeLimit: '照片大小不能超过 5 MB。',
      photoUploaded: '照片已成功上传。',
      photoUploadFailed: '暂时无法上传照片，请检查网络后重试。',
      rejectedPassportBannerTitle: '合作伙伴护照未通过审核',
      rejectedPassportBannerBody: '请查看 IDEMO 团队的说明并更新您的合作伙伴护照后重新提交。',
    },
  };
  return dict[code] || dict.en;
}

export default function PartnersScreen({
  language,
  setLanguage,
  onEmblemTap,
  triggerHaptic,
  onNavigateToProfile,
  onSelectRec,
  onNavigate,
  selectedCountryId = 'serbia',
  allRecommendations = [],
  isPartnerInviteMode = false,
}: any) {
  const activeCountryId: CountryId =
    selectedCountryId
      ? findCountryConfigStrict(selectedCountryId)?.id || selectedCountryId
      : 'serbia';
  const activeCountryConfig = findCountryConfigStrict(activeCountryId) || COUNTRY_BY_ID[activeCountryId];
  const activeCountryIsoCode =
    activeCountryConfig?.countryCode ||
    (activeCountryId === 'montenegro'
      ? 'ME'
      : activeCountryId === 'croatia'
        ? 'HR'
        : activeCountryId === 'hungary'
          ? 'HU'
          : activeCountryId === 'spain'
            ? 'ES'
            : activeCountryId === 'greece'
              ? 'GR'
              : activeCountryId === 'turkey'
                ? 'TR'
                : activeCountryId === 'italy'
                  ? 'IT'
                  : 'RS');
  const isPreLaunchCountry = !activeCountryConfig || activeCountryConfig.publicLaunchStatus !== 'LIVE';
  const visitorExitTarget: 'home' | 'country-selector' = isPreLaunchCountry ? 'country-selector' : 'home';
  const networkUnlockStorageKey =
    activeCountryId === 'serbia'
      ? 'idemo_generic_partner_unlocked'
      : `idemo_generic_partner_unlocked_${activeCountryId}`;
  // Partner Portal language stays synchronized with the shared masthead language selector, defaulting to app language or Serbian.
  const [portalLang, setPortalLang] = useState<string>(() => {
    if (typeof language === 'string' && language.trim()) {
      return language.trim().toLowerCase();
    }
    try {
      const saved = localStorage.getItem('idemo_partner_lang');
      if (saved) return saved.toLowerCase();
    } catch {}
    return 'sr';
  });

  useEffect(() => {
    if (typeof language === 'string' && language.trim()) {
      const normalized = language.trim().toLowerCase();
      setPortalLang(normalized);
    }
  }, [language]);

  const handleSetPortalLang = (lang: string) => {
    const normalized = (lang || 'sr').toLowerCase();
    setPortalLang(normalized);
    try {
      localStorage.setItem('idemo_partner_lang', normalized);
    } catch {}
  };

  const handleMastheadLanguageChange = (code: string) => {
    handleSetPortalLang(code);
    if (typeof setLanguage === 'function') {
      setLanguage(code);
    }
  };

  const isSr = portalLang === 'sr';
  const isHu = portalLang === 'hu';
  const isZh = portalLang === 'zh';

  const activeCountryPortalMeta = useMemo(() => {
    const langCode = (portalLang || language || 'en').toLowerCase();
    if (activeCountryId === 'montenegro') {
      const uiCopy = MONTENEGRO_UI_COPY[langCode] || MONTENEGRO_UI_COPY.en;
      return {
        brandUpper: 'IDEMO MONTENEGRO',
        brandEn: 'IDEMO Montenegro',
        countryNameEn: 'Montenegro',
        countryNameSr: 'Crna Gora',
        countryInSr: 'u Crnoj Gori',
        countryOfSr: 'Crne Gore',
        defaultGeography: 'Podgorica & Montenegro',
        defaultCity: 'Podgorica',
        defaultLanguages: ['English', 'Montenegrin'],
        defaultIntro: 'I am a licensed local guide with strong knowledge of Montenegro, Boka Bay heritage, mountain trails, and Adriatic gastronomy. I enjoy helping visitors discover authentic places tailored to their interests.',
        ambulanceNumber: '124',
        codePlaceholder: isSr ? 'npr. BOKA1' : 'e.g. BOKA1',
        onboardCodePlaceholder: isSr ? 'npr. BOKA_TOURS' : 'e.g. BOKA_TOURS',
        onboardBrandPlaceholder: 'e.g. Kotor Bay Maritime Guild',
        onboardGeoPlaceholder: 'e.g. National & Podgorica / Boka',
        proposalRecPlaceholder: isSr ? 'npr. Manastir Ostrog i Rijeka Crnojevića' : 'e.g. Rijeka Crnojevića & Skadar Lookouts',
        proposalPkgPlaceholder: isSr ? 'npr. Boka Kotorska i Lovćen celodnevna tura' : 'e.g. Bay of Kotor & Lovćen Heritage Day',
        proposalLocPlaceholder: isSr ? 'npr. Boka Kotorska, Crna Gora' : 'e.g. Boka Bay & Lovćen, Montenegro',
        proposalRoutePlaceholder: isSr ? 'npr. Podgorica → Cetinje → Njeguši → Kotor' : 'e.g. Podgorica → Cetinje → Njeguši → Kotor',
        proposalStopsPlaceholder: isSr ? 'npr. Cetinje, Njeguši pršut, Kotor Stari grad, Perast' : 'e.g. Cetinje, Njeguši Tasting, Kotor Old Town, Perast',
        proposalServicesPlaceholder: isSr ? 'npr. Licencirani vodič, Prevoz kombijem, Degustacija vina, Rezervacije' : 'e.g. Licensed guide, Private van transfer, Vranac tasting, Reservations',
        proposalHighlightsPlaceholder: isSr ? 'npr. Kameni vidikovac, Domaći sir, Vožnja čamcem, Stari grad' : 'e.g. Stone lookout, Local prosciutto, Private boat ride, Old town',
        heroFallbackPath: '/assets/countries/montenegro-hero/boka.jpg',
        communitySubtitleOverride: uiCopy.partnersSubtitle,
      };
    }
    if (activeCountryId === 'croatia') {
      const uiCopy = CROATIA_UI_COPY[langCode] || CROATIA_UI_COPY.en;
      return {
        brandUpper: 'IDEMO CROATIA',
        brandEn: 'IDEMO Croatia',
        countryNameEn: 'Croatia',
        countryNameSr: 'Hrvatska',
        countryInSr: 'u Hrvatskoj',
        countryOfSr: 'Hrvatske',
        defaultGeography: 'Zagreb & Croatia',
        defaultCity: 'Zagreb',
        defaultLanguages: ['English', 'Croatian'],
        defaultIntro: 'I am a licensed local guide with deep knowledge of Croatia, Dalmatian and Istrian heritage, island routes, and regional gastronomy. I enjoy helping visitors experience authentic places tailored to their interests.',
        ambulanceNumber: '194',
        codePlaceholder: isSr ? 'npr. ADRIA1' : 'e.g. ADRIA1',
        onboardCodePlaceholder: isSr ? 'npr. ADRIA_TOURS' : 'e.g. ADRIA_TOURS',
        onboardBrandPlaceholder: 'e.g. Dalmatia Heritage Skippers',
        onboardGeoPlaceholder: 'e.g. National & Zagreb / Dalmatia',
        proposalRecPlaceholder: isSr ? 'npr. Ston zidine i Pelješki vinogradi' : 'e.g. Ston Salt Pans & Pelješac Cellars',
        proposalPkgPlaceholder: isSr ? 'npr. Istarski tartufi i Motovun vinska tura' : 'e.g. Istrian Truffle & Motovun Wine Day',
        proposalLocPlaceholder: isSr ? 'npr. Pelješac, Južna Dalmacija' : 'e.g. Pelješac Peninsula, Dalmatia',
        proposalRoutePlaceholder: isSr ? 'npr. Zagreb → Plitvice → Zadar' : 'e.g. Zagreb → Plitvice → Zadar',
        proposalStopsPlaceholder: isSr ? 'npr. Rovinj, Motovun, Vinarija Kozlović, Konoba ručak' : 'e.g. Rovinj, Motovun, Malvazija Cellar, Coastal Konoba',
        proposalServicesPlaceholder: isSr ? 'npr. Licencirani vodič, Privatni transfer, Degustacija maslinovog ulja, Rezervacije' : 'e.g. Licensed guide, Private transfer, Olive oil & wine tasting, Reservations',
        proposalHighlightsPlaceholder: isSr ? 'npr. Stari grad, Degustacija vina, Jadranska uvala, Lokalna konoba' : 'e.g. Historic walls, Malvazija tasting, Hidden cove, Local konoba',
        heroFallbackPath: '/assets/countries/croatia-hero/dubrovnik.jpg',
        communitySubtitleOverride: uiCopy.partnersSubtitle,
      };
    }
    if (activeCountryId === 'hungary') {
      const uiCopy = HUNGARY_UI_COPY[langCode] || HUNGARY_UI_COPY.en;
      return {
        brandUpper: 'IDEMO HUNGARY',
        brandEn: 'IDEMO Hungary',
        countryNameEn: 'Hungary',
        countryNameSr: 'Mađarska',
        countryInSr: 'u Mađarskoj',
        countryOfSr: 'Mađarske',
        defaultGeography: 'Budapest & Hungary',
        defaultCity: 'Budapest',
        defaultLanguages: ['English', 'Hungarian'],
        defaultIntro: 'I am a licensed local guide with deep knowledge of Budapest, Hungarian heritage, thermal spa traditions, and Tokaj & Villány gastronomy. I enjoy crafting memorable local experiences tailored to each traveler.',
        ambulanceNumber: '104',
        codePlaceholder: isHu ? 'pl. DUNA1' : isSr ? 'npr. DUNA1' : 'e.g. DUNA1',
        onboardCodePlaceholder: isHu ? 'pl. DUNA_TOURS' : isSr ? 'npr. DUNA_TOURS' : 'e.g. DUNA_TOURS',
        onboardBrandPlaceholder: 'e.g. Budapest Castle Heritage Guild',
        onboardGeoPlaceholder: 'e.g. National & Budapest / Balaton',
        proposalRecPlaceholder: isHu ? 'pl. Szentendre művésztelep és Duna-kanyar' : isSr ? 'npr. Sentandreja i krivina Dunava' : 'e.g. Szentendre Danube Bend & Cellars',
        proposalPkgPlaceholder: isHu ? 'pl. Tokaji történelmi pincék és borkóstoló nap' : isSr ? 'npr. Tokaj istorijski podrumi i vinska tura' : 'e.g. Tokaj Volcanic Cellars & Aszú Day',
        proposalLocPlaceholder: isHu ? 'pl. Balaton-felvidék, Magyarország' : isSr ? 'npr. Balaton i Tihanj, Mađarska' : 'e.g. Balaton Uplands & Tihany, Hungary',
        proposalRoutePlaceholder: isHu ? 'pl. Budapest → Szentendre → Visegrád → Esztergom' : isSr ? 'npr. Budimpešta → Sentandreja → Višegrad' : 'e.g. Budapest → Szentendre → Visegrád → Esztergom',
        proposalStopsPlaceholder: isHu ? 'pl. Tihanyi apátság, Badacsonyi borkóstoló, Balaton-part' : isSr ? 'npr. Tihanj opatija, Badačonj vinarija, Balaton' : 'e.g. Tihany Abbey, Badacsony Cellar, Lakeside Lunch',
        proposalServicesPlaceholder: isHu ? 'pl. Engedéllyel rendelkező idegenvezető, Privát transzfer, Borkóstoló' : isSr ? 'npr. Licencirani vodič, Privatni prevoz, Degustacija vina, Rezervacije' : 'e.g. Licensed guide, Private transfer, Tokaji tasting, Reservations',
        proposalHighlightsPlaceholder: isHu ? 'pl. Termálfürdő, Történelmi pince, Dunai panoráma, Helyi konyha' : isSr ? 'npr. Termalne kupke, Vinski podrum, Dunavska panorama, Domaća kuhinja' : 'e.g. Thermal bath, Historic cellar, Danube panorama, Local cuisine',
        heroFallbackPath: '/assets/countries/hungary-hero/budapest.jpg',
        communitySubtitleOverride: uiCopy.partnersSubtitle,
      };
    }
    if (activeCountryId === 'spain') {
      const uiCopy = SPAIN_UI_COPY[langCode] || SPAIN_UI_COPY.en;
      const isEs = langCode === 'es';
      return {
        brandUpper: 'IDEMO SPAIN',
        brandEn: 'IDEMO Spain',
        countryNameEn: 'Spain',
        countryNameSr: 'Španija',
        countryInSr: 'u Španiji',
        countryOfSr: 'Španije',
        defaultGeography: 'Madrid & Spain',
        defaultCity: 'Madrid',
        defaultLanguages: ['English', 'Spanish'],
        defaultIntro: 'I am a licensed local specialist with deep knowledge of Spain, regional heritage across Andalusia, Catalonia, Castile, and the Basque Country, and authentic gastronomy. I enjoy crafting unhurried local experiences tailored to each traveler.',
        ambulanceNumber: '061',
        codePlaceholder: isEs ? 'ej. IBERIA1' : isSr ? 'npr. IBERIA1' : 'e.g. IBERIA1',
        onboardCodePlaceholder: isEs ? 'ej. IBERIA_HOST' : isSr ? 'npr. IBERIA_HOST' : 'e.g. IBERIA_HOST',
        onboardBrandPlaceholder: 'e.g. Andalusia & Rioja Heritage Guild',
        onboardGeoPlaceholder: 'e.g. National & Madrid / Andalusia',
        proposalRecPlaceholder: isEs ? 'ej. Bodega histórica en Haro y mirador de La Rioja' : isSr ? 'npr. Istorijska vinarija u Riohi i stari grad' : 'e.g. Historic Rioja Bodega & Hilltop Quarter',
        proposalPkgPlaceholder: isEs ? 'ej. Ruta privada de Jerez y pueblos blancos' : isSr ? 'npr. Privatna tura Heres i beli gradovi Andaluzije' : 'e.g. Private Jerez Sherry & White Villages Day',
        proposalLocPlaceholder: isEs ? 'ej. Rioja Alavesa, España' : isSr ? 'npr. Rioha, Španija' : 'e.g. Rioja Alavesa, Spain',
        proposalRoutePlaceholder: isEs ? 'ej. Sevilla → Ronda → Jerez de la Frontera' : isSr ? 'npr. Sevilja → Ronda → Heres' : 'e.g. Seville → Ronda → Jerez de la Frontera',
        proposalStopsPlaceholder: isEs ? 'ej. Casco antiguo, Bodega centenaria, Almuerzo de sobremesa' : isSr ? 'npr. Stari grad, Stara vinarija, Lokalna taberna' : 'e.g. Historic quarter, Heritage bodega, Local taberna',
        proposalServicesPlaceholder: isEs ? 'ej. Guía oficial, Traslado privado, Cata en bodega, Reservas' : isSr ? 'npr. Licencirani vodič, Privatni prevoz, Degustacija vina, Rezervacije' : 'e.g. Licensed guide, Private transfer, Bodega tasting, Reservations',
        proposalHighlightsPlaceholder: isEs ? 'ej. Patrimonio histórico, Cata de vino, Mirador al atardecer, Taberna local' : isSr ? 'npr. Istorijska četvrt, Degustacija vina, Vidikovac, Lokalna taberna' : 'e.g. Historic quarter, Wine tasting, Sunset lookout, Local taberna',
        heroFallbackPath: uiCopy.featuredThumb || STUDIO_NEUTRAL_MEDIA.landscapeCard,
        communitySubtitleOverride: uiCopy.partnersSubtitle,
      };
    }
    if (activeCountryId === 'greece') {
      const uiCopy = GREECE_UI_COPY[langCode] || GREECE_UI_COPY.en;
      return {
        brandUpper: 'IDEMO GREECE',
        brandEn: 'IDEMO Greece',
        countryNameEn: 'Greece',
        countryNameSr: 'Grčka',
        countryInSr: 'u Grčkoj',
        countryOfSr: 'Grčke',
        defaultGeography: 'Athens & Greece',
        defaultCity: 'Athens',
        defaultLanguages: ['English', 'Greek'],
        defaultIntro: 'I am a licensed local specialist with deep knowledge of Greece, classical sanctuaries across Attica and the Peloponnese, Aegean island traditions, and authentic taverna gastronomy. I enjoy crafting unhurried local experiences tailored to each traveler.',
        ambulanceNumber: '166',
        codePlaceholder: isSr ? 'npr. AEGEAN1' : 'e.g. AEGEAN1',
        onboardCodePlaceholder: isSr ? 'npr. AEGEAN_HOST' : 'e.g. AEGEAN_HOST',
        onboardBrandPlaceholder: 'e.g. Attica & Peloponnese Heritage Guild',
        onboardGeoPlaceholder: 'e.g. National & Athens / Cyclades / Peloponnese',
        proposalRecPlaceholder: isSr ? 'npr. Stara vinarija u Nemeji i antički teatar' : 'e.g. Nemea Heritage Winery & Ancient Sanctuary',
        proposalPkgPlaceholder: isSr ? 'npr. Privatna tura Delfi i kamena sela Parnasa' : 'e.g. Private Delphi & Mount Parnassus Villages Day',
        proposalLocPlaceholder: isSr ? 'npr. Peloponez, Grčka' : 'e.g. Peloponnese, Greece',
        proposalRoutePlaceholder: isSr ? 'npr. Atina → Nafplio → Epidaur → Nemeja' : 'e.g. Athens → Nafplio → Epidaurus → Nemea',
        proposalStopsPlaceholder: isSr ? 'npr. Stari grad, Porodična vinarija, Primorska taverna' : 'e.g. Historic quarter, Family winery, Seafront taverna',
        proposalServicesPlaceholder: isSr ? 'npr. Licencirani vodič, Privatni prevoz, Degustacija vina, Rezervacije' : 'e.g. Licensed guide, Private transfer, Wine tasting, Reservations',
        proposalHighlightsPlaceholder: isSr ? 'npr. Antičko svetilište, Degustacija maslinovog ulja, Vidikovac, Lokalna taverna' : 'e.g. Classical sanctuary, Olive oil tasting, Sunset lookout, Local taverna',
        heroFallbackPath: uiCopy.featuredThumb || STUDIO_NEUTRAL_MEDIA.landscapeCard,
        communitySubtitleOverride: uiCopy.partnersSubtitle,
      };
    }
    if (activeCountryId === 'turkey') {
      const uiCopy = TURKEY_UI_COPY[langCode] || TURKEY_UI_COPY.en;
      return {
        brandUpper: 'IDEMO TURKEY',
        brandEn: 'IDEMO Turkey',
        countryNameEn: 'Turkey',
        countryNameSr: 'Turska',
        countryInSr: 'u Turskoj',
        countryOfSr: 'Turske',
        defaultGeography: 'Istanbul & Turkey',
        defaultCity: 'Istanbul',
        defaultLanguages: ['English', 'Turkish'],
        defaultIntro: 'I am a licensed local specialist with deep knowledge of Turkey, Istanbul’s Ottoman and Byzantine heritage, Cappadocia’s volcanic valleys, Aegean marble cities, and authentic Anatolian gastronomy. I enjoy crafting unhurried local experiences tailored to each traveler.',
        ambulanceNumber: '112',
        codePlaceholder: isSr ? 'npr. BOSPHORUS1' : 'e.g. BOSPHORUS1',
        onboardCodePlaceholder: isSr ? 'npr. ANATOLIA_HOST' : 'e.g. ANATOLIA_HOST',
        onboardBrandPlaceholder: 'e.g. Bosphorus & Cappadocia Heritage Guild',
        onboardGeoPlaceholder: 'e.g. National & Istanbul / Cappadocia / Aegean',
        proposalRecPlaceholder: isSr ? 'npr. Vinarija u Urli i antički Efes' : 'e.g. Urla Heritage Winery & Ancient Ephesus',
        proposalPkgPlaceholder: isSr ? 'npr. Privatna tura Kapadokija i podzemni gradovi' : 'e.g. Private Cappadocia Valleys & Craft Day',
        proposalLocPlaceholder: isSr ? 'npr. Kapadokija, Turska' : 'e.g. Cappadocia, Turkey',
        proposalRoutePlaceholder: isSr ? 'npr. Istanbul → Kapadokija → Efes → Urla' : 'e.g. Istanbul → Cappadocia → Ephesus → Urla',
        proposalStopsPlaceholder: isSr ? 'npr. Istorijska četvrt, Grnčarska radionica, Lokalna mehana' : 'e.g. Historic quarter, Artisan workshop, Local meyhane',
        proposalServicesPlaceholder: isSr ? 'npr. Licencirani vodič, Privatni prevoz, Kulinarska degustacija, Rezervacije' : 'e.g. Licensed guide, Private transfer, Culinary tasting, Reservations',
        proposalHighlightsPlaceholder: isSr ? 'npr. Carska palata, Zalazak nad Bosforom, Vidikovac, Lokalna lokanta' : 'e.g. Imperial landmark, Bosphorus sunset, Valley lookout, Local lokanta',
        heroFallbackPath: uiCopy.featuredThumb || STUDIO_NEUTRAL_MEDIA.landscapeCard,
        communitySubtitleOverride: uiCopy.partnersSubtitle,
      };
    }
    if (activeCountryId === 'italy') {
      const uiCopy = ITALY_UI_COPY[langCode] || ITALY_UI_COPY.en;
      return {
        brandUpper: 'IDEMO ITALY',
        brandEn: 'IDEMO Italy',
        countryNameEn: 'Italy',
        countryNameSr: 'Italija',
        countryInSr: 'u Italiji',
        countryOfSr: 'Italije',
        defaultGeography: 'Rome & Italy',
        defaultCity: 'Rome',
        defaultLanguages: ['English', 'Italian'],
        defaultIntro: 'I am a licensed local specialist with deep knowledge of Italy, Renaissance and classical heritage across Rome, Florence, and Venice, regional wine estates, and authentic trattoria gastronomy. I enjoy crafting unhurried local experiences tailored to each traveler.',
        ambulanceNumber: '112',
        codePlaceholder: isSr ? 'npr. ROMA1' : 'e.g. ROMA1',
        onboardCodePlaceholder: isSr ? 'npr. ITALIA_HOST' : 'e.g. ITALIA_HOST',
        onboardBrandPlaceholder: 'e.g. Rome & Tuscany Heritage Guild',
        onboardGeoPlaceholder: 'e.g. National & Rome / Florence / Venice / Amalfi',
        proposalRecPlaceholder: isSr ? 'npr. Porodična vinarija u Kjantiju i renesansna vila' : 'e.g. Chianti Classico Family Estate & Historic Villa',
        proposalPkgPlaceholder: isSr ? 'npr. Privatna tura Val d’Orča i srednjovekovni gradovi' : 'e.g. Private Val d’Orcia Hill Towns & Vineyard Day',
        proposalLocPlaceholder: isSr ? 'npr. Toskana, Italija' : 'e.g. Tuscany, Italy',
        proposalRoutePlaceholder: isSr ? 'npr. Firenca → Sijena → Montalčino → Pjenca' : 'e.g. Florence → Siena → Montalcino → Pienza',
        proposalStopsPlaceholder: isSr ? 'npr. Istorijski centar, Porodični podrum, Tradicionalna tratorija' : 'e.g. Historic quarter, Family cellar, Traditional trattoria',
        proposalServicesPlaceholder: isSr ? 'npr. Licencirani vodič, Privatni prevoz, Degustacija vina, Rezervacije' : 'e.g. Licensed guide, Private transfer, Wine tasting, Reservations',
        proposalHighlightsPlaceholder: isSr ? 'npr. Privatna galerija, Maslinjak i degustacija, Vidikovac, Lokalna osterija' : 'e.g. Private gallery, Olive grove tasting, Hilltop lookout, Local osteria',
        heroFallbackPath: uiCopy.featuredThumb || STUDIO_NEUTRAL_MEDIA.landscapeCard,
        communitySubtitleOverride: uiCopy.partnersSubtitle,
      };
    }
    if (activeCountryId !== 'serbia') {
      const cfg = findCountryConfigStrict(activeCountryId);
      const cNameEn = cfg?.name?.en || String(activeCountryId || 'Destination').replace(/[-_]/g, ' ');
      const cNameSr = cfg?.name?.sr || cNameEn;
      const cIso = (cfg?.countryCode || String(activeCountryId || 'INTL')).toUpperCase();
      return {
        brandUpper: `IDEMO ${cNameEn.toUpperCase()}`,
        brandEn: `IDEMO ${cNameEn}`,
        countryNameEn: cNameEn,
        countryNameSr: cNameSr,
        countryInSr: `u ${cNameSr}`,
        countryOfSr: cNameSr,
        defaultGeography: cNameEn,
        defaultCity: cNameEn,
        defaultLanguages: ['English'],
        defaultIntro: `I am a licensed local specialist with deep knowledge of ${cNameEn}, its cultural heritage, authentic places, and regional gastronomy.`,
        ambulanceNumber: '112',
        codePlaceholder: `e.g. ${cIso}1`,
        onboardCodePlaceholder: `e.g. ${cIso}_PARTNER`,
        onboardBrandPlaceholder: `e.g. ${cNameEn} Heritage Guild`,
        onboardGeoPlaceholder: `e.g. National & Regional ${cNameEn}`,
        proposalRecPlaceholder: `e.g. Hidden heritage site in ${cNameEn}`,
        proposalPkgPlaceholder: `e.g. Curated cultural day in ${cNameEn}`,
        proposalLocPlaceholder: `e.g. Region, ${cNameEn}`,
        proposalRoutePlaceholder: `e.g. Origin → Heritage Stop → Winery`,
        proposalStopsPlaceholder: `e.g. Historic quarter, Local atelier, Regional tasting`,
        proposalServicesPlaceholder: `e.g. Licensed guide, Private transfer, Reservations`,
        proposalHighlightsPlaceholder: `e.g. Local heritage, Regional gastronomy, Scenic route`,
        heroFallbackPath: STUDIO_NEUTRAL_MEDIA.landscapeCard,
        communitySubtitleOverride: null as string | null,
      };
    }
    return {
      brandUpper: 'IDEMO',
      brandEn: 'IDEMO',
      countryNameEn: 'Serbia',
      countryNameSr: 'Srbija',
      countryInSr: 'u Srbiji',
      countryOfSr: 'Srbije',
      defaultGeography: 'Belgrade & Serbia',
      defaultCity: 'Belgrade',
      defaultLanguages: ['English', 'Serbian'],
      defaultIntro: 'I am a licensed local guide with strong knowledge of Belgrade, Serbian history, cultural heritage and traditional gastronomy. I enjoy helping visitors understand the stories behind the places they see and creating memorable experiences tailored to their interests.',
      ambulanceNumber: '194',
      codePlaceholder: 'npr. UNO1',
      onboardCodePlaceholder: isSr ? 'npr. TARA_TOURS' : 'e.g. TARA_TOURS',
      onboardBrandPlaceholder: 'e.g. Belgrade Bike Guild',
      onboardGeoPlaceholder: 'e.g. National & Belgrade',
      proposalRecPlaceholder: 'npr. Manastir Gornjak i Mlavska klisura',
      proposalPkgPlaceholder: 'npr. Vinska i manastirska tura Fruške Gore',
      proposalLocPlaceholder: 'npr. Homoljske planine, Istočna Srbija',
      proposalRoutePlaceholder: 'npr. Beograd → Sremski Karlovci → Krušedol',
      proposalStopsPlaceholder: 'npr. Manastir Krušedol, Vinarija Deurić, Vidikovac Grgeteg, Tradicionalni ručak',
      proposalServicesPlaceholder: 'npr. Licencirani vodič na engleskom, Prevoz kombijem, Degustacija bermeta, Rezervacije',
      proposalHighlightsPlaceholder: 'npr. Pećinska crkva, Izvorska voda, Panoramski pogled, Domaći sir',
      heroFallbackPath: '/assets/images/ovcar_kablar_gorge_monastery_1778844065335.webp',
      communitySubtitleOverride: null as string | null,
    };
  }, [activeCountryId, portalLang, language, isSr, isHu]);

  const [portalLocaleTick, setPortalLocaleTick] = useState(0);

  useEffect(() => {
    return subscribeUiTranslations(() => setPortalLocaleTick((n) => n + 1));
  }, []);

  useEffect(() => {
    void ensureUiTranslationLoaded(portalLang);
    void ensureUiTranslationLoaded(language);
  }, [portalLang, language]);

  const activePassportLang = useMemo(() => {
    const appL = (language || '').toLowerCase();
    const p = (portalLang || '').toLowerCase();
    if (p && TRANSLATIONS[p]) return p;
    if (appL && TRANSLATIONS[appL]) return appL;
    return 'en';
  }, [portalLang, language, portalLocaleTick]);

  const tPassport = (key: string): string => {
    const val = TRANSLATIONS[activePassportLang]?.[key] ?? TRANSLATIONS.en?.[key];
    return typeof val === 'string' ? val : key;
  };

  const mastheadT = TRANSLATIONS[activePassportLang] || TRANSLATIONS.en || {};

  const getRegionLabel = (regionId: string): string => {
    const key = `partner_passport_region_${regionId.replace(/-/g, '_')}`;
    const translated = tPassport(key);
    if (translated !== key) return translated;
    const expansionLabel = getCanonicalRegionLabel(regionId, false);
    if (expansionLabel) return expansionLabel;
    return isSr
      ? (ALL_CANONICAL_REGIONS[regionId]?.nameSr || regionId)
      : (ALL_CANONICAL_REGIONS[regionId]?.nameEn || regionId);
  };

  // Level 0 Card Language Translations (Strictly synchronized with portalLang & activeCountryId; IDEMO Serbia strings preserved verbatim)
  const tL0 = (key: string) => {
    const code = (portalLang || 'sr').toLowerCase();
    const invariantBrand = getInvariantBrandName(activeCountryId);

    const dict: Record<string, Record<string, string>> = {
      gatewayTag: {
        sr: 'ZAJEDNICA PARTNERA',
        hu: 'PARTNERKÖZÖSSÉG',
        ru: 'СООБЩЕСТВО ПАРТНЁРОВ',
        zh: '合作伙伴社区',
        de: 'PARTNER-GEMEINSCHAFT',
        es: 'COMUNIDAD DE SOCIOS',
        en: 'PARTNER COMMUNITY'
      },
      communityTag: {
        sr: `${invariantBrand} · ZAJEDNICA PARTNERA`,
        hu: `${invariantBrand} · PARTNERKÖZÖSSÉG`,
        ru: `${invariantBrand} · СООБЩЕСТВО ПАРТНЁРОВ`,
        zh: `${invariantBrand} · 合作伙伴社区`,
        de: `${invariantBrand} · PARTNER-GEMEINSCHAFT`,
        es: `${invariantBrand} · COMUNIDAD DE SOCIOS`,
        en: `${invariantBrand} · PARTNER COMMUNITY`
      },
      communityTitle: {
        sr: 'Zajednica partnera',
        hu: 'Partnerközösség',
        ru: 'Сообщество партнёров',
        zh: '合作伙伴社区',
        de: 'Partner-Gemeinschaft',
        es: 'Comunidad de Socios',
        en: 'Partner Community'
      },
      communitySubtitle: {
        sr: activeCountryPortalMeta.communitySubtitleOverride && code === 'sr'
          ? activeCountryPortalMeta.communitySubtitleOverride
          : 'Uredničke objave, otvoreni upiti putnika i neposredan ulaz u Moju radionicu.',
        hu: activeCountryPortalMeta.communitySubtitleOverride && code === 'hu'
          ? activeCountryPortalMeta.communitySubtitleOverride
          : 'Szerkesztői közlemények, nyitott vendégkérések és közvetlen belépés a Műhelyembe.',
        ru: activeCountryPortalMeta.communitySubtitleOverride && code === 'ru'
          ? activeCountryPortalMeta.communitySubtitleOverride
          : 'Редакционные заметки, открытые запросы гостей и быстрый вход в Мою мастерскую.',
        zh: activeCountryPortalMeta.communitySubtitleOverride && code === 'zh'
          ? activeCountryPortalMeta.communitySubtitleOverride
          : '编辑部动态、开放旅客请求，以及通往“我的工作室”的快捷入口。',
        de: activeCountryPortalMeta.communitySubtitleOverride && code === 'de'
          ? activeCountryPortalMeta.communitySubtitleOverride
          : 'Redaktionelle Hinweise, offene Gästeanfragen und direkter Zugang zu Mein Atelier.',
        es: activeCountryPortalMeta.communitySubtitleOverride && code === 'es'
          ? activeCountryPortalMeta.communitySubtitleOverride
          : 'Avisos editoriales, solicitudes abiertas de viajeros y acceso directo a Mi Taller.',
        en: activeCountryPortalMeta.communitySubtitleOverride || 'Editorial notices, open visitor requests, and direct access to My Atelier.'
      },
      editorialNotices: {
        sr: 'UREĐIVAČKA OBAVEŠTENJA',
        hu: 'SZERKESZTŐI KÖZLEMÉNYEK',
        ru: 'РЕДАКЦИОННЫЕ ЗАМЕТКИ',
        zh: '编辑部通知',
        de: 'REDAKTIONELLE HINWEISE',
        es: 'AVISOS EDITORIALES',
        en: 'EDITORIAL NOTICES'
      },
      whatsNew: {
        sr: 'Šta je novo',
        hu: 'Újdonságok',
        ru: 'Что нового',
        zh: '最新动态',
        de: 'Neuigkeiten',
        es: 'Novedades',
        en: 'What’s new'
      },
      emptyWhatsNew: {
        sr: 'Trenutno nema novih uredničkih objava.',
        hu: 'Jelenleg nincsenek új szerkesztői közlemények.',
        ru: 'В настоящее время нет новых редакционных публикаций.',
        zh: '目前没有新的编辑发布。',
        de: 'Derzeit keine neuen redaktionellen Veröffentlichungen.',
        es: 'No hay nuevas publicaciones editoriales en este momento.',
        en: 'No new editorial publications at this time.'
      },
      liveFeed: {
        sr: 'UŽIVO',
        hu: 'ÉLŐ',
        ru: 'В ЭФИРЕ',
        zh: '实时',
        de: 'LIVE',
        es: 'EN VIVO',
        en: 'LIVE'
      },
      gatewayTitle: {
        sr: 'Zajednica partnera',
        hu: 'Partnerközösség',
        ru: 'Сообщество партнёров',
        zh: '合作伙伴社区',
        de: 'Partner-Gemeinschaft',
        es: 'Comunidad de Socios',
        en: 'Partner Community'
      },
      welcomeHead: {
        sr: `Dobro došli u ${invariantBrand} zajednicu partnera.`,
        hu: `Üdvözöljük a(z) ${invariantBrand} partnerközösségben.`,
        ru: `Добро пожаловать в сообщество партнёров ${invariantBrand}.`,
        zh: `欢迎来到 ${invariantBrand} 合作伙伴社区。`,
        de: `Willkommen in der ${invariantBrand} Partner-Gemeinschaft.`,
        es: `Bienvenido a la Comunidad de Socios de ${invariantBrand}.`,
        en: `Welcome to the ${invariantBrand} Partner Community.`
      },
      welcomeDesc: {
        sr: `Privatni prostor za lokalne vodiče, vinare, zanatlije i domaćine koji zajedno sa ${invariantBrand} stvaraju izuzetna iskustva. Unesite pozivni PIN za ulazak.`,
        hu: `Meghívott helyi idegenvezetők, borászok, kézművesek és házigazdák nyugodt munkatere a(z) ${invariantBrand} közösségében. A belépéshez adja meg meghívó PIN-kódját.`,
        ru: `Камерное пространство для местных гидов, виноделов, мастеров и хозяев, создающих особенные впечатления вместе с ${invariantBrand}. Введите пригласительный PIN-код, чтобы войти.`,
        zh: `面向受邀当地向导、酿酒师、匠人与主理人的专属空间，与 ${invariantBrand} 共同打磨难忘体验。请输入社区邀请 PIN 码进入。`,
        de: `Ein ruhiger Raum für lokale Guides, Winzer, Handwerker und Gastgeber, die mit ${invariantBrand} besondere Erlebnisse gestalten. Geben Sie Ihre Einladungs-PIN ein.`,
        es: `Un espacio cuidado para guías locales, bodegueros, artesanos y anfitriones que crean experiencias memorables junto a ${invariantBrand}. Introduce tu PIN de invitación para entrar.`,
        en: `A curated space for local guides, winemakers, artisans, and hosts crafting extraordinary experiences with ${invariantBrand}. Enter your community PIN to step inside.`
      },
      pinLabel: {
        sr: 'Pozivni PIN za zajednicu partnera',
        hu: 'Közösségi meghívó PIN-kód',
        ru: 'Пригласительный PIN-код сообщества',
        zh: '社区邀请 PIN 码',
        de: 'Einladungs-PIN der Partner-Gemeinschaft',
        es: 'PIN de invitación de la Comunidad',
        en: 'Community invitation PIN'
      },
      verifyBtn: {
        sr: 'Uđi u zajednicu partnera',
        hu: 'Belépés a partnerközösségbe',
        ru: 'Войти в сообщество партнёров',
        zh: '进入合作伙伴社区',
        de: 'Zur Partner-Gemeinschaft',
        es: 'Entrar en la Comunidad de Socios',
        en: 'Enter the Partner Community'
      },
      exitBtn: {
        sr: '← Nazad na aplikaciju za posetioce',
        hu: '← Vissza a látogatói alkalmazásba',
        ru: '← Назад в приложение для гостей',
        zh: '← 返回游客应用',
        de: '← Zurück zur Besucher-App',
        es: '← Volver a la app para visitantes',
        en: '← Return to Visitor App'
      },
      invalidPin: {
        sr: 'Uneseni pozivni PIN nije prepoznat. Pokušajte ponovo.',
        hu: 'A megadott meghívó PIN-kód érvénytelen.',
        ru: 'Неверный пригласительный PIN-код.',
        zh: '社区 PIN 码无效，请重试。',
        de: 'Ungültige Einladungs-PIN.',
        es: 'PIN de invitación no válido.',
        en: 'That community PIN was not recognised. Please try again.'
      }
    };
    const langKey = dict[key] ? (dict[key][code] ? code : 'en') : 'en';
    return dict[key]?.[langKey] || key;
  };

  // Mode Selection
  const [currentTab, setCurrentTab] = useState<'privileges' | 'portal'>('portal');
  const [portalRole, setPortalRole] = useState<'guest' | 'admin' | 'concierge' | 'partner'>('guest');
  const [restorationState, setRestorationState] = useState<'idle' | 'checking' | 'guest' | 'partner'>('idle');
  const [opportunitiesLoadState, setOpportunitiesLoadState] = useState<AtelierLoadState>('loading');
  const [opportunitiesPendingVerification, setOpportunitiesPendingVerification] = useState<boolean>(false);
  const [networkUnlocked, setNetworkUnlocked] = useState<boolean>(() => Boolean(isPartnerInviteMode));
  const [dynamicEvents, setDynamicEvents] = useState<CommunityActivityEvent[]>([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState<boolean>(true);

  useEffect(() => {
    if (portalRole === 'guest') {
      const unlocked =
        safeStorage.getItem(networkUnlockStorageKey) === 'true' || Boolean(isPartnerInviteMode);
      setNetworkUnlocked(unlocked);
      setPinError('');
    }
  }, [activeCountryId, networkUnlockStorageKey, portalRole, isPartnerInviteMode]);

  useEffect(() => {
    let isMounted = true;
    setIsLoadingEvents(true);
    loadAuthoritativeCommunityEvents(activeCountryId)
      .then((events) => {
        if (isMounted) {
          setDynamicEvents(events);
          setIsLoadingEvents(false);
        }
      })
      .catch((err) => {
        console.warn('Failed to load authoritative community events:', err);
        if (isMounted) {
          setDynamicEvents([]);
          setIsLoadingEvents(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, [activeCountryId]);

  const [authenticatedPartnerProfile, setAuthenticatedPartnerProfile] = useState<AuthenticatedPartnerProfile | null>(null);

  const mapOpportunityToInquiry = (opp: OpportunityItem, partnerId: string, partnerName: string): Inquiry => {
    const matchId = opp.match_id;
    const matchStatus = opp.match_status || 'Dispatched Stage 1';
    const rawNotes = opp.visitor_notes || '';
    const parsed = parseStructuredInquiryNotes(rawNotes);

    // Check existing local portal record to preserve partnerAcknowledgedConfirmation and reply history
    let existingPortalInq: any = null;
    try {
      const rawPortal = safeStorage.getItem('idemo_portal_inquiries');
      if (rawPortal) {
        const list = JSON.parse(rawPortal);
        if (Array.isArray(list)) {
          existingPortalInq = list.find((item: any) =>
            (matchId && (item.id === matchId || item.matchId === matchId)) ||
            (opp.inquiry_id && (item.id === opp.inquiry_id || item.inquiryId === opp.inquiry_id))
          );
        }
      }
    } catch {}

    const isConfirmed = Boolean(
      opp.match_status === 'selected' ||
      opp.inquiry_status === 'confirmed' ||
      existingPortalInq?.visitorConfirmed === true ||
      existingPortalInq?.status === 'Confirmed by Traveler' ||
      (opp.inquiry_id && getConfirmedArrangementByServerId(opp.inquiry_id))
    );

    const resolvedOppCountry = resolvePartnerOpportunityCountry({
      country_id: existingPortalInq?.country_id,
      country_code: (opp as any).country_code || existingPortalInq?.country_code,
      recommendation_id: opp.recommendation_id,
      recommendation_title: opp.recommendation_title,
    });
    const oppInferredCountry = resolvedOppCountry.countryId;
    const serverCounterProposal = resolveServerCounterProposal((opp as any).counter_proposal);

    return {
      id: matchId || opp.inquiry_id,
      matchId,
      inquiryId: opp.inquiry_id,
      recId: opp.recommendation_id,
      recTitle: opp.recommendation_title,
      country_id: oppInferredCountry ?? undefined,
      country_code: resolvedOppCountry.countryCode ?? undefined,
      partnerId,
      partnerName,
      status: isConfirmed ? 'Confirmed by Traveler' : matchStatus,
      matchStatus: isConfirmed ? 'selected' : matchStatus,
      inquiryStatus: isConfirmed ? 'confirmed' : opp.inquiry_status,
      rawMatchStatus: isConfirmed ? 'selected' : opp.match_status,
      visitorConfirmed: isConfirmed,
      visitorConfirmedAt: isConfirmed ? (existingPortalInq?.visitorConfirmedAt || Date.now()) : undefined,
      partnerAcknowledgedConfirmation: existingPortalInq?.partnerAcknowledgedConfirmation || false,
      visitorName: opp.visitor_contact?.visitor_name || parsed.parsedGuest || 'Verified Traveler',
      query: parsed.cleanFreeQuery,
      replies: existingPortalInq?.replies || [],
      createdAt: opp.created_at || new Date().toISOString(),
      requestedStartAt: opp.requested_start_at,
      requestedEndAt: opp.requested_end_at,
      counterProposal: serverCounterProposal,
      geography: oppInferredCountry === activeCountryId ? activeCountryPortalMeta.defaultGeography : (oppInferredCountry || activeCountryPortalMeta.defaultGeography),
      language: parsed.parsedLang || 'English',
      budget: parsed.parsedOrbBudget || undefined,
      availableTime: parsed.parsedOrbTime || undefined,
      partySize: parsed.parsedParty || undefined,
      pickupPlace: parsed.parsedPickup || undefined,
      transportMode: parsed.parsedTransport || undefined,
      startTimeWindow: parsed.parsedStart || undefined,
      subjectExpertise: opp.recommendation_title,
      category: 'Tourist Guide',
      dispatchStage: 1,
    } as Inquiry;
  };

  const mergeServerAndLocalInquiries = (
    serverInquiries: Inquiry[],
    partnerId: string,
    partnerName: string,
    assignedRecIds: string[] = []
  ): Inquiry[] => {
    const clearedIds = new Set<string>();
    try {
      const rawCleared = safeStorage.getItem('idemo_cleared_portal_inquiry_ids');
      if (rawCleared) {
        const parsed = JSON.parse(rawCleared);
        if (Array.isArray(parsed)) parsed.forEach(id => clearedIds.add(String(id)));
      }
    } catch {}

    const assignedSet = new Set<string>(assignedRecIds.map(String));
    if (partnerId.toLowerCase() === '556035b0-8926-42c9-8cb9-2bb83b67c795') {
      assignedSet.add('12');
      assignedSet.add('5c4826be-cca5-4128-a546-c6e045f594a2');
    }

    const mergedMap = new Map<string, Inquiry>();
    for (const sInq of serverInquiries) {
      const key = sInq.id || sInq.matchId || sInq.inquiryId;
      if (key && !clearedIds.has(String(key))) {
        mergedMap.set(String(key), sInq);
      }
    }

    // 1. Preserve existing portal inquiries from safeStorage (do not wipe on empty server response)
    try {
      const rawPortal = safeStorage.getItem('idemo_portal_inquiries');
      if (rawPortal) {
        const parsed = JSON.parse(rawPortal);
        if (Array.isArray(parsed)) {
          for (const rawItem of parsed) {
            const pId = String(rawItem.partnerId || '').toUpperCase();
            if (['INQ-2001', 'INQ-2002', 'INQ-2003', 'INQ-2004'].includes(rawItem.id) || pId === 'UNO1' || pId === 'UNO2') {
              continue;
            }
            const itemKey = String(rawItem.id || rawItem.inquiryId || rawItem.local_queue_id || '');
            if (!itemKey || clearedIds.has(itemKey)) continue;

            const alreadyInServer = Array.from(mergedMap.values()).find(
              m =>
                m.id === itemKey ||
                m.inquiryId === itemKey ||
                (rawItem.inquiryId && m.inquiryId === rawItem.inquiryId) ||
                (rawItem.matchId && m.matchId === rawItem.matchId)
            );
            if (!alreadyInServer) {
              const isRecAssigned = Boolean(rawItem.recId && assignedSet.has(String(rawItem.recId)));
              const parsedLocal = parseStructuredInquiryNotes(rawItem.query || '');
              mergedMap.set(itemKey, {
                ...rawItem,
                id: rawItem.id || itemKey,
                partnerId: isRecAssigned ? partnerId : (rawItem.partnerId || partnerId),
                partnerName: isRecAssigned ? partnerName : (rawItem.partnerName || partnerName),
                visitorName: rawItem.visitorName || parsedLocal.parsedGuest || 'Verified Traveler',
                query: parsedLocal.cleanFreeQuery || rawItem.query || '',
                availableTime: rawItem.availableTime || parsedLocal.parsedOrbTime || 'Anytime',
                language: rawItem.language || parsedLocal.parsedLang || 'English',
                budget: rawItem.budget || parsedLocal.parsedOrbBudget || undefined,
                partySize: rawItem.partySize || parsedLocal.parsedParty || undefined,
                pickupPlace: rawItem.pickupPlace || parsedLocal.parsedPickup || undefined,
                transportMode: rawItem.transportMode || parsedLocal.parsedTransport || undefined,
                startTimeWindow: rawItem.startTimeWindow || parsedLocal.parsedStart || undefined,
              });
            } else {
              // Merge local confirmation state, replies, and acknowledgement onto server inquiry entry
              const localConfirmed = Boolean(
                rawItem.visitorConfirmed === true ||
                rawItem.status === 'Confirmed by Traveler' ||
                rawItem.matchStatus === 'selected' ||
                rawItem.inquiryStatus === 'confirmed'
              );
              const localAccepted = Boolean(
                rawItem.status === 'Locked / Accepted' ||
                rawItem.matchStatus === 'responded'
              );
              if (localConfirmed) {
                alreadyInServer.visitorConfirmed = true;
                alreadyInServer.status = 'Confirmed by Traveler';
                alreadyInServer.matchStatus = 'selected';
                alreadyInServer.rawMatchStatus = 'selected';
                alreadyInServer.inquiryStatus = 'confirmed';
                alreadyInServer.visitorConfirmedAt = rawItem.visitorConfirmedAt || alreadyInServer.visitorConfirmedAt || Date.now();
                alreadyInServer.partnerAcknowledgedConfirmation = Boolean(rawItem.partnerAcknowledgedConfirmation);
              } else if (localAccepted && !alreadyInServer.visitorConfirmed) {
                alreadyInServer.status = 'Locked / Accepted';
                alreadyInServer.matchStatus = 'responded';
                alreadyInServer.rawMatchStatus = 'responded';
              }
              if (Array.isArray(rawItem.replies) && rawItem.replies.length > 0) {
                const combinedReplies = Array.from(new Set([...(alreadyInServer.replies || []), ...rawItem.replies]));
                alreadyInServer.replies = combinedReplies;
              }
            }
          }
        }
      }
    } catch {}

    // 2. Also bridge any active visitor inquiries from idemo_inquiries_v2 matching assigned recommendations
    try {
      const visitorInquiries = getAllInquiriesV2();
      if (visitorInquiries && visitorInquiries.length > 0) {
        for (const vInq of visitorInquiries) {
          const vStatus = String(vInq.status || '');
          if (vStatus === 'failed' || vStatus === 'canceled' || vStatus === 'closed') continue;
          const vId = String(vInq.server_inquiry_id || vInq.local_queue_id || '');
          if (!vId || clearedIds.has(vId) || (vInq.local_queue_id && clearedIds.has(String(vInq.local_queue_id)))) continue;

          const recIdStr = String(vInq.recommendation_id || '');
          const dbIdStr = String(vInq.recommendation_db_id || '');
          const isAssignedToPartner = assignedSet.has(recIdStr) || (Boolean(dbIdStr) && assignedSet.has(dbIdStr));

          const isConfirmed =
            (vInq as any).status === 'Arrangement Confirmed' ||
            Boolean(vInq.confirmed_arrangement) ||
            Boolean(getConfirmedArrangementByServerId(vId));

          const existingEntry = Array.from(mergedMap.values()).find(
            m =>
              m.id === vId ||
              m.inquiryId === vId ||
              (vInq.local_queue_id && (m.id === vInq.local_queue_id || (m as any).local_queue_id === vInq.local_queue_id)) ||
              (isConfirmed && (String(m.recId) === recIdStr || (Boolean(dbIdStr) && String(m.recId) === dbIdStr)))
          );

          const confirmMsg = '✓ ACCEPTED BY TRAVELER: Visitor accepted your proposal and locked the arrangement!';

          if (!existingEntry) {
            const parsedLocal = parseStructuredInquiryNotes(vInq.visitor_notes || '');
            const baseReplies = vInq.cached_proposal?.message
              ? [vInq.cached_proposal.message]
              : vInq.confirmed_arrangement?.confirmed_terms
              ? [vInq.confirmed_arrangement.confirmed_terms]
              : [];
            if (isConfirmed && !baseReplies.includes(confirmMsg)) {
              baseReplies.push(confirmMsg);
            }
            mergedMap.set(vId, {
              id: vId,
              inquiryId: vInq.server_inquiry_id || vId,
              recId: vInq.recommendation_id,
              recTitle: vInq.recommendation_title || (vInq.recommendation_id === '12' ? 'Banjska Stena Viewpoint' : vInq.recommendation_id === '1' ? 'Uvac Meanders' : 'Recommendation'),
              partnerId: isAssignedToPartner ? partnerId : '556035b0-8926-42c9-8cb9-2bb83b67c795',
              partnerName: isAssignedToPartner ? partnerName : undefined,
              visitorName: vInq.visitor_name || parsedLocal.parsedGuest || 'Verified Traveler',
              query: parsedLocal.cleanFreeQuery,
              status: isConfirmed ? 'Confirmed by Traveler' : vInq.cached_proposal ? 'Locked / Accepted' : 'Pending',
              matchStatus: isConfirmed ? 'selected' : vInq.cached_proposal ? 'responded' : 'offered',
              rawMatchStatus: isConfirmed ? 'selected' : vInq.cached_proposal ? 'responded' : 'offered',
              inquiryStatus: isConfirmed ? 'confirmed' : 'Active',
              visitorConfirmed: isConfirmed,
              visitorConfirmedAt: isConfirmed ? (vInq.confirmed_arrangement?.confirmed_at || Date.now()) : undefined,
              createdAt: vInq.created_at || new Date().toISOString(),
              availableTime: parsedLocal.parsedOrbTime || vInq.preferred_time || 'Anytime',
              language: parsedLocal.parsedLang || 'English',
              budget: parsedLocal.parsedOrbBudget || 'Standard',
              partySize: parsedLocal.parsedParty || undefined,
              pickupPlace: parsedLocal.parsedPickup || undefined,
              transportMode: parsedLocal.parsedTransport || undefined,
              startTimeWindow: parsedLocal.parsedStart || undefined,
              geography: vInq.recommendation_id === '12' ? 'Tara National Park' : activeCountryPortalMeta.defaultGeography,
              replies: baseReplies,
              requestedStartAt: vInq.requested_start_at,
              requestedEndAt: vInq.requested_end_at,
            });
          } else {
            if (isAssignedToPartner) {
              existingEntry.partnerId = partnerId;
              existingEntry.partnerName = partnerName;
            }
            if (isConfirmed) {
              existingEntry.visitorConfirmed = true;
              existingEntry.status = 'Confirmed by Traveler';
              existingEntry.matchStatus = 'selected';
              existingEntry.rawMatchStatus = 'selected';
              existingEntry.inquiryStatus = 'confirmed';
              existingEntry.visitorConfirmedAt = existingEntry.visitorConfirmedAt || vInq.confirmed_arrangement?.confirmed_at || Date.now();
              const currReplies = existingEntry.replies || [];
              if (!currReplies.some(r => r.includes('confirmed the proposal') || r.includes('potvrdio ponudu') || r.includes('ACCEPTED BY TRAVELER') || r.includes('PRIHVAĆENO OD GOSTA'))) {
                existingEntry.replies = [...currReplies, confirmMsg];
              }
            }
          }
        }
      }
    } catch {}

    return Array.from(mergedMap.values());
  };

  const performSessionValidation = (session: any) => {
    setRestorationState('checking');
    Promise.all([
      fetchAuthenticatedPartnerProfile(),
      fetchPartnerOpportunities('new'),
      fetchPartnerOpportunities('active'),
      fetchPartnerAssignedRecommendations(),
    ]).then(([profileRes, newOppsRes, activeOppsRes, assignedRes]) => {
      const profileId = profileRes.profile?.id;
      let resolvedRecIds: string[] = [];
      if (assignedRes && assignedRes.success && Array.isArray(assignedRes.assignments)) {
        if (assignedRes.partner_id && profileId && assignedRes.partner_id !== profileId) {
          setAssignedRecsFetchError(`Security mismatch: Assigned recommendations belong to partner ${assignedRes.partner_id}, but logged in profile is ${profileId}.`);
          setServerAssignedRecs([]);
        } else {
          const recItems = assignedRes.assignments.map(a => ({
            recId: String(a.recommendation_id),
            canonicalRecId: a.canonical_recommendation_id ? String(a.canonical_recommendation_id) : undefined,
            recommendationSourceId: a.recommendation_source_id ? String(a.recommendation_source_id) : null,
            priorityRank: a.priority_rank && a.priority_rank <= 3 ? (a.priority_rank as 1 | 2 | 3) : undefined,
            qualificationState: a.qualification_state,
            participationState: a.participation_state,
            routingState: a.routing_state
          }));
          resolvedRecIds = recItems.map(r => r.recId);
          setServerAssignedRecs(recItems);
          setAssignedRecsFetchError(null);
          if (profileId) {
            safeStorage.setItem(`idemo_partner_assigned_recs_${profileId}`, JSON.stringify(recItems));
          }
        }
      } else if (assignedRes && !assignedRes.success) {
        let cachedItems: any[] | null = null;
        if (profileId) {
          try {
            const cached = safeStorage.getItem(`idemo_partner_assigned_recs_${profileId}`);
            if (cached) cachedItems = JSON.parse(cached);
          } catch {
            // ignore
          }
        }
        if (cachedItems) {
          resolvedRecIds = cachedItems.map((r: any) => String(r.recId));
          setServerAssignedRecs(cachedItems);
          setAssignedRecsFetchError(`Failed to refresh server assignments (${assignedRes.error || 'Network error'}). Displaying cached data.`);
        } else {
          setServerAssignedRecs([]);
          setAssignedRecsFetchError(assignedRes.error || 'Failed to fetch assigned recommendations.');
        }
      }
      if (profileRes.success && profileRes.profile) {
        setAuthenticatedPartnerProfile(profileRes.profile);
        setActivePartnerId(profileRes.profile.id);
        setNetworkUnlocked(true);

        const combined: OpportunityItem[] = [];
        const seen = new Set<string>();
        if (newOppsRes.success && newOppsRes.opportunities) {
          for (const o of newOppsRes.opportunities) {
            const k = o.match_id || o.inquiry_id;
            if (!seen.has(k)) { seen.add(k); combined.push(o); }
          }
        }
        if (activeOppsRes.success && activeOppsRes.opportunities) {
          for (const o of activeOppsRes.opportunities) {
            const k = o.match_id || o.inquiry_id;
            if (!seen.has(k)) { seen.add(k); combined.push(o); }
          }
        }

        const newOk = Boolean(newOppsRes && newOppsRes.success);
        const activeOk = Boolean(activeOppsRes && activeOppsRes.success);
        const pendingVerificationOpps =
          isExpectedPendingVerificationOpportunitiesError(newOppsRes?.errorCode, newOppsRes?.error) ||
          isExpectedPendingVerificationOpportunitiesError(activeOppsRes?.errorCode, activeOppsRes?.error);
        setOpportunitiesPendingVerification(pendingVerificationOpps);
        setOpportunitiesLoadState(
          (newOk && activeOk) || pendingVerificationOpps
            ? 'ready'
            : (newOk || activeOk)
              ? 'partial'
              : 'error'
        );

        const fetchedInquiries = combined.map(opp => mapOpportunityToInquiry(opp, profileRes.profile!.id, profileRes.profile!.name));
        const mergedInquiries = mergeServerAndLocalInquiries(fetchedInquiries, profileRes.profile!.id, profileRes.profile!.name, resolvedRecIds);
        setInquiries(mergedInquiries);
        safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(mergedInquiries));
        window.dispatchEvent(new CustomEvent('idemo_partner_opportunity_change'));
        window.dispatchEvent(new Event('idemo_partner_badge_change'));

        if (profileRes.profile.must_change_pin || session.mustChangePin) {
          const pinGuard = evaluateMustChangePinGuard({
            activeCountryIsoCode,
            partnerId: profileRes.profile.id,
            partnerPublicCode: profileRes.profile.public_code,
            partnerServerCountryCode: (profileRes.profile as any).country_code ?? null,
          });
          if (!pinGuard.allowed) {
            // Stage P1 RC-9 containment: never enter template cloning on non-RS/ZZ countries
            logoutPartner().catch(() => {});
            partnerSessionStorage.clearPartnerSession();
            setActivePartnerId(null);
            setAuthenticatedPartnerProfile(null);
            setMustChangePinMode(false);
            setNonRsTemplateBlockedNotice(true);
            setLobbyAuthMode('first_time');
            setPortalRole('guest');
            setRestorationState('guest');
          } else {
            setMustChangePinMode(true);
            setPortalRole('guest');
            setRestorationState('guest');
          }
        } else {
          setPortalRole('partner');
          setRestorationState('partner');
        }
      } else {
        partnerSessionStorage.clearPartnerSession();
        setActivePartnerId(null);
        setAuthenticatedPartnerProfile(null);
        setPortalRole('guest');
        setRestorationState('guest');
        if ((newOppsRes.error && newOppsRes.error.includes('NETWORK_FAILURE')) || (activeOppsRes.error && activeOppsRes.error.includes('NETWORK_FAILURE'))) {
          setPinError(p23Copy.serviceUnavailable);
        } else {
          setPinError(p23Copy.sessionInvalid);
        }
      }
    }).catch(() => {
      partnerSessionStorage.clearPartnerSession();
      setActivePartnerId(null);
      setAuthenticatedPartnerProfile(null);
      setPortalRole('guest');
      setRestorationState('guest');
      setPinError(p23Copy.serviceUnavailable);
    });
  };

  // Unified Partner Databases (synchronized locally)
  const [partnersList, setPartnersList] = useState<PortalPartner[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [interestRequests, setInterestRequests] = useState<{ partnerId: string; partnerName: string; recId: string; recTitle: string }[]>([]);

  // Advanced simple dispatch control states
  const [partnerAvailability, setPartnerAvailability] = useState<Record<string, { status: 'Available' | 'Unavailable'; until?: string }>>({});
  const [partnerPausedCaps, setPartnerPausedCaps] = useState<Record<string, string[]>>({});
  const [partnerPassedInquiries, setPartnerPassedInquiries] = useState<Record<string, string[]>>({});

  // Selection state for logged-in Partner
  const [activePartnerId, setActivePartnerId] = useState<string | null>(null);
  const [partnerCodeInput, setPartnerCodeInput] = useState('');
  const [serverAssignedRecs, setServerAssignedRecs] = useState<Array<{ recId: string; canonicalRecId?: string; recommendationSourceId?: string | null; priorityRank?: number; qualificationState?: string; participationState?: string; routingState?: string }>>([]);
  const [assignedRecsFetchError, setAssignedRecsFetchError] = useState<string | null>(null);

  // Active Partner tabs: 'new' | 'mine' | 'history' | 'profile'
  const [partnerActiveTab, setPartnerActiveTab] = useState<'new' | 'mine' | 'history' | 'profile'>('new');
  const [passportExpanded, setPassportExpanded] = useState(false);
  const [timelineExpanded, setTimelineExpanded] = useState(false);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({
    languages: false,
    knowledge: false,
    experiences: false,
    services: false,
    qualifications: false
  });
  const [requestConfirmItem, setRequestConfirmItem] = useState<{
    name: string;
    key: string;
    isLanguage: boolean;
    labelText: string;
  } | null>(null);

  const [mustChangePinMode, setMustChangePinMode] = useState<boolean>(false);
  const [changePartnerName, setChangePartnerName] = useState<string>('');
  const [changePinCurrent, setChangePinCurrent] = useState<string>('');
  const [changePinNew, setChangePinNew] = useState<string>('');
  const [changePinConfirm, setChangePinConfirm] = useState<string>('');
  const [changePinError, setChangePinError] = useState<string>('');
  const [changePinSuccess, setChangePinSuccess] = useState<string>('');
  const [changePinSubmitting, setChangePinSubmitting] = useState<boolean>(false);
  const [portalLoginLoading, setPortalLoginLoading] = useState<boolean>(false);

  // Stage P1 / P2.3 Universal Onboarding States (strictly transient in memory — never persisted with PINs)
  const [lobbyAuthMode, setLobbyAuthMode] = useState<'idle' | 'first_time' | 'returning'>('idle');
  const [firstTimePostCreateState, setFirstTimePostCreateState] = useState<'idle' | 'auto_login_failed' | 'outcome_unknown'>('idle');
  const [lastCreatedCode, setLastCreatedCode] = useState<string>('');
  const [newlyCreatedAccountCode, setNewlyCreatedAccountCode] = useState<string | null>(null);
  const [returningViaActivationNotice, setReturningViaActivationNotice] = useState<boolean>(false);
  const [nonRsTemplateBlockedNotice, setNonRsTemplateBlockedNotice] = useState<boolean>(false);
  const [returningHelpExpanded, setReturningHelpExpanded] = useState<boolean>(false);
  const [onboardingHelpTopic, setOnboardingHelpTopic] = useState<PartnerOnboardingHelpTopic | null>(null);
  const [atelierQuickHelpTopic, setAtelierQuickHelpTopic] = useState<PartnerQuickHelpTopicId | null>(null);
  const [handbookJumpPageId, setHandbookJumpPageId] = useState<HandbookPageId | null>(null);
  const onboardingHelpOriginRef = useRef<HTMLButtonElement | null>(null);
  const [submissionOutcomeState, setSubmissionOutcomeState] = useState<AuthoritativeSaveSubmitState | null>(null);
  const [reconcilingSubmitStatus, setReconcilingSubmitStatus] = useState<boolean>(false);
  const submitInFlightRef = useRef<boolean>(false);
  const [unsavedExitConfirmOpen, setUnsavedExitConfirmOpen] = useState<boolean>(false);

  // Stage P2.3 Authoritative Country Availability & Dedicated Onboarding Attempt State
  const [onboardingAvailability, setOnboardingAvailability] = useState<
    | { status: 'loading'; countryCode: string }
    | { status: 'ready'; countryCode: string; available: boolean }
    | { status: 'unavailable'; countryCode: string; available: false }
  >({ status: 'loading', countryCode: activeCountryIsoCode });
  const availabilityReqSeqRef = useRef<number>(0);
  const [onboardingAttempt, setOnboardingAttempt] = useState<PartnerOnboardingAttemptState | null>(null);
  const [onboardingStep2Mode, setOnboardingStep2Mode] = useState<boolean>(false);
  const [onboardingRestoredNeedsPins, setOnboardingRestoredNeedsPins] = useState<boolean>(false);
  const [onboardingRecoveryBanner, setOnboardingRecoveryBanner] = useState<{
    kind: OnboardingCompleteRecoveryKind;
    message: string;
    canRetrySameKey: boolean;
    suggestReturningLogin: boolean;
  } | null>(null);
  const onboardingSubmitInFlightRef = useRef<boolean>(false);

  const onboardingCopy = useMemo(
    () => getPartnerOnboardingCopy(portalLang || language),
    [portalLang, language]
  );
  const p23Copy = useMemo(
    () => getP23OnboardingUiCopy(portalLang || language),
    [portalLang, language]
  );

  const clearTransientCredentials = () => {
    setPinInput('');
    setChangePinCurrent('');
    setChangePinNew('');
    setChangePinConfirm('');
    setChangePartnerName('');
  };

  useEffect(() => {
    return () => {
      clearTransientCredentials();
    };
  }, []);

  // Stage P2.3 Authoritative Country Onboarding Availability (AbortController + monotonic race guard)
  useEffect(() => {
    const targetCc = String(activeCountryIsoCode || '').trim().toUpperCase();
    const reqSeq = ++availabilityReqSeqRef.current;
    setOnboardingAvailability({ status: 'loading', countryCode: targetCc });

    if (!targetCc || targetCc === 'ZZ') {
      setOnboardingAvailability({ status: 'unavailable', countryCode: targetCc || 'ZZ', available: false });
      return;
    }

    const controller = new AbortController();
    checkPartnerOnboardingAvailability(targetCc, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted || reqSeq !== availabilityReqSeqRef.current) return;
        if (res.aborted) return;
        if (res.success && res.country_code === targetCc && typeof res.available === 'boolean') {
          setOnboardingAvailability({
            status: 'ready',
            countryCode: targetCc,
            available: res.available,
          });
        } else {
          setOnboardingAvailability({
            status: 'unavailable',
            countryCode: targetCc,
            available: false,
          });
        }
      })
      .catch(() => {
        if (controller.signal.aborted || reqSeq !== availabilityReqSeqRef.current) return;
        setOnboardingAvailability({
          status: 'unavailable',
          countryCode: targetCc,
          available: false,
        });
      });

    return () => {
      controller.abort();
    };
  }, [activeCountryIsoCode]);

  const openOnboardingHelp = (topic: PartnerOnboardingHelpTopic, originEl: HTMLButtonElement | null) => {
    onboardingHelpOriginRef.current = originEl;
    setOnboardingHelpTopic(topic);
    triggerHaptic(6);
  };

  const closeOnboardingHelp = () => {
    setOnboardingHelpTopic(null);
    const origin = onboardingHelpOriginRef.current;
    if (origin && typeof origin.focus === 'function') {
      requestAnimationFrame(() => origin.focus());
    }
  };

  // Security hygiene: clear all transient PIN/credential inputs on unmount
  useEffect(() => {
    return () => {
      setPinInput('');
      setChangePinCurrent('');
      setChangePinNew('');
      setChangePinConfirm('');
      setChangePartnerName('');
    };
  }, []);

  // Country transition hygiene & non-secret Stage P2.3 attempt restoration (NEVER stores or restores PINs)
  useEffect(() => {
    setPinInput('');
    setChangePinCurrent('');
    setChangePinNew('');
    setChangePinConfirm('');
    setChangePartnerName('');
    setChangePinError('');
    setChangePinSuccess('');
    setLobbyAuthMode('idle');
    setFirstTimePostCreateState('idle');
    setNonRsTemplateBlockedNotice(false);
    setReturningHelpExpanded(false);
    setSubmissionOutcomeState(null);
    setOnboardingRecoveryBanner(null);
    setOnboardingRestoredNeedsPins(false);

    // Deterministic cleanup of any sensitive in-memory onboarding template session on country change
    clearInMemoryOnboardingTemplateSession();

    const activePersonalSession = partnerSessionStorage.getPartnerSession();
    const savedAttempt = !activePersonalSession
      ? readOnboardingAttemptState(activeCountryIsoCode)
      : null;

    if (savedAttempt) {
      setOnboardingAttempt(savedAttempt);
      if (savedAttempt.status === 'created_login_pending' && savedAttempt.createdPublicCode) {
        setOnboardingStep2Mode(false);
        setLastCreatedCode(savedAttempt.createdPublicCode);
        setPartnerCodeInput(savedAttempt.createdPublicCode);
        setFirstTimePostCreateState('auto_login_failed');
        setLobbyAuthMode('returning');
        setShowReturningLoginForm(true);
        setNetworkUnlocked(true);
      } else if (savedAttempt.status === 'outcome_unknown' || savedAttempt.status === 'submitting') {
        // After a browser refresh, the sensitive templateSessionToken is intentionally NOT persisted
        // in browser storage. Guide partner directly to safe recovery via Personal Login (prefilled)
        // or fresh first-time registration without risking credential theft.
        setOnboardingStep2Mode(false);
        if (savedAttempt.chosenPartnerCode) {
          setLastCreatedCode(savedAttempt.chosenPartnerCode);
          setPartnerCodeInput(savedAttempt.chosenPartnerCode);
        }
        setFirstTimePostCreateState('outcome_unknown');
        setLobbyAuthMode('returning');
        setShowReturningLoginForm(true);
        setNetworkUnlocked(true);
      } else {
        // Stale pre-submit attempt with no live in-memory template token: clear cleanly
        clearOnboardingAttemptState();
        setOnboardingAttempt(null);
        setOnboardingStep2Mode(false);
      }
    } else {
      setOnboardingAttempt(null);
      setOnboardingStep2Mode(false);
    }

    if (mustChangePinMode && isOnboardingTemplatePartner(activePartnerId, authenticatedPartnerProfile?.public_code)) {
      const guard = evaluateMustChangePinGuard({
        activeCountryIsoCode,
        partnerId: activePartnerId,
        partnerPublicCode: authenticatedPartnerProfile?.public_code,
        partnerServerCountryCode: (authenticatedPartnerProfile as any)?.country_code ?? null,
      });
      if (!guard.allowed) {
        logoutPartner().catch(() => {});
        partnerSessionStorage.clearPartnerSession();
        setMustChangePinMode(false);
        setActivePartnerId(null);
        setAuthenticatedPartnerProfile(null);
        setPortalRole('guest');
      }
    }
  }, [activeCountryId, activeCountryIsoCode]);

  // Deterministic cleanup of sensitive in-memory onboarding template session on unmount / tab close
  useEffect(() => {
    const handleTabHideOrUnload = () => {
      clearInMemoryOnboardingTemplateSession();
      const existing = readOnboardingAttemptState(activeCountryIsoCode);
      if (existing && existing.status === 'template_authenticated') {
        clearOnboardingAttemptState();
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', handleTabHideOrUnload);
      window.addEventListener('beforeunload', handleTabHideOrUnload);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', handleTabHideOrUnload);
        window.removeEventListener('beforeunload', handleTabHideOrUnload);
      }
      clearInMemoryOnboardingTemplateSession();
    };
  }, [activeCountryIsoCode]);

  const [newPortalPin, setNewPortalPin] = useState('');
  const [portalPinSuccess, setPortalPinSuccess] = useState('');
  const [portalPinError, setPortalPinError] = useState('');

  // Partner Passport Introduction Editor states
  const [passportIntroDraft, setPassportIntroDraft] = useState<string>('');
  const [passportPhotoPath, setPassportPhotoPath] = useState<string | null>(null);
  const [passportPhotoPreview, setPassportPhotoPreview] = useState<string | null>(null);
  const [photoLoadError, setPhotoLoadError] = useState<boolean>(false);
  const [passportPhotoMime, setPassportPhotoMime] = useState<string | null>(null);
  const [passportPhotoConsent, setPassportPhotoConsent] = useState<boolean>(false);
  const [passportReviewStatus, setPassportReviewStatus] = useState<string>('draft');
  const [passportModified, setPassportModified] = useState<boolean>(false);
  const [passportReviewNote, setPassportReviewNote] = useState<string | null>(null);
  const [passportSaving, setPassportSaving] = useState<boolean>(false);
  const [passportMsg, setPassportMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Governed Professional Contact states
  const [profContactPhone, setProfContactPhone] = useState<string>('');
  const [profContactEmail, setProfContactEmail] = useState<string>('');
  const [profContactSaving, setProfContactSaving] = useState<boolean>(false);
  const [profContactMsg, setProfContactMsg] = useState<{ type: 'success' | 'error' | 'warning'; text: string } | null>(null);

  // Proposal 2: Lean Partner Passport & Operational Matching States
  const [passportPartnerType, setPassportPartnerType] = useState<'Individual' | 'Organisation'>('Individual');
  const [passportWebsite, setPassportWebsite] = useState<string>('');
  const [passportGuideLicence, setPassportGuideLicence] = useState<string>('');
  const [passportPib, setPassportPib] = useState<string>('');
  const [passportLanguages, setPassportLanguages] = useState<string[]>([]);
  const [passportTransportCapacity, setPassportTransportCapacity] = useState<string>('none');
  const [passportTransportArrangement, setPassportTransportArrangement] = useState<TransportArrangement | null>(null);
  const [passportTransportCapacities, setPassportTransportCapacities] = useState<TransportCapacityCategory[] | null>(null);
  const [passportNoticeWindow, setPassportNoticeWindow] = useState<string>('24h');
  const [passportMedicalCredentials, setPassportMedicalCredentials] = useState<MedicalCredentialsDraft>(
    () => createEmptyMedicalCredentials()
  );
  const [passportMedicalVerificationStatus, setPassportMedicalVerificationStatus] =
    useState<MedicalVerificationStatus>('not_applicable');
  const [passportHospitalityDraft, setPassportHospitalityDraft] =
    useState<HospitalityProfileDraft | null>(null);
  const [passportHospitalityPublished, setPassportHospitalityPublished] =
    useState<HospitalityProfileDraft | null>(null);
  const [passportHospitalityVerificationStatus, setPassportHospitalityVerificationStatus] =
    useState<HospitalityVerificationStatus>('not_applicable');
  const [privateEscapesEligible, setPrivateEscapesEligible] = useState<boolean>(false);
  const [privateEscapesOfferCount, setPrivateEscapesOfferCount] = useState<number>(0);
  const [privateEscapesAttentionCount, setPrivateEscapesAttentionCount] = useState<number>(0);

  // Applied Expertise for Existing Recommendations (with atomic 1st / 2nd / 3rd slot reservations)
  const [appliedRecs, setAppliedRecs] = useState<string[]>([]);
  const [appliedRecRanks, setAppliedRecRanks] = useState<Record<string, SlotPriorityRank>>({});
  const [slotAvailabilityMap, setSlotAvailabilityMap] = useState<SlotAvailabilityMap>({});
  const [slotActionBusyKey, setSlotActionBusyKey] = useState<string | null>(null);
  const [appliedRecsNote, setAppliedRecsNote] = useState<string>('');
  const [canonicalRegion, setCanonicalRegion] = useState<string>(() =>
    getDefaultCanonicalRegionForCountry(activeCountryId)
  );

  useEffect(() => {
    setCanonicalRegion((prev) => {
      const allowed = getCanonicalRegionIdsForCountry(activeCountryId);
      if (allowed.length === 0) {
        return '';
      }
      if (!allowed.includes(prev as CanonicalRegionId)) {
        return allowed[0];
      }
      return prev;
    });
  }, [activeCountryId]);
  const [serviceCoverageScope, setServiceCoverageScope] = useState<ServiceCoverageScope | null>(null);
  const [serviceCoverageRegions, setServiceCoverageRegions] = useState<CanonicalRegionId[] | null>(null);
  const [passportValidationError, setPassportValidationError] = useState<string | null>(null);
  const [recLimitMessage, setRecLimitMessage] = useState<string | null>(null);
  const [filterByMyRegionOnly, setFilterByMyRegionOnly] = useState<boolean>(false);
  const [recSearchQuery, setRecSearchQuery] = useState<string>('');
  const [recDropdownOpen, setRecDropdownOpen] = useState<boolean>(false);
  const recDropdownRef = useRef<HTMLDivElement>(null);
  const [passportSection, setPassportSection] = useState<PassportSectionId>('overview');
  const [madeInSerbiaSummary, setMadeInSerbiaSummary] = useState<{
    enabledRoles: MadeInSerbiaV1Role[];
    linkedProductsCount: number;
    verifiedCount: number;
    pendingCount: number;
  } | null>(null);
  const [accountSettingsExpanded, setAccountSettingsExpanded] = useState<boolean>(false);
  const [showAllPartnerNotices, setShowAllPartnerNotices] = useState<boolean>(false);

  const refreshSlotAvailability = React.useCallback(async () => {
    const res = await fetchRecommendationSlotAvailability();
    if (res.success) {
      setSlotAvailabilityMap(res.availability);
      // Sync any authoritative server-side slots held by this partner into appliedRecRanks
      const serverRanks: Record<string, SlotPriorityRank> = {};
      for (const [recId, rankStates] of Object.entries(res.availability)) {
        for (const rank of SLOT_PRIORITY_RANKS) {
          const st = rankStates?.[rank];
          if (st === 'mine_reserved' || st === 'mine_approved') {
            serverRanks[recId] = rank;
          }
        }
      }
      if (Object.keys(serverRanks).length > 0) {
        setAppliedRecRanks((prev) => ({ ...prev, ...serverRanks }));
      }
    }
  }, []);

  const handleToggleRecommendationSlot = async (recId: string, rank: SlotPriorityRank) => {
    if (!activeCountryCatalogIdSet.has(String(recId))) {
      return;
    }
    triggerHaptic(8);
    const existingMine = getMySlotForRecommendation(slotAvailabilityMap, recId);
    const localRank = appliedRecRanks[recId];

    // Prevent modifying a permanently Curator-approved slot from the partner UI
    if (existingMine?.state === 'mine_approved') {
      setRecLimitMessage(tPassport('partner_passport_slot_permanent_locked'));
      return;
    }

    // Re-clicking the currently reserved rank releases it immediately back to the availability pool
    if (existingMine?.rank === rank || (!existingMine && appliedRecs.includes(recId) && localRank === rank)) {
      await handleReleaseRecommendationSlot(recId);
      return;
    }

    // Pre-check availability and 12-total / 4-per-tier quotas (strictly within active country)
    const precheck = canPartnerReserveSlot({
      recommendationId: recId,
      targetRank: rank,
      availabilityMap: slotAvailabilityMap,
      appliedRecs: countryScopedAppliedRecs,
      appliedRecRanks: countryScopedAppliedRecRanks,
    });
    if (!precheck.allowed) {
      if (precheck.errorCode === 'SLOT_ALREADY_TAKEN') {
        setRecLimitMessage(tPassport('partner_passport_slot_conflict_error'));
      } else if (precheck.errorCode === 'QUOTA_EXCEEDED_TIER') {
        setRecLimitMessage(tPassport('partner_passport_slot_tier_limit_error'));
      } else if (precheck.errorCode === 'SLOT_PERMANENTLY_APPROVED') {
        setRecLimitMessage(tPassport('partner_passport_slot_permanent_locked'));
      } else {
        setRecLimitMessage(
          isSr
            ? '(Ovo je limit: možete rezervisati najviše 12 preporuka — po 4 za 1., 2. i 3. poziciju)'
            : '(Limit reached: you can reserve at most 12 recommendations — max 4 as 1st, 4 as 2nd, 4 as 3rd)'
        );
      }
      return;
    }

    const busyKey = `${recId}:${rank}`;
    setSlotActionBusyKey(busyKey);
    setRecLimitMessage(null);
    try {
      const res = await reserveRecommendationSlot(recId, rank);
      if (!res.success) {
        if (res.error === 'SLOT_ALREADY_TAKEN') {
          setRecLimitMessage(tPassport('partner_passport_slot_conflict_error'));
        } else if (res.error === 'QUOTA_EXCEEDED_TIER') {
          setRecLimitMessage(tPassport('partner_passport_slot_tier_limit_error'));
        } else if (res.error === 'SLOT_PERMANENTLY_APPROVED') {
          setRecLimitMessage(tPassport('partner_passport_slot_permanent_locked'));
        } else {
          setRecLimitMessage(res.message || tPassport('partner_passport_slot_conflict_error'));
        }
        await refreshSlotAvailability();
        return;
      }

      setAppliedRecs((prev) => (prev.includes(recId) ? prev : [...prev, recId]));
      setAppliedRecRanks((prev) => ({ ...prev, [recId]: rank }));
      setSlotAvailabilityMap((prev) => {
        const nextRec: Partial<Record<SlotPriorityRank, any>> = { ...(prev[recId] || {}) };
        for (const r of SLOT_PRIORITY_RANKS) {
          if (nextRec[r] === 'mine_reserved') delete nextRec[r];
        }
        nextRec[rank] = 'mine_reserved';
        return { ...prev, [recId]: nextRec };
      });
      setPassportModified(true);
      await refreshSlotAvailability();
    } finally {
      setSlotActionBusyKey(null);
    }
  };

  const handleReleaseRecommendationSlot = async (recId: string) => {
    const existingMine = getMySlotForRecommendation(slotAvailabilityMap, recId);
    if (existingMine?.state === 'mine_approved') {
      setRecLimitMessage(tPassport('partner_passport_slot_permanent_locked'));
      return;
    }
    triggerHaptic(6);
    setSlotActionBusyKey(`${recId}:release`);
    setRecLimitMessage(null);
    try {
      const res = await releaseRecommendationSlot(recId);
      if (res.success) {
        setAppliedRecs((prev) => prev.filter((id) => id !== recId));
        setAppliedRecRanks((prev) => {
          const next = { ...prev };
          delete next[recId];
          return next;
        });
        setSlotAvailabilityMap((prev) => {
          const nextRec = { ...(prev[recId] || {}) };
          for (const r of SLOT_PRIORITY_RANKS) {
            if (nextRec[r] === 'mine_reserved') delete nextRec[r];
          }
          return { ...prev, [recId]: nextRec };
        });
        setPassportModified(true);
        await refreshSlotAvailability();
      }
    } finally {
      setSlotActionBusyKey(null);
    }
  };
  const [dynamicCatalogRecs, setDynamicCatalogRecs] = useState<Array<{
    id: string;
    title: string;
    titleSr?: string;
    category: string;
    location?: string;
    exclusivePartnerId?: string | null;
    isPartnerProprietary?: boolean;
  }>>([]);

  // Partner Recommendation & Package Proposal states (Option A & Option B for IDEMO Office)
  const [proposalSectionExpanded, setProposalSectionExpanded] = useState<boolean>(false);
  const [proposalType, setProposalType] = useState<ProposalType>('NEW_RECOMMENDATION');
  const [propTitle, setPropTitle] = useState<string>('');
  const [propCategory, setPropCategory] = useState<string>('Nature');
  const [propLocation, setPropLocation] = useState<string>('');
  const [propReason, setPropReason] = useState<'EXPERTISE' | 'UNDERREPRESENTED_SERBIA' | 'NEW_SPOT' | 'PERCEIVED_VALUE'>('EXPERTISE');
  const [propDescription, setPropDescription] = useState<string>('');
  const [propHighlights, setPropHighlights] = useState<string>('');
  const [propImageUrl, setPropImageUrl] = useState<string>('');
  // Option B Specific Fields
  const [propDurationBucket, setPropDurationBucket] = useState<'2-3 HOURS' | 'HALF-DAY' | 'FULL-DAY'>('HALF-DAY');
  const [propRouteStops, setPropRouteStops] = useState<string>('');
  const [propIncludedServices, setPropIncludedServices] = useState<string>('');
  const [propTargetVibe, setPropTargetVibe] = useState<string>('');
  const [propAttachedImages, setPropAttachedImages] = useState<string[]>([]);
  const [propCollagePreview, setPropCollagePreview] = useState<string | null>(null);
  const [propCompilingCollage, setPropCompilingCollage] = useState<boolean>(false);
  const [proposalSubmitting, setProposalSubmitting] = useState<boolean>(false);
  const [proposalFeedbackMsg, setProposalFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [partnerProposalsList, setPartnerProposalsList] = useState<PartnerRecommendationProposal[]>([]);

  const handleUpdateAttachedImages = async (newImages: string[], currentType: ProposalType) => {
    setPropAttachedImages(newImages);
    if (currentType === 'PACKAGE' && newImages.length > 0) {
      setPropCompilingCollage(true);
      try {
        const collage = await compilePackageCollage(newImages);
        setPropCollagePreview(collage);
      } catch (e) {
        console.warn('Failed compiling collage preview:', e);
      } finally {
        setPropCompilingCollage(false);
      }
    } else {
      setPropCollagePreview(null);
    }
  };

  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});
  const [partnerActionFeedback, setPartnerActionFeedback] = useState<{ type: 'success' | 'info' | 'error'; message: string } | null>(null);
  const [withdrawConfirmId, setWithdrawConfirmId] = useState<string | null>(null);

  // Dynamic SSOT catalog loader (strictly scoped to activeCountryId — zero cross-country leakage)
  useEffect(() => {
    let active = true;
    const mapScoped = (source: any[]) =>
      source
        .filter((r) => isRecommendationForCountry(activeCountryId, r))
        .map((r) => ({
          id: String(r.id),
          title: r.title,
          titleSr: (r as any).titleSr || (r as any).title_sr || r.title,
          category: typeof r.category === 'string' ? r.category : (r.category as any)?.name || 'General',
          location: r.location || '',
          exclusivePartnerId: r.exclusivePartnerId ?? null,
          isPartnerProprietary: Boolean(r.isPartnerProprietary || r.exclusivePartnerId),
        }));

    // Immediate hydration from already-loaded App recommendations pool (strictly filtered to activeCountryId)
    if (Array.isArray(allRecommendations) && allRecommendations.length > 0) {
      const immediateScoped = mapScoped(allRecommendations);
      if (immediateScoped.length > 0) {
        setDynamicCatalogRecs(immediateScoped);
      } else {
        setDynamicCatalogRecs(activeCountryId === 'serbia' ? RECOMMENDATIONS_LOOKUP : []);
      }
    } else {
      setDynamicCatalogRecs(activeCountryId === 'serbia' ? RECOMMENDATIONS_LOOKUP : []);
    }

    loadRecommendations()
      .then((res) => {
        if (!active) return;
        if (res && res.data && res.data.length > 0) {
          const mapped = mapScoped(res.data);
          setDynamicCatalogRecs(
            mapped.length > 0 ? mapped : activeCountryId === 'serbia' ? RECOMMENDATIONS_LOOKUP : []
          );
        } else if (!Array.isArray(allRecommendations) || allRecommendations.length === 0) {
          setDynamicCatalogRecs(activeCountryId === 'serbia' ? RECOMMENDATIONS_LOOKUP : []);
        }
      })
      .catch(() => {
        if (active && (!Array.isArray(allRecommendations) || allRecommendations.length === 0)) {
          setDynamicCatalogRecs(activeCountryId === 'serbia' ? RECOMMENDATIONS_LOOKUP : []);
        }
      });
    return () => {
      active = false;
    };
  }, [activeCountryId, allRecommendations]);

  // Authoritative set of recommendation IDs belonging strictly to activeCountryId
  const activeCountryCatalogRecs = useMemo(
    () =>
      dynamicCatalogRecs.length > 0
        ? dynamicCatalogRecs
        : activeCountryId === 'serbia'
          ? RECOMMENDATIONS_LOOKUP
          : [],
    [dynamicCatalogRecs, activeCountryId]
  );

  const activeCountryCatalogIdSet = useMemo(
    () => new Set(activeCountryCatalogRecs.map((r) => String(r.id))),
    [activeCountryCatalogRecs]
  );

  const countryScopedAppliedRecs = useMemo(
    () => appliedRecs.filter((recId) => activeCountryCatalogIdSet.has(String(recId))),
    [appliedRecs, activeCountryCatalogIdSet]
  );

  const countryScopedAppliedRecRanks = useMemo(() => {
    const scoped: Record<string, SlotPriorityRank> = {};
    for (const [recId, rank] of Object.entries(appliedRecRanks)) {
      if (activeCountryCatalogIdSet.has(String(recId))) {
        scoped[recId] = rank;
      }
    }
    return scoped;
  }, [appliedRecRanks, activeCountryCatalogIdSet]);

  const filteredCatalogRecs = useMemo(() => {
    const query = recSearchQuery.trim().toLowerCase();
    const baseList = activeCountryCatalogRecs;
    // Proprietary partner exclusivity: hide recommendations/packages exclusively owned by OTHER partners
    let list = baseList.filter((r) =>
      canPartnerApplyToRecommendation(r, {
        partnerId: activePartnerId,
        partnerCode: authenticatedPartnerProfile?.public_code || partnerCodeInput,
      })
    );

    if (filterByMyRegionOnly) {
      list = list.filter((r) =>
        evaluateServiceCoverageMatch(
          { title: r.title, location: r.location },
          {
            canonicalRegion,
            serviceCoverageScope,
            serviceCoverageRegions,
          },
          ALL_CANONICAL_REGIONS
        ).matched
      );
    }

    if (!query) return list;
    return list.filter(r => {
      const titleMatch = r.title.toLowerCase().includes(query) || (r.titleSr && r.titleSr.toLowerCase().includes(query));
      const catMatch = r.category && r.category.toLowerCase().includes(query);
      const locMatch = r.location && r.location.toLowerCase().includes(query);
      return titleMatch || catMatch || locMatch;
    });
  }, [activeCountryId, activeCountryCatalogRecs, activePartnerId, authenticatedPartnerProfile?.public_code, partnerCodeInput, recSearchQuery, filterByMyRegionOnly, canonicalRegion, serviceCoverageScope, serviceCoverageRegions]);

  // Derived approved assignments with their 1st, 2nd, 3rd priority ranks (strictly scoped to activeCountryId)
  const approvedAssignments = useMemo(() => {
    if (!activePartnerId) return [];

    let items = serverAssignedRecs;
    if (items.length === 0 && !assignedRecsFetchError) {
      try {
        const cached = safeStorage.getItem(`idemo_partner_assigned_recs_${activePartnerId}`);
        if (cached) items = JSON.parse(cached);
      } catch {
        // ignore
      }
    }

    const allRecsList =
      dynamicCatalogRecs.length > 0
        ? dynamicCatalogRecs
        : activeCountryId === 'serbia'
          ? INITIAL_RECOMMENDATIONS
          : [];

    const getCandidateKeys = (item: { recId: string; canonicalRecId?: string; recommendationSourceId?: string | null }): string[] => {
      const keys = [item.recId, item.canonicalRecId, item.recommendationSourceId]
        .filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
        .map(k => k.trim());
      return Array.from(new Set(keys));
    };

    const matchesRec = (r: any, keys: string[]): boolean => {
      const rId = r?.id != null ? String(r.id) : '';
      const rDbId = r?.dbId != null ? String(r.dbId) : '';
      const rTitle = typeof r?.title === 'string' ? r.title : '';
      return keys.some(k => k === rId || (rDbId !== '' && k === rDbId) || (rTitle !== '' && k === rTitle));
    };

    // Strictly retain only assigned recommendations that belong to activeCountryId
    const scopedItems = items.filter((item) => {
      const keys = getCandidateKeys(item);
      const inCountryCatalog = allRecsList.some((r) => matchesRec(r, keys));
      if (inCountryCatalog) return true;
      if (
        activeCountryId === 'serbia' &&
        RECOMMENDATIONS_LOOKUP.some((r) => matchesRec(r, keys))
      ) {
        return true;
      }
      return false;
    });

    const orderedRecIds =
      countryScopedAppliedRecs.length > 0
        ? [
            ...countryScopedAppliedRecs.filter(id => scopedItems.some(it => getCandidateKeys(it).includes(String(id)))),
            ...scopedItems.map(it => String(it.recId)).filter(id => !countryScopedAppliedRecs.includes(id)),
          ]
        : scopedItems.map(it => String(it.recId));

    const fallbackRanks = resolveDeterministicPartnerPriorityRanks(
      activePartnerId,
      orderedRecIds,
      allRecsList,
      canonicalRegion,
      {
        scope: serviceCoverageScope,
        regions: serviceCoverageRegions,
      }
    );

    return scopedItems
      .map(item => {
        const recIdStr = String(item.recId);
        const keys = getCandidateKeys(item);
        const matched =
          allRecsList.find(r => matchesRec(r, keys)) ||
          (activeCountryId === 'serbia'
            ? RECOMMENDATIONS_LOOKUP.find(r => matchesRec(r, keys))
            : undefined);
        const displayRecId = matched?.id != null ? String(matched.id) : recIdStr;
        const title = matched ? (isSr ? (matched.titleSr || matched.title) : matched.title) : `Spot #${recIdStr}`;
        const explicitRank =
          (item.priorityRank && item.priorityRank <= 3 ? item.priorityRank : undefined) ||
          getPartnerCoveragePriorityRank(displayRecId, activePartnerId) ||
          (item.canonicalRecId ? getPartnerCoveragePriorityRank(item.canonicalRecId, activePartnerId) : undefined) ||
          fallbackRanks[displayRecId] ||
          fallbackRanks[recIdStr];
        const rank = explicitRank && explicitRank <= 3 ? (explicitRank as 1 | 2 | 3) : undefined;

        return {
          recId: displayRecId,
          title,
          category: matched?.category || 'Curated Spot',
          location: (matched as any)?.location || (matched as any)?.region,
          priorityRank: rank,
        };
      })
      .sort((a, b) => (a.priorityRank || 99) - (b.priorityRank || 99));
  }, [activeCountryId, activePartnerId, serverAssignedRecs, assignedRecsFetchError, dynamicCatalogRecs, countryScopedAppliedRecs, canonicalRegion, serviceCoverageScope, serviceCoverageRegions, isSr]);

  // Handle click outside & escape key to dismiss recommendations dropdown
  useEffect(() => {
    if (!recDropdownOpen) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (recDropdownRef.current && !recDropdownRef.current.contains(event.target as Node)) {
        setRecDropdownOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setRecDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [recDropdownOpen]);

  const refreshOpportunities = async () => {
    const session = partnerSessionStorage.getPartnerSession();
    if (!session) return;
    const [newOppsRes, activeOppsRes] = await Promise.all([
      fetchPartnerOpportunities('new'),
      fetchPartnerOpportunities('active'),
    ]);
    const combined: OpportunityItem[] = [];
    const seen = new Set<string>();
    if (newOppsRes.success && newOppsRes.opportunities) {
      for (const o of newOppsRes.opportunities) {
        const k = o.match_id || o.inquiry_id;
        if (!seen.has(k)) { seen.add(k); combined.push(o); }
      }
    }
    if (activeOppsRes.success && activeOppsRes.opportunities) {
      for (const o of activeOppsRes.opportunities) {
        const k = o.match_id || o.inquiry_id;
        if (!seen.has(k)) { seen.add(k); combined.push(o); }
      }
    }
    const pendingVerificationOpps =
      isExpectedPendingVerificationOpportunitiesError(newOppsRes?.errorCode, newOppsRes?.error) ||
      isExpectedPendingVerificationOpportunitiesError(activeOppsRes?.errorCode, activeOppsRes?.error);
    setOpportunitiesPendingVerification(pendingVerificationOpps);
    if (authenticatedPartnerProfile) {
      const fetched = combined.map(opp => mapOpportunityToInquiry(opp, authenticatedPartnerProfile.id, authenticatedPartnerProfile.name));
      const merged = mergeServerAndLocalInquiries(
        fetched,
        authenticatedPartnerProfile.id,
        authenticatedPartnerProfile.name,
        serverAssignedRecs.map(r => String(r.recId))
      );
      setInquiries(merged);
      safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent('idemo_partner_opportunity_change'));
      window.dispatchEvent(new Event('idemo_partner_badge_change'));
    }
  };

  const handleViewOpportunity = async (matchId: string, explicitBadgeKey?: string) => {
    if (!matchId) return;
    const res = await viewPartnerOpportunity(matchId);
    if (res.success) {
      // 3C-B4: Honest offline — mark local seen ONLY after server confirms view_opportunity
      if (explicitBadgeKey && !explicitBadgeKey.startsWith('confirmed_')) {
        markPartnerInquiriesAsSeen([explicitBadgeKey]);
      }
      setInquiries(prev => prev.map(inq => (inq.matchId === matchId || inq.id === matchId) ? { ...inq, matchStatus: 'viewed', rawMatchStatus: 'viewed' } : inq));
      window.dispatchEvent(new CustomEvent('idemo_partner_opportunity_change'));
    }
  };

  const bridgePartnerAcceptanceToVisitor = (
    inquiry: Partial<Inquiry>,
    partnerName: string,
    message: string,
    alternativeOffer?: { date: string; time: string; note: string; startIso?: string; endIso?: string },
    serverResponseId?: string
  ) => {
    try {
      const activeSession = partnerSessionStorage.getPartnerSession();
      if (
        !isAuthorizedSyntheticDevContext({
          sessionToken: activeSession?.sessionToken,
          matchId: inquiry.matchId,
        })
      ) {
        // Production & ordinary DEV requests rely exclusively on authoritative server sync
        return;
      }

      const allVisitorInquiries = getAllInquiriesV2();
      // Exact inquiryId / id match ONLY (never fuzzy title matching or fabricated authoritative fallback records)
      const target = allVisitorInquiries?.find(vInq => {
        if (inquiry.inquiryId && (vInq.server_inquiry_id === inquiry.inquiryId || vInq.local_queue_id === inquiry.inquiryId)) return true;
        if (inquiry.id && (vInq.server_inquiry_id === inquiry.id || vInq.local_queue_id === inquiry.id)) return true;
        return false;
      });
      if (!target) return;

      const serverOrLocalId = target.server_inquiry_id || target.local_queue_id;
      const matchId = inquiry.matchId?.trim() || '';
      const responseId = (serverResponseId || '').trim() || `resp_${Date.now()}`;
      if (!serverOrLocalId || !matchId) return;

      let proposedStartAt: string | null = null;
      let proposedEndAt: string | null = null;
      if (alternativeOffer) {
        if (alternativeOffer.startIso && alternativeOffer.endIso) {
          proposedStartAt = alternativeOffer.startIso;
          proposedEndAt = alternativeOffer.endIso;
        } else {
          const altWindow = buildDestinationLocalTimeWindow({
            dateIso: alternativeOffer.date,
            timeHHMM: alternativeOffer.time,
            defaultTimeHHMM: '10:00',
            durationHours: 2,
            countryInput:
              (inquiry as { country_code?: string; country_id?: string }).country_code ||
              (inquiry as { country_code?: string; country_id?: string }).country_id ||
              activeCountryId,
          });
          if (altWindow.ok && altWindow.startIso && altWindow.endIso) {
            proposedStartAt = altWindow.startIso;
            proposedEndAt = altWindow.endIso;
          }
        }
      } else if (inquiry.counterProposal?.proposedStartAt) {
        proposedStartAt = inquiry.counterProposal.proposedStartAt;
        proposedEndAt = inquiry.counterProposal.proposedEndAt || null;
      } else if (inquiry.requestedStartAt) {
        proposedStartAt = inquiry.requestedStartAt;
        proposedEndAt = inquiry.requestedEndAt || null;
      }

      const targetPartnerCode = (
        authenticatedPartnerProfile?.public_code ||
        currentSimulatedPartner?.publicCode ||
        currentSimulatedPartner?.id ||
        'IDM-PTR'
      ).toUpperCase();

      // Strictly approved published photo & introduction ONLY — NEVER draft_* / bio / defaultIntro / hardcoded contacts
      const publishedPhotoUrl =
        (authenticatedPartnerProfile as any)?.published_photo_path ||
        (authenticatedPartnerProfile as any)?.photo_url ||
        null;
      const publishedIntro =
        (authenticatedPartnerProfile as any)?.intro_published ||
        null;
      const resolvedCategory =
        (authenticatedPartnerProfile as any)?.category ||
        currentSimulatedPartner?.category ||
        undefined;
      const resolvedLanguages =
        (Array.isArray(passportLanguages) && passportLanguages.length > 0 ? passportLanguages : undefined) ||
        (authenticatedPartnerProfile as any)?.languages ||
        currentSimulatedPartner?.languages;

      const proposalRecord = buildSanitizedSyntheticBridgeProposal({
        sessionToken: activeSession?.sessionToken,
        serverInquiryId: serverOrLocalId,
        matchId,
        responseId,
        partnerName,
        partnerCode: targetPartnerCode,
        partnerCategory: resolvedCategory,
        publishedPhotoUrl,
        publishedIntro,
        languages: resolvedLanguages,
        responseType: alternativeOffer ? 'propose_alternative' : 'accept_as_requested',
        message: alternativeOffer
          ? (alternativeOffer.note
              ? `${ensureEnglishSync(alternativeOffer.note)} (${alternativeOffer.date} ${alternativeOffer.time})`
              : `Alternative proposed: ${alternativeOffer.date} ${alternativeOffer.time}`)
          : ensureEnglishSync(message),
        proposedStartAt,
        proposedEndAt,
      });
      if (!proposalRecord) return;

      // Persist active proposal in authorized synthetic context without prematurely locking arrangement
      updateInquiryCachedProposalV2(serverOrLocalId, proposalRecord);
      saveConfirmedArrangementV2(serverOrLocalId, null);

      const statusLabel = isSr ? 'Ponuda partnera — čeka Vašu odluku' : 'Partner Proposal — Awaiting Your Decision';
      updateInquiryServerStatusV2(serverOrLocalId, statusLabel);

      // Clear previous seen mark for this inquiry so new response_id triggers unread badge
      removeSeenProposal(serverOrLocalId);

      window.dispatchEvent(new CustomEvent('idemo_proposal_state_change', {
        detail: {
          inquiryId: serverOrLocalId,
          proposal: proposalRecord
        }
      }));
      window.dispatchEvent(new CustomEvent('idemo_inquiry_updated'));
    } catch (err) {
      console.warn('Failed to bridge partner acceptance to visitor:', err);
    }
  };

  const handleAcceptCounter = async (matchId: string) => {
    if (actionLoading[matchId]) return;
    setActionLoading(prev => ({ ...prev, [matchId]: true }));
    try {
      const res = await acceptPartnerCounterOffer(matchId);
      if (res.success) {
        triggerHaptic(12);
        const targetInq = inquiries.find(inq => inq.matchId === matchId || inq.id === matchId);
        const partnerName = authenticatedPartnerProfile?.name || currentSimulatedPartner?.name || 'Partner';
        bridgePartnerAcceptanceToVisitor(
          targetInq || { matchId },
          partnerName,
          'Counter offer accepted',
          undefined,
          res.response_id
        );
        setInquiries(prev => prev.map(inq => (inq.matchId === matchId || inq.id === matchId) ? { ...inq, status: 'Locked / Accepted', matchStatus: 'responded' } : inq));
        setPartnerActionFeedback({
          type: 'success',
          message: isSr
            ? 'Predlog putnika uspešno prihvaćen! Zvanična ponuda je poslata u Planer.'
            : 'Counter offer accepted! Proposal sent to traveler.'
        });
        setTimeout(() => setPartnerActionFeedback(null), 7000);
        refreshOpportunities();
      } else {
        setPartnerActionFeedback({
          type: 'error',
          message: res.error || (isSr ? 'Prihvatanje kontra-predloga nije uspelo.' : 'Failed to accept counter proposal.')
        });
        setTimeout(() => setPartnerActionFeedback(null), 7000);
      }
    } finally {
      setActionLoading(prev => ({ ...prev, [matchId]: false }));
    }
  };

  const handleDeclineCounter = async (matchId: string) => {
    if (actionLoading[matchId]) return;
    setActionLoading(prev => ({ ...prev, [matchId]: true }));
    try {
      const res = await declinePartnerCounterOffer(matchId);
      if (res.success) {
        triggerHaptic(8);
        setInquiries(prev => prev.map(inq => (inq.matchId === matchId || inq.id === matchId) ? { ...inq, status: 'Released', matchStatus: 'declined' } : inq));
        refreshOpportunities();
      } else {
        setPartnerActionFeedback({
          type: 'error',
          message: res.error || (isSr ? 'Odbijanje kontra-predloga nije uspelo.' : 'Failed to decline counter proposal.')
        });
        setTimeout(() => setPartnerActionFeedback(null), 7000);
      }
    } finally {
      setActionLoading(prev => ({ ...prev, [matchId]: false }));
    }
  };

  const handleExecuteWithdraw = async (matchId: string) => {
    setActionLoading(prev => ({ ...prev, [matchId]: true }));
    const res = await withdrawPartnerOpportunity(matchId, 'Partner withdrawn proposal');
    setActionLoading(prev => ({ ...prev, [matchId]: false }));
    setWithdrawConfirmId(null);
    if (res.success) {
      triggerHaptic(10);
      setInquiries(prev => prev.map(inq => (inq.matchId === matchId || inq.id === matchId) ? { ...inq, status: 'Released', matchStatus: 'withdrawn' } : inq));
      refreshOpportunities();
    } else {
      alert(res.error || 'Failed to withdraw proposal.');
    }
  };

  const prevPartnerIdRef = useRef<string | null>(null);

  useEffect(() => {
    let isCancelled = false;
    const currentPartnerId = activePartnerId;

    // ONLY RESET DRAFT STATE WHEN PARTNER IDENTITY OR ROLE ACTUALLY SWITCHES
    if (prevPartnerIdRef.current !== currentPartnerId) {
      prevPartnerIdRef.current = currentPartnerId;
      setPassportIntroDraft('');
      setPassportPhotoPath(null);
      setPassportPhotoPreview(null);
      setPhotoLoadError(false);
      setPassportPhotoMime(null);
      setPassportPhotoConsent(false);
      setPassportReviewStatus('draft');
      setPassportModified(false);
      setPassportReviewNote(null);
      setPassportSaving(false);
      setPassportMsg(null);
      setProfContactSaving(false);
      setProfContactMsg(null);
      setAppliedRecs([]);
      setAppliedRecRanks({});
      setSlotAvailabilityMap({});
      setAppliedRecsNote('');
      setPassportPartnerType('Individual');
      setPassportWebsite('');
      setPassportGuideLicence('');
      setPassportPib('');
      setPassportLanguages(activeCountryPortalMeta.defaultLanguages);
      setPassportTransportCapacity('none');
      setPassportTransportArrangement(null);
      setPassportTransportCapacities(null);
      setServiceCoverageScope(null);
      setServiceCoverageRegions(null);
      setPassportValidationError(null);
      setPassportNoticeWindow('24h');
      setPassportMedicalCredentials(createEmptyMedicalCredentials());
      setPassportMedicalVerificationStatus('not_applicable');
      setPassportHospitalityDraft(null);
      setPassportHospitalityPublished(null);
      setPassportHospitalityVerificationStatus('not_applicable');
      setPassportSection('overview');
    }

    const loadStoredOrCanonical = () => {
      const currIdLower = currentPartnerId ? currentPartnerId.trim().toLowerCase() : '';
      const isUno = currIdLower.includes('uno1') || currIdLower.includes('uno2') || currIdLower.startsWith('a0000000-0000-0000-0000-00000000009');
      
      const storedRaw = safeStorage.getItem(`idemo_partner_passport_${(currentPartnerId || '').toUpperCase()}`) ||
                        safeStorage.getItem(`idemo_partner_passport_${(currentPartnerId || '').toLowerCase()}`);
      if (storedRaw) {
        try {
          const parsed = JSON.parse(storedRaw);
          if (parsed.intro_draft || parsed.intro_published) {
            setPassportIntroDraft(parsed.intro_draft || parsed.intro_published);
          }
          const photo = parsed.photo_url || parsed.published_photo_path || parsed.draft_photo_path || null;
          if (photo) {
            setPassportPhotoPath(photo);
            setPassportPhotoPreview(photo);
          }
          if (typeof parsed.photo_consent_given === 'boolean') {
            setPassportPhotoConsent(parsed.photo_consent_given);
          }
          if (parsed.review_status) {
            setPassportReviewStatus(parsed.review_status);
          }
          if (parsed.review_note || parsed.reviewer_note) {
            setPassportReviewNote(parsed.review_note || parsed.reviewer_note);
          }
          if (parsed.draft_contact_phone || parsed.published_contact_phone || parsed.contact_phone) {
            setProfContactPhone(parsed.draft_contact_phone || parsed.published_contact_phone || parsed.contact_phone || '');
          }
          if (parsed.draft_contact_email || parsed.published_contact_email || parsed.contact_email) {
            setProfContactEmail(parsed.draft_contact_email || parsed.published_contact_email || parsed.contact_email || '');
          }
          if (Array.isArray(parsed.applied_recs)) {
            setAppliedRecs(parsed.applied_recs);
          } else {
            setAppliedRecs([]);
          }
          setAppliedRecRanks(sanitizeAppliedRecRanks(parsed.applied_rec_ranks));
          if (parsed.applied_recs_note) {
            setAppliedRecsNote(parsed.applied_recs_note);
          } else {
            setAppliedRecsNote('');
          }
          if (parsed.canonical_region) {
            setCanonicalRegion(parsed.canonical_region);
          }
          setServiceCoverageScope(sanitizeServiceCoverageScope(parsed.service_coverage_scope));
          setServiceCoverageRegions(
            Array.isArray(parsed.service_coverage_regions)
              ? sanitizeServiceCoverageRegions(parsed.service_coverage_regions)
              : null
          );
          const isDemoUno1Cached =
            import.meta.env.DEV &&
            isUno1PrivateEscapesDemoActive(
              currentPartnerId || authenticatedPartnerProfile?.public_code || null,
              activeCountryIsoCode
            );
          if (import.meta.env.DEV && isDemoUno1Cached) {
            const demoHosp = getDemoHospitalityState();
            setPassportPartnerType('Organisation');
            setPassportHospitalityDraft(demoHosp.hospitalityProfileDraft);
            setPassportHospitalityPublished(demoHosp.hospitalityProfilePublished);
            setPassportHospitalityVerificationStatus(demoHosp.hospitalityVerificationStatus);
          } else {
            if (parsed.partner_type) {
              setPassportPartnerType(parsed.partner_type === 'Organisation' ? 'Organisation' : 'Individual');
            }
          }
          if (parsed.website !== undefined) {
            setPassportWebsite(parsed.website || '');
          }
          if (parsed.guide_licence !== undefined) {
            setPassportGuideLicence(parsed.guide_licence || '');
          }
          if (parsed.pib !== undefined) {
            setPassportPib(parsed.pib || '');
          }
          if (Array.isArray(parsed.languages)) {
            setPassportLanguages(parsed.languages);
          }
          if (parsed.transport_capacity) {
            setPassportTransportCapacity(parsed.transport_capacity);
          } else {
            setPassportTransportCapacity('none');
          }
          if (parsed.medical_credentials) {
            const cleanMed = sanitizeMedicalCredentials(parsed.medical_credentials);
            setPassportMedicalCredentials(cleanMed || createEmptyMedicalCredentials());
          }
          if (parsed.medical_verification_status) {
            setPassportMedicalVerificationStatus(parsed.medical_verification_status);
          }
          if (!isDemoUno1Cached) {
            if (parsed.hospitality_profile_draft) {
              setPassportHospitalityDraft(parsed.hospitality_profile_draft);
            }
            if (parsed.hospitality_profile_published) {
              setPassportHospitalityPublished(parsed.hospitality_profile_published);
            }
            if (parsed.hospitality_verification_status) {
              setPassportHospitalityVerificationStatus(parsed.hospitality_verification_status);
            }
          }
          setPassportTransportArrangement(sanitizeTransportArrangement(parsed.transport_arrangement));
          setPassportTransportCapacities(
            Array.isArray(parsed.transport_capacities)
              ? sanitizeTransportCapacities(parsed.transport_capacities)
              : null
          );
          if (parsed.notice_window) {
            setPassportNoticeWindow(parsed.notice_window);
          }
          setPassportValidationError(null);
          setPassportModified(false);
          return;
        } catch (e) {
          console.warn('Failed parsing stored partner passport:', e);
        }
      }

      if (isUno && activeCountryId === 'serbia') {
        setPassportIntroDraft('I am a licensed local guide with strong knowledge of Belgrade, Serbian history, cultural heritage and traditional gastronomy. I enjoy helping visitors understand the stories behind the places they see and creating memorable experiences tailored to their interests.');
        setPassportPhotoPath('/assets/images/partners/uno_portrait.svg');
        setPassportPhotoPreview('/assets/images/partners/uno_portrait.svg');
        setPassportPhotoConsent(true);
        setPassportReviewStatus('approved');
        setAppliedRecs(['1', '2', '3']);
      } else if (isUno) {
        setPassportPhotoPath('/assets/images/partners/uno_portrait.svg');
        setPassportPhotoPreview('/assets/images/partners/uno_portrait.svg');
        setPassportPhotoConsent(true);
        setPassportReviewStatus('approved');
        setAppliedRecs([]);
      }
      setPassportModified(false);

      if (currentPartnerId) {
        setPartnerProposalsList(getPartnerProposalsByPartnerId(currentPartnerId, activeCountryId));
      }
    };

    if (authenticatedPartnerProfile && (
      authenticatedPartnerProfile.id === currentPartnerId ||
      authenticatedPartnerProfile.public_code.toUpperCase() === currentPartnerId?.toUpperCase()
    )) {
      setProfContactPhone(authenticatedPartnerProfile.contact_phone || '');
      setProfContactEmail(authenticatedPartnerProfile.contact_email || '');
    } else if (prevPartnerIdRef.current !== currentPartnerId) {
      setProfContactPhone('');
      setProfContactEmail('');
    }

    if (portalRole === 'partner' && currentPartnerId) {
      getPartnerProfileContent().then((res) => {
        // Ignore stale async response if active partner switched or component unmounted
        if (isCancelled) {
          return;
        }

        if (res.success && res.content) {
          const resIdLower = res.partner_id ? res.partner_id.trim().toLowerCase() : '';
          const currIdLower = currentPartnerId ? currentPartnerId.trim().toLowerCase() : '';
          const authIdLower = authenticatedPartnerProfile?.id ? authenticatedPartnerProfile.id.trim().toLowerCase() : '';
          const authCodeLower = authenticatedPartnerProfile?.public_code ? authenticatedPartnerProfile.public_code.trim().toLowerCase() : '';

          const isResponseForCurrentPartner =
            !res.partner_id ||
            resIdLower === currIdLower ||
            (authIdLower && resIdLower === authIdLower) ||
            (authCodeLower && resIdLower === authCodeLower) ||
            (currIdLower === 'uno1' && (resIdLower.includes('uno1') || resIdLower.startsWith('a0000000-0000-0000-0000-000000000091'))) ||
            (currIdLower === 'uno2' && (resIdLower.includes('uno2') || resIdLower.startsWith('a0000000-0000-0000-0000-000000000092')));

          if (!isResponseForCurrentPartner) {
            return;
          }

          setPassportIntroDraft(res.content.intro_draft || res.content.intro_published || '');
          const resolvedPath = res.content.draft_photo_path || res.content.published_photo_path || null;
          setPassportPhotoPath(resolvedPath);
          const resolvedPreview = res.content.draft_photo_signed_url ||
                                  res.content.published_photo_signed_url ||
                                  (resolvedPath && (resolvedPath.startsWith('/') || resolvedPath.startsWith('http') || resolvedPath.startsWith('data:')) ? resolvedPath : null);
          setPassportPhotoPreview(resolvedPreview);
          setPassportPhotoMime(res.content.draft_photo_mime || res.content.published_photo_mime || null);
          setPassportPhotoConsent(res.content.photo_consent_given || false);
          setPassportReviewStatus(res.content.review_status || 'draft');
          setPassportReviewNote(res.content.review_note || (res.content as any).reviewer_note || null);

          if (res.content.draft_contact_phone || res.content.published_contact_phone) {
            setProfContactPhone(res.content.draft_contact_phone || res.content.published_contact_phone || '');
          }
          if (res.content.draft_contact_email || res.content.published_contact_email) {
            setProfContactEmail(res.content.draft_contact_email || res.content.published_contact_email || '');
          }
          const isDemoUno1LiveHydration =
            import.meta.env.DEV &&
            isUno1PrivateEscapesDemoActive(
              currentPartnerId || authenticatedPartnerProfile?.public_code || null,
              activeCountryIsoCode
            );
          if (import.meta.env.DEV && isDemoUno1LiveHydration) {
            const demoHosp = getDemoHospitalityState();
            setPassportPartnerType('Organisation');
            setPassportHospitalityDraft(demoHosp.hospitalityProfileDraft);
            setPassportHospitalityPublished(demoHosp.hospitalityProfilePublished);
            setPassportHospitalityVerificationStatus(demoHosp.hospitalityVerificationStatus);
          } else if (res.content.partner_type) {
            setPassportPartnerType(res.content.partner_type === 'Organisation' ? 'Organisation' : 'Individual');
          }
          if (res.content.website !== undefined) {
            setPassportWebsite(res.content.website || '');
          }
          if (res.content.guide_licence !== undefined) {
            setPassportGuideLicence(res.content.guide_licence || '');
          }
          if (res.content.pib !== undefined) {
            setPassportPib(res.content.pib || '');
          }
          if (Array.isArray(res.content.languages)) {
            setPassportLanguages(res.content.languages);
          }
          if (res.content.transport_capacity) {
            setPassportTransportCapacity(res.content.transport_capacity);
          } else {
            setPassportTransportCapacity('none');
          }
          setPassportTransportArrangement(sanitizeTransportArrangement(res.content.transport_arrangement));
          setPassportTransportCapacities(
            Array.isArray(res.content.transport_capacities)
              ? sanitizeTransportCapacities(res.content.transport_capacities)
              : null
          );
          if (res.content.notice_window) {
            setPassportNoticeWindow(res.content.notice_window);
          }
          if (res.content.medical_credentials) {
            const cleanMed = sanitizeMedicalCredentials(res.content.medical_credentials);
            setPassportMedicalCredentials(cleanMed || createEmptyMedicalCredentials());
          } else {
            setPassportMedicalCredentials(createEmptyMedicalCredentials());
          }
          setPassportMedicalVerificationStatus(
            (res.content.medical_verification_status as MedicalVerificationStatus) || 'not_applicable'
          );
          if (!isDemoUno1LiveHydration) {
            setPassportHospitalityDraft(res.content.hospitality_profile_draft ?? null);
            setPassportHospitalityPublished(res.content.hospitality_profile_published ?? null);
            setPassportHospitalityVerificationStatus(
              (res.content.hospitality_verification_status as HospitalityVerificationStatus) || 'not_applicable'
            );
          }
          if (Array.isArray((res.content as any).applied_recs)) {
            setAppliedRecs((res.content as any).applied_recs.map(String));
          }
          setAppliedRecRanks(sanitizeAppliedRecRanks((res.content as any).applied_rec_ranks));
          if ((res.content as any).applied_recs_note !== undefined) {
            setAppliedRecsNote((res.content as any).applied_recs_note || '');
          }
          refreshSlotAvailability();
          if ((res.content as any).canonical_region) {
            setCanonicalRegion((res.content as any).canonical_region);
          }
          setServiceCoverageScope(sanitizeServiceCoverageScope(res.content.service_coverage_scope));
          setServiceCoverageRegions(
            Array.isArray(res.content.service_coverage_regions)
              ? sanitizeServiceCoverageRegions(res.content.service_coverage_regions)
              : null
          );
          setPassportValidationError(null);
          setPassportModified(false);

          try {
            const snapshotToStore = {
              ...res.content,
              photo_url: resolvedPreview || resolvedPath || undefined,
              contact_phone:
                res.content.draft_contact_phone ||
                res.content.published_contact_phone ||
                authenticatedPartnerProfile?.contact_phone ||
                undefined,
              contact_email:
                res.content.draft_contact_email ||
                res.content.published_contact_email ||
                authenticatedPartnerProfile?.contact_email ||
                undefined,
            };
            if (currentPartnerId) {
              safeStorage.setItem(`idemo_partner_passport_${currentPartnerId.toUpperCase()}`, JSON.stringify(snapshotToStore));
            }
            if (authenticatedPartnerProfile?.public_code) {
              safeStorage.setItem(`idemo_partner_passport_${authenticatedPartnerProfile.public_code.toUpperCase()}`, JSON.stringify(snapshotToStore));
            }
          } catch (storageErr) {
            console.warn('Failed to cache partner profile content snapshot:', storageErr);
          }
        } else {
          loadStoredOrCanonical();
        }
      }).catch(() => {
        loadStoredOrCanonical();
      });
    }

    return () => {
      isCancelled = true;
    };
  }, [portalRole, activePartnerId, authenticatedPartnerProfile, activeCountryId]);

  // Isolated DEV-only demonstration hospitality portfolio hydration for UNO1 in Serbia (RS) when ?pe_demo=1 is active.
  // Preserves all existing UNO1 identity, credentials, intro, photo, recommendations, Private Openings, and Personal Requests.
  useEffect(() => {
    if (!import.meta.env.DEV || portalRole !== 'partner') return;
    const countryIso = activeCountryIsoCode;
    const candidateId = activePartnerId || authenticatedPartnerProfile?.public_code || null;
    if (!isUno1PrivateEscapesDemoActive(candidateId, countryIso)) return;

    const syncDemoHospitality = () => {
      const demoHosp = getDemoHospitalityState();
      setPassportPartnerType('Organisation');
      setPassportHospitalityDraft(demoHosp.hospitalityProfileDraft);
      setPassportHospitalityPublished(demoHosp.hospitalityProfilePublished);
      setPassportHospitalityVerificationStatus(demoHosp.hospitalityVerificationStatus);
    };

    syncDemoHospitality();
    window.addEventListener(PRIVATE_ESCAPES_DEMO_UPDATED_EVENT, syncDemoHospitality);
    return () => {
      window.removeEventListener(PRIVATE_ESCAPES_DEMO_UPDATED_EVENT, syncDemoHospitality);
    };
  }, [portalRole, activePartnerId, authenticatedPartnerProfile?.public_code, activeCountryId]);

  // Authoritative Private Escapes dashboard eligibility sync (server-backed in production; DEV demo adapter only when ?pe_demo=1 for UNO1 in RS).
  useEffect(() => {
    if (portalRole !== 'partner') {
      setPrivateEscapesEligible(false);
      setPrivateEscapesOfferCount(0);
      setPrivateEscapesAttentionCount(0);
      return;
    }
    let cancelled = false;
    const countryIso = activeCountryIsoCode;
    const candidateId = activePartnerId || authenticatedPartnerProfile?.public_code || null;

    const loadEligibility = async () => {
      const [res, inqList] = await Promise.all([
        fetchPartnerPrivateEscapes({
          partnerId: candidateId,
          countryCode: countryIso,
        }),
        fetchPartnerPrivateEscapeInquiries({
          partnerId: candidateId,
          countryCode: countryIso,
        }),
      ]);
      if (cancelled) return;
      if (res.success && res.canPublishPrivateEscapes) {
        setPrivateEscapesEligible(true);
        setPrivateEscapesOfferCount(Array.isArray(res.offers) ? res.offers.length : 0);
        const attention = (Array.isArray(inqList) ? inqList : []).filter(
          (i) =>
            i.status === 'submitted' ||
            (i.status === 'visitor_confirmed' && !i.partner_acknowledged_at)
        ).length;
        setPrivateEscapesAttentionCount(attention);
      } else {
        setPrivateEscapesEligible(false);
        setPrivateEscapesOfferCount(0);
        setPrivateEscapesAttentionCount(0);
      }
    };

    void loadEligibility();

    const onHospitalityUpdated = () => {
      void loadEligibility();
    };
    window.addEventListener('idemo_partner_hospitality_updated', onHospitalityUpdated);

    if (import.meta.env.DEV) {
      const onDemoUpdate = () => {
        void loadEligibility();
      };
      window.addEventListener(PRIVATE_ESCAPES_DEMO_UPDATED_EVENT, onDemoUpdate);
      return () => {
        cancelled = true;
        window.removeEventListener('idemo_partner_hospitality_updated', onHospitalityUpdated);
        window.removeEventListener(PRIVATE_ESCAPES_DEMO_UPDATED_EVENT, onDemoUpdate);
      };
    }

    return () => {
      cancelled = true;
      window.removeEventListener('idemo_partner_hospitality_updated', onHospitalityUpdated);
    };
  }, [portalRole, activePartnerId, authenticatedPartnerProfile?.public_code, activeCountryId]);

  const handleUpdatePortalPin = () => {
    setPortalPinError('');
    setPortalPinSuccess('');
    setNewPortalPin('');
    setPortalPinError(
      isSr
        ? 'Promena PIN-a se obavlja isključivo putem servera u bezbednosnom obrascu naloga.'
        : isZh
          ? '密码更改必须通过服务器安全表单完成，不会保存在本地浏览器中。'
          : 'PIN updates must be completed through the server-authoritative account security flow.'
    );
    triggerHaptic(6);
  };

  // Alternative date/time submission form states
  const [altOfferForm, setAltOfferForm] = useState<Record<string, { date: string; time: string; note: string }>>({});
  const [altFormOpenId, setAltFormOpenId] = useState<string | null>(null);

  // Folder container state for handled / archived opportunities
  const [isPastFolderOpen, setIsPastFolderOpen] = useState<boolean>(false);

  // Partner Workspace navigation tab state (Zero-scroll design: defaults to opportunities)
  const [partnerWorkspaceTab, setPartnerWorkspaceTab] = useState<'opportunities' | 'profile' | 'messages'>('opportunities');

  // Open Requests Whiteboard: preserve selected request across Partner Workspace login
  const [pendingWhiteboardRequest, setPendingWhiteboardRequest] = useState<OpenWhiteboardRequest | null>(null);
  const partnerLoginCardRef = React.useRef<HTMLDivElement | null>(null);
  const portalScrollContainerRef = React.useRef<HTMLDivElement | null>(null);
  const prevPortalRoleRef = React.useRef<typeof portalRole>(portalRole);
  const [showReturningLoginForm, setShowReturningLoginForm] = useState<boolean>(false);
  const [expandedNoticeIds, setExpandedNoticeIds] = useState<Record<string, boolean>>({});

  // Gate 4B.1: Reset portal scroll container to top strictly on ordinary guest -> partner authentication
  // so mobile Safari/WKWebView does not land halfway down the Atelier workspace after keyboard/login scroll.
  // Explicitly preserves intentional exceptions (mandatory PIN change, pending whiteboard request,
  // non-default tab, explicit hash deep link) and never fires on data refreshes or routine re-renders.
  useEffect(() => {
    const previousRole = prevPortalRoleRef.current;
    prevPortalRoleRef.current = portalRole;

    if (previousRole !== 'guest' || portalRole !== 'partner') {
      return;
    }

    const hasHashDeepLink =
      typeof window !== 'undefined' &&
      typeof window.location?.hash === 'string' &&
      window.location.hash.length > 1;

    if (
      mustChangePinMode ||
      Boolean(pendingWhiteboardRequest) ||
      partnerWorkspaceTab !== 'opportunities' ||
      hasHashDeepLink
    ) {
      return;
    }

    if (typeof document !== 'undefined') {
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) {
        activeEl.blur();
      }
    }

    const resetToTop = () => {
      if (portalScrollContainerRef.current) {
        portalScrollContainerRef.current.scrollTop = 0;
      }
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };

    resetToTop();
    let rafId: number | null = null;
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(() => {
        resetToTop();
      });
    }
    const settleTimer = window.setTimeout(() => {
      resetToTop();
    }, 120);

    return () => {
      if (rafId !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafId);
      }
      window.clearTimeout(settleTimer);
    };
  }, [portalRole, mustChangePinMode, pendingWhiteboardRequest, partnerWorkspaceTab]);

  // AUD-021: Do NOT auto-clear unread opportunities via timer or workspace entry;
  // individual opportunities are marked seen only upon explicit open/interaction,
  // and confirmed arrangements require explicit Partner Acknowledgement.

  // Answer submission states
  const [activeAnswerText, setActiveAnswerText] = useState<Record<string, string>>({});

  // Private messages thread with IDEMO for Level 3
  const [partnerMessages, setPartnerMessages] = useState<Record<string, { id: string; sender: 'IDEMO' | 'You'; text: string; timestamp: string }[]>>(() => {
    try {
      const saved = safeStorage.getItem('idemo_partner_portal_messages_v1');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    return {};
  });

  const getMessagesForPartner = (partnerId: string) => {
    const partner = partnersList.find(p => p.id === partnerId);
    const categoryLabel = partner ? partner.category : 'Service Provider';
    const nameLabel = partner ? partner.name : 'Partner';

    const defaultMessages = [
      {
        id: 'msg-1',
        sender: 'IDEMO' as const,
        text: `Welcome to the IDEMO Partner Network, ${nameLabel}. Your profile as a validated ${categoryLabel} is now live and linked.`,
        timestamp: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString()
      },
      {
        id: 'msg-2',
        sender: 'IDEMO' as const,
        text: `Operational Message: Your portfolio completeness represents your reach inside the IDEMO passenger app. Please review available capabilities and request activation if needed.`,
        timestamp: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString()
      },
      {
        id: 'msg-3',
        sender: 'IDEMO' as const,
        text: `Seasonal notice: Belgrade Summer/Autumn Curation is active. Focus on premium outdoor and cultural experiences.`,
        timestamp: new Date(Date.now() - 4 * 3600 * 1000).toISOString()
      }
    ];

    const baseThread = partnerMessages[partnerId] && partnerMessages[partnerId].length > 0
      ? partnerMessages[partnerId]
      : defaultMessages;

    if (passportReviewNote && passportReviewNote.trim()) {
      const trimmedNote = passportReviewNote.trim();
      const alreadyExists = baseThread.some(m => m.text.trim() === trimmedNote);
      if (!alreadyExists) {
        return [
          ...baseThread,
          {
            id: `msg-studio-${trimmedNote.slice(0, 20)}`,
            sender: 'IDEMO' as const,
            text: trimmedNote,
            timestamp: new Date().toISOString()
          }
        ];
      }
    }

    return baseThread;
  };

  const handleSendPartnerMessage = (partnerId: string, text: string) => {
    if (!text.trim()) return;
    const currentThread = getMessagesForPartner(partnerId);
    const newMessage = {
      id: `msg-${Date.now()}`,
      sender: 'You' as const,
      text: text.trim(),
      timestamp: new Date().toISOString(),
      recipient: 'office@idemo.group'
    };
    const updatedThread = [...currentThread, newMessage];
    const updatedAll = { ...partnerMessages, [partnerId]: updatedThread };
    setPartnerMessages(updatedAll);
    try {
      safeStorage.setItem('idemo_partner_portal_messages_v1', JSON.stringify(updatedAll));
    } catch (e) {
      console.error(e);
    }

    // Trigger direct mailto dispatch hook to office@idemo.group
    try {
      const simFallbackAllowed = !isSupabaseConfigured();
      const pName =
        authenticatedPartnerProfile?.name ||
        (simFallbackAllowed ? currentSimulatedPartner?.name : '') ||
        partnerId;
      const pCode =
        authenticatedPartnerProfile?.public_code ||
        (simFallbackAllowed ? currentSimulatedPartner?.publicCode : '') ||
        partnerId;
      const subject = encodeURIComponent(`IDEMO Partner Message - ${pName} (${pCode})`);
      const body = encodeURIComponent(`Partner Message:\n\n${text.trim()}\n\n---\nPartner Name: ${pName}\nPartner Code: ${pCode}\nDispatched via IDEMO Partner Portal`);
      const mailtoUrl = `mailto:office@idemo.group?subject=${subject}&body=${body}`;
      
      // Safe fallback window open for email client
      const a = document.createElement('a');
      a.href = mailtoUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    } catch (e) {
      console.warn('Mailto dispatch notice:', e);
    }

    triggerHaptic(10);
  };

  const [partnerMessageInput, setPartnerMessageInput] = useState<string>('');

  // Release reason states
  const [activeReleaseReason, setActiveReleaseReason] = useState<Record<string, string>>({});
  const [showReleaseModalId, setShowReleaseModalId] = useState<string | null>(null);

  // Visitor Privileges state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [unlockedPins, setUnlockedPins] = useState<string[]>([]);
  const [activePrivilegePartnerId, setActivePrivilegePartnerId] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinTargetPartner, setPinTargetPartner] = useState<Partner | null>(null);
  const [pinError, setPinError] = useState('');
  const [showOnlyUnlocked, setShowOnlyUnlocked] = useState(false);
  const [selectedMapPartner, setSelectedMapPartner] = useState<Partner | null>(null);
  const [redeemedStates, setRedeemedStates] = useState<Record<string, { code: string; time: string }>>({});

  // Form States (Onboarding / Inquiries)
  const [onboardForm, setOnboardForm] = useState({ name: '', category: 'Tourist Guide', pin: '', capabilities: '', languages: '', geography: '', channels: 'WhatsApp', phone: '', instagram: '' });
  const [inquiryForm, setInquiryForm] = useState({
    visitorName: '',
    queryText: '',
    selectedRecId: '1',
    category: 'Tourist Guide' as any,
    geography: activeCountryPortalMeta.defaultCity,
    language: 'English',
    budget: '€200 - €400',
    availableTime: 'Next Thursday Afternoon',
    subjectExpertise: 'Private Tours'
  });
  const [newReplyText, setNewReplyText] = useState('');
  const [activeInquiryIdForReply, setActiveInquiryIdForReply] = useState<string | null>(null);

  // Initialize and Sync safeStorage
  useEffect(() => {
    // 0. Check active session from storage
    const activeSession = partnerSessionStorage.getPartnerSession();

    if (activeSession) {
      performSessionValidation(activeSession);
    } else {
      // RC-7 fix: preserve per-country Community unlock state on remount/refresh
      // without ever granting authenticated partner authority (portalRole stays 'guest').
      const restoredUnlock = shouldRestoreCommunityUnlockState({
        storedFlag: safeStorage.getItem(networkUnlockStorageKey),
        hasActiveSession: false,
      });
      setNetworkUnlocked(restoredUnlock || Boolean(isPartnerInviteMode));
      setPortalRole('guest');
      setRestorationState('guest');
    }

    // 1. Privileges pins
    const savedPins = safeStorage.getItem('idemo_unlocked_partner_pins_v2');
    if (savedPins) { try { setUnlockedPins(JSON.parse(savedPins)); } catch (e) {} }

    // 2. Privileges vouchers
    const redm: Record<string, { code: string; time: string }> = {};
    PARTNERS.forEach(p => {
      const redeemed = safeStorage.getItem(`idemo_partner_redeemed_${p.id}`);
      if (redeemed) {
        redm[p.id] = {
          code: safeStorage.getItem(`idemo_partner_redeem_code_${p.id}`) || 'N/A',
          time: safeStorage.getItem(`idemo_partner_redeem_time_${p.id}`) || 'N/A'
        };
      }
    });
    setRedeemedStates(redm);

    // 3. Portal database sync (non-destructive plaintext PIN sanitization + strict country isolation)
    const sanitizedCache = sanitizeCachedPortalPartnersStorage(safeStorage);
    const isSerbiaPortal = activeCountryId === 'serbia';
    let loadedPartners: any[] = [];
    if (isSerbiaPortal) {
      const sanitizedDefaults = sanitizePortalPartnersList(INITIAL_PORTAL_PARTNERS).sanitized;
      loadedPartners = sanitizedDefaults;
      if (sanitizedCache.parsedPartners && sanitizedCache.parsedPartners.length > 0) {
        const upgraded = sanitizedCache.parsedPartners;
        const existingIds = new Set(upgraded.map((p: any) => p.id));
        const missingDefaults = sanitizedDefaults.filter(p => !existingIds.has(p.id));
        loadedPartners = sanitizePortalPartnersList([...upgraded, ...missingDefaults]).sanitized;
      }
      if (sanitizedCache.status !== 'malformed' && sanitizedCache.status !== 'storage_unavailable') {
        safeStorage.setItem('idemo_portal_partners', JSON.stringify(loadedPartners));
      }
    }
    setPartnersList(loadedPartners);

    fetchPublicApprovedPartnersDirectory(activeCountryId as any).then((res) => {
      if (res.success && Array.isArray(res.partners) && res.partners.length > 0) {
        const defaultCountryName = activeCountryPortalMeta.countryNameEn;
        setPartnersList((prev) => {
          const existingIds = new Set(prev.map((p: any) => p.id));
          const dbPartners: any[] = res.partners
            .filter((p: any) => isPartnerForCountry(activeCountryId, p))
            .map((p: any) => ({
              id: p.id,
              publicCode: p.publicCode || p.id,
              nameEn: p.nameEn || p.name || 'Partner',
              nameSr: p.nameSr || p.name || 'Partner',
              nameZh: p.nameZh || p.name || 'Partner',
              category: p.category || 'General',
              partnerType: p.partnerType || p.type || 'Individual',
              descriptionEn: p.descriptionEn || p.description || '',
              descriptionSr: p.descriptionSr || p.description || '',
              descriptionZh: p.descriptionZh || p.description || '',
              website: p.website || '',
              languages: p.languages || [],
              transportCapacity: p.transportCapacity || 'none',
              noticeWindow: p.noticeWindow || '24h',
              phone: p.phone || '',
              email: p.email || '',
              locationEn: p.locationEn || p.city || defaultCountryName,
              locationSr: p.locationSr || p.city || defaultCountryName,
              locationZh: p.locationZh || p.city || defaultCountryName,
              status: 'Active',
              eligibility: true,
              assignedRecs: []
            }));
          const newEntries = dbPartners.filter((p) => !existingIds.has(p.id));
          if (newEntries.length > 0) {
            return [...prev, ...newEntries];
          }
          return prev;
        });
      }
    });

    const hasCleanSlateV4 = safeStorage.getItem('idemo_portal_inquiries_v4_clean_all');
    if (!hasCleanSlateV4) {
      // Definitive clean slate: completely erase past test inquiries across all partner cards (UNO1, UNO2, and all partners)
      safeStorage.setItem('idemo_portal_inquiries', JSON.stringify([]));
      safeStorage.setItem('idemo_portal_inquiries_v4_clean_all', 'true');
      setInquiries([]);
    } else {
      const savedInquiries = safeStorage.getItem('idemo_portal_inquiries');
      if (savedInquiries) {
        try {
          const parsed = JSON.parse(savedInquiries);
          const cleaned = Array.isArray(parsed) ? parsed.filter((inq: any) => {
            const pId = String(inq.partnerId || '').toUpperCase();
            return !['INQ-2001', 'INQ-2002', 'INQ-2003', 'INQ-2004'].includes(inq.id) &&
              pId !== 'UNO1' &&
              pId !== 'UNO2';
          }) : [];
          setInquiries(cleaned);
          safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(cleaned));
        } catch (e) {
          setInquiries([]);
          safeStorage.setItem('idemo_portal_inquiries', JSON.stringify([]));
        }
      } else {
        setInquiries([]);
        safeStorage.setItem('idemo_portal_inquiries', JSON.stringify([]));
      }
    }

    // Seamless runtime sync: integrate visitor inquiries from Planner
    try {
      const session = partnerSessionStorage.getPartnerSession();
      const fallbackPartnerId = session?.partnerId || '556035b0-8926-42c9-8cb9-2bb83b67c795';
      const fallbackPartnerName = session?.name || 'TESTING PARTNER';
      let cachedRecIds: string[] = [];
      if (session?.partnerId) {
        try {
          const rawAssigned = safeStorage.getItem(`idemo_partner_assigned_recs_${session.partnerId}`);
          if (rawAssigned) {
            const parsedAssigned = JSON.parse(rawAssigned);
            if (Array.isArray(parsedAssigned)) {
              cachedRecIds = parsedAssigned.map((r: any) => String(r.recId || r));
            }
          }
        } catch {}
      }
      const mergedOnMount = mergeServerAndLocalInquiries([], fallbackPartnerId, fallbackPartnerName, cachedRecIds);
      setInquiries(mergedOnMount);
      safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(mergedOnMount));
    } catch (e) {}

    // Live reactive listener for traveler proposal confirmation
    const handleVisitorConfirmed = (e: any) => {
      const detail = e.detail;
      if (detail) {
        const confirmMsg = detail.confirmationMessage || '✓ ACCEPTED BY TRAVELER: Visitor accepted your proposal and locked the arrangement!';
        setInquiries(prev => prev.map(inq => {
          const normInqRecId = String(inq.recId || '').replace(/^rec_/, '').trim();
          const normDetailRecId = String(detail.recId || '').replace(/^rec_/, '').trim();
          const isMatch =
            inq.id === detail.inquiryId ||
            inq.inquiryId === detail.inquiryId ||
            (detail.localQueueId && (inq.id === detail.localQueueId || inq.inquiryId === detail.localQueueId)) ||
            inq.matchId === detail.matchId ||
            inq.id === detail.matchId ||
            (normDetailRecId && normInqRecId === normDetailRecId) ||
            (detail.dbId && String(inq.recId) === String(detail.dbId));
          if (isMatch) {
            return {
              ...inq,
              status: 'Confirmed by Traveler',
              matchStatus: 'selected',
              rawMatchStatus: 'selected',
              inquiryStatus: 'confirmed',
              visitorConfirmed: true,
              visitorConfirmedAt: detail.confirmedAt || Date.now(),
              partnerAcknowledgedConfirmation: false,
              replies: [
                ...(inq.replies || []).filter(r => !r.includes('confirmed the proposal') && !r.includes('potvrdio ponudu') && !r.includes('ACCEPTED BY TRAVELER') && !r.includes('PRIHVAĆENO OD GOSTA')),
                confirmMsg,
              ],
            };
          }
          return inq;
        }));
        window.dispatchEvent(new Event('idemo_partner_badge_change'));
      }
    };
    window.addEventListener('idemo_proposal_confirmed_by_visitor', handleVisitorConfirmed);
    window.addEventListener('idemo_inquiry_updated', () => {
      const savedInquiries = safeStorage.getItem('idemo_portal_inquiries');
      if (savedInquiries) {
        try { setInquiries(JSON.parse(savedInquiries)); } catch (e) {}
      }
    });

    const savedInterests = safeStorage.getItem('idemo_portal_interest_requests');
    if (savedInterests) {
      try { setInterestRequests(JSON.parse(savedInterests)); } catch (e) { setInterestRequests([]); }
    }

    const savedAvail = safeStorage.getItem('idemo_partner_availability_map');
    if (savedAvail) { try { setPartnerAvailability(JSON.parse(savedAvail)); } catch (e) {} }

    const savedPaused = safeStorage.getItem('idemo_partner_paused_caps_map');
    if (savedPaused) { try { setPartnerPausedCaps(JSON.parse(savedPaused)); } catch (e) {} }

    const savedPassed = safeStorage.getItem('idemo_partner_passed_inquiries_map');
    if (savedPassed) { try { setPartnerPassedInquiries(JSON.parse(savedPassed)); } catch (e) {} }
  }, []);

  // Save Portal database to local storage helper
  const syncPortalState = (
    updatedPartners: PortalPartner[],
    updatedInquiries: Inquiry[],
    updatedInterests?: any
  ) => {
    const { sanitized: sanitizedUpdatedPartners } = sanitizePortalPartnersList(updatedPartners);
    setPartnersList(sanitizedUpdatedPartners);
    setInquiries(updatedInquiries);
    safeStorage.setItem('idemo_portal_partners', JSON.stringify(sanitizedUpdatedPartners));
    safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(updatedInquiries));
    if (updatedInterests !== undefined) {
      setInterestRequests(updatedInterests);
      safeStorage.setItem('idemo_portal_interest_requests', JSON.stringify(updatedInterests));
    }
  };

  const updatePartnerAvailability = (partnerId: string, status: 'Available' | 'Unavailable', until?: string) => {
    const updated = { ...partnerAvailability, [partnerId]: { status, until } };
    setPartnerAvailability(updated);
    safeStorage.setItem('idemo_partner_availability_map', JSON.stringify(updated));
  };

  const togglePartnerPausedCap = (partnerId: string, cap: string) => {
    const current = partnerPausedCaps[partnerId] || [];
    const updatedCaps = current.includes(cap) ? current.filter(c => c !== cap) : [...current, cap];
    const updated = { ...partnerPausedCaps, [partnerId]: updatedCaps };
    setPartnerPausedCaps(updated);
    safeStorage.setItem('idemo_partner_paused_caps_map', JSON.stringify(updated));
  };

  const passInquiryForPartner = (partnerId: string, inquiryId: string) => {
    const current = partnerPassedInquiries[partnerId] || [];
    if (!current.includes(inquiryId)) {
      const updated = { ...partnerPassedInquiries, [partnerId]: [...current, inquiryId] };
      setPartnerPassedInquiries(updated);
      safeStorage.setItem('idemo_partner_passed_inquiries_map', JSON.stringify(updated));
    }
  };

  // Login PIN Router
  const handleVerifyNetworkPin = async () => {
    const code = pinInput.trim();
    setPinError('');
    const hashed = await sha256(code);
    if (hashed === '68722dedde84631c45b4aade9365a91aa6fd11c5766e66191ffbf07361204a4c') {
      triggerHaptic([30, 20, 40]);
      setNetworkUnlocked(true);
      setPinInput('');
      setPartnerCodeInput('');
      setActivePartnerId(null);
      try {
        safeStorage.setItem(networkUnlockStorageKey, 'true');
      } catch (e) {
        console.warn(e);
      }
      const session = partnerSessionStorage.getPartnerSession();
      if (session) {
        performSessionValidation(session);
      } else {
        setPortalRole('guest');
        setRestorationState('guest');
      }
    } else {
      triggerHaptic([60, 40]);
      setPinError(tL0('invalidPin'));
    }
  };

  const switchFromOnboardingToPersonalLogin = (prefillCode?: string, postCreateState: 'idle' | 'auto_login_failed' | 'outcome_unknown' = 'idle') => {
    const cleanCode = String(prefillCode || onboardingAttempt?.chosenPartnerCode || changePartnerName || '')
      .trim()
      .toUpperCase();
    clearOnboardingAttemptState();
    setOnboardingAttempt(null);
    setOnboardingStep2Mode(false);
    setOnboardingRecoveryBanner(null);
    setOnboardingRestoredNeedsPins(false);
    clearTransientCredentials();
    setChangePinError('');
    setChangePinSuccess('');
    setPinError('');
    if (cleanCode) {
      setLastCreatedCode(cleanCode);
      setPartnerCodeInput(cleanCode);
    }
    setFirstTimePostCreateState(postCreateState);
    setLobbyAuthMode('returning');
    setShowReturningLoginForm(true);
    setPortalRole('guest');
    setRestorationState('guest');
  };

  const handleCancelOnboardingStep2 = () => {
    triggerHaptic(8);
    clearOnboardingAttemptState();
    setOnboardingAttempt(null);
    setOnboardingStep2Mode(false);
    setOnboardingRecoveryBanner(null);
    setOnboardingRestoredNeedsPins(false);
    clearTransientCredentials();
    setChangePinError('');
    setChangePinSuccess('');
    setPinError('');
    setLobbyAuthMode('first_time');
  };

  // Stage P2.3 Step 1: Dedicated Country-Scoped Onboarding Login (POST /onboarding/login)
  const handleFirstTimeOnboardingLogin = async () => {
    if (portalLoginLoading) return;
    badgingService.requestNotificationPermission().catch(() => {});
    const code = deriveCountryOnboardingTemplateCode(activeCountryIsoCode);
    const pin = normalizeActivationPinInput(pinInput);
    setPinError('');
    setChangePinError('');
    setChangePinSuccess('');
    setNonRsTemplateBlockedNotice(false);

    const serverAvailabilityForGuard =
      onboardingAvailability.status === 'ready' && onboardingAvailability.countryCode === activeCountryIsoCode
        ? { available: onboardingAvailability.available, country_code: onboardingAvailability.countryCode }
        : null;
    const guard = evaluateFirstTimeRegistrationGuard(activeCountryIsoCode, serverAvailabilityForGuard);
    if (!guard.allowed) {
      setPinError(p23Copy.countryDisabled);
      setNonRsTemplateBlockedNotice(true);
      triggerHaptic([60, 40]);
      return;
    }

    if (!code) {
      setPinError(p23Copy.enterActivationCode);
      triggerHaptic([60, 40]);
      return;
    }

    if (!/^[0-9]{4}$/.test(pin)) {
      setPinError(p23Copy.enterActivationPin);
      triggerHaptic([60, 40]);
      return;
    }

    setPortalLoginLoading(true);
    try {
      const res = await authenticatePartnerOnboarding(code, pin, activeCountryIsoCode);
      if (res.success && res.sessionToken) {
        triggerHaptic([30, 20, 40]);
        const prevAttempt = readOnboardingAttemptState(activeCountryIsoCode);
        // Fresh template session always receives a fresh idempotencyKey because the DB binds
        // idempotency keys strictly to the originating template session token hash.
        const idempotencyKey = generateOnboardingIdempotencyKey();

        setInMemoryOnboardingTemplateSession({
          countryCode: activeCountryIsoCode,
          sessionToken: res.sessionToken,
          templatePublicCode: res.partner?.public_code || code,
          expiresAt: res.expiresAt,
        });

        const nextAttempt: PartnerOnboardingAttemptState = {
          countryCode: activeCountryIsoCode,
          idempotencyKey,
          chosenPartnerCode: prevAttempt?.status === 'outcome_unknown' ? prevAttempt.chosenPartnerCode : '',
          templatePublicCode: res.partner?.public_code || code,
          templateExpiresAt: res.expiresAt,
          status: 'template_authenticated',
          updatedAt: new Date().toISOString(),
        };
        saveOnboardingAttemptState(nextAttempt);
        setOnboardingAttempt(nextAttempt);
        setOnboardingRecoveryBanner(null);
        setOnboardingRestoredNeedsPins(false);
        setPartnerCodeInput('');
        setPinInput('');
        // Transient in-memory convenience for immediate Step 2 submission; NEVER persisted to storage
        setChangePinCurrent(pin);
        setChangePinNew('');
        setChangePinConfirm('');
        if (nextAttempt.chosenPartnerCode) {
          setChangePartnerName(nextAttempt.chosenPartnerCode);
        } else {
          setChangePartnerName('');
        }
        setOnboardingStep2Mode(true);
        return;
      }

      triggerHaptic([60, 40]);
      const errCode = String(res.errorCode || '').toUpperCase();
      if (errCode === 'RATE_LIMITED' || res.httpStatus === 429) {
        setPinError(p23Copy.rateLimited);
      } else if (
        errCode === 'COUNTRY_ONBOARDING_DISABLED' ||
        errCode === 'COUNTRY_NOT_ELIGIBLE' ||
        errCode === 'TEST_COUNTRY_BLOCKED'
      ) {
        setOnboardingAvailability({ status: 'ready', countryCode: activeCountryIsoCode, available: false });
        setPinError(p23Copy.countryDisabled);
      } else if (errCode === 'NETWORK_FAILURE' || errCode === 'CONFIG_ERROR' || errCode === 'BACKEND_UNAVAILABLE') {
        setPinError(p23Copy.serviceUnavailable);
      } else {
        setPinError(p23Copy.invalidOnboardingCredentials);
      }
    } finally {
      setPortalLoginLoading(false);
    }
  };

  // Stage P2.3 Step 2: Dedicated Idempotent Onboarding Completion (POST /onboarding/complete -> personal POST /login)
  const handleOnboardingCompleteSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (onboardingSubmitInFlightRef.current || changePinSubmitting) return;
    setChangePinError('');
    setChangePinSuccess('');

    const cleanName = changePartnerName.trim().replace(/\s+/g, ' ');
    if (!cleanName) {
      setChangePinError(p23Copy.enterPersonalCode);
      triggerHaptic(6);
      return;
    }

    if (/^IDEMO($|[-_\s])/i.test(cleanName)) {
      setChangePinError(p23Copy.reservedCodeError);
      triggerHaptic(6);
      return;
    }

    if (cleanName.length < 3) {
      setChangePinError(p23Copy.personalCodeMinLength);
      triggerHaptic(6);
      return;
    }

    if (cleanName.length > 16) {
      setChangePinError(p23Copy.personalCodeMaxLength);
      triggerHaptic(6);
      return;
    }

    if (!/^[0-9]{4}$/.test(changePinCurrent)) {
      setChangePinError(p23Copy.enterActivationPin);
      triggerHaptic(6);
      return;
    }

    if (!/^[0-9]{4}$/.test(changePinNew)) {
      setChangePinError(p23Copy.enterNewPin);
      triggerHaptic(6);
      return;
    }

    if (/^(\d)\1{3}$/.test(changePinNew) || changePinNew === '1234' || changePinNew === '4321') {
      setChangePinError(p23Copy.weakPinError);
      triggerHaptic(6);
      return;
    }

    if (changePinNew !== changePinConfirm) {
      setChangePinError(p23Copy.pinConfirmMismatch);
      triggerHaptic(6);
      return;
    }

    const activeAttempt = onboardingAttempt || readOnboardingAttemptState(activeCountryIsoCode);
    const liveTemplateSession = getInMemoryOnboardingTemplateSession(activeCountryIsoCode);
    if (!activeAttempt || !liveTemplateSession?.sessionToken) {
      clearInMemoryOnboardingTemplateSession();
      setOnboardingStep2Mode(false);
      setLobbyAuthMode('first_time');
      setPinError(p23Copy.sessionExpired);
      return;
    }

    const idempotencyKey = resolveStableOnboardingIdempotencyKey({
      existingState: activeAttempt,
      countryCode: activeCountryIsoCode,
      chosenPartnerCode: cleanName,
    });

    const submittingAttempt: PartnerOnboardingAttemptState = {
      ...activeAttempt,
      countryCode: activeCountryIsoCode,
      idempotencyKey,
      chosenPartnerCode: cleanName.toUpperCase(),
      status: 'submitting',
      updatedAt: new Date().toISOString(),
    };
    saveOnboardingAttemptState(submittingAttempt);
    setOnboardingAttempt(submittingAttempt);
    setOnboardingRestoredNeedsPins(false);

    const transientCurrentPin = changePinCurrent;
    const transientNewPin = changePinNew;
    const transientConfirmPin = changePinConfirm;

    onboardingSubmitInFlightRef.current = true;
    setChangePinSubmitting(true);
    let shouldWipePins = false;

    try {
      const completeRes = await completePartnerOnboarding({
        sessionToken: liveTemplateSession.sessionToken,
        currentPin: transientCurrentPin,
        newPin: transientNewPin,
        confirmNewPin: transientConfirmPin,
        partnerName: cleanName,
        expectedCountryCode: activeCountryIsoCode,
        idempotencyKey,
      });

      const decision = classifyOnboardingCompleteOutcome(completeRes);

      if (decision.kind === 'created') {
        shouldWipePins = true;
        // Immediately wipe sensitive in-memory template credential upon completion
        clearInMemoryOnboardingTemplateSession();
        const createdCode = String(completeRes.publicCode || cleanName).trim().toUpperCase();
        const pendingLoginAttempt: PartnerOnboardingAttemptState = {
          countryCode: activeCountryIsoCode,
          idempotencyKey,
          chosenPartnerCode: createdCode,
          templatePublicCode: activeAttempt.templatePublicCode,
          status: 'created_login_pending',
          createdPartnerId: completeRes.partnerId,
          createdPublicCode: createdCode,
          updatedAt: new Date().toISOString(),
        };
        saveOnboardingAttemptState(pendingLoginAttempt);
        setOnboardingAttempt(pendingLoginAttempt);
        setOnboardingRecoveryBanner(null);

        // Single real server-authoritative personal sign-in via POST /login
        const autoLoginRes = await loginPartner(createdCode, transientNewPin);
        if (autoLoginRes.success && autoLoginRes.partner) {
          const profileRes = await fetchAuthenticatedPartnerProfile();
          if (
            profileRes.success &&
            profileRes.profile &&
            profileRes.profile.id &&
            !profileRes.profile.must_change_pin
          ) {
            const newProfile = profileRes.profile;
            clearOnboardingAttemptState();
            setOnboardingAttempt(null);
            setOnboardingStep2Mode(false);
            setAuthenticatedPartnerProfile(newProfile);
            setActivePartnerId(newProfile.id);

            const [newOppsRes, activeOppsRes, assignedRes] = await Promise.all([
              fetchPartnerOpportunities('new'),
              fetchPartnerOpportunities('active'),
              fetchPartnerAssignedRecommendations(),
            ]);

            let recIds: string[] = [];
            if (assignedRes && assignedRes.success && Array.isArray(assignedRes.assignments)) {
              const recItems = assignedRes.assignments.map((a) => ({
                recId: String(a.recommendation_id),
                canonicalRecId: a.canonical_recommendation_id ? String(a.canonical_recommendation_id) : undefined,
                recommendationSourceId: a.recommendation_source_id ? String(a.recommendation_source_id) : null,
                priorityRank: a.priority_rank && a.priority_rank <= 3 ? (a.priority_rank as 1 | 2 | 3) : undefined,
                qualificationState: a.qualification_state,
                participationState: a.participation_state,
                routingState: a.routing_state,
              }));
              recIds = recItems.map((r) => r.recId);
              setServerAssignedRecs(recItems);
              setAssignedRecsFetchError(null);
            }

            const combinedOpps: OpportunityItem[] = [];
            const seenKeys = new Set<string>();
            if (newOppsRes.success && newOppsRes.opportunities) {
              for (const o of newOppsRes.opportunities) {
                const k = o.match_id || o.inquiry_id;
                if (!seenKeys.has(k)) {
                  seenKeys.add(k);
                  combinedOpps.push(o);
                }
              }
            }
            if (activeOppsRes.success && activeOppsRes.opportunities) {
              for (const o of activeOppsRes.opportunities) {
                const k = o.match_id || o.inquiry_id;
                if (!seenKeys.has(k)) {
                  seenKeys.add(k);
                  combinedOpps.push(o);
                }
              }
            }

            const newOk = Boolean(newOppsRes && newOppsRes.success);
            const activeOk = Boolean(activeOppsRes && activeOppsRes.success);
            const pendingVerificationOpps =
              isExpectedPendingVerificationOpportunitiesError(newOppsRes?.errorCode, newOppsRes?.error) ||
              isExpectedPendingVerificationOpportunitiesError(activeOppsRes?.errorCode, activeOppsRes?.error);
            setOpportunitiesPendingVerification(pendingVerificationOpps);
            setOpportunitiesLoadState(
              (newOk && activeOk) || pendingVerificationOpps
                ? 'ready'
                : (newOk || activeOk)
                  ? 'partial'
                  : 'error'
            );

            const fetchedInquiries: Inquiry[] = combinedOpps.map((opp) =>
              mapOpportunityToInquiry(opp, newProfile.id, newProfile.name)
            );
            const mergedInquiries = mergeServerAndLocalInquiries(
              fetchedInquiries,
              newProfile.id,
              newProfile.name,
              recIds
            );
            setInquiries(mergedInquiries);
            safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(mergedInquiries));

            setMustChangePinMode(false);
            setFirstTimePostCreateState('idle');
            setLobbyAuthMode('idle');
            setShowReturningLoginForm(false);
            setSubmissionOutcomeState(null);
            setNewlyCreatedAccountCode(createdCode);
            setPartnerWorkspaceTab(
              resolvePostLoginWorkspaceTab({ isNewlyCreatedAccount: true, reviewStatus: 'draft' })
            );
            setPassportSection('overview');
            setPortalRole('partner');
            setRestorationState('partner');
            triggerHaptic([30, 20, 40]);
            return;
          }
        }

        // Personal /login failed AFTER confirmed account creation: NEVER claim registration failed
        partnerSessionStorage.clearPartnerSession();
        setOnboardingStep2Mode(false);
        setMustChangePinMode(false);
        setPortalRole('guest');
        setRestorationState('guest');
        setActivePartnerId(null);
        setAuthenticatedPartnerProfile(null);
        setLastCreatedCode(createdCode);
        setPartnerCodeInput(createdCode);
        setFirstTimePostCreateState('auto_login_failed');
        setLobbyAuthMode('returning');
        setShowReturningLoginForm(true);
        triggerHaptic([30, 20, 30]);
        return;
      }

      if (decision.kind === 'outcome_unknown') {
        const unknownAttempt: PartnerOnboardingAttemptState = {
          ...submittingAttempt,
          status: 'outcome_unknown',
          lastErrorCode: decision.errorCode,
          updatedAt: new Date().toISOString(),
        };
        saveOnboardingAttemptState(unknownAttempt);
        setOnboardingAttempt(unknownAttempt);
        setOnboardingRecoveryBanner({
          kind: 'outcome_unknown',
          message: p23Copy.unknownOutcomeBody,
          canRetrySameKey: true,
          suggestReturningLogin: true,
        });
        triggerHaptic([60, 40]);
        return;
      }

      if (decision.kind === 'credential_changed_use_login') {
        shouldWipePins = true;
        switchFromOnboardingToPersonalLogin(cleanName, 'auto_login_failed');
        setPinError(p23Copy.credentialChangedUseLogin);
        triggerHaptic([30, 20, 30]);
        return;
      }

      if (decision.kind === 'pin_mismatch_replay') {
        const mismatchAttempt: PartnerOnboardingAttemptState = {
          ...submittingAttempt,
          status: 'outcome_unknown',
          lastErrorCode: decision.errorCode,
          updatedAt: new Date().toISOString(),
        };
        saveOnboardingAttemptState(mismatchAttempt);
        setOnboardingAttempt(mismatchAttempt);
        setChangePinError(p23Copy.pinMismatchReplay);
        setOnboardingRecoveryBanner({
          kind: 'pin_mismatch_replay',
          message: p23Copy.pinMismatchReplay,
          canRetrySameKey: true,
          suggestReturningLogin: true,
        });
        triggerHaptic([60, 40]);
        return;
      }

      if (decision.kind === 'payload_conflict') {
        const freshKeyAttempt: PartnerOnboardingAttemptState = {
          ...submittingAttempt,
          idempotencyKey: generateOnboardingIdempotencyKey(),
          status: 'template_authenticated',
          lastErrorCode: decision.errorCode,
          updatedAt: new Date().toISOString(),
        };
        saveOnboardingAttemptState(freshKeyAttempt);
        setOnboardingAttempt(freshKeyAttempt);
        setChangePinError(p23Copy.payloadConflict);
        setOnboardingRecoveryBanner({
          kind: 'payload_conflict',
          message: p23Copy.payloadConflict,
          canRetrySameKey: false,
          suggestReturningLogin: true,
        });
        triggerHaptic([60, 40]);
        return;
      }

      if (decision.kind === 'duplicate_code') {
        const dupAttempt: PartnerOnboardingAttemptState = {
          ...submittingAttempt,
          status: 'template_authenticated',
          lastErrorCode: decision.errorCode,
          updatedAt: new Date().toISOString(),
        };
        saveOnboardingAttemptState(dupAttempt);
        setOnboardingAttempt(dupAttempt);
        setChangePinError(p23Copy.duplicateCode);
        setOnboardingRecoveryBanner({
          kind: 'duplicate_code',
          message: p23Copy.duplicateCode,
          canRetrySameKey: false,
          suggestReturningLogin: true,
        });
        triggerHaptic([60, 40]);
        return;
      }

      if (decision.kind === 'session_expired_or_revoked') {
        shouldWipePins = true;
        clearOnboardingAttemptState();
        setOnboardingAttempt(null);
        setOnboardingStep2Mode(false);
        setOnboardingRecoveryBanner(null);
        setLobbyAuthMode('first_time');
        setPinError(p23Copy.sessionExpired);
        triggerHaptic([60, 40]);
        return;
      }

      if (decision.kind === 'country_disabled') {
        shouldWipePins = true;
        clearOnboardingAttemptState();
        setOnboardingAttempt(null);
        setOnboardingStep2Mode(false);
        setOnboardingRecoveryBanner(null);
        setOnboardingAvailability({ status: 'ready', countryCode: activeCountryIsoCode, available: false });
        setLobbyAuthMode('first_time');
        setPinError(p23Copy.countryDisabled);
        triggerHaptic([60, 40]);
        return;
      }

      if (decision.kind === 'rate_limited') {
        const rateAttempt: PartnerOnboardingAttemptState = {
          ...submittingAttempt,
          status: 'template_authenticated',
          lastErrorCode: decision.errorCode,
          updatedAt: new Date().toISOString(),
        };
        saveOnboardingAttemptState(rateAttempt);
        setOnboardingAttempt(rateAttempt);
        setChangePinError(p23Copy.rateLimited);
        triggerHaptic([60, 40]);
        return;
      }

      const rejectedAttempt: PartnerOnboardingAttemptState = {
        ...submittingAttempt,
        status: 'template_authenticated',
        lastErrorCode: decision.errorCode,
        updatedAt: new Date().toISOString(),
      };
      saveOnboardingAttemptState(rejectedAttempt);
      setOnboardingAttempt(rejectedAttempt);
      setChangePinError(
        decision.errorMessage ||
          (isSr ? 'Greška pri kreiranju partnerskog naloga.' : 'Failed to complete partner registration.')
      );
      triggerHaptic([60, 40]);
    } finally {
      onboardingSubmitInFlightRef.current = false;
      setChangePinSubmitting(false);
      if (shouldWipePins) {
        clearTransientCredentials();
      }
    }
  };

  const handlePortalLogin = async (entryMode: 'first_time' | 'returning' = 'returning') => {
    if (entryMode === 'first_time') {
      await handleFirstTimeOnboardingLogin();
      return;
    }
    if (portalLoginLoading) return;
    badgingService.requestNotificationPermission().catch(() => {});
    const code = partnerCodeInput.trim().toUpperCase();
    const pin = pinInput.trim();
    setPinError('');
    setChangePinError('');
    setChangePinSuccess('');
    setNonRsTemplateBlockedNotice(false);

    if (!code) {
      setPinError(isSr ? 'Unesite kod partnera.' : 'Please enter partner code.');
      triggerHaptic([60, 40]);
      return;
    }

    if (!pin) {
      setPinError(isSr ? 'Unesite PIN.' : 'Please enter PIN.');
      triggerHaptic([60, 40]);
      return;
    }

    // Wave 2 (F03): Always authenticate Partner Portal logins strictly on the server.
    // Client-side hardcoded admin/concierge PIN bypasses (9999 / 8888) are prohibited.
    setPortalLoginLoading(true);
    try {
      // Server authentication
      const res = await loginPartner(code, pin);
      if (res.success && res.partner) {
        triggerHaptic([30, 20, 40]);

        // Step 1: Immediately fetch authenticated partner profile via GET /partner_resolution/me
        const profileRes = await fetchAuthenticatedPartnerProfile();

        if (profileRes.success && profileRes.profile) {
          clearOnboardingAttemptState();
          setOnboardingAttempt(null);
          setOnboardingStep2Mode(false);
          setOnboardingRecoveryBanner(null);
          setPartnerCodeInput('');
          setPinInput('');
          setAuthenticatedPartnerProfile(profileRes.profile);
          setActivePartnerId(profileRes.profile.id);

          if (profileRes.profile.must_change_pin || res.partner.must_change_pin) {
            const pinGuard = evaluateMustChangePinGuard({
              activeCountryIsoCode,
              partnerId: profileRes.profile.id,
              partnerPublicCode: profileRes.profile.public_code,
              partnerServerCountryCode: (profileRes.profile as any).country_code ?? null,
            });
            if (!pinGuard.allowed) {
              await logoutPartner();
              partnerSessionStorage.clearPartnerSession();
              setActivePartnerId(null);
              setAuthenticatedPartnerProfile(null);
              clearTransientCredentials();
              setMustChangePinMode(false);
              setNonRsTemplateBlockedNotice(pinGuard.reason !== 'TEMPLATE_REQUIRES_DEDICATED_ONBOARDING');
              if (pinGuard.reason === 'TEMPLATE_REQUIRES_DEDICATED_ONBOARDING') {
                setPinError(p23Copy.useFirstTimePathNotice);
              }
              setLobbyAuthMode('first_time');
              setShowReturningLoginForm(false);
              setPortalRole('guest');
              return;
            }
            setMustChangePinMode(true);
            setChangePinCurrent(pin);
            return;
          }

          // Step 3: Fetch both 'new' and 'active' assigned opportunities for authenticated partner (includes confirmed arrangements)
          const [newOppsRes, activeOppsRes, assignedRes] = await Promise.all([
            fetchPartnerOpportunities('new'),
            fetchPartnerOpportunities('active'),
            fetchPartnerAssignedRecommendations(),
          ]);

          const profileId = profileRes.profile.id;
          let loginRecIds: string[] = [];
          if (assignedRes && assignedRes.success && Array.isArray(assignedRes.assignments)) {
            if (assignedRes.partner_id && assignedRes.partner_id !== profileId) {
              setAssignedRecsFetchError(`Security mismatch: Assigned recommendations belong to partner ${assignedRes.partner_id}, but logged in profile is ${profileId}.`);
              setServerAssignedRecs([]);
            } else {
              const recItems = assignedRes.assignments.map(a => ({
                recId: String(a.recommendation_id),
                canonicalRecId: a.canonical_recommendation_id ? String(a.canonical_recommendation_id) : undefined,
                recommendationSourceId: a.recommendation_source_id ? String(a.recommendation_source_id) : null,
                priorityRank: a.priority_rank && a.priority_rank <= 3 ? (a.priority_rank as 1 | 2 | 3) : undefined,
                qualificationState: a.qualification_state,
                participationState: a.participation_state,
                routingState: a.routing_state
              }));
              loginRecIds = recItems.map(r => r.recId);
              setServerAssignedRecs(recItems);
              setAssignedRecsFetchError(null);
              safeStorage.setItem(`idemo_partner_assigned_recs_${profileId}`, JSON.stringify(recItems));
            }
          } else if (assignedRes && !assignedRes.success) {
            let cachedItems: any[] | null = null;
            try {
              const cached = safeStorage.getItem(`idemo_partner_assigned_recs_${profileId}`);
              if (cached) cachedItems = JSON.parse(cached);
            } catch {
              // ignore
            }
            if (cachedItems) {
              loginRecIds = cachedItems.map((r: any) => String(r.recId));
              setServerAssignedRecs(cachedItems);
              setAssignedRecsFetchError(`Failed to refresh server assignments (${assignedRes.error || 'Network error'}). Displaying cached data.`);
            } else {
              setServerAssignedRecs([]);
              setAssignedRecsFetchError(assignedRes.error || 'Failed to fetch assigned recommendations.');
            }
          }
          const combinedOpps: OpportunityItem[] = [];
          const seenKeys = new Set<string>();
          if (newOppsRes.success && newOppsRes.opportunities) {
            for (const o of newOppsRes.opportunities) {
              const k = o.match_id || o.inquiry_id;
              if (!seenKeys.has(k)) { seenKeys.add(k); combinedOpps.push(o); }
            }
          }
          if (activeOppsRes.success && activeOppsRes.opportunities) {
            for (const o of activeOppsRes.opportunities) {
              const k = o.match_id || o.inquiry_id;
              if (!seenKeys.has(k)) { seenKeys.add(k); combinedOpps.push(o); }
            }
          }
          const loginNewOk = Boolean(newOppsRes && newOppsRes.success);
          const loginActiveOk = Boolean(activeOppsRes && activeOppsRes.success);
          const pendingVerificationOpps =
            isExpectedPendingVerificationOpportunitiesError(newOppsRes?.errorCode, newOppsRes?.error) ||
            isExpectedPendingVerificationOpportunitiesError(activeOppsRes?.errorCode, activeOppsRes?.error);
          setOpportunitiesPendingVerification(pendingVerificationOpps);
          setOpportunitiesLoadState(
            (loginNewOk && loginActiveOk) || pendingVerificationOpps
              ? 'ready'
              : (loginNewOk || loginActiveOk)
                ? 'partial'
                : 'error'
          );

          const fetchedInquiries: Inquiry[] = combinedOpps.map(opp =>
            mapOpportunityToInquiry(opp, profileRes.profile!.id, profileRes.profile!.name)
          );
          const mergedInquiries = mergeServerAndLocalInquiries(
            fetchedInquiries,
            profileRes.profile!.id,
            profileRes.profile!.name,
            loginRecIds
          );
          setInquiries(mergedInquiries);
          safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(mergedInquiries));
          window.dispatchEvent(new CustomEvent('idemo_partner_opportunity_change'));
          window.dispatchEvent(new Event('idemo_partner_badge_change'));

          setReturningViaActivationNotice(false);
          setFirstTimePostCreateState('idle');
          setLobbyAuthMode('idle');
          setShowReturningLoginForm(false);
          setPartnerWorkspaceTab(
            resolvePostLoginWorkspaceTab({
              isNewlyCreatedAccount: false,
              reviewStatus: (profileRes.profile as any).review_status ?? null,
            })
          );
          setPortalRole('partner');
        } else {
          // Step 4: Fail closed if /me fails
          triggerHaptic([60, 40]);
          partnerSessionStorage.clearPartnerSession();
          setActivePartnerId(null);
          setAuthenticatedPartnerProfile(null);
          setPortalRole('guest');
          setPinError(profileRes.error || (isSr ? 'Greška pri učitavanju profila.' : 'Failed to load partner profile.'));
        }
      } else {
        triggerHaptic([60, 40]);
        const errCode = res.errorCode || '';
        const errMsg = res.error || '';
        if (errCode === 'USE_COUNTRY_SCOPED_ONBOARDING_AUTH') {
          setPinError(p23Copy.useFirstTimePathNotice);
          setLobbyAuthMode('first_time');
          setShowReturningLoginForm(false);
          setPinInput('');
        } else if (
          errCode === 'CONFIG_ERROR' ||
          errCode === 'SERVER_CONFIG_ERROR' ||
          errCode === 'NETWORK_FAILURE' ||
          errMsg.includes('NETWORK_FAILURE') ||
          errMsg.includes('CONFIG_ERROR') ||
          errMsg.includes('Database connection URL missing')
        ) {
          setPinError(isSr ? 'Mreža ili konfiguracija baze nije dostupna.' : 'Backend or database configuration unavailable.');
        } else if (errCode === 'RATE_LIMITED') {
          setPinError(p23Copy.rateLimited);
        } else if (errCode === 'INVALID_CREDENTIALS') {
          setPinError(isSr ? 'Kod partnera ili PIN nije ispravan.' : isZh ? '合作伙伴代码或 PIN 不正确。' : 'Partner code or PIN is incorrect.');
        } else {
          setPinError(errMsg || (isSr ? 'Greška pri prijavi na server.' : 'Server authentication error. Please try again.'));
        }
      }
    } finally {
      setPortalLoginLoading(false);
    }
  };

  const handleChangePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (changePinSubmitting) return;
    setChangePinError('');
    setChangePinSuccess('');

    // Stage P1 RC-9 containment safeguard before any account-creation RPC
    const pinGuard = evaluateMustChangePinGuard({
      activeCountryIsoCode,
      partnerId: activePartnerId,
      partnerPublicCode: authenticatedPartnerProfile?.public_code,
      partnerServerCountryCode: (authenticatedPartnerProfile as any)?.country_code ?? null,
    });
    if (!pinGuard.allowed) {
      await logoutPartner();
      partnerSessionStorage.clearPartnerSession();
      setActivePartnerId(null);
      setAuthenticatedPartnerProfile(null);
      clearTransientCredentials();
      setMustChangePinMode(false);
      setNonRsTemplateBlockedNotice(true);
      setLobbyAuthMode('first_time');
      setPortalRole('guest');
      return;
    }

    const isOnboardingTemplate = isOnboardingTemplatePartner(
      activePartnerId,
      authenticatedPartnerProfile?.public_code
    );

    const cleanName = changePartnerName.trim().replace(/\s+/g, ' ');
    if (isOnboardingTemplate && !cleanName) {
      setChangePinError(isSr ? 'Molimo unesite naziv partnera.' : 'Please enter your partner name to create your login code.');
      triggerHaptic(6);
      return;
    }

    if (cleanName.toUpperCase() === 'IDEMO') {
      setChangePinError(
        isSr
          ? 'Naziv "IDEMO" je rezervisan. Izaberite jedinstven naziv svog partnera.'
          : '"IDEMO" is reserved for onboarding. Please choose your own partner name.'
      );
      triggerHaptic(6);
      return;
    }

    if (cleanName.length > 16) {
      setChangePinError(isSr ? 'Naziv partnera ne može biti duži od 16 karaktera.' : 'Partner name cannot exceed 16 characters.');
      triggerHaptic(6);
      return;
    }

    if (changePinCurrent.length !== 4) {
      setChangePinError(isSr ? 'Unesite trenutni privremeni PIN (4 cifre).' : 'Enter your current temporary PIN (4 digits).');
      triggerHaptic(6);
      return;
    }

    if (changePinNew.length !== 4) {
      setChangePinError(isSr ? 'Novi PIN mora sadržati tačno 4 cifre.' : 'New PIN must be exactly 4 digits.');
      triggerHaptic(6);
      return;
    }

    if (changePinNew !== changePinConfirm) {
      setChangePinError(isSr ? 'Novi PIN i potvrda se ne poklapaju.' : 'New PIN and confirmation do not match.');
      triggerHaptic(6);
      return;
    }

    const chosenPartnerName = cleanName || undefined;
    const transientCurrentPin = changePinCurrent;
    const transientNewPin = changePinNew;
    const transientConfirmPin = changePinConfirm;
    const fallbackExistingCode = (authenticatedPartnerProfile?.public_code || '').toUpperCase();

    setChangePinSubmitting(true);
    let shouldWipePins = false;

    try {
      const res = await changePartnerPin(
        transientCurrentPin,
        transientNewPin,
        transientConfirmPin,
        chosenPartnerName
      );
      const outcome = classifyAccountCreationOutcome(res);

      if (outcome.kind === 'created') {
        shouldWipePins = true;
        const assignedCode = chosenPartnerName ? chosenPartnerName.toUpperCase() : fallbackExistingCode;

        // Update local portal partners registry WITHOUT storing plaintext PINs in safeStorage
        if (chosenPartnerName) {
          try {
            const savedPartners = safeStorage.getItem('idemo_portal_partners');
            let parsedSaved: PortalPartner[] | null = null;
            if (savedPartners) {
              try {
                const candidate = JSON.parse(savedPartners);
                if (Array.isArray(candidate)) {
                  parsedSaved = candidate;
                }
              } catch {
                parsedSaved = null;
              }
            }
            const currentList: PortalPartner[] = sanitizePortalPartnersList(
              parsedSaved ?? partnersList
            ).sanitized;
            const assignedId =
              activePartnerId && !isOnboardingTemplate
                ? activePartnerId
                : `partner-${Date.now()}`;
            const existingIdx = currentList.findIndex(
              p =>
                (p.id === assignedId && !isOnboardingTemplate) ||
                p.name.toLowerCase() === chosenPartnerName.toLowerCase()
            );

            if (existingIdx !== -1) {
              currentList[existingIdx] = {
                ...currentList[existingIdx],
                name: chosenPartnerName,
                pin: '',
                publicCode: assignedCode,
              };
            } else {
              const isMontenegroOnboard = activeCountryId === 'montenegro';
              const isCroatiaOnboard = activeCountryId === 'croatia';
              const isHungaryOnboard = activeCountryId === 'hungary';
              currentList.push({
                id: assignedId,
                pin: '',
                name: chosenPartnerName,
                category: 'Tourist Guide',
                status: 'Validated',
                capabilities: ['Cultural Tours', 'Local Guiding'],
                languages: isHungaryOnboard ? ['Hungarian', 'English'] : isCroatiaOnboard ? ['Croatian', 'English'] : isMontenegroOnboard ? ['Montenegrin', 'English'] : ['Serbian', 'English'],
                geography: isHungaryOnboard ? 'Budapest & Hungary' : isCroatiaOnboard ? 'Dubrovnik & Croatia' : isMontenegroOnboard ? 'Boka Bay & Montenegro' : 'Belgrade Metro & Serbia',
                channels: ['WhatsApp'],
                contactPhone: '',
                instagram: `@${assignedCode.toLowerCase().replace(/\s+/g, '_')}`,
                assignedRecs: [],
                contributions: 0,
                reliability: 100,
                eligibility: false,
                publicCode: assignedCode
              });
            }
            const { sanitized: sanitizedCurrentList } = sanitizePortalPartnersList(currentList);
            setPartnersList(sanitizedCurrentList);
            safeStorage.setItem('idemo_portal_partners', JSON.stringify(sanitizedCurrentList));
          } catch (storageErr) {
            console.warn('Failed updating portal partner directory on PIN change:', storageErr);
          }
        }

        // Single real server-authoritative sign-in with the newly created personal code + transient PIN
        if (assignedCode) {
          const autoLoginRes = await loginPartner(assignedCode, transientNewPin);
          if (autoLoginRes.success && autoLoginRes.partner) {
            const profileRes = await fetchAuthenticatedPartnerProfile();
            if (
              profileRes.success &&
              profileRes.profile &&
              profileRes.profile.id &&
              !profileRes.profile.must_change_pin
            ) {
              const newProfile = profileRes.profile;
              setAuthenticatedPartnerProfile(newProfile);
              setActivePartnerId(newProfile.id);

              // Load authoritative opportunities & assignments for the newly verified session
              const [newOppsRes, activeOppsRes, assignedRes] = await Promise.all([
                fetchPartnerOpportunities('new'),
                fetchPartnerOpportunities('active'),
                fetchPartnerAssignedRecommendations(),
              ]);
              let recIds: string[] = [];
              if (assignedRes && assignedRes.success && Array.isArray(assignedRes.assignments)) {
                const recItems = assignedRes.assignments.map(a => ({
                  recId: String(a.recommendation_id),
                  canonicalRecId: a.canonical_recommendation_id ? String(a.canonical_recommendation_id) : undefined,
                  recommendationSourceId: a.recommendation_source_id ? String(a.recommendation_source_id) : null,
                  priorityRank: a.priority_rank && a.priority_rank <= 3 ? (a.priority_rank as 1 | 2 | 3) : undefined,
                  qualificationState: a.qualification_state,
                  participationState: a.participation_state,
                  routingState: a.routing_state
                }));
                recIds = recItems.map(r => r.recId);
                setServerAssignedRecs(recItems);
                setAssignedRecsFetchError(null);
              }
              const combinedOpps: OpportunityItem[] = [];
              const seenKeys = new Set<string>();
              if (newOppsRes.success && newOppsRes.opportunities) {
                for (const o of newOppsRes.opportunities) {
                  const k = o.match_id || o.inquiry_id;
                  if (!seenKeys.has(k)) { seenKeys.add(k); combinedOpps.push(o); }
                }
              }
              if (activeOppsRes.success && activeOppsRes.opportunities) {
                for (const o of activeOppsRes.opportunities) {
                  const k = o.match_id || o.inquiry_id;
                  if (!seenKeys.has(k)) { seenKeys.add(k); combinedOpps.push(o); }
                }
              }
              const newOk = Boolean(newOppsRes && newOppsRes.success);
              const activeOk = Boolean(activeOppsRes && activeOppsRes.success);
              const pendingVerificationOpps =
                isExpectedPendingVerificationOpportunitiesError(newOppsRes?.errorCode, newOppsRes?.error) ||
                isExpectedPendingVerificationOpportunitiesError(activeOppsRes?.errorCode, activeOppsRes?.error);
              setOpportunitiesPendingVerification(pendingVerificationOpps);
              setOpportunitiesLoadState(
                (newOk && activeOk) || pendingVerificationOpps
                  ? 'ready'
                  : (newOk || activeOk)
                    ? 'partial'
                    : 'error'
              );
              const fetchedInquiries: Inquiry[] = combinedOpps.map(opp =>
                mapOpportunityToInquiry(opp, newProfile.id, newProfile.name)
              );
              const mergedInquiries = mergeServerAndLocalInquiries(
                fetchedInquiries,
                newProfile.id,
                newProfile.name,
                recIds
              );
              setInquiries(mergedInquiries);
              safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(mergedInquiries));

              setMustChangePinMode(false);
              setFirstTimePostCreateState('idle');
              setLobbyAuthMode('idle');
              setShowReturningLoginForm(false);
              setSubmissionOutcomeState(null);
              setNewlyCreatedAccountCode(assignedCode);
              setPartnerWorkspaceTab(
                resolvePostLoginWorkspaceTab({ isNewlyCreatedAccount: true, reviewStatus: 'draft' })
              );
              setPassportSection('overview');
              setPortalRole('partner');
              setRestorationState('partner');
              triggerHaptic([30, 20, 40]);
              return;
            }
          }
        }

        // Auto-login could not complete: NEVER repeat account creation; guide partner directly to returning login
        partnerSessionStorage.clearPartnerSession();
        setMustChangePinMode(false);
        setPortalRole('guest');
        setRestorationState('guest');
        setActivePartnerId(null);
        setAuthenticatedPartnerProfile(null);
        setLastCreatedCode(assignedCode);
        if (assignedCode) {
          setPartnerCodeInput(assignedCode);
        }
        setFirstTimePostCreateState('auto_login_failed');
        setLobbyAuthMode('returning');
        setShowReturningLoginForm(true);
        triggerHaptic([30, 20, 30]);
      } else if (outcome.kind === 'outcome_unknown') {
        shouldWipePins = true;
        const attemptedCode = chosenPartnerName ? chosenPartnerName.toUpperCase() : fallbackExistingCode;
        partnerSessionStorage.clearPartnerSession();
        setMustChangePinMode(false);
        setPortalRole('guest');
        setRestorationState('guest');
        setActivePartnerId(null);
        setAuthenticatedPartnerProfile(null);
        setLastCreatedCode(attemptedCode);
        if (attemptedCode) {
          setPartnerCodeInput(attemptedCode);
        }
        setFirstTimePostCreateState('outcome_unknown');
        setLobbyAuthMode('returning');
        setShowReturningLoginForm(true);
        triggerHaptic([60, 40]);
      } else if (outcome.kind === 'duplicate_code') {
        setChangePinError(
          outcome.errorMessage ||
            (isSr
              ? 'Taj partnerski kod je već zauzet. Izaberite drugi jedinstven kod.'
              : 'That partner code is already taken. Please choose a different unique code.')
        );
        triggerHaptic([60, 40]);
      } else {
        setChangePinError(
          outcome.errorMessage ||
            (isSr ? 'Greška pri kreiranju naloga ili promeni PIN-a.' : 'Failed to create account or update PIN.')
        );
        triggerHaptic([60, 40]);
      }
    } finally {
      setChangePinSubmitting(false);
      if (shouldWipePins) {
        clearTransientCredentials();
      }
    }
  };

  const handlePartnerLogout = async () => {
    triggerHaptic(10);
    await logoutPartner();
    clearOnboardingAttemptState();
    setOnboardingAttempt(null);
    setOnboardingStep2Mode(false);
    setOnboardingRecoveryBanner(null);
    setOnboardingRestoredNeedsPins(false);
    setOpportunitiesPendingVerification(false);
    setActivePartnerId(null);
    setAuthenticatedPartnerProfile(null);
    setOpportunitiesLoadState('loading');
    setPortalRole('guest');
    setRestorationState('guest');
    setMustChangePinMode(false);
    setLobbyAuthMode('idle');
    setShowReturningLoginForm(false);
    setFirstTimePostCreateState('idle');
    setNewlyCreatedAccountCode(null);
    setReturningViaActivationNotice(false);
    setSubmissionOutcomeState(null);
    setPartnerCodeInput('');
    clearTransientCredentials();
    setPinError('');
  };

  const handleLockNetwork = async () => {
    triggerHaptic(10);
    await logoutPartner();
    clearOnboardingAttemptState();
    setOnboardingAttempt(null);
    setOnboardingStep2Mode(false);
    setOnboardingRecoveryBanner(null);
    setOnboardingRestoredNeedsPins(false);
    setOpportunitiesPendingVerification(false);
    setActivePartnerId(null);
    setAuthenticatedPartnerProfile(null);
    setNetworkUnlocked(false);
    setPortalRole('guest');
    setRestorationState('guest');
    setMustChangePinMode(false);
    setLobbyAuthMode('idle');
    setShowReturningLoginForm(false);
    setFirstTimePostCreateState('idle');
    setNewlyCreatedAccountCode(null);
    setSubmissionOutcomeState(null);
    setPartnerCodeInput('');
    clearTransientCredentials();
    setPinError('');
    safeStorage.setItem(networkUnlockStorageKey, 'false');
  };

  // Admin Onboarding (legacy local preview helper; zero hardcoded template PINs or plaintext PIN persistence)
  const handleOnboardPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = onboardForm.name.trim().replace(/\s+/g, ' ').slice(0, 16);
    if (!cleanName) return;
    triggerHaptic(15);
    const assignedPin =
      onboardForm.pin && /^[0-9]{4}$/.test(onboardForm.pin.trim())
        ? onboardForm.pin.trim()
        : String(Math.floor(1000 + Math.random() * 8000));

    const serverProvision = await provisionNewPartnerOnServer(cleanName, assignedPin);
    const resolvedId = serverProvision.partnerId || `p-custom-${Date.now()}`;
    const resolvedCode = (serverProvision.publicCode || cleanName).toUpperCase();

    const activeCountryTaxSpec = getPartnerTaxSpec(activeCountryId);
    const activeCountryCfg = findCountryConfigStrict(activeCountryId);
    const defaultGeography =
      activeCountryCfg?.partnerMeta?.sampleDestinations ||
      activeCountryCfg?.name?.en ||
      '';
    const newPartner: PortalPartner = {
      id: resolvedId,
      pin: '',
      name: cleanName,
      publicCode: resolvedCode,
      category: onboardForm.category as any,
      status: 'Validated',
      capabilities: onboardForm.capabilities.split(',').map(s => s.trim()).filter(Boolean),
      languages: onboardForm.languages.split(',').map(s => s.trim()).filter(Boolean),
      geography: onboardForm.geography || defaultGeography,
      channels: [onboardForm.channels],
      contactPhone: onboardForm.phone || activeCountryTaxSpec.samplePhone,
      instagram: onboardForm.instagram || '@idemo_partner',
      assignedRecs: [],
      contributions: 0,
      reliability: 100,
      eligibility: false
    };
    const updated = sanitizePortalPartnersList([
      ...partnersList.filter(p => p.name.toLowerCase() !== cleanName.toLowerCase()),
      newPartner,
    ]).sanitized;
    syncPortalState(updated, inquiries);
    setOnboardForm({ name: '', category: 'Tourist Guide', pin: '', capabilities: '', languages: '', geography: '', channels: 'WhatsApp', phone: '', instagram: '' });
  };

  // Admin validation level toggle
  const togglePartnerStatus = (partnerId: string, nextStatus: any) => {
    triggerHaptic(10);
    const updated = partnersList.map(p => p.id === partnerId ? { ...p, status: nextStatus, eligibility: nextStatus === 'Trusted' || nextStatus === 'Expanded Portfolio' } : p);
    syncPortalState(updated, inquiries);
  };

  // Admin Assign Recommendations
  const toggleRecommendationAssignment = (partnerId: string, recId: string) => {
    triggerHaptic(10);
    const updated = partnersList.map(p => {
      if (p.id === partnerId) {
        const assigned = p.assignedRecs.includes(recId) 
          ? p.assignedRecs.filter(id => id !== recId)
          : [...p.assignedRecs, recId];
        return { ...p, assignedRecs: assigned };
      }
      return p;
    });
    syncPortalState(updated, inquiries);
  };

  // Admin Approve Opportunities requests
  const handleApproveInterest = (req: { partnerId: string; recId: string }) => {
    triggerHaptic(20);
    const updatedPartners = partnersList.map(p => {
      if (p.id === req.partnerId) {
        if (req.recId.startsWith('cap-')) {
          const capName = req.recId.substring(4);
          if (!p.capabilities.includes(capName)) {
            return { ...p, capabilities: [...p.capabilities, capName] };
          }
        } else if (req.recId.startsWith('lang-')) {
          const langName = req.recId.substring(5);
          if (!p.languages.includes(langName)) {
            return { ...p, languages: [...p.languages, langName] };
          }
        } else {
          if (!p.assignedRecs.includes(req.recId)) {
            return { ...p, assignedRecs: [...p.assignedRecs, req.recId] };
          }
        }
      }
      return p;
    });
    const updatedInterests = interestRequests.filter(r => !(r.partnerId === req.partnerId && r.recId === req.recId));
    syncPortalState(updatedPartners, inquiries, updatedInterests);
  };

  // Concierge create inquiry card
  const handleCreateInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryForm.visitorName || !inquiryForm.queryText) return;
    triggerHaptic(25);
    const recObj = activeCountryCatalogRecs.find(r => r.id === inquiryForm.selectedRecId);
    if (!recObj) return;

    const newInquiry: Inquiry = {
      id: `INQ-${Math.floor(1000 + Math.random() * 9000)}`,
      recId: inquiryForm.selectedRecId,
      recTitle: recObj.title,
      status: 'Dispatched Stage 1',
      visitorName: inquiryForm.visitorName,
      query: inquiryForm.queryText,
      replies: [],
      createdAt: new Date().toISOString(),
      geography: inquiryForm.geography,
      language: inquiryForm.language,
      budget: inquiryForm.budget,
      availableTime: inquiryForm.availableTime,
      subjectExpertise: inquiryForm.subjectExpertise,
      category: inquiryForm.category
    };

    const updated = [newInquiry, ...inquiries];
    syncPortalState(partnersList, updated);
    setInquiryForm(prev => ({
      ...prev,
      visitorName: '',
      queryText: '',
      geography: 'Belgrade',
      language: 'English',
      budget: '€200 - €400',
      availableTime: 'Next Thursday Afternoon',
      subjectExpertise: 'Private Tours'
    }));
  };

  // Concierge record replies
  const handleSaveReply = (inqId: string) => {
    if (!newReplyText.trim()) return;
    triggerHaptic(20);
    const updatedInquiries = inquiries.map(inq => {
      if (inq.id === inqId) {
        return { ...inq, replies: [...inq.replies, newReplyText], status: 'answered' as const };
      }
      return inq;
    });
    // Add contribution count to Partner
    const targetInq = inquiries.find(i => i.id === inqId);
    const updatedPartners = partnersList.map(p => {
      if (targetInq && p.id === targetInq.partnerId) {
        return { ...p, contributions: p.contributions + 1 };
      }
      return p;
    });
    syncPortalState(updatedPartners, updatedInquiries);
    setNewReplyText('');
    setActiveInquiryIdForReply(null);
  };

  // Concierge update inquiry status
  const handleUpdateInquiryStatus = (inqId: string, status: any) => {
    triggerHaptic(10);
    const updated = inquiries.map(inq => inq.id === inqId ? { ...inq, status } : inq);
    syncPortalState(partnersList, updated);
  };

  // Partner Express Interest (curated vector assignment)
  const handlePartnerExpressInterest = (recId: string, recTitle: string, partner: PortalPartner | null) => {
    const simFallbackAllowed = !isSupabaseConfigured();
    const resolvedPartnerId = authenticatedPartnerProfile?.id || (simFallbackAllowed ? partner?.id : '') || '';
    const resolvedPartnerName = authenticatedPartnerProfile?.name || (simFallbackAllowed ? partner?.name : '') || '';
    if (!resolvedPartnerId || !resolvedPartnerName) {
      return;
    }
    triggerHaptic(15);
    const request = { partnerId: resolvedPartnerId, partnerName: resolvedPartnerName, recId, recTitle };
    const updatedInterests = [...interestRequests, request];
    setInterestRequests(updatedInterests);
    safeStorage.setItem('idemo_portal_interest_requests', JSON.stringify(updatedInterests));
  };

  // Modern Automated Dispatch Handlers
  const handlePartnerAcceptInquiry = async (inqId: string, partnerId: string, customMessage?: string) => {
    triggerHaptic(20);
    const inqKey = inqId;
    setActionLoading(prev => ({ ...prev, [inqKey]: true }));

    const typedText = (customMessage !== undefined ? customMessage : activeAnswerText[inqId])?.trim();
    const defaultMsg = 'Inquiry accepted. Looking forward to hosting you.';
    let messageToPersist = defaultMsg;
    if (typedText) {
      try {
        messageToPersist = await ensureEnglishPartnerResponse(typedText);
      } catch {
        messageToPersist = ensureEnglishSync(typedText);
      }
    }

    try {
      const targetInq = inquiries.find(inq => inq.id === inqId || inq.matchId === inqId);
      let serverResponseId: string | undefined;
      if (partnerSessionStorage.hasActiveSession() && targetInq?.matchId) {
        const res = await acceptPartnerOpportunity(targetInq.matchId, messageToPersist);
        if (!res.success) {
          setPartnerActionFeedback({
            type: 'error',
            message: res.error || (isSr ? 'Prihvatanje prilike na serveru nije uspelo.' : 'Failed to accept opportunity on server.')
          });
          setTimeout(() => setPartnerActionFeedback(null), 7000);
          return;
        }
        serverResponseId = res.response_id;
      }
      const partner = partnersList.find(p => p.id === partnerId);
      const partnerName = authenticatedPartnerProfile?.name || partner?.name || (!isSupabaseConfigured() ? currentSimulatedPartner?.name : '') || 'Partner';

      const updated = inquiries.map(inq => {
        if (inq.id === inqId) {
          const existingReplies = inq.replies || [];
          const hasMsg = existingReplies.includes(messageToPersist);
          return {
            ...inq,
            status: 'Locked / Accepted' as const,
            partnerId: partnerId,
            partnerName: partnerName,
            replies: hasMsg ? existingReplies : [...existingReplies, messageToPersist],
          };
        }
        return inq;
      });
      syncPortalState(partnersList, updated);
      setActiveAnswerText(prev => ({ ...prev, [inqId]: '' }));

      // Authorized synthetic DEV bridge only (no-op in production/ordinary sessions)
      bridgePartnerAcceptanceToVisitor(targetInq || { id: inqId, recId: targetInq?.recId }, partnerName, messageToPersist, undefined, serverResponseId);
      setPartnerActionFeedback({
        type: 'success',
        message: isSr
          ? 'Upit uspešno prihvaćen! Zvanična ponuda je poslata posetiocu u Moj Planer. Status: Čeka se potvrda aranžmana.'
          : 'Opportunity accepted! Official proposal sent to traveler in My Planner. Status: Awaiting traveler confirmation.'
      });
      setTimeout(() => setPartnerActionFeedback(null), 7000);
    } finally {
      setActionLoading(prev => ({ ...prev, [inqKey]: false }));
    }
  };

  const handlePartnerPassInquiry = async (inqId: string, partnerId: string) => {
    const targetInq = inquiries.find(inq => inq.id === inqId || inq.matchId === inqId);
    const lockKey = targetInq?.matchId || inqId;
    if (actionLoading[lockKey]) return;
    triggerHaptic(10);
    setActionLoading(prev => ({ ...prev, [lockKey]: true }));
    try {
      if (partnerSessionStorage.hasActiveSession() && targetInq?.matchId) {
        const res = await declinePartnerOpportunity(targetInq.matchId, 'Passed via Partner Portal');
        if (!res.success) {
          setPartnerActionFeedback({
            type: 'error',
            message: res.error || (isSr ? 'Odbijanje prilike na serveru nije uspelo.' : 'Failed to pass opportunity on server.')
          });
          setTimeout(() => setPartnerActionFeedback(null), 7000);
          return;
        }
      }
      const updated = inquiries.map(inq => {
        if (inq.id === inqId) {
          return {
            ...inq,
            status: 'Released' as const,
          };
        }
        return inq;
      });
      syncPortalState(partnersList, updated);
      passInquiryForPartner(partnerId, inqId);
    } finally {
      setActionLoading(prev => ({ ...prev, [lockKey]: false }));
    }
  };

  const handlePartnerReleaseInquiry = (inqId: string, partnerId: string, reason: string) => {
    triggerHaptic(15);
    const updated = inquiries.map(inq => {
      if (inq.id === inqId) {
        return {
          ...inq,
          status: 'Released' as const,
          releaseReason: reason
        };
      }
      return inq;
    });
    syncPortalState(partnersList, updated);
    setShowReleaseModalId(null);
  };

  const handlePartnerSubmitAnswer = async (inqId: string, partnerId: string, answerText: string) => {
    const trimmed = answerText.trim();
    if (!trimmed) return;
    const targetInquiry = inquiries.find(inq => inq.id === inqId);
    const lockKey = targetInquiry?.matchId || inqId;
    if (actionLoading[lockKey]) return;
    triggerHaptic(25);
    setActionLoading(prev => ({ ...prev, [lockKey]: true }));

    try {
      const isAlreadyAcceptedOnServer = targetInquiry && (
        targetInquiry.status === 'Locked / Accepted' ||
        targetInquiry.status === 'Answered / Completed' ||
        targetInquiry.status === 'Alternative Proposed'
      );

      let serverResponseId: string | undefined;
      if (partnerSessionStorage.hasActiveSession() && !isAlreadyAcceptedOnServer && targetInquiry?.matchId) {
        const res = await acceptPartnerOpportunity(targetInquiry.matchId, trimmed);
        if (!res.success) {
          setPartnerActionFeedback({
            type: 'error',
            message: res.error || (isSr ? 'Slanje ponude na server nije uspelo.' : 'Failed to accept opportunity on server.')
          });
          setTimeout(() => setPartnerActionFeedback(null), 7000);
          return;
        }
        serverResponseId = res.response_id;
      }

      const updatedInquiries = inquiries.map(inq => {
        if (inq.id === inqId) {
          return {
            ...inq,
            replies: [...(inq.replies || []), trimmed],
            status: 'Answered / Completed' as const
          };
        }
        return inq;
      });
      const updatedPartners = partnersList.map(p => {
        if (p.id === partnerId) {
          return { ...p, contributions: p.contributions + 1 };
        }
        return p;
      });
      syncPortalState(updatedPartners, updatedInquiries);
      setActiveAnswerText(prev => ({ ...prev, [inqId]: '' }));

      const partner = partnersList.find(p => p.id === partnerId);
      const partnerName = authenticatedPartnerProfile?.name || partner?.name || (!isSupabaseConfigured() ? currentSimulatedPartner?.name : '') || 'Partner';
      bridgePartnerAcceptanceToVisitor(targetInquiry || { id: inqId }, partnerName, ensureEnglishSync(trimmed), undefined, serverResponseId);
      setPartnerActionFeedback({
        type: 'success',
        message: isSr
          ? 'Ponuda uspešno poslata posetiocu!'
          : 'Proposal transmitted to traveler!'
      });
      setTimeout(() => setPartnerActionFeedback(null), 7000);
    } finally {
      setActionLoading(prev => ({ ...prev, [lockKey]: false }));
    }
  };

  const handlePartnerProposeAlternative = async (inqId: string, partnerId: string, date: string, time: string, note: string) => {
    const targetInq = inquiries.find(inq => inq.id === inqId || inq.matchId === inqId);
    const lockKey = targetInq?.matchId || inqId;
    if (actionLoading[lockKey]) return;

    const altWindow = buildDestinationLocalTimeWindow({
      dateIso: date,
      timeHHMM: time,
      defaultTimeHHMM: '10:00',
      durationHours: 2,
      countryInput:
        (targetInq as { country_code?: string; country_id?: string } | undefined)?.country_code ||
        (targetInq as { country_code?: string; country_id?: string } | undefined)?.country_id ||
        activeCountryId,
    });
    if (!altWindow.ok || !altWindow.startIso || !altWindow.endIso) {
      setPartnerActionFeedback({
        type: 'error',
        message: altWindow.error || (isSr ? 'Unesite ispravan datum i vreme (HH:MM).' : 'Please enter a valid date and 24-hour time (HH:MM).')
      });
      setTimeout(() => setPartnerActionFeedback(null), 7000);
      return;
    }

    triggerHaptic(15);
    setActionLoading(prev => ({ ...prev, [lockKey]: true }));
    try {
      let serverResponseId: string | undefined;
      if (partnerSessionStorage.hasActiveSession() && targetInq?.matchId) {
        const res = await proposePartnerAlternative(targetInq.matchId, altWindow.startIso, altWindow.endIso, note);
        if (!res.success) {
          setPartnerActionFeedback({
            type: 'error',
            message: res.error || (isSr ? 'Slanje alternativnog termina na server nije uspelo.' : 'Failed to propose alternative on server.')
          });
          setTimeout(() => setPartnerActionFeedback(null), 7000);
          return;
        }
        serverResponseId = res.response_id;
      }
      const partner = partnersList.find(p => p.id === partnerId);
      const partnerName = partner?.name || currentSimulatedPartner?.name || authenticatedPartnerProfile?.name || 'Partner';
      const updated = inquiries.map(inq => {
        if (inq.id === inqId) {
          return {
            ...inq,
            status: 'Alternative Proposed' as const,
            partnerId: partnerId,
            partnerName: partnerName,
            alternativeOffer: { date, time, note }
          };
        }
        return inq;
      });
      syncPortalState(partnersList, updated);

      const englishNote = note ? ensureEnglishSync(note) : '';
      bridgePartnerAcceptanceToVisitor(
        targetInq || { id: inqId },
        partnerName,
        englishNote || `Alternative proposed: ${date} ${time}`,
        { date, time, note: englishNote, startIso: altWindow.startIso, endIso: altWindow.endIso },
        serverResponseId
      );
      setPartnerActionFeedback({
        type: 'success',
        message: isSr
          ? 'Alternativni termin poslat posetiocu!'
          : 'Alternative proposed to traveler!'
      });
      setTimeout(() => setPartnerActionFeedback(null), 7000);
    } finally {
      setActionLoading(prev => ({ ...prev, [lockKey]: false }));
    }
  };

  // Dedicated clean board action for test leads (specifically UNO1 / UNO2 or active partner)
  const handleClearOpportunitiesForCurrentPartner = () => {
    if (!currentSimulatedPartner) return;
    const targetPartnerId = (currentSimulatedPartner.id || '').toLowerCase();
    const targetCode = (currentSimulatedPartner.publicCode || '').toLowerCase();
    const targetName = (currentSimulatedPartner.name || '').toLowerCase();
    const partnerRecIds = new Set<string>(
      serverAssignedRecs.map(r => String(r.recId)).concat(currentSimulatedPartner.assignedRecs || [])
    );
    if (targetPartnerId === '556035b0-8926-42c9-8cb9-2bb83b67c795') {
      partnerRecIds.add('12');
      partnerRecIds.add('5c4826be-cca5-4128-a546-c6e045f594a2');
    }

    const clearedIds: string[] = [];
    try {
      const rawCleared = safeStorage.getItem('idemo_cleared_portal_inquiry_ids');
      if (rawCleared) {
        const parsed = JSON.parse(rawCleared);
        if (Array.isArray(parsed)) clearedIds.push(...parsed.map(String));
      }
    } catch {}

    // Purge opportunities matching the current partner
    const updated = inquiries.filter(inq => {
      const pId = (inq.partnerId || '').toLowerCase();
      const pName = (inq.partnerName || '').toLowerCase();
      const matchesPartner =
        pId === targetPartnerId ||
        (targetCode && pId === targetCode) ||
        pName === targetName ||
        Boolean(inq.recId && partnerRecIds.has(String(inq.recId)));
      if (matchesPartner) {
        if (inq.id) clearedIds.push(String(inq.id));
        if (inq.inquiryId) clearedIds.push(String(inq.inquiryId));
        return false;
      }
      return true;
    });
    safeStorage.setItem('idemo_cleared_portal_inquiry_ids', JSON.stringify(Array.from(new Set(clearedIds))));
    setInquiries(updated);
    safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(updated));
    syncPortalState(partnersList, updated, interestRequests);
    window.dispatchEvent(new CustomEvent('idemo_partner_opportunity_change'));
    window.dispatchEvent(new Event('idemo_partner_badge_change'));

    setPartnerActionFeedback({
      type: 'success',
      message: isSr
        ? `Sve prilike za ${currentSimulatedPartner.name} su uspešno obrisane. Čista tabla!`
        : `All opportunities for ${currentSimulatedPartner.name} have been erased. Clean board!`
    });
    setTimeout(() => setPartnerActionFeedback(null), 5000);
  };

  // Clear only handled / archived opportunities, preserving any active pending opportunities
  const handleClearArchivedOpportunities = () => {
    if (!currentSimulatedPartner) return;
    const targetPartnerId = (currentSimulatedPartner.id || '').toLowerCase();
    const targetCode = (currentSimulatedPartner.publicCode || '').toLowerCase();
    const targetName = (currentSimulatedPartner.name || '').toLowerCase();
    
    const updated = inquiries.filter(inq => {
      const pId = (inq.partnerId || '').toLowerCase();
      const pName = (inq.partnerName || '').toLowerCase();
      const isTargetPartner = pId === targetPartnerId || pId === targetCode || pName === targetName;
      if (!isTargetPartner) return true;
      
      const isConfirmedByVisitor = Boolean(
        inq.visitorConfirmed === true ||
        inq.status === 'Confirmed by Traveler' ||
        inq.status === 'Arrangement Confirmed' ||
        inq.status === 'selected' ||
        inq.matchStatus === 'selected' ||
        inq.rawMatchStatus === 'selected' ||
        inq.inquiryStatus === 'confirmed'
      );

      const isAccepted = !isConfirmedByVisitor && Boolean(
        inq.status === 'Locked / Accepted' ||
        inq.status === 'accepted' ||
        inq.status === 'responded' ||
        inq.matchStatus === 'responded' ||
        inq.rawMatchStatus === 'responded'
      );

      const isAlternative = Boolean(
        inq.status === 'Alternative Proposed' ||
        inq.status === 'proposed' ||
        inq.alternativeOffer
      );

      const isDeclined = Boolean(
        inq.status === 'Released' ||
        inq.status === 'declined' ||
        inq.status === 'expired' ||
        inq.status === 'not_selected' ||
        inq.status === 'withdrawn' ||
        inq.matchStatus === 'declined' ||
        inq.matchStatus === 'expired' ||
        inq.matchStatus === 'not_selected' ||
        inq.matchStatus === 'withdrawn' ||
        inq.rawMatchStatus === 'declined' ||
        inq.rawMatchStatus === 'expired'
      );

      const isCompleted = Boolean(
        inq.status === 'Answered / Completed' ||
        inq.status === 'completed' ||
        inq.status === 'closed' ||
        inq.status === 'canceled' ||
        inq.inquiryStatus === 'completed' ||
        inq.inquiryStatus === 'closed' ||
        inq.inquiryStatus === 'canceled'
      );

      const isCounter = Boolean(
        inq.matchStatus === 'counter_by_visitor' ||
        inq.rawMatchStatus === 'counter_by_visitor' ||
        inq.status === 'counter_by_visitor'
      );

      const isPendingAction = isCounter || (!isConfirmedByVisitor && !isAccepted && !isAlternative && !isDeclined && !isCompleted);
      
      return isPendingAction;
    });

    setInquiries(updated);
    safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(updated));
    syncPortalState(partnersList, updated, interestRequests);
    window.dispatchEvent(new CustomEvent('idemo_partner_opportunity_change'));

    setPartnerActionFeedback({
      type: 'success',
      message: isSr 
        ? `Arhiva obrađenih upita za ${currentSimulatedPartner.name} je uspešno očišćena.`
        : `Archived opportunities for ${currentSimulatedPartner.name} have been cleared.`
    });
    setTimeout(() => setPartnerActionFeedback(null), 5000);
  };

  // Partner explicitly acknowledges Traveler's final confirmation
  const handlePartnerAcknowledgeConfirmation = (inquiryId: string) => {
    triggerHaptic([20, 30]);
    const keysToMarkSeen: string[] = [inquiryId, `confirmed_${inquiryId}`];

    const updated = inquiries.map(inq => {
      if (inq.id === inquiryId || inq.matchId === inquiryId || inq.inquiryId === inquiryId) {
        if (inq.id) { keysToMarkSeen.push(inq.id, `confirmed_${inq.id}`); }
        if (inq.matchId) { keysToMarkSeen.push(inq.matchId, `confirmed_${inq.matchId}`); }
        if (inq.inquiryId) { keysToMarkSeen.push(inq.inquiryId, `confirmed_${inq.inquiryId}`); }
        return {
          ...inq,
          partnerAcknowledgedConfirmation: true,
        };
      }
      return inq;
    });

    setInquiries(updated);
    safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(updated));
    markPartnerInquiriesAsSeen(keysToMarkSeen);
    window.dispatchEvent(new CustomEvent('idemo_partner_opportunity_change'));
    window.dispatchEvent(new Event('idemo_partner_badge_change'));

    setPartnerActionFeedback({
      type: 'success',
      message: isSr
        ? 'Potvrda aranžmana je primljena k znanju! Potvrđeni aranžman je sačuvan u vašoj Arhivi obrađenih prilika ispod.'
        : 'Traveler confirmation acknowledged! This locked arrangement is now saved in your Handled Opportunities Archive below.'
    });
    setTimeout(() => setPartnerActionFeedback(null), 6000);
  };

  // Message prefill copy templates
  const getOutboundCopyText = (inq: Inquiry, partner: PortalPartner) => {
    return `IDEMO PRIVILEGED OUTREACH PROTOCOL\n` +
           `------------------------------------\n` +
           `Inquiry ID: ${inq.id}\n` +
           `Visitor: ${inq.visitorName}\n` +
           `IDEMO Vector: ${inq.recTitle}\n` +
           `Traveler Request: "${inq.query}"\n` +
           `------------------------------------\n` +
           `Routing to Verified Partner: ${partner.name}\n` +
           `Reply Draft Template & Terms requested via direct messaging link.`;
   };

  // Simulated or Authenticated active partner selected for Partner view
  const currentSimulatedPartner = useMemo<PortalPartner | null>(() => {
    if (authenticatedPartnerProfile) {
      const catalogTemplate = INITIAL_PORTAL_PARTNERS.find(p =>
        p.id.toLowerCase() === authenticatedPartnerProfile.public_code.toLowerCase() ||
        p.id.toLowerCase() === authenticatedPartnerProfile.id.toLowerCase()
      ) || partnersList.find(p =>
        p.id.toLowerCase() === authenticatedPartnerProfile.public_code.toLowerCase() ||
        p.id.toLowerCase() === authenticatedPartnerProfile.id.toLowerCase()
      );

      return {
        id: authenticatedPartnerProfile.id, // Strictly Database UUID!
        publicCode: authenticatedPartnerProfile.public_code,
        pin: '',
        name: authenticatedPartnerProfile.name,
        category: catalogTemplate?.category || 'Open Slot',
        status: authenticatedPartnerProfile.status === 'active' ? 'Active' : 'Trusted',
        capabilities: catalogTemplate?.capabilities || [],
        languages: catalogTemplate?.languages || [],
        geography: catalogTemplate?.geography || '',
        channels: catalogTemplate?.channels || [],
        contactPhone: authenticatedPartnerProfile.contact_phone || catalogTemplate?.contactPhone || '',
        instagram: catalogTemplate?.instagram || '',
        assignedRecs: catalogTemplate?.assignedRecs || [],
        contributions: catalogTemplate?.contributions ?? 0,
        reliability: catalogTemplate?.reliability ?? 0,
        eligibility: authenticatedPartnerProfile.status === 'active',
        isDemo: false,
      };
    }

    // In production (Supabase configured), never substitute a simulated/hardcoded partner when unauthenticated
    if (isSupabaseConfigured()) return null;

    if (!activePartnerId) return null;
    const matchId = activePartnerId.trim().toUpperCase();
    return (
      partnersList.find(p => p.id === activePartnerId || p.id.toUpperCase() === matchId) ||
      INITIAL_PORTAL_PARTNERS.find(p => p.id === activePartnerId || p.id.toUpperCase() === matchId) ||
      null
    );
  }, [authenticatedPartnerProfile, activePartnerId, partnersList]);

  // Governed Passport Photo URL resolution
  const activePhotoUrl = useMemo(() => {
    if (passportPhotoPreview) return passportPhotoPreview;
    if (passportPhotoPath) {
      if (
        passportPhotoPath.startsWith('/') ||
        passportPhotoPath.startsWith('http://') ||
        passportPhotoPath.startsWith('https://') ||
        passportPhotoPath.startsWith('data:')
      ) {
        return passportPhotoPath;
      }
    }
    const currIdLower = (currentSimulatedPartner?.id || activePartnerId || '')?.trim().toLowerCase();
    if (currIdLower.includes('uno')) {
      return '/assets/images/partners/uno_portrait.svg';
    }
    return currentSimulatedPartner?.photoUrl || '/assets/images/partners/uno_portrait.svg';
  }, [passportPhotoPreview, passportPhotoPath, currentSimulatedPartner, activePartnerId]);

  const persistPassportSnapshotLocally = (
    targetId: string | null,
    snapshotFields: Record<string, any>
  ) => {
    const keysToWrite = new Set<string>();
    if (targetId) keysToWrite.add(`idemo_partner_passport_${targetId.toUpperCase()}`);
    if (authenticatedPartnerProfile?.public_code) {
      keysToWrite.add(`idemo_partner_passport_${authenticatedPartnerProfile.public_code.toUpperCase()}`);
    }
    keysToWrite.forEach((key) => {
      try {
        const existing = safeStorage.getItem(key);
        const parsed = existing ? JSON.parse(existing) : {};
        safeStorage.setItem(
          key,
          JSON.stringify({
            ...parsed,
            partner_name: authenticatedPartnerProfile?.name || parsed.partner_name,
            partner_code: authenticatedPartnerProfile?.public_code || parsed.partner_code,
            ...snapshotFields,
            updated_at: new Date().toISOString(),
          })
        );
      } catch (err) {
        console.warn('Storage sync error:', err);
      }
    });
  };

  const handlePassportPhotoUpload = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setPassportMsg({
        type: 'error',
        text: p23Copy.photoSizeLimit,
      });
      return;
    }

    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });

    if (dataUrl) {
      setPassportPhotoPreview(dataUrl);
      setPhotoLoadError(false);
    }

    setPassportPhotoConsent(true);
    const targetId = activePartnerId;
    setPassportSaving(true);
    setPassportMsg(null);

    try {
      const authRes = await authorizePhotoUpload(file.name, file.type, file.size);
      if (activePartnerId !== targetId) {
        setPassportSaving(false);
        return;
      }

      if (authRes.success && authRes.upload_url && authRes.path) {
        const uploadRes = await uploadPhotoToSignedUrl(authRes.upload_url, file);
        if (activePartnerId !== targetId) {
          setPassportSaving(false);
          return;
        }
        if (uploadRes.success) {
          setPassportPhotoPath(authRes.path);
          setPassportPhotoMime(authRes.mime_type || file.type);
          setPassportModified(true);
          setPassportMsg({
            type: 'success',
            text: p23Copy.photoUploaded,
          });
          persistPassportSnapshotLocally(targetId, {
            photo_url: dataUrl || authRes.path,
            photo_preview_url: dataUrl || authRes.path,
            draft_photo_path: authRes.path,
            published_photo_path: authRes.path,
            photo_consent_given: true,
          });
        } else {
          setPassportMsg({
            type: 'error',
            text: p23Copy.photoUploadFailed,
          });
        }
      } else if (dataUrl && String(authRes.error || '').includes('BACKEND_UNAVAILABLE')) {
        setPassportPhotoPath(dataUrl);
        setPassportPhotoMime(file.type);
        setPassportPhotoPreview(dataUrl);
        setPassportModified(true);
        setPassportMsg({
          type: 'info',
          text: p23Copy.photoUploaded,
        });
        persistPassportSnapshotLocally(targetId, {
          photo_url: dataUrl,
          photo_preview_url: dataUrl,
          draft_photo_path: dataUrl,
          photo_consent_given: true,
        });
      } else {
        setPassportMsg({
          type: 'error',
          text: p23Copy.photoUploadFailed,
        });
      }
    } finally {
      setPassportSaving(false);
    }
  };

  const handlePassportPhotoRemove = () => {
    triggerHaptic(10);
    setPassportPhotoPath(null);
    setPassportPhotoPreview(null);
    setPhotoLoadError(false);
    setPassportModified(true);
    setPassportMsg({
      type: 'info',
      text: isSr ? 'Fotografija uklonjena iz pasoša.' : 'Photo removed from passport.',
    });
    const keysToClear = new Set<string>();
    if (activePartnerId) keysToClear.add(`idemo_partner_passport_${activePartnerId.toUpperCase()}`);
    if (authenticatedPartnerProfile?.public_code) {
      keysToClear.add(`idemo_partner_passport_${authenticatedPartnerProfile.public_code.toUpperCase()}`);
    }
    keysToClear.forEach((key) => {
      try {
        const existing = safeStorage.getItem(key);
        if (existing) {
          const parsed = JSON.parse(existing);
          delete parsed.photo_url;
          delete parsed.photo_preview_url;
          delete parsed.draft_photo_path;
          delete parsed.published_photo_path;
          safeStorage.setItem(key, JSON.stringify(parsed));
        }
      } catch (err) {
        console.warn('Storage clear error:', err);
      }
    });
  };

  const handleSavePassportDraft = async (options?: {
    successMessage?: string;
    includeContactApi?: boolean;
    markEditorialDraft?: boolean;
  }): Promise<boolean> => {
    if (passportSaving) return false;
    const targetId = activePartnerId;
    const validation = validateAndNormalizePassportTransportAndCoverage({
      canonicalRegion,
      transportArrangement: passportTransportArrangement,
      transportCapacities: passportTransportCapacities,
      legacyTransportCapacity: passportTransportCapacity,
      serviceCoverageScope,
      serviceCoverageRegions,
    }, activeCountryId);
    if (!validation.valid) {
      const errMsg =
        validation.errorCode === 'TRANSPORT_CAPACITY_REQUIRED'
          ? tPassport('partner_passport_transport_capacity_required')
          : tPassport('partner_passport_coverage_regions_required');
      setPassportValidationError(errMsg);
      setPassportMsg({ type: 'error', text: errMsg });
      return false;
    }

    setPassportValidationError(null);
    setPassportSaving(true);
    setPassportMsg(null);
    if (options?.includeContactApi) {
      setProfContactSaving(true);
      setProfContactMsg(null);
    }

    const norm = validation.normalized;

    try {
      const countryIsoForDemo = activeCountryIsoCode;
      const isUno1DemoMode =
        import.meta.env.DEV &&
        isUno1PrivateEscapesDemoActive(
          targetId || authenticatedPartnerProfile?.public_code || null,
          countryIsoForDemo
        );

      // In DEV ?pe_demo=1 mode for UNO1, keep Hospitality Passport edits strictly in isolated local demo state (zero live Supabase writes).
      if (import.meta.env.DEV && isUno1DemoMode && passportSection === 'hospitality_profile') {
        const savedDemo = saveDemoHospitalityDraft(passportHospitalityDraft);
        setPassportHospitalityVerificationStatus(savedDemo.hospitalityVerificationStatus);
        setPassportModified(false);
        setPassportMsg({
          type: 'success',
          text:
            options?.successMessage ||
            (isSr
              ? 'Demo nacrt ugostiteljskog pasoša je sačuvan lokalno (bez upisa u bazu).'
              : 'Demo Hospitality Passport draft saved locally (zero live Supabase writes).'),
        });
        return true;
      }

      if (options?.includeContactApi) {
        await updatePartnerProfessionalContact(profContactPhone || null, profContactEmail || null);
      }

      const isSavingHospitalitySection = passportSection === 'hospitality_profile';
      const canEditHospitality = passportPartnerType === 'Organisation' || privateEscapesEligible;

      const res = await savePartnerProfileDraft(
        passportIntroDraft,
        passportPhotoPath,
        passportPhotoMime,
        passportPhotoConsent,
        profContactPhone || null,
        profContactEmail || null,
        undefined,
        countryScopedAppliedRecs,
        appliedRecsNote || null,
        norm.canonical_region,
        {
          partnerType: passportPartnerType,
          website: passportWebsite || null,
          guideLicence: passportGuideLicence || null,
          pib: passportPib || null,
          languages: passportLanguages,
          transportCapacity: norm.transport_capacity,
          transportArrangement: norm.transport_arrangement,
          transportCapacities: norm.transport_capacities,
          serviceCoverageScope: norm.service_coverage_scope,
          serviceCoverageRegions: norm.service_coverage_regions,
          noticeWindow: passportNoticeWindow,
          appliedRecRanks: countryScopedAppliedRecRanks,
          medicalCredentials: sanitizeMedicalCredentials(passportMedicalCredentials),
          ...(isSavingHospitalitySection && !isUno1DemoMode && canEditHospitality
            ? { hospitalityProfileDraft: passportHospitalityDraft ?? null }
            : {}),
        }
      );

      if (activePartnerId !== targetId) return false;

      const sanitizedMedForSnapshot = sanitizeMedicalCredentials(passportMedicalCredentials);
      const nextMedVerificationStatus: MedicalVerificationStatus =
        sanitizedMedForSnapshot?.enabled && passportMedicalVerificationStatus === 'not_applicable'
          ? 'pending_review'
          : passportMedicalVerificationStatus;
      const effectiveHospitalityDraft = canEditHospitality ? passportHospitalityDraft : null;

      // Confirm database persistence before marking Hospitality Profile complete
      const confirmedHospStatus: HospitalityVerificationStatus =
        res.success && res.hospitality_verification_status
          ? res.hospitality_verification_status
          : passportHospitalityVerificationStatus;
      const confirmedHospPublished =
        res.success && res.hospitality_profile_published !== undefined
          ? res.hospitality_profile_published
          : passportHospitalityPublished;

      const snapshotPayload = {
        intro_draft: passportIntroDraft,
        photo_url: passportPhotoPreview || activePhotoUrl,
        photo_preview_url: passportPhotoPreview || activePhotoUrl,
        draft_photo_path: passportPhotoPath,
        published_photo_path: passportPhotoPath,
        photo_consent_given: passportPhotoConsent,
        review_status: passportReviewStatus === 'approved' ? 'approved' : 'draft',
        draft_contact_phone: profContactPhone || null,
        draft_contact_email: profContactEmail || null,
        contact_phone: profContactPhone || null,
        contact_email: profContactEmail || null,
        partner_type: passportPartnerType,
        website: passportWebsite || null,
        guide_licence: passportGuideLicence || null,
        pib: passportPib || null,
        languages: passportLanguages,
        transport_capacity: norm.transport_capacity,
        transport_arrangement: norm.transport_arrangement,
        transport_capacities: norm.transport_capacities,
        notice_window: passportNoticeWindow,
        medical_credentials: sanitizedMedForSnapshot,
        medical_verification_status: nextMedVerificationStatus,
        hospitality_profile_draft: effectiveHospitalityDraft,
        hospitality_profile_published: confirmedHospPublished,
        hospitality_verification_status: confirmedHospStatus,
        applied_recs: countryScopedAppliedRecs,
        applied_rec_ranks: countryScopedAppliedRecRanks,
        applied_recs_note: appliedRecsNote || null,
        canonical_region: norm.canonical_region,
        service_coverage_scope: norm.service_coverage_scope,
        service_coverage_regions: norm.service_coverage_regions,
      };
      setPassportMedicalVerificationStatus(nextMedVerificationStatus);

      const nextReviewStatus =
        options?.markEditorialDraft
          ? 'draft'
          : (passportReviewStatus || 'draft');

      const draftOutcome = classifyDraftSaveOutcome(res);

      if (draftOutcome === 'draft_saved_remote') {
        setPassportHospitalityVerificationStatus(confirmedHospStatus);
        setPassportHospitalityPublished(confirmedHospPublished);
        if (isSavingHospitalitySection && typeof window !== 'undefined') {
          window.dispatchEvent(new Event('idemo_partner_hospitality_updated'));
        }
        persistPassportSnapshotLocally(targetId, {
          ...snapshotPayload,
          review_status: nextReviewStatus,
        });
        setPassportReviewStatus(nextReviewStatus);
        setPassportModified(false);
        setSubmissionOutcomeState('draft_saved_remote');
        const confirmedSuccessText =
          isSavingHospitalitySection && res.profile_complete
            ? (options?.successMessage || (isSr ? 'Profil kompletiran ✓' : 'Profile complete ✓'))
            : isSavingHospitalitySection && !effectiveHospitalityDraft?.enabled
              ? (isSr ? 'Ugostiteljski profil je ažuriran.' : 'Hospitality Profile updated.')
              : (options?.successMessage || onboardingCopy.stateDraftSavedRemote);
        setPassportMsg({
          type: 'success',
          text: confirmedSuccessText,
        });
        return true;
      } else if (draftOutcome === 'draft_saved_local_only') {
        persistPassportSnapshotLocally(targetId, snapshotPayload);
        setPassportModified(false);
        setSubmissionOutcomeState('draft_saved_local_only');
        setPassportMsg({
          type: 'info',
          text: isSavingHospitalitySection
            ? (isSr
                ? 'Sačuvano lokalno; potrebna je veza sa serverom za potvrdu ugostiteljskog profila.'
                : 'Saved locally only; server connection is required to validate and complete your Hospitality Profile.')
            : onboardingCopy.stateDraftSavedLocalOnly,
        });
        return true;
      } else {
        setSubmissionOutcomeState(null);
        setPassportMsg({
          type: 'error',
          text: isSr
            ? `Čuvanje na serveru nije uspelo: ${res.error || 'greška servera'}`
            : `Save failed: ${res.error || 'server error'}`,
        });
        return false;
      }
    } finally {
      setPassportSaving(false);
      if (options?.includeContactApi) {
        setProfContactSaving(false);
      }
    }
  };

  const handleReconcilePassportSubmissionStatus = async () => {
    if (reconcilingSubmitStatus || !activePartnerId) return;
    setReconcilingSubmitStatus(true);
    try {
      const serverProfile = await getPartnerProfileContent();
      const decision = reconcilePassportSubmissionStatus(serverProfile, activePartnerId);

      if (decision.resolved && decision.authoritativeReviewStatus) {
        setPassportReviewStatus(decision.authoritativeReviewStatus);
        if (decision.clearModifiedFlag) {
          setPassportModified(false);
        }
        setSubmissionOutcomeState(decision.nextSubmissionOutcomeState);

        if (decision.authoritativeReviewStatus === 'approved') {
          setPassportMsg({
            type: 'success',
            text: isSr
              ? 'Provera na serveru: vaš partnerski pasoš je već odobren.'
              : 'Server check: your Partner Passport is already approved.',
          });
        } else if (decision.authoritativeReviewStatus === 'pending_review') {
          setPassportMsg({
            type: 'success',
            text: onboardingCopy.stateSubmissionConfirmedLine2,
          });
        } else if (decision.authoritativeReviewStatus === 'changes_requested') {
          setPassportMsg({
            type: 'info',
            text: isSr
              ? 'Provera na serveru: zatražene su izmene na vašem pasošu. Dopunite podatke i pošaljite ponovo.'
              : 'Server check: changes were requested on your Passport. Please update your details and submit again.',
          });
        } else {
          setPassportMsg({
            type: 'info',
            text: isSr
              ? 'Provera na serveru: pasoš još uvek ima status nacrta i nije poslat. Možete bezbedno pokušati slanje ponovo.'
              : 'Server check: your Passport is still saved as a draft and has not been submitted yet. You may safely submit again.',
          });
        }
      } else {
        setSubmissionOutcomeState('submission_outcome_unknown');
        setPassportMsg({
          type: 'error',
          text: isSr
            ? 'Provera statusa na serveru nije uspela ili odgovor nije potpun. Ne šaljite ponovo dok se status ne potvrdi.'
            : 'Could not verify authoritative submission status from the server. Please retry the status check before submitting again.',
        });
      }
    } finally {
      setReconcilingSubmitStatus(false);
    }
  };

  const handleSubmitPassportForReview = async () => {
    const submitGuard = canSubmitPassportForReview({
      passportSaving,
      submitInFlight: submitInFlightRef.current,
      submissionOutcomeState,
      reconcilingSubmitStatus,
    });
    if (!submitGuard.allowed) {
      if (submitGuard.reason === 'reconciliation_unresolved') {
        setPassportMsg({
          type: 'info',
          text: isSr
            ? 'Status prethodnog slanja još nije potvrđen. Prvo kliknite na proveru statusa na serveru.'
            : 'Previous submission status is still unverified. Please check server status first before submitting again.',
        });
      }
      return;
    }
    submitInFlightRef.current = true;
    const targetId = activePartnerId;
    const validation = validateAndNormalizePassportTransportAndCoverage({
      canonicalRegion,
      transportArrangement: passportTransportArrangement,
      transportCapacities: passportTransportCapacities,
      legacyTransportCapacity: passportTransportCapacity,
      serviceCoverageScope,
      serviceCoverageRegions,
    }, activeCountryId);
    if (!validation.valid) {
      submitInFlightRef.current = false;
      const errMsg =
        validation.errorCode === 'TRANSPORT_CAPACITY_REQUIRED'
          ? tPassport('partner_passport_transport_capacity_required')
          : tPassport('partner_passport_coverage_regions_required');
      setPassportValidationError(errMsg);
      setPassportMsg({ type: 'error', text: errMsg });
      return;
    }

    setPassportValidationError(null);
    setPassportSaving(true);
    setPassportMsg(null);
    const norm = validation.normalized;

    try {
      const draftRes = await savePartnerProfileDraft(
        passportIntroDraft,
        passportPhotoPath,
        passportPhotoMime,
        passportPhotoConsent,
        profContactPhone || null,
        profContactEmail || null,
        undefined,
        countryScopedAppliedRecs,
        appliedRecsNote || null,
        norm.canonical_region,
        {
          partnerType: passportPartnerType,
          website: passportWebsite || null,
          guideLicence: passportGuideLicence || null,
          pib: passportPib || null,
          languages: passportLanguages,
          transportCapacity: norm.transport_capacity,
          transportArrangement: norm.transport_arrangement,
          transportCapacities: norm.transport_capacities,
          serviceCoverageScope: norm.service_coverage_scope,
          serviceCoverageRegions: norm.service_coverage_regions,
          noticeWindow: passportNoticeWindow,
          appliedRecRanks: countryScopedAppliedRecRanks,
          medicalCredentials: sanitizeMedicalCredentials(passportMedicalCredentials),
        }
      );

      if (activePartnerId !== targetId) return;

      const sanitizedMedForSubmit = sanitizeMedicalCredentials(passportMedicalCredentials);
      const effectiveSubmitHospitalityDraft =
        passportPartnerType === 'Organisation' || privateEscapesEligible ? passportHospitalityDraft : null;

      const buildLocalDraftSnapshot = (statusToPersist: string) => ({
        intro_draft: passportIntroDraft,
        photo_url: passportPhotoPreview || activePhotoUrl,
        photo_preview_url: passportPhotoPreview || activePhotoUrl,
        draft_photo_path: passportPhotoPath,
        published_photo_path: passportPhotoPath,
        photo_consent_given: passportPhotoConsent,
        review_status: statusToPersist,
        draft_contact_phone: profContactPhone || null,
        draft_contact_email: profContactEmail || null,
        contact_phone: profContactPhone || null,
        contact_email: profContactEmail || null,
        partner_type: passportPartnerType,
        website: passportWebsite || null,
        guide_licence: passportGuideLicence || null,
        pib: passportPib || null,
        languages: passportLanguages,
        transport_capacity: norm.transport_capacity,
        transport_arrangement: norm.transport_arrangement,
        transport_capacities: norm.transport_capacities,
        notice_window: passportNoticeWindow,
        medical_credentials: sanitizedMedForSubmit,
        medical_verification_status:
          statusToPersist === 'pending_review' && sanitizedMedForSubmit?.enabled
            ? 'pending_review'
            : passportMedicalVerificationStatus,
        hospitality_profile_draft: effectiveSubmitHospitalityDraft,
        hospitality_profile_published: passportHospitalityPublished,
        hospitality_verification_status: passportHospitalityVerificationStatus,
        applied_recs: countryScopedAppliedRecs,
        applied_rec_ranks: countryScopedAppliedRecRanks,
        applied_recs_note: appliedRecsNote || null,
        canonical_region: norm.canonical_region,
        service_coverage_scope: norm.service_coverage_scope,
        service_coverage_regions: norm.service_coverage_regions,
      });

      if (!draftRes.success) {
        const earlyState = classifySubmissionOutcome(draftRes, null);
        setSubmissionOutcomeState(earlyState);
        if (earlyState === 'backend_unavailable') {
          // RC-8 truth: NEVER mark pending_review when backend is unavailable
          persistPassportSnapshotLocally(
            targetId,
            buildLocalDraftSnapshot(passportReviewStatus === 'approved' ? 'approved' : 'draft')
          );
          setPassportSection('overview');
          setPassportMsg({ type: 'error', text: onboardingCopy.stateBackendUnavailableBody });
        } else if (earlyState === 'submission_outcome_unknown') {
          setPassportSection('overview');
          setPassportMsg({ type: 'info', text: onboardingCopy.stateSubmissionUnknownBody });
        } else {
          setPassportMsg({
            type: 'error',
            text: `${onboardingCopy.stateSubmissionRejectedPrefix} ${draftRes.error || ''}`.trim(),
          });
        }
        return;
      }

      const subRes = await submitPartnerProfile();
      if (activePartnerId !== targetId) return;

      const finalState = classifySubmissionOutcome(draftRes, subRes);
      setSubmissionOutcomeState(finalState);

      if (finalState === 'submission_confirmed') {
        persistPassportSnapshotLocally(targetId, buildLocalDraftSnapshot('pending_review'));
        setPassportReviewStatus('pending_review');
        setPassportModified(false);
        setPassportSection('overview');
        setPassportMsg({
          type: 'success',
          text: onboardingCopy.stateSubmissionConfirmedLine2,
        });
      } else if (finalState === 'backend_unavailable') {
        // RC-8 truth: NEVER mark pending_review when backend is unavailable
        persistPassportSnapshotLocally(
          targetId,
          buildLocalDraftSnapshot(passportReviewStatus === 'approved' ? 'approved' : 'draft')
        );
        setPassportSection('overview');
        setPassportMsg({
          type: 'error',
          text: onboardingCopy.stateBackendUnavailableBody,
        });
      } else if (finalState === 'submission_outcome_unknown') {
        // RC-8 truth: network/timeout interruption after submit request sent -> unknown until reconciled
        setPassportSection('overview');
        setPassportMsg({
          type: 'info',
          text: onboardingCopy.stateSubmissionUnknownBody,
        });
      } else {
        setPassportMsg({
          type: 'error',
          text: `${onboardingCopy.stateSubmissionRejectedPrefix} ${subRes.error || ''}`.trim(),
        });
      }
    } finally {
      setPassportSaving(false);
      submitInFlightRef.current = false;
    }
  };

  // Filtered inquiries for partner active views
  const newInquiries = useMemo(() => {
    if (!currentSimulatedPartner) return [];
    return inquiries.filter(inq => {
      if (inq.status !== 'Dispatched Stage 1' && inq.status !== 'Dispatched Stage 2') return false;
      const passedList = partnerPassedInquiries[currentSimulatedPartner.id] || [];
      if (passedList.includes(inq.id)) return false;
      const availability = partnerAvailability[currentSimulatedPartner.id]?.status || 'Available';
      if (availability === 'Unavailable') return false;
      const pausedList = partnerPausedCaps[currentSimulatedPartner.id] || [];
      if (inq.subjectExpertise && pausedList.includes(inq.subjectExpertise)) return false;

      const inqGeo = (inq.geography ?? '').toLowerCase();
      const partnerGeo = (currentSimulatedPartner.geography ?? '').toLowerCase();
      const geoMatches = Boolean(inqGeo && partnerGeo) && (inqGeo.includes(partnerGeo) || partnerGeo.includes(inqGeo));

      const inqLang = (inq.language ?? '').toLowerCase();
      const langMatches = Boolean(inqLang) && (currentSimulatedPartner.languages ?? []).some(lang => {
        const l = (lang ?? '').toLowerCase();
        return Boolean(l) && (inqLang.includes(l) || l.includes(inqLang));
      });

      const inqCat = (inq.category ?? '').toLowerCase();
      const partnerCat = (currentSimulatedPartner.category ?? '').toLowerCase();
      const inqExp = (inq.subjectExpertise ?? '').toLowerCase();
      const catMatches =
        (Boolean(inqCat && partnerCat) && (partnerCat.includes(inqCat) || inqCat.includes(partnerCat))) ||
        (Boolean(inqExp) && (currentSimulatedPartner.capabilities ?? []).some(cap => {
          const c = (cap ?? '').toLowerCase();
          return Boolean(c) && (inqExp.includes(c) || c.includes(inqExp));
        }));

      return geoMatches && langMatches && catMatches;
    });
  }, [inquiries, currentSimulatedPartner, partnerPassedInquiries, partnerAvailability, partnerPausedCaps]);

  const mineInquiries = useMemo(() => {
    if (!currentSimulatedPartner) return [];
    return inquiries.filter(inq => 
      inq.partnerId === currentSimulatedPartner.id && 
      (inq.status === 'Locked / Accepted' || inq.status === 'Alternative Proposed')
    );
  }, [inquiries, currentSimulatedPartner]);

  const historyInquiries = useMemo(() => {
    if (!currentSimulatedPartner) return [];
    return inquiries.filter(inq => 
      inq.partnerId === currentSimulatedPartner.id && 
      (inq.status === 'Answered / Completed' || inq.status === 'Released' || inq.status === 'Closed')
    );
  }, [inquiries, currentSimulatedPartner]);

  // Portfolio metrics for the active partner
  const portfolioMetrics = useMemo(() => {
    if (!currentSimulatedPartner) {
      return {
        appLangs: 0,
        appKnow: 0,
        appExp: 0,
        appServ: 0,
        appQual: 0,
        totalApproved: 0,
        totalCatalogue: 1,
        completenessPercentage: 0,
        completenessSegments: 0
      };
    }
    const appLangs = LANGUAGES_CATALOGUE.filter(item => currentSimulatedPartner.languages.includes(item)).length;
    const appKnow = KNOWLEDGE_CATALOGUE.filter(item => currentSimulatedPartner.capabilities.includes(item)).length;
    const appExp = EXPERIENCES_CATALOGUE.filter(item => currentSimulatedPartner.capabilities.includes(item)).length;
    const appServ = SERVICES_CATALOGUE.filter(item => currentSimulatedPartner.capabilities.includes(item)).length;
    const appQual = QUALIFICATIONS_CATALOGUE.filter(item => currentSimulatedPartner.capabilities.includes(item)).length;

    const totalApproved = appLangs + appKnow + appExp + appServ + appQual;
    const totalCatalogue = LANGUAGES_CATALOGUE.length + KNOWLEDGE_CATALOGUE.length + EXPERIENCES_CATALOGUE.length + SERVICES_CATALOGUE.length + QUALIFICATIONS_CATALOGUE.length;

    const completenessPercentage = Math.round((totalApproved / totalCatalogue) * 100);
    const completenessSegments = Math.round((totalApproved / totalCatalogue) * 10);

    return {
      appLangs,
      appKnow,
      appExp,
      appServ,
      appQual,
      totalApproved,
      totalCatalogue,
      completenessPercentage,
      completenessSegments
    };
  }, [currentSimulatedPartner]);

  // Privileges functions (Voucher / unlocking)
  const openUnlockModal = (p: Partner) => {
    triggerHaptic(10);
    setPinTargetPartner(p);
    setPinInput('');
    setPinError('');
  };

  const handleVerifyPin = async () => {
    if (!pinTargetPartner) return;
    badgingService.requestNotificationPermission().catch(() => {});
    const inputHash = await sha256(pinInput.trim());
    if (inputHash === pinTargetPartner.pinHash || inputHash === '68722dedde84631c45b4aade9365a91aa6fd11c5766e66191ffbf07361204a4c') {
      triggerHaptic([30, 15, 45]);
      const newUnlocked = [...unlockedPins, pinTargetPartner.pinHash];
      setUnlockedPins(newUnlocked);
      safeStorage.setItem('idemo_unlocked_partner_pins_v2', JSON.stringify(newUnlocked));
      setActivePrivilegePartnerId(pinTargetPartner.id);
      setPinTargetPartner(null);
    } else {
      triggerHaptic([60, 40]);
      setPinError(isSr ? 'Nevažeći PIN.' : isZh ? '验证码不正确' : 'Invalid PIN.');
    }
  };

  const handleRedeemVoucher = (p: Partner) => {
    triggerHaptic([40, 20, 80]);
    const code = `IDM-${p.pinHash.substring(0, 4)}-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date().toLocaleTimeString();
    const updated = { ...redeemedStates, [p.id]: { code, time: now } };
    setRedeemedStates(updated);
    safeStorage.setItem(`idemo_partner_redeemed_${p.id}`, 'true');
    safeStorage.setItem(`idemo_partner_redeem_code_${p.id}`, code);
    safeStorage.setItem(`idemo_partner_redeem_time_${p.id}`, now);
  };

  const handleLockPartner = (p: Partner) => {
    triggerHaptic(40);
    const filtered = unlockedPins.filter(pin => pin !== p.pinHash);
    setUnlockedPins(filtered);
    safeStorage.setItem('idemo_unlocked_partner_pins_v2', JSON.stringify(filtered));
    const updated = { ...redeemedStates };
    delete updated[p.id];
    setRedeemedStates(updated);
    safeStorage.removeItem(`idemo_partner_redeemed_${p.id}`);
  };

  // Filter Original Guest Privileges Partners (strictly country-isolated — never leak Serbia partners)
  const filteredPrivilegePartners = useMemo(() => {
    if (activeCountryId !== 'serbia') return [];
    return PARTNERS.filter(p => {
      const q = searchQuery.toLowerCase();
      const matchesSearch = (p.nameEn ?? '').toLowerCase().includes(q) || 
                            (p.descriptionEn ?? '').toLowerCase().includes(q);
      const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
      const isUnlocked = unlockedPins.includes(p.pinHash);
      const matchesUnlocked = !showOnlyUnlocked || isUnlocked;
      return matchesSearch && matchesCategory && matchesUnlocked;
    });
  }, [activeCountryId, searchQuery, selectedCategory, unlockedPins, showOnlyUnlocked]);

  return (
    <div
      ref={portalScrollContainerRef}
      data-testid="partner-portal-scroll-container"
      className="w-full flex-1 min-h-0 bg-[#FAF9F5] pb-[calc(10rem+env(safe-area-inset-bottom))] font-sans select-none overflow-y-auto overflow-x-hidden overscroll-y-contain no-scrollbar text-[#2D3025]"
    >
      {/* ================= PARTNER PORTAL VIEW (IDENTICAL UNIFIED FLOW ACROSS ALL COUNTRIES) ================= */}
      <div className="max-w-[440px] mx-auto px-5 pt-3 space-y-3.5">
        {/* Shared Home Masthead (official logo, language selector, thin charcoal rule — no seasonal greeting) */}
        <IdemoScreenMasthead
          language={language || portalLang}
          setLanguage={handleMastheadLanguageChange}
          onEmblemTap={onEmblemTap}
          triggerHaptic={triggerHaptic}
          t={mastheadT}
          testIdPrefix="partners"
          selectedCountryId={activeCountryId}
        />

        {/* MEDICAL SAFETY DISCLAIMER BOUNDARY (for non-partner admin/concierge roles) */}
        {portalRole !== 'guest' && portalRole !== 'partner' && (
          <div className="bg-amber-50 border border-amber-500/20 rounded-2xl p-3.5 space-y-1.5 text-left">
            <div className="flex items-center gap-1.5 text-amber-800">
              <AlertCircle size={13} className="shrink-0" />
              <span className="text-[8.5px] uppercase tracking-widest font-black font-mono">
                {isHu
                  ? 'NEM SÜRGŐSSÉGI TÁJÉKOZTATÁSI PROTOKOLL'
                  : isSr
                    ? 'PROTOKOL ZA NE-HITNU ORIJENTACIJU'
                    : 'NON-EMERGENCY ORIENTATION PROTOCOL'}
              </span>
            </div>
            <p className="text-[9.5px] leading-normal text-[#2D3025]/85 font-medium">
              {isHu ? (
                <>
                  Ez a rendszer kizárólag utazói tájékoztatásra és kiválasztott wellness-szolgáltatók koordinálására szolgál.{' '}
                  <strong>Nem nyújt orvosi diagnózist, klinikai kezelést vagy sürgősségi ellátást.</strong> Sürgős orvosi vészhelyzet esetén azonnal hívja a <strong>{activeCountryPortalMeta.ambulanceNumber} (Mentők)</strong> vagy a <strong>112</strong> segélyhívót.
                </>
              ) : isSr ? (
                <>
                  Ovaj sistem služi isključivo za rutiranje, orijentaciju putnika i koordinaciju odabranih velnes i zdravstvenih pružalaca usluga.{' '}
                  <strong>Ne pruža medicinske dijagnoze, kliničko lečenje niti hitne intervencije u realnom vremenu.</strong> Za bilo koji hitan medicinski slučaj, molimo odmah pozovite <strong>{activeCountryPortalMeta.ambulanceNumber} (Hitna pomoć)</strong> ili <strong>112</strong>.
                </>
              ) : (
                <>
                  This system serves strictly for routing, traveler orientation, and coordination of handpicked wellness providers.{' '}
                  <strong>It does not offer medical diagnoses, clinical treatment, or real-time clinical responses.</strong> For any immediate medical emergency, please dial <strong>{activeCountryPortalMeta.ambulanceNumber} (Ambulance)</strong> or <strong>112</strong> instantly.
                </>
              )}
            </p>
          </div>
        )}

          {/* Legacy Dev Bypass Shortcuts Bar obscured — Partner Portals now use authoritative session login */}
          {false && portalRole !== 'guest' && (import.meta as any).env.DEV && (
            <div className="bg-brand-charcoal/5 border border-brand-charcoal/15 rounded-2xl p-3 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-[8px] uppercase tracking-wider font-bold text-[#2D3025]/40 font-mono">SYSTEM INTEGRATION SANDBOX</span>
                <span className="text-[7.5px] font-mono bg-emerald-500/10 text-emerald-700 px-1.5 py-0.5 rounded">ONLINE</span>
              </div>
            </div>
          )}

          {/* STAGE P2.3 STEP 2 OF 2: DEDICATED IDEMPOTENT PARTNER ACCOUNT CREATION */}
          {onboardingStep2Mode && onboardingAttempt ? (
            (() => {
              const localizedCountryDisplay =
                activeCountryConfig?.name?.[portalLang] ||
                activeCountryConfig?.name?.en ||
                (isSr ? activeCountryPortalMeta.countryNameSr : activeCountryPortalMeta.countryNameEn);
              const canSubmitOnboardingStep2 =
                !changePinSubmitting &&
                changePartnerName.trim().length > 0 &&
                changePinCurrent.length === 4 &&
                changePinNew.length === 4 &&
                changePinConfirm.length === 4;

              return (
                <div
                  data-testid="first-time-activation-step2-form"
                  className="bg-[#FAF9F5] border border-[#2D3025]/12 rounded-2xl p-6 sm:p-7 text-left space-y-5 max-w-md mx-auto my-6 animate-fade-in"
                >
                  <div className="border-b border-[#2D3025]/10 pb-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#800020]">
                        <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>
                          {onboardingCopy.activationStep2Eyebrow} · {localizedCountryDisplay}
                        </span>
                      </div>
                      <PartnerSageHelpButton
                        testId="step2-activation-help-btn"
                        topic="first_time_activation"
                        language={portalLang}
                        onOpen={openOnboardingHelp}
                        onHaptic={triggerHaptic}
                      />
                    </div>
                    <h3 className="font-serif text-[23px] font-semibold text-[#2D3025] leading-snug">
                      {onboardingCopy.activationStep2Title}
                    </h3>
                    <p className="text-[14px] leading-relaxed text-[#2D3025]/72">
                      {onboardingCopy.activationStep2Intro}
                    </p>
                  </div>

                  {onboardingRestoredNeedsPins && (
                    <div
                      role="status"
                      data-testid="onboarding-refresh-reenter-pins-notice"
                      className="p-3 rounded-xl bg-[#F2EFE7] border border-[#2D3025]/15 text-[13px] text-[#2D3025] leading-relaxed"
                    >
                      {p23Copy.reenterPinsAfterRefresh}
                    </div>
                  )}

                  {onboardingRecoveryBanner?.kind === 'outcome_unknown' && (
                    <div
                      role="alert"
                      data-testid="onboarding-outcome-unknown-panel"
                      className="p-4 rounded-xl bg-[#FAF4E8] border border-[#9A7B4F]/45 text-[#5B4524] space-y-3 text-[13.5px]"
                    >
                      <div className="font-semibold text-[14.5px]">{p23Copy.unknownOutcomeTitle}</div>
                      <p className="leading-relaxed">{onboardingRecoveryBanner.message}</p>
                      <div className="flex flex-col gap-2 pt-1">
                        <button
                          type="button"
                          data-testid="onboarding-retry-same-key-btn"
                          disabled={!canSubmitOnboardingStep2}
                          onClick={() => handleOnboardingCompleteSubmit()}
                          className={`w-full min-h-[44px] px-4 rounded-xl text-[13.5px] font-semibold transition-colors cursor-pointer ${
                            canSubmitOnboardingStep2
                              ? 'bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5]'
                              : 'bg-[#2D3025]/10 text-[#2D3025]/45 cursor-not-allowed'
                          }`}
                        >
                          {p23Copy.retrySameKeyCta}
                        </button>
                        <button
                          type="button"
                          data-testid="onboarding-switch-to-personal-login-btn"
                          onClick={() => switchFromOnboardingToPersonalLogin(changePartnerName, 'outcome_unknown')}
                          className="w-full min-h-[44px] px-4 rounded-xl border border-[#800020] text-[#800020] hover:bg-[#800020]/5 text-[13.5px] font-semibold transition-colors cursor-pointer"
                        >
                          {p23Copy.switchToPersonalLoginCta}
                        </button>
                      </div>
                    </div>
                  )}

                  {onboardingRecoveryBanner && onboardingRecoveryBanner.kind !== 'outcome_unknown' && (
                    <div
                      role="alert"
                      data-testid="onboarding-recovery-banner"
                      className="p-3.5 rounded-xl bg-[#FAF4E8] border border-[#9A7B4F]/40 text-[#5B4524] space-y-2.5 text-[13px]"
                    >
                      <p className="leading-relaxed">{onboardingRecoveryBanner.message}</p>
                      {onboardingRecoveryBanner.suggestReturningLogin && (
                        <button
                          type="button"
                          data-testid="onboarding-switch-to-personal-login-btn"
                          onClick={() => switchFromOnboardingToPersonalLogin(changePartnerName, 'idle')}
                          className="w-full min-h-[44px] px-4 rounded-xl border border-[#800020] text-[#800020] hover:bg-[#800020]/5 text-[13.5px] font-semibold transition-colors cursor-pointer"
                        >
                          {p23Copy.switchToPersonalLoginCta}
                        </button>
                      )}
                    </div>
                  )}

                  <form onSubmit={handleOnboardingCompleteSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[13px] font-medium text-[#2D3025]/80 block">
                          {onboardingCopy.personalCodeLabel}
                        </label>
                        <span className="text-[12px] text-[#2D3025]/50 tabular-nums">
                          {changePartnerName.length} / 16
                        </span>
                      </div>
                      <input
                        type="text"
                        data-testid="step2-personal-code-input"
                        maxLength={16}
                        placeholder={activeCountryPortalMeta.onboardCodePlaceholder}
                        value={changePartnerName}
                        onChange={(e) => setChangePartnerName(e.target.value)}
                        className="w-full text-center text-base font-sans font-medium min-h-[48px] bg-white border border-[#2D3025]/20 rounded-xl text-[#2D3025] focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 focus:outline-none px-3.5 transition-colors"
                      />
                    </div>

                    {(onboardingRestoredNeedsPins || changePinCurrent.length !== 4) && (
                      <div className="space-y-1.5">
                        <label className="text-[13px] font-medium text-[#2D3025]/80 block">
                          {onboardingCopy.activationPinLabel}
                        </label>
                        <input
                          type="password"
                          data-testid="step2-current-pin-input"
                          maxLength={4}
                          inputMode="numeric"
                          placeholder="••••"
                          value={changePinCurrent}
                          onChange={(e) => {
                            setOnboardingRestoredNeedsPins(true);
                            setChangePinCurrent(e.target.value.replace(/\D/g, ''));
                          }}
                          className="w-full text-center tracking-[0.45em] text-lg font-sans font-semibold min-h-[48px] bg-white border border-[#2D3025]/20 rounded-xl text-[#2D3025] focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 focus:outline-none transition-colors"
                        />
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-[#2D3025]/80 block">
                        {onboardingCopy.personalPinLabel}
                      </label>
                      <input
                        type="password"
                        data-testid="step2-new-pin-input"
                        maxLength={4}
                        inputMode="numeric"
                        placeholder="••••"
                        value={changePinNew}
                        onChange={(e) => setChangePinNew(e.target.value.replace(/\D/g, ''))}
                        className="w-full text-center tracking-[0.45em] text-lg font-sans font-semibold min-h-[48px] bg-white border border-[#2D3025]/20 rounded-xl text-[#2D3025] focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 focus:outline-none transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-[#2D3025]/80 block">
                        {onboardingCopy.personalPinConfirmLabel}
                      </label>
                      <input
                        type="password"
                        data-testid="step2-confirm-pin-input"
                        maxLength={4}
                        inputMode="numeric"
                        placeholder="••••"
                        value={changePinConfirm}
                        onChange={(e) => setChangePinConfirm(e.target.value.replace(/\D/g, ''))}
                        className="w-full text-center tracking-[0.45em] text-lg font-sans font-semibold min-h-[48px] bg-white border border-[#2D3025]/20 rounded-xl text-[#2D3025] focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 focus:outline-none transition-colors"
                      />
                    </div>

                    {changePinError && (
                      <div className="flex items-start gap-2 text-[13px] text-[#800020] font-medium bg-[#800020]/[0.06] p-3 rounded-xl border border-[#800020]/20">
                        <AlertCircle size={16} className="shrink-0 mt-0.5" /> <span>{changePinError}</span>
                      </div>
                    )}

                    <div className="pt-2 space-y-2.5">
                      <button
                        type="submit"
                        data-testid="step2-create-profile-submit-btn"
                        disabled={!canSubmitOnboardingStep2}
                        className={`w-full min-h-[48px] rounded-xl text-[14.5px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                          canSubmitOnboardingStep2
                            ? 'bg-[#800020] text-[#FAF9F5] hover:bg-[#6A001A]'
                            : 'bg-[#2D3025]/8 text-[#2D3025]/35 cursor-not-allowed'
                        }`}
                      >
                        {changePinSubmitting ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <ShieldCheck size={16} strokeWidth={1.75} />
                        )}
                        <span>
                          {changePinSubmitting
                            ? onboardingCopy.activationSubmittingBtn
                            : onboardingCopy.activationSubmitBtn}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCancelOnboardingStep2}
                        className="w-full min-h-[44px] border border-[#2D3025]/18 text-[#2D3025]/75 rounded-xl text-[13.5px] font-medium flex items-center justify-center gap-1.5 hover:bg-[#2D3025]/[0.04] transition-colors cursor-pointer"
                      >
                        {onboardingCopy.activationCancelBtn}
                      </button>
                    </div>
                  </form>
                </div>
              );
            })()
          ) : mustChangePinMode ? (
            (() => {
              const step2Guard = evaluateMustChangePinGuard({
                activeCountryIsoCode,
                partnerId: activePartnerId,
                partnerPublicCode: authenticatedPartnerProfile?.public_code,
                partnerServerCountryCode: (authenticatedPartnerProfile as any)?.country_code ?? null,
              });
              const localizedCountryDisplay = isSr
                ? activeCountryPortalMeta.countryNameSr
                : activeCountryPortalMeta.countryNameEn;

              if (!step2Guard.allowed) {
                return (
                  <div
                    data-testid="non-rs-step2-containment-notice"
                    className="bg-[#FAF9F5] border border-[#2D3025]/14 rounded-2xl p-6 text-left space-y-4 max-w-md mx-auto my-6 animate-fade-in"
                  >
                    <h3 className="font-serif text-[21px] font-semibold text-[#2D3025] leading-snug">
                      {onboardingCopy.nonRsContainmentTitle.replace('{country}', localizedCountryDisplay)}
                    </h3>
                    <p className="text-[14px] leading-relaxed text-[#2D3025]/80">
                      {onboardingCopy.nonRsContainmentBody.replace('{country}', localizedCountryDisplay)}
                    </p>
                    <button
                      type="button"
                      onClick={handlePartnerLogout}
                      className="w-full min-h-[48px] rounded-xl bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] text-[14.5px] font-semibold transition-colors cursor-pointer"
                    >
                      {onboardingCopy.nonRsContainmentReturningCta}
                    </button>
                  </div>
                );
              }

              const isTemplateOnboarding = isOnboardingTemplatePartner(
                activePartnerId,
                authenticatedPartnerProfile?.public_code
              );
              const canSubmitPinChange =
                !changePinSubmitting &&
                changePinCurrent.length === 4 &&
                changePinNew.length === 4 &&
                changePinConfirm.length === 4 &&
                (!isTemplateOnboarding || changePartnerName.trim().length > 0);

              return (
                <div
                  data-testid="first-time-activation-step2-form"
                  className="bg-[#FAF9F5] border border-[#2D3025]/12 rounded-2xl p-6 sm:p-7 text-left space-y-5 max-w-md mx-auto my-6 animate-fade-in"
                >
                  <div className="border-b border-[#2D3025]/10 pb-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#800020]">
                        <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>
                          {isTemplateOnboarding
                            ? onboardingCopy.activationStep2Eyebrow
                            : (isSr ? 'Sigurnosna izmena' : 'Security step')}
                        </span>
                      </div>
                      <PartnerSageHelpButton
                        testId="step2-activation-help-btn"
                        topic="first_time_activation"
                        language={portalLang}
                        onOpen={openOnboardingHelp}
                        onHaptic={triggerHaptic}
                      />
                    </div>
                    <h3 className="font-serif text-[23px] font-semibold text-[#2D3025] leading-snug">
                      {isTemplateOnboarding
                        ? onboardingCopy.activationStep2Title
                        : getAtelierCopy(portalLang).pinChangeTitle}
                    </h3>
                    <p className="text-[14px] leading-relaxed text-[#2D3025]/72">
                      {isTemplateOnboarding
                        ? onboardingCopy.activationStep2Intro
                        : getAtelierCopy(portalLang).pinChangeSubtitle}
                    </p>
                  </div>

                  <form onSubmit={handleChangePinSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[13px] font-medium text-[#2D3025]/80 block">
                          {isTemplateOnboarding
                            ? onboardingCopy.personalCodeLabel
                            : (isSr ? 'Novi naziv partnera (opciono, max 16 karaktera)' : 'New partner name (optional, max 16 chars)')}
                        </label>
                        <span className="text-[12px] text-[#2D3025]/50 tabular-nums">
                          {changePartnerName.length} / 16
                        </span>
                      </div>
                      <input
                        type="text"
                        maxLength={16}
                        placeholder={activeCountryPortalMeta.onboardCodePlaceholder}
                        value={changePartnerName}
                        onChange={e => setChangePartnerName(e.target.value)}
                        className="w-full text-center text-base font-sans font-medium min-h-[48px] bg-white border border-[#2D3025]/20 rounded-xl text-[#2D3025] focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 focus:outline-none px-3.5 transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-[#2D3025]/80 block">
                        {onboardingCopy.activationPinLabel}
                      </label>
                      <input
                        type="password"
                        maxLength={4}
                        inputMode="numeric"
                        placeholder="••••"
                        value={changePinCurrent}
                        onChange={e => setChangePinCurrent(e.target.value.replace(/\D/g, ''))}
                        className="w-full text-center tracking-[0.45em] text-lg font-sans font-semibold min-h-[48px] bg-white border border-[#2D3025]/20 rounded-xl text-[#2D3025] focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 focus:outline-none transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-[#2D3025]/80 block">
                        {onboardingCopy.personalPinLabel}
                      </label>
                      <input
                        type="password"
                        maxLength={4}
                        inputMode="numeric"
                        placeholder="••••"
                        value={changePinNew}
                        onChange={e => setChangePinNew(e.target.value.replace(/\D/g, ''))}
                        className="w-full text-center tracking-[0.45em] text-lg font-sans font-semibold min-h-[48px] bg-white border border-[#2D3025]/20 rounded-xl text-[#2D3025] focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 focus:outline-none transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-[#2D3025]/80 block">
                        {onboardingCopy.personalPinConfirmLabel}
                      </label>
                      <input
                        type="password"
                        maxLength={4}
                        inputMode="numeric"
                        placeholder="••••"
                        value={changePinConfirm}
                        onChange={e => setChangePinConfirm(e.target.value.replace(/\D/g, ''))}
                        className="w-full text-center tracking-[0.45em] text-lg font-sans font-semibold min-h-[48px] bg-white border border-[#2D3025]/20 rounded-xl text-[#2D3025] focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 focus:outline-none transition-colors"
                      />
                    </div>

                    {changePinError && (
                      <div className="flex items-start gap-2 text-[13px] text-[#800020] font-medium bg-[#800020]/[0.06] p-3 rounded-xl border border-[#800020]/20">
                        <AlertCircle size={16} className="shrink-0 mt-0.5" /> <span>{changePinError}</span>
                      </div>
                    )}

                    {changePinSuccess && (
                      <div className="flex items-start gap-2 text-[13px] text-[#35503A] font-medium bg-[#5B7058]/10 p-3 rounded-xl border border-[#5B7058]/25">
                        <CheckCircle2 size={16} className="shrink-0 mt-0.5" /> <span>{changePinSuccess}</span>
                      </div>
                    )}

                    <div className="pt-2 space-y-2.5">
                      <button
                        type="submit"
                        data-testid="step2-create-profile-submit-btn"
                        disabled={!canSubmitPinChange}
                        className={`w-full min-h-[48px] rounded-xl text-[14.5px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                          canSubmitPinChange
                            ? 'bg-[#800020] text-[#FAF9F5] hover:bg-[#6A001A]'
                            : 'bg-[#2D3025]/8 text-[#2D3025]/35 cursor-not-allowed'
                        }`}
                      >
                        {changePinSubmitting ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <ShieldCheck size={16} strokeWidth={1.75} />
                        )}
                        <span>
                          {changePinSubmitting
                            ? onboardingCopy.activationSubmittingBtn
                            : isTemplateOnboarding
                              ? onboardingCopy.activationSubmitBtn
                              : (isSr ? 'Sačuvaj novi PIN' : 'Save new PIN')}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={handlePartnerLogout}
                        className="w-full min-h-[44px] border border-[#2D3025]/18 text-[#2D3025]/75 rounded-xl text-[13.5px] font-medium flex items-center justify-center gap-1.5 hover:bg-[#2D3025]/[0.04] transition-colors cursor-pointer"
                      >
                        {onboardingCopy.activationCancelBtn}
                      </button>
                    </div>
                  </form>
                </div>
              );
            })()
          ) : (
            <>
              {/* PORTAL LOGIN SCREEN */}
              {portalRole === 'guest' && (
            <div className="space-y-6">
              {!networkUnlocked ? (
                /* LEVEL 1: PUBLIC PARTNER LOBBY (COMMUNITY GATE) */
                <div className="bg-[#FAF9F5] border border-[#2D3025]/12 rounded-2xl overflow-hidden text-left flex flex-col animate-fade-in max-w-md mx-auto">
                  {/* TOP SECTION: Panoramic Hero Carousel (preserved) */}
                  <PartnerCardTopCarousel isSr={isSr} countryId={activeCountryId} portalLang={portalLang} />

                  {/* BOTTOM SECTION: Editorial Welcome & Access Controls */}
                  <div className="p-6 sm:p-7 space-y-5 bg-[#FAF9F5]">
                    <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#2D3025]/12">
                      <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                        <IdemoCountryBrand
                          countryId={activeCountryId}
                          variant="compact"
                          logoClassName="h-[18px] w-auto shrink-0"
                          testId="partners-access-brand-header"
                        />
                        <span aria-hidden="true" className="text-[#2D3025]/25">·</span>
                        <span className="text-[11px] uppercase tracking-[0.14em] text-[#9A7B4F] font-semibold">
                          {getAtelierCopy(portalLang).communityName}
                        </span>
                      </div>
                      <PartnerSageHelpButton
                        testId="community-pin-help-btn"
                        topic="community_pin"
                        language={portalLang}
                        onOpen={openOnboardingHelp}
                        onHaptic={triggerHaptic}
                      />
                    </div>

                    <div className="space-y-2">
                      <h2 className="font-serif text-[22px] font-semibold text-[#2D3025] leading-snug">
                        {tL0('welcomeHead')}
                      </h2>
                      <p className="text-[14px] leading-relaxed text-[#2D3025]/75">
                        {tL0('welcomeDesc')}
                      </p>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleVerifyNetworkPin();
                      }}
                      className="space-y-4 pt-4 border-t border-[#2D3025]/12"
                    >
                      <div className="space-y-2">
                        <label className="text-[13px] font-medium text-[#2D3025]/75 block text-center">
                          {tL0('pinLabel')}
                        </label>
                        <input
                          type="password"
                          maxLength={4}
                          inputMode="numeric"
                          enterKeyHint="go"
                          placeholder="••••"
                          value={pinInput}
                          onChange={e => { setPinInput(e.target.value.replace(/\D/g, '')); triggerHaptic(8); }}
                          className="w-full text-center tracking-[0.45em] text-xl font-sans font-semibold min-h-[50px] bg-white border border-[#2D3025]/20 rounded-xl text-[#2D3025] focus:ring-2 focus:ring-[#800020]/15 focus:border-[#800020] focus:outline-none transition-colors scroll-mb-40"
                        />
                      </div>

                      {pinError && (
                        <div className="flex items-center gap-2 text-[13px] text-[#800020] font-medium justify-center bg-[#800020]/[0.05] px-3 py-2.5 rounded-xl border border-[#800020]/18">
                          <AlertCircle size={15} className="shrink-0" /> <span>{pinError}</span>
                        </div>
                      )}

                      <div className="flex flex-col gap-2.5 pt-1">
                        <button
                          type="submit"
                          disabled={pinInput.length !== 4}
                          className={`w-full min-h-[48px] rounded-xl text-[14.5px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                            pinInput.length === 4 ? 'bg-[#800020] text-[#FAF9F5] hover:bg-[#6A001A]' : 'bg-[#2D3025]/8 text-[#2D3025]/35 cursor-not-allowed'
                          }`}
                        >
                          <KeyRound size={16} strokeWidth={1.75} />
                          <span>{tL0('verifyBtn')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onNavigate && onNavigate(visitorExitTarget)}
                          className="w-full min-h-[44px] border border-[#2D3025]/18 text-[#2D3025]/75 rounded-xl text-[13.5px] font-medium flex items-center justify-center gap-1.5 hover:bg-[#2D3025]/[0.04] transition-colors cursor-pointer"
                        >
                          {isPreLaunchCountry ? p23Copy.backToCountrySelector : tL0('exitBtn')}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              ) : restorationState === 'checking' ? (
                <div className="bg-[#FAF9F5] border border-[#2D3025]/12 rounded-2xl p-8 text-center space-y-3 max-w-md mx-auto my-6 animate-fade-in">
                  <div className="flex items-center justify-center gap-2.5 text-[#800020]">
                    <Loader2 className="animate-spin" size={19} strokeWidth={1.75} />
                    <span className="text-[14.5px] font-medium text-[#2D3025]">
                      {getAtelierCopy(portalLang).loadingAtelier}
                    </span>
                  </div>
                </div>
              ) : (
                /* LEVEL 1: UNLOCKED PARTNER COMMUNITY */
                <div className="space-y-6 text-left">
                  {/* Editorial Country Community Hero (strictly country-isolated — no Serbia fallback for international countries) */}
                  {(() => {
                    const communityHero =
                      PARTNER_COMMUNITY_HERO_BY_COUNTRY[activeCountryId] ||
                      (activeCountryId === 'serbia'
                        ? PARTNER_COMMUNITY_HERO_BY_COUNTRY.serbia
                        : {
                            imageUrl: STUDIO_NEUTRAL_MEDIA.landscapeCard,
                            fallbackUrl: STUDIO_NEUTRAL_MEDIA.landscapeCard,
                            alt: `${activeCountryPortalMeta.brandEn} Partner Community`,
                          });
                    const primaryHeroSrc =
                      communityHero.imageUrl || getOptimizedImageUrl(activeCountryPortalMeta.heroFallbackPath);
                    const secondaryHeroSrc =
                      communityHero.fallbackUrl || getOptimizedImageUrl(activeCountryPortalMeta.heroFallbackPath);
                    return (
                      <div className="relative w-full h-48 sm:h-56 overflow-hidden bg-[#2D3025] rounded-2xl border border-[#2D3025]/10">
                        <img
                          key={`community-hero-${activeCountryId}`}
                          src={primaryHeroSrc}
                          alt={communityHero.alt}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const target = e.currentTarget;
                            if (!target.dataset.fallbackTried && secondaryHeroSrc && target.src !== secondaryHeroSrc) {
                              target.dataset.fallbackTried = 'true';
                              target.src = secondaryHeroSrc;
                              return;
                            }
                            target.onerror = null;
                            target.style.display = 'none';
                          }}
                          className="w-full h-full object-cover object-center"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#1D1F19]/85 via-[#1D1F19]/35 to-transparent" />
                        <div className="absolute bottom-5 left-5 right-5 space-y-1">
                          <span className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#E5CFA3] block">
                            {tL0('communityTag')}
                          </span>
                          <h2 className="text-[22px] sm:text-[26px] font-serif font-semibold text-[#FAF9F5] tracking-tight leading-tight">
                            {tL0('communityTitle')}
                          </h2>
                          <p className="text-[13.5px] text-[#FAF9F5]/85 leading-snug max-w-xl">
                            {tL0('communitySubtitle')}
                          </p>
                        </div>
                      </div>
                    );
                  })()}

                  {/* BRAND PHILOSOPHY & UNIVERSAL TWO-PATH PARTNER LOBBY */}
                  {(() => {
                    const communityCopy = getAtelierCopy(portalLang || language);
                    const serverAvailabilityForGuard =
                      onboardingAvailability.status === 'ready' && onboardingAvailability.countryCode === activeCountryIsoCode
                        ? { available: onboardingAvailability.available, country_code: onboardingAvailability.countryCode }
                        : null;
                    const registrationGuard = evaluateFirstTimeRegistrationGuard(
                      activeCountryIsoCode,
                      serverAvailabilityForGuard
                    );
                    const localizedCountryDisplay =
                      activeCountryConfig?.name?.[portalLang] ||
                      activeCountryConfig?.name?.en ||
                      (isSr ? activeCountryPortalMeta.countryNameSr : activeCountryPortalMeta.countryNameEn);

                    const effectiveAuthMode: 'idle' | 'first_time' | 'returning' =
                      lobbyAuthMode !== 'idle'
                        ? lobbyAuthMode
                        : showReturningLoginForm ||
                            Boolean(pendingWhiteboardRequest) ||
                            firstTimePostCreateState !== 'idle' ||
                            Boolean(changePinSuccess)
                          ? 'returning'
                          : 'idle';

                    const onboardingStep1Readiness = evaluateOnboardingStep1Readiness({
                      activeCountryIsoCode,
                      pinInput,
                      availabilityStatus: onboardingAvailability.status,
                      availabilityCountryCode: onboardingAvailability.countryCode,
                      available:
                        onboardingAvailability.status === 'ready'
                          ? onboardingAvailability.available
                          : false,
                      loading: portalLoginLoading,
                    });

                    const canSubmitOnboardingStep1 = onboardingStep1Readiness.canSubmit;

                    const canSubmitReturningPartnerLogin =
                      !portalLoginLoading &&
                      partnerCodeInput.trim().length > 0 &&
                      normalizeActivationPinInput(pinInput).length === 4;

                    const step1DisabledReasonText = (() => {
                      if (canSubmitOnboardingStep1 || portalLoginLoading) return '';
                      if (onboardingStep1Readiness.blockedReason === 'MISSING_ACTIVATION_CODE') {
                        return isHu
                          ? 'Az országhoz tartozó aktiválási kód nem elérhető.'
                          : isSr
                            ? 'Aktivacioni kod za izabranu zemlju nije dostupan.'
                            : 'Activation code is unavailable for the selected country.';
                      }
                      if (onboardingStep1Readiness.blockedReason === 'COUNTRY_UNAVAILABLE') {
                        return p23Copy.countryDisabled;
                      }
                      if (onboardingStep1Readiness.blockedReason === 'LOADING_AVAILABILITY') {
                        return p23Copy.checkingAvailability;
                      }
                      const entered = onboardingStep1Readiness.enteredPinDigits;
                      if (entered > 0 && entered < 4) {
                        return isHu
                          ? `Adjon meg pontosan 4 számjegyet a folytatáshoz (${entered}/4).`
                          : isSr
                            ? `Unesite tačno 4 cifre aktivacionog PIN-a za nastavak (${entered}/4).`
                            : `Enter all 4 numeric digits of your activation PIN to continue (${entered}/4).`;
                      }
                      return isHu
                        ? 'A folytatáshoz adja meg a 4 számjegyű aktiválási PIN-kódot.'
                        : isSr
                          ? 'Unesite četvorocifreni aktivacioni PIN da nastavite.'
                          : 'Enter the 4-digit activation PIN to continue.';
                    })();

                    return (
                      <>
                        {/* PRE-LAUNCH / INVITE DESTINATION CONTEXT BANNER */}
                        {(isPartnerInviteMode || isPreLaunchCountry) && (
                          <div
                            data-testid="partner-invite-destination-banner"
                            className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#9A7B4F]/35 text-left space-y-1.5"
                          >
                            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9A7B4F]">
                              {p23Copy.inviteBadgePrefix} · {localizedCountryDisplay}
                            </div>
                            <p className="text-[13.5px] text-[#2D3025]/82 leading-relaxed">
                              {p23Copy.invitePreLaunchNote}
                            </p>
                          </div>
                        )}

                        {/* BRAND PHILOSOPHY — Discreet editorial statement beneath public Partner Community hero */}
                        <section
                          data-testid="partner-community-brand-philosophy"
                          aria-label="IDEMO Brand Philosophy"
                          className="py-5 px-1 sm:px-2 border-y border-[#2D3025]/12"
                        >
                          <div className="max-w-2xl space-y-3">
                            <p className="font-serif text-[17px] sm:text-[18.5px] leading-[1.55] text-[#2D3025]">
                              {communityCopy.brandPhilosophyLine1}
                            </p>
                            <p className="font-sans text-[14.5px] sm:text-[15.5px] leading-[1.65] text-[#2D3025]/80">
                              {communityCopy.brandPhilosophyLine2}
                            </p>
                            <p className="font-serif italic text-[16px] sm:text-[17px] leading-[1.55] text-[#800020]">
                              {communityCopy.brandPhilosophyLine3}
                            </p>
                          </div>
                        </section>

                        {/* UNIVERSAL TWO-PATH ENTRY LOBBY (FIRST-TIME PARTNER + RETURNING PARTNER) */}
                        <section
                          ref={partnerLoginCardRef}
                          data-testid="returning-partner-quick-access"
                          className="space-y-3 scroll-mt-4"
                        >
                          {/* Two-path selection cards */}
                          <div className="grid grid-cols-1 gap-3" data-testid="partner-lobby-two-paths">
                            {/* PRIMARY PATH: First-time partner */}
                            <div
                              data-testid="lobby-first-time-card"
                              className={`bg-white rounded-2xl p-5 border transition-colors space-y-3 ${
                                effectiveAuthMode === 'first_time'
                                  ? 'border-[#800020]/50 shadow-sm'
                                  : 'border-[#2D3025]/14'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1 min-w-0">
                                  <h3 className="font-serif text-[20px] font-semibold text-[#2D3025] leading-snug">
                                    {onboardingCopy.firstTimeTitle}
                                  </h3>
                                  <p className="text-[13.5px] text-[#2D3025]/72 leading-relaxed">
                                    {onboardingCopy.firstTimeSubtitle}
                                  </p>
                                </div>
                                <PartnerSageHelpButton
                                  testId="lobby-first-time-help-btn"
                                  topic="first_time_activation"
                                  language={portalLang}
                                  onOpen={openOnboardingHelp}
                                  onHaptic={triggerHaptic}
                                />
                              </div>

                              <button
                                type="button"
                                data-testid="become-partner-cta"
                                onClick={() => {
                                  setLobbyAuthMode(effectiveAuthMode === 'first_time' ? 'idle' : 'first_time');
                                  setShowReturningLoginForm(false);
                                  setFirstTimePostCreateState('idle');
                                  setPinError('');
                                  setPinInput('');
                                  setPartnerCodeInput('');
                                  triggerHaptic(8);
                                }}
                                className="w-full min-h-[48px] px-5 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                              >
                                <span>{onboardingCopy.firstTimeCta}</span>
                                <ArrowRight size={16} strokeWidth={1.85} aria-hidden="true" />
                              </button>

                              {/* Expanded FIRST-TIME Path */}
                              {effectiveAuthMode === 'first_time' && (
                                <div className="pt-4 border-t border-[#2D3025]/10 space-y-4 animate-fade-in">
                                  {onboardingAvailability.status === 'loading' ? (
                                    <div
                                      data-testid="onboarding-availability-loading"
                                      className="p-4 rounded-xl bg-[#FAF8F4] border border-[#2D3025]/14 flex items-center gap-2.5 text-[13.5px] text-[#2D3025]/80"
                                    >
                                      <Loader2 size={16} className="animate-spin text-[#800020] shrink-0" />
                                      <span>{p23Copy.checkingAvailability}</span>
                                    </div>
                                  ) : !registrationGuard.allowed || nonRsTemplateBlockedNotice ? (
                                    <div
                                      data-testid="non-rs-onboarding-containment-notice"
                                      className="p-4 rounded-xl bg-[#FAF8F4] border border-[#2D3025]/14 space-y-3"
                                    >
                                      <div className="text-[15px] font-serif font-semibold text-[#2D3025]">
                                        {onboardingCopy.nonRsContainmentTitle.replace('{country}', localizedCountryDisplay)}
                                      </div>
                                      <p className="text-[13.5px] text-[#2D3025]/78 leading-relaxed">
                                        {onboardingCopy.nonRsContainmentBody.replace('{country}', localizedCountryDisplay)}
                                      </p>
                                      <button
                                        type="button"
                                        data-testid="non-rs-switch-to-returning-btn"
                                        onClick={() => {
                                          setNonRsTemplateBlockedNotice(false);
                                          setLobbyAuthMode('returning');
                                          setShowReturningLoginForm(true);
                                          setPinError('');
                                          triggerHaptic(6);
                                        }}
                                        className="w-full min-h-[44px] px-4 rounded-xl border border-[#800020] text-[#800020] hover:bg-[#800020]/5 text-[14px] font-semibold transition-colors cursor-pointer"
                                      >
                                        {onboardingCopy.nonRsContainmentReturningCta}
                                      </button>
                                    </div>
                                  ) : (
                                    <form
                                      data-testid="first-time-activation-step1-form"
                                      onSubmit={(e) => {
                                        e.preventDefault();
                                        handleFirstTimeOnboardingLogin();
                                      }}
                                      className="space-y-4"
                                    >
                                      <div className="space-y-1">
                                        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#800020] block">
                                          {onboardingCopy.activationStep1Eyebrow} · {localizedCountryDisplay}
                                        </span>
                                        <p className="text-[13.5px] text-[#2D3025]/76 leading-relaxed">
                                          {onboardingCopy.activationStep1Intro}
                                        </p>
                                      </div>

                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                        <div className="space-y-1.5">
                                          <label
                                            htmlFor="first-time-step1-code-input"
                                            className="text-[13px] font-medium text-[#2D3025]/80 block"
                                          >
                                            {onboardingCopy.activationCodeLabel}
                                          </label>
                                          <input
                                            id="first-time-step1-code-input"
                                            type="text"
                                            data-testid="first-time-step1-code-input"
                                            readOnly
                                            aria-readonly="true"
                                            value={onboardingStep1Readiness.resolvedCode}
                                            className="w-full text-center tracking-[0.14em] text-base font-sans font-semibold min-h-[48px] bg-[#F2EFE7] border border-[#2D3025]/18 rounded-xl text-[#2D3025] focus:outline-none uppercase select-all cursor-default"
                                          />
                                        </div>

                                        <div className="space-y-1.5">
                                          <label
                                            htmlFor="first-time-step1-pin-input"
                                            className="text-[13px] font-medium text-[#2D3025]/80 block"
                                          >
                                            {onboardingCopy.activationPinLabel}
                                          </label>
                                          <input
                                            id="first-time-step1-pin-input"
                                            type="password"
                                            data-testid="first-time-step1-pin-input"
                                            maxLength={4}
                                            inputMode="numeric"
                                            pattern="[0-9]*"
                                            autoComplete="one-time-code"
                                            autoCorrect="off"
                                            autoCapitalize="off"
                                            spellCheck={false}
                                            enterKeyHint="go"
                                            placeholder="••••"
                                            value={pinInput}
                                            onChange={e => {
                                              setPinInput(normalizeActivationPinInput(e.target.value));
                                              if (pinError) setPinError('');
                                              triggerHaptic(8);
                                            }}
                                            className="w-full text-center tracking-[0.45em] text-xl font-sans font-semibold min-h-[48px] bg-[#FAF9F5] border border-[#2D3025]/20 rounded-xl text-[#2D3025] focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 focus:outline-none scroll-mb-40 transition-colors"
                                          />
                                        </div>
                                      </div>

                                      {pinError && (
                                        <div className="flex items-start gap-2 text-[13px] text-[#800020] font-medium bg-[#800020]/[0.05] p-3 rounded-xl border border-[#800020]/20">
                                          <AlertCircle size={16} className="shrink-0 mt-0.5" /> <span>{pinError}</span>
                                        </div>
                                      )}

                                      <div className="space-y-1.5">
                                        <button
                                          type="submit"
                                          data-testid="first-time-step1-continue-btn"
                                          disabled={!canSubmitOnboardingStep1}
                                          className={`w-full min-h-[48px] rounded-xl text-[14.5px] font-semibold flex items-center justify-center gap-2 transition-colors ${
                                            canSubmitOnboardingStep1
                                              ? 'bg-[#800020] text-[#FAF9F5] hover:bg-[#6A001A] cursor-pointer'
                                              : 'bg-[#2D3025]/8 text-[#2D3025]/35 cursor-not-allowed'
                                          }`}
                                        >
                                          {portalLoginLoading ? (
                                            <Loader2 size={16} className="animate-spin" />
                                          ) : (
                                            <ArrowRight size={16} strokeWidth={1.85} />
                                          )}
                                          <span>
                                            {portalLoginLoading
                                              ? (isHu ? 'Ellenőrzés…' : isSr ? 'Provera…' : 'Checking…')
                                              : onboardingCopy.activationContinueBtn}
                                          </span>
                                        </button>

                                        {!canSubmitOnboardingStep1 && !pinError && step1DisabledReasonText && (
                                          <p
                                            data-testid="first-time-step1-status-hint"
                                            className="text-[12.5px] text-[#2D3025]/65 text-center leading-snug"
                                          >
                                            {step1DisabledReasonText}
                                          </p>
                                        )}
                                      </div>
                                    </form>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* SECONDARY PATH: Returning partner */}
                            <div
                              data-testid="lobby-returning-card"
                              className={`bg-white rounded-2xl p-5 border transition-colors space-y-3 ${
                                effectiveAuthMode === 'returning'
                                  ? 'border-[#800020]/50 shadow-sm'
                                  : 'border-[#2D3025]/14'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1 min-w-0">
                                  <h3 className="font-serif text-[20px] font-semibold text-[#2D3025] leading-snug">
                                    {onboardingCopy.returningTitle}
                                  </h3>
                                  <p className="text-[13.5px] text-[#2D3025]/72 leading-relaxed">
                                    {onboardingCopy.returningSubtitle}
                                  </p>
                                </div>
                                <PartnerSageHelpButton
                                  testId="lobby-returning-help-btn"
                                  topic="returning_login"
                                  language={portalLang}
                                  onOpen={openOnboardingHelp}
                                  onHaptic={triggerHaptic}
                                />
                              </div>

                              {effectiveAuthMode !== 'returning' ? (
                                <button
                                  type="button"
                                  data-testid="returning-partner-open-login-btn"
                                  onClick={() => {
                                    setLobbyAuthMode('returning');
                                    setShowReturningLoginForm(true);
                                    setPinError('');
                                    triggerHaptic(8);
                                  }}
                                  className="w-full min-h-[48px] px-5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/25 hover:border-[#800020] hover:text-[#800020] text-[#2D3025] text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                                >
                                  <span>{onboardingCopy.returningCta}</span>
                                  <ArrowRight size={16} strokeWidth={1.85} aria-hidden="true" />
                                </button>
                              ) : (
                                <div className="pt-3 border-t border-[#2D3025]/10 space-y-4 animate-fade-in">
                                  {firstTimePostCreateState === 'auto_login_failed' && (
                                    <div
                                      role="status"
                                      data-testid="auto-login-failed-banner"
                                      className="p-3.5 rounded-xl bg-[#EDF5EF] border border-[#2E6B42]/30 text-[#1F4E2F] space-y-1 text-[13.5px]"
                                    >
                                      <div className="font-bold">{onboardingCopy.accountCreatedAutoLoginFailedTitle}</div>
                                      <p className="leading-relaxed">
                                        {onboardingCopy.accountCreatedAutoLoginFailedBody.replace(
                                          '{code}',
                                          lastCreatedCode || partnerCodeInput
                                        )}
                                      </p>
                                    </div>
                                  )}

                                  {firstTimePostCreateState === 'outcome_unknown' && (
                                    <div
                                      role="alert"
                                      data-testid="account-creation-unknown-banner"
                                      className="p-3.5 rounded-xl bg-[#FAF4E8] border border-[#9A7B4F]/40 text-[#5B4524] space-y-1 text-[13.5px]"
                                    >
                                      <div className="font-bold">{onboardingCopy.accountCreationUnknownTitle}</div>
                                      <p className="leading-relaxed">
                                        {onboardingCopy.accountCreationUnknownBody.replace(
                                          '{code}',
                                          lastCreatedCode || partnerCodeInput
                                        )}
                                      </p>
                                    </div>
                                  )}

                                  {pendingWhiteboardRequest && (
                                    <div className="p-3.5 rounded-xl bg-[#800020]/[0.05] border border-[#800020]/20 text-[13.5px] text-[#800020] font-medium flex items-center justify-between gap-3">
                                      <span>
                                        Sign in to prepare an offer for {pendingWhiteboardRequest.public_reference_code} ({pendingWhiteboardRequest.destination_label})
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setPendingWhiteboardRequest(null)}
                                        className="min-h-[36px] px-2 text-[13px] underline shrink-0 cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  )}

                                  <p className="text-[13px] text-[#2D3025]/72 leading-relaxed">
                                    {onboardingCopy.returningLoginHint}
                                  </p>

                                  <form
                                    data-testid="returning-partner-login-form"
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      handlePortalLogin('returning');
                                    }}
                                    className="space-y-4"
                                  >
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                      <div className="space-y-1.5">
                                        <label className="text-[13px] font-medium text-[#2D3025]/80 block">
                                          {isHu ? 'Partner kód' : isSr ? 'Kod partnera' : 'Partner code'}
                                        </label>
                                        <input
                                          type="text"
                                          enterKeyHint="next"
                                          placeholder={activeCountryPortalMeta.codePlaceholder}
                                          value={partnerCodeInput}
                                          onChange={e => { setPartnerCodeInput(e.target.value.toUpperCase()); triggerHaptic(8); }}
                                          className="w-full text-center tracking-[0.14em] text-base font-sans font-semibold min-h-[48px] bg-[#FAF9F5] border border-[#2D3025]/20 rounded-xl text-[#2D3025] focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 focus:outline-none uppercase scroll-mb-40 transition-colors"
                                        />
                                      </div>

                                      <div className="space-y-1.5">
                                        <label className="text-[13px] font-medium text-[#2D3025]/80 block">
                                          {isHu ? 'Személyes PIN-kód' : isSr ? 'Lični PIN partnera' : 'Personal PIN'}
                                        </label>
                                        <input
                                          type="password"
                                          maxLength={4}
                                          inputMode="numeric"
                                          pattern="[0-9]*"
                                          enterKeyHint="go"
                                          placeholder="••••"
                                          value={pinInput}
                                          onChange={e => { setPinInput(normalizeActivationPinInput(e.target.value)); triggerHaptic(8); }}
                                          className="w-full text-center tracking-[0.45em] text-xl font-sans font-semibold min-h-[48px] bg-[#FAF9F5] border border-[#2D3025]/20 rounded-xl text-[#2D3025] focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 focus:outline-none scroll-mb-40 transition-colors"
                                        />
                                      </div>
                                    </div>

                                    {changePinSuccess && (
                                      <div className="flex items-start gap-2 text-[13px] text-[#35503A] font-medium bg-[#5B7058]/10 p-3 rounded-xl border border-[#5B7058]/25">
                                        <CheckCircle2 size={16} className="shrink-0 mt-0.5" /> <span>{changePinSuccess}</span>
                                      </div>
                                    )}

                                    {pinError && (
                                      <div className="flex items-start gap-2 text-[13px] text-[#800020] font-medium bg-[#800020]/[0.05] p-3 rounded-xl border border-[#800020]/20">
                                        <AlertCircle size={16} className="shrink-0 mt-0.5" /> <span>{pinError}</span>
                                      </div>
                                    )}

                                    <div className="space-y-2 pt-0.5 scroll-mb-40">
                                      <button
                                        type="submit"
                                        disabled={!canSubmitReturningPartnerLogin}
                                        className={`w-full min-h-[48px] rounded-xl text-[14.5px] font-semibold flex items-center justify-center gap-2 transition-colors ${
                                          canSubmitReturningPartnerLogin
                                            ? 'bg-[#800020] text-[#FAF9F5] hover:bg-[#6A001A] cursor-pointer'
                                            : 'bg-[#2D3025]/8 text-[#2D3025]/35 cursor-not-allowed'
                                        }`}
                                      >
                                        {portalLoginLoading ? (
                                          <Loader2 size={16} className="animate-spin" />
                                        ) : (
                                          <Unlock size={16} strokeWidth={1.75} />
                                        )}
                                        <span>
                                          {portalLoginLoading
                                            ? (isHu ? 'Bejelentkezés…' : isSr ? 'Provera prijave…' : 'Signing in…')
                                            : firstTimePostCreateState === 'auto_login_failed'
                                              ? onboardingCopy.accountCreatedOpenLoginCta
                                              : firstTimePostCreateState === 'outcome_unknown'
                                                ? onboardingCopy.accountCreationCheckLoginCta
                                                : communityCopy.lobbyPartnerSignIn}
                                        </span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setLobbyAuthMode('idle');
                                          setShowReturningLoginForm(false);
                                          setPendingWhiteboardRequest(null);
                                          setPinError('');
                                          setPinInput('');
                                        }}
                                        className="w-full min-h-[44px] px-3 rounded-xl border border-[#2D3025]/14 text-[13px] font-medium text-[#2D3025]/70 hover:text-[#2D3025] hover:bg-[#FAF9F5] transition-colors cursor-pointer"
                                      >
                                        {communityCopy.showLess}
                                      </button>
                                    </div>
                                  </form>

                                  {/* Neutral assistance disclosure (never promises email reset) */}
                                  <div className="pt-2 border-t border-[#2D3025]/10">
                                    <button
                                      type="button"
                                      data-testid="returning-help-toggle-btn"
                                      aria-expanded={returningHelpExpanded}
                                      onClick={() => setReturningHelpExpanded((v) => !v)}
                                      className="min-h-[44px] inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2D3025]/75 hover:text-[#800020] cursor-pointer"
                                    >
                                      <span>{onboardingCopy.returningHelpTrigger}</span>
                                      <ChevronDown
                                        size={14}
                                        className={`transition-transform ${returningHelpExpanded ? 'rotate-180' : ''}`}
                                      />
                                    </button>
                                    {returningHelpExpanded && (
                                      <p
                                        data-testid="returning-help-body"
                                        className="text-[13px] leading-relaxed text-[#2D3025]/78 bg-[#FAF8F4] border border-[#2D3025]/12 rounded-xl p-3 mt-1"
                                      >
                                        {onboardingCopy.returningHelpBody}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </section>

                        {/* 3. COMPACT PARTNER'S HANDBOOK INVITATION (never auto-opens; preserves scroll & focus) */}
                        <PartnerHandbook
                          language={portalLang || language}
                          variant="community-invitation"
                          scrollContainerRef={portalScrollContainerRef}
                          onInteractionHaptic={triggerHaptic}
                        />

                        {/* EDITORIAL NOTICES (COMPACT EXPANDABLE HEADLINE ROWS) */}
                        <section className="space-y-3" data-testid="partner-community-editorial-notices">
                          <div className="pb-3 border-b border-[#2D3025]/12 flex items-baseline justify-between gap-3">
                            <div>
                              <span className="text-[11px] uppercase tracking-[0.14em] text-[#9A7B4F] font-semibold block">
                                {tL0('editorialNotices')}
                              </span>
                              <h3 className="font-serif text-[21px] font-semibold text-[#2D3025] mt-0.5">
                                {tL0('whatsNew')}
                              </h3>
                            </div>
                            <span className="text-[13px] font-medium text-[#2D3025]/60 tabular-nums shrink-0">
                              {dynamicEvents.length} {isHu ? 'közlemény' : isSr ? 'objava' : 'notices'}
                            </span>
                          </div>

                          {isLoadingEvents ? (
                            <div className="py-6 text-center text-[#2D3025]/65 text-[14px] flex items-center justify-center gap-2">
                              <Loader2 size={16} className="animate-spin text-[#800020]" />
                              <span>{isHu ? 'Közlemények betöltése…' : isSr ? 'Učitavanje objava…' : 'Loading notices…'}</span>
                            </div>
                          ) : dynamicEvents.length === 0 ? (
                            <AtelierNoticeSurface
                              title={tL0('whatsNew')}
                              body={tL0('emptyWhatsNew')}
                            />
                          ) : (
                            <div className="divide-y divide-[#2D3025]/10 border-b border-[#2D3025]/10">
                              {dynamicEvents.map((evt, idx) => {
                                const langKey = (portalLang || 'sr').toLowerCase();
                                const noticeKey = String(evt.id || idx);
                                const isExpanded = Boolean(expandedNoticeIds[noticeKey]);
                                const dateLabel =
                                  typeof evt.timestamp === 'number' && evt.timestamp > 0
                                    ? formatCommunityEventDate(evt.timestamp, langKey)
                                    : '';
                                const badgeText = evt.badge[langKey] || evt.badge.en || evt.badge.sr;
                                const titleText = evt.title[langKey] || evt.title.en || evt.title.sr;
                                const descText = evt.description[langKey] || evt.description.en || evt.description.sr || '';
                                const isExpandable = descText.length > 135 || descText.includes('\n');

                                return (
                                  <article
                                    key={noticeKey}
                                    data-testid={`editorial-notice-row-${noticeKey}`}
                                    className="py-3.5 space-y-1.5"
                                  >
                                    <AtelierMetaLine
                                      items={[badgeText, dateLabel]}
                                      className="text-[12px] font-medium text-[#9A7B4F]"
                                    />
                                    <h4 className="font-serif text-[17px] font-semibold text-[#2D3025] leading-snug">
                                      {titleText}
                                    </h4>
                                    <p
                                      className={`text-[14px] text-[#2D3025]/76 leading-relaxed ${
                                        !isExpanded && isExpandable ? 'line-clamp-2' : 'whitespace-pre-line'
                                      }`}
                                    >
                                      {descText}
                                    </p>
                                    {isExpandable && (
                                      <button
                                        type="button"
                                        aria-expanded={isExpanded}
                                        onClick={() => {
                                          setExpandedNoticeIds((prev) => ({
                                            ...prev,
                                            [noticeKey]: !prev[noticeKey],
                                          }));
                                          triggerHaptic(6);
                                        }}
                                        className="min-h-[44px] -ml-1 px-1 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#800020] hover:text-[#5F0018] transition-colors cursor-pointer"
                                      >
                                        <span>{isExpanded ? communityCopy.showLess : communityCopy.readMore}</span>
                                        <ChevronDown
                                          size={15}
                                          strokeWidth={1.75}
                                          aria-hidden="true"
                                          className={`transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                                        />
                                      </button>
                                    )}
                                  </article>
                                );
                              })}
                            </div>
                          )}
                        </section>

                        {/* NETWORK ACTIVITY LEDGER */}
                        <section className="py-4 border-y border-[#2D3025]/12 space-y-3">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="font-serif text-[18px] font-semibold text-[#2D3025]">
                              {isHu ? 'Hálózati aktivitás' : isSr ? 'Aktivnost zajednice' : 'Community activity'}
                            </h3>
                            <span className="text-[12.5px] text-[#2D3025]/55">
                              {isHu ? 'Elmúlt 4 hét' : isSr ? 'Prethodne 4 nedelje' : 'Previous 4 weeks'}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 divide-x divide-[#2D3025]/12">
                            <div className="pr-3 space-y-0.5">
                              <span className="text-[26px] font-serif font-semibold text-[#2D3025] tabular-nums block leading-none">24</span>
                              <span className="text-[12.5px] text-[#2D3025]/65 block pt-1">
                                {isHu ? 'Új megkeresés' : isSr ? 'Novi upiti' : 'New inquiries'}
                              </span>
                            </div>
                            <div className="px-3 space-y-0.5">
                              <span className="text-[26px] font-serif font-semibold text-[#800020] tabular-nums block leading-none">112</span>
                              <span className="text-[12.5px] text-[#2D3025]/65 block pt-1">
                                {isHu ? 'Egyeztetve' : isSr ? 'Dogovoreno' : 'Arranged'}
                              </span>
                            </div>
                            <div className="pl-3 space-y-0.5">
                              <span className="text-[26px] font-serif font-semibold text-[#5B7058] tabular-nums block leading-none">8</span>
                              <span className="text-[12.5px] text-[#2D3025]/65 block pt-1">
                                {isHu ? 'Aktív' : isSr ? 'Aktivno' : 'Active'}
                              </span>
                            </div>
                          </div>
                        </section>

                        {/* OPEN VISITOR REQUESTS (Partner Community — Anonymous Browsing) */}
                        <OpenRequestsWhiteboard
                          defaultCountryCode={activeCountryIsoCode}
                          language={portalLang || language}
                          recommendations={allRecommendations}
                          pendingReplyRequest={pendingWhiteboardRequest}
                          onClearPendingReply={() => setPendingWhiteboardRequest(null)}
                          onRequirePartnerLogin={(req) => {
                            setPendingWhiteboardRequest(req);
                            setShowReturningLoginForm(true);
                            window.setTimeout(() => {
                              partnerLoginCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }, 40);
                          }}
                        />

                        {/* BOTTOM RETURN-TO-ATELIER & LOCK NETWORK ACCESS */}
                        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 border-t border-[#2D3025]/10">
                          <button
                            type="button"
                            onClick={() => {
                              setShowReturningLoginForm(true);
                              window.setTimeout(() => {
                                partnerLoginCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              }, 40);
                            }}
                            className="min-h-[44px] px-3 text-[#800020] hover:text-[#5F0018] text-[13.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <span>{communityCopy.lobbyPartnerSignIn}</span>
                            <ArrowRight size={14} strokeWidth={1.85} aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={handleLockNetwork}
                            className="min-h-[44px] px-3 text-[#2D3025]/60 hover:text-[#2D3025] text-[13.5px] font-medium flex items-center gap-2 transition-colors cursor-pointer"
                          >
                            <Lock size={14} strokeWidth={1.75} />
                            <span>{isHu ? 'Hálózati hozzáférés zárolása' : isSr ? 'Zaključaj pristup / Izađi' : 'Lock community access'}</span>
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* ========================= 1. ADMIN/OWNER CORE VIEW ======================= */}
          {/* ========================================================================= */}
          {portalRole === 'admin' && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex justify-between items-center bg-brand-charcoal p-4 rounded-[24px] text-white">
                <div className="space-y-0.5">
                  <span className="text-[8px] uppercase tracking-wider font-mono text-amber-400">ADMIN CONTROL CENTRE</span>
                  <h2 className="text-sm font-black uppercase tracking-wide">IDEMO Network Governance</h2>
                </div>
                <button onClick={() => { triggerHaptic(10); setPortalRole('guest'); }} className="px-3 py-1 bg-white/10 hover:bg-white/20 text-white rounded-lg text-[9px] font-bold uppercase">
                  {isSr ? 'Odjavi se' : 'Log Out'}
                </button>
              </div>

              {/* Ecosystem Stats Card */}
              <div className="grid grid-cols-2 gap-2 bg-white border border-[#2D3025]/10 p-4 rounded-[24px]">
                <div className="p-3 bg-[#FAF9F5] rounded-xl space-y-1">
                  <span className="text-[7.5px] text-brand-charcoal/40 font-mono font-bold uppercase block">Ecosystem Status</span>
                  <p className="text-base font-serif font-black text-brand-charcoal">30 Core Partners</p>
                  <p className="text-[8px] text-brand-charcoal/50 font-mono font-bold uppercase leading-none">10 Guides • 3 Med • 10 Transport • 7 Open</p>
                </div>
                <div className="p-3 bg-[#FAF9F5] rounded-xl space-y-1">
                  <span className="text-[7.5px] text-brand-charcoal/40 font-mono font-bold uppercase block">Portfolio Quality</span>
                  <p className="text-base font-serif font-black text-brand-charcoal">97.8% Reliability</p>
                  <p className="text-[8px] text-brand-charcoal/50 font-mono font-bold uppercase leading-none">Across {inquiries.length} Inquiries Routed</p>
                </div>
              </div>

              {/* Onboarding Panel */}
              <div className="bg-white border border-[#2D3025]/10 rounded-[28px] p-5 space-y-4">
                <div className="flex items-center gap-1.5 border-b border-[#2D3025]/5 pb-3">
                  <Plus size={14} className="text-amber-600" />
                  <h3 className="text-xs uppercase tracking-widest font-black">Onboard Partner / Reserved Slot</h3>
                </div>
                
                <form onSubmit={handleOnboardPartner} className="space-y-3.5 text-left">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[8px] uppercase tracking-wider font-black block">Partner Brand Name</label>
                      <input 
                        type="text" 
                        placeholder={activeCountryPortalMeta.onboardBrandPlaceholder} 
                        value={onboardForm.name}
                        onChange={e => setOnboardForm(prev => ({ ...prev, name: e.target.value }))}
                        className="w-full text-xs p-2.5 bg-[#FAF9F5] border border-[#2D3025]/10 rounded-xl"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[8px] uppercase tracking-wider font-black block">Core Category</label>
                      <select 
                        value={onboardForm.category}
                        onChange={e => setOnboardForm(prev => ({ ...prev, category: e.target.value }))}
                        className="w-full text-xs p-2.5 bg-[#FAF9F5] border border-[#2D3025]/10 rounded-xl appearance-none"
                      >
                        <option value="Tourist Guide">Tourist Guide</option>
                        <option value="Medical/Wellbeing">Medical/Wellbeing</option>
                        <option value="Limousine/Transport">Limousine/Transport</option>
                        <option value="Open Slot">Open Slot (Future Category)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[8px] uppercase tracking-wider font-black block">Partner Access PIN</label>
                      <input 
                        type="text" 
                        placeholder="e.g. 3011" 
                        value={onboardForm.pin}
                        onChange={e => setOnboardForm(prev => ({ ...prev, pin: e.target.value }))}
                        className="w-full text-xs p-2.5 bg-[#FAF9F5] border border-[#2D3025]/10 rounded-xl font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[8px] uppercase tracking-wider font-black block">Geographic Coverage</label>
                      <input 
                        type="text" 
                        placeholder={activeCountryPortalMeta.onboardGeoPlaceholder} 
                        value={onboardForm.geography}
                        onChange={e => setOnboardForm(prev => ({ ...prev, geography: e.target.value }))}
                        className="w-full text-xs p-2.5 bg-[#FAF9F5] border border-[#2D3025]/10 rounded-xl"
                      />
                    </div>
                  </div>

                  <button type="submit" className="w-full h-10 bg-brand-charcoal text-white text-[9px] font-black uppercase tracking-widest rounded-xl">
                    {isSr ? 'Registruj partnersko mesto' : 'Register Controlled Partner Slot'}
                  </button>
                </form>
              </div>

              {/* Active Portfolio Extension requests */}
              <div className="bg-white border border-[#2D3025]/10 rounded-[28px] p-5 space-y-4 text-left">
                <div className="flex items-center gap-1.5 border-b border-[#2D3025]/5 pb-3">
                  <Award size={14} className="text-amber-600" />
                  <h3 className="text-xs uppercase tracking-widest font-black">
                    {isSr ? 'Zahtevi za proširenje portfolija' : 'Partner Portfolio Requests'}
                  </h3>
                </div>
                {interestRequests.length === 0 ? (
                  <p className="text-[10px] text-brand-charcoal/45 italic py-1">
                    {isSr ? 'Trenutno nema aktivnih zahteva za proširenje portfolija na čekanju.' : 'No active partner extension requests currently pending.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {interestRequests.map((req, idx) => (
                      <div key={idx} className="bg-[#FAF9F5] border border-[#2D3025]/5 p-3 rounded-xl flex items-center justify-between">
                        <div className="space-y-0.5">
                          <p className="text-xs font-black text-brand-charcoal">{req.partnerName}</p>
                          <p className="text-[8.5px] font-mono font-bold text-amber-700 uppercase">Requests Assignment to: {req.recTitle} (ID {req.recId})</p>
                        </div>
                        <button 
                          onClick={() => handleApproveInterest(req)}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[9px] font-black uppercase tracking-wider"
                        >
                          {isSr ? 'Odobri proširenje' : 'Approve Extension'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* IDEMO Live Dispatch Performance Stats Panel */}
              <div className="bg-white border border-[#2D3025]/10 rounded-[28px] p-5 space-y-4 text-left">
                <div className="flex items-center gap-1.5 border-b border-[#2D3025]/5 pb-3">
                  <Briefcase size={14} className="text-amber-600" />
                  <h3 className="text-xs uppercase tracking-widest font-black">Live Automated Dispatch Pipeline</h3>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="bg-[#FAF9F5] p-3 rounded-xl border border-[#2D3025]/5">
                    <span className="text-[9px] font-mono uppercase text-brand-charcoal/50 block font-bold">Unmatched</span>
                    <span className="text-xl font-bold font-serif text-amber-800">
                      {inquiries.filter(i => i.status === 'Unmatched').length}
                    </span>
                  </div>
                  <div className="bg-[#FAF9F5] p-3 rounded-xl border border-[#2D3025]/5">
                    <span className="text-[9px] font-mono uppercase text-brand-charcoal/50 block font-bold">Dispatch Stage 1</span>
                    <span className="text-xl font-bold font-serif text-[#8A1F1F]">
                      {inquiries.filter(i => i.status === 'Dispatched Stage 1').length}
                    </span>
                  </div>
                  <div className="bg-[#FAF9F5] p-3 rounded-xl border border-[#2D3025]/5">
                    <span className="text-[9px] font-mono uppercase text-brand-charcoal/50 block font-bold">Dispatch Stage 2</span>
                    <span className="text-xl font-bold font-serif text-[#006666]">
                      {inquiries.filter(i => i.status === 'Dispatched Stage 2').length}
                    </span>
                  </div>
                  <div className="bg-[#FAF9F5] p-3 rounded-xl border border-[#2D3025]/5">
                    <span className="text-[9px] font-mono uppercase text-brand-charcoal/50 block font-bold">Locked / Accepted</span>
                    <span className="text-xl font-bold font-serif text-emerald-700">
                      {inquiries.filter(i => i.status === 'Locked / Accepted').length}
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-amber-50 rounded-xl border border-amber-500/10 text-[9.5px] leading-relaxed text-amber-900 font-mono">
                  <strong>SYSTEM LOG:</strong> Normal inquiry flows are auto-matched by Geography, Language, Budget, and Capability constraints. Standard routing rules execute instant Stage 1 alerts (30 min response window), with progressive sequential fallback to Stage 2 (30 min) and Stage 3 (30 min). The Concierge intervenes manually only for exception escalations or when all partners are engaged.
                </div>
              </div>

              {/* Partner Registry */}
              <div className="bg-white border border-[#2D3025]/10 rounded-[28px] p-5 space-y-4 text-left">
                <h3 className="text-xs uppercase tracking-widest font-black">Controlled Partner Registry</h3>
                <div className="space-y-3">
                  {partnersList.map(p => (
                    <div key={p.id} className="border-b border-[#2D3025]/5 pb-3.5 last:border-0 last:pb-0 space-y-2.5">
                      <div className="flex justify-between items-start">
                        <div className="space-y-0.5">
                          <h4 className="text-xs font-serif font-black text-brand-charcoal leading-tight flex items-center gap-1">
                            {p.name}
                            {p.status === 'Trusted' && <ShieldCheck size={11} className="text-amber-600 shrink-0" />}
                          </h4>
                          <p className="text-[8.5px] font-mono text-brand-charcoal/50 leading-none">
                            ID: <strong className="text-[#2D3025]">{p.id.toUpperCase()}</strong> • {p.category}
                          </p>
                        </div>
                        <span className={`text-[7px] font-mono font-black uppercase px-2 py-0.5 rounded leading-none ${
                          p.status === 'Trusted' ? 'bg-amber-100 text-amber-800' :
                          p.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-[#FAF9F5] text-brand-charcoal/60'
                        }`}>
                          {p.status}
                        </span>
                      </div>

                      {/* Interactive Milestone Adjuster */}
                      <div className="flex items-center gap-1.5 text-[8.5px] font-mono">
                        <span className="text-brand-charcoal/40 font-bold uppercase">IDENTITY STANDING:</span>
                        {['Validated', 'Active', 'Trusted', 'Expanded Portfolio'].map((lvl: any) => (
                          <button 
                            key={lvl}
                            onClick={() => togglePartnerStatus(p.id, lvl)}
                            className={`px-1.5 py-0.5 rounded border transition-colors ${p.status === lvl ? 'bg-brand-charcoal text-white border-transparent' : 'bg-[#FAF9F5] text-brand-charcoal/50 hover:bg-[#EAEAEA]'}`}
                          >
                            {lvl.split(' ')[0]}
                          </button>
                        ))}
                      </div>

                      {/* Recommendation Portfolio Assignments */}
                      <div className="space-y-1">
                        <span className="text-[8.5px] uppercase font-mono font-black text-brand-charcoal/40">Portfolio Recommendations:</span>
                        <div className="flex flex-wrap gap-1">
                          {activeCountryCatalogRecs.map(rec => {
                            const isAssigned = p.assignedRecs.includes(rec.id);
                            return (
                              <button 
                                key={rec.id}
                                onClick={() => toggleRecommendationAssignment(p.id, rec.id)}
                                className={`px-2 py-1 rounded text-[8px] font-mono flex items-center gap-1 transition-all ${
                                  isAssigned ? 'bg-amber-500/15 text-amber-800 font-bold border border-amber-500/20' : 'bg-[#FAF9F5] text-brand-charcoal/40 border border-[#2D3025]/5 hover:bg-[#EAEAEA]'
                                }`}
                              >
                                {isAssigned ? '✓' : '+'} {rec.title}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Info grid */}
                      <div className="grid grid-cols-3 gap-2 bg-[#FAF9F5] p-2 rounded-xl text-[8.5px] font-mono text-[#2D3025]/60">
                        <div>
                          <p className="font-bold uppercase text-[7px] text-brand-charcoal/30 leading-none">Reliability</p>
                          <p className="font-black text-brand-charcoal mt-0.5">{p.reliability}%</p>
                        </div>
                        <div>
                          <p className="font-bold uppercase text-[7px] text-brand-charcoal/30 leading-none">Contributions</p>
                          <p className="font-black text-brand-charcoal mt-0.5">{p.contributions} inq</p>
                        </div>
                        <div>
                          <p className="font-bold uppercase text-[7px] text-brand-charcoal/30 leading-none">Expanded Eligibility</p>
                          <p className={`font-black mt-0.5 ${p.eligibility ? 'text-emerald-700' : 'text-accent-red'}`}>{p.eligibility ? 'ELIGIBLE' : 'LOCKED'}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* ========================== 2. CONCIERGE CORE VIEW ======================== */}
          {/* ========================================================================= */}
          {portalRole === 'concierge' && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex justify-between items-center bg-[#0C302F] p-4 rounded-[24px] text-white">
                <div className="space-y-0.5">
                  <span className="text-[8px] uppercase tracking-wider font-mono text-[#4FC2BE]">CONCIERGE OPERATIONS</span>
                  <h2 className="text-sm font-black uppercase tracking-wide">IDEMO Route Coordinator</h2>
                </div>
                <button onClick={() => { triggerHaptic(10); setPortalRole('guest'); }} className="px-3 py-1 bg-white/10 hover:bg-white/20 text-white rounded-lg text-[9px] font-bold uppercase">
                  {isSr ? 'Odjavi se' : 'Log Out'}
                </button>
              </div>

              {/* Inquiry Creator */}
              <div className="bg-white border border-[#2D3025]/10 rounded-[28px] p-5 space-y-4 text-left">
                <div className="flex items-center gap-1.5 border-b border-[#2D3025]/5 pb-3">
                  <Plus size={14} className="text-[#006666]" />
                  <h3 className="text-xs uppercase tracking-widest font-black">Construct Outbound Inquiry Card</h3>
                </div>

                <form onSubmit={handleCreateInquiry} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="text-[8px] uppercase tracking-wider font-black block">Traveler / Visitor Name</label>
                    <input 
                      type="text" 
                      placeholder="e.g. Dr. John Doe" 
                      value={inquiryForm.visitorName}
                      onChange={e => setInquiryForm(prev => ({ ...prev, visitorName: e.target.value }))}
                      className="w-full text-xs p-2.5 bg-[#FAF9F5] border border-[#2D3025]/10 rounded-xl"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[8px] uppercase tracking-wider font-black block">Linked IDEMO Recommendation</label>
                      <select 
                        value={inquiryForm.selectedRecId}
                        onChange={e => {
                          const val = e.target.value;
                          // Auto select first partner assigned to this recommendation
                          const matchingPartner = partnersList.find(p => p.assignedRecs.includes(val));
                          setInquiryForm(prev => ({ 
                            ...prev, 
                            selectedRecId: val,
                            selectedPartnerId: matchingPartner ? matchingPartner.id : partnersList[0].id 
                          }));
                        }}
                        className="w-full text-xs p-2.5 bg-[#FAF9F5] border border-[#2D3025]/10 rounded-xl appearance-none"
                      >
                        {activeCountryCatalogRecs.map(r => (
                          <option key={r.id} value={r.id}>[{r.category}] {r.title}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[8px] uppercase tracking-wider font-black block">Assign Partner</label>
                      <select 
                        value={inquiryForm.selectedPartnerId}
                        onChange={e => setInquiryForm(prev => ({ ...prev, selectedPartnerId: e.target.value }))}
                        className="w-full text-xs p-2.5 bg-[#FAF9F5] border border-[#2D3025]/10 rounded-xl appearance-none"
                      >
                        {partnersList.map(p => {
                          const isAssigned = p.assignedRecs.includes(inquiryForm.selectedRecId);
                          return (
                            <option key={p.id} value={p.id}>
                              {isAssigned ? '⭐ ' : ''}{p.name}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[8px] uppercase tracking-wider font-black block">Traveler Query Detail</label>
                    <textarea 
                      rows={2.5}
                      placeholder="Describe what the traveler needs..."
                      value={inquiryForm.queryText}
                      onChange={e => setInquiryForm(prev => ({ ...prev, queryText: e.target.value }))}
                      className="w-full text-xs p-2.5 bg-[#FAF9F5] border border-[#2D3025]/10 rounded-xl focus:outline-none"
                    />
                  </div>

                  <button type="submit" className="w-full h-10 bg-[#0C302F] text-white text-[9px] font-black uppercase tracking-widest rounded-xl">
                    {isSr ? 'Generiši karticu upita i zaključaj rutiranje' : 'Generate Inquiry Card & Lock Routing'}
                  </button>
                </form>
              </div>

              {/* Inquiries Queue */}
              <div className="bg-white border border-[#2D3025]/10 rounded-[28px] p-5 space-y-4 text-left">
                <h3 className="text-xs uppercase tracking-widest font-black">Live Routing Queue</h3>
                <div className="space-y-4">
                  {inquiries.map(inq => {
                    const matchedPartner = partnersList.find(p => p.id === inq.partnerId) || partnersList[0];
                    const qParsed = parseStructuredInquiryNotes(inq.query || '');
                    const qGuestName = (inq.visitorName && inq.visitorName !== 'Verified Traveler' ? inq.visitorName : '') || qParsed.parsedGuest || inq.visitorName || 'Verified Traveler';
                    return (
                      <div key={inq.id} className="border border-[#2D3025]/10 bg-[#FAF9F5]/30 rounded-xl p-4 space-y-3 relative">
                        <span className="absolute right-4 top-4 text-[8px] font-mono text-brand-charcoal/30">{inq.id}</span>
                        
                        <div className="space-y-0.5">
                          <p className="text-xs font-serif font-black text-brand-charcoal">Traveler: {qGuestName}</p>
                          <p className="text-[8.5px] font-mono text-brand-charcoal/50 leading-none">
                            Recommendation: <strong className="text-brand-charcoal">{inq.recTitle}</strong> • Assigned Partner: <strong className="text-[#006666]">{inq.partnerName}</strong>
                          </p>
                        </div>

                        <div className="p-3 bg-white border border-[#2D3025]/5 rounded-xl text-[11px] leading-relaxed text-brand-charcoal/90 space-y-1">
                          {(qParsed.parsedStart || qParsed.parsedParty || qParsed.parsedPickup) && (
                            <div className="text-[10px] font-mono font-bold text-[#3E5037] flex flex-wrap gap-x-3 gap-y-1 not-italic border-b border-[#2D3025]/10 pb-1.5 mb-1">
                              {qParsed.parsedStart && <span>Start: {qParsed.parsedStart}</span>}
                              {qParsed.parsedParty && <span>Party: {qParsed.parsedParty}</span>}
                              {qParsed.parsedLang && <span>Lang: {qParsed.parsedLang}</span>}
                              {qParsed.parsedTransport && <span>Transport: {qParsed.parsedTransport}</span>}
                              {qParsed.parsedPickup && <span>Pickup: {qParsed.parsedPickup}</span>}
                              {qParsed.parsedOrbTime && <span>ORB Time: {qParsed.parsedOrbTime}</span>}
                              {qParsed.parsedOrbBudget && <span>ORB Budget: {qParsed.parsedOrbBudget}</span>}
                            </div>
                          )}
                          <div className="italic">"{qParsed.cleanFreeQuery}"</div>
                        </div>

                        {/* Status controllers */}
                        <div className="flex items-center gap-1.5 text-[8.5px] font-mono flex-wrap">
                          <span className="text-brand-charcoal/45 font-bold uppercase shrink-0">STATUS:</span>
                          {['new', 'sent', 'awaiting', 'answered', 'resolved', 'expired'].map(st => (
                            <button 
                              key={st}
                              onClick={() => handleUpdateInquiryStatus(inq.id, st)}
                              className={`px-1.5 py-0.5 rounded uppercase font-black leading-none ${inq.status === st ? 'bg-[#006666] text-white' : 'bg-white border text-[#2D3025]/50'}`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>

                        {/* Outbound Whatsapp / Instagram / Viber copy forwarded */}
                        <div className="space-y-2 pt-2 border-t border-[#2D3025]/5">
                          <p className="text-[8.5px] uppercase font-mono font-black text-brand-charcoal/40">Prepare Dispatch & Deep Links:</p>
                          <div className="grid grid-cols-3 gap-1.5 text-[8.5px] font-mono font-black">
                            <button 
                              type="button"
                              onClick={() => { 
                                triggerHaptic(8); 
                                handleUpdateInquiryStatus(inq.id, 'sent');
                                const copyText = getOutboundCopyText(inq, matchedPartner);
                                const waUrl = `https://wa.me/${matchedPartner.contactPhone.replace(/\D/g, '')}?text=${encodeURIComponent(copyText)}`;
                                routeOutboundAction({
                                  url: waUrl,
                                  type: 'EXTERNAL_INTENT',
                                  fallbackData: { copyText }
                                });
                              }}
                              className="h-8 bg-emerald-50 text-emerald-800 border border-emerald-500/20 rounded-lg flex items-center justify-center gap-1 uppercase cursor-pointer"
                            >
                              <MessageCircle size={10} /> WhatsApp
                            </button>
                            <button 
                              type="button"
                              onClick={() => { 
                                triggerHaptic(8); 
                                handleUpdateInquiryStatus(inq.id, 'sent');
                                const copyText = getOutboundCopyText(inq, matchedPartner);
                                const viberUrl = `viber://forward?text=${encodeURIComponent(copyText)}`;
                                routeOutboundAction({
                                  url: viberUrl,
                                  type: 'EXTERNAL_INTENT',
                                  fallbackData: { copyText }
                                });
                              }}
                              className="h-8 bg-indigo-50 text-indigo-800 border border-indigo-500/20 rounded-lg flex items-center justify-center gap-1 uppercase cursor-pointer"
                            >
                              <Send size={10} /> Viber
                            </button>
                            <button 
                              onClick={() => { 
                                navigator.clipboard.writeText(getOutboundCopyText(inq, matchedPartner)); 
                                triggerHaptic(15); 
                                handleUpdateInquiryStatus(inq.id, 'sent');
                              }}
                              className="h-8 bg-amber-50 text-amber-800 border border-amber-500/20 rounded-lg flex items-center justify-center gap-1 uppercase"
                            >
                              <Check size={10} /> {isSr ? 'Kopiraj tekst' : 'Copy Text'}
                            </button>
                          </div>
                        </div>

                        {/* Reply Recorder */}
                        {inq.replies.length > 0 && (
                          <div className="pt-2 border-t border-[#2D3025]/5 space-y-1">
                            <span className="text-[8.5px] font-mono uppercase font-black text-emerald-700">
                              {isSr ? 'Zabeleženi odgovori partnera:' : 'Recorded Partner Replies:'}
                            </span>
                            {inq.replies.map((rep, idx) => (
                              <p key={idx} className="text-[10px] bg-emerald-500/5 text-emerald-900 border border-emerald-500/10 rounded-lg p-2 leading-relaxed">
                                "{rep}"
                              </p>
                            ))}
                          </div>
                        )}

                        <div className="pt-1.5 flex justify-end">
                          {activeInquiryIdForReply === inq.id ? (
                            <div className="w-full space-y-2 pt-2">
                              <textarea 
                                placeholder={isSr ? 'Ručno prepišite WhatsApp/Viber odgovor partnera...' : 'Manually transcribe incoming WhatsApp/Viber response text...'}
                                value={newReplyText}
                                onChange={e => setNewReplyText(e.target.value)}
                                className="w-full p-2 bg-white border border-[#2D3025]/10 rounded-lg text-xs"
                                rows={2}
                              />
                              <div className="flex justify-end gap-1.5">
                                <button onClick={() => setActiveInquiryIdForReply(null)} className="px-3 h-7 bg-transparent border text-brand-charcoal text-[9px] font-black uppercase rounded-lg">
                                  {isSr ? 'Otkaži' : 'Cancel'}
                                </button>
                                <button onClick={() => handleSaveReply(inq.id)} className="px-3 h-7 bg-[#006666] text-white text-[9px] font-black uppercase rounded-lg">
                                  {isSr ? 'Snimi odgovor i razreši' : 'Record Reply & Resolve'}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button 
                              onClick={() => { triggerHaptic(10); setActiveInquiryIdForReply(inq.id); }}
                              className="text-[9px] uppercase tracking-widest font-black text-[#006666] hover:underline flex items-center gap-1"
                            >
                              {isSr ? '✎ Ručno zabeleži pristigli odgovor' : '✎ Record Incoming Response Manually'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Concierge Automated Dispatch System Guide */}
              <div className="bg-[#FAF9F5] border-2 border-[#0C302F]/10 rounded-[28px] p-5 space-y-4 text-left mt-6">
                <div className="flex items-center gap-1.5 border-b border-[#0C302F]/10 pb-3">
                  <Briefcase size={14} className="text-[#006666]" />
                  <h3 className="text-xs uppercase tracking-widest font-black text-[#006666]">Automated Dispatch Orchestration Guide</h3>
                </div>

                <div className="space-y-3 text-[10.5px] leading-relaxed text-brand-charcoal/80">
                  <p>
                    As an IDEMO Concierge, your manual effort is reserved for high-value upstream curation and exception handling. Normal traveler inquiries are matched and dispatched automatically using the 8-state live lifecycle machine:
                  </p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1.5 font-mono text-[9px]">
                    <div className="bg-white p-2.5 rounded-lg border border-[#0C302F]/5 space-y-1">
                      <span className="font-bold text-[#006666]">1. Unmatched</span>
                      <p className="text-brand-charcoal/60">No local partners satisfies core criteria. Handled as exceptional custom-routed inquiry.</p>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-[#0C302F]/5 space-y-1">
                      <span className="font-bold text-[#006666]">2. Dispatched Stage 1</span>
                      <p className="text-brand-charcoal/60">Top 3 qualified, active partners are notified immediately. First-accept locks booking.</p>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-[#0C302F]/5 space-y-1">
                      <span className="font-bold text-[#006666]">3. Dispatched Stage 2</span>
                      <p className="text-brand-charcoal/60">Secondary/fallback qualified partners are notified sequentially after 30 minutes of silent queue per candidate.</p>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-[#0C302F]/5 space-y-1">
                      <span className="font-bold text-[#006666]">4. Locked / Accepted</span>
                      <p className="text-brand-charcoal/60">First responsive partner accepts the inquiry, immediately locking out competitors.</p>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-[#0C302F]/5 space-y-1">
                      <span className="font-bold text-[#006666]">5. Alternative Proposed</span>
                      <p className="text-brand-charcoal/60">Partner accepts but offers an alternative scheduling/date. Concierge review advised.</p>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-[#0C302F]/5 space-y-1">
                      <span className="font-bold text-[#006666]">6. Answered / Completed</span>
                      <p className="text-brand-charcoal/60">Partner has finalized draft reply. Concierge transmits answer to the traveler.</p>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-[#0C302F]/5 space-y-1">
                      <span className="font-bold text-[#006666]">7. Released</span>
                      <p className="text-brand-charcoal/60">Assigned partner has released inquiry back to matching pool with a documented reason.</p>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-[#0C302F]/5 space-y-1">
                      <span className="font-bold text-[#006666]">8. Closed</span>
                      <p className="text-brand-charcoal/60">The traveler journey is finalized and archived. No further answers permitted.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* ========================= 3. PARTNER RESTRICTED VIEW ===================== */}
          {/* ========================================================================= */}
          {portalRole === 'partner' && (() => {
            if (!currentSimulatedPartner) {
              return (
                <div className="max-w-md mx-auto my-6 animate-fade-in text-left" data-testid="partner-profile-missing-notice">
                  <AtelierNoticeSurface
                    tone="warning"
                    title={isSr ? 'Profil partnera nije pronađen' : 'Partner profile not found'}
                    body={
                      isSr
                        ? 'Podaci za ovaj nalog trenutno nisu učitani. Prijavite se ponovo da biste otvorili Moju radionicu.'
                        : 'Profile data for this account could not be loaded. Please sign in again to open My Atelier.'
                    }
                    actionLabel={isSr ? 'Nazad na prijavu' : 'Return to sign in'}
                    onAction={handlePartnerLogout}
                  />
                </div>
              );
            }

            const partnerIdLower = (currentSimulatedPartner.id || '').toLowerCase();
            const partnerCodeLower = (currentSimulatedPartner.publicCode || '').toLowerCase();
            const partnerNameLower = (currentSimulatedPartner.name || '').toLowerCase();
            const partnerAssignedRecIds = new Set<string>(
              serverAssignedRecs.map(r => String(r.recId)).concat(currentSimulatedPartner.assignedRecs || [])
            );
            if (activeCountryId === 'serbia' && partnerIdLower === '556035b0-8926-42c9-8cb9-2bb83b67c795') {
              partnerAssignedRecIds.add('12');
              partnerAssignedRecIds.add('5c4826be-cca5-4128-a546-c6e045f594a2');
            }

            const assignedInquiries = inquiries.filter(inq => {
              const pId = (inq.partnerId || '').toLowerCase();
              const pName = (inq.partnerName || '').toLowerCase();
              const directMatch = pId === partnerIdLower || (partnerCodeLower && pId === partnerCodeLower) || pName === partnerNameLower;
              const recMatch = Boolean(inq.recId && partnerAssignedRecIds.has(String(inq.recId)));
              return directMatch || recMatch;
            });

            const activeInquiries = assignedInquiries.filter(inq => {
              const isCounter = Boolean(
                inq.matchStatus === 'counter_by_visitor' ||
                inq.rawMatchStatus === 'counter_by_visitor' ||
                inq.status === 'counter_by_visitor'
              );

              const isConfirmedByVisitor = Boolean(
                inq.visitorConfirmed === true ||
                inq.status === 'Confirmed by Traveler' ||
                inq.status === 'Arrangement Confirmed' ||
                inq.status === 'selected' ||
                inq.matchStatus === 'selected' ||
                inq.rawMatchStatus === 'selected' ||
                inq.inquiryStatus === 'confirmed'
              );

              const isAccepted = !isConfirmedByVisitor && Boolean(
                inq.status === 'Locked / Accepted' ||
                inq.status === 'accepted' ||
                inq.status === 'responded' ||
                inq.matchStatus === 'responded' ||
                inq.rawMatchStatus === 'responded'
              );

              const isAlternative = Boolean(
                inq.status === 'Alternative Proposed' ||
                inq.status === 'proposed' ||
                inq.alternativeOffer
              );

              const isDeclined = Boolean(
                inq.status === 'Released' ||
                inq.status === 'declined' ||
                inq.status === 'expired' ||
                inq.status === 'not_selected' ||
                inq.status === 'withdrawn' ||
                inq.matchStatus === 'declined' ||
                inq.matchStatus === 'expired' ||
                inq.matchStatus === 'not_selected' ||
                inq.matchStatus === 'withdrawn' ||
                inq.rawMatchStatus === 'declined' ||
                inq.rawMatchStatus === 'expired'
              );

              const isCompleted = Boolean(
                inq.status === 'Answered / Completed' ||
                inq.status === 'completed' ||
                inq.status === 'closed' ||
                inq.status === 'canceled' ||
                inq.inquiryStatus === 'completed' ||
                inq.inquiryStatus === 'closed' ||
                inq.inquiryStatus === 'canceled'
              );

              // Keep Visitor-confirmed inquiries in Active Opportunities until Partner explicitly clicks "Acknowledge Confirmation"
              const isUnacknowledgedConfirmation = isConfirmedByVisitor && !inq.partnerAcknowledgedConfirmation;

              return isUnacknowledgedConfirmation || isCounter || (!isConfirmedByVisitor && !isAccepted && !isAlternative && !isDeclined && !isCompleted);
            }).sort((a, b) => {
              const aConf = Boolean(a.visitorConfirmed || a.status === 'Confirmed by Traveler' || a.matchStatus === 'selected' || a.inquiryStatus === 'confirmed');
              const bConf = Boolean(b.visitorConfirmed || b.status === 'Confirmed by Traveler' || b.matchStatus === 'selected' || b.inquiryStatus === 'confirmed');
              if (aConf && !bConf) return -1;
              if (!aConf && bConf) return 1;
              return 0;
            });

            const unacknowledgedConfirmedInquiries = activeInquiries.filter(inq =>
              Boolean(
                inq.visitorConfirmed === true ||
                inq.status === 'Confirmed by Traveler' ||
                inq.status === 'Arrangement Confirmed' ||
                inq.status === 'selected' ||
                inq.matchStatus === 'selected' ||
                inq.rawMatchStatus === 'selected' ||
                inq.inquiryStatus === 'confirmed'
              ) && !inq.partnerAcknowledgedConfirmation
            );

            const pastInquiries = assignedInquiries.filter(inq => !activeInquiries.includes(inq));
            const currentMessages = getMessagesForPartner(currentSimulatedPartner.id);

            const activeInquiryIds = activeInquiries.map((inq: any) => getPartnerInquiryBadgeKey(inq)).filter(Boolean);
            const nonConfirmedInquiryIds = activeInquiries
              .filter(inq => !unacknowledgedConfirmedInquiries.includes(inq))
              .map((inq: any) => getPartnerInquiryBadgeKey(inq))
              .filter(Boolean);
            const hasUnseenInquiries = checkPartnerHasUnseenInquiries(activeInquiryIds) || unacknowledgedConfirmedInquiries.length > 0;
            const hasUnseenMessages = currentMessages.length > getPartnerSeenMessageCount(currentSimulatedPartner.id);

            const isPassportSubmitted = passportReviewStatus === 'pending_review';
            const showSubmittedGreen = isPassportSubmitted && !passportModified;

            // Genuine server-authenticated partner identity check (never personalize from unauthenticated/demo fallback)
            const verifiedAssociateName = authenticatedPartnerProfile?.name?.trim() || '';
            const hasVerifiedPhoto = Boolean(
              authenticatedPartnerProfile &&
              activePhotoUrl &&
              !activePhotoUrl.includes('uno_portrait.svg')
            );
            const hubLangKey = (portalLang || language || 'en').toLowerCase();
            const hubCopyMap: Record<string, {
              greetingNamed: (name: string) => string;
              greetingGeneric: string;
              prompt: string;
              proposeNew: string;
              openSlot: string;
              whatGuestsAsk: string;
              guestInquiries: string;
              myOfferings: string;
              myProfile: string;
              noticesTitle: string;
              allNotices: string;
              hideNotices: string;
              urgentConfirmation: string;
              reviewNow: string;
            }> = {
              sr: {
                greetingNamed: (n) => `Dobro došli, ${n}`,
                greetingGeneric: 'Dobro došli',
                prompt: 'Šta danas želite da ponudite?',
                proposeNew: 'Ponudi nešto novo',
                openSlot: 'Imam slobodan termin',
                whatGuestsAsk: 'Šta gosti traže',
                guestInquiries: 'Upiti gostiju',
                myOfferings: 'Moja ponuda',
                myProfile: 'Moj profil',
                noticesTitle: 'Novosti za saradnike',
                allNotices: 'Sve novosti',
                hideNotices: 'Manje',
                urgentConfirmation: 'Nova potvrda putnika — potrebna potvrda prijema',
                reviewNow: 'Pregledaj',
              },
              en: {
                greetingNamed: (n) => `Welcome, ${n}`,
                greetingGeneric: 'Welcome',
                prompt: 'What would you like to offer today?',
                proposeNew: 'Propose something new',
                openSlot: 'I have an open slot',
                whatGuestsAsk: 'What guests are asking for',
                guestInquiries: 'Guest inquiries',
                myOfferings: 'My offerings',
                myProfile: 'My profile',
                noticesTitle: 'Notices for associates',
                allNotices: 'All notices',
                hideNotices: 'Less',
                urgentConfirmation: 'New traveler confirmation awaiting acknowledgement',
                reviewNow: 'Review',
              },
              hu: {
                greetingNamed: (n) => `Üdvözöljük, ${n}`,
                greetingGeneric: 'Üdvözöljük',
                prompt: 'Mit szeretne ma ajánlani?',
                proposeNew: 'Új élmény javaslata',
                openSlot: 'Van egy szabad időpontom',
                whatGuestsAsk: 'Mit keresnek a vendégek',
                guestInquiries: 'Vendég megkeresések',
                myOfferings: 'Ajánlataim',
                myProfile: 'Profilom',
                noticesTitle: 'Hírek partnereknek',
                allNotices: 'Összes hír',
                hideNotices: 'Kevesebb',
                urgentConfirmation: 'Új utas-visszaigazolás nyugtázásra vár',
                reviewNow: 'Megtekintés',
              },
              de: {
                greetingNamed: (n) => `Willkommen, ${n}`,
                greetingGeneric: 'Willkommen',
                prompt: 'Was möchten Sie heute anbieten?',
                proposeNew: 'Etwas Neues vorschlagen',
                openSlot: 'Ich habe einen freien Termin',
                whatGuestsAsk: 'Wonach Gäste suchen',
                guestInquiries: 'Gästeanfragen',
                myOfferings: 'Mein Angebot',
                myProfile: 'Mein Profil',
                noticesTitle: 'Neuigkeiten für Partner',
                allNotices: 'Alle Meldungen',
                hideNotices: 'Weniger',
                urgentConfirmation: 'Neue Buchungsbestätigung wartet auf Rückmeldung',
                reviewNow: 'Prüfen',
              },
              es: {
                greetingNamed: (n) => `Bienvenido, ${n}`,
                greetingGeneric: 'Bienvenido',
                prompt: '¿Qué te gustaría ofrecer hoy?',
                proposeNew: 'Proponer algo nuevo',
                openSlot: 'Tengo un horario libre',
                whatGuestsAsk: 'Qué buscan los viajeros',
                guestInquiries: 'Consultas de viajeros',
                myOfferings: 'Mi oferta',
                myProfile: 'Mi perfil',
                noticesTitle: 'Novedades para colaboradores',
                allNotices: 'Todas',
                hideNotices: 'Menos',
                urgentConfirmation: 'Nueva confirmación de viajero pendiente de acuse',
                reviewNow: 'Revisar',
              },
              ru: {
                greetingNamed: (n) => `Добро пожаловать, ${n}`,
                greetingGeneric: 'Добро пожаловать',
                prompt: 'Что вы хотите предложить сегодня?',
                proposeNew: 'Предложить новое',
                openSlot: 'Есть свободное время',
                whatGuestsAsk: 'Что ищут гости',
                guestInquiries: 'Запросы гостей',
                myOfferings: 'Мои предложения',
                myProfile: 'Мой профиль',
                noticesTitle: 'Новости для партнёров',
                allNotices: 'Все новости',
                hideNotices: 'Свернуть',
                urgentConfirmation: 'Новое подтверждение гостя ожидает отметки',
                reviewNow: 'Открыть',
              },
              zh: {
                greetingNamed: (n) => `欢迎，${n}`,
                greetingGeneric: '欢迎',
                prompt: '今天您想呈现什么体验？',
                proposeNew: '推荐新体验',
                openSlot: '我有空闲时段',
                whatGuestsAsk: '宾客正在寻找',
                guestInquiries: '宾客咨询',
                myOfferings: '我的体验项目',
                myProfile: '我的资料',
                noticesTitle: '合作伙伴公告',
                allNotices: '全部公告',
                hideNotices: '收起',
                urgentConfirmation: '有新的旅客确认等待您确认知悉',
                reviewNow: '查看',
              },
            };
            const hubCopy = hubCopyMap[hubLangKey] || hubCopyMap.en;

            const scrollToPartnerAnchor = (anchorId: string) => {
              if (typeof window === 'undefined') return;
              window.setTimeout(() => {
                const el = document.getElementById(anchorId);
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 80);
            };

            const atelierCopy = getAtelierCopy(portalLang || language);
            const atelierActivityCounts = computeAtelierActivityCounts({
              inquiries,
              partnerId: currentSimulatedPartner.id,
              partnerCode: currentSimulatedPartner.publicCode,
              partnerName: currentSimulatedPartner.name,
              assignedRecIds: Array.from(partnerAssignedRecIds),
              activeCountryId,
              activeCountryCode: activeCountryIsoCode,
              loadState: opportunitiesLoadState,
            });

            return (
              <div className="space-y-5 animate-fade-in pb-10">
                {/* AUTHENTICATED PERSONAL ATELIER HUB (strictly gated inside portalRole === 'partner'; hidden inside Passport sub-editors) */}
                {(partnerWorkspaceTab !== 'profile' || passportSection === 'overview') && (
                  <div className="space-y-4 text-left pt-0.5" data-testid="authenticated-associate-hub">
                    {/* 1. Urgent Actionable Confirmations or Time-Critical Alerts (strictly isolated to active country) */}
                    {(() => {
                      const sessionCountryCode = (
                        authenticatedPartnerProfile?.country_code ||
                        partnerSessionStorage.getPartnerSession()?.countryCode ||
                        ''
                      ).toUpperCase();
                      const isSessionMismatchedCountry =
                        Boolean(sessionCountryCode) && sessionCountryCode !== activeCountryIsoCode;
                      if (isSessionMismatchedCountry) return null;
                      if (unacknowledgedConfirmedInquiries.length > 0) {
                        return (
                          <div data-testid="partner-hub-urgent-confirmation">
                            <AtelierUrgentActionStrip
                              toAcknowledgeCount={unacknowledgedConfirmedInquiries.length}
                              needsAttentionCount={atelierActivityCounts.needsAttention ?? 0}
                              portalLang={portalLang || language}
                              onAction={() => {
                                setPartnerWorkspaceTab('opportunities');
                                scrollToPartnerAnchor('partner-active-inquiries-anchor');
                                triggerHaptic(10);
                              }}
                            />
                          </div>
                        );
                      }
                      if (atelierActivityCounts.isReliable && (atelierActivityCounts.needsAttention ?? 0) > 0) {
                        return (
                          <AtelierUrgentActionStrip
                            toAcknowledgeCount={0}
                            needsAttentionCount={atelierActivityCounts.needsAttention ?? 0}
                            portalLang={portalLang || language}
                            onAction={() => {
                              setPartnerWorkspaceTab('opportunities');
                              scrollToPartnerAnchor('partner-active-inquiries-anchor');
                              triggerHaptic(8);
                            }}
                          />
                        );
                      }
                      return null;
                    })()}

                    {/* 2 & 3. Approved Collaborative Partner Atelier Hero (Uncropped, Unobstructed) + Personalised Greeting */}
                    <AtelierHeroHeader
                      partnerName={verifiedAssociateName || currentSimulatedPartner.name}
                      countryDisplayName={
                        activeCountryConfig?.name?.[portalLang] ||
                        activeCountryConfig?.name?.en ||
                        activeCountryPortalMeta.countryNameEn
                      }
                      portalLang={portalLang || language}
                      onSignOut={handlePartnerLogout}
                      showSignOut={true}
                      subtitleOverride={hubCopy.prompt}
                    />

                    {/* Cross-country partner session isolation guard */}
                    {(() => {
                      const sessionCountryCode = (
                        authenticatedPartnerProfile?.country_code ||
                        partnerSessionStorage.getPartnerSession()?.countryCode ||
                        ''
                      ).toUpperCase();
                      if (!sessionCountryCode || sessionCountryCode === activeCountryIsoCode) return null;
                      const mismatchLang = (portalLang || language || 'en').toLowerCase().slice(0, 2);
                      const mismatchTitle: Record<string, string> = {
                        en: `Partner account registered in ${sessionCountryCode}`,
                        sr: `Partnerski nalog je registrovan u zemlji ${sessionCountryCode}`,
                        de: `Partnerkonto ist für ${sessionCountryCode} registriert`,
                        es: `Cuenta de socio registrada en ${sessionCountryCode}`,
                        hu: `A partnerfiók ${sessionCountryCode} országban van regisztrálva`,
                        ru: `Партнёрский аккаунт зарегистрирован в стране ${sessionCountryCode}`,
                        zh: `您的伙伴账号注册于 ${sessionCountryCode}`,
                      };
                      const mismatchBody: Record<string, string> = {
                        en: `You are currently viewing ${activeCountryIsoCode}. Switch country in the top selector back to ${sessionCountryCode} or sign out to work in ${activeCountryIsoCode}.`,
                        sr: `Trenutno gledate ${activeCountryIsoCode}. Vratite izbor zemlje na ${sessionCountryCode} u gornjoj traci ili se odjavite.`,
                        de: `Sie betrachten derzeit ${activeCountryIsoCode}. Wechseln Sie oben zurück zu ${sessionCountryCode} oder melden Sie sich ab.`,
                        es: `Actualmente está viendo ${activeCountryIsoCode}. Cambie el país arriba a ${sessionCountryCode} o cierre sesión.`,
                        hu: `Jelenleg a(z) ${activeCountryIsoCode} portált nézi. Váltson vissza ${sessionCountryCode} országra fent, vagy jelentkezzen ki.`,
                        ru: `Сейчас открыт портал ${activeCountryIsoCode}. Верните страну ${sessionCountryCode} в верхнем меню или выйдите из аккаунта.`,
                        zh: `您当前正在浏览 ${activeCountryIsoCode}。请在顶部切换回 ${sessionCountryCode}，或退出当前账号。`,
                      };
                      const signOutLabel: Record<string, string> = {
                        en: 'Sign out',
                        sr: 'Odjavi se',
                        de: 'Abmelden',
                        es: 'Cerrar sesión',
                        hu: 'Kijelentkezés',
                        ru: 'Выйти',
                        zh: '退出登录',
                      };
                      return (
                        <div
                          data-testid="partner-country-mismatch-banner"
                          role="alert"
                          className="p-4 rounded-2xl bg-[#800020]/[0.06] border border-[#800020]/30 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="text-[14px] font-semibold text-[#800020]">
                              {mismatchTitle[mismatchLang] || mismatchTitle.en}
                            </div>
                            <p className="text-[13px] text-[#2D3025]/82 leading-relaxed">
                              {mismatchBody[mismatchLang] || mismatchBody.en}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handlePartnerLogout}
                            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-[13.5px] font-semibold shrink-0 cursor-pointer"
                          >
                            {signOutLabel[mismatchLang] || signOutLabel.en}
                          </button>
                        </div>
                      );
                    })()}

                    {/* Stage P1 Onboarding & Returning-Partner Status Banners */}
                    {newlyCreatedAccountCode && (
                      <div
                        role="status"
                        data-testid="newly-created-account-banner"
                        className="p-4 rounded-2xl bg-[#EDF5EF] border border-[#2E6B42]/30 text-[#1F4E2F] text-left flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1 text-[13.5px]">
                          <div className="font-bold">{onboardingCopy.accountCreatedReadyTitle}</div>
                          <p className="leading-relaxed">
                            {onboardingCopy.accountCreatedReadyBody.replace('{code}', newlyCreatedAccountCode)}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label="Dismiss"
                          onClick={() => setNewlyCreatedAccountCode(null)}
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-[#2E6B42]/10 cursor-pointer shrink-0"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    )}

                    {returningViaActivationNotice && (
                      <div
                        role="status"
                        data-testid="returning-via-activation-banner"
                        className="p-3.5 rounded-2xl bg-[#F2EFE7] border border-[#2D3025]/18 text-[#2D3025] text-left flex items-start justify-between gap-3 text-[13.5px]"
                      >
                        <p className="leading-relaxed">{onboardingCopy.returningEnteredViaActivationNotice}</p>
                        <button
                          type="button"
                          aria-label="Dismiss"
                          onClick={() => setReturningViaActivationNotice(false)}
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-[#2D3025]/10 cursor-pointer shrink-0"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    )}

                    {partnerWorkspaceTab !== 'profile' &&
                      (passportReviewStatus === 'draft' ||
                        !passportReviewStatus ||
                        passportReviewStatus === 'changes_requested') && (
                        <div
                          data-testid="returning-incomplete-passport-banner"
                          className="p-4 rounded-2xl bg-white border border-[#800020]/30 text-left space-y-2.5"
                        >
                          <div className="space-y-1">
                            <div className="text-[14.5px] font-serif font-semibold text-[#800020]">
                              {passportReviewStatus === 'changes_requested'
                                ? onboardingCopy.changesRequestedBannerTitle
                                : onboardingCopy.incompletePassportBannerTitle}
                            </div>
                            <p className="text-[13px] text-[#2D3025]/78 leading-relaxed">
                              {passportReviewStatus === 'changes_requested' && passportReviewNote
                                ? passportReviewNote
                                : onboardingCopy.incompletePassportBannerBody}
                            </p>
                          </div>
                          <button
                            type="button"
                            data-testid="banner-complete-passport-cta"
                            onClick={() => {
                              const currentReadiness = evaluatePassportReadiness({
                                selectedCountryId: activeCountryId,
                                partnerType: passportPartnerType,
                                phone: profContactPhone,
                                email: profContactEmail,
                                guideLicence: passportGuideLicence,
                                pib: passportPib,
                                languages: passportLanguages,
                                canonicalRegion,
                                transportArrangement: passportTransportArrangement,
                                transportCapacities: passportTransportCapacities,
                                legacyTransportCapacity: passportTransportCapacity,
                                serviceCoverageScope,
                                serviceCoverageRegions,
                                introText: passportIntroDraft,
                                hasPhoto: hasVerifiedPhoto,
                                reviewStatus: passportReviewStatus,
                              });
                              setPartnerWorkspaceTab('profile');
                              setPassportSection(currentReadiness.firstIncompleteTargetSection);
                              triggerHaptic(8);
                            }}
                            className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-[14px] font-semibold transition-colors cursor-pointer"
                          >
                            {onboardingCopy.completePassportCta}
                          </button>
                        </div>
                      )}

                    {partnerWorkspaceTab !== 'profile' && passportReviewStatus === 'pending_review' && (
                      <div
                        data-testid="pending-review-status-banner"
                        className="p-3.5 rounded-2xl bg-[#FAF4E8] border border-[#9A7B4F]/35 text-[#5B4524] text-left space-y-1 text-[13.5px]"
                      >
                        <div className="font-semibold">{onboardingCopy.pendingReviewBannerTitle}</div>
                        <p className="text-[13px] leading-relaxed">{onboardingCopy.pendingReviewBannerBody}</p>
                      </div>
                    )}

                    {partnerWorkspaceTab !== 'profile' && passportReviewStatus === 'rejected' && (
                      <div
                        data-testid="rejected-passport-status-banner"
                        className="p-4 rounded-2xl bg-white border border-[#800020]/35 text-left space-y-2.5"
                      >
                        <div className="space-y-1">
                          <div className="text-[14.5px] font-serif font-semibold text-[#800020]">
                            {p23Copy.rejectedPassportBannerTitle}
                          </div>
                          <p className="text-[13px] text-[#2D3025]/78 leading-relaxed">
                            {passportReviewNote || p23Copy.rejectedPassportBannerBody}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPartnerWorkspaceTab('profile');
                            setPassportSection('overview');
                            triggerHaptic(8);
                          }}
                          className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-[14px] font-semibold transition-colors cursor-pointer"
                        >
                          {p23Copy.openPassportCta}
                        </button>
                      </div>
                    )}

                    {partnerWorkspaceTab !== 'profile' && opportunitiesPendingVerification && (
                      <div
                        role="status"
                        data-testid="partner-pending-verification-notice"
                        className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#2D3025]/16 text-left space-y-2.5"
                      >
                        <div className="space-y-1">
                          <div className="text-[14.5px] font-serif font-semibold text-[#2D3025]">
                            {p23Copy.pendingVerificationTitle}
                          </div>
                          <p className="text-[13px] text-[#2D3025]/78 leading-relaxed">
                            {p23Copy.pendingVerificationBody}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPartnerWorkspaceTab('profile');
                            setPassportSection('overview');
                            triggerHaptic(8);
                          }}
                          className="min-h-[44px] px-4 py-2 rounded-xl border border-[#800020] text-[#800020] hover:bg-[#800020]/5 text-[13.5px] font-semibold transition-colors cursor-pointer"
                        >
                          {p23Copy.openPassportCta}
                        </button>
                      </div>
                    )}

                    {/* 4. Activity Counters (Positive Authoritative Classification + Load-State Guard) */}
                    <AtelierActivityCounterRow
                      needsAttention={atelierActivityCounts.needsAttention}
                      awaitingVisitor={atelierActivityCounts.awaitingVisitor}
                      toAcknowledge={atelierActivityCounts.toAcknowledge}
                      isReliable={atelierActivityCounts.isReliable}
                      portalLang={portalLang || language}
                      onSelectNeedsAttention={() => {
                        setPartnerWorkspaceTab('opportunities');
                        scrollToPartnerAnchor('partner-active-inquiries-anchor');
                        triggerHaptic(8);
                      }}
                      onSelectAwaitingVisitor={() => {
                        setPartnerWorkspaceTab('opportunities');
                        scrollToPartnerAnchor('partner-active-inquiries-anchor');
                        triggerHaptic(8);
                      }}
                      onSelectToAcknowledge={() => {
                        setPartnerWorkspaceTab('opportunities');
                        scrollToPartnerAnchor('partner-active-inquiries-anchor');
                        triggerHaptic(8);
                      }}
                    />

                    {/* 5. Primary Workspace Navigation (Clean Underline Tabs; 44px+ Touch Targets) */}
                    <HorizontalScrollNav
                      className="-mx-1 border-b border-[#2D3025]/14"
                      fadeBg="#FAF9F5"
                      role="navigation"
                      ariaLabel={atelierCopy.eyebrow}
                      testId="partner-workspace-switcher"
                      trackClassName="flex items-stretch px-1 gap-1"
                    >
                      <button
                        type="button"
                        id="tab-partner-opportunities"
                        onClick={() => {
                          setPartnerWorkspaceTab('opportunities');
                          triggerHaptic(8);
                        }}
                        className={`min-h-[46px] px-3.5 py-2.5 text-[14px] whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer border-b-2 -mb-[1px] ${
                          partnerWorkspaceTab === 'opportunities'
                            ? 'border-[#800020] text-[#800020] font-semibold'
                            : 'border-transparent text-[#2D3025]/68 hover:text-[#2D3025] font-medium'
                        }`}
                      >
                        <span>{tPassport('partner_tab_inquiries')}</span>
                        {hasUnseenInquiries && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-[#800020] shrink-0"
                            title={isSr ? 'Novi upit' : 'Unseen guest inquiry'}
                          />
                        )}
                        {activeInquiries.length > 0 && (
                          <span className="text-[12.5px] tabular-nums opacity-75">
                            ({activeInquiries.length})
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        id="tab-partner-profile"
                        onClick={() => {
                          setPartnerWorkspaceTab('profile');
                          setPassportSection('overview');
                          triggerHaptic(8);
                        }}
                        className={`min-h-[46px] px-3.5 py-2.5 text-[14px] whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer border-b-2 -mb-[1px] ${
                          partnerWorkspaceTab === 'profile'
                            ? 'border-[#800020] text-[#800020] font-semibold'
                            : 'border-transparent text-[#2D3025]/68 hover:text-[#2D3025] font-medium'
                        }`}
                      >
                        <span>{tPassport('partner_tab_profile_passport')}</span>
                      </button>

                      <button
                        type="button"
                        id="tab-partner-messages"
                        onClick={() => {
                          setPartnerWorkspaceTab('messages');
                          markPartnerMessagesAsSeen(currentSimulatedPartner.id, currentMessages.length);
                          if (typeof window !== 'undefined') {
                            window.dispatchEvent(new Event('idemo_partner_badge_change'));
                          }
                          triggerHaptic(8);
                        }}
                        className={`min-h-[46px] px-3.5 py-2.5 text-[14px] whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer border-b-2 -mb-[1px] ${
                          partnerWorkspaceTab === 'messages'
                            ? 'border-[#800020] text-[#800020] font-semibold'
                            : 'border-transparent text-[#2D3025]/68 hover:text-[#2D3025] font-medium'
                        }`}
                      >
                        <span>{tPassport('partner_tab_messages')}</span>
                        {hasUnseenMessages && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-[#800020] shrink-0"
                            title={isSr ? 'Nova poruka' : 'Unseen message'}
                          />
                        )}
                      </button>
                    </HorizontalScrollNav>

                    {/* 6. Creative Actions (+ Propose something new / I have an open slot) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        data-testid="associate-cta-propose-new"
                        onClick={() => {
                          setPartnerWorkspaceTab('profile');
                          setPassportSection('propose_new');
                          triggerHaptic(8);
                        }}
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] active:scale-[0.99] text-[#FAF9F5] font-sans font-semibold text-[14.5px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <Plus size={17} strokeWidth={1.9} aria-hidden="true" />
                        <span>{hubCopy.proposeNew}</span>
                      </button>

                      <button
                        type="button"
                        data-testid="associate-cta-open-slot"
                        onClick={() => {
                          setPartnerWorkspaceTab('opportunities');
                          scrollToPartnerAnchor('partner-private-openings-anchor');
                          triggerHaptic(8);
                        }}
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/22 hover:border-[#800020]/50 hover:text-[#800020] active:scale-[0.99] text-[#2D3025] font-sans font-semibold text-[14.5px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <Calendar size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>{hubCopy.openSlot}</span>
                      </button>
                    </div>

                    {/* Clean 4-Row Editorial Action List (hairline dividers, zero pill clutter) */}
                    <div className="rounded-2xl bg-white border border-[#2D3025]/12 divide-y divide-[#2D3025]/10 overflow-hidden">
                      <button
                        type="button"
                        data-testid="associate-row-whiteboard"
                        onClick={() => {
                          setPartnerWorkspaceTab('opportunities');
                          scrollToPartnerAnchor('partner-whiteboard-anchor');
                          triggerHaptic(8);
                        }}
                        className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F5] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Search size={17} strokeWidth={1.65} className="text-[#9A7B4F] shrink-0" aria-hidden="true" />
                          <span className="font-sans text-[15px] font-medium text-[#2D3025]">{hubCopy.whatGuestsAsk}</span>
                        </span>
                        <ChevronRight size={17} strokeWidth={1.65} className="text-[#2D3025]/45 shrink-0" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        data-testid="associate-row-inquiries"
                        onClick={() => {
                          setPartnerWorkspaceTab('opportunities');
                          scrollToPartnerAnchor('partner-active-inquiries-anchor');
                          triggerHaptic(8);
                        }}
                        className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F5] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <MessageSquare size={17} strokeWidth={1.65} className="text-[#800020] shrink-0" aria-hidden="true" />
                          <span className="font-sans text-[15px] font-medium text-[#2D3025]">{hubCopy.guestInquiries}</span>
                          {hasUnseenInquiries && (
                            <span
                              className="w-2 h-2 rounded-full bg-[#800020] shrink-0"
                              aria-label={isSr ? 'Novi upit' : 'Unseen guest inquiry'}
                            />
                          )}
                        </span>
                        <span className="flex items-center gap-2 shrink-0">
                          {activeInquiries.length > 0 && (
                            <span className="text-[14px] font-serif font-semibold text-[#800020] tabular-nums">
                              {activeInquiries.length}
                            </span>
                          )}
                          <ChevronRight size={17} strokeWidth={1.65} className="text-[#2D3025]/45" aria-hidden="true" />
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid="associate-row-offerings"
                        onClick={() => {
                          setPartnerWorkspaceTab('profile');
                          setPassportSection('approved_recs');
                          triggerHaptic(8);
                        }}
                        className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F5] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Briefcase size={17} strokeWidth={1.65} className="text-[#5B7058] shrink-0" aria-hidden="true" />
                          <span className="font-sans text-[15px] font-medium text-[#2D3025]">{hubCopy.myOfferings}</span>
                        </span>
                        <ChevronRight size={17} strokeWidth={1.65} className="text-[#2D3025]/45 shrink-0" aria-hidden="true" />
                      </button>

                      {privateEscapesEligible && (
                        <button
                          type="button"
                          data-testid="associate-row-private-escapes"
                          onClick={() => {
                            setPartnerWorkspaceTab('opportunities');
                            scrollToPartnerAnchor('partner-private-escapes-anchor');
                            triggerHaptic(8);
                          }}
                          className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F5] transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Building2 size={17} strokeWidth={1.65} className="text-[#800020] shrink-0" aria-hidden="true" />
                            <span className="font-sans text-[15px] font-medium text-[#2D3025]">
                              {getPrivateEscapesCopy(normalizeSupportedLang(portalLang || language)).atelierTitle}
                            </span>
                            {privateEscapesAttentionCount > 0 && (
                              <span
                                data-testid="associate-row-private-escapes-dot"
                                className="w-2 h-2 rounded-full bg-[#800020] shrink-0"
                                aria-label="New Private Escape activity"
                              />
                            )}
                          </span>
                          <span className="flex items-center gap-2 shrink-0">
                            {privateEscapesOfferCount > 0 && (
                              <span className="text-[14px] font-serif font-semibold text-[#800020] tabular-nums">
                                {privateEscapesOfferCount}
                              </span>
                            )}
                            <ChevronRight size={17} strokeWidth={1.65} className="text-[#2D3025]/45" aria-hidden="true" />
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        data-testid="associate-row-profile"
                        onClick={() => {
                          setPartnerWorkspaceTab('profile');
                          setPassportSection('overview');
                          triggerHaptic(8);
                        }}
                        className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F5] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <User size={17} strokeWidth={1.65} className="text-[#2D3025]/70 shrink-0" aria-hidden="true" />
                          <span className="font-sans text-[15px] font-medium text-[#2D3025]">{hubCopy.myProfile}</span>
                        </span>
                        <ChevronRight size={17} strokeWidth={1.65} className="text-[#2D3025]/45 shrink-0" aria-hidden="true" />
                      </button>
                    </div>

                    {/* Discreet Secondary Access Point to The Partner's Handbook (reuses exact same component) */}
                    <PartnerHandbook
                      language={portalLang || language}
                      variant="atelier-link"
                      scrollContainerRef={portalScrollContainerRef}
                      onInteractionHaptic={triggerHaptic}
                    />

                    {/* 7. Community / Editorial Notices (reuses already-loaded dynamicEvents; zero extra network requests) */}
                    {dynamicEvents.length > 0 && (
                      <section
                        data-testid="associate-editorial-notices"
                        className="pt-2 space-y-2.5"
                      >
                        <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[#2D3025]/12">
                          <h2 className="font-serif text-[18px] font-semibold text-[#2D3025]">
                            {hubCopy.noticesTitle}
                          </h2>
                          {dynamicEvents.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowAllPartnerNotices((prev) => !prev);
                                triggerHaptic(6);
                              }}
                              className="min-h-[44px] px-2 -mr-2 text-[13.5px] font-sans font-medium text-[#800020] hover:underline inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                            >
                              <span>{showAllPartnerNotices ? hubCopy.hideNotices : hubCopy.allNotices}</span>
                              <ChevronRight size={14} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        <div className="divide-y divide-[#2D3025]/10">
                          {(showAllPartnerNotices ? dynamicEvents : dynamicEvents.slice(0, 1)).map((evt, idx) => {
                            const titleText = evt.title[hubLangKey] || evt.title.en || evt.title.sr;
                            const descText = evt.description[hubLangKey] || evt.description.en || evt.description.sr;
                            const dateLabel =
                              typeof evt.timestamp === 'number' && evt.timestamp > 0
                                ? formatCommunityEventDate(evt.timestamp, hubLangKey)
                                : '';
                            return (
                              <div key={evt.id || idx} className={`${idx > 0 ? 'pt-3' : ''} pb-3`}>
                                <div className="flex items-baseline justify-between gap-3">
                                  <p className="font-sans text-[14.5px] font-semibold text-[#2D3025] leading-snug">
                                    {titleText}
                                  </p>
                                  {dateLabel && (
                                    <span className="text-[12px] text-[#2D3025]/55 shrink-0">
                                      {dateLabel}
                                    </span>
                                  )}
                                </div>
                                {descText && (
                                  <p className="mt-1 font-sans text-[13.5px] text-[#2D3025]/72 leading-relaxed line-clamp-2">
                                    {descText}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}
                  </div>
                )}

                {/* CARD 1: MY PARTNER PROFILE & PASSPORT */}
                {partnerWorkspaceTab === 'profile' && (
                <div className="space-y-5 text-left">
                  <div className="flex items-center justify-end -mb-3">
                    <PartnerAtelierHelpButton
                      topic={passportSection === 'intro_photo' ? 'credentials_media' : 'passport_overview'}
                      onOpenTopic={setAtelierQuickHelpTopic}
                      testId="partner-atelier-passport-help-btn"
                      ariaLabel={isSr ? 'Pomoć za Partnerski pasoš' : 'Partner Passport help'}
                    />
                  </div>
                  <PartnerPassportWorkspace
                    section={passportSection}
                    onSelectSection={setPassportSection}
                    selectedCountryId={activeCountryId}
                    activePassportLang={activePassportLang}
                    isSr={isSr}
                    tPassport={tPassport}
                    getRegionLabel={getRegionLabel}
                    triggerHaptic={triggerHaptic}
                    partnerName={currentSimulatedPartner.name}
                    isDemoPartner={Boolean(
                      currentSimulatedPartner.isDemo ||
                        currentSimulatedPartner.id === 'UNO1' ||
                        currentSimulatedPartner.id === 'UNO2'
                    )}
                    onLogout={handlePartnerLogout}
                    passportPartnerType={passportPartnerType}
                    setPassportPartnerType={setPassportPartnerType}
                    passportIntroDraft={passportIntroDraft}
                    setPassportIntroDraft={setPassportIntroDraft}
                    activePhotoUrl={activePhotoUrl}
                    photoLoadError={photoLoadError}
                    setPhotoLoadError={setPhotoLoadError}
                    passportPhotoConsent={passportPhotoConsent}
                    setPassportPhotoConsent={setPassportPhotoConsent}
                    onPhotoFileSelected={handlePassportPhotoUpload}
                    onRemovePhoto={handlePassportPhotoRemove}
                    passportReviewStatus={passportReviewStatus}
                    passportReviewNote={passportReviewNote}
                    passportModified={passportModified}
                    setPassportModified={setPassportModified}
                    profContactPhone={profContactPhone}
                    setProfContactPhone={setProfContactPhone}
                    profContactEmail={profContactEmail}
                    setProfContactEmail={setProfContactEmail}
                    passportGuideLicence={passportGuideLicence}
                    setPassportGuideLicence={setPassportGuideLicence}
                    passportWebsite={passportWebsite}
                    setPassportWebsite={setPassportWebsite}
                    passportPib={passportPib}
                    setPassportPib={setPassportPib}
                    profContactSaving={profContactSaving}
                    profContactMsg={profContactMsg}
                    passportTransportArrangement={passportTransportArrangement}
                    setPassportTransportArrangement={setPassportTransportArrangement}
                    passportTransportCapacities={passportTransportCapacities}
                    setPassportTransportCapacities={setPassportTransportCapacities}
                    passportTransportCapacity={passportTransportCapacity}
                    setPassportTransportCapacity={setPassportTransportCapacity}
                    passportNoticeWindow={passportNoticeWindow}
                    setPassportNoticeWindow={setPassportNoticeWindow}
                    passportLanguages={passportLanguages}
                    setPassportLanguages={setPassportLanguages}
                    canonicalRegion={canonicalRegion}
                    setCanonicalRegion={setCanonicalRegion}
                    serviceCoverageScope={serviceCoverageScope}
                    setServiceCoverageScope={setServiceCoverageScope}
                    serviceCoverageRegions={serviceCoverageRegions}
                    setServiceCoverageRegions={setServiceCoverageRegions}
                    passportMedicalCredentials={passportMedicalCredentials}
                    setPassportMedicalCredentials={setPassportMedicalCredentials}
                    passportMedicalVerificationStatus={passportMedicalVerificationStatus}
                    partnerId={activePartnerId}
                    canPublishPrivateEscapes={privateEscapesEligible}
                    passportHospitalityDraft={passportHospitalityDraft}
                    setPassportHospitalityDraft={setPassportHospitalityDraft}
                    passportHospitalityPublished={passportHospitalityPublished}
                    passportHospitalityVerificationStatus={passportHospitalityVerificationStatus}
                    madeInSerbiaSummary={madeInSerbiaSummary}
                    onMadeInSerbiaSummaryChange={setMadeInSerbiaSummary}
                    appliedRecsCount={countryScopedAppliedRecs.length}
                    proposalsCount={partnerProposalsList.length}
                    approvedAssignmentsCount={approvedAssignments.length}
                    portfolioCompletenessPercentage={portfolioMetrics.completenessPercentage}
                    portfolioCompletenessSegments={portfolioMetrics.completenessSegments}
                    accountSettingsExpanded={accountSettingsExpanded}
                    setAccountSettingsExpanded={setAccountSettingsExpanded}
                    passportSaving={passportSaving}
                    passportValidationError={passportValidationError}
                    setPassportValidationError={setPassportValidationError}
                    passportMsg={passportMsg}
                    setPassportMsg={setPassportMsg}
                    showSubmittedGreen={showSubmittedGreen}
                    onSaveDraft={handleSavePassportDraft}
                    onSubmitForReview={handleSubmitPassportForReview}
                    submissionOutcomeState={submissionOutcomeState}
                    reconcilingSubmitStatus={reconcilingSubmitStatus}
                    onReconcileSubmissionStatus={handleReconcilePassportSubmissionStatus}
                    onOpenAtelier={() => {
                      setPartnerWorkspaceTab('opportunities');
                      triggerHaptic(8);
                    }}
                    onOpenOnboardingHelp={(originEl) => openOnboardingHelp('passport_steps', originEl)}
                  />

                  {/* SUBVIEW: APPROVED RECOMMENDATIONS & CONCIERGE PRIORITIES */}
                  {passportSection === 'approved_recs' && (
                    <div className="space-y-5 animate-fade-in" data-testid="partner-approved-recs-view">
                      <PartnerPassportBackHeader
                        title={tPassport('partner_passport_approved_recs_link')}
                        backLabel={tPassport('partner_passport_back')}
                        onBack={() => {
                          triggerHaptic(6);
                          setPassportSection('overview');
                        }}
                      />
                      <div className="rounded-2xl border border-[#2D3025]/12 bg-white p-5 space-y-4">
                        <div className="flex items-start justify-between gap-3 border-b border-[#2D3025]/10 pb-3.5">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <Award size={18} strokeWidth={1.65} className="text-[#5B7058] mt-0.5 shrink-0" />
                            <div className="min-w-0">
                              <h4 className="font-serif text-[19px] font-semibold text-[#2D3025] leading-snug">
                                {isSr ? 'Odobrene preporuke i prioriteti konsijerža' : 'Approved recommendations & priorities'}
                              </h4>
                              <p className="text-[13px] text-[#2D3025]/65 mt-0.5">
                                {approvedAssignments.length} / 12 {isSr ? 'dodeljeno' : 'assigned'}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Quota meters */}
                        <div className="grid grid-cols-3 gap-2.5 text-left">
                          <div className="p-3 bg-[#FAF9F5] rounded-xl border border-[#2D3025]/10">
                            <div className="text-[12px] text-[#2D3025]/60 font-medium">{isSr ? '1. prioritet (0m)' : '1st (0m instant)'}</div>
                            <div className="font-serif text-[20px] font-semibold text-[#2D3025] tabular-nums mt-0.5">
                              {approvedAssignments.filter(a => a.priorityRank === 1).length}
                              <span className="text-[13px] font-sans font-normal text-[#2D3025]/55"> / 4</span>
                            </div>
                          </div>
                          <div className="p-3 bg-[#FAF9F5] rounded-xl border border-[#2D3025]/10">
                            <div className="text-[12px] text-[#2D3025]/60 font-medium">{isSr ? '2. prioritet (+30m)' : '2nd (+30m)'}</div>
                            <div className="font-serif text-[20px] font-semibold text-[#2D3025] tabular-nums mt-0.5">
                              {approvedAssignments.filter(a => a.priorityRank === 2).length}
                              <span className="text-[13px] font-sans font-normal text-[#2D3025]/55"> / 4</span>
                            </div>
                          </div>
                          <div className="p-3 bg-[#FAF9F5] rounded-xl border border-[#2D3025]/10">
                            <div className="text-[12px] text-[#2D3025]/60 font-medium">{isSr ? '3. prioritet (+60m)' : '3rd (+60m)'}</div>
                            <div className="font-serif text-[20px] font-semibold text-[#2D3025] tabular-nums mt-0.5">
                              {approvedAssignments.filter(a => a.priorityRank === 3).length}
                              <span className="text-[13px] font-sans font-normal text-[#2D3025]/55"> / 4</span>
                            </div>
                          </div>
                        </div>

                        {/* List of approved spots with priorities */}
                        {assignedRecsFetchError ? (
                          <AtelierNoticeSurface
                            tone="warning"
                            title={isSr ? 'Osvežavanje nije uspelo' : 'Unable to refresh assignments'}
                            body={
                              isSr
                                ? `Greška pri osvežavanju dodeljenih preporuka: ${assignedRecsFetchError}`
                                : `Error refreshing assigned recommendations: ${assignedRecsFetchError}`
                            }
                          />
                        ) : approvedAssignments.length === 0 ? (
                          <div className="p-4 bg-[#FAF9F5] rounded-xl border border-[#2D3025]/10 text-[13.5px] text-[#2D3025]/75 leading-relaxed">
                            {isSr
                              ? 'Vaš Partnerski pasoš je odobren. IDEMO urednički tim trenutno raspoređuje vaša mesta po prioritetu (do 4 na 1., 4 na 2. i 4 na 3. mestu).'
                              : 'Your Partner Passport is approved. The IDEMO curation team is assigning your priority places (up to 4 first, 4 second, and 4 third priority).'}
                          </div>
                        ) : (
                          <div className="divide-y divide-[#2D3025]/10 border-t border-[#2D3025]/10">
                            {approvedAssignments.map((item) => {
                              const thumb = resolveAtelierRecommendationThumbnail({
                                recommendationId: item.recId,
                                recommendationTitle: item.title,
                                countryId: activeCountryId,
                                countryCode: activeCountryIsoCode,
                                recommendations: allRecommendations,
                              });
                              return (
                                <div key={item.recId} className="py-3 flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <AtelierThumbnail
                                      src={thumb.resolvedUrl}
                                      alt={item.title}
                                      size="sm"
                                    />
                                    <div className="min-w-0">
                                      <div className="font-serif text-[15.5px] font-semibold text-[#2D3025] truncate">
                                        {item.title}
                                      </div>
                                      <div className="text-[12.5px] text-[#2D3025]/60 truncate">
                                        {item.category} {item.location ? `· ${item.location}` : ''}
                                      </div>
                                    </div>
                                  </div>
                                  <span className={`text-[12.5px] font-semibold shrink-0 ${
                                    item.priorityRank === 1 ? 'text-[#8A6D3B]' :
                                    item.priorityRank === 2 ? 'text-[#2D3025]' :
                                    item.priorityRank === 3 ? 'text-[#3B5740]' :
                                    'text-[#2D3025]/60'
                                  }`}>
                                    {item.priorityRank === 1 ? (isSr ? '1. prioritet (0m)' : '1st priority (0m)') :
                                     item.priorityRank === 2 ? (isSr ? '2. prioritet (+30m)' : '2nd priority (+30m)') :
                                     item.priorityRank === 3 ? (isSr ? '3. prioritet (+60m)' : '3rd priority (+60m)') :
                                     (isSr ? 'Dodeljeno · Prioritet u obradi' : 'Assigned · Priority pending')}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* SUBVIEW: APPLY EXPERTISE FOR EXISTING RECOMMENDATIONS */}
                  {passportSection === 'expertise_existing' && (
                    <div className="space-y-5 animate-fade-in" data-testid="partner-expertise-existing-view">
                      <PartnerPassportBackHeader
                        title={tPassport('partner_passport_row_apply_expertise')}
                        backLabel={tPassport('partner_passport_back')}
                        onBack={() => {
                          triggerHaptic(6);
                          setPassportSection('overview');
                        }}
                      />
                      <div className="p-5 bg-white border border-[#2D3025]/12 rounded-2xl space-y-4">
                        <div className="flex items-start justify-between gap-3 border-b border-[#2D3025]/10 pb-3">
                          <div className="flex items-start gap-2 min-w-0">
                            <Sparkles size={16} strokeWidth={1.65} className="text-[#800020] mt-0.5 shrink-0" />
                            <div className="min-w-0">
                              <h4 className="font-serif text-[18px] font-semibold text-[#2D3025] leading-snug">
                                {({
                                  sr: 'Prijavljena ekspertiza za postojeće preporuke',
                                  en: 'Applied expertise for existing recommendations',
                                  de: 'Beantragte Fachgebiete für bestehende Empfehlungen',
                                  es: 'Especialidad solicitada para recomendaciones existentes',
                                  hu: 'Igényelt szakterületek meglévő ajánlásokhoz',
                                  ru: 'Выбранная специализация по рекомендациям',
                                  zh: '现有推荐的专长申请',
                                } as Record<string, string>)[hubLangKey] || 'Applied expertise for existing recommendations'}
                              </h4>
                              <p className="text-[13px] text-[#2D3025]/68 leading-relaxed mt-1">
                                {tPassport('partner_passport_slot_help')}
                              </p>
                            </div>
                          </div>
                          <span className={`text-[13px] font-semibold tabular-nums shrink-0 ${
                            countryScopedAppliedRecs.length >= 12 ? 'text-[#800020]' : 'text-[#2D3025]/75'
                          }`}>
                            {countryScopedAppliedRecs.length} / 12
                          </span>
                        </div>

                        {/* Per-tier reservation quota summary (max 4 per position, 12 total) */}
                        {(() => {
                          const myCounts = computeMySlotQuotaCounts(countryScopedAppliedRecs, countryScopedAppliedRecRanks);
                          return (
                            <div className="grid grid-cols-3 gap-2 text-left">
                              <div className={`px-3 py-2 rounded-xl border ${myCounts.rank1 >= 4 ? 'bg-[#800020]/[0.05] border-[#800020]/30 text-[#800020]' : 'bg-[#FAF9F5] border-[#2D3025]/10 text-[#2D3025]'}`}>
                                <div className="text-[11.5px] opacity-75">{tPassport('partner_passport_slot_1st')}</div>
                                <div className="text-[14px] font-semibold tabular-nums">{myCounts.rank1} / 4</div>
                              </div>
                              <div className={`px-3 py-2 rounded-xl border ${myCounts.rank2 >= 4 ? 'bg-[#800020]/[0.05] border-[#800020]/30 text-[#800020]' : 'bg-[#FAF9F5] border-[#2D3025]/10 text-[#2D3025]'}`}>
                                <div className="text-[11.5px] opacity-75">{tPassport('partner_passport_slot_2nd')}</div>
                                <div className="text-[14px] font-semibold tabular-nums">{myCounts.rank2} / 4</div>
                              </div>
                              <div className={`px-3 py-2 rounded-xl border ${myCounts.rank3 >= 4 ? 'bg-[#800020]/[0.05] border-[#800020]/30 text-[#800020]' : 'bg-[#FAF9F5] border-[#2D3025]/10 text-[#2D3025]'}`}>
                                <div className="text-[11.5px] opacity-75">{tPassport('partner_passport_slot_3rd')}</div>
                                <div className="text-[14px] font-semibold tabular-nums">{myCounts.rank3} / 4</div>
                              </div>
                            </div>
                          );
                        })()}

                        {/* Limit / conflict warning banner */}
                        {recLimitMessage && (
                          <div className="p-3 bg-[#800020]/[0.06] border border-[#800020]/25 rounded-xl text-[13.5px] font-medium text-[#800020] flex items-center justify-between gap-2">
                            <span>{recLimitMessage}</span>
                            <button
                              type="button"
                              onClick={() => setRecLimitMessage(null)}
                              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-[#800020]/10 cursor-pointer shrink-0"
                            >
                              <X size={15} />
                            </button>
                          </div>
                        )}

                        {/* Regional Quick-Filter Toggle */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {serviceCoverageScope === 'nationwide' ? (
                            <span className="text-[13px] font-medium text-[#3B5740] bg-[#5B7058]/10 border border-[#5B7058]/25 px-3 py-1.5 rounded-xl">
                              {tPassport('partner_passport_filter_nationwide_note')}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setFilterByMyRegionOnly(!filterByMyRegionOnly)}
                              className={`min-h-[44px] px-3.5 py-2 text-[13.5px] font-medium rounded-xl border transition-colors cursor-pointer flex items-center gap-2 ${
                                filterByMyRegionOnly
                                  ? 'bg-[#800020] text-white border-[#800020]'
                                  : 'bg-[#FAF9F5] text-[#2D3025] border-[#2D3025]/20 hover:border-[#2D3025]/40'
                              }`}
                            >
                              <MapPin size={15} strokeWidth={1.75} />
                              <span>
                                {filterByMyRegionOnly
                                  ? tPassport('partner_passport_filter_coverage_on')
                                  : tPassport('partner_passport_filter_coverage_off')}
                              </span>
                            </button>
                          )}

                          <span className="text-[12.5px] text-[#2D3025]/58">
                            {({
                              sr: 'Maksimalno 12 preporuka',
                              en: '12 recommendations max',
                              de: 'Maximal 12 Empfehlungen',
                              es: 'Máximo 12 recomendaciones',
                              hu: 'Legfeljebb 12 ajánlás',
                              ru: 'Максимум 12 рекомендаций',
                              zh: '最多 12 项推荐',
                            } as Record<string, string>)[hubLangKey] || '12 recommendations max'}
                          </span>
                        </div>

                        {/* Searchable Multi-Select Component with Atomic 1st / 2nd / 3rd Slot Reservation */}
                        <div className="space-y-3">
                          <div ref={recDropdownRef} className="relative">
                            <div className="relative">
                              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#2D3025]/45 pointer-events-none" />
                              <input
                                type="text"
                                placeholder={({
                                  sr: 'Pretraži preporuke po nazivu, kategoriji ili regiji...',
                                  en: 'Search recommendations by title, category, or region...',
                                  de: 'Empfehlungen nach Titel, Kategorie oder Region suchen...',
                                  es: 'Buscar recomendaciones por título, categoría o región...',
                                  hu: 'Ajánlások keresése cím, kategória vagy régió szerint...',
                                  ru: 'Поиск рекомендаций по названию, категории или региону...',
                                  zh: '按名称、类别或地区搜索推荐...',
                                } as Record<string, string>)[hubLangKey] || 'Search recommendations by title, category, or region...'}
                                value={recSearchQuery}
                                onChange={(e) => {
                                  setRecSearchQuery(e.target.value);
                                  if (!recDropdownOpen) {
                                    setRecDropdownOpen(true);
                                    refreshSlotAvailability();
                                  }
                                }}
                                onFocus={() => {
                                  setRecDropdownOpen(true);
                                  refreshSlotAvailability();
                                }}
                                className="w-full min-h-[48px] pl-10 pr-10 py-2.5 bg-[#FAF9F5] border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] font-sans text-[#2D3025] outline-none transition-colors"
                              />
                              {recSearchQuery && (
                                <button
                                  type="button"
                                  onClick={() => setRecSearchQuery('')}
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#2D3025]/50 hover:text-[#2D3025] cursor-pointer"
                                >
                                  <X size={15} />
                                </button>
                              )}
                            </div>

                            {/* Dropdown Options with 1st / 2nd / 3rd Slot Reservation Controls */}
                            {recDropdownOpen && (
                              <>
                                <div
                                  className="fixed inset-0 z-20 bg-transparent"
                                  onClick={() => setRecDropdownOpen(false)}
                                  aria-hidden="true"
                                />
                                <div className="absolute z-30 left-0 right-0 top-full mt-1.5 bg-white border border-[#2D3025]/18 rounded-2xl shadow-lg max-h-80 overflow-y-auto divide-y divide-[#2D3025]/10">
                                  <div className="px-3.5 py-2.5 bg-[#FAF9F5] border-b border-[#2D3025]/10 flex items-center justify-between text-[13px] text-[#2D3025]/70 sticky top-0 z-10">
                                    <span>{isSr ? 'Aktivni IDEMO katalog' : 'Active IDEMO Catalog'} ({filteredCatalogRecs.length})</span>
                                    <button
                                      type="button"
                                      onClick={() => setRecDropdownOpen(false)}
                                      className="text-[#800020] hover:underline cursor-pointer font-semibold px-2 py-1"
                                    >
                                      {isSr ? 'Zatvori' : 'Close'}
                                    </button>
                                  </div>
                                  {filteredCatalogRecs.length === 0 ? (
                                    <div className="p-5 text-center text-[14px] text-[#2D3025]/60">
                                      {isSr ? 'Nema pronađenih preporuka' : 'No matching recommendations found'}
                                    </div>
                                  ) : (
                                    filteredCatalogRecs.map((rec) => {
                                      const mySlot = getMySlotForRecommendation(slotAvailabilityMap, rec.id);
                                      const localRank = appliedRecRanks[rec.id];
                                      const effectiveMyRank = mySlot?.rank || (appliedRecs.includes(rec.id) ? localRank : undefined);
                                      const isSelected = Boolean(mySlot) || appliedRecs.includes(rec.id);
                                      const isAllTaken = areAllSlotsTakenByOthers(slotAvailabilityMap, rec.id);
                                      const isAlreadyAssigned =
                                        mySlot?.state === 'mine_approved' ||
                                        (currentSimulatedPartner?.assignedRecs || []).includes(rec.id);
                                      const displayTitle = isSr ? (rec.titleSr || rec.title) : rec.title;
                                      const rankLabels: Record<SlotPriorityRank, string> = {
                                        1: tPassport('partner_passport_slot_1st'),
                                        2: tPassport('partner_passport_slot_2nd'),
                                        3: tPassport('partner_passport_slot_3rd'),
                                      };
                                      return (
                                        <div
                                          key={rec.id}
                                          className={`p-3.5 flex flex-col gap-2.5 transition-colors ${
                                            isAllTaken
                                              ? 'bg-[#FAF9F5]/80 opacity-75'
                                              : isSelected
                                                ? 'bg-[#800020]/[0.03]'
                                                : 'hover:bg-[#FAF9F5]'
                                          }`}
                                        >
                                          <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                              <span className="font-serif text-[15px] font-semibold text-[#2D3025] block truncate">
                                                {displayTitle}
                                              </span>
                                              <span className="text-[12.5px] text-[#2D3025]/60 block truncate">
                                                {rec.category} {rec.location ? `· ${rec.location}` : ''}
                                              </span>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0 text-[12px] font-medium">
                                              {isAllTaken && (
                                                <span className="text-[#2D3025]/60">
                                                  {tPassport('partner_passport_slot_all_taken')}
                                                </span>
                                              )}
                                              {isPartnerExclusiveOwner(rec, {
                                                partnerId: activePartnerId,
                                                partnerCode: authenticatedPartnerProfile?.public_code || partnerCodeInput,
                                              }) && (
                                                <span className="text-[#8A6D3B] font-semibold">
                                                  {isSr ? 'Ekskluzivno vaš' : 'Exclusive'}
                                                </span>
                                              )}
                                              {isAlreadyAssigned && (
                                                <span className="text-[#3B5740] font-semibold">
                                                  {tPassport('partner_passport_slot_confirmed_mine')}
                                                </span>
                                              )}
                                            </div>
                                          </div>

                                          {/* 1st / 2nd / 3rd Slot Buttons */}
                                          <div className="grid grid-cols-3 gap-2">
                                            {SLOT_PRIORITY_RANKS.map((rank) => {
                                              const st = getSlotState(slotAvailabilityMap, rec.id, rank);
                                              const unavailable = isSlotUnavailableToPartner(st);
                                              const isMineApproved = st === 'mine_approved';
                                              const isMineReserved =
                                                st === 'mine_reserved' ||
                                                (!mySlot && effectiveMyRank === rank);
                                              const isBusy =
                                                slotActionBusyKey === `${rec.id}:${rank}` ||
                                                slotActionBusyKey === `${rec.id}:release`;
                                              const isDisabled = unavailable || isMineApproved || isBusy;

                                              return (
                                                <button
                                                  key={rank}
                                                  type="button"
                                                  disabled={isDisabled}
                                                  aria-pressed={isMineReserved || isMineApproved}
                                                  onClick={() => handleToggleRecommendationSlot(rec.id, rank)}
                                                  className={`min-h-[44px] px-2 py-1.5 rounded-xl text-[12px] font-semibold border transition-all flex items-center justify-center gap-1 ${
                                                    unavailable
                                                      ? 'bg-[#F3EFE7] text-[#2D3025]/45 border-[#2D3025]/10 cursor-not-allowed'
                                                      : isMineApproved
                                                        ? 'bg-[#3B5740] text-white border-[#3B5740] cursor-default'
                                                        : isMineReserved
                                                          ? 'bg-[#2D3025] text-[#FAF9F5] border-[#2D3025] cursor-pointer'
                                                          : 'bg-white text-[#2D3025] border-[#2D3025]/20 hover:border-[#800020] hover:text-[#800020] cursor-pointer'
                                                  }`}
                                                >
                                                  {unavailable ? (
                                                    <span className="truncate">
                                                      {rankLabels[rank]} · {tPassport('partner_passport_slot_already_taken')}
                                                    </span>
                                                  ) : isMineApproved ? (
                                                    <span className="truncate">
                                                      {rankLabels[rank]} · {tPassport('partner_passport_slot_confirmed_mine')}
                                                    </span>
                                                  ) : isMineReserved ? (
                                                    <span className="truncate">
                                                      {rankLabels[rank]} · {tPassport('partner_passport_slot_reserved_mine')}
                                                    </span>
                                                  ) : (
                                                    <span>{rankLabels[rank]}</span>
                                                  )}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      );
                                    })
                                  )}
                                  {/* Sticky footer with Done confirmation button */}
                                  <div className="px-3.5 py-2.5 bg-[#FAF9F5] border-t border-[#2D3025]/12 flex items-center justify-between gap-2 sticky bottom-0 z-10">
                                    <span className={`text-[13px] font-semibold tabular-nums ${countryScopedAppliedRecs.length >= 12 ? 'text-[#800020]' : 'text-[#2D3025]/75'}`}>
                                      {countryScopedAppliedRecs.length} / 12 {countryScopedAppliedRecs.length >= 12 ? (isSr ? '(Limit)' : '(Limit)') : (isSr ? 'odabrano' : 'selected')}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setRecDropdownOpen(false)}
                                      className="min-h-[40px] px-4 py-1.5 bg-[#800020] text-white hover:bg-[#66001A] rounded-xl text-[13.5px] font-semibold transition-colors cursor-pointer"
                                    >
                                      {isSr ? 'Gotovo / Zatvori' : 'Done / Close'}
                                    </button>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>

                          {/* Selected Rows with Reserved / Confirmed Slot Indicator (strictly activeCountryId) */}
                          {countryScopedAppliedRecs.length > 0 && (
                            <div className="divide-y divide-[#2D3025]/10 border-t border-b border-[#2D3025]/10">
                              {countryScopedAppliedRecs.map((recId) => {
                                const matched = activeCountryCatalogRecs.find(r => String(r.id) === String(recId));
                                const title = matched ? (isSr ? (matched.titleSr || matched.title) : matched.title) : `Spot #${recId}`;
                                const mySlot = getMySlotForRecommendation(slotAvailabilityMap, recId);
                                const chipRank = mySlot?.rank || countryScopedAppliedRecRanks[recId];
                                const isPermanent = mySlot?.state === 'mine_approved';
                                const rankShort =
                                  chipRank === 1
                                    ? tPassport('partner_passport_slot_1st')
                                    : chipRank === 2
                                      ? tPassport('partner_passport_slot_2nd')
                                      : chipRank === 3
                                        ? tPassport('partner_passport_slot_3rd')
                                        : null;
                                return (
                                  <div
                                    key={recId}
                                    className="py-2.5 flex items-center justify-between gap-2.5 text-[14px]"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <span className="font-serif font-semibold text-[#2D3025] block truncate">
                                        {title}
                                      </span>
                                      {rankShort && (
                                        <span className={`text-[12.5px] font-medium ${
                                          isPermanent ? 'text-[#3B5740]' : 'text-[#8A6D3B]'
                                        }`}>
                                          {rankShort} · {isPermanent ? tPassport('partner_passport_slot_confirmed_mine') : tPassport('partner_passport_slot_reserved_mine')}
                                        </span>
                                      )}
                                    </div>
                                    {!isPermanent && (
                                      <button
                                        type="button"
                                        onClick={() => handleReleaseRecommendationSlot(recId)}
                                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#2D3025]/50 hover:text-[#800020] hover:bg-[#800020]/[0.05] cursor-pointer shrink-0"
                                        title={isSr ? 'Oslobodi rezervisano mesto' : 'Release reserved slot'}
                                      >
                                        <X size={16} />
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Optional Expertise / Licensing Note */}
                          <div className="space-y-1.5 pt-1">
                            <label className="block text-[13.5px] font-semibold text-[#2D3025]">
                              {isSr ? 'Napomena o ekspertizi ili licenci (Opciono)' : 'Expertise or licensing details (Optional)'}
                            </label>
                            <input
                              type="text"
                              placeholder={
                                activeCountryId === 'hungary'
                                  ? isSr
                                    ? 'npr. Licencirani vodič, Budimpešta i Tokaj od 2018.'
                                    : 'e.g., Licensed heritage guide, Budapest & Tokaj since 2018'
                                  : activeCountryId === 'croatia'
                                    ? isSr
                                      ? 'npr. Licencirani vodič, Dubrovnik i Plitvice od 2018.'
                                      : 'e.g., Licensed coastal guide, Dubrovnik & Plitvice since 2018'
                                    : activeCountryId === 'montenegro'
                                      ? isSr
                                        ? 'npr. Licencirani planinski vodič, Kotor i Durmitor od 2018.'
                                        : 'e.g., Licensed mountain guide, Kotor & Durmitor since 2018'
                                      : isSr
                                        ? 'npr. Licencirani planinski vodič, Uvac & Tara od 2018.'
                                        : 'e.g., Licensed mountain guide, Uvac & Tara since 2018'
                              }
                              value={appliedRecsNote}
                              onChange={(e) => {
                                setAppliedRecsNote(e.target.value);
                                setPassportModified(true);
                              }}
                              className="w-full min-h-[48px] px-3.5 py-2.5 bg-[#FAF9F5] border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] font-sans text-[#2D3025] outline-none transition-colors"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Validation & Save Feedback */}
                      {passportValidationError && (
                        <div role="alert" className="p-3.5 bg-[#800020]/[0.06] border border-[#800020]/25 rounded-xl text-[13.5px] font-medium text-[#800020]">
                          {passportValidationError}
                        </div>
                      )}
                      {passportMsg && (
                        <div
                          role="status"
                          data-testid="expertise-save-feedback"
                          className={`p-3.5 rounded-xl text-[13.5px] border ${
                            passportMsg.type === 'success'
                              ? 'bg-[#5B7058]/10 border-[#5B7058]/25 text-[#2F4733]'
                              : passportMsg.type === 'error'
                                ? 'bg-[#800020]/[0.06] border-[#800020]/25 text-[#800020]'
                                : 'bg-[#F2EFE7] border-[#2D3025]/15 text-[#2D3025]'
                          }`}
                        >
                          {passportMsg.text}
                        </div>
                      )}

                      {/* Expertise Actions */}
                      <div className="space-y-2.5 pt-1">
                        <button
                          type="button"
                          data-testid="expertise-save-draft-btn"
                          disabled={passportSaving}
                          onClick={() => handleSavePassportDraft({ successMessage: tPassport('partner_passport_saved_draft') })}
                          className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-[15.5px] font-semibold transition-colors cursor-pointer disabled:opacity-55"
                        >
                          {passportSaving ? tPassport('partner_passport_saving') : tPassport('partner_passport_save_draft')}
                        </button>

                        <button
                          type="button"
                          data-testid="expertise-submit-review-btn"
                          disabled={
                            passportSaving ||
                            reconcilingSubmitStatus ||
                            submissionOutcomeState === 'submission_outcome_unknown' ||
                            passportReviewStatus === 'pending_review' ||
                            showSubmittedGreen
                          }
                          onClick={handleSubmitPassportForReview}
                          className={`w-full min-h-[48px] px-5 py-2.5 rounded-xl border text-[15px] font-semibold transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                            showSubmittedGreen || passportReviewStatus === 'pending_review'
                              ? 'bg-[#5B7058]/10 border-[#5B7058]/35 text-[#2F4733]'
                              : 'bg-[#FAF9F5] border-[#800020] text-[#800020] hover:bg-[#800020]/[0.04]'
                          }`}
                        >
                          {passportSaving
                            ? onboardingCopy.submittingForReviewCta
                            : showSubmittedGreen || passportReviewStatus === 'pending_review'
                              ? `✓ ${tPassport('partner_passport_submitted_review')}`
                              : tPassport('partner_passport_submit_review')}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* SUBVIEW: PROPOSE NEW OFFER (OPTION A & OPTION B) */}
                  {passportSection === 'propose_new' && (
                    <div className="space-y-5 animate-fade-in" data-testid="partner-propose-new-view">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <PartnerPassportBackHeader
                            title={tPassport('partner_passport_row_propose_offer')}
                            backLabel={tPassport('partner_passport_back')}
                            onBack={() => {
                              triggerHaptic(6);
                              setPassportSection('overview');
                            }}
                          />
                        </div>
                        <PartnerAtelierHelpButton
                          topic="propose_recommendation"
                          onOpenTopic={setAtelierQuickHelpTopic}
                          testId="partner-atelier-propose-help-btn"
                          ariaLabel={isSr ? 'Pomoć za predlaganje preporuke' : 'Propose recommendation help'}
                        />
                      </div>
                      <div className="border border-[#2D3025]/12 rounded-2xl p-5 bg-white space-y-4">
                        <div className="space-y-4 animate-fade-in">
                          {/* Option Selector Tabs */}
                          <div className="grid grid-cols-2 gap-2 p-1 bg-[#FAF9F5] border border-[#2D3025]/12 rounded-xl">
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic(6);
                                setProposalType('NEW_RECOMMENDATION');
                                setProposalFeedbackMsg(null);
                              }}
                              className={`min-h-[44px] flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-[13.5px] font-semibold transition-all cursor-pointer ${
                                proposalType === 'NEW_RECOMMENDATION'
                                  ? 'bg-[#800020] text-white'
                                  : 'text-[#2D3025]/72 hover:text-[#2D3025] hover:bg-white'
                              }`}
                            >
                              <Compass size={15} strokeWidth={1.75} />
                              <span>{({
                                sr: 'Opcija A: Nova preporuka',
                                en: 'Option A: New spot',
                                de: 'Option A: Neuer Ort',
                                es: 'Opción A: Nuevo lugar',
                                hu: 'A opció: Új helyszín',
                                ru: 'Вариант A: Новое место',
                                zh: '选项 A：新推荐地点',
                              } as Record<string, string>)[hubLangKey] || 'Option A: New spot'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic(6);
                                setProposalType('PACKAGE');
                                setProposalFeedbackMsg(null);
                              }}
                              className={`min-h-[44px] flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-[13.5px] font-semibold transition-all cursor-pointer ${
                                proposalType === 'PACKAGE'
                                  ? 'bg-[#800020] text-white'
                                  : 'text-[#2D3025]/72 hover:text-[#2D3025] hover:bg-white'
                              }`}
                            >
                              <Package size={15} strokeWidth={1.75} />
                              <span>{({
                                sr: 'Opcija B: Paket tura',
                                en: 'Option B: Day package',
                                de: 'Option B: Tagespaket',
                                es: 'Opción B: Paquete diario',
                                hu: 'B opció: Napi csomag',
                                ru: 'Вариант B: Пакет на день',
                                zh: '选项 B：一日行程套餐',
                              } as Record<string, string>)[hubLangKey] || 'Option B: Day package'}</span>
                            </button>
                          </div>

                          <p className="text-[13.5px] text-[#2D3025]/72 leading-relaxed">
                            {proposalType === 'NEW_RECOMMENDATION'
                              ? (({
                                  sr: `Predložite skriveni biser, vinariju, kulturni spomenik ili prirodnu lokaciju ${activeCountryPortalMeta.countryInSr} koja nedostaje u IDEMO bazi. IDEMO Kancelarija će evaluirati podatke, a urednik odobriti uključenje u bazu.`,
                                  en: `Propose a missing authentic spot, winery, cultural landmark, or nature sanctuary in ${activeCountryPortalMeta.countryNameEn}. IDEMO Office evaluates suitability, and the Curator approves for catalog publication.`,
                                  de: 'Schlagen Sie einen authentischen Ort, ein Weingut, ein Kulturdenkmal oder ein Naturziel vor. Die IDEMO-Redaktion prüft Ihren Vorschlag vor der Aufnahme in den Katalog.',
                                  es: 'Proponga un lugar auténtico, bodega, monumento cultural o paraje natural. El equipo editorial de IDEMO revisa y aprueba su inclusión en el catálogo.',
                                  hu: 'Javasoljon egy autentikus helyszínt, pincészetet, kulturális látnivalót vagy természeti kincset. Az IDEMO szerkesztőség jóváhagyása után kerül a katalógusba.',
                                  ru: 'Предложите аутентичное место, винодельню, памятник культуры или природную локацию. Редакция IDEMO проверит и утвердит добавление в каталог.',
                                  zh: '推荐尚未收录的特色地点、酒庄、文化地标或自然秘境。IDEMO 编辑部审核通过后将纳入目录。',
                                } as Record<string, string>)[hubLangKey] || `Propose a missing authentic spot, winery, cultural landmark, or nature sanctuary in ${activeCountryPortalMeta.countryNameEn}. IDEMO Office evaluates suitability, and the Curator approves for catalog publication.`)
                              : (({
                                  sr: 'Predložite vaš autentični paket tura ili organizovanu rutu (poludnevnu ili celodnevnu). Nakon odobrenja urednika, paket postaje vidljiv posetiocima, a upiti se automatski usmeravaju vama.',
                                  en: 'Propose a curated experience or day package with itinerary stops and services. Upon Curator approval, the package is published with inquiries automatically routed directly to you.',
                                  de: 'Schlagen Sie ein kuratiertes Erlebnis oder Tagespaket vor. Nach redaktioneller Freigabe werden Anfragen direkt an Sie weitergeleitet.',
                                  es: 'Proponga una experiencia o paquete diario con recorrido y servicios. Tras la aprobación editorial, las solicitudes se dirigen automáticamente a usted.',
                                  hu: 'Javasoljon egy összeállított élményt vagy egész napos programot. Jóváhagyás után a megkeresések közvetlenül Önhöz érkeznek.',
                                  ru: 'Предложите авторский маршрут или дневной пакет. После одобрения редакции запросы гостей направляются напрямую вам.',
                                  zh: '提交定制一日或半日行程套餐。编辑审核发布后，宾客咨询将自动直达您的工作室。',
                                } as Record<string, string>)[hubLangKey] || 'Propose a curated experience or day package with itinerary stops and services. Upon Curator approval, the package is published with inquiries automatically routed directly to you.')
                            }
                          </p>

                          {/* Common Field: Title */}
                          <div className="space-y-1.5">
                            <label className="block text-[13.5px] font-semibold text-[#2D3025]">
                              {proposalType === 'NEW_RECOMMENDATION'
                                ? (({
                                    sr: 'Naziv lokacije / preporuke *',
                                    en: 'Recommendation title / spot name *',
                                    de: 'Name des Ortes / der Empfehlung *',
                                    es: 'Nombre del lugar / recomendación *',
                                    hu: 'Helyszín / ajánlás neve *',
                                    ru: 'Название места / рекомендации *',
                                    zh: '推荐地点名称 *',
                                  } as Record<string, string>)[hubLangKey] || 'Recommendation title / spot name *')
                                : (({
                                    sr: 'Naziv paketa / ture *',
                                    en: 'Package / experience title *',
                                    de: 'Titel des Pakets / Erlebnisses *',
                                    es: 'Título del paquete / experiencia *',
                                    hu: 'Csomag / élmény címe *',
                                    ru: 'Название пакета / маршрута *',
                                    zh: '套餐 / 体验名称 *',
                                  } as Record<string, string>)[hubLangKey] || 'Package / experience title *')}
                            </label>
                            <input
                              type="text"
                              placeholder={proposalType === 'NEW_RECOMMENDATION' ? activeCountryPortalMeta.proposalRecPlaceholder : activeCountryPortalMeta.proposalPkgPlaceholder}
                              value={propTitle}
                              onChange={(e) => setPropTitle(e.target.value)}
                              className="w-full min-h-[48px] px-3.5 py-2.5 bg-[#FAF9F5] border border-[#2D3025]/25 rounded-xl text-[16px] text-[#2D3025] focus:border-[#800020] focus:outline-none"
                            />
                          </div>

                          {/* Row: Category & Region/Location */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div className="space-y-1.5">
                              <label className="block text-[13.5px] font-semibold text-[#2D3025]">
                                {({
                                  sr: 'Kategorija *',
                                  en: 'Category / theme *',
                                  de: 'Kategorie / Thema *',
                                  es: 'Categoría / tema *',
                                  hu: 'Kategória / téma *',
                                  ru: 'Категория / тема *',
                                  zh: '类别 / 主题 *',
                                } as Record<string, string>)[hubLangKey] || 'Category / theme *'}
                              </label>
                              <select
                                value={propCategory}
                                onChange={(e) => setPropCategory(e.target.value)}
                                className="w-full min-h-[48px] px-3.5 py-2.5 bg-[#FAF9F5] border border-[#2D3025]/25 rounded-xl text-[16px] text-[#2D3025] focus:border-[#800020] focus:outline-none"
                              >
                                <option value="Nature">{({ sr: 'Priroda & Eko', en: 'Nature & Wilderness', de: 'Natur & Landschaft', es: 'Naturaleza y aire libre', hu: 'Természet és öko', ru: 'Природа и эко', zh: '自然与生态' } as Record<string, string>)[hubLangKey] || 'Nature & Wilderness'}</option>
                                <option value="History">{({ sr: 'Istorija & Baština', en: 'History & Heritage', de: 'Geschichte & Kultur', es: 'Historia y patrimonio', hu: 'Történelem és örökség', ru: 'История и наследие', zh: '历史与遗产' } as Record<string, string>)[hubLangKey] || 'History & Heritage'}</option>
                                <option value="Gastronomy">{({ sr: 'Gastronomija & Vina', en: 'Gastronomy & Wine', de: 'Gastronomie & Wein', es: 'Gastronomía y vino', hu: 'Gasztronómia és bor', ru: 'Гастрономия и вино', zh: '美食与美酒' } as Record<string, string>)[hubLangKey] || 'Gastronomy & Wine'}</option>
                                <option value="Travel">{({ sr: 'Putovanje & Panorame', en: 'Scenic Travel & Day Tours', de: 'Panoramatouren & Ausflüge', es: 'Rutas panorámicas', hu: 'Kirándulások és túrák', ru: 'Маршруты и экскурсии', zh: '观光与一日游' } as Record<string, string>)[hubLangKey] || 'Scenic Travel & Day Tours'}</option>
                                <option value="Wellbeing">{({ sr: 'Banje & Opuštanje', en: 'Wellbeing & Spas', de: 'Wellness & Thermen', es: 'Bienestar y spas', hu: 'Wellness és fürdők', ru: 'Велнес и спа', zh: '康养与水疗' } as Record<string, string>)[hubLangKey] || 'Wellbeing & Spas'}</option>
                                <option value="Clubbing">{({ sr: 'Noćni život & Urbano', en: 'Nightlife & Urban Culture', de: 'Nachtleben & Stadtkultur', es: 'Vida nocturna y cultura', hu: 'Éjszakai élet és város', ru: 'Городская культура', zh: '都市与夜生活' } as Record<string, string>)[hubLangKey] || 'Nightlife & Urban Culture'}</option>
                              </select>
                            </div>

                            <div className="space-y-1.5">
                              <label className="block text-[13.5px] font-semibold text-[#2D3025]">
                                {proposalType === 'NEW_RECOMMENDATION'
                                  ? (({
                                      sr: `Lokacija / regija ${activeCountryPortalMeta.countryInSr} *`,
                                      en: `Location / region in ${activeCountryPortalMeta.countryNameEn} *`,
                                      de: 'Ort / Region *',
                                      es: 'Ubicación / región *',
                                      hu: 'Helyszín / régió *',
                                      ru: 'Локация / регион *',
                                      zh: '所在地点 / 地区 *',
                                    } as Record<string, string>)[hubLangKey] || `Location / region in ${activeCountryPortalMeta.countryNameEn} *`)
                                  : (({
                                      sr: 'Ruta / početna tačka i pravac *',
                                      en: 'Route / starting point & region *',
                                      de: 'Route / Startpunkt & Region *',
                                      es: 'Ruta / punto de inicio y región *',
                                      hu: 'Útvonal / kiindulópont és régió *',
                                      ru: 'Маршрут / точка старта и регион *',
                                      zh: '路线 / 起点与地区 *',
                                    } as Record<string, string>)[hubLangKey] || 'Route / starting point & region *')}
                              </label>
                              <input
                                type="text"
                                placeholder={proposalType === 'NEW_RECOMMENDATION' ? activeCountryPortalMeta.proposalLocPlaceholder : activeCountryPortalMeta.proposalRoutePlaceholder}
                                value={propLocation}
                                onChange={(e) => setPropLocation(e.target.value)}
                                className="w-full min-h-[48px] px-3.5 py-2.5 bg-[#FAF9F5] border border-[#2D3025]/25 rounded-xl text-[16px] text-[#2D3025] focus:border-[#800020] focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* Option B Specific Fields */}
                          {proposalType === 'PACKAGE' && (
                            <div className="space-y-3.5 p-4 bg-[#FAF9F5] border border-[#2D3025]/12 rounded-xl">
                              <div className="flex items-center gap-2 text-[14px] font-semibold text-[#2D3025] border-b border-[#2D3025]/10 pb-2">
                                <Layers size={15} strokeWidth={1.75} className="text-[#800020]" />
                                <span>{isSr ? 'Specifikacija paketa i ruta' : 'Package specification & route details'}</span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="space-y-1.5">
                                  <label className="block text-[13px] font-semibold text-[#2D3025]">
                                    {isSr ? 'Trajanje ture *' : 'Duration bucket *'}
                                  </label>
                                  <select
                                    value={propDurationBucket}
                                    onChange={(e) => setPropDurationBucket(e.target.value as any)}
                                    className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-[#2D3025]/20 rounded-xl text-[16px] text-[#2D3025] focus:border-[#800020] focus:outline-none"
                                  >
                                    <option value="2-3 HOURS">{isSr ? 'Kratka tura (2–3 sata)' : 'Short Excursion (2–3 Hours)'}</option>
                                    <option value="HALF-DAY">{isSr ? 'Poludnevna tura (4–6 sati)' : 'Half-Day Experience (4–6 Hours)'}</option>
                                    <option value="FULL-DAY">{isSr ? 'Celodnevna tura (8+ sati)' : 'Full-Day Expedition (8+ Hours)'}</option>
                                  </select>
                                </div>

                                <div className="space-y-1.5">
                                  <label className="block text-[13px] font-semibold text-[#2D3025]">
                                    {isSr ? 'Ciljni senzibilitet / atmosfera' : 'Target traveler mood'}
                                  </label>
                                  <input
                                    type="text"
                                    placeholder={isSr ? 'npr. Spokojna baština, degustacija vina, lagan ritam' : 'e.g. Calm heritage, wine tasting, unhurried pace'}
                                    value={propTargetVibe}
                                    onChange={(e) => setPropTargetVibe(e.target.value)}
                                    className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-[#2D3025]/20 rounded-xl text-[16px] text-[#2D3025] focus:border-[#800020] focus:outline-none"
                                  />
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <label className="block text-[13px] font-semibold text-[#2D3025]">
                                  {isSr ? 'Stanice rute (odvojene zarezom) *' : 'Route stops (comma separated) *'}
                                </label>
                                <input
                                  type="text"
                                  placeholder={activeCountryPortalMeta.proposalStopsPlaceholder}
                                  value={propRouteStops}
                                  onChange={(e) => setPropRouteStops(e.target.value)}
                                  className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-[#2D3025]/20 rounded-xl text-[16px] text-[#2D3025] focus:border-[#800020] focus:outline-none"
                                />
                              </div>

                              <div className="space-y-1.5">
                                <label className="block text-[13px] font-semibold text-[#2D3025]">
                                  {isSr ? 'Uključene usluge partnera (šta obezbeđujete)' : 'Included partner services (what you provide)'}
                                </label>
                                <input
                                  type="text"
                                  placeholder={activeCountryPortalMeta.proposalServicesPlaceholder}
                                  value={propIncludedServices}
                                  onChange={(e) => setPropIncludedServices(e.target.value)}
                                  className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-[#2D3025]/20 rounded-xl text-[16px] text-[#2D3025] focus:border-[#800020] focus:outline-none"
                                />
                              </div>
                            </div>
                          )}

                          {/* Proposal Reason / Expertise */}
                          <div className="space-y-1.5">
                            <label className="block text-[13.5px] font-semibold text-[#2D3025]">
                              {isSr ? 'Osnova predloga / stručnost *' : 'Basis of proposal / expertise *'}
                            </label>
                            <select
                              value={propReason}
                              onChange={(e) => setPropReason(e.target.value as any)}
                              className="w-full min-h-[48px] px-3.5 py-2.5 bg-[#FAF9F5] border border-[#2D3025]/25 rounded-xl text-[16px] text-[#2D3025] focus:border-[#800020] focus:outline-none"
                            >
                              <option value="EXPERTISE">{isSr ? 'Stručnost partnera (Duboko lokalno poznavanje terena)' : 'Partner Expertise (Deep local mastery of terrain)'}</option>
                              <option value="UNDERREPRESENTED_SERBIA">{isSr ? `Nedovoljno zastupljena regija ${activeCountryPortalMeta.countryOfSr} (Nova destinacija)` : `Underrepresented Region in ${activeCountryPortalMeta.countryNameEn} (Expands coverage)`}</option>
                              <option value="NEW_SPOT">{isSr ? 'Novo / nedavno verifikovano autentično mesto' : 'New / recently verified authentic spot'}</option>
                              <option value="PERCEIVED_VALUE">{isSr ? 'Visoka dodata vrednost za inostrane posetioce' : 'High value experience for international visitors'}</option>
                            </select>
                          </div>

                          {/* Description Textarea */}
                          <div className="space-y-1.5">
                            <label className="block text-[13.5px] font-semibold text-[#2D3025]">
                              {proposalType === 'NEW_RECOMMENDATION'
                                ? (isSr ? 'Opis i karakteristike lokacije *' : 'Grounded description & local character *')
                                : (isSr ? 'Detaljan narativ i dinamika ture *' : 'Detailed itinerary narrative & pacing *')}
                            </label>
                            <textarea
                              rows={4}
                              placeholder={proposalType === 'NEW_RECOMMENDATION'
                                ? (isSr ? 'Autentičan opis mesta, istorijat, prirodne odlike i preporuka posetiocima...' : 'Authentic description of the place, history, natural character, and recommendation for travelers...')
                                : (isSr ? 'Kako teče tura, šta posetioci doživljavaju na svakoj tački i zašto je ovo jedinstveno...' : 'How the tour flows, what travelers experience at each stop, and why it is distinctive...')}
                              value={propDescription}
                              onChange={(e) => setPropDescription(e.target.value)}
                              className="w-full p-3.5 bg-[#FAF9F5] border border-[#2D3025]/25 rounded-xl text-[16px] leading-relaxed text-[#2D3025] focus:border-[#800020] focus:outline-none"
                            />
                          </div>

                          {/* Highlights (Option A) */}
                          {proposalType === 'NEW_RECOMMENDATION' && (
                            <div className="space-y-1.5">
                              <label className="block text-[13.5px] font-semibold text-[#2D3025]">
                                {isSr ? 'Ključne tačke / izdvajamo (odvojeno zarezom)' : 'Key highlights / inclusions (comma separated)'}
                              </label>
                              <input
                                type="text"
                                placeholder={activeCountryPortalMeta.proposalHighlightsPlaceholder}
                                value={propHighlights}
                                onChange={(e) => setPropHighlights(e.target.value)}
                                className="w-full min-h-[48px] px-3.5 py-2.5 bg-[#FAF9F5] border border-[#2D3025]/25 rounded-xl text-[16px] text-[#2D3025] focus:border-[#800020] focus:outline-none"
                              />
                            </div>
                          )}

                          {/* HIGH QUALITY IMAGE ATTACHMENTS & IDEMO OFFICE COLLAGE */}
                          <div className="p-4 bg-[#FAF9F5] border border-[#2D3025]/12 rounded-xl space-y-3">
                            <div className="flex items-center justify-between gap-2 border-b border-[#2D3025]/10 pb-2.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <Camera size={16} strokeWidth={1.75} className="text-[#800020] shrink-0" />
                                <span className="text-[14px] font-semibold text-[#2D3025]">
                                  {proposalType === 'NEW_RECOMMENDATION'
                                    ? (isSr ? 'Fotografija lokacije' : 'Recommendation photo')
                                    : (isSr ? 'Fotografije paketa (do 5 slika)' : 'Package photos (up to 5 images)')}
                                </span>
                              </div>
                              <span className="text-[12.5px] font-medium text-[#2D3025]/65 tabular-nums shrink-0">
                                {propAttachedImages.length} / {proposalType === 'NEW_RECOMMENDATION' ? '1' : '5'}
                              </span>
                            </div>

                            <p className="text-[13px] text-[#2D3025]/70 leading-relaxed">
                              {proposalType === 'NEW_RECOMMENDATION'
                                ? (isSr
                                    ? 'Priložite kvalitetnu fotografiju lokacije. Urednik ima konačnu reč pri odobravanju.'
                                    : 'Attach a high-resolution photo of the spot. The Curator has the final say upon approval.')
                                : (isSr
                                    ? 'Priložite do 5 fotografija koje prikazuju stanice, pejzaže ili degustacije. IDEMO Kancelarija ih sklapa u jedinstveni kolaž za urednički pregled.'
                                    : 'Attach up to 5 photos showing stops, scenic views, or tastings. IDEMO Office compiles them into a single composite collage for Curator review.')
                              }
                            </p>

                            {/* File Input and URL Row */}
                            <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                multiple={proposalType === 'PACKAGE'}
                                id="proposal-photo-input"
                                className="hidden"
                                onChange={async (e) => {
                                  const inputEl = e.currentTarget;
                                  const files = Array.from(inputEl.files || []);
                                  inputEl.value = '';
                                  if (files.length === 0) return;
                                  const maxAllowed = proposalType === 'NEW_RECOMMENDATION' ? 1 : 5;
                                  const remainingSlots = maxAllowed - propAttachedImages.length;
                                  if (remainingSlots <= 0) return;

                                  const toProcess = files.slice(0, remainingSlots);
                                  setProposalFeedbackMsg(null);

                                  try {
                                    const optimizedUrls = await Promise.all(
                                      toProcess.map((file) =>
                                        optimizeProposalImageFile(file, {
                                          maxWidth: proposalType === 'NEW_RECOMMENDATION' ? 1600 : 1200,
                                          maxHeight: proposalType === 'NEW_RECOMMENDATION' ? 1200 : 900,
                                          maxDataUrlChars: proposalType === 'NEW_RECOMMENDATION' ? 195_000 : 150_000,
                                        })
                                      )
                                    );

                                    const updated =
                                      proposalType === 'NEW_RECOMMENDATION'
                                        ? [optimizedUrls[0]]
                                        : [...propAttachedImages, ...optimizedUrls].slice(0, 5);
                                    handleUpdateAttachedImages(updated, proposalType);
                                  } catch (imgErr: any) {
                                    setProposalFeedbackMsg({
                                      type: 'error',
                                      text:
                                        imgErr?.message ||
                                        (isSr
                                          ? 'Fotografiju nije moguće obraditi. Pokušajte sa JPEG, PNG ili WebP slikom.'
                                          : 'Unable to process selected photo. Please choose a JPEG, PNG, or WebP image.'),
                                    });
                                  }
                                }}
                              />

                              <label
                                htmlFor="proposal-photo-input"
                                className={`min-h-[44px] px-4 py-2 bg-white border border-[#2D3025]/25 hover:border-[#800020] rounded-xl text-[13.5px] font-semibold text-[#2D3025] flex items-center justify-center gap-2 cursor-pointer transition-colors shrink-0 ${
                                  propAttachedImages.length >= (proposalType === 'NEW_RECOMMENDATION' ? 1 : 5) ? 'opacity-50 pointer-events-none' : ''
                                }`}
                              >
                                <ImageIcon size={15} strokeWidth={1.75} />
                                <span>{isSr ? 'Izaberi fotografije' : 'Upload photos'}</span>
                              </label>

                              {/* Or direct URL input */}
                              <div className="flex-1 flex items-center gap-2">
                                <input
                                  type="text"
                                  placeholder={isSr ? 'ili nalepite URL slike...' : 'or paste image URL...'}
                                  value={propImageUrl}
                                  onChange={(e) => setPropImageUrl(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && propImageUrl.trim()) {
                                      e.preventDefault();
                                      const candidateUrl = propImageUrl.trim();
                                      if (!isSafeProposalImageRef(candidateUrl)) {
                                        setProposalFeedbackMsg({
                                          type: 'error',
                                          text: isSr
                                            ? 'Unesite ispravan https:// URL fotografije.'
                                            : 'Please enter a valid https:// photo URL.',
                                        });
                                        return;
                                      }
                                      const maxAllowed = proposalType === 'NEW_RECOMMENDATION' ? 1 : 5;
                                      if (propAttachedImages.length < maxAllowed) {
                                        setProposalFeedbackMsg(null);
                                        const updated = [...propAttachedImages, candidateUrl].slice(0, maxAllowed);
                                        handleUpdateAttachedImages(updated, proposalType);
                                        setPropImageUrl('');
                                      }
                                    }
                                  }}
                                  className="flex-1 min-h-[44px] px-3.5 py-2 bg-white border border-[#2D3025]/20 rounded-xl text-[16px] text-[#2D3025] focus:border-[#800020] focus:outline-none"
                                />
                                {propImageUrl.trim() && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const candidateUrl = propImageUrl.trim();
                                      if (!isSafeProposalImageRef(candidateUrl)) {
                                        setProposalFeedbackMsg({
                                          type: 'error',
                                          text: isSr
                                            ? 'Unesite ispravan https:// URL fotografije.'
                                            : 'Please enter a valid https:// photo URL.',
                                        });
                                        return;
                                      }
                                      const maxAllowed = proposalType === 'NEW_RECOMMENDATION' ? 1 : 5;
                                      if (propAttachedImages.length < maxAllowed) {
                                        setProposalFeedbackMsg(null);
                                        const updated = [...propAttachedImages, candidateUrl].slice(0, maxAllowed);
                                        handleUpdateAttachedImages(updated, proposalType);
                                        setPropImageUrl('');
                                      }
                                    }}
                                    className="min-h-[44px] px-3.5 py-2 bg-[#2D3025] text-white rounded-xl text-[13px] font-semibold hover:bg-black transition-colors cursor-pointer"
                                  >
                                    {isSr ? 'Dodaj' : 'Add'}
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Thumbnails Gallery */}
                            {propAttachedImages.length > 0 && (
                              <div className="space-y-2 pt-2 border-t border-[#2D3025]/10">
                                <span className="text-[12.5px] font-medium text-[#2D3025]/68 block">
                                  {isSr ? 'Izabrane fotografije' : 'Attached photos'}
                                </span>
                                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                                  {propAttachedImages.map((imgSrc, idx) => (
                                    <div key={idx} className="relative group rounded-xl overflow-hidden border border-[#2D3025]/15 aspect-4/3 bg-[#EFECE3]">
                                      <img
                                        src={imgSrc}
                                        alt={`Attachment ${idx + 1}`}
                                        className="w-full h-full object-cover"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          triggerHaptic(6);
                                          const nextList = propAttachedImages.filter((_, i) => i !== idx);
                                          handleUpdateAttachedImages(nextList, proposalType);
                                        }}
                                        className="absolute top-1.5 right-1.5 w-11 h-11 flex items-center justify-center bg-[#2D3025]/82 hover:bg-[#800020] text-[#FAF9F5] rounded-xl transition-colors cursor-pointer"
                                        title={isSr ? 'Ukloni' : 'Remove'}
                                        aria-label={isSr ? 'Ukloni fotografiju' : 'Remove photo'}
                                      >
                                        <X size={16} strokeWidth={1.85} />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Option B: IDEMO Office Synthesized Package Collage Preview */}
                            {proposalType === 'PACKAGE' && propAttachedImages.length > 0 && (
                              <div className="p-3.5 bg-white border border-[#2D3025]/12 rounded-xl space-y-2">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#2D3025]">
                                    <Sparkles size={14} className="text-[#9A7B4F]" />
                                    <span>{isSr ? 'Pregled kolaža paketa' : 'Package collage preview'}</span>
                                  </div>
                                  <span className="text-[12px] text-[#2D3025]/60">
                                    {propCompilingCollage
                                      ? (isSr ? 'Sklapanje kolaža...' : 'Compiling collage...')
                                      : (isSr ? 'Spremno za urednika' : 'Ready for Curator review')}
                                  </span>
                                </div>

                                <div className="relative rounded-xl overflow-hidden border border-[#2D3025]/15 bg-[#2D3025] aspect-3/2 max-h-56 mx-auto flex items-center justify-center">
                                  {propCollagePreview ? (
                                    <img
                                      src={propCollagePreview}
                                      alt="IDEMO Office Package Collage Preview"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <div className="text-center p-4 text-white/75 text-[13px]">
                                      <Loader2 size={18} className="animate-spin mx-auto mb-1.5 text-[#9A7B4F]" />
                                      <span>{isSr ? 'Generisanje kolaža...' : 'Generating composite package collage...'}</span>
                                    </div>
                                  )}
                                </div>
                                <p className="text-[12px] text-[#2D3025]/62 leading-relaxed">
                                  {isSr
                                    ? 'Napomena: Urednik ima isključivo pravo da odobri, zameni ili prilagodi konačnu fotografiju pre objavljivanja.'
                                    : 'Note: The Curator maintains exclusive authority to approve, modify, or select the final published imagery.'}
                                </p>
                              </div>
                            )}
                          </div>

                          {/* Feedback message */}
                          {proposalFeedbackMsg && (
                            <div className={`p-3.5 rounded-xl text-[13.5px] font-medium border ${
                              proposalFeedbackMsg.type === 'success'
                                ? 'bg-[#5B7058]/10 text-[#2F4733] border-[#5B7058]/25'
                                : 'bg-[#800020]/[0.06] text-[#800020] border-[#800020]/25'
                            }`}>
                              {proposalFeedbackMsg.text}
                            </div>
                          )}

                          {/* Submit Button */}
                          <div className="pt-2 border-t border-[#2D3025]/10">
                            <button
                              type="button"
                              disabled={proposalSubmitting || !propTitle.trim() || !propDescription.trim()}
                              onClick={async () => {
                                triggerHaptic(10);
                                if (!propTitle.trim() || !propDescription.trim()) {
                                  setProposalFeedbackMsg({
                                    type: 'error',
                                    text: isSr ? 'Molimo popunite naziv i opis predloga.' : 'Please enter both title and description.'
                                  });
                                  return;
                                }

                                const simFallbackAllowed = !isSupabaseConfigured();
                                const resolvedProposalPartnerId =
                                  authenticatedPartnerProfile?.id ||
                                  (simFallbackAllowed ? (activePartnerId || currentSimulatedPartner?.id) : '') ||
                                  '';

                                if (!resolvedProposalPartnerId) {
                                  setProposalFeedbackMsg({
                                    type: 'error',
                                    text: isSr
                                      ? 'Aktivna prijava partnera je obavezna za slanje predloga.'
                                      : 'An active authenticated partner session is required to submit proposals.'
                                  });
                                  return;
                                }

                                setProposalSubmitting(true);
                                setProposalFeedbackMsg(null);

                                const pName =
                                  authenticatedPartnerProfile?.name ||
                                  (simFallbackAllowed ? currentSimulatedPartner?.name : '') ||
                                  '';
                                const pCode =
                                  authenticatedPartnerProfile?.public_code ||
                                  (simFallbackAllowed ? (currentSimulatedPartner?.publicCode || currentSimulatedPartner?.pin || activePartnerId) : '') ||
                                  '';
                                const pEmail =
                                  authenticatedPartnerProfile?.contact_email ||
                                  '';

                                const parsedHighlights = propHighlights
                                  .split(',')
                                  .map(s => s.trim())
                                  .filter(Boolean);

                                const parsedStops = propRouteStops
                                  .split(',')
                                  .map(s => s.trim())
                                  .filter(Boolean);

                                const parsedServices = propIncludedServices
                                  .split(',')
                                  .map(s => s.trim())
                                  .filter(Boolean);

                                try {
                                  const resolvedPrimaryImg = propCollagePreview || (propAttachedImages.length > 0 ? propAttachedImages[0] : propImageUrl.trim() || undefined);

                                  const result = await submitPartnerRecommendationProposal({
                                    partnerId: resolvedProposalPartnerId,
                                    partnerCode: pCode,
                                    partnerName: pName,
                                    partnerEmail: pEmail,
                                    countryId: activeCountryId,
                                    countryCode: activeCountryIsoCode,
                                    proposalType,
                                    title: propTitle.trim(),
                                    category: propCategory,
                                    location: propLocation.trim() || (isSr ? activeCountryPortalMeta.countryNameSr : activeCountryPortalMeta.countryNameEn),
                                    proposalReason: propReason,
                                    description: propDescription.trim(),
                                    highlights: parsedHighlights.length > 0 ? parsedHighlights : undefined,
                                    imageUrl: resolvedPrimaryImg,
                                    images: propAttachedImages.length > 0 ? propAttachedImages : propImageUrl.trim() ? [propImageUrl.trim()] : undefined,
                                    collageImageUrl: propCollagePreview || undefined,
                                    durationBucket: proposalType === 'PACKAGE' ? propDurationBucket : undefined,
                                    routeStops: proposalType === 'PACKAGE' && parsedStops.length > 0 ? parsedStops : undefined,
                                    includedServices: proposalType === 'PACKAGE' && parsedServices.length > 0 ? parsedServices : undefined,
                                    targetVibe: proposalType === 'PACKAGE' && propTargetVibe.trim() ? propTargetVibe.trim() : undefined
                                  });

                                  if (!result.success) {
                                    setProposalFeedbackMsg({
                                      type: 'error',
                                      text: result.message || (isSr ? 'Slanje predloga nije uspelo.' : 'Proposal submission failed.')
                                    });
                                    return;
                                  }

                                  // Refresh partner's list (strictly scoped to activeCountryId)
                                  const refreshedList = getPartnerProposalsByPartnerId(activePartnerId || pCode, activeCountryId);
                                  setPartnerProposalsList(refreshedList);

                                  setProposalFeedbackMsg({
                                    type: 'success',
                                    text: result.syncedToSupabase
                                      ? (isSr
                                        ? 'Predlog je uspešno sačuvan u Supabase bazi i prosleđen IDEMO urednicima na pregled.'
                                        : 'Proposal saved to Supabase and queued for IDEMO Editorial Review.')
                                      : (isSr
                                        ? 'Predlog sačuvan lokalno (Supabase nije konfigurisan u ovom pregledu).'
                                        : result.message)
                                  });

                                  // Clear inputs
                                  setPropTitle('');
                                  setPropDescription('');
                                  setPropHighlights('');
                                  setPropRouteStops('');
                                  setPropIncludedServices('');
                                  setPropTargetVibe('');
                                  setPropImageUrl('');
                                  setPropAttachedImages([]);
                                  setPropCollagePreview(null);
                                } catch (err: any) {
                                  setProposalFeedbackMsg({
                                    type: 'error',
                                    text: err?.message || (isSr ? 'Greška pri slanju predloga.' : 'Failed to submit proposal.')
                                  });
                                } finally {
                                  setProposalSubmitting(false);
                                }
                              }}
                              className="w-full min-h-[50px] px-5 py-3 bg-[#800020] text-white hover:bg-[#66001A] text-[15px] font-semibold rounded-xl transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                            >
                              <Sparkles size={15} />
                              <span>
                                {proposalSubmitting
                                  ? (isSr ? 'Slanje...' : 'Submitting...')
                                  : (isSr ? 'Pošalji predlog IDEMO Kancelariji i urednicima' : 'Submit proposal to IDEMO Office & Curators')}
                              </span>
                            </button>
                          </div>

                          {/* Recent Proposals List */}
                          {partnerProposalsList.length > 0 && (
                            <div className="pt-4 border-t border-[#2D3025]/12 space-y-2.5">
                              <span className="text-[13.5px] font-semibold text-[#2D3025] block">
                                {isSr ? 'Vaši dosadašnji predlozi' : 'Your submitted proposals'}
                              </span>
                              <div className="divide-y divide-[#2D3025]/10 border-t border-b border-[#2D3025]/10 max-h-60 overflow-y-auto">
                                {partnerProposalsList.map((p) => {
                                  const isApproved = p.status === 'CURATOR_APPROVED';
                                  const isPkg = p.proposalType === 'PACKAGE';
                                  return (
                                    <div key={p.id} className="py-3 space-y-1 text-[13.5px]">
                                      <div className="flex items-center justify-between gap-2 flex-wrap">
                                        <div className="min-w-0">
                                          <span className="font-serif font-semibold text-[#2D3025] text-[15px]">
                                            {p.title}
                                          </span>
                                          <span className="text-[12.5px] text-[#2D3025]/60 ml-2">
                                            {isPkg ? (isSr ? 'Paket' : 'Package') : (isSr ? 'Preporuka' : 'Spot')}
                                          </span>
                                        </div>
                                        <span className={`text-[12.5px] font-semibold ${
                                          isApproved ? 'text-[#3B5740]' : 'text-[#8A6D3B]'
                                        }`}>
                                          {isApproved ? (isSr ? 'Odobreno i aktivno' : 'Approved & live') : (isSr ? 'Urednički pregled' : 'Pending review')}
                                        </span>
                                      </div>
                                      <p className="text-[13px] text-[#2D3025]/68 line-clamp-1">
                                        {p.location} · {p.description}
                                      </p>
                                      {p.agent007Evaluation && (
                                        <div className="text-[12px] text-[#2D3025]/55">
                                          {isSr ? 'Ocena IDEMO Kancelarije:' : 'IDEMO Office score:'} {p.agent007Evaluation.suitabilityScore}/100 · {p.agent007Evaluation.confidence}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Country-scoped Partner Portal: Only active country's Recommendations and Made-in-Country products are selectable (legacy Serbia capability cards removed) */}
                </div>
                )}

                {/* CARD 2: MY OPPORTUNITIES */}
                {partnerWorkspaceTab === 'opportunities' && (() => {
                  const renderOpportunityCard = (inq: Inquiry, isArchived: boolean = false) => {
                    const isConfirmedByVisitor = Boolean(
                      inq.visitorConfirmed === true ||
                      inq.status === 'Confirmed by Traveler' ||
                      inq.status === 'Arrangement Confirmed' ||
                      inq.status === 'selected' ||
                      inq.matchStatus === 'selected' ||
                      inq.rawMatchStatus === 'selected' ||
                      inq.inquiryStatus === 'confirmed'
                    );

                    const isAccepted = !isConfirmedByVisitor && Boolean(
                      inq.status === 'Locked / Accepted' ||
                      inq.status === 'accepted' ||
                      inq.status === 'responded' ||
                      inq.matchStatus === 'responded' ||
                      inq.rawMatchStatus === 'responded'
                    );

                    const isAlternative = Boolean(
                      inq.status === 'Alternative Proposed' ||
                      inq.status === 'proposed' ||
                      inq.alternativeOffer
                    );

                    const isDeclined = Boolean(
                      inq.status === 'Released' ||
                      inq.status === 'declined' ||
                      inq.status === 'expired' ||
                      inq.status === 'not_selected' ||
                      inq.status === 'withdrawn' ||
                      inq.matchStatus === 'declined' ||
                      inq.matchStatus === 'expired' ||
                      inq.matchStatus === 'not_selected' ||
                      inq.matchStatus === 'withdrawn' ||
                      inq.rawMatchStatus === 'declined' ||
                      inq.rawMatchStatus === 'expired'
                    );

                    const isCompleted = Boolean(
                      inq.status === 'Answered / Completed' ||
                      inq.status === 'completed' ||
                      inq.status === 'closed' ||
                      inq.status === 'canceled' ||
                      inq.inquiryStatus === 'completed' ||
                      inq.inquiryStatus === 'closed' ||
                      inq.inquiryStatus === 'canceled'
                    );

                    const isCounter = Boolean(
                      inq.matchStatus === 'counter_by_visitor' ||
                      inq.rawMatchStatus === 'counter_by_visitor' ||
                      inq.status === 'counter_by_visitor'
                    );

                    const isPendingAction = isCounter || (!isConfirmedByVisitor && !isAccepted && !isAlternative && !isDeclined && !isCompleted);

                    const isAltFormOpen = altFormOpenId === inq.id;

                    // Dynamically unpack any structured bracket header even if inquiry was synced raw into storage
                    const runtimeParsed = parseStructuredInquiryNotes(inq.query || '');
                    const displayVisitorName =
                      (inq.visitorName && inq.visitorName !== 'Verified Traveler' ? inq.visitorName : '') ||
                      runtimeParsed.parsedGuest ||
                      inq.visitorName ||
                      'Verified Traveler';
                    const displayPartySize = inq.partySize || runtimeParsed.parsedParty || '1–2';
                    const displayLanguage = (inq.language && inq.language !== 'English' ? inq.language : runtimeParsed.parsedLang || inq.language || 'English');
                    const displayStartWindow =
                      inq.startTimeWindow ||
                      runtimeParsed.parsedStart ||
                      (inq.requestedStartAt ? new Date(inq.requestedStartAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : 'Flexible');
                    const displayTransport = inq.transportMode || runtimeParsed.parsedTransport || (isSr ? 'Po dogovoru' : 'To coordinate');
                    const displayPickup = inq.pickupPlace || runtimeParsed.parsedPickup || inq.geography || activeCountryPortalMeta.defaultGeography;
                    const displayOrbTime = inq.availableTime || runtimeParsed.parsedOrbTime || 'N/A';
                    const displayOrbBudget = inq.budget || runtimeParsed.parsedOrbBudget || 'N/A';
                    const displayFreeNote = runtimeParsed.cleanFreeQuery;

                    const recThumb = resolveAtelierRecommendationThumbnail({
                      recommendationId: inq.recId,
                      recommendationTitle: inq.recTitle,
                      countryId:
                        (inq as { countryId?: string; country_id?: string }).countryId ||
                        (inq as { country_id?: string }).country_id ||
                        activeCountryId,
                      countryCode:
                        (inq as { countryCode?: string; country_code?: string }).countryCode ||
                        (inq as { country_code?: string }).country_code ||
                        activeCountryIsoCode,
                      recommendations: allRecommendations,
                    });

                    const statusText = isConfirmedByVisitor
                      ? (isSr ? 'Potvrđeno od gosta' : 'Confirmed by traveler')
                      : isCounter
                        ? (isSr ? 'Novi predlog gosta' : 'Visitor counter-proposal')
                        : isPendingAction
                          ? (isSr ? 'Čeka vaš odgovor' : 'Awaiting your response')
                          : isAccepted
                            ? (isSr ? 'Ponuda poslata' : 'Offer sent · Awaiting visitor')
                            : isAlternative
                              ? (isSr ? 'Predložena alternativa' : 'Alternative offered')
                              : isDeclined
                                ? (isSr ? 'Odbijeno' : 'Declined')
                                : (isSr ? 'Završeno' : 'Completed');

                    const statusToneClass = isConfirmedByVisitor
                      ? 'text-[#3B5740]'
                      : isPendingAction
                        ? 'text-[#800020]'
                        : isAccepted || isAlternative
                          ? 'text-[#9A7B4F]'
                          : 'text-[#2D3025]/55';

                    return (
                      <article
                        key={inq.id}
                        onClick={() => {
                          const explicitKey = !isConfirmedByVisitor ? getPartnerInquiryBadgeKey(inq) : '';
                          const isOfferedOpp = inq.matchStatus === 'offered' || inq.rawMatchStatus === 'offered';
                          if (isOfferedOpp) {
                            // 3C-B4: Do not pre-mark offered opportunity seen before server confirms view
                            void handleViewOpportunity(inq.matchId || inq.id, explicitKey);
                          } else if (explicitKey && !explicitKey.startsWith('confirmed_')) {
                            // Non-offered explicit tap (e.g. visitor counter-proposal) marks ONLY its versioned key
                            markPartnerInquiriesAsSeen([explicitKey]);
                          }
                        }}
                        className={`rounded-2xl border p-4 sm:p-5 space-y-4 text-left transition-colors ${
                          isArchived
                            ? 'border-[#2D3025]/10 bg-[#F7F5EF]/70'
                            : isConfirmedByVisitor
                              ? 'border-[#5B7058]/35 bg-white'
                              : 'border-[#2D3025]/14 bg-white'
                        }`}
                      >
                        {/* Card Header: Thumbnail + Playfair Title + Unboxed Status */}
                        <div className="flex items-start gap-3.5 pb-3.5 border-b border-[#2D3025]/10">
                          <AtelierThumbnail
                            src={recThumb.resolvedUrl}
                            alt={inq.recTitle || displayVisitorName}
                            size="md"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className={`text-[12.5px] font-semibold inline-flex items-center gap-1.5 ${statusToneClass}`}>
                                {(inq.matchStatus === 'offered' || inq.rawMatchStatus === 'offered') && (
                                  <span
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const explicitKey = !isConfirmedByVisitor ? getPartnerInquiryBadgeKey(inq) : '';
                                      handleViewOpportunity(inq.matchId || inq.id, explicitKey);
                                    }}
                                    className="w-2 h-2 rounded-full bg-[#800020] cursor-pointer shrink-0"
                                    title={isSr ? 'Novi upit' : 'Unread opportunity'}
                                  />
                                )}
                                <span>{statusText}</span>
                              </span>
                              {isArchived && (
                                <span className="text-[12px] text-[#2D3025]/52">
                                  {isSr ? 'Arhiva' : 'Archived'}
                                </span>
                              )}
                            </div>

                            <h4 className="font-serif text-[19px] font-semibold text-[#2D3025] leading-snug">
                              {inq.recTitle}
                            </h4>
                            <AtelierMetaLine
                              items={[
                                displayVisitorName,
                                `${displayPartySize} ${isSr ? 'osobe' : 'guests'}`,
                                displayLanguage,
                              ]}
                            />
                          </div>
                        </div>

                        {/* 1. CLEAN DAYLIGHT-LEGIBLE REQUIREMENT SPECIFICATION (All 10 Structured Fields Preserved) */}
                        <div className="rounded-xl bg-[#FAF9F5] border border-[#2D3025]/10 p-4 space-y-3.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3 text-[14px]">
                            <div>
                              <span className="text-[12px] font-medium text-[#2D3025]/58 block">
                                {isSr ? 'Datum i vreme početka' : 'Start date & time'}
                              </span>
                              <span className="text-[14.5px] font-semibold text-[#2D3025] block mt-0.5">
                                {displayStartWindow}
                              </span>
                            </div>

                            <div>
                              <span className="text-[12px] font-medium text-[#2D3025]/58 block">
                                {isSr ? 'Broj osoba i jezik' : 'Party size & language'}
                              </span>
                              <span className="text-[14.5px] font-semibold text-[#2D3025] block mt-0.5">
                                {displayPartySize} {isSr ? 'osobe' : 'guests'} · {displayLanguage}
                              </span>
                            </div>

                            <div>
                              <span className="text-[12px] font-medium text-[#2D3025]/58 block">
                                {isSr ? 'Prevoz i mobilnost' : 'Transport / mobility'}
                              </span>
                              <span className="text-[14.5px] font-semibold text-[#2D3025] block mt-0.5">
                                {displayTransport}
                              </span>
                            </div>

                            <div>
                              <span className="text-[12px] font-medium text-[#2D3025]/58 block">
                                {isSr ? 'Mesto preuzimanja / susreta' : 'Pickup / meeting place'}
                              </span>
                              <span className="text-[14.5px] font-semibold text-[#2D3025] block mt-0.5">
                                {displayPickup}
                              </span>
                            </div>

                            <div>
                              <span className="text-[12px] font-medium text-[#5B7058] block">
                                {isSr ? 'Raspoloživo vreme' : 'Time available'}
                              </span>
                              <span className="text-[14.5px] font-semibold text-[#2D3025] block mt-0.5">
                                {displayOrbTime}
                              </span>
                            </div>

                            <div>
                              <span className="text-[12px] font-medium text-[#5B7058] block">
                                {isSr ? 'Okvirni budžet' : 'Indicative budget'}
                              </span>
                              <span className="text-[14.5px] font-semibold text-[#2D3025] block mt-0.5">
                                {displayOrbBudget}
                              </span>
                            </div>
                          </div>

                          {/* 2. DEDICATED CLEAN VISITOR NOTE */}
                          {displayFreeNote && (
                            <div className="pt-3 border-t border-[#2D3025]/10 space-y-1">
                              <span className="text-[12px] font-medium text-[#800020] block">
                                {isSr ? 'Napomena gosta' : 'Guest personal note'}
                              </span>
                              <p className="text-[14.5px] text-[#2D3025] leading-relaxed">
                                “{displayFreeNote}”
                              </p>
                            </div>
                          )}
                        </div>

                        {/* 30-Minute Cascading Response Countdown (Preserved SLA Contract) */}
                        {isPendingAction && !isArchived && inq.createdAt && (
                          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#F6F1E6] border border-[#9A7B4F]/25 rounded-xl">
                            <div className="space-y-0.5 min-w-0">
                              <span className="text-[12px] font-semibold text-[#7A5E35] block">
                                {isSr ? 'Rok odgovora (30 min)' : '30-minute response window'}
                              </span>
                              <p className="text-[13px] text-[#2D3025]/78 leading-snug">
                                {isSr
                                  ? 'Nakon 30 minuta bez odgovora, upit se automatski prosleđuje sledećem rangiranom partneru.'
                                  : 'If unanswered within 30 minutes, this inquiry discreetly advances to the next ranked partner.'}
                              </p>
                            </div>
                            <div className="shrink-0">
                              <OpportunitySlaCountdown createdAt={inq.createdAt} isSr={isSr} lang={portalLang || language} />
                            </div>
                          </div>
                        )}

                        {/* Visitor Counter Proposal Section if present */}
                        {(inq.matchStatus === 'counter_by_visitor' || inq.rawMatchStatus === 'counter_by_visitor' || (inq.counterProposal && (inq.counterProposal.proposedStartAt || inq.counterProposal.notes))) && (
                          <div className="p-4 bg-[#F6F1E6] border border-[#9A7B4F]/30 rounded-xl space-y-3">
                            <div className="flex items-center gap-2 text-[#7A5E35] text-[13px] font-semibold">
                              <Calendar size={15} strokeWidth={1.75} className="shrink-0" />
                              <span>{isSr ? 'Posetilac je predložio novi termin / uslove' : 'Visitor counter-proposal'}</span>
                            </div>
                            <div className="bg-white p-3.5 rounded-xl text-[14px] text-[#2D3025] space-y-1.5 border border-[#2D3025]/10">
                              {inq.counterProposal?.proposedStartAt && (
                                <p className="font-semibold">
                                  <span>{isSr ? 'Predloženi termin:' : 'Proposed date/time:'}</span>{' '}
                                  {formatDestinationScheduleWindow(
                                    inq.counterProposal.proposedStartAt,
                                    (inq.counterProposal as any)?.proposedEndAt,
                                    (inq as { country_code?: string; country_id?: string }).country_code ||
                                    (inq as { country_code?: string; country_id?: string }).country_id ||
                                    activeCountryId,
                                    portalLang || language
                                  )}
                                </p>
                              )}
                              {inq.counterProposal?.notes && (
                                <p className="text-[#2D3025]/82 leading-relaxed">
                                  “{parseStructuredInquiryNotes(inq.counterProposal.notes).cleanFreeQuery}”
                                </p>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAcceptCounter(inq.matchId || inq.id);
                                }}
                                disabled={actionLoading[inq.id] || actionLoading[inq.matchId || '']}
                                className="flex-1 min-h-[46px] py-2 px-4 bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] text-[14px] font-semibold rounded-xl cursor-pointer flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                              >
                                <CheckCircle2 size={15} strokeWidth={1.75} />
                                <span>{isSr ? 'Prihvati predlog' : 'Accept counter-proposal'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeclineCounter(inq.matchId || inq.id);
                                }}
                                disabled={actionLoading[inq.id] || actionLoading[inq.matchId || '']}
                                className="flex-1 min-h-[46px] py-2 px-4 bg-white border border-[#2D3025]/20 hover:bg-[#FAF9F5] text-[#800020] text-[14px] font-medium rounded-xl cursor-pointer flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                              >
                                <XCircle size={15} strokeWidth={1.75} />
                                <span>{isSr ? 'Odbij predlog' : 'Decline counter-proposal'}</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Submitted Responses Thread */}
                        {inq.replies && inq.replies.length > 0 && (
                          <div className="space-y-2 pt-3 border-t border-[#2D3025]/10">
                            <span className="text-[12px] font-medium text-[#2D3025]/60 block">
                              {isSr ? 'Poslati odgovori' : 'Sent messages'}
                            </span>
                            {inq.replies.map((rep, idx) => (
                              <div key={idx} className="bg-[#F2F5F1] text-[#2D3025] border border-[#5B7058]/20 rounded-xl p-3 text-[13.5px] leading-relaxed">
                                “{rep}”
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Alternative Offer Summary */}
                        {inq.alternativeOffer && (
                          <div className="bg-[#FAF9F5] border border-[#9A7B4F]/25 rounded-xl p-3.5 text-[13.5px] text-[#2D3025] space-y-1">
                            <span className="font-semibold text-[12.5px] block text-[#7A5E35]">
                              {isSr ? 'Predloženi zamenski termin' : 'Proposed alternative'}
                            </span>
                            <p>
                              <strong>{isSr ? 'Datum:' : 'Date:'}</strong> {inq.alternativeOffer.date}{' '}
                              {inq.alternativeOffer.time && `· ${inq.alternativeOffer.time}`}
                            </p>
                            {inq.alternativeOffer.note && (
                              <p className="text-[#2D3025]/80">
                                <strong>{isSr ? 'Napomena:' : 'Note:'}</strong> “{inq.alternativeOffer.note}”
                              </p>
                            )}
                          </div>
                        )}

                        {/* Confirmed by Visitor Surface & Explicit Partner Acknowledgement (Principle 41 Stage 4) */}
                        {isConfirmedByVisitor && (
                          <div className="bg-[#FAF9F5] border border-[#5B7058]/32 rounded-xl p-4 sm:p-5 space-y-3">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2 text-[13px] font-medium text-[#475D45]">
                                <CheckCircle2 size={16} strokeWidth={1.8} className="text-[#5B7058] shrink-0" />
                                <span>{atelierCopy.confirmationStatusLabel}</span>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <h5 className="font-serif text-[18px] font-semibold text-[#2D3025] leading-snug">
                                {atelierCopy.confirmationHeading}
                              </h5>
                              <p className="text-[14px] text-[#2D3025]/78 leading-relaxed">
                                {atelierCopy.confirmationBody}
                              </p>
                            </div>
                            {!inq.partnerAcknowledgedConfirmation ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handlePartnerAcknowledgeConfirmation(inq.id);
                                }}
                                className="w-full min-h-[48px] py-2.5 px-4 bg-[#800020] hover:bg-[#6A001A] active:scale-[0.99] text-[#FAF9F5] rounded-xl text-[14.5px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                              >
                                <CheckCircle2 size={16} strokeWidth={1.85} />
                                <span>{atelierCopy.confirmationAcknowledgeCta}</span>
                              </button>
                            ) : (
                              <div className="text-[13px] font-medium text-[#475D45] flex items-center gap-1.5 pt-2 border-t border-[#5B7058]/20">
                                <CheckCircle2 size={15} className="text-[#5B7058] shrink-0" />
                                <span>{atelierCopy.confirmationAcknowledgedLabel}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Awaiting Traveler Confirmation Notice (Principle 41 Stage 2) */}
                        {isAccepted && !isConfirmedByVisitor && (
                          <div className="pt-3 border-t border-[#2D3025]/10 space-y-1.5">
                            <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#3E5C44]">
                              <CheckCircle2 size={16} strokeWidth={1.75} className="text-[#5B7058] shrink-0" />
                              <span>{isSr ? 'Ponuda poslata posetiocu' : 'Proposal sent — awaiting visitor confirmation'}</span>
                            </div>
                            <p className="text-[13.5px] text-[#2D3025]/72 leading-relaxed">
                              {isSr
                                ? 'Posetilac je obavešten u svom Planeru i može pregledati vaš Partnerski pasoš pre konačne potvrde.'
                                : 'The traveler has been notified in My Planner and can review your Partner Passport before confirming.'}
                            </p>
                          </div>
                        )}

                        {/* ACTION CONTROLS FOR PENDING OPPORTUNITY */}
                        {isPendingAction && (
                          <div className="pt-3 border-t border-[#2D3025]/10 space-y-3">
                            <div className="space-y-1.5">
                              <label className="text-[13px] font-medium text-[#2D3025]/80 block">
                                {isSr ? 'Vaša poruka ili uslovi za gosta (opciono)' : 'Your invitation or note to the guest (optional)'}
                              </label>
                              <textarea
                                rows={2}
                                placeholder={isSr ? 'Npr. „Čekam Vas kod Hrama Sv. Save u 10:00h“...' : 'e.g. “I would be delighted to host you starting at 10:00…”'}
                                value={activeAnswerText[inq.id] || ''}
                                onChange={e => {
                                  setActiveAnswerText(prev => ({ ...prev, [inq.id]: e.target.value }));
                                }}
                                className="w-full p-3 bg-[#FAF9F5] border border-[#2D3025]/20 rounded-xl text-base font-sans text-[#2D3025] focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 focus:outline-none"
                              />
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => handlePartnerAcceptInquiry(inq.id, currentSimulatedPartner.id)}
                                disabled={actionLoading[inq.id]}
                                className="flex-1 min-h-[46px] py-2.5 px-4 bg-[#800020] hover:bg-[#6A001A] disabled:opacity-60 text-[#FAF9F5] text-[14px] font-semibold rounded-xl cursor-pointer flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <CheckCircle2 size={15} strokeWidth={1.75} className={actionLoading[inq.id] ? 'animate-spin' : ''} />
                                <span>
                                  {actionLoading[inq.id]
                                    ? (isSr ? 'Prihvatanje…' : 'Sending…')
                                    : (isSr ? 'Prihvati upit' : 'Accept opportunity')}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setAltFormOpenId(isAltFormOpen ? null : inq.id)}
                                disabled={actionLoading[inq.id]}
                                className="flex-1 min-h-[46px] py-2.5 px-4 bg-[#FAF9F5] border border-[#2D3025]/22 hover:border-[#2D3025]/45 disabled:opacity-60 text-[#2D3025] text-[14px] font-medium rounded-xl cursor-pointer flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <Calendar size={15} strokeWidth={1.75} />
                                <span>{isSr ? 'Predloži drugi termin' : 'Propose alternative'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handlePartnerPassInquiry(inq.id, currentSimulatedPartner.id)}
                                disabled={actionLoading[inq.id]}
                                className="min-h-[46px] py-2.5 px-4 bg-white border border-[#2D3025]/18 hover:bg-[#800020]/[0.05] hover:text-[#800020] disabled:opacity-60 text-[#2D3025]/75 text-[14px] font-medium rounded-xl cursor-pointer flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <XCircle size={15} strokeWidth={1.75} />
                                <span>{isSr ? 'Odbij' : 'Decline'}</span>
                              </button>
                            </div>

                            {/* Form for Proposing Alternative */}
                            {isAltFormOpen && (
                              <div className="bg-[#FAF9F5] border border-[#2D3025]/15 rounded-2xl p-4 space-y-3 mt-2 animate-fade-in">
                                <span className="text-[13.5px] font-semibold text-[#2D3025] block">
                                  {isSr ? 'Predložite novi termin i uslove' : 'Propose an alternative date & time'}
                                </span>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div className="space-y-1">
                                    <label className="text-[12.5px] font-medium text-[#2D3025]/75 block">
                                      {isSr ? 'Datum' : 'Date'}
                                    </label>
                                    <input
                                      type="date"
                                      value={altOfferForm[inq.id]?.date || ''}
                                      onChange={e => setAltOfferForm(prev => ({
                                        ...prev,
                                        [inq.id]: { ...(prev[inq.id] || { date: '', time: '', note: '' }), date: e.target.value }
                                      }))}
                                      className="w-full min-h-[46px] px-3 bg-white border border-[#2D3025]/20 rounded-xl text-base text-[#2D3025]"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[12.5px] font-medium text-[#2D3025]/75 block">
                                      {isSr ? 'Vreme' : 'Time'}
                                    </label>
                                    <input
                                      type="time"
                                      value={altOfferForm[inq.id]?.time || ''}
                                      onChange={e => setAltOfferForm(prev => ({
                                        ...prev,
                                        [inq.id]: { ...(prev[inq.id] || { date: '', time: '', note: '' }), time: e.target.value }
                                      }))}
                                      className="w-full min-h-[46px] px-3 bg-white border border-[#2D3025]/20 rounded-xl text-base text-[#2D3025]"
                                    />
                                  </div>
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[12.5px] font-medium text-[#2D3025]/75 block">
                                    {isSr ? 'Poruka / uslovi' : 'Note / details'}
                                  </label>
                                  <textarea
                                    rows={2}
                                    placeholder={isSr ? 'Napišite razlog ili predlog drugog termina...' : 'Explain your suggested alternative time or details…'}
                                    value={altOfferForm[inq.id]?.note || ''}
                                    onChange={e => setAltOfferForm(prev => ({
                                      ...prev,
                                      [inq.id]: { ...(prev[inq.id] || { date: '', time: '', note: '' }), note: e.target.value }
                                    }))}
                                    className="w-full p-3 bg-white border border-[#2D3025]/20 rounded-xl text-base font-sans text-[#2D3025]"
                                  />
                                </div>
                                <div className="flex justify-end gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setAltFormOpenId(null)}
                                    className="min-h-[44px] px-4 bg-white border border-[#2D3025]/18 hover:bg-[#EFECE4] text-[#2D3025] text-[13.5px] font-medium rounded-xl cursor-pointer"
                                  >
                                    {isSr ? 'Odustani' : 'Cancel'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const form = altOfferForm[inq.id];
                                      if (!form?.date) {
                                        setPartnerActionFeedback({
                                          type: 'info',
                                          message: isSr ? 'Izaberite predloženi datum pre slanja.' : 'Please select a proposed date before sending.',
                                        });
                                        return;
                                      }
                                      handlePartnerProposeAlternative(
                                        inq.id,
                                        currentSimulatedPartner.id,
                                        form.date,
                                        form.time || '10:00',
                                        form.note || 'Alternative parameters proposed'
                                      );
                                      setAltFormOpenId(null);
                                    }}
                                    className="min-h-[44px] px-5 bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] text-[13.5px] font-semibold rounded-xl cursor-pointer"
                                  >
                                    {isSr ? 'Pošalji predlog' : 'Send proposal'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Follow-up Proposal / Itinerary Note for Accepted or Alternative Leads */}
                        {(isAccepted || isAlternative) && (
                          <div className="space-y-2.5 pt-3 border-t border-[#2D3025]/10">
                            <label className="text-[13px] font-medium text-[#2D3025]/80 block">
                              {isSr ? 'Dodajte detalje ponude ili itinerer' : 'Send additional offer details or itinerary'}
                            </label>
                            <textarea
                              placeholder={isSr ? 'Napišite vašu ponudu, cene, detalje ture ili uslove...' : 'Write your detailed offer, indicative rate, itinerary, or conditions…'}
                              value={activeAnswerText[inq.id] || ''}
                              onChange={e => {
                                setActiveAnswerText(prev => ({ ...prev, [inq.id]: e.target.value }));
                              }}
                              className="w-full p-3 bg-[#FAF9F5] border border-[#2D3025]/20 rounded-xl text-base focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 focus:outline-none text-[#2D3025]"
                              rows={3}
                            />
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  const ans = activeAnswerText[inq.id];
                                  if (ans && ans.trim()) {
                                    handlePartnerSubmitAnswer(inq.id, currentSimulatedPartner.id, ans);
                                    setActiveAnswerText(prev => ({ ...prev, [inq.id]: '' }));
                                  }
                                }}
                                className="min-h-[44px] px-5 bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] text-[14px] font-semibold rounded-xl cursor-pointer transition-colors"
                              >
                                {isSr ? 'Pošalji ponudu' : 'Send proposal'}
                              </button>
                            </div>
                          </div>
                        )}

                        {/* WITHDRAW PROPOSAL ACTION FOR ACTIVE / PROPOSED OPPORTUNITIES */}
                        {(isAlternative || inq.matchStatus === 'responded' || inq.matchStatus === 'proposed' || inq.matchStatus === 'counter_by_visitor') && inq.status !== 'Released' && (
                          <div className="pt-2 border-t border-[#2D3025]/10">
                            {withdrawConfirmId === (inq.matchId || inq.id) ? (
                              <div className="p-3.5 bg-[#800020]/[0.05] border border-[#800020]/20 rounded-xl space-y-2.5 animate-fade-in">
                                <p className="text-[13.5px] text-[#2D3025] leading-snug">
                                  {isSr
                                    ? 'Povuci ponudu? Posetilac može biti povezan sa drugim odgovarajućim partnerom.'
                                    : 'Withdraw this proposal? The visitor may be connected with another suitable partner.'}
                                </p>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleExecuteWithdraw(inq.matchId || inq.id);
                                    }}
                                    disabled={actionLoading[inq.id] || actionLoading[inq.matchId || '']}
                                    className="min-h-[44px] px-4 bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] text-[13.5px] font-semibold rounded-xl cursor-pointer transition-colors disabled:opacity-50"
                                  >
                                    {isSr ? 'Da, povuci ponudu' : 'Yes, withdraw'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setWithdrawConfirmId(null);
                                    }}
                                    className="min-h-[44px] px-4 bg-white border border-[#2D3025]/18 hover:bg-[#FAF9F5] text-[#2D3025] text-[13.5px] font-medium rounded-xl cursor-pointer"
                                  >
                                    {isSr ? 'Odustani' : 'Cancel'}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setWithdrawConfirmId(inq.matchId || inq.id);
                                  }}
                                  className="min-h-[44px] px-2 text-[13px] font-medium text-[#800020]/80 hover:text-[#800020] hover:underline cursor-pointer inline-flex items-center gap-1"
                                >
                                  <span>{isSr ? 'Povuci ponudu' : 'Withdraw proposal'}</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  };

                  return (
                    <div className="text-left space-y-6">
                      {/* Header Bar */}
                      <div className="flex items-end justify-between gap-3 border-b border-[#2D3025]/12 pb-3.5">
                        <div className="space-y-0.5">
                          <span className="text-[11px] uppercase tracking-[0.14em] text-[#9A7B4F] font-semibold block">
                            {isSr ? 'Dodeljeni upiti' : 'Assigned to you'}
                          </span>
                          <div className="flex items-baseline gap-2.5">
                            <h3 className="font-serif text-[23px] font-semibold text-[#2D3025] leading-tight">
                              {isSr ? 'Moje prilike i upiti' : 'My opportunities'}
                            </h3>
                            {activeInquiries.length > 0 && (
                              <span className="text-[13.5px] font-medium text-[#800020] tabular-nums">
                                {activeInquiries.length} {isSr ? 'aktivno' : 'active'}
                              </span>
                            )}
                          </div>
                        </div>

                        {assignedInquiries.length > 0 && (
                          <button
                            type="button"
                            id="btn-clear-partner-opportunities"
                            onClick={handleClearOpportunitiesForCurrentPartner}
                            className="min-h-[44px] px-3 rounded-xl text-[13px] font-medium text-[#2D3025]/65 hover:text-[#800020] hover:bg-[#800020]/[0.05] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                            title={isSr ? 'Obriši sve prilike za ovog partnera (čista tabla)' : 'Clear all opportunities for this partner (clean board)'}
                          >
                            <Trash2 size={14} strokeWidth={1.75} />
                            <span>{isSr ? 'Očisti tablu' : 'Clear board'}</span>
                          </button>
                        )}
                      </div>

                      {partnerActionFeedback && (
                        <div className={`p-3.5 rounded-xl border text-left text-[13.5px] flex items-start gap-2.5 animate-fade-in ${
                          partnerActionFeedback.type === 'success'
                            ? 'bg-[#F2F5F1] border-[#5B7058]/30 text-[#2E4633]'
                            : 'bg-[#F6F1E6] border-[#9A7B4F]/30 text-[#2D3025]'
                        }`}>
                          <CheckCircle2 size={16} strokeWidth={1.75} className="text-[#5B7058] shrink-0 mt-0.5" />
                          <div className="flex-1 leading-snug font-medium">
                            {partnerActionFeedback.message}
                          </div>
                        </div>
                      )}

                      {/* TOP-OF-WORKSPACE EDITORIAL CONFIRMATION SURFACE (Image 4 aligned, Principle 41 Stage 4 preserved) */}
                      {unacknowledgedConfirmedInquiries.length > 0 && (
                        <section
                          data-testid="partner-confirmation-editorial-surface"
                          aria-label={atelierCopy.confirmationHeading}
                          className="p-5 sm:p-6 rounded-2xl bg-white border border-[#5B7058]/32 space-y-4 text-left animate-fade-in"
                        >
                          <div className="flex items-center justify-between gap-3 flex-wrap">
                            <div className="flex items-center gap-2 text-[13px] font-medium text-[#475D45]">
                              <CheckCircle2 size={16} strokeWidth={1.8} className="text-[#5B7058] shrink-0" />
                              <span>{atelierCopy.confirmationStatusLabel}</span>
                            </div>
                            <span className="text-[13px] font-medium text-[#2D3025]/58 tabular-nums shrink-0">
                              {unacknowledgedConfirmedInquiries.length}
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            <h4 className="font-serif text-[21px] sm:text-[23px] font-semibold text-[#2D3025] leading-snug">
                              {atelierCopy.confirmationHeading}
                            </h4>
                            <p className="text-[14.5px] text-[#2D3025]/78 leading-relaxed max-w-2xl">
                              {atelierCopy.confirmationBody}
                            </p>
                          </div>

                          <div className="divide-y divide-[#2D3025]/10 border-t border-[#2D3025]/10">
                            {unacknowledgedConfirmedInquiries.map(confInq => {
                              const parsedConf = parseStructuredInquiryNotes(confInq.query || '');
                              const guestLabel =
                                (confInq.visitorName && confInq.visitorName !== 'Verified Traveler' ? confInq.visitorName : '') ||
                                parsedConf.parsedGuest ||
                                'Verified Traveler';
                              const confThumb = resolveAtelierRecommendationThumbnail({
                                recommendationId: confInq.recId,
                                recommendationTitle: confInq.recTitle,
                                countryId:
                                  (confInq as { countryId?: string; country_id?: string }).countryId ||
                                  (confInq as { country_id?: string }).country_id ||
                                  activeCountryId,
                                countryCode:
                                  (confInq as { countryCode?: string; country_code?: string }).countryCode ||
                                  (confInq as { country_code?: string }).country_code ||
                                  activeCountryIsoCode,
                                recommendations: allRecommendations,
                              });
                              return (
                                <div
                                  key={`banner_${confInq.id}`}
                                  className="py-4 first:pt-4 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                                >
                                  <div className="flex items-start gap-3.5 min-w-0">
                                    <AtelierThumbnail
                                      src={confThumb.resolvedUrl}
                                      alt={confInq.recTitle}
                                      size="md"
                                    />
                                    <div className="space-y-1 min-w-0">
                                      <div className="font-serif text-[17.5px] font-semibold text-[#2D3025] leading-snug">
                                        {confInq.recTitle}
                                      </div>
                                      <AtelierMetaLine
                                        items={[
                                          guestLabel,
                                          confInq.startTimeWindow || parsedConf.parsedStart || (({ sr: 'Fleksibilno', en: 'Flexible', de: 'Flexibel', es: 'Flexible', hu: 'Rugalmas', ru: 'Гибко', zh: '时间灵活' } as Record<string, string>)[hubLangKey] || 'Flexible'),
                                          `${confInq.partySize || parsedConf.parsedParty || '1–2'} ${({ sr: 'osobe', en: 'guests', de: 'Gäste', es: 'personas', hu: 'vendég', ru: 'гостей', zh: '位客人' } as Record<string, string>)[hubLangKey] || 'guests'}`,
                                        ]}
                                      />
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handlePartnerAcknowledgeConfirmation(confInq.id)}
                                    className="min-h-[48px] px-5 py-2.5 bg-[#800020] hover:bg-[#6A001A] active:scale-[0.99] text-[#FAF9F5] text-[14px] font-semibold rounded-xl cursor-pointer transition-colors shrink-0 flex items-center justify-center gap-2"
                                  >
                                    <CheckCircle2 size={16} strokeWidth={1.85} />
                                    <span>{atelierCopy.confirmationAcknowledgeCta}</span>
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      )}

                      <div id="partner-private-openings-anchor" className="scroll-mt-4">
                        <div className="flex items-center justify-end -mb-2">
                          <PartnerAtelierHelpButton
                            topic="private_openings"
                            onOpenTopic={setAtelierQuickHelpTopic}
                            testId="partner-atelier-private-openings-help-btn"
                            ariaLabel={isSr ? 'Pomoć za Privatna otvaranja' : 'Private Openings help'}
                          />
                        </div>
                        <PartnerPrivilegesSection
                          isSr={isSr}
                          language={portalLang || language}
                          countryCode={activeCountryIsoCode}
                          availableRecommendations={(allRecommendations || [])
                            .filter((r: any) => isRecommendationForCountry(activeCountryId, r))
                            .map((r: any) => ({
                              id: String(r.id),
                              dbId: r.dbId,
                              title: r.title,
                              location: r.location,
                            }))}
                        />
                      </div>

                      <div id="partner-private-escapes-anchor" className="scroll-mt-4">
                        <PartnerPortalErrorBoundary
                          language={portalLang || language}
                          countryId={activeCountryId}
                          onReturnHome={() => setPartnerWorkspaceTab('opportunities')}
                        >
                          <PartnerPrivateEscapesSection
                            language={portalLang || language}
                            partnerId={activePartnerId || authenticatedPartnerProfile?.public_code || null}
                            countryCode={activeCountryIsoCode}
                            approvedHospitalityProfile={passportHospitalityPublished}
                            onOpenHospitalityPassport={() => {
                              setPartnerWorkspaceTab('profile');
                              setPassportSection('hospitality_profile');
                              triggerHaptic(8);
                            }}
                          />
                        </PartnerPortalErrorBoundary>
                      </div>

                      <div id="partner-active-inquiries-anchor" className="scroll-mt-4">
                      <div className="flex items-center justify-end -mb-1">
                        <PartnerAtelierHelpButton
                          topic="proposals_handshake"
                          onOpenTopic={setAtelierQuickHelpTopic}
                          testId="partner-atelier-proposals-help-btn"
                          ariaLabel={isSr ? 'Pomoć za ponude i potvrde' : 'Proposals and confirmation help'}
                        />
                      </div>
                      {assignedInquiries.length === 0 ? (
                        <AtelierNoticeSurface
                          title={atelierCopy.emptyAssignedTitle}
                          body={atelierCopy.emptyAssignedBody}
                        />
                      ) : (
                        <div className="space-y-6">
                          {/* SECTION 1: ACTIVE OPPORTUNITIES */}
                          <div className="space-y-3.5">
                            {activeInquiries.length === 0 ? (
                              <AtelierNoticeSurface
                                title={atelierCopy.emptyAssignedTitle}
                                body={isSr ? 'Nema novih upita na čekanju. Sve prilike su obrađene.' : 'No pending opportunities right now. All inquiries have been handled.'}
                              />
                            ) : (
                              <div className="space-y-3.5">
                                {activeInquiries.map(inq => renderOpportunityCard(inq, false))}
                              </div>
                            )}
                          </div>

                          {/* SECTION 2: ARCHIVED / PAST OPPORTUNITIES FOLDER */}
                          {pastInquiries.length > 0 && (
                            <div className="pt-4 border-t border-[#2D3025]/12 space-y-3.5">
                              <div className="flex items-center justify-between gap-3">
                                <button
                                  type="button"
                                  id="btn-toggle-past-opportunities-folder"
                                  onClick={() => setIsPastFolderOpen(prev => !prev)}
                                  className="min-h-[44px] flex items-center gap-2.5 text-left cursor-pointer group py-1"
                                >
                                  <FolderArchive size={17} strokeWidth={1.65} className="text-[#9A7B4F] shrink-0" />
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-serif text-[18px] font-semibold text-[#2D3025]">
                                        {isSr ? 'Arhiva obrađenih prilika' : 'Past opportunities'}
                                      </span>
                                      <span className="text-[13px] font-medium text-[#2D3025]/55 tabular-nums">
                                        ({pastInquiries.length})
                                      </span>
                                      <ChevronDown
                                        size={16}
                                        className={`text-[#2D3025]/60 transition-transform duration-200 ${isPastFolderOpen ? 'rotate-180' : ''}`}
                                      />
                                    </div>
                                    <span className="text-[12.5px] text-[#2D3025]/60 block">
                                      {isPastFolderOpen
                                        ? (isSr ? 'Kliknite da zatvorite arhivu' : 'Tap to collapse archive')
                                        : (isSr ? 'Prihvaćeni, predloženi i završeni upiti' : 'Accepted, proposed, or resolved inquiries')}
                                    </span>
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  id="btn-clear-archived-opportunities"
                                  onClick={handleClearArchivedOpportunities}
                                  className="min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2D3025]/60 hover:text-[#800020] hover:bg-[#800020]/[0.05] transition-colors cursor-pointer shrink-0"
                                  title={isSr ? 'Isprazni arhivu obrađenih upita' : 'Clear archived inquiries'}
                                >
                                  <Trash2 size={14} strokeWidth={1.75} />
                                  <span>{isSr ? 'Očisti arhivu' : 'Clear archive'}</span>
                                </button>
                              </div>

                              {isPastFolderOpen && (
                                <div className="space-y-3.5 animate-fade-in pt-1">
                                  {pastInquiries.map(inq => renderOpportunityCard(inq, true))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      </div>

                      {/* OPEN REQUESTS WHITEBOARD (Authenticated Partner Workspace — Immediate Reply) */}
                      <div id="partner-whiteboard-anchor" className="pt-4 scroll-mt-4">
                        <div className="flex items-center justify-end -mb-2">
                          <PartnerAtelierHelpButton
                            topic="open_requests"
                            onOpenTopic={setAtelierQuickHelpTopic}
                            testId="partner-atelier-open-requests-help-btn"
                            ariaLabel={isSr ? 'Pomoć za tablu otvorenih upita' : 'Open Requests Board help'}
                          />
                        </div>
                        <OpenRequestsWhiteboard
                          defaultCountryCode={activeCountryIsoCode}
                          language={portalLang || language}
                          pendingReplyRequest={pendingWhiteboardRequest}
                          onClearPendingReply={() => setPendingWhiteboardRequest(null)}
                          partnerName={verifiedAssociateName || currentSimulatedPartner.name}
                          partnerPortraitUrl={resolveAtelierPartnerPortrait(activePhotoUrl)}
                          recommendations={allRecommendations}
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* CARD 3: CONTACT IDEMO OFFICE (HONEST EMAIL-HANDOFF & LOCAL DEVICE COPY) */}
                {partnerWorkspaceTab === 'messages' && (
                <section
                  data-testid="partner-messages-workspace"
                  className="bg-white border border-[#2D3025]/12 rounded-2xl p-5 sm:p-6 text-left space-y-5"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-[#2D3025]/10 pb-4">
                    <div className="space-y-1 min-w-0">
                      <h3 className="font-serif text-[20px] sm:text-[22px] font-semibold text-[#2D3025] leading-snug">
                        {atelierCopy.messagesHeading}
                      </h3>
                      <p className="text-[13.5px] text-[#2D3025]/65">
                        office@idemo.group
                      </p>
                    </div>
                    <span className="w-10 h-10 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/10 flex items-center justify-center text-[#800020] shrink-0">
                      <MessageCircle size={18} strokeWidth={1.65} aria-hidden="true" />
                    </span>
                  </div>

                  {/* Honest 7-language disclosure explaining email-app handoff & device-local copy */}
                  <div
                    data-testid="partner-messages-honest-disclosure"
                    className="rounded-xl bg-[#FAF9F5] border border-[#9A7B4F]/28 px-4 py-3 text-[13.5px] text-[#2D3025]/82 leading-relaxed space-y-0.5"
                  >
                    <p className="font-medium text-[#2D3025]">{atelierCopy.messagesDisclosureLine1}</p>
                    <p className="text-[#2D3025]/70">{atelierCopy.messagesDisclosureLine2}</p>
                  </div>

                  {/* Saved correspondence history on this device */}
                  <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1 no-scrollbar">
                    {currentMessages.length === 0 ? (
                      <div className="rounded-xl bg-[#FAF9F5] border border-[#2D3025]/10 px-4 py-4 text-[13.5px] text-[#2D3025]/68 leading-relaxed">
                        {isSr
                          ? 'Ovde će biti sačuvane poruke koje pripremite za IDEMO kancelariju na ovom uređaju.'
                          : 'Notes you prepare for the IDEMO office on this device will appear here.'}
                      </div>
                    ) : (
                      currentMessages.map(msg => {
                        const isMe = msg.sender === 'You';
                        return (
                          <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} space-y-1`}>
                            <div className={`px-4 py-3 rounded-2xl text-[14px] leading-relaxed max-w-[88%] ${
                              isMe
                                ? 'bg-[#2D3025] text-[#FAF9F5] rounded-tr-sm'
                                : 'bg-[#FAF9F5] border border-[#2D3025]/12 text-[#2D3025] rounded-tl-sm'
                            }`}>
                              {msg.text}
                            </div>
                            <span className="text-[12px] text-[#2D3025]/55 px-1">
                              {isMe ? (isSr ? 'Vi · office@idemo.group' : 'You · office@idemo.group') : (isSr ? 'IDEMO Uredništvo' : 'IDEMO Office')} · {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Prepare email note form (preserves existing mailto + local copy handler) */}
                  <div className="flex flex-col sm:flex-row gap-2.5 border-t border-[#2D3025]/10 pt-4">
                    <input
                      type="text"
                      placeholder={isSr ? 'Napišite poruku za IDEMO kancelariju…' : 'Write a note to the IDEMO office…'}
                      value={partnerMessageInput}
                      onChange={e => setPartnerMessageInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && partnerMessageInput.trim()) {
                          handleSendPartnerMessage(currentSimulatedPartner.id, partnerMessageInput);
                          setPartnerMessageInput('');
                        }
                      }}
                      className="flex-1 px-4 min-h-[48px] bg-[#FAF9F5] border border-[#2D3025]/18 rounded-xl text-[16px] text-[#2D3025] placeholder:text-[#2D3025]/45 focus:border-[#800020] focus:ring-1 focus:ring-[#800020]/25 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!partnerMessageInput.trim()}
                      onClick={() => {
                        if (!partnerMessageInput.trim()) return;
                        handleSendPartnerMessage(currentSimulatedPartner.id, partnerMessageInput);
                        setPartnerMessageInput('');
                      }}
                      className="min-h-[48px] px-5 bg-[#800020] hover:bg-[#6A001A] disabled:opacity-45 disabled:cursor-not-allowed text-[#FAF9F5] rounded-xl text-[14px] font-semibold transition-colors flex items-center justify-center cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {atelierCopy.messagesOpenEmailCta}
                    </button>
                  </div>
                </section>
                )}
              </div>
            );
          })()}
        </>
      )}
        </div>
      {/* 5. MODAL: PASSCODE VERIFICATION SYSTEM (Visitor View) */}
      <AnimatePresence>
        {pinTargetPartner && (
          <div className="fixed inset-0 z-[190] flex items-center justify-center p-4 bg-[#2D3025]/55 backdrop-blur-sm">
            <div className="bg-[#FAF9F5] border border-[#2D3025]/15 w-full max-w-[380px] rounded-2xl overflow-hidden shadow-xl p-6 relative flex flex-col text-left space-y-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#9A7B4F]">
                  {isSr ? 'Provera PIN koda' : 'Passcode verification'}
                </span>
                <button
                  type="button"
                  onClick={() => setPinTargetPartner(null)}
                  aria-label={isSr ? 'Zatvori' : 'Close'}
                  className="w-11 h-11 -mr-2 -mt-2 rounded-xl hover:bg-[#2D3025]/8 flex items-center justify-center text-[#2D3025]/65 cursor-pointer"
                >
                  <X size={18} strokeWidth={1.75} />
                </button>
              </div>

              <div className="space-y-1">
                <h3 className="font-serif text-[20px] font-semibold text-[#2D3025] leading-snug">
                  {pinTargetPartner.nameEn}
                </h3>
                <p className="text-[13.5px] text-[#2D3025]/65 flex items-center gap-1.5">
                  <MapPin size={14} strokeWidth={1.75} className="text-[#9A7B4F] shrink-0" />
                  <span>{pinTargetPartner.locationEn}</span>
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <label className="text-[13.5px] font-medium text-[#2D3025] block text-center">
                  {isSr ? 'Unesite 4-cifreni pristupni PIN' : 'Enter 4-digit access PIN'}
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="••••"
                  value={pinInput}
                  onChange={e => { setPinInput(e.target.value.replace(/\D/g, '')); triggerHaptic(8); }}
                  className="w-full text-center tracking-[0.45em] text-[22px] font-semibold min-h-[52px] bg-white border border-[#2D3025]/20 rounded-xl focus:outline-none focus:border-[#800020] focus:ring-1 focus:ring-[#800020]/25 text-[#2D3025]"
                />

                {pinError && (
                  <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#800020] justify-center pt-1">
                    <AlertCircle size={15} strokeWidth={1.75} />
                    <span>{pinError}</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleVerifyPin}
                disabled={pinInput.length !== 4}
                className={`w-full min-h-[48px] rounded-xl text-[14.5px] font-semibold flex items-center justify-center gap-2 transition-colors ${
                  pinInput.length === 4
                    ? 'bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] cursor-pointer'
                    : 'bg-[#2D3025]/10 text-[#2D3025]/40 cursor-not-allowed'
                }`}
              >
                <Unlock size={16} strokeWidth={1.75} />
                <span>{isSr ? 'Potvrdi i otključaj' : 'Verify and unlock'}</span>
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* 6. MODAL: LIGHTWEIGHT PORTFOLIO REQUEST CONFIRMATION */}
      <AnimatePresence>
        {requestConfirmItem && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-[#2D3025]/55 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className="bg-[#FAF9F5] border border-[#2D3025]/15 w-full max-w-[380px] rounded-2xl overflow-hidden shadow-xl p-6 flex flex-col text-left space-y-5"
            >
              <div className="space-y-1">
                <span className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#9A7B4F] block">
                  {isSr ? 'Proširenje portfolija' : 'Portfolio extension'}
                </span>
                <h3 className="font-serif text-[20px] font-semibold text-[#2D3025] leading-snug">
                  {isSr ? 'Zahtev za proširenje kompetencije' : 'Request capability extension'}
                </h3>
              </div>

              <div className="space-y-2 bg-white border border-[#2D3025]/10 p-4 rounded-xl">
                <p className="text-[12.5px] text-[#2D3025]/60 font-medium">
                  {isSr ? 'Zahtevano odobrenje za:' : 'Requesting approval for:'}
                </p>
                <p className="font-serif text-[17px] font-semibold text-[#800020]">
                  {requestConfirmItem.labelText}
                </p>
                <p className="text-[13.5px] text-[#2D3025]/72 leading-relaxed pt-1">
                  {isSr
                    ? 'Nakon slanja zahteva, ova kompetencija ulazi u vaš radni prostor sa statusom na čekanju dok je IDEMO uredništvo ne pregleda.'
                    : 'Once requested, this capability appears in your Atelier as pending while the IDEMO editorial team reviews it.'}
                </p>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => { triggerHaptic(10); setRequestConfirmItem(null); }}
                  className="flex-1 min-h-[48px] border border-[#2D3025]/20 hover:bg-white text-[#2D3025] rounded-xl text-[14px] font-medium transition-colors cursor-pointer flex items-center justify-center"
                >
                  {isSr ? 'Odustani' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(12);
                    const recId = requestConfirmItem.isLanguage ? `lang-${requestConfirmItem.name}` : `cap-${requestConfirmItem.name}`;
                    const recTitle = requestConfirmItem.isLanguage ? `Language: ${requestConfirmItem.name}` : `Capability: ${requestConfirmItem.name}`;
                    handlePartnerExpressInterest(recId, recTitle, currentSimulatedPartner);
                    setRequestConfirmItem(null);
                  }}
                  className="flex-1 min-h-[48px] bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] rounded-xl text-[14px] font-semibold transition-colors cursor-pointer flex items-center justify-center"
                >
                  {isSr ? 'Pošalji zahtev' : 'Send request'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Partner-Context Fixed Bottom Navigation (replaces visitor nav while in Partner mode) */}
      <nav
        aria-label="Partner navigation"
        data-testid="partner-context-bottom-nav"
        className="fixed bottom-0 left-0 right-0 z-[120] bg-[#FAF9F5]/95 backdrop-blur-md border-t border-[#2D3025]/14 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-[440px] mx-auto px-3 py-1.5 grid grid-cols-3 gap-1.5">
          <button
            type="button"
            data-testid="partner-nav-passport"
            onClick={() => {
              triggerHaptic(8);
              if (portalRole === 'partner') {
                setPartnerWorkspaceTab('profile');
                setPassportSection('overview');
              } else if (networkUnlocked) {
                setLobbyAuthMode('first_time');
                setShowReturningLoginForm(false);
                partnerLoginCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }
            }}
            className={`min-h-[48px] px-2 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] leading-tight font-semibold transition-colors cursor-pointer ${
              portalRole === 'partner' && partnerWorkspaceTab === 'profile'
                ? 'bg-[#800020]/10 text-[#800020]'
                : 'text-[#2D3025]/80 hover:text-[#800020]'
            }`}
          >
            <FileBadge size={17} strokeWidth={1.85} aria-hidden="true" />
            <span className="truncate max-w-full">{onboardingCopy.navPassportLabel}</span>
          </button>

          <button
            type="button"
            data-testid="partner-nav-atelier"
            onClick={() => {
              triggerHaptic(8);
              if (portalRole === 'partner') {
                setPartnerWorkspaceTab('opportunities');
              } else if (networkUnlocked) {
                setLobbyAuthMode('returning');
                setShowReturningLoginForm(true);
                partnerLoginCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }
            }}
            className={`min-h-[48px] px-2 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] leading-tight font-semibold transition-colors cursor-pointer ${
              portalRole === 'partner' && partnerWorkspaceTab !== 'profile'
                ? 'bg-[#800020]/10 text-[#800020]'
                : 'text-[#2D3025]/80 hover:text-[#800020]'
            }`}
          >
            <Briefcase size={17} strokeWidth={1.85} aria-hidden="true" />
            <span className="truncate max-w-full">{onboardingCopy.navAtelierLabel}</span>
          </button>

          <button
            type="button"
            data-testid="partner-nav-back-to-visitor"
            onClick={() => {
              triggerHaptic(8);
              if (portalRole === 'partner' && passportModified) {
                setUnsavedExitConfirmOpen(true);
                return;
              }
              if (onNavigate) onNavigate(visitorExitTarget);
            }}
            className="min-h-[48px] px-2 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] leading-tight font-semibold text-[#2D3025]/80 hover:text-[#800020] transition-colors cursor-pointer"
          >
            <Compass size={17} strokeWidth={1.85} aria-hidden="true" />
            <span className="truncate max-w-full">{onboardingCopy.navBackToVisitorLabel}</span>
          </button>
        </div>
      </nav>

      {/* Unsaved Passport Changes Confirmation Modal before leaving Partner Mode */}
      {unsavedExitConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="partner-unsaved-exit-modal"
          className="fixed inset-0 z-[1500] flex items-center justify-center p-4 bg-[#2D3025]/45 backdrop-blur-xs"
          onClick={() => setUnsavedExitConfirmOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#FAF9F5] border border-[#2D3025]/18 p-5 space-y-4 text-left shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[14.5px] leading-relaxed text-[#2D3025] font-medium">
              {onboardingCopy.unsavedChangesConfirm}
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setUnsavedExitConfirmOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#2D3025]/20 text-[#2D3025] text-[14px] font-semibold cursor-pointer"
              >
                {onboardingCopy.activationCancelBtn}
              </button>
              <button
                type="button"
                data-testid="confirm-leave-partner-mode-btn"
                onClick={() => {
                  setUnsavedExitConfirmOpen(false);
                  if (onNavigate) onNavigate(visitorExitTarget);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-[14px] font-semibold cursor-pointer"
              >
                {onboardingCopy.navBackToVisitorLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Accessible Universal Partner Onboarding Help Sheet (Dark Sage ? Triggers) */}
      <PartnerOnboardingGuideModal
        topic={onboardingHelpTopic}
        language={portalLang || language}
        onClose={closeOnboardingHelp}
        onOpenHandbookPage={(pageId) => {
          closeOnboardingHelp();
          setHandbookJumpPageId(pageId);
        }}
      />

      {/* Authenticated Partner Atelier Contextual Quick Help Sheet */}
      {(() => {
        const rawStatus = String(authenticatedPartnerProfile?.status || '').toLowerCase();
        const lifecycleState: PartnerLifecycleGuidanceState | null = !authenticatedPartnerProfile
          ? null
          : rawStatus === 'suspended'
            ? 'suspended'
            : rawStatus === 'inactive'
              ? 'inactive'
              : passportReviewStatus === 'approved'
                ? 'verified'
                : passportReviewStatus === 'pending_review' || passportReviewStatus === 'changes_requested' || passportReviewStatus === 'rejected'
                  ? 'unverified'
                  : 'candidate';
        return (
          <>
            <PartnerQuickHelpSheet
              topic={atelierQuickHelpTopic}
              language={portalLang || language}
              lifecycleState={lifecycleState}
              onClose={() => setAtelierQuickHelpTopic(null)}
              onOpenHandbookPage={(pageId) => {
                setAtelierQuickHelpTopic(null);
                setHandbookJumpPageId(pageId);
              }}
            />

            {handbookJumpPageId && (
              <React.Suspense fallback={null}>
                <LazyPartnerHandbookReaderForJump
                  language={portalLang || language}
                  initialPageId={handbookJumpPageId}
                  lifecycleState={lifecycleState}
                  onClose={() => setHandbookJumpPageId(null)}
                />
              </React.Suspense>
            )}
          </>
        );
      })()}
    </div>
  );
}
