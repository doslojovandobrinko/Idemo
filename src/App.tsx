/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback, ReactNode, MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { 
  Heart, 
  MapPin, 
  Navigation, 
  Calendar as CalendarIcon, 
  Search, 
  User, 
  Home as HomeIcon,
  ChevronRight,
  Info,
  Clock,
  ExternalLink,
  Utensils,
  Wine,
  Music,
  Theater,
  Map as MapIcon,
  Gift,
  Zap,
  Shield,
  ShieldCheck,
  Globe,
  Trash2,
  Instagram,
  MessageCircle,
  QrCode,
  Phone,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  CreditCard,
  Users,
  Eye,
  CheckCircle,
  Sparkles,
  RefreshCw,
  Target,
  Star,
  Bookmark,
  MessageSquare,
  ArrowLeft,
  ArrowRight,
  Plus
} from 'lucide-react';
import { 
  AppScreen, 
  Recommendation, 
  Category,
  EditorialCollection,
  EditorialPillar
} from './types';
import {
  buildCanonicalAppScreenPath,
  buildCanonicalCollectionPath,
  buildCanonicalRecommendationPath,
  buildCanonicalRecommendationUrl,
  countryIdToIsoCode,
  parseCampaignDeepLink,
  type UpcomingCountryId,
} from './lib/canonicalLinks';
import { PersonalRequestModal } from './components/PersonalRequestModal';
import { PersonalRequestPlannerSection } from './components/PersonalRequestPlannerSection';
import { PrivateEscapesHomeCard } from './components/PrivateEscapesHomeCard';
import { PrivateEscapesVisitorModal } from './components/PrivateEscapesVisitorModal';
import { PrivateEscapeVisitorInquiriesPanel } from './components/PrivateEscapeVisitorInquiriesPanel';
import {
  fetchPublicPrivateEscapes,
  fetchVisitorPrivateEscapeInquiries,
} from './lib/privateEscapesApi';
import {
  type PublicPrivateEscapeCardPreview,
  normalizeSupportedLang,
} from './lib/privateEscapesConfig';
import {
  type VisitorPrivateEscapeDisclosure,
  getPrivateEscapesVisitorCopy,
} from './lib/privateEscapesVisitorCopy';
import { PRIVATE_ESCAPES_DEMO_UPDATED_EVENT } from './lib/privateEscapesDemoAdapter';
import {
  fetchPersonalRequestConfig,
  fetchVisitorPersonalRequestStatus,
  getPersonalRequestsUiCopy,
  getStoredVisitorPersonalRequestsForCountry,
} from './lib/personalRequestsApi';
import {
  LANGUAGES,
  USEFUL_TIPS,
  DID_YOU_KNOW
} from './data/constants';
import {
  MONTENEGRO_USEFUL_TIPS,
  MONTENEGRO_DID_YOU_KNOW,
  MONTENEGRO_SEASONAL_TIPS,
  getLanguagesForCountry,
} from './data/montenegroCultureData';
import {
  CROATIA_USEFUL_TIPS,
  CROATIA_DID_YOU_KNOW,
  CROATIA_SEASONAL_TIPS,
} from './data/croatiaCultureData';
import {
  HUNGARY_USEFUL_TIPS,
  HUNGARY_DID_YOU_KNOW,
  HUNGARY_SEASONAL_TIPS,
} from './data/hungaryCultureData';
import {
  SPAIN_USEFUL_TIPS,
  SPAIN_DID_YOU_KNOW,
  SPAIN_SEASONAL_TIPS,
} from './data/spainCultureData';
import {
  GREECE_USEFUL_TIPS,
  GREECE_DID_YOU_KNOW,
  GREECE_SEASONAL_TIPS,
} from './data/greeceCultureData';
import {
  TURKEY_USEFUL_TIPS,
  TURKEY_DID_YOU_KNOW,
  TURKEY_SEASONAL_TIPS,
} from './data/turkeyCultureData';
import {
  ITALY_USEFUL_TIPS,
  ITALY_DID_YOU_KNOW,
  ITALY_SEASONAL_TIPS,
} from './data/italyCultureData';
import {
  UI_TRANSLATIONS as TRANSLATIONS,
  ensureUiTranslationLoaded,
  subscribeUiTranslations
} from './data/translations/loader';
import { loadRecommendations, readCachedRecommendationsSnapshot } from './lib/recommendationsLoader';
import { loadEditorialCollections } from './lib/editorialCollectionsLoader';
import {
  canPreviewUnpublishedCollection,
  resolvePublicCollectionById,
} from './lib/editorialCollectionPilot';
import { EditorialCollectionViewer } from './components/EditorialCollectionViewer';
import { ExploreSignatureCollectionsSection } from './components/ExploreSignatureCollectionsSection';
import { parseAndValidateStudioRole } from './components/studio/StudioAuthShell';
import { getSupabaseClient } from './lib/supabaseClient';
import {
  formatCopyableItinerary,
  getCopyItineraryUiLabels,
  getLocalizedCategoryTips,
  getLocalizedKnowBeforeYouGoBullets,
  getLocalizedPreviewCopy,
  getLocalizedWeatherForecast,
  getPdfEnglishFallbackDisclosure,
  resolveLocalizedPlanField,
} from './lib/plannerLocalization';
import {
  getDetailsScreenUiLabels,
  parseInsiderInsightWithPracticalNotes,
} from './lib/practicalNotes';
import { getApprovedPrimaryMedia } from './lib/recommendationMediaService';
import {
  type BookmarkCatalogContext,
  deduplicateRecommendationsByCountry,
  getCountryBookmarkedIds,
  normalizeBookmarkCountryKey,
  reconcileLegacyBookmarks,
  toggleCountryBookmark,
} from './lib/bookmarkScope';
import { getOptimizedImageUrl, resolveMediaDisplayUrl } from './utils/assetHelper';
import {
  applyCarouselAntiDuplicateGuardrail,
  resolveCanonicalRecommendationId,
} from './utils/carouselDeduplication';
import PremiumCarousel from './components/PremiumCarousel';
import { CarouselIndicator } from './components/CarouselIndicator';
import { HorizontalScrollNav } from './components/HorizontalScrollNav';
import HomeRecommendationCard, {
  isApprovedImageSessionCached,
  isUrlPresentInBrowserCache,
  markApprovedImageLoaded,
} from './components/HomeRecommendationCard';
import { IdemoScreenMasthead } from './components/IdemoScreenMasthead';
import PremiumBadge from './components/PremiumBadge';
import { WeatherAdvisoryCard, PlannerWeatherBadge } from './components/WeatherAdvisoryCard';
import { fetchWeatherForecast, mapWmoCodeToWeatherCategory, isStrictlyNearbyDestination } from './lib/weatherAdvisoryService';
import { TimeBoxedPlanComposer, resetCountryProposalSnapshot, type MedicalRecoveryAnchor } from './components/TimeBoxedPlanComposer';
import type { CuratedTimeBoxedPlan } from './lib/timeBoxedPlanEngine';
import {
  buildPrivacySafeIcsJourneyLines,
  canPersistSessionItineraryOriginRef,
  clearApprovedFingerprintForCountry,
  clearSessionItineraryOriginRef,
  computeCountryItineraryFingerprint,
  formatContextualTravelTime,
  formatLegTravelSummary,
  formatReturnLegSummary,
  isScheduledItemInCountry,
  makeScheduledItemStorageKey,
  readApprovedFingerprintForCountry,
  readSanitizedPersistedOrigin,
  readSessionItineraryOriginRef,
  reconstructJourneyOriginFromSavedItinerary,
  resolveConsecutiveJourneyLegs,
  resolvePrivacySafeExportTravelTime,
  sanitizeOriginForPersistence,
  sanitizeSharedUrlForPrivacy,
  saveSessionItineraryOriginRef,
  selectScheduledItemsForCountry,
  writeApprovedFingerprintForCountry,
  type JourneyOriginContext,
  type PersistedJourneyOriginMeta,
  type ScheduledJourneyItem,
  type SessionItineraryOriginRef,
} from './lib/journeyOrigin';
import {
  MEDICAL_SUBCATEGORIES,
  type MedicalSubcategoryId,
  getMedicalLocalizedCopy,
  getMedicalSubcategoryLabel,
  resolveMedicalSubcategory,
} from './lib/medicalTourismConfig';
import { LazyImage } from './components/LazyImage';
import { ExploreCategoryCarousel } from './components/ExploreCategoryCarousel';
import {
  ExploreMoodOrbitModal,
  MoodOrbitSummaryBox
} from './components/ExploreMoodOrbitModal';
import { CountrySelectorScreen } from './components/CountrySelectorScreen';
import {
  COUNTRY_BY_ID,
  CountryId,
  bootstrapLiveCountriesFromSupabase,
  findCountryConfigStrict,
  getCountryConfig,
  DEFAULT_COUNTRY_ID,
  getInvariantBrandName,
  getLivePublicCountries,
  getPersistedCountryId,
  hydrateCachedLiveDynamicCountries,
  normalizeCountryId,
  setPersistedCountryId,
  shouldShowPublicCountrySelector,
  subscribeDynamicCountryRegistry,
} from './config/countries';
import { fetchPublicApprovedPartnersDirectory } from './lib/partnerLifecycleService';
import {
  COUNTRY_SWITCH_COPY,
  getWelcomeDailyCollectionForCountry,
  getWelcomeHeadlineForCountry,
} from './config/countryWelcomeContent';
import {
  COUNTRY_FOOTER_COPY,
  MONTENEGRO_ESSENTIALS_NOTES,
  MONTENEGRO_LOCAL_EXPRESSIONS,
  MONTENEGRO_UI_COPY,
} from './config/montenegroEditorialContent';
import {
  CROATIA_ESSENTIALS_NOTES,
  CROATIA_LOCAL_EXPRESSIONS,
  CROATIA_UI_COPY,
} from './config/croatiaEditorialContent';
import {
  HUNGARY_ESSENTIALS_NOTES,
  HUNGARY_LOCAL_EXPRESSIONS,
  HUNGARY_UI_COPY,
} from './config/hungaryEditorialContent';
import {
  SPAIN_ESSENTIALS_NOTES,
  SPAIN_LOCAL_EXPRESSIONS,
  SPAIN_UI_COPY,
} from './config/spainEditorialContent';
import {
  GREECE_ESSENTIALS_NOTES,
  GREECE_LOCAL_EXPRESSIONS,
  GREECE_UI_COPY,
} from './config/greeceEditorialContent';
import {
  TURKEY_ESSENTIALS_NOTES,
  TURKEY_LOCAL_EXPRESSIONS,
  TURKEY_UI_COPY,
} from './config/turkeyEditorialContent';
import {
  ITALY_ESSENTIALS_NOTES,
  ITALY_LOCAL_EXPRESSIONS,
  ITALY_UI_COPY,
} from './config/italyEditorialContent';
import type { StudioCountryPreviewRequest, StudioTab } from './components/studio/types';
import {
  ensureDraftPreviewCountryRegistered,
  loadAuthorizedDraftPreviewCountry,
  type PreviewFeaturedCode,
} from './lib/studioDestinationPreviewHelper';
import { isRecordForCountry } from './lib/destinationIsolation';
import { isExploreCategoryCarouselEnabled } from './lib/featureFlags';
import {
  PREFERRED_LANGUAGE_STORAGE_KEY,
  resolveDirectToHomeLaunch,
  resolveInitialLanguage,
  resolveInitialScreen,
} from './lib/launchModeConfig';
import { buildExploreSearchIndex, runExploreSearch } from './lib/exploreSearch';
import {
  buildIcsAllDayDateRange,
  escapeIcsText,
  formatPlannerDisplayDate,
  getDestinationTodayIso,
  parseLocalCalendarDate,
} from './lib/plannerDates';
import { NEARBY_TRAILS_BY_REC_ID } from './data/nearbyTrails';
import { NearbyTrailsSection } from './components/NearbyTrailsSection';
import { MadeInSerbiaCategoryView } from './components/MadeInSerbiaCategoryView';
import { MadeInSerbiaDetailView } from './components/MadeInSerbiaDetailView';
import { MadeInSerbiaPlannerSection } from './components/MadeInSerbiaPlannerSection';
import {
  type MadeInCountryRegionId,
  type MadeInSerbiaProducer,
  type ProducerEnquiryDraftPayload,
  getLinkedProducersForRecommendation,
  getLocalizedProducerFields,
  getMadeInCountryCopy,
  resolveRecommendationMadeInSerbiaLinks,
} from './lib/madeInSerbiaConfig';
import { DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS } from './data/madeInMontenegroProducers';
import { DEFAULT_MADE_IN_CROATIA_PRODUCERS } from './data/madeInCroatiaProducers';
import { DEFAULT_MADE_IN_HUNGARY_PRODUCERS } from './data/madeInHungaryProducers';
import {
  MADE_IN_SERBIA_UPDATED_EVENT,
  getMadeInSerbiaProducers,
  upsertSavedProducerPlanItem,
} from './lib/madeInSerbiaStore';
import {
  MADE_IN_SERBIA_CACHE_UPDATED_EVENT,
  fetchMadeInSerbiaPublicCatalog,
} from './lib/madeInSerbiaService';
import { isSupabaseConfigured } from './lib/supabaseClient';
import { PrivatePrivilegesModal } from './components/PrivatePrivilegesModal';
import {
  type PublicPartnerPrivilege,
  fetchPublicPartnerPrivileges,
  formatPrivilegeTimeRemaining,
} from './lib/partnerPrivilegesApi';
const uvacHeroImg = getOptimizedImageUrl('/assets/images/uvac_meanders_1778841048759.webp');
const golubacHeroImg = getOptimizedImageUrl('/assets/images/golubac_fortress_danube_1778842880053.webp');
const manasijaHeroImg = getOptimizedImageUrl('/media/serbia-curated/rs_welcome_wed_manasija_p2b.webp');
const banjskaHeroImg = getOptimizedImageUrl('/assets/images/banjska_stena_outlook_1778841232535.webp');
const splavoviHeroImg = getOptimizedImageUrl('/media/serbia-curated/rs_welcome_fri_splavovi_p2b.webp');
const sremskiHeroImg = getOptimizedImageUrl('/assets/images/sremski_karlovci_town_1778841131222.webp');

export interface DailyHeroCard {
  dayIndex: number;
  dayNameEn: string;
  dayNameSr: string;
  dayNameEs?: string;
  dayNameDe?: string;
  dayNameRu?: string;
  dayNameZh?: string;
  dayNameHu?: string;
  titleEn: string;
  titleSr: string;
  titleEs?: string;
  titleDe?: string;
  titleRu?: string;
  titleZh?: string;
  titleHu?: string;
  locationEn: string;
  locationSr: string;
  locationEs?: string;
  locationDe?: string;
  locationRu?: string;
  locationZh?: string;
  locationHu?: string;
  src: string;
  isCustomHeroPng?: boolean;
}

export function getLocalizedHeroCard(card: DailyHeroCard, lang: string = 'en') {
  if (lang === 'hu') {
    return {
      dayName: card.dayNameHu || card.dayNameEn,
      title: card.titleHu || card.titleEn,
      location: card.locationHu || card.locationEn,
    };
  }
  if (lang === 'sr') {
    return {
      dayName: card.dayNameSr,
      title: card.titleSr,
      location: card.locationSr,
    };
  }
  if (lang === 'es') {
    return {
      dayName: card.dayNameEs || card.dayNameEn,
      title: card.titleEs || card.titleEn,
      location: card.locationEs || card.locationEn,
    };
  }
  if (lang === 'de') {
    return {
      dayName: card.dayNameDe || card.dayNameEn,
      title: card.titleDe || card.titleEn,
      location: card.locationDe || card.locationEn,
    };
  }
  if (lang === 'ru') {
    return {
      dayName: card.dayNameRu || card.dayNameEn,
      title: card.titleRu || card.titleEn,
      location: card.locationRu || card.locationEn,
    };
  }
  if (lang === 'zh') {
    return {
      dayName: card.dayNameZh || card.dayNameEn,
      title: card.titleZh || card.titleEn,
      location: card.locationZh || card.locationEn,
    };
  }
  return {
    dayName: card.dayNameEn,
    title: card.titleEn,
    location: card.locationEn,
  };
}

export const HERO_DAILY_COLLECTION: DailyHeroCard[] = [
  {
    dayIndex: 0, // Sunday
    dayNameEn: "SUNDAY FEATURE",
    dayNameSr: "NEDELJA IZDVAJAMO",
    dayNameEs: "DESTACADO DEL DOMINGO",
    dayNameDe: "SONNTAGS-HIGHLIGHT",
    dayNameRu: "ВОСКРЕСЕНЬЕ В ФОКУСЕ",
    dayNameZh: "周日精选",
    titleEn: "Master Serbia Travel Pass Map",
    titleSr: "Glavna Karta Srbije i Putna Propusnica",
    titleEs: "Mapa Maestro y Pase de Viaje de Serbia",
    titleDe: "Master-Karte Serbien & Reisepass",
    titleRu: "Главная Карта Сербии и Проездной",
    titleZh: "塞尔维亚全景旅行通票地图",
    locationEn: "National Serbia Network",
    locationSr: "Nacionalna Mreža Srbije",
    locationEs: "Red Nacional de Serbia",
    locationDe: "Nationales Netzwerk Serbien",
    locationRu: "Национальная Сеть Сербии",
    locationZh: "塞尔维亚国家网络",
    src: "/idemo_hero_custom.png?v=2",
    isCustomHeroPng: true,
  },
  {
    dayIndex: 1, // Monday
    dayNameEn: "MONDAY HIGHLIGHT",
    dayNameSr: "PONEDELJAK IZDVAJAMO",
    dayNameEs: "DESTACADO DEL LUNES",
    dayNameDe: "MONTAGS-HIGHLIGHT",
    dayNameRu: "ПОНЕДЕЛЬНИК В ФОКУСЕ",
    dayNameZh: "周一亮点",
    titleEn: "Uvac River Canyon Meanders",
    titleSr: "Meandri Reke Uvac",
    titleEs: "Meandros del Cañón del Río Uvac",
    titleDe: "Uvac-Flusscanyon-Mäander",
    titleRu: "Меандры Каньона Реки Увац",
    titleZh: "乌瓦茨河峡谷回旋弯",
    locationEn: "Sjenica & Special Nature Reserve",
    locationSr: "Sjenica i Specijalni Rezervat Prirode",
    locationEs: "Sjenica y Reserva Natural Especial",
    locationDe: "Sjenica & Besonderes Naturschutzgebiet",
    locationRu: "Сьеница и Особый Природный Заповедник",
    locationZh: "谢尼察与特别自然保护区",
    src: uvacHeroImg,
  },
  {
    dayIndex: 2, // Tuesday
    dayNameEn: "TUESDAY HIGHLIGHT",
    dayNameSr: "UTORAK IZDVAJAMO",
    dayNameEs: "DESTACADO DEL MARTES",
    dayNameDe: "DIENSTAGS-HIGHLIGHT",
    dayNameRu: "ВТОРНИК В ФОКУСЕ",
    dayNameZh: "周二亮点",
    titleEn: "Golubac Danube Fortress",
    titleSr: "Golubačka Tvrđava na Dunavu",
    titleEs: "Fortaleza de Golubac en el Danubio",
    titleDe: "Donaufestung Golubac",
    titleRu: "Голубацкая Крепость на Дунае",
    titleZh: "多瑙河畔戈卢巴茨要塞",
    locationEn: "Djerdap Gorge & Iron Gates",
    locationSr: "Đerdapska Klisura",
    locationEs: "Garganta de Djerdap y Puertas de Hierro",
    locationDe: "Đerdap-Schlucht & Eisernes Tor",
    locationRu: "Джердапское Ущелье и Железные Ворота",
    locationZh: "杰尔达普峡谷与铁门",
    src: golubacHeroImg,
  },
  {
    dayIndex: 3, // Wednesday
    dayNameEn: "WEDNESDAY HIGHLIGHT",
    dayNameSr: "SREDA IZDVAJAMO",
    dayNameEs: "DESTACADO DEL MIÉRCOLES",
    dayNameDe: "MITTWOCHS-HIGHLIGHT",
    dayNameRu: "СРЕДА В ФОКУСЕ",
    dayNameZh: "周三亮点",
    titleEn: "Manasija Royal Monastery",
    titleSr: "Kraljevski Manastir Manasija",
    titleEs: "Monasterio Real de Manasija",
    titleDe: "Königliches Kloster Manasija",
    titleRu: "Королевский Монастырь Манасия",
    titleZh: "马纳西亚皇家修道院",
    locationEn: "Despotovac, Resava Valley",
    locationSr: "Despotovac, Resavska Dolina",
    locationEs: "Despotovac, Valle de Resava",
    locationDe: "Despotovac, Resava-Tal",
    locationRu: "Деспотовац, Долина Ресавы",
    locationZh: "德斯波托瓦茨，雷萨瓦山谷",
    src: manasijaHeroImg,
  },
  {
    dayIndex: 4, // Thursday
    dayNameEn: "THURSDAY HIGHLIGHT",
    dayNameSr: "ČETVRTAK IZDVAJAMO",
    dayNameEs: "DESTACADO DEL JUEVES",
    dayNameDe: "DONNERSTAGS-HIGHLIGHT",
    dayNameRu: "ЧЕТВЕРГ В ФОКУСЕ",
    dayNameZh: "周四亮点",
    titleEn: "Banjska Stena Tara Viewpoint",
    titleSr: "Vidikovac Banjska Stena",
    titleEs: "Mirador Banjska Stena en Tara",
    titleDe: "Aussichtspunkt Banjska Stena Tara",
    titleRu: "Смотровая Площадка Баньска Стена",
    titleZh: "塔拉国家公园班伊斯卡岩观景台",
    locationEn: "Tara National Park",
    locationSr: "Nacionalni Park Tara",
    locationEs: "Parque Nacional Tara",
    locationDe: "Nationalpark Tara",
    locationRu: "Национальный Парк Тара",
    locationZh: "塔拉国家公园",
    src: banjskaHeroImg,
  },
  {
    dayIndex: 5, // Friday
    dayNameEn: "FRIDAY HIGHLIGHT",
    dayNameSr: "PETAK IZDVAJAMO",
    dayNameEs: "DESTACADO DEL VIERNES",
    dayNameDe: "FREITAGS-HIGHLIGHT",
    dayNameRu: "ПЯТНИЦА В ФОКУСЕ",
    dayNameZh: "周五亮点",
    titleEn: "Belgrade River Splavovi & Nightlife",
    titleSr: "Beogradski Splavovi i Rečni Život",
    titleEs: "Splavovi Flotantes y Vida Nocturna de Belgrado",
    titleDe: "Belgrader Fluss-Splavovi & Nachtleben",
    titleRu: "Белградские Сплавови и Ночная Жизнь",
    titleZh: "贝尔格莱德水上酒吧与夜生活",
    locationEn: "Sava & Danube Confluence",
    locationSr: "Ušće Save i Dunava",
    locationEs: "Confluencia del Sava y Danubio",
    locationDe: "Zusammenfluss von Save und Donau",
    locationRu: "Слияние Савы и Дуная",
    locationZh: "萨瓦河与多瑙河汇流处",
    src: splavoviHeroImg,
  },
  {
    dayIndex: 6, // Saturday
    dayNameEn: "SATURDAY HIGHLIGHT",
    dayNameSr: "SUBOTA IZDVAJAMO",
    dayNameEs: "DESTACADO DEL SÁBADO",
    dayNameDe: "SAMSTAGS-HIGHLIGHT",
    dayNameRu: "СУББОТА В ФОКУСЕ",
    dayNameZh: "周六亮点",
    titleEn: "Sremski Karlovci Vineyards",
    titleSr: "Sremski Karlovci i Vinogradi",
    titleEs: "Viñedos de Sremski Karlovci",
    titleDe: "Weinberge von Sremski Karlovci",
    titleRu: "Виноградники Сремски Карловци",
    titleZh: "斯雷姆斯基卡尔洛夫齐葡萄园",
    locationEn: "Fruška Gora Wine District",
    locationSr: "Fruškogorsko Vinogorje",
    locationEs: "Distrito Vinícola de Fruška Gora",
    locationDe: "Weingebiet Fruška Gora",
    locationRu: "Винный Район Фрушка Гора",
    locationZh: "弗鲁什卡山葡萄酒产区",
    src: sremskiHeroImg,
  },
];
const ContextEnginePanel = React.lazy(() => import('./components/ContextEnginePanel').then(m => ({ default: m.ContextEnginePanel })));
import { routeOutboundAction, copyToClipboardSafely, registerWebHandoffHandler, unregisterWebHandoffHandler } from './lib/outboundRouter';
import { VibeSettings, DEFAULT_VIBE_SETTINGS, calculateVibeMatch, VibeCalibrationDashboard } from './components/VibeCalibration';
import {
  REGIONS,
  isLocationInRegion,
  getRegionsForCountry,
  isLocationInCountryRegion,
  calculateDistance,
  BASE_HUBS,
  getTaxiEstimation,
} from './lib/areaAndTransitHelper';
import { locationService, LocationState, LocationHubId, COUNTRY_CAPITAL_HUBS, formatDynamicTravelTime, getLocalizedAbroadNotice, getLocalizedLocationError } from './lib/locationService';
import MoodOrbit from './components/MoodOrbit';
import { 
  CustomHomeIcon, 
  CustomExploreIcon, 
  CustomPlannerIcon, 
  CustomPartnersIcon, 
  CustomProfileIcon
} from './components/IdemoCustomNavIcons';
import {
  EditorialSummitVapourIcon,
  EditorialKafanaRitualIcon,
  EditorialAfterHoursIcon,
  EditorialStoriesCustomsIcon,
  EditorialLocalWisdomIcon,
} from './components/IdemoEditorialIcons';
import MiniMoodGrid from './components/MiniMoodGrid';
import HomeSeasonalGreeting, { HomeSeasonalPreviewConfig } from './components/HomeSeasonalGreeting';
import {
  SeasonalHeaderHolidayId,
  getDevSeasonalDateOverride,
  getDevSeasonalHolidayOverride,
  isDevSeasonalPreviewQueryEnabled,
  parseIsoCalendarDate,
  resetSeasonalGreetingSessionForTests,
} from './lib/seasonalHeaderGreeting';
import { formatIsoCalendarDate } from './lib/seasonalHolidayDates';
const DevSeasonalPreviewDrawer = import.meta.env.DEV
  ? React.lazy(() => import('./components/DevSeasonalPreviewDrawer'))
  : null;
const PrivacyPolicyContent = React.lazy(() => import('./components/PrivacyPolicyContent'));
import { ARCHETYPES, deriveArchetype } from './lib/archetypeHelper';

// Code-split heavy secondary screens & modals to minimize initial startup bundle and eliminate blank screens on iOS
const PartnersScreen = React.lazy(() => import('./components/PartnersScreen'));
import { PartnerPortalErrorBoundary } from './components/PartnerPortalErrorBoundary';
const ProfileScreen = React.lazy(() => import('./components/ProfileScreen'));
const PlanCard = React.lazy(() => import('./components/PlanCard'));
const QRScanner = React.lazy(() => import('./components/QRScanner'));
const CulturalQuiz = React.lazy(() => import('./components/CulturalQuiz'));
const SlangCrypt = React.lazy(() => import('./components/SlangCrypt').then(m => ({ default: m.SlangCrypt })));
const AntiAdviceSection = React.lazy(() => import('./components/AntiAdviceSection').then(m => ({ default: m.AntiAdviceSection })));
const PrepEtiquetteGuide = React.lazy(() => import('./components/PrepEtiquetteGuide').then(m => ({ default: m.PrepEtiquetteGuide })));
const LocalTransitCard = React.lazy(() => import('./components/AreaAndTransit').then(m => ({ default: m.LocalTransitCard })));

import {
  TravellersCompanionModal,
  TravellersCompanionShelfCard,
  CompanionHelpButton,
  TravellersCompanionProvider,
  COMPANION_HELP_CONTEXT_MAP,
  type CompanionActionId,
  type CompanionHelpContextId,
  type CompanionInstructionalPageId,
  type CompanionPresentationMode,
  type CompanionReturnDestination,
} from './components/travellersCompanion/TravellersCompanion';

const CATEGORY_COORDS: Record<string, { x: number; y: number }> = {
  [Category.HISTORY]: { x: 0.55, y: 0.25 }, // Urban-leaning, slightly explorer
  [Category.NATURE]: { x: 0.85, y: 0.85 },  // Nature-leaning, high adventure
  [Category.GASTRONOMY]: { x: 0.15, y: 0.3 }, // Urban-leaning, high Hedonist
  [Category.CLUBBING]: { x: 0.3, y: 0.15 },  // Urban-leaning, high Hedonist
  [Category.WELLBEING]: { x: 0.2, y: 0.75 }, // Nature-leaning, high Hedonist
  [Category.TRAVEL]: { x: 0.75, y: 0.55 },  // Nature-leaning, adventure
  [Category.MEDICAL]: { x: 0.45, y: 0.45 }, // Central, slightly urban/hedonist
};
import { getRecommendationStatus } from './utils/statusHelper';
import { getRecommendationWalkability } from './utils/walkabilityHelper';
import { Sliders, Compass, Printer, X, Share2, Download, FileText, UserCheck, Move, Maximize2, RotateCw, Send, TreePine, Building2, Mountain, Handshake, SlidersHorizontal } from 'lucide-react';
import { getLocalizedValue, formatCategory, localizeDurationExpression } from './lib/utils';
import { getRankedRecommendations, UserPreferences } from './lib/recommendationEngine';
import branding from './branding.json';
import { 
  getPreferenceProfile,
  trackFavoriteSignal,
  trackSearchSignal,
  trackCategoryViewSignal,
  trackQRScanSignal,
  trackMapOpenSignal,
  trackCalendarExportSignal,
  trackViewDetailsSignal,
  SIGNAL_WEIGHTS
} from './lib/preferenceEngine';
import { 
  trackAppOpen, trackQRScan, trackStoreClick, trackRecView, 
  trackRecSave, trackLanguageSelection, trackSessionDuration, logSystemError 
} from './lib/analytics';
const AdminDashboard = (typeof import.meta !== 'undefined' && import.meta?.env?.DEV)
  ? React.lazy(() => import('./components/AdminDashboard').then(m => ({ default: m.AdminDashboard })))
  : (() => null) as unknown as React.ComponentType<any>;

const AdminAccessDialog = (typeof import.meta !== 'undefined' && import.meta?.env?.DEV)
  ? React.lazy(() => import('./components/AdminDashboard').then(m => ({ default: m.AdminAccessDialog })))
  : (() => null) as unknown as React.ComponentType<any>;

const IdemoStudio = React.lazy(() => import('./components/IdemoStudio').then(m => ({ default: m.default || m.IdemoStudio })));
const MadeInSerbiaCandidateReview = React.lazy(() => import('./components/studio/MadeInSerbiaCandidateReview').then(m => ({ default: m.MadeInSerbiaCandidateReview })));
const SignatureOpeningReviewSpace = React.lazy(() => import('./components/SignatureOpeningReviewSpace').then(m => ({ default: m.SignatureOpeningReviewSpace })));
import IdemoLogo from './components/IdemoLogo';
// Feature Flag: Set to false to instantly revert to canonical SVG plaque
const USE_CUSTOM_HERO_IMAGE = true;

import { safeStorage } from './lib/safeStorage';
import { 
  getAllInquiriesV2, 
  getVisitorCredential, 
  updateInquiryCachedProposalV2, 
  updateInquiryServerStatusV2, 
  clearCachedProposalV2, 
  checkHasUnreadProposals,
  getUnreadProposalsCount,
  markProposalAsSeen
} from './lib/inquiryStorage';
import { fetchActiveProposal, fetchInquiryStatus, submitInquiry } from './lib/inquiryService';
import { executeCoordinatedVisitorRequest } from './lib/visitorRateCoordinator';
import { isPartnerUnavailabilityOutcome } from './lib/conciergeUnavailabilityCopy';
import { badgingService } from './lib/badgingService';
import {
  checkAnyPartnerUnseenBadge,
  computeAppBadgeSummary,
  countUnreadWhiteboardRepliesForRequest,
  isAuthorizedLiveWhiteboardCountry,
  PRIVATE_ESCAPE_SEEN_CHANGE_EVENT,
  refreshPartnerOpportunitiesBackground,
  summarizePrivateEscapeVisitorAttention,
  WHITEBOARD_SEEN_CHANGE_EVENT,
  type WhiteboardReplyBadgeItem,
} from './lib/partnerBadgeStorage';
import {
  MOOD_SNAP_TIMES,
  budgetToNormalizedRatio,
  timeToNormalizedRatio,
  computeMoodAngleFromTime,
  formatMoodDurationCompact,
  formatMoodDurationLabel,
  formatMoodBudgetDisplay,
} from './lib/moodOrbitRange';

// Available travel durations steps (4h up to 10 days / 240h)
export const ALLOWED_TIMES = [...MOOD_SNAP_TIMES];

function NavButton({ icon, label, active, onClick, isQuiet, showIndicator }: { icon: React.ReactNode; label: string; active: boolean; onClick: () => void; isQuiet?: boolean; showIndicator?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-label={label + (showIndicator ? ' (New partner response)' : '')}
      className={`flex flex-col items-center justify-center gap-1 transition-all cursor-pointer relative w-full min-h-[44px] py-0.5 ${
        active ? 'text-[#800020] font-bold scale-105' : isQuiet ? 'text-brand-charcoal/35 hover:text-brand-charcoal/65' : 'text-brand-charcoal/45 hover:text-brand-charcoal/75'
      }`}
    >
      <div className="relative flex items-center justify-center">
        {icon}
        {showIndicator && (
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-accent-red border-2 border-white animate-pulse shrink-0" />
        )}
      </div>
      <span className="text-[9px] uppercase font-sans font-semibold tracking-[-0.01em] leading-[1.15] max-w-full text-center px-0.5 break-words">{label}</span>
      {showIndicator && <span className="sr-only">New partner response</span>}
    </button>
  );
}

function DetailStatSmall({ icon, label, value, onClick, link }: { icon: React.ReactNode; label: string; value: string; onClick?: () => void; link?: string }) {
  const content = (
    <div className="bg-[#F7F6F0] p-2.5 rounded-xl border border-[#E2DFC2]/60 flex items-center gap-2 text-left">
      <div className="text-accent-teal shrink-0">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-[8.5px] font-mono uppercase tracking-wider text-brand-charcoal/50 font-bold">{label}</p>
        <p className="text-[11px] font-sans font-bold text-brand-charcoal truncate">{value}</p>
      </div>
    </div>
  );

  if (link) {
    const isExternalHttp = /^https?:\/\//i.test(link);
    return (
      <a
        href={link}
        target={isExternalHttp ? '_blank' : undefined}
        rel={isExternalHttp ? 'noopener noreferrer' : undefined}
        className="block hover:opacity-80 transition-opacity"
      >
        {content}
      </a>
    );
  }
  if (onClick) {
    return <button onClick={onClick} className="block w-full text-left hover:opacity-80 transition-opacity cursor-pointer">{content}</button>;
  }
  return content;
}

const ITINERARY_LOCALIZATIONS: Record<string, any> = {
  en: {
    watermark: "IDEMO • CURATED ITINERARY",
    recommended: "RECOMMENDED PLAN",
    title: "YOUR PERSONAL SERBIA JOURNEY",
    desc: "Tailored based on your calibrated Mood Orbit & Vibe.",
    visitor_profile: "Your Travel Style",
    calendar_title: "Travel Schedule",
    additional_months: "Additional scheduled dates below",
    essential_protocol: "Essential Protocol",
    currency: "Currency",
    timezone: "Time Zone",
    emergency: "Emergency",
    emergency_val: "112 (EU) / 192 (Police)",
    alphabet: "Alphabet",
    alphabet_val: "Cyrillic & Latin",
    chronological: "Chronological Itinerary",
    flexible: "Flexible Schedule",
    export: "Export Plan",
    print: "Print Plan",
    saved: "Saved Destinations",
    custom_notes: "Notes & Insights"
  },
  sr: {
    watermark: "IDEMO • ODABRANI PLAN",
    recommended: "PREPORUČENI PLAN",
    title: "VAŠE LIČNO PUTOVANJE KROZ SRBIJU",
    desc: "Prilagođeno na osnovu vaše kalibrisane Mood Orbite i Vajba.",
    visitor_profile: "Kalibrisani stil putovanja",
    calendar_title: "Kalendar putovanja",
    additional_months: "Dodatni zakazani datumi ispod",
    essential_protocol: "Osnovni protokol",
    currency: "Valuta",
    timezone: "Vremenska zona",
    emergency: "Hitne službe",
    emergency_val: "112 (EU) / 192 (Policija)",
    alphabet: "Pismo",
    alphabet_val: "Ćirilica i Latinica",
    chronological: "Hronološki plan",
    flexible: "Fleksibilan raspored",
    export: "Izvezi plan",
    print: "Odštampaj plan",
    saved: "Sačuvane destinacije",
    custom_notes: "Beleške i uvidi"
  },
  zh: {
    watermark: "IDEMO • 专属定制行程",
    recommended: "推荐行程方案",
    title: "您的专属塞尔维亚探索之旅",
    desc: "根据您校准的情绪星轨与氛围智能生成。",
    visitor_profile: "已校准的旅行风格",
    calendar_title: "旅行日历",
    additional_months: "下方包含更多预订日期",
    essential_protocol: "出行基本须知",
    currency: "货币",
    timezone: "时区",
    emergency: "紧急电话",
    emergency_val: "112 (欧洲通用) / 192 (报警)",
    alphabet: "文字",
    alphabet_val: "西里尔字母与拉丁字母",
    chronological: "按时间顺序行程",
    flexible: "灵活时间安排",
    export: "导出行程",
    print: "打印行程",
    saved: "已收藏目的地",
    custom_notes: "笔记与见解"
  }
};

export const CYRILLIC_DICTIONARY: Record<string, { cyrillic: string; phonetic: string; tip: string }> = {
  '1': {
    cyrillic: "Меандри Увца",
    phonetic: "meh-AHN-dree OOV-tsah",
    tip: "Bring walking boots. Avoid noon heat as lookouts have minimal shade."
  },
  '2': {
    cyrillic: "Манастир Манасија",
    phonetic: "mah-nah-SEE-yah",
    tip: "Modest dress requested. Photography inside the church is forbidden."
  },
  '3': {
    cyrillic: "Београдски сплавови",
    phonetic: "beh-OH-grahd-skee SPLA-voh-vee",
    tip: "Book tables by 10 PM. Taxis around the waterfront might charge extra."
  },
  '4': {
    cyrillic: "Врњачка Бања",
    phonetic: "vr-NYAHCH-kah BAH-nyah",
    tip: "Drink warm 'Snežnik' spring water only in small doses as advised."
  },
  '5': {
    cyrillic: "Засавица",
    phonetic: "zah-SAH-vee-tsah",
    tip: "Taste the Mangalica cured meat plate; it is incredibly rich and unique."
  },
  '6': {
    cyrillic: "Сремски Карловци",
    phonetic: "SREM-skee KAR-lov-tsee",
    tip: "Ask winery hosts to tell you the 'Bermet wine Titanic' legend over a glass."
  },
  '7': {
    cyrillic: "Музеј Николе Тесле",
    phonetic: "MOO-zey nee-KOH-leh-TES-leh",
    tip: "Reservations mandatory. English tours happen every hour on the half-hour."
  },
  '8': {
    cyrillic: "Злакушка грнчарија",
    phonetic: "ZLAH-koosh-kah grn-CHAH-ree-yah",
    tip: "Pots here are baked with calcite; perfect for slow stove-simmered dishes."
  },
  '9': {
    cyrillic: "Вина са песка",
    phonetic: "VEE-nah sah PES-kah",
    tip: "Kadarka is the premier local grape variety here. High minerality."
  },
  '10': {
    cyrillic: "Ракија Бар",
    phonetic: "RAH-kee-yah BAR",
    tip: "Order quince (Dunja) or apricot (Kajsija). Always toast looking into eyes!"
  },
  '11': {
    cyrillic: "Дестилерија Зарић",
    phonetic: "des-tee-LEH-ree-yah ZAH-reech",
    tip: "Nirvana is their ultra-premium triple-distilled plum masterpiece."
  }
};

export const resolveImage = (path: string): string => {
  if (!path) return '';
  return getOptimizedImageUrl(path);
};

const getNavigationUrl = (lat: number, lng: number, title: string) => {
  if (typeof navigator === 'undefined') return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  
  const userAgent = navigator.userAgent || '';
  const isApple = /Mac|iPad|iPhone|iPod/.test(userAgent);
  const isAndroid = /Android/.test(userAgent);

  if (isApple) {
    return `maps://?q=${encodeURIComponent(title)}&ll=${lat},${lng}`;
  } else if (isAndroid) {
    return `geo:${lat},${lng}?q=${lat},${lng}(${encodeURIComponent(title)})`;
  }
  
  // Desktop browser fallback
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
};

export const triggerHaptic = (pattern: number | number[] = 10) => {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      navigator.vibrate(pattern);
    } catch (e) {
      // Suppress errors (e.g. security block or device limitations)
    }
  }
};
const defaultHaptic = triggerHaptic;

const isOfflineReady = (item: any) => {
  return !!(
    item &&
    item.id &&
    item.title &&
    item.category &&
    item.shortDescription &&
    item.longDescription &&
    item.image &&
    item.duration &&
    item.location &&
    item.coordinates &&
    item.coordinates.lat !== undefined &&
    item.coordinates.lng !== undefined
  );
};

export function getDynamicStyle(language: string, selectedCats: string[], days: string, budget: number, time: number) {
  let styleKey = 'relaxed';
  if (selectedCats.includes(Category.GASTRONOMY) || selectedCats.includes('Gastronomy')) {
    styleKey = 'gourmet';
  } else if (selectedCats.includes(Category.HISTORY) || selectedCats.includes('History') || selectedCats.includes(Category.WELLBEING) || selectedCats.includes('Wellbeing')) {
    styleKey = 'cultural';
  } else if (selectedCats.includes(Category.NATURE) || selectedCats.includes('Nature')) {
    styleKey = 'hidden';
  } else if (selectedCats.includes(Category.CLUBBING) || selectedCats.includes('Clubbing')) {
    styleKey = 'beats';
  } else if (days === 'Workdays' && budget >= 100) {
    styleKey = 'business';
  }

  const styleNames: Record<string, Record<string, string>> = {
    relaxed: {
      en: "Discovery & Relaxation",
      sr: "Opušteno istraživanje",
      zh: "慢调探索",
      es: "Descubrimiento Relajado",
      de: "Entspannte Entdeckung",
      ru: "Спокойные открытия"
    },
    business: {
      en: "Business Escape",
      sr: "Poslovni beg",
      zh: "商务闲暇",
      es: "Escape de Negocios",
      de: "Business-Auszeit",
      ru: "Бизнес-отдых"
    },
    hidden: {
      en: "Hidden Serbia",
      sr: "Skrivena Srbija",
      zh: "秘境塞尔维亚",
      es: "Serbia Oculta",
      de: "Verborgenes Serbien",
      ru: "Тайны Сербии"
    },
    gourmet: {
      en: "Gourmet Afternoon",
      sr: "Gurmansko popodne",
      zh: "美味午后",
      es: "Tarde Gourmet",
      de: "Feinschmecker-Nachmittag",
      ru: "Гурманский полдень"
    },
    cultural: {
      en: "Cultural Explorer",
      sr: "Kulturni istraživač",
      zh: "人文探索者",
      es: "Explorador Cultural",
      de: "Kultur-Entdecker",
      ru: "Культурный исследователь"
    },
    beats: {
      en: "Belgrade Beats",
      sr: "Beogradski ritam",
      zh: "贝尔格莱德律动",
      es: "Ritmo de Belgrado",
      de: "Belgrader Rhythmus",
      ru: "Ритмы Белграда"
    }
  };

  const styleName = styleNames[styleKey][language] || styleNames[styleKey].en;

  // Weather description
  const hr = new Date().getHours();
  let weatherStr = "";
  if (hr >= 5 && hr < 12) {
    weatherStr = language === 'sr' ? 'sveže letnje jutro' :
                 language === 'zh' ? '清凉的夏日早晨' :
                 language === 'es' ? 'mañana fresca de verano' :
                 language === 'de' ? 'frischer Sommermorgen' :
                 language === 'ru' ? 'прохладное летнее утро' :
                 'breezy summer morning';
  } else if (hr >= 12 && hr < 17) {
    weatherStr = language === 'sr' ? 'sunčano letnje popodne' :
                 language === 'zh' ? '阳光明媚的夏日午后' :
                 language === 'es' ? 'tarde soleada de verano' :
                 language === 'de' ? 'sonniger Nachmittag im Sommer' :
                 language === 'ru' ? 'солнечный летний день' :
                 'sunny summer afternoon';
  } else if (hr >= 17 && hr < 22) {
    weatherStr = language === 'sr' ? 'toplo letnje veče' :
                 language === 'zh' ? '温暖的夏日傍晚' :
                 language === 'es' ? 'cálido atardecer de verano' :
                 language === 'de' ? 'warmer Sommerabend' :
                 language === 'ru' ? 'теплый летний вечер' :
                 'warm summer evening';
  } else {
    weatherStr = language === 'sr' ? 'vedro letnje noćno nebo' :
                 language === 'zh' ? '晴朗的夏夜星空' :
                 language === 'es' ? 'noche despejada de verano' :
                 language === 'de' ? 'klarer Sommernachthimmel' :
                 language === 'ru' ? 'ясная летняя ночь' :
                 'clear summer night sky';
  }

  // Time explanation
  let timeStr = "";
  if (time <= 4) {
    timeStr = language === 'sr' ? `raspoloživo ${time} sata (mikro-izlet)` :
              language === 'zh' ? `仅有 ${time} 小时可用 (微旅行)` :
              language === 'es' ? `${time} horas disponibles (micro-viaje)` :
              language === 'de' ? `${time} Stunden verfügbar (Mikro-Trip)` :
              language === 'ru' ? `доступно ${time} ч. (микро-поездка)` :
              `${time} hours available (micro-trip)`;
  } else if (time <= 8) {
    timeStr = language === 'sr' ? `raspoloživo ${time} sati (poludnevni doživljaj)` :
              language === 'zh' ? `${time} 小时可用 (半日深度体验)` :
              language === 'es' ? `${time} horas disponibles (inmersión de medio día)` :
              language === 'de' ? `${time} Stunden verfügbar (Halbtages-Erlebnis)` :
              language === 'ru' ? `доступно ${time} ч. (на poludnevni doživljaj)` :
              `${time} hours available (half-day immersion)`;
  } else {
    timeStr = language === 'sr' ? `raspoloživo ${time} sati (celodnevno putovanje)` :
              language === 'zh' ? `${time} 小时可用 (全天深度之旅)` :
              language === 'es' ? `${time} horas disponibles (viaje de día completo)` :
              language === 'de' ? `${time} Stunden verfügbar (Tagesausflug)` :
              language === 'ru' ? `доступно ${time} ч. (полный день)` :
              `${time} hours available (full day journey)`;
  }

  // Interests list
  const interestBullets: string[] = [];
  if (selectedCats.length > 0) {
    const t = TRANSLATIONS[language] || TRANSLATIONS['en'];
    selectedCats.forEach((cat: string) => {
      const label = t['category_' + cat.toLowerCase()] || cat;
      let interestStr = "";
      if (language === 'sr') interestStr = `sklonost ka: ${label.toLowerCase()}`;
      else if (language === 'zh') interestStr = `偏好：${label}`;
      else if (language === 'es') interestStr = `preferencia por ${label.toLowerCase()}`;
      else if (language === 'de') interestStr = `Vorliebe für ${label.toLowerCase()}`;
      else if (language === 'ru') interestStr = `предпочтение: ${label.toLowerCase()}`;
      else interestStr = `preference for ${label.toLowerCase()}`;
      interestBullets.push(interestStr);
    });
  } else {
    let generalStr = "";
    if (language === 'sr') generalStr = "prilagođeno opštem istraživanju";
    else if (language === 'zh') generalStr = "通用探索校准";
    else if (language === 'es') generalStr = "adaptado para exploración general";
    else if (language === 'de') generalStr = "angepasst an allgemeine Erkundung";
    else if (language === 'ru') generalStr = "настроено для общего исследования";
    else generalStr = "calibrated for general discovery";
    interestBullets.push(generalStr);
  }

  // Location explanation
  let locationStr = "";
  if (selectedCats.includes(Category.NATURE) || selectedCats.includes('Nature')) {
    locationStr = language === 'sr' ? "blizu slikovitog ušća Save i Dunava" :
                  language === 'zh' ? "邻近萨瓦河与多瑙河的壮丽交汇处" :
                  language === 'es' ? "cerca de los escénicos ríos Sava y Danubio" :
                  language === 'de' ? "nahe der malerischen Save und Donau" :
                  language === 'ru' ? "близ живописного слияния Савы и Дуная" :
                  "close to scenic Sava/Danube rivers";
  } else if (selectedCats.includes(Category.GASTRONOMY) || selectedCats.includes('Gastronomy')) {
    locationStr = language === 'sr' ? "pogodno za kulinarski centar Beograda" :
                  language === 'zh' ? "便捷通达贝尔格莱德美食中心" :
                  language === 'es' ? "conveniente para el núcleo culinario de Belgrado" :
                  language === 'de' ? "ideal für das kulinarische Herz Belgrads" :
                  language === 'ru' ? "удобно для гастрономического central'nogo kulinarnogo centra" :
                  "convenient for Belgrade's culinary core";
  } else if (selectedCats.includes(Category.CLUBBING) || selectedCats.includes('Clubbing')) {
    locationStr = language === 'sr' ? "savršeno pozicionirano blizu splavova na Savi" :
                  language === 'zh' ? "完美契合萨瓦河畔的浮船俱乐部 (Splavovi)" :
                  language === 'es' ? "perfectamente alineado con los splavovi del río Sava" :
                  language === 'de' ? "perfekt gelegen nahe den Save-Splavovi" :
                  language === 'ru' ? "отлично подходит для сплавов на реке Сава" :
                  "perfectly aligned with Sava River splavovi";
  } else {
    locationStr = language === 'sr' ? "izuzetno blizu kompleksa EXPO 2027" :
                  language === 'zh' ? "高效便捷通达世博会 (EXPO 2027) 展馆" :
                  language === 'es' ? "muy accesible al complejo EXPO 2027" :
                  language === 'de' ? "hervorragende Anbindung zum EXPO 2027 Gelände" :
                  language === 'ru' ? "отличная доступность до комплекса ЭКСПО-2027" :
                  "highly accessible to EXPO 2027 complex";
  }

  const whyBullets = [
    weatherStr,
    timeStr,
    ...interestBullets,
    locationStr
  ];

  return {
    styleName,
    whyBullets
  };
}

interface CalendarMonthViewProps {
  year: number;
  month: number;
  highlightedDays: number[];
  language: string;
  key?: any;
}

function CalendarMonthView({ year, month, highlightedDays, language }: CalendarMonthViewProps) {
  const dayNamesEn = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  const dayNamesSr = ['По', 'Ут', 'Ср', 'Че', 'Пе', 'Су', 'Не'];
  const dayNames = language === 'sr' ? dayNamesSr : dayNamesEn;

  const monthNamesEn = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const monthNamesSr = [
    'Јануар', 'Фебруар', 'Март', 'Април', 'Мај', 'Јун',
    'Јул', 'Август', 'Септембар', 'Октобар', 'Новембар', 'Децембар'
  ];
  const monthName = language === 'sr' ? monthNamesSr[month - 1] : monthNamesEn[month - 1];

  const firstDay = new Date(year, month - 1, 1);
  const adjustedFirstDay = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < adjustedFirstDay; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(d);
  }

  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    rows.push(cells.slice(i, i + 7));
  }

  return (
    <div className="bg-[#FAF9F5]/90 border border-[#E5E3DB] rounded-xl p-2.5 w-full text-center font-sans shadow-xs mt-1">
      <div className="text-[9px] font-black uppercase text-[#1E2E20] tracking-wider mb-2 border-b border-[#E5E3DB]/80 pb-1 font-serif flex items-center justify-between">
        <span>{monthName}</span>
        <span className="opacity-60">{year}</span>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-[7.5px] font-bold text-[#8C8A7D] uppercase mb-1">
        {dayNames.map((d, i) => (
          <div key={i} className="text-center w-full">{d}</div>
        ))}
      </div>
      <div className="space-y-0.5">
        {rows.map((row, rIdx) => (
          <div key={rIdx} className="grid grid-cols-7 gap-0.5 text-[8.5px]">
            {row.map((day, dIdx) => {
              if (day === null) return <div key={dIdx} className="w-[18px] h-[18px] pointer-events-none" />;
              const isHighlighted = highlightedDays.includes(day);
              return (
                <div 
                  key={dIdx} 
                  className={`w-[18px] h-[18px] flex items-center justify-center rounded-full font-semibold transition-all ${
                    isHighlighted 
                      ? 'bg-[#2E7D32] text-white font-black shadow-xs scale-105 border border-[#1E2E20]/10' 
                      : 'text-[#2D3025] hover:bg-[#E5E3DB]/30'
                  }`}
                >
                  {day}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function getInitialFavorites(): Set<string> {
  let raw: string | null = null;
  try {
    raw = safeStorage.getItem('idemo_favorites_v1');
  } catch (e) {
    console.warn('Could not read idemo_favorites_v1:', e);
  }

  let isLegacy = false;
  if (!raw) {
    try {
      raw = safeStorage.getItem('idemo_liked_ids_v1');
      if (raw) isLegacy = true;
    } catch (e) {
      console.warn('Could not read idemo_liked_ids_v1:', e);
    }
  }

  if (!raw) return new Set<string>();

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set<string>();

    const validIds: string[] = [];
    const set = new Set<string>();

    for (const item of parsed) {
      if (item === null || item === undefined) continue;
      if (typeof item === 'object') continue;
      if (typeof item === 'boolean') continue;

      const norm = String(item).trim();
      if (!norm || norm === '[object Object]') continue;

      if (!set.has(norm)) {
        set.add(norm);
        validIds.push(norm);
      }
    }

    if (isLegacy && validIds.length > 0) {
      try {
        safeStorage.setItem('idemo_favorites_v1', JSON.stringify(validIds));
      } catch (e) {
        console.warn('Could not migrate legacy favorites:', e);
      }
    }

    return set;
  } catch (e) {
    console.warn('Could not parse favorites:', e);
    return new Set<string>();
  }
}

function getInitialSchedule(): Recommendation[] {
  let raw: string | null = null;
  try {
    raw = safeStorage.getItem('idemo_schedule');
  } catch (e) {
    console.warn('Could not read idemo_schedule:', e);
  }

  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const result: Recommendation[] = [];
    const seenKeys = new Set<string>();

    for (const item of parsed) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      if (item.id === null || item.id === undefined) continue;
      if (typeof item.id === 'object' || typeof item.id === 'boolean') continue;

      const normId = String(item.id).trim();
      if (!normId || normId === '[object Object]') continue;

      const dedupKey = makeScheduledItemStorageKey({ ...item, id: normId });
      if (!dedupKey || seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);

      const validDate = typeof item.scheduledDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.scheduledDate)
        ? item.scheduledDate
        : undefined;

      result.push({
        ...item,
        id: normId,
        scheduledDate: validDate
      });
    }

    return result;
  } catch (e) {
    console.warn('Could not parse schedule:', e);
    return [];
  }
}

function resolvePlannerItems(
  storedItems: ScheduledJourneyItem[],
  userFacingRecs: Recommendation[],
  activeCountryId?: CountryId,
  allCatalogRecs?: readonly Recommendation[]
): ScheduledJourneyItem[] {
  const scopedItems = activeCountryId
    ? selectScheduledItemsForCountry(storedItems, activeCountryId, allCatalogRecs)
    : storedItems;

  const recMap = new Map<string, Recommendation>();
  for (const r of userFacingRecs) {
    if (r && r.id) {
      recMap.set(String(r.id).trim(), r);
    }
  }

  return scopedItems.map(item => {
    const normId = String(item.id).trim();
    const liveRec = recMap.get(normId);
    const safeOrigin = readSanitizedPersistedOrigin(item, activeCountryId);

    if (liveRec) {
      const resolved: ScheduledJourneyItem = {
        ...liveRec,
        countryCode: liveRec.countryCode || (activeCountryId ? countryIdToIsoCode(activeCountryId) : undefined),
        scheduledDate: item.scheduledDate,
        isAvailable: true,
      };
      if (safeOrigin) {
        resolved.journeyOrigin = safeOrigin;
      }
      return resolved;
    } else {
      const unavailable: ScheduledJourneyItem = {
        ...item,
        isAvailable: false,
      };
      if (safeOrigin) {
        unavailable.journeyOrigin = safeOrigin;
      } else if ('journeyOrigin' in unavailable) {
        delete unavailable.journeyOrigin;
      }
      return unavailable;
    }
  });
}

interface NavigationHistoryEntry {
  screen: AppScreen;
  countryId?: CountryId;
  recId?: string | null;
  collectionId?: string | null;
  previousScreen?: AppScreen;
  fromItinerary?: boolean;
  itineraryBundleId?: string | null;
  modal?: 'accuracy' | 'externalLink' | 'adminLogin' | 'detailNested' | null;
  depth: number;
}

export const ONBOARDING_DISPLAY_USAGES = [1, 2, 4] as const;
// Per Creator directive: Intro cards are now strictly on-demand via the tactile "How IDEMO Works"
// button next to the Mood ORB (no forced intro gate at app launch).
export const ONBOARDING_AUTO_LAUNCH_ENABLED = false;

export function shouldShowOnboardingForUsage(openCount: number): boolean {
  return (ONBOARDING_DISPLAY_USAGES as readonly number[]).includes(openCount);
}

function determineShowOnboarding(): boolean {
  if (!ONBOARDING_AUTO_LAUNCH_ENABLED) {
    return false;
  }
  try {
    let openCount: number;
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (window.sessionStorage.getItem('idemo_session_onboarding_dismissed') === 'true') {
        return false;
      }
      const sessionVal = window.sessionStorage.getItem('idemo_session_app_open_count');
      if (sessionVal) {
        openCount = parseInt(sessionVal, 10);
      } else {
        const raw = safeStorage.getItem('idemo_app_open_count_v1');
        openCount = (raw ? parseInt(raw, 10) : 0) + 1;
        safeStorage.setItem('idemo_app_open_count_v1', openCount.toString());
        window.sessionStorage.setItem('idemo_session_app_open_count', openCount.toString());
      }
    } else {
      const raw = safeStorage.getItem('idemo_app_open_count_v1');
      openCount = (raw ? parseInt(raw, 10) : 0) + 1;
      safeStorage.setItem('idemo_app_open_count_v1', openCount.toString());
    }

    return shouldShowOnboardingForUsage(openCount);
  } catch {
    return false;
  }
}

// Per-country LandingScreen cards are hidden (preserved, not deleted) while the
// multi-country medallion CountrySelectorScreen serves as the unified entry card.
const HIDE_COUNTRY_LANDING_CARDS = true;

export default function App() {
  const isDirectToHomeLaunch = useMemo(() => resolveDirectToHomeLaunch(), []);
  const initialDeepLink = useMemo(() => {
    try {
      return typeof window !== 'undefined' ? parseCampaignDeepLink(window.location.search) : null;
    } catch {
      return null;
    }
  }, []);
  const [isPartnerInviteSession, setIsPartnerInviteSession] = useState<boolean>(() =>
    Boolean(initialDeepLink?.partnerInviteParam && initialDeepLink?.partnerInviteCountryId)
  );
  const [currentScreen, setCurrentScreen] = useState<AppScreen>(() =>
    initialDeepLink?.partnerInviteParam && initialDeepLink?.partnerInviteCountryId
      ? 'partners'
      : resolveInitialScreen()
  );
  const [selectedCountryId, setSelectedCountryId] = useState<CountryId>(() =>
    initialDeepLink?.partnerInviteParam && initialDeepLink?.partnerInviteCountryId
      ? initialDeepLink.partnerInviteCountryId
      : getPersistedCountryId()
  );
  const [deepLinkedUpcomingCountryId, setDeepLinkedUpcomingCountryId] = useState<UpcomingCountryId | null>(() => {
    try {
      return typeof window !== 'undefined'
        ? parseCampaignDeepLink(window.location.search).upcomingCountryId
        : null;
    } catch {
      return null;
    }
  });
  const [openingAnimationPending, setOpeningAnimationPending] = useState<boolean>(() => {
    try {
      if (typeof window === 'undefined') return false;
      const parsed = parseCampaignDeepLink(window.location.search);
      if (parsed.partnerInviteParam && parsed.partnerInviteCountryId) return false;
      const initial = resolveInitialScreen();
      const landsOnSelector = HIDE_COUNTRY_LANDING_CARDS && initial === 'landing';
      if (!landsOnSelector) return false;
      const hasDeepLinkTarget = Boolean(
        parsed.countryParam ||
          parsed.upcomingCountryId ||
          parsed.recIdParam ||
          parsed.collectionParam ||
          parsed.screenParam ||
          parsed.proposalInquiryIdParam ||
          parsed.misReviewParam ||
          parsed.selectorPreviewParam ||
          parsed.openingReviewParam
      );
      if (hasDeepLinkTarget) return false;
      return true;
    } catch {
      return false;
    }
  });
  const handleOpeningAnimationComplete = useCallback(() => {
    setOpeningAnimationPending(false);
  }, []);
  const deferStartupBackgroundWork =
    openingAnimationPending &&
    (currentScreen === 'country-selector' ||
      (HIDE_COUNTRY_LANDING_CARDS && currentScreen === 'landing'));
  const [selectedRecId, setSelectedRecId] = useState<string | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [editorialCollections, setEditorialCollections] = useState<EditorialCollection[]>([]);
  const [editorialPillars, setEditorialPillars] = useState<EditorialPillar[]>([]);
  const [collectionsIsLive, setCollectionsIsLive] = useState<boolean>(false);
  const [isLoadingCollections, setIsLoadingCollections] = useState<boolean>(false);
  const [hasAuthorizedStudioSession, setHasAuthorizedStudioSession] = useState<boolean>(false);
  const [studioPreviewScope, setStudioPreviewScope] = useState<{
    isSuperAdmin: boolean;
    authorizedCountries: string[];
  }>({ isSuperAdmin: false, authorizedCountries: [] });
  const [directConciergeTarget, setDirectConciergeTarget] = useState<{
    recommendation: Recommendation;
    initialNote?: string;
  } | null>(null);
  const directConciergeTargetRef = useRef<{
    recommendation: Recommendation;
    initialNote?: string;
  } | null>(null);
  directConciergeTargetRef.current = directConciergeTarget;
  const [isPreviewMode, setIsPreviewMode] = useState<boolean>(false);
  const isPreviewModeRef = useRef<boolean>(isPreviewMode);
  isPreviewModeRef.current = isPreviewMode;
  const [previewPreviousScreen, setPreviewPreviousScreen] = useState<AppScreen>('home');
  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(false);
  const [companionMode, setCompanionMode] = useState<CompanionPresentationMode>('full-handbook');
  const [companionContextId, setCompanionContextId] = useState<CompanionHelpContextId | null>(null);
  const [companionAutoTargetPage, setCompanionAutoTargetPage] = useState<CompanionInstructionalPageId | null>(null);
  const [companionReturnDest, setCompanionReturnDest] = useState<CompanionReturnDestination>('previous');
  const [companionOpeningNonce, setCompanionOpeningNonce] = useState<number>(0);
  const companionOriginElRef = useRef<HTMLElement | null>(null);
  const companionHistoryPushedRef = useRef<boolean>(false);
  const suppressNextCompanionPopRef = useRef<boolean>(false);
  const [hasUnreadPartnerProposal, setHasUnreadPartnerProposal] = useState<boolean>(() => checkHasUnreadProposals(getPersistedCountryId()));
  const [unreadPartnerProposalsCount, setUnreadPartnerProposalsCount] = useState<number>(() => getUnreadProposalsCount(getPersistedCountryId()));
  const [hasPartnerUnseenBadge, setHasPartnerUnseenBadge] = useState<boolean>(() => checkAnyPartnerUnseenBadge(getPersistedCountryId()));
  const selectedCountryIdRef = useRef<CountryId>(selectedCountryId);
  selectedCountryIdRef.current = selectedCountryId;
  const [, setLocationTicker] = useState<number>(0);
  const [personalRequestsEnabled, setPersonalRequestsEnabled] = useState<boolean>(false);
  const [activeCountryHasLocalPartners, setActiveCountryHasLocalPartners] = useState<boolean>(
    () => getPersistedCountryId() === 'serbia'
  );
  const activeCountryHasLocalPartnersRef = useRef<boolean>(activeCountryHasLocalPartners);
  activeCountryHasLocalPartnersRef.current = activeCountryHasLocalPartners;
  const [personalRequestModalOpen, setPersonalRequestModalOpen] = useState<boolean>(false);
  const [personalRequestRevision, setPersonalRequestRevision] = useState<number>(0);
  const [whiteboardRefreshTick, setWhiteboardRefreshTick] = useState<number>(0);
  const [initialPlanTab, setInitialPlanTab] = useState<'itinerary' | 'saved'>('itinerary');
  const [initialPlanTabNonce, setInitialPlanTabNonce] = useState<number>(0);

  useEffect(() => {
    const isSerbiaSelected = selectedCountryId === 'serbia';
    setActiveCountryHasLocalPartners(isSerbiaSelected);
    if (deferStartupBackgroundWork) return;
    let active = true;
    const iso = countryIdToIsoCode(selectedCountryId);
    setPersonalRequestsEnabled(false);
    Promise.all([
      fetchPersonalRequestConfig(iso),
      isSerbiaSelected
        ? Promise.resolve({ success: true, partners: [{}] })
        : fetchPublicApprovedPartnersDirectory(selectedCountryId as any).catch(() => ({
            success: false,
            partners: [],
          })),
    ]).then(([cfg, partnerDir]) => {
      if (!active) return;
      const hasPartners =
        isSerbiaSelected ||
        Boolean(partnerDir?.success && Array.isArray(partnerDir.partners) && partnerDir.partners.length > 0);
      setActiveCountryHasLocalPartners(hasPartners);
      setPersonalRequestsEnabled(Boolean(cfg.enabled) && hasPartners);
    });
    return () => {
      active = false;
    };
  }, [selectedCountryId, deferStartupBackgroundWork]);

  const handleOpenPersonalRequest = useCallback(() => {
    triggerHaptic(8);
    setPersonalRequestModalOpen(true);
  }, []);

  useEffect(() => {
    return locationService.subscribe(() => setLocationTicker(prev => prev + 1));
  }, []);

  useEffect(() => {
    locationService.setActiveCountry(selectedCountryId);
    // Immediately re-evaluate visitor & partner red dots for the newly selected country
    const nextUnreadCount = getUnreadProposalsCount(selectedCountryId);
    setUnreadPartnerProposalsCount(nextUnreadCount);
    setHasUnreadPartnerProposal(nextUnreadCount > 0);
    setHasPartnerUnseenBadge(checkAnyPartnerUnseenBadge(selectedCountryId));
    if (typeof document === 'undefined') return;
    const activeCountryCfg = findCountryConfigStrict(selectedCountryId);
    document.title = activeCountryCfg
      ? `${activeCountryCfg.brandTitle} Concierge & Planner`
      : 'IDEMO Concierge & Planner';
  }, [selectedCountryId]);

  // Synchronous state refs for rock-solid history event handling
  const currentScreenRef = useRef<AppScreen>(currentScreen);
  currentScreenRef.current = currentScreen;

  const selectedRecIdRef = useRef<string | null>(selectedRecId);
  selectedRecIdRef.current = selectedRecId;

  const previewPreviousScreenRef = useRef<AppScreen>(previewPreviousScreen);
  previewPreviousScreenRef.current = previewPreviousScreen;

  const accuracyModalOpenRef = useRef<boolean>(false);

  const pendingExternalLinkRef = useRef<string | null>(null);

  const showAdminLoginRef = useRef<boolean>(showAdminLogin);
  showAdminLoginRef.current = showAdminLogin;

  const detailNestedModalCloseRef = useRef<(() => void) | null>(null);
  const onboardingBackHandlerRef = useRef<(() => boolean) | null>(null);
  const isPoppingStateRef = useRef<boolean>(false);

  const navigateToScreen = useCallback((screen: AppScreen, options?: { replace?: boolean; countryIdOverride?: CountryId }) => {
    const targetCountry = options?.countryIdOverride || selectedCountryIdRef.current;
    const targetCountryCfg = findCountryConfigStrict(targetCountry);
    const isTargetCountryPublicLive = Boolean(
      targetCountryCfg &&
        targetCountryCfg.publicLaunchStatus === 'LIVE' &&
        targetCountryCfg.isTestCountry !== true
    );
    // Strict STUDIO_DRAFT / pre-launch recruitment containment:
    // Non-LIVE destinations may ONLY render the Partner Portal (or authorized Studio/preview).
    // Any visitor-facing navigation away from 'partners' cleanly returns to Country Selector.
    const isVisitorOnlyScreen =
      screen === 'home' ||
      screen === 'landing' ||
      screen === 'explore' ||
      screen === 'plan' ||
      screen === 'profile' ||
      screen === 'details' ||
      screen === 'collection';
    const effectiveScreen: AppScreen =
      !isTargetCountryPublicLive && !isPreviewModeRef.current && isVisitorOnlyScreen
        ? 'country-selector'
        : screen;

    if (effectiveScreen !== 'partners') {
      setIsPartnerInviteSession(false);
    }

    if (currentScreenRef.current === effectiveScreen && !selectedRecIdRef.current && !options?.countryIdOverride) {
      return;
    }

    if (selectedRecIdRef.current) {
      setSelectedRecId(null);
    }
    if (effectiveScreen !== 'details') {
      setActiveJourneyOrigin(null);
      setSessionItineraryOriginRef(null);
      clearSessionItineraryOriginRef();
    }
    if (effectiveScreen !== 'collection') {
      setSelectedCollectionId(null);
    }

    setCurrentScreen(effectiveScreen);

    if (!isPoppingStateRef.current) {
      const currentDepth = typeof window.history.state?.depth === 'number' ? window.history.state.depth : 0;
      const nextDepth = effectiveScreen === 'home' && currentDepth > 0 ? 0 : currentDepth + 1;
      const entry: NavigationHistoryEntry = {
        screen: effectiveScreen,
        countryId: targetCountry,
        depth: nextDepth
      };
      const canonicalScreenUrl = buildCanonicalAppScreenPath({
        screen: effectiveScreen,
        countryId: targetCountry,
        lang: languageRef.current,
        includePreview: isPreviewModeRef.current,
        currentSearch: typeof window !== 'undefined' ? window.location.search : '',
      });
      if (options?.replace) {
        window.history.replaceState(entry, document.title, canonicalScreenUrl);
      } else {
        window.history.pushState(entry, document.title, canonicalScreenUrl);
      }
    }
  }, []);

  const handleBackFromDetails = useCallback(() => {
    if (typeof window.history.state?.depth === 'number' && window.history.state.depth > 0) {
      window.history.back();
    } else {
      const targetScreen = previewPreviousScreenRef.current || 'home';
      setSelectedRecId(null);
      setActiveJourneyOrigin(null);
      setSessionItineraryOriginRef(null);
      clearSessionItineraryOriginRef();
      setCurrentScreen(targetScreen);
      const canonicalScreenUrl = buildCanonicalAppScreenPath({
        screen: targetScreen,
        countryId: selectedCountryIdRef.current,
        lang: languageRef.current,
        includePreview: isPreviewModeRef.current,
        currentSearch: typeof window !== 'undefined' ? window.location.search : '',
      });
      window.history.replaceState(
        {
          screen: targetScreen,
          countryId: selectedCountryIdRef.current,
          depth: 0,
        } as NavigationHistoryEntry,
        document.title,
        canonicalScreenUrl
      );
    }
  }, []);

  const handleDetailNestedModalStateChange = useCallback((isOpen: boolean, closeFn: (() => void) | null) => {
    detailNestedModalCloseRef.current = closeFn;
    if (isOpen && !isPoppingStateRef.current) {
      const currentDepth = typeof window.history.state?.depth === 'number' ? window.history.state.depth : 0;
      window.history.pushState({ modal: 'detailNested', depth: currentDepth + 1 } as NavigationHistoryEntry, document.title);
    }
  }, []);

  const handleRegisterOnboardingBackHandler = useCallback((handler: (() => boolean) | null) => {
    onboardingBackHandlerRef.current = handler;
  }, []);

  const studioTapCountRef = useRef(0);
  const studioLastTapTimeRef = useRef(0);

  const handleStudioEmblemTap = useCallback(() => {
    const now = Date.now();
    if (now - studioLastTapTimeRef.current > 5000) {
      studioTapCountRef.current = 1;
    } else {
      studioTapCountRef.current += 1;
    }
    studioLastTapTimeRef.current = now;

    if (studioTapCountRef.current >= 7) {
      studioTapCountRef.current = 0;
      studioLastTapTimeRef.current = 0;
      navigateToScreen('studio');
    }
  }, [navigateToScreen]);

  const handlePreviewInTravelerApp = useCallback((recId: string) => {
    setPreviewPreviousScreen(currentScreen);
    setIsPreviewMode(true);
    setSelectedRecId(recId);
    setCurrentScreen('details');

    if (!isPoppingStateRef.current) {
      const currentDepth = typeof window.history.state?.depth === 'number' ? window.history.state.depth : 0;
      window.history.pushState({
        screen: 'details',
        recId,
        previousScreen: currentScreen,
        depth: currentDepth + 1
      } as NavigationHistoryEntry, document.title);
    }
  }, [currentScreen]);

  const [landingImage, setLandingImage] = useState<string>(() => {
    try {
      return safeStorage.getItem('idemo_custom_landing_image_v1') || '';
    } catch {
      return '';
    }
  });

  const handleUpdateLandingImage = (img: string) => {
    setLandingImage(img);
    try {
      safeStorage.setItem('idemo_custom_landing_image_v1', img);
    } catch (err) {
      console.error("Storage failed:", err);
    }
  };
  
  const [customRecommendations, setCustomRecommendations] = useState<Recommendation[]>(() => {
    try {
      const saved = safeStorage.getItem('idemo_custom_recommendations_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [modifiedRecommendations, setModifiedRecommendations] = useState<Record<string, Recommendation>>(() => {
    try {
      const saved = safeStorage.getItem('idemo_modified_recommendations_v1');
      if (!saved) return {};
      const parsed: Record<string, Recommendation> = JSON.parse(saved);
      const cleaned: Record<string, Recommendation> = {};
      let sanitizedAny = false;
      for (const [id, rec] of Object.entries(parsed)) {
        if (!rec) continue;
        if (!rec.image || rec.image === '/src/assets/images/.webp' || rec.image.endsWith('/.webp')) {
          delete rec.image;
          sanitizedAny = true;
        }
        const approved = getApprovedPrimaryMedia(id, rec.image, rec.mediaApproval ?? null);
        if (rec.image && approved && rec.image !== approved) {
          rec.image = approved;
          sanitizedAny = true;
        }
        cleaned[id] = rec;
      }
      if (sanitizedAny) {
        try {
          safeStorage.setItem('idemo_modified_recommendations_v1', JSON.stringify(cleaned));
        } catch (e) {
          console.warn('Could not resave sanitized modified recommendations:', e);
        }
      }
      return cleaned;
    } catch {
      return {};
    }
  });

  const [deletedRecommendationIds, setDeletedRecommendationIds] = useState<string[]>(() => {
    try {
      const saved = safeStorage.getItem('idemo_deleted_recommendations_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [editorialStatuses, setEditorialStatuses] = useState<Record<string, 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'>>(() => {
    try {
      const saved = safeStorage.getItem('idemo_editorial_statuses_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Clean false persisted APPROVED status for non-canonical draft rec-draft-zestival-uzice
        if (parsed['rec-draft-zestival-uzice'] === 'APPROVED') {
          parsed['rec-draft-zestival-uzice'] = 'CANDIDATE';
          try {
            safeStorage.setItem('idemo_editorial_statuses_v1', JSON.stringify(parsed));
          } catch {}
        }
        return parsed;
      }
    } catch {}

    return {};
  });

  const [liveRecommendations, setLiveRecommendations] = useState<Recommendation[] | null>(() => readCachedRecommendationsSnapshot());
  const [isLiveCatalogLoaded, setIsLiveCatalogLoaded] = useState<boolean>(false);
  const [lazyDraftExpansionPool, setLazyDraftExpansionPool] = useState<Recommendation[]>([]);

  const [liveCountryRegistryTick, setLiveCountryRegistryTick] = useState(0);
  const liveCountryCodesKey = useMemo(
    () => getLivePublicCountries().map((c) => c.countryCode).sort().join(','),
    [liveCountryRegistryTick]
  );

  useEffect(() => {
    if (deferStartupBackgroundWork) return;
    let isMounted = true;
    loadRecommendations().then((res) => {
      if (isMounted) {
        if (res.data && res.data.length > 0) {
          setLiveRecommendations((prev) => (res.isLive || !prev || prev.length === 0 ? res.data : prev));
          if (res.isLive) {
            setIsLiveCatalogLoaded(true);
          }
        } else if (res.error) {
          console.info('[IDEMO Recommendations Loader]', res.error);
        }
      }
    }).catch((err) => {
      console.info('[IDEMO Recommendations Loader] Offline fallback preserved:', err);
    });
    return () => {
      isMounted = false;
    };
  }, [deferStartupBackgroundWork, liveCountryCodesKey]);

  const hasSavedDraftApproval = useMemo(
    () => Object.entries(editorialStatuses).some(([id, status]) => status === 'APPROVED' && id.startsWith('rec-draft-')),
    [editorialStatuses]
  );

  useEffect(() => {
    const needsDraftPool = (import.meta.env.DEV && isAdmin) || hasSavedDraftApproval;
    if (!needsDraftPool || lazyDraftExpansionPool.length > 0) return;
    let cancelled = false;
    import('./data/recommendations/serbia/draft_expansion')
      .then((mod) => {
        if (!cancelled && Array.isArray(mod.draftExpansionPool)) {
          setLazyDraftExpansionPool(mod.draftExpansionPool);
        }
      })
      .catch((err) => {
        console.warn('[IDEMO] Could not lazily load draft expansion pool:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, hasSavedDraftApproval, lazyDraftExpansionPool.length]);

  const baseRecommendationsList = liveRecommendations ?? [];

  const liveIdsSet = useMemo(() => {
    if (!liveRecommendations) return null;
    return new Set(liveRecommendations.map(r => r.id));
  }, [liveRecommendations]);

  const handleUpdateEditorialStatuses = (nextStatuses: Record<string, 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'>) => {
    setEditorialStatuses(nextStatuses);
    try {
      safeStorage.setItem('idemo_editorial_statuses_v1', JSON.stringify(nextStatuses));
    } catch (e) {
      console.warn('Could not save editorial statuses:', e);
    }
  };

  const allRecommendations = useMemo(() => {
    const deletedSet = new Set(deletedRecommendationIds);
    
    // Only include base recommendations and any draft candidate explicitly APPROVED
    const approvedDrafts = lazyDraftExpansionPool.filter(r => editorialStatuses[r.id] === 'APPROVED');
    
    const baseItems = [...baseRecommendationsList, ...approvedDrafts].map(item => {
      let merged = item;
      if (modifiedRecommendations[item.id]) {
        merged = { ...item, ...modifiedRecommendations[item.id] };
      }
      const candidateImage = merged.image;
      const approvedImage = getApprovedPrimaryMedia(item.id, candidateImage, merged.mediaApproval ?? null);
      return { ...merged, image: approvedImage };
    });

    // Plus customRecommendations (with overrides)
    const customItems = customRecommendations.map(item => {
      let merged = item;
      if (modifiedRecommendations[item.id]) {
        merged = { ...item, ...modifiedRecommendations[item.id] };
      }
      const candidateImage = merged.image;
      const approvedImage = getApprovedPrimaryMedia(item.id, candidateImage, merged.mediaApproval ?? null);
      return { ...merged, image: approvedImage };
    });

    const combined = [...baseItems, ...customItems];

    return deduplicateRecommendationsByCountry(combined, deletedSet);
  }, [baseRecommendationsList, lazyDraftExpansionPool, customRecommendations, modifiedRecommendations, deletedRecommendationIds, editorialStatuses]);

  const adminAllRecommendations = useMemo(() => {
    const deletedSet = new Set(deletedRecommendationIds);
    
    // Include BOTH base recommendations and draftExpansionPool for admin review desk
    const baseItems = [...baseRecommendationsList, ...lazyDraftExpansionPool].map(item => {
      let merged = item;
      if (modifiedRecommendations[item.id]) {
        merged = { ...item, ...modifiedRecommendations[item.id] };
      }
      const candidateImage = merged.image;
      const approvedImage = getApprovedPrimaryMedia(item.id, candidateImage, merged.mediaApproval ?? null);
      return { ...merged, image: approvedImage };
    });

    const customItems = customRecommendations.map(item => {
      let merged = item;
      if (modifiedRecommendations[item.id]) {
        merged = { ...item, ...modifiedRecommendations[item.id] };
      }
      const candidateImage = merged.image;
      const approvedImage = getApprovedPrimaryMedia(item.id, candidateImage, merged.mediaApproval ?? null);
      return { ...merged, image: approvedImage };
    });

    const combined = [...baseItems, ...customItems];

    return deduplicateRecommendationsByCountry(combined, deletedSet);
  }, [baseRecommendationsList, lazyDraftExpansionPool, customRecommendations, modifiedRecommendations, deletedRecommendationIds]);

  const appStartTimeRef = React.useRef(Date.now());
  const [likedIds, setLikedIds] = useState<Set<string>>(() => getInitialFavorites());
  const likedIdsRef = React.useRef<Set<string>>(likedIds);

  const activeCountryBookmarkScope = useMemo(
    () => normalizeBookmarkCountryKey(selectedCountryId),
    [selectedCountryId]
  );

  // Hydrate cached live dynamic countries immediately (offline-first) and refresh from Supabase
  useEffect(() => {
    hydrateCachedLiveDynamicCountries();
    const unsub = subscribeDynamicCountryRegistry(() => {
      setLiveCountryRegistryTick((n) => n + 1);
    });
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      if (supabase) {
        void bootstrapLiveCountriesFromSupabase(supabase);
      }
    }
    return unsub;
  }, []);

  // If a cold deep link (e.g. ?country=es) initially landed as upcoming before async Supabase
  // LIVE verification completed, unlock and enter that country immediately once verified LIVE.
  useEffect(() => {
    if (!deepLinkedUpcomingCountryId) return;
    const cfg = findCountryConfigStrict(deepLinkedUpcomingCountryId);
    if (cfg && cfg.publicLaunchStatus === 'LIVE' && cfg.isTestCountry !== true) {
      setDeepLinkedUpcomingCountryId(null);
      setOpeningAnimationPending(false);
      selectedCountryIdRef.current = cfg.id;
      setSelectedCountryId(cfg.id);
      setPersistedCountryId(cfg.id);
      navigateToScreen('home', { replace: true, countryIdOverride: cfg.id });
    }
  }, [deepLinkedUpcomingCountryId, liveCountryRegistryTick, navigateToScreen]);

  const bookmarkCatalogContext = useMemo<BookmarkCatalogContext>(() => {
    const expectedCountries = getLivePublicCountries().map((c) => c.countryCode);
    return {
      expectedCountries,
      loadedCountries: isLiveCatalogLoaded ? expectedCountries : undefined,
      isCompleteCatalog: isLiveCatalogLoaded,
    };
  }, [isLiveCatalogLoaded, liveCountryRegistryTick]);

  // Non-destructively upgrade legacy bare bookmark IDs ONLY when the full multi-country
  // catalogue has loaded and confirms an unambiguous single-country owner
  useEffect(() => {
    if (!allRecommendations || allRecommendations.length === 0) return;
    const { next, changed } = reconcileLegacyBookmarks(
      likedIdsRef.current,
      allRecommendations,
      bookmarkCatalogContext
    );
    if (!changed) return;
    likedIdsRef.current = next;
    setLikedIds(next);
    try {
      safeStorage.setItem('idemo_favorites_v1', JSON.stringify(Array.from(next)));
    } catch (e) {
      console.warn('Could not persist reconciled country-scoped favorites:', e);
    }
  }, [allRecommendations, bookmarkCatalogContext]);

  const activeCountryLikedIds = useMemo(
    () =>
      getCountryBookmarkedIds(
        likedIds,
        activeCountryBookmarkScope,
        allRecommendations,
        bookmarkCatalogContext
      ),
    [likedIds, activeCountryBookmarkScope, allRecommendations, bookmarkCatalogContext]
  );

  const [scheduledItems, setScheduledItems] = useState<Recommendation[]>(() => getInitialSchedule());
  const [language, setLanguageState] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const campaignLang = parseCampaignDeepLink(window.location.search).langParam;
      if (campaignLang) {
        return campaignLang;
      }
    }
    try {
      return resolveInitialLanguage(safeStorage.getItem(PREFERRED_LANGUAGE_STORAGE_KEY));
    } catch {
      return resolveInitialLanguage(null);
    }
  });
  const hasCampaignLangOverrideRef = useRef<boolean>(
    typeof window !== 'undefined'
      ? Boolean(parseCampaignDeepLink(window.location.search).langParam)
      : false
  );
  const languageRef = useRef<string>(language);
  languageRef.current = language;

  // Explicit visitor language actions persist preference; campaign ?lang= overrides stay session-only.
  const setLanguage = useCallback((next: React.SetStateAction<string>) => {
    hasCampaignLangOverrideRef.current = false;
    setLanguageState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      languageRef.current = resolved;
      try {
        safeStorage.setItem(PREFERRED_LANGUAGE_STORAGE_KEY, resolved);
      } catch {
        // Ignore storage failures
      }
      if (typeof window !== 'undefined' && window.location.search) {
        try {
          const url = new URL(window.location.href);
          if (url.searchParams.has('lang')) {
            url.searchParams.set('lang', resolved);
            window.history.replaceState(
              window.history.state,
              '',
              `${url.pathname}${url.search}${url.hash}`
            );
          }
        } catch {
          // Ignore History API failures
        }
      }
      return resolved;
    });
  }, []);

  const [studioDraftPreview, setStudioDraftPreview] = useState<{
    countryId: CountryId;
    countryCode: PreviewFeaturedCode;
    recs: Recommendation[];
    previousLiveCountryId: CountryId;
  } | null>(null);
  const [isSwitchingDraftPreview, setIsSwitchingDraftPreview] = useState(false);
  const [studioInitialTab, setStudioInitialTab] = useState<StudioTab>('dashboard');

  const handleLaunchStudioCountryPreview = useCallback((req: StudioCountryPreviewRequest) => {
    const codeUpper = String(req.countryCode || '').trim().toUpperCase();
    if (codeUpper !== 'ES' && codeUpper !== 'GR' && codeUpper !== 'TR' && codeUpper !== 'IT') return;
    const featuredCode = codeUpper as PreviewFeaturedCode;
    const registeredCfg = ensureDraftPreviewCountryRegistered(featuredCode);
    const targetCountryId = (req.countryId || registeredCfg.id) as CountryId;

    const priorLiveCountryId =
      studioDraftPreview?.previousLiveCountryId ||
      (selectedCountryIdRef.current !== 'spain' &&
      selectedCountryIdRef.current !== 'greece' &&
      selectedCountryIdRef.current !== 'turkey' &&
      selectedCountryIdRef.current !== 'italy'
        ? selectedCountryIdRef.current
        : DEFAULT_COUNTRY_ID);

    setStudioDraftPreview({
      countryId: targetCountryId,
      countryCode: featuredCode,
      recs: req.recommendations,
      previousLiveCountryId: priorLiveCountryId,
    });
    setIsPreviewMode(true);
    setHasAuthorizedStudioSession(true);
    setShowOnboarding(false);
    selectedCountryIdRef.current = targetCountryId;
    setSelectedCountryId(targetCountryId);
    setSelectedCollectionId(null);
    setActiveJourneyOrigin(null);
    setSessionItineraryOriginRef(null);
    clearSessionItineraryOriginRef();

    if (req.language) {
      languageRef.current = req.language;
      setLanguageState(req.language);
    }

    if (req.targetRecId) {
      setPreviewPreviousScreen('home');
      setSelectedRecId(req.targetRecId);
      setCurrentScreen('details');
    } else {
      setSelectedRecId(null);
      setCurrentScreen(req.initialScreen || 'home');
    }
  }, [studioDraftPreview]);

  const handleExitStudioDraftPreview = useCallback((returnToStudio: boolean) => {
    const restoreCountryId = studioDraftPreview?.previousLiveCountryId || DEFAULT_COUNTRY_ID;
    setStudioDraftPreview(null);
    setSelectedRecId(null);
    setSelectedCollectionId(null);
    setActiveJourneyOrigin(null);
    setSessionItineraryOriginRef(null);
    clearSessionItineraryOriginRef();
    selectedCountryIdRef.current = restoreCountryId;
    setSelectedCountryId(restoreCountryId);

    if (returnToStudio) {
      setStudioInitialTab('preview');
      setCurrentScreen('studio');
    } else {
      setCurrentScreen('home');
    }
  }, [studioDraftPreview]);

  const handleSwitchDraftPreviewCountry = useCallback(async (nextCode: PreviewFeaturedCode) => {
    if (isSwitchingDraftPreview) return;
    if (studioDraftPreview?.countryCode === nextCode) return;
    setIsSwitchingDraftPreview(true);
    try {
      const result = await loadAuthorizedDraftPreviewCountry(nextCode);
      if (result.ok) {
        const priorLive = studioDraftPreview?.previousLiveCountryId || DEFAULT_COUNTRY_ID;
        setStudioDraftPreview({
          countryId: result.countryId,
          countryCode: nextCode,
          recs: result.recs,
          previousLiveCountryId: priorLive,
        });
        selectedCountryIdRef.current = result.countryId;
        setSelectedCountryId(result.countryId);
        setSelectedRecId(null);
        setSelectedCollectionId(null);
        if (currentScreenRef.current === 'details') {
          setCurrentScreen('home');
        }
      }
    } finally {
      setIsSwitchingDraftPreview(false);
    }
  }, [isSwitchingDraftPreview, studioDraftPreview]);

  const [translationNonce, setTranslationNonce] = useState(0);

  useEffect(() => {
    return subscribeUiTranslations(() => {
      setTranslationNonce((n) => n + 1);
    });
  }, []);

  useEffect(() => {
    void ensureUiTranslationLoaded(language);
  }, [language]);

  // Preserve country-specific default language behavior for Hungary only when the visitor
  // has neither a saved language preference nor an active ?lang= campaign override.
  // All 7 interface languages (EN, SR, HU, DE, ES, RU, ZH) remain available across all 4 countries.
  useEffect(() => {
    const hasSavedLang = (() => {
      try {
        return Boolean(safeStorage.getItem(PREFERRED_LANGUAGE_STORAGE_KEY));
      } catch {
        return false;
      }
    })();
    if (
      selectedCountryId === 'hungary' &&
      language === 'sr' &&
      !hasSavedLang &&
      !hasCampaignLangOverrideRef.current
    ) {
      setLanguageState('hu');
    }
  }, [selectedCountryId, language]);

  const [confirmedAccuracyRecs, setConfirmedAccuracyRecs] = useState<Record<string, { timestamp: string, result: string, categories?: string[], note?: string }>>(() => {
    try {
      const saved = safeStorage.getItem('idemo_accuracy_confirmations_v1');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [accuracyModalOpen, setAccuracyModalOpen] = useState(false);
  accuracyModalOpenRef.current = accuracyModalOpen;

  const [accuracySelectedItem, setAccuracySelectedItem] = useState<any | null>(null);
  const [accuracyQuestionStep, setAccuracyQuestionStep] = useState<1 | 2 | 'success'>(1);
  const [accuracyAnswers, setAccuracyAnswers] = useState<{ accurate: 'Yes' | 'Mostly' | 'NeedsUpdate' | null, categories: string[], note: string }>({
    accurate: null,
    categories: [],
    note: ''
  });
  const [showAccuracyNoteField, setShowAccuracyNoteField] = useState(false);

  const handleOpenAccuracyModal = useCallback((rec: any) => {
    setAccuracySelectedItem(rec);
    setAccuracyQuestionStep(1);
    setAccuracyAnswers({ accurate: null, categories: [], note: '' });
    setShowAccuracyNoteField(false);
    setAccuracyModalOpen(true);
    triggerHaptic(5);

    if (!isPoppingStateRef.current) {
      const currentDepth = typeof window.history.state?.depth === 'number' ? window.history.state.depth : 0;
      window.history.pushState({
        screen: currentScreenRef.current,
        recId: selectedRecIdRef.current,
        modal: 'accuracy',
        depth: currentDepth + 1
      } as NavigationHistoryEntry, document.title);
    }
  }, []);

  const handleCloseAccuracyModal = useCallback(() => {
    if (window.history.state?.modal === 'accuracy') {
      window.history.back();
    } else {
      setAccuracyModalOpen(false);
    }
  }, []);

  const handleConfirmAccuracySubmit = () => {
    if (!accuracySelectedItem) return;

    const timestamp = new Date().toISOString();
    const result = accuracyAnswers.accurate || 'Yes';
    const categories = accuracyAnswers.categories;
    const note = accuracyAnswers.note;
    const recId = accuracySelectedItem.id;

    // ANTI-ABUSE: One submission per recommendation per device per 24 hours
    const now = Date.now();
    const existingConf = confirmedAccuracyRecs[recId];
    if (existingConf && existingConf.timestamp) {
      const confTime = new Date(existingConf.timestamp).getTime();
      const diffHrs = (now - confTime) / (1000 * 60 * 60);
      if (diffHrs < 24) {
        alert(
          language === 'sr' 
            ? 'Već ste poslali potvrdu za ovu lokaciju u poslednja 24 sata.' 
            : language === 'zh' 
            ? '您在过去 24 小时内已提交过该地点的验证。' 
            : 'You have already submitted a confirmation for this location in the last 24 hours.'
        );
        handleCloseAccuracyModal();
        return;
      }
    }

    // ANTI-ABUSE: Sanitize note (strip HTML, remove links, limit to 200 chars)
    let sanitizedNote = note.replace(/<[^>]*>/g, ''); // strip HTML
    sanitizedNote = sanitizedNote.replace(/https?:\/\/[^\s]+/gi, '[link removed]'); // strip links
    sanitizedNote = sanitizedNote.replace(/www\.[^\s]+/gi, '[link removed]');
    sanitizedNote = sanitizedNote.slice(0, 200); // max 200 chars

    // ANTI-ABUSE: Ignore identical duplicate submissions
    let submissionsList: any[] = [];
    try {
      const savedSubmissions = safeStorage.getItem('idemo_editorial_observations_v1');
      submissionsList = savedSubmissions ? JSON.parse(savedSubmissions) : [];
    } catch (e) {
      console.warn(e);
    }

    const isDuplicate = submissionsList.some((s: any) => 
      s.recId === recId && 
      s.category === (result === 'Yes' ? 'Yes' : categories.join(', ')) && 
      s.note === sanitizedNote
    );

    if (isDuplicate) {
      console.log("Ignored identical duplicate submission");
      setAccuracyQuestionStep('success');
      setTimeout(() => {
        handleCloseAccuracyModal();
      }, 2500);
      return;
    }

    // If draft item or mock, store in simulated store
    if (recId.startsWith('draft-') || recId.startsWith('custom-')) {
      setAccuracyQuestionStep('success');
      setTimeout(() => {
        handleCloseAccuracyModal();
      }, 2500);
      return;
    }

    const updatedConfirmations = {
      ...confirmedAccuracyRecs,
      [recId]: {
        timestamp,
        result,
        categories,
        note: sanitizedNote
      }
    };
    setConfirmedAccuracyRecs(updatedConfirmations);
    try {
      safeStorage.setItem('idemo_accuracy_confirmations_v1', JSON.stringify(updatedConfirmations));
    } catch (e) {
      console.warn("Could not save accuracy confirmations locally:", e);
    }

    try {
      const newSubmission = {
        id: 'sub-' + Math.random().toString(36).substring(2, 9),
        recId,
        recTitle: accuracySelectedItem.title,
        category: result === 'Yes' ? 'Yes' : categories.join(', '),
        note: sanitizedNote,
        language,
        appVersion: '1.0.0',
        timestamp,
        status: 'New'
      };

      submissionsList.push(newSubmission);
      safeStorage.setItem('idemo_editorial_observations_v1', JSON.stringify(submissionsList));
    } catch (e) {
      console.warn("Could not save submission to CEMS editorial inbox:", e);
    }

    setAccuracyQuestionStep('success');
    setTimeout(() => {
      handleCloseAccuracyModal();
    }, 2500);
  };

  useEffect(() => {
    const handleTranslationUpdate = () => {
      setTranslationNonce(n => n + 1);
    };
    window.addEventListener('translation-updated', handleTranslationUpdate);
    return () => {
      window.removeEventListener('translation-updated', handleTranslationUpdate);
    };
  }, []);

  React.useEffect(() => {
    trackAppOpen();

    // Check query string QR attribution and deep routing parameters
    try {
      const parsedLink = parseCampaignDeepLink(window.location.search);
      const {
        countryParam,
        countryId: parsedCountryId,
        upcomingCountryId,
        langParam,
        collectionParam,
        recIdParam,
        screenParam,
        isPreviewParam,
        selectorPreviewParam,
        misReviewParam,
        openingReviewParam,
        srcAttribution,
        proposalInquiryIdParam,
        partnerInviteParam,
        partnerInviteCountryId,
      } = parsedLink;

      if (isPreviewParam) {
        setIsPreviewMode(true);
      }

      if (srcAttribution) {
        trackQRScan(srcAttribution);
      }

      let resolvedCountry: CountryId = selectedCountryIdRef.current;
      if (partnerInviteParam && partnerInviteCountryId) {
        // Authorized pre-launch / LIVE Partner Portal invitation:
        // Lock country context in memory for Partner Portal ONLY (never writes STUDIO_DRAFT into visitor storage).
        resolvedCountry = partnerInviteCountryId;
        selectedCountryIdRef.current = partnerInviteCountryId;
        setSelectedCountryId(partnerInviteCountryId);
        setIsPartnerInviteSession(true);
      } else if (countryParam && parsedCountryId && !upcomingCountryId) {
        const requestedConfig = findCountryConfigStrict(parsedCountryId);
        const isPublicLive = Boolean(requestedConfig && requestedConfig.publicLaunchStatus === 'LIVE' && requestedConfig.isTestCountry !== true);
        if (requestedConfig && (isPublicLive || isPreviewParam || selectorPreviewParam)) {
          resolvedCountry = requestedConfig.id;
          selectedCountryIdRef.current = requestedConfig.id;
          setSelectedCountryId(requestedConfig.id);
        }
      }

      if (langParam) {
        hasCampaignLangOverrideRef.current = true;
        languageRef.current = langParam;
        setLanguageState(langParam);
      }

      if (partnerInviteParam && partnerInviteCountryId) {
        setOpeningAnimationPending(false);
        setDeepLinkedUpcomingCountryId(null);
        setCurrentScreen('partners');
        setShowOnboarding(false);
      } else if (upcomingCountryId) {
        // Future destinations (Turkey, Greece, Italy, Spain) are never bypassed via
        // direct links or ?preview=true; keep active destination and persisted storage untouched.
        setOpeningAnimationPending(false);
        setDeepLinkedUpcomingCountryId(upcomingCountryId);
        setCurrentScreen('country-selector');
        setShowOnboarding(false);
      } else if (proposalInquiryIdParam && getVisitorCredential(proposalInquiryIdParam)) {
        // Notification tap navigation: open My Planner and focus the relevant proposal
        // using the existing visitor token authentication flow without marking it as read.
        setOpeningAnimationPending(false);
        setCurrentScreen('plan');
        safeStorage.setItem('idemo_onboarded_v3', 'true');
        setShowOnboarding(false);
        setTimeout(() => {
          const targetEl = document.querySelector(`[data-inquiry-id="${proposalInquiryIdParam}"]`);
          if (targetEl && typeof (targetEl as HTMLElement).scrollIntoView === 'function') {
            (targetEl as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 350);
      } else if (selectorPreviewParam) {
        setOpeningAnimationPending(false);
        setIsPreviewMode(true);
        setCurrentScreen('country-selector');
        setShowOnboarding(false);
      } else if (countryParam && parsedCountryId && isPreviewParam && !screenParam && !recIdParam && !collectionParam) {
        setOpeningAnimationPending(false);
        setIsPreviewMode(true);
        setCurrentScreen(HIDE_COUNTRY_LANDING_CARDS ? 'home' : 'landing');
        setShowOnboarding(false);
      } else if (openingReviewParam) {
        setOpeningAnimationPending(false);
        setCurrentScreen('opening-review');
        safeStorage.setItem('idemo_onboarded_v3', 'true');
        setShowOnboarding(false);
      } else if (misReviewParam) {
        setOpeningAnimationPending(false);
        setIsPreviewMode(true);
        setCurrentScreen('mis-review');
        safeStorage.setItem('idemo_onboarded_v3', 'true');
        setShowOnboarding(false);
      } else if (collectionParam && !recIdParam) {
        setSelectedCollectionId(collectionParam);
        setCurrentScreen('collection');
        safeStorage.setItem('idemo_onboarded_v3', 'true');
        setShowOnboarding(false);
        window.history.replaceState(
          {
            screen: 'collection',
            collectionId: collectionParam,
            depth: 0,
          } as NavigationHistoryEntry,
          document.title,
          buildCanonicalCollectionPath({
            countryId: resolvedCountry,
            lang: langParam || languageRef.current,
            collectionSlugOrId: collectionParam,
            includePreview: isPreviewParam,
          })
        );
      } else if (screenParam) {
        const validScreens: AppScreen[] = ['country-selector', 'landing', 'home', 'explore', 'plan', 'partners', 'profile', 'studio', 'opening-review'];
        if (validScreens.includes(screenParam as AppScreen)) {
          setCurrentScreen(screenParam as AppScreen);
          safeStorage.setItem('idemo_onboarded_v3', 'true');
          setShowOnboarding(false);
        }
      }

      if (recIdParam && !upcomingCountryId) {
        const existingSessionRef = readSessionItineraryOriginRef();
        const matchingSessionRef =
          existingSessionRef &&
          existingSessionRef.recId === recIdParam &&
          existingSessionRef.countryId === resolvedCountry
            ? existingSessionRef
            : null;
        if (!matchingSessionRef) {
          setSessionItineraryOriginRef(null);
          clearSessionItineraryOriginRef();
        } else {
          setSessionItineraryOriginRef(matchingSessionRef);
        }
        setSelectedRecId(recIdParam);
        if (isPreviewParam) {
          setIsPreviewMode(true);
        }
        setCurrentScreen('details');
        safeStorage.setItem('idemo_onboarded_v3', 'true');
        setShowOnboarding(false);
        window.history.replaceState(
          {
            screen: 'details',
            countryId: resolvedCountry,
            recId: recIdParam,
            previousScreen: collectionParam ? 'collection' : 'home',
            collectionId: collectionParam || null,
            fromItinerary: Boolean(matchingSessionRef),
            itineraryBundleId: matchingSessionRef?.planBundleId || null,
            depth: 0,
          } as NavigationHistoryEntry,
          document.title,
          buildCanonicalRecommendationPath({
            countryId: resolvedCountry,
            lang: langParam || languageRef.current,
            recId: recIdParam,
            includePreview: isPreviewParam,
          })
        );
      }

      // Cleanse parameters only if there's tracking data without direct routes
      if (srcAttribution && !screenParam && !recIdParam && !collectionParam && !misReviewParam && !proposalInquiryIdParam) {
        const targetCleanUrl = window.location.pathname;
        window.history.replaceState({}, document.title, targetCleanUrl);
      }
    } catch (err) {
      logSystemError('Failed to parse query string campaign/deep links', 'URL_PARSER_ERROR');
    }
  }, []);

  // Verify existing Supabase Studio session on country-selector ONLY when preview mode is requested
  // (zero Supabase calls for regular public visitors; fails closed).
  React.useEffect(() => {
    const onSelector =
      currentScreen === 'country-selector' ||
      (HIDE_COUNTRY_LANDING_CARDS && currentScreen === 'landing');
    if (!onSelector || !isPreviewMode || isAdmin) return;
    if (!isSupabaseConfigured()) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    let cancelled = false;
    supabase.auth
      .getSession()
      .then(({ data: { session: sbSession } }) => {
        if (cancelled) return;
        const validatedRole = sbSession?.user
          ? parseAndValidateStudioRole(sbSession.user.app_metadata?.role)
          : null;
        if (validatedRole) {
          setHasAuthorizedStudioSession(true);
        }
      })
      .catch(() => {
        // Fail closed
      });
    return () => {
      cancelled = true;
    };
  }, [currentScreen, isPreviewMode, isAdmin]);

  React.useEffect(() => {
    const shouldLoadCollections =
      Boolean(selectedCollectionId) ||
      currentScreen === 'explore' ||
      currentScreen === 'collection';
    if (!shouldLoadCollections) return;
    let cancelled = false;
    setIsLoadingCollections(true);
    setHasAuthorizedStudioSession(false);
    setStudioPreviewScope({ isSuperAdmin: false, authorizedCountries: [] });

    const targetCountryCode = countryIdToIsoCode(selectedCountryId);
    setEditorialCollections((prev) =>
      prev.filter((c) => String(c.countryCode || '').trim().toUpperCase() === targetCountryCode)
    );

    const resolveStudioPreviewAuth = async (): Promise<{
      studioAuthed: boolean;
      isSuperAdmin: boolean;
      authorizedCountries: string[];
    }> => {
      if (!isSupabaseConfigured()) {
        return { studioAuthed: false, isSuperAdmin: false, authorizedCountries: [] };
      }
      const supabase = getSupabaseClient();
      if (!supabase) {
        return { studioAuthed: false, isSuperAdmin: false, authorizedCountries: [] };
      }
      try {
        const {
          data: { session: sbSession },
        } = await supabase.auth.getSession();
        const rawRole = sbSession?.user?.app_metadata?.role;
        const validatedRole = sbSession?.user ? parseAndValidateStudioRole(rawRole) : null;
        if (!validatedRole) {
          return { studioAuthed: false, isSuperAdmin: false, authorizedCountries: [] };
        }
        const isSuperAdmin = validatedRole === 'Super Admin';
        if (isSuperAdmin) {
          return {
            studioAuthed: true,
            isSuperAdmin: true,
            authorizedCountries: ['RS', 'ME', 'HR', 'HU'],
          };
        }
        const { data: scopeData, error: scopeError } = await supabase.rpc(
          'idemo_get_my_studio_country_scope'
        );
        if (scopeError || !scopeData) {
          return { studioAuthed: true, isSuperAdmin: false, authorizedCountries: [] };
        }
        const allowed = Array.isArray((scopeData as any).allowed_countries)
          ? (scopeData as any).allowed_countries
              .map((entry: any) => String(entry?.country_code || '').trim().toUpperCase())
              .filter(Boolean)
          : [];
        return {
          studioAuthed: true,
          isSuperAdmin: Boolean((scopeData as any).is_super_admin),
          authorizedCountries: allowed,
        };
      } catch {
        return { studioAuthed: false, isSuperAdmin: false, authorizedCountries: [] };
      }
    };

    resolveStudioPreviewAuth()
      .then(async (authScope) => {
        const allowUnpublishedLoad = canPreviewUnpublishedCollection({
          isDevBuild: Boolean(import.meta.env.DEV),
          isAdmin,
          hasAuthorizedStudioSession: authScope.studioAuthed,
          isSuperAdmin: authScope.isSuperAdmin,
          authorizedCountries: authScope.authorizedCountries,
          targetCountryCode,
          hasPreviewParam: isPreviewMode,
        });
        const res = await loadEditorialCollections({
          countryCode: targetCountryCode,
          includeUnpublished: allowUnpublishedLoad,
        });
        if (!cancelled) {
          setEditorialCollections(Array.isArray(res.data) ? res.data : []);
          setEditorialPillars(Array.isArray(res.pillars) ? res.pillars : []);
          setCollectionsIsLive(Boolean(res.isLive));
          setHasAuthorizedStudioSession(authScope.studioAuthed);
          setStudioPreviewScope({
            isSuperAdmin: authScope.isSuperAdmin,
            authorizedCountries: authScope.authorizedCountries,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHasAuthorizedStudioSession(false);
          setStudioPreviewScope({ isSuperAdmin: false, authorizedCountries: [] });
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingCollections(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCollectionId, selectedCountryId, currentScreen, isPreviewMode, isAdmin]);

  React.useEffect(() => {
    if (language) {
      trackLanguageSelection(language);
    }
  }, [language]);

  React.useEffect(() => {
    const updateDuration = () => {
      const elapsedMins = (Date.now() - appStartTimeRef.current) / 60000;
      trackSessionDuration(elapsedMins);
    };

    const trackingInterval = setInterval(updateDuration, 30000); // Update aggregate buckets every 30s

    const visibilityChecker = () => {
      if (document.visibilityState === 'hidden') {
        updateDuration();
      }
    };

    window.addEventListener('visibilitychange', visibilityChecker);
    return () => {
      clearInterval(trackingInterval);
      window.removeEventListener('visibilitychange', visibilityChecker);
    };
  }, []);

  React.useEffect(() => {
    if (!isAdmin) return;
    let absoluteLastActive = Date.now();
    const handleInactivityTouch = () => {
      absoluteLastActive = Date.now();
    };

    const actionEvents = ['mousemove', 'keypress', 'touchstart', 'click', 'scroll'];
    actionEvents.forEach(ev => window.addEventListener(ev, handleInactivityTouch));

    const checkLockStatusInterval = setInterval(() => {
      if (Date.now() - absoluteLastActive > 15 * 60 * 1000) { // 15 Minute absolute timeout
        setIsAdmin(false);
        logSystemError('Administrative session expired due to inactivity', 'SECURITY_LOCKOUT');
      }
    }, 10000); // Heartbeat validation every 10 seconds

    return () => {
      actionEvents.forEach(ev => window.removeEventListener(ev, handleInactivityTouch));
      clearInterval(checkLockStatusInterval);
    };
  }, [isAdmin]);

  const refreshActiveInquiryProposalsRef = React.useRef<() => Promise<void>>(() => Promise.resolve());

  React.useEffect(() => {
    // Synchronize proposal unread state with local event bus (strictly scoped to active country)
    const handleProposalStateChange = () => {
      const nextCount = getUnreadProposalsCount(selectedCountryIdRef.current);
      setUnreadPartnerProposalsCount(nextCount);
      setHasUnreadPartnerProposal(nextCount > 0);
    };

    const handlePushNotificationOpen = (event: Event) => {
      const detail = (event as CustomEvent)?.detail;
      const targetInquiryId = detail?.inquiry_id || detail?.proposal_inquiry_id;
      if (targetInquiryId && getVisitorCredential(targetInquiryId)) {
        setCurrentScreen('plan');
        safeStorage.setItem('idemo_onboarded_v3', 'true');
        setShowOnboarding(false);
        refreshActiveInquiryProposalsRef.current?.();
        setTimeout(() => {
          const targetEl = document.querySelector(`[data-inquiry-id="${targetInquiryId}"]`);
          if (targetEl && typeof (targetEl as HTMLElement).scrollIntoView === 'function') {
            (targetEl as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 350);
      }
    };

    window.addEventListener('idemo_proposal_state_change', handleProposalStateChange);
    window.addEventListener('idemo_push_notification_open', handlePushNotificationOpen);

    let pollTimeoutId: ReturnType<typeof setTimeout> | null = null;
    const lastBackgroundStatusCheckByInquiry: Record<string, number> = {};
    const BACKGROUND_STATUS_MIN_INTERVAL_MS = 240_000; // 4m spacing stays strictly within 4/15m STATUS budget
    const INITIAL_STATUS_GRACE_MS = 20_000;

    // Background proposal status refresh for active inquiries (runs outside PlanCard)
    const refreshActiveInquiryProposals = async () => {
      try {
        const allInquiries = getAllInquiriesV2();
        let stateChanged = false;

        for (const inq of allInquiries) {
          const serverId = inq.server_inquiry_id || inq.local_queue_id;
          if (!serverId) continue;

          const cred = getVisitorCredential(serverId);
          if (
            !cred ||
            inq.status === 'failed' ||
            inq.status === 'draft' ||
            inq.confirmed_arrangement ||
            (inq as any).status === 'Arrangement Confirmed'
          ) {
            continue;
          }

          const alreadyUnavailable = isPartnerUnavailabilityOutcome({
            localStatus: inq.status,
            serverStatus: inq.server_status,
            visitorStatusLabel: inq.visitor_status_label,
            routingReason: inq.routing_reason,
            candidatesCount: inq.candidates_count,
            availableServiceLanguages: inq.available_service_languages,
            hasActiveProposal: Boolean(inq.cached_proposal),
            isConfirmed: Boolean(inq.confirmed_arrangement),
          });
          if (alreadyUnavailable) {
            continue;
          }

          const isPendingActive = (inq.status === 'submitted' || inq.status === 'submitting') && !inq.cached_proposal && !inq.confirmed_arrangement;

          try {
            const pollStartedAt = Date.now();
            const result = await executeCoordinatedVisitorRequest(
              serverId,
              'background',
              'PROPOSAL',
              () => fetchActiveProposal(serverId),
              isPendingActive
            );

            if (result.executed && result.success && result.data) {
              const proposalRes = result.data;
              const freshInquiry = getAllInquiriesV2().find(
                (i) => i.server_inquiry_id === serverId || i.local_queue_id === serverId
              );
              const freshStatusLower = String(
                freshInquiry?.server_status || freshInquiry?.status || ''
              ).toLowerCase();
              const existingCache = freshInquiry?.cached_proposal || null;
              const isStalePoll =
                !freshInquiry ||
                Boolean(freshInquiry.confirmed_arrangement) ||
                freshStatusLower === 'confirmed' ||
                freshStatusLower === 'canceled' ||
                Boolean(existingCache && existingCache.cached_at > pollStartedAt);

              if (!isStalePoll) {
                const nextMatchId =
                  typeof proposalRes.match_id === 'string' ? proposalRes.match_id.trim() : '';
                const nextResponseId =
                  typeof proposalRes.response_id === 'string' ? proposalRes.response_id.trim() : '';

                if (
                  proposalRes.success === true &&
                  proposalRes.proposal_found === true &&
                  nextMatchId.length > 0 &&
                  nextResponseId.length > 0
                ) {
                  const isSameIdentity = Boolean(
                    existingCache &&
                      typeof existingCache.match_id === 'string' &&
                      existingCache.match_id.trim().length > 0 &&
                      typeof existingCache.response_id === 'string' &&
                      existingCache.response_id.trim().length > 0 &&
                      existingCache.match_id.trim() === nextMatchId &&
                      existingCache.response_id.trim() === nextResponseId
                  );
                  const incomingProp = proposalRes as Record<string, any>;
                  const applied = updateInquiryCachedProposalV2(
                    serverId,
                    {
                      schema_version: 1,
                      match_id: nextMatchId,
                      response_id: nextResponseId,
                      response_type: proposalRes.response_type || 'accept_as_requested',
                      message:
                        proposalRes.message !== undefined
                          ? proposalRes.message
                          : isSameIdentity
                            ? existingCache?.message || ''
                            : '',
                      proposed_start_at:
                        'proposed_start_at' in incomingProp && incomingProp.proposed_start_at !== undefined
                          ? incomingProp.proposed_start_at
                          : isSameIdentity
                            ? existingCache?.proposed_start_at ?? null
                            : null,
                      proposed_end_at:
                        'proposed_end_at' in incomingProp && incomingProp.proposed_end_at !== undefined
                          ? incomingProp.proposed_end_at
                          : isSameIdentity
                            ? existingCache?.proposed_end_at ?? null
                            : null,
                      visitor_read_at:
                        'visitor_read_at' in incomingProp && incomingProp.visitor_read_at !== undefined
                          ? incomingProp.visitor_read_at
                          : isSameIdentity
                            ? existingCache?.visitor_read_at ?? null
                            : null,
                      partner_name:
                        'partner_name' in incomingProp && incomingProp.partner_name !== undefined
                          ? incomingProp.partner_name
                          : isSameIdentity
                            ? existingCache?.partner_name
                            : undefined,
                      partner_code:
                        'partner_code' in incomingProp && incomingProp.partner_code !== undefined
                          ? incomingProp.partner_code
                          : isSameIdentity
                            ? existingCache?.partner_code
                            : undefined,
                      partner_category:
                        'partner_category' in incomingProp && incomingProp.partner_category !== undefined
                          ? incomingProp.partner_category
                          : isSameIdentity
                            ? existingCache?.partner_category
                            : undefined,
                      partner_photo_url:
                        'partner_photo_url' in incomingProp && incomingProp.partner_photo_url !== undefined
                          ? incomingProp.partner_photo_url
                          : isSameIdentity
                            ? existingCache?.partner_photo_url
                            : undefined,
                      partner_intro:
                        'partner_intro' in incomingProp && incomingProp.partner_intro !== undefined
                          ? incomingProp.partner_intro
                          : isSameIdentity
                            ? existingCache?.partner_intro
                            : undefined,
                      partner_languages:
                        'partner_languages' in incomingProp && incomingProp.partner_languages !== undefined
                          ? incomingProp.partner_languages
                          : isSameIdentity
                            ? existingCache?.partner_languages
                            : undefined,
                      contact_phone:
                        'contact_phone' in incomingProp && incomingProp.contact_phone !== undefined
                          ? incomingProp.contact_phone
                          : isSameIdentity
                            ? existingCache?.contact_phone
                            : undefined,
                      contact_email:
                        'contact_email' in incomingProp && incomingProp.contact_email !== undefined
                          ? incomingProp.contact_email
                          : isSameIdentity
                            ? existingCache?.contact_email
                            : undefined,
                      cached_at: Date.now(),
                    },
                    { expectedStartedAt: pollStartedAt }
                  );
                  if (applied) {
                    if (proposalRes.visitor_read_at) {
                      markProposalAsSeen(serverId, `${nextMatchId}_${nextResponseId}`);
                    }
                    updateInquiryServerStatusV2(serverId, 'Waiting for confirmation', 'awaiting_visitor');
                    stateChanged = true;
                  }
                } else if (proposalRes.success === true && proposalRes.proposal_found === false) {
                  const isDevLocalFixtureProposal = Boolean(
                    (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV &&
                      existingCache &&
                      (String(existingCache.match_id || '').trim().startsWith('local_match_') ||
                        String(existingCache.match_id || '').trim().startsWith('dev_fixture_')) &&
                      !getVisitorCredential(serverId)
                  );
                  if (existingCache && !isDevLocalFixtureProposal) {
                    if (clearCachedProposalV2(serverId, { expectedStartedAt: pollStartedAt })) {
                      stateChanged = true;
                    }
                  }

                  // Delayed partner unavailability detection:
                  // When no active proposal exists, check authoritative inquiry status at most once
                  // every 4 minutes so all-declined / SLA-expired / watchdog-exhausted transitions
                  // surface cleanly with the universal unavailability notice and Red Dot.
                  if (!isDevLocalFixtureProposal && isPendingActive) {
                    const now = Date.now();
                    const createdAtMs = Date.parse(inq.created_at || '');
                    const pastInitialGrace =
                      Number.isNaN(createdAtMs) || now - createdAtMs >= INITIAL_STATUS_GRACE_MS;
                    const lastCheckedAt = lastBackgroundStatusCheckByInquiry[serverId] || 0;
                    if (pastInitialGrace && now - lastCheckedAt >= BACKGROUND_STATUS_MIN_INTERVAL_MS) {
                    const statusResult = await executeCoordinatedVisitorRequest(
                      serverId,
                      'background',
                      'STATUS',
                      () => fetchInquiryStatus(serverId),
                      true
                    );
                    if (statusResult.executed) {
                      lastBackgroundStatusCheckByInquiry[serverId] = Date.now();
                      if (
                        statusResult.success &&
                        statusResult.data?.success &&
                        statusResult.data.status
                      ) {
                        const normalizedServerStatus = String(statusResult.data.status).toLowerCase();
                        if (
                          normalizedServerStatus === 'needs_assistance' ||
                          normalizedServerStatus === 'closed'
                        ) {
                          updateInquiryServerStatusV2(
                            serverId,
                            statusResult.data.visitor_status_label,
                            normalizedServerStatus
                          );
                          stateChanged = true;
                        }
                      }
                    }
                  }
                }
              }
              }
            }
          } catch (e) {
            // Background sync resilience
          }
        }

        if (stateChanged) {
          const nextCount = getUnreadProposalsCount(selectedCountryIdRef.current);
          setUnreadPartnerProposalsCount(nextCount);
          setHasUnreadPartnerProposal(nextCount > 0);
          window.dispatchEvent(new Event('idemo_proposal_state_change'));
        }

        // Also refresh partner opportunities if an active partner session exists
        refreshPartnerOpportunitiesBackground().catch(() => {});
      } catch (e) {
        // Ignore background error
      }
    };

    refreshActiveInquiryProposalsRef.current = refreshActiveInquiryProposals;

    const scheduleNextPoll = () => {
      if (pollTimeoutId) clearTimeout(pollTimeoutId);
      const allInquiries = getAllInquiriesV2();
      const activePendingCount = allInquiries.filter(
        (inq) =>
          (inq.status === 'submitted' || inq.status === 'submitting') &&
          !inq.cached_proposal &&
          !inq.confirmed_arrangement &&
          !isPartnerUnavailabilityOutcome({
            localStatus: inq.status,
            serverStatus: inq.server_status,
            visitorStatusLabel: inq.visitor_status_label,
            routingReason: inq.routing_reason,
            candidatesCount: inq.candidates_count,
            availableServiceLanguages: inq.available_service_languages,
            hasActiveProposal: Boolean(inq.cached_proposal),
            isConfirmed: Boolean(inq.confirmed_arrangement),
          })
      ).length;
      const trackedPollableCount = allInquiries.filter(
        (inq) =>
          Boolean(inq.server_inquiry_id || inq.local_queue_id) &&
          inq.status !== 'failed' &&
          inq.status !== 'draft' &&
          !inq.confirmed_arrangement
      ).length;
      // Adaptive interval bounded well below visitor_resolution's 60 req/min IP limit
      // (scales by pollable inquiry count so aggregate traffic stays <= 15 req/min).
      const nextDelay = activePendingCount > 0
        ? Math.max(15000, trackedPollableCount * 4000)
        : Math.max(45000, trackedPollableCount * 4000);
      pollTimeoutId = setTimeout(async () => {
        await refreshActiveInquiryProposals();
        scheduleNextPoll();
      }, nextDelay);
    };

    refreshActiveInquiryProposals().then(() => {
      scheduleNextPoll();
    });

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshActiveInquiryProposals().then(() => {
          scheduleNextPoll();
        });
        const activeCountry = selectedCountryIdRef.current;
        const nextCount = getUnreadProposalsCount(activeCountry);
        setUnreadPartnerProposalsCount(nextCount);
        setHasUnreadPartnerProposal(nextCount > 0);
        setHasPartnerUnseenBadge(checkAnyPartnerUnseenBadge(activeCountry));
        // 3C-B6: Trigger scoped Whiteboard refresh on foreground return (no new polling timer;
        // existing effect gates on LIVE country + stored refs)
        setWhiteboardRefreshTick((n) => n + 1);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('idemo_proposal_state_change', handleProposalStateChange);
      window.removeEventListener('idemo_push_notification_open', handlePushNotificationOpen);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (pollTimeoutId) clearTimeout(pollTimeoutId);
    };
  }, []);

  // Immediate refresh whenever visitor opens My Planner screen or Partners screen
  React.useEffect(() => {
    if (currentScreen === 'plan') {
      refreshActiveInquiryProposalsRef.current?.();
      // 3C-B6: Refresh scoped Whiteboard unread replies when opening My Planner
      setWhiteboardRefreshTick((n) => n + 1);
    } else if (currentScreen === 'partners') {
      refreshPartnerOpportunitiesBackground().catch(() => {});
    }
  }, [currentScreen]);

  // Synchronize OS App Icon Badge and in-app partner unread state
  React.useEffect(() => {
    const handlePartnerBadgeChange = () => {
      setHasPartnerUnseenBadge(checkAnyPartnerUnseenBadge(selectedCountryIdRef.current));
    };

    window.addEventListener('idemo_partner_badge_change', handlePartnerBadgeChange);
    return () => {
      window.removeEventListener('idemo_partner_badge_change', handlePartnerBadgeChange);
    };
  }, []);

  // OS App Icon Badge synchronization runs below once Private Escapes visitor inquiries are initialized.

  const [lowSignalMode, setLowSignalMode] = useState<boolean>(() => {
    try {
      const saved = safeStorage.getItem('idemo_low_signal');
      if (saved !== null) return JSON.parse(saved);
      // Default to false to ensure a premium visual experience without false-positives
      // caused by sandboxed iframe navigator.onLine reporting false
      return false;
    } catch {
      return false;
    }
  });

  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [networkToast, setNetworkToast] = useState<'online' | 'offline' | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const setToastMessage = useCallback((msg: string) => {
    setActionToast(msg);
  }, []);

  useEffect(() => {
    if (actionToast) {
      const timer = setTimeout(() => setActionToast(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [actionToast]);

  const [pendingExternalLink, setPendingExternalLink] = useState<string | null>(null);
  const [pendingExternalLinkLabel, setPendingExternalLinkLabel] = useState<string | null>(null);
  const [externalLinkLaunched, setExternalLinkLaunched] = useState<boolean>(false);
  pendingExternalLinkRef.current = pendingExternalLink;

  const handleOpenPendingExternalLink = useCallback((url: string, label?: string) => {
    setPendingExternalLink(url);
    setPendingExternalLinkLabel(label || null);
    setExternalLinkLaunched(false);
    if (!isPoppingStateRef.current) {
      const currentDepth = typeof window.history.state?.depth === 'number' ? window.history.state.depth : 0;
      window.history.pushState({
        screen: currentScreenRef.current,
        recId: selectedRecIdRef.current,
        modal: 'externalLink',
        depth: currentDepth + 1
      } as NavigationHistoryEntry, document.title);
    }
  }, []);

  const handleClosePendingExternalLink = useCallback(() => {
    pendingExternalLinkRef.current = null;
    setPendingExternalLink(null);
    setPendingExternalLinkLabel(null);
    setExternalLinkLaunched(false);
    if (window.history.state?.modal === 'externalLink') {
      try {
        const prevDepth = typeof window.history.state?.depth === 'number' ? Math.max(0, window.history.state.depth - 1) : 0;
        window.history.replaceState({
          screen: currentScreenRef.current,
          recId: selectedRecIdRef.current,
          depth: prevDepth
        } as NavigationHistoryEntry, document.title);
      } catch {}
    }
  }, []);

  // Register unified app-level WEB handoff handler so every external website link preserves Return-to-IDEMO
  useEffect(() => {
    registerWebHandoffHandler(handleOpenPendingExternalLink);
    return () => {
      unregisterWebHandoffHandler(handleOpenPendingExternalLink);
    };
  }, [handleOpenPendingExternalLink]);

  // Detect return to IDEMO tab/app after opening an external link
  useEffect(() => {
    if (!externalLinkLaunched || !pendingExternalLink) return;
    const handleReturnToIdemo = () => {
      if (document.visibilityState === 'visible') {
        const msg =
          language === 'sr' ? 'Dobro došli nazad u IDEMO' :
          language === 'es' ? 'De vuelta en IDEMO' :
          language === 'de' ? 'Zurück bei IDEMO' :
          language === 'ru' ? 'С возвращением в IDEMO' :
          language === 'zh' ? '欢迎回到 IDEMO' :
          'Welcome back to IDEMO';
        setToastMessage(msg);
      }
    };
    document.addEventListener('visibilitychange', handleReturnToIdemo);
    window.addEventListener('focus', handleReturnToIdemo);
    return () => {
      document.removeEventListener('visibilitychange', handleReturnToIdemo);
      window.removeEventListener('focus', handleReturnToIdemo);
    };
  }, [externalLinkLaunched, pendingExternalLink, language]);

  useEffect(() => {
    if (networkToast) {
      const timer = setTimeout(() => setNetworkToast(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [networkToast]);

  const toggleLowSignalMode = () => {
    setLowSignalMode(prev => {
      const next = !prev;
      try {
        safeStorage.setItem('idemo_low_signal', JSON.stringify(next));
      } catch (e) {
        console.warn(e);
      }
      return next;
    });
  };

  const handlePurgeMemories = () => {
    const emptyFavorites = new Set<string>();
    likedIdsRef.current = emptyFavorites;
    setLikedIds(emptyFavorites);
    setScheduledItems([]);
    setActiveJourneyOrigin(null);
    setSessionItineraryOriginRef(null);
    clearSessionItineraryOriginRef();
    setRatings({});
    setImplicitTastes({});
    setBudget(100);
    setTime(24);
    setDays('All');
    setCustomOrbit(null);
    setHasRecalibratedInSession(false);
    resetCountryProposalSnapshot();
    try {
      const h = new Date().getHours();
      setTimeOfDay((h >= 9 && h < 18) ? 'Working hours' : 'Evening');
    } catch {
      setTimeOfDay('All');
    }
    setSelectedCats([]);

    try {
      safeStorage.getAllKeys().forEach(key => {
        if (key.startsWith('tr_') || key.startsWith('idemo_') || key.startsWith('serbiabre_')) {
          safeStorage.removeItem(key);
        }
      });
    } catch (e) {
      console.warn("Could not clear storage:", e);
    }
  };

  const restoreCompanionOriginFocus = useCallback(() => {
    const returnEl = companionOriginElRef.current;
    companionOriginElRef.current = null;
    if (returnEl && typeof returnEl.focus === 'function') {
      window.requestAnimationFrame(() => {
        if (returnEl.isConnected) {
          try {
            returnEl.focus({ preventScroll: true });
          } catch {
            returnEl.focus();
          }
        }
      });
    }
  }, []);

  const handleCloseCompanion = useCallback(
    (fromPopState = false) => {
      onboardingBackHandlerRef.current = null;
      setShowOnboarding(false);
      setCompanionAutoTargetPage(null);
      setCompanionContextId(null);

      if (companionHistoryPushedRef.current) {
        companionHistoryPushedRef.current = false;
        if (!fromPopState && typeof window !== 'undefined' && window.history?.state?.__idemoCompanionOpen) {
          suppressNextCompanionPopRef.current = true;
          try {
            window.history.back();
          } catch {
            suppressNextCompanionPopRef.current = false;
          }
        }
      }

      restoreCompanionOriginFocus();
    },
    [restoreCompanionOriginFocus]
  );

  const openCompanion = useCallback(
    (options?: {
      contextId?: CompanionHelpContextId;
      originEl?: HTMLElement | null;
      mode?: CompanionPresentationMode;
    }) => {
      const ctxId = options?.contextId ?? null;
      const targetPage = ctxId
        ? COMPANION_HELP_CONTEXT_MAP[ctxId]?.pageId ?? null
        : null;
      const nextMode: CompanionPresentationMode =
        options?.mode ?? (ctxId ? 'quick-help' : 'full-handbook');

      let derivedReturn: CompanionReturnDestination = 'previous';
      if (currentScreen === 'plan') {
        derivedReturn = 'planner';
      } else if (currentScreen === 'explore' || currentScreen === 'collection') {
        derivedReturn = 'explore';
      } else if (currentScreen === 'details') {
        derivedReturn = 'recommendations';
      } else if (currentScreen === 'home') {
        derivedReturn = 'home';
      } else if (currentScreen === 'profile') {
        derivedReturn = 'profile';
      } else if (ctxId) {
        derivedReturn = COMPANION_HELP_CONTEXT_MAP[ctxId]?.defaultReturnDestination ?? 'previous';
      }

      companionOriginElRef.current = options?.originEl ?? null;
      setCompanionContextId(ctxId);
      setCompanionAutoTargetPage(targetPage);
      setCompanionMode(nextMode);
      setCompanionReturnDest(derivedReturn);
      setCompanionOpeningNonce((n) => n + 1);
      setShowOnboarding(true);

      onboardingBackHandlerRef.current = () => {
        handleCloseCompanion(true);
        return true;
      };

      if (
        !companionHistoryPushedRef.current &&
        typeof window !== 'undefined' &&
        window.history?.pushState
      ) {
        try {
          window.history.pushState(
            { ...(window.history.state || {}), __idemoCompanionOpen: true },
            ''
          );
          companionHistoryPushedRef.current = true;
        } catch {
          companionHistoryPushedRef.current = false;
        }
      }
    },
    [currentScreen, handleCloseCompanion]
  );

  const handleOpenAllTopicsFromQuickHelp = useCallback((ctxId: CompanionHelpContextId) => {
    const targetPage = COMPANION_HELP_CONTEXT_MAP[ctxId]?.pageId ?? 'page_01';
    setCompanionContextId(ctxId);
    setCompanionAutoTargetPage(targetPage);
    setCompanionMode('full-handbook');
    setCompanionOpeningNonce((n) => n + 1);
  }, []);

  const handleResetOnboarding = () => {
    try {
      safeStorage.removeItem('idemo_app_open_count_v1');
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem('idemo_session_app_open_count');
        window.sessionStorage.removeItem('idemo_session_onboarding_dismissed');
      }
      safeStorage.removeItem('idemo_onboarded_v3');
      safeStorage.removeItem('idemo_discovery_dismissed_v1');
    } catch (e) {}
    openCompanion();
  };

  const handleOpenIntroCards = () => {
    openCompanion();
  };

  React.useEffect(() => {
    const handleOffline = () => {
      setLowSignalMode(true);
      setIsOnline(false);
      setNetworkToast('offline');
    };
    const handleOnline = () => {
      setIsOnline(true);
      setNetworkToast('online');
      const conn = (navigator as any).connection;
      if (conn && (conn.saveData || ['slow-2g', '2g', '3g'].includes(conn.effectiveType))) {
        setLowSignalMode(true);
      } else {
        setLowSignalMode(false);
      }
      // Safe background refresh when connectivity returns; never wipe last working local data or saved plans on failure
      loadRecommendations()
        .then((res) => {
          if (res.isLive && res.data && res.data.length > 0) {
            setLiveRecommendations(res.data);
          }
        })
        .catch(() => { /* Keep existing working local data intact */ });
    };

    // Centralized global interceptor for external link routing across IDEMO
    const handleGlobalClick = (e: MouseEvent) => {
      let target = e.target as HTMLElement | null;
      while (target && target !== document.body) {
        if (target.tagName === 'A') {
          if (target.getAttribute('data-idemo-direct-outbound') === 'true') {
            return;
          }
          const href = target.getAttribute('href');
          if (href) {
            if ((href.startsWith('http://') || href.startsWith('https://')) && !href.includes(window.location.host)) {
              e.preventDefault();
              e.stopPropagation();
              handleOpenPendingExternalLink(href, target.textContent?.trim() || undefined);
              return;
            } else if (href.startsWith('tel:') || href.startsWith('sms:') || href.startsWith('mailto:') || href.startsWith('maps:') || href.startsWith('viber:')) {
              e.preventDefault();
              e.stopPropagation();
              routeOutboundAction({ url: href, type: 'EXTERNAL_INTENT', fallbackData: { copyText: href }, onToast: setToastMessage });
              return;
            }
          }
        }
        target = target.parentElement;
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('offline', handleOffline);
      window.addEventListener('online', handleOnline);
      window.addEventListener('click', handleGlobalClick as any, { capture: true });

      const conn = (navigator as any).connection;
      if (conn) {
        const handleConnChange = () => {
          if (conn.saveData || ['slow-2g', '2g', '3g'].includes(conn.effectiveType)) {
            setLowSignalMode(true);
          }
        };
        conn.addEventListener('change', handleConnChange);
        return () => {
          window.removeEventListener('offline', handleOffline);
          window.removeEventListener('online', handleOnline);
          window.removeEventListener('click', handleGlobalClick as any, { capture: true });
          conn.removeEventListener('change', handleConnChange);
        };
      }
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('offline', handleOffline);
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('click', handleGlobalClick as any, { capture: true });
      }
    };
  }, []);

  const parsedDates = React.useMemo(() => {
    return selectScheduledItemsForCountry(
      scheduledItems as ScheduledJourneyItem[],
      selectedCountryId,
      allRecommendations
    )
      .map((item: any) => item.scheduledDate)
      .filter((d: any) => !!d)
      .map((dStr: string) => {
        const parts = dStr.split('-');
        return {
          year: parseInt(parts[0], 10),
          month: parseInt(parts[1], 10),
          day: parseInt(parts[2], 10)
        };
      });
  }, [scheduledItems, selectedCountryId, allRecommendations]);

  const sortedMonths = React.useMemo(() => {
    const monthsMap: Record<string, { year: number, month: number, days: number[] }> = {};
    parsedDates.forEach((p: any) => {
      const key = `${p.year}-${p.month}`;
      if (!monthsMap[key]) {
        monthsMap[key] = { year: p.year, month: p.month, days: [] };
      }
      if (!monthsMap[key].days.includes(p.day)) {
        monthsMap[key].days.push(p.day);
      }
    });
    
    const list = Object.values(monthsMap).sort((a, b) => {
      if (a.year !== b.year) return a.year - b.year;
      return a.month - b.month;
    });

    if (list.length === 0) {
      return [{ year: 2027, month: 5, days: [] }];
    }
    return list;
  }, [parsedDates]);

  // Lifted Profile Preferences
  const [budget, setBudget] = useState<number>(() => {
    try {
      const saved = safeStorage.getItem('idemo_custom_orbit_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.budget === 'number') return parsed.budget;
      }
    } catch (e) { console.warn(e); }
    return 100;
  });
  const [time, setTime] = useState<number>(() => {
    try {
      const saved = safeStorage.getItem('idemo_custom_orbit_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.time === 'number') return parsed.time;
      }
    } catch (e) { console.warn(e); }
    return 24;
  });
  const [days, setDays] = useState('All');
  const [customOrbit, setCustomOrbit] = useState<{ orbitX: number; orbitY: number } | null>(() => {
    try {
      const saved = safeStorage.getItem('idemo_custom_orbit_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.isCustom === 'boolean') {
          if (parsed.isCustom && typeof parsed.orbitX === 'number' && typeof parsed.orbitY === 'number') {
            return { orbitX: parsed.orbitX, orbitY: parsed.orbitY };
          }
          return null;
        }
        // Legacy record compatibility (missing isCustom field):
        const isUntouchedDefault =
          parsed.orbitX === 0.5 &&
          parsed.orbitY === 0.5 &&
          (parsed.budget === undefined || parsed.budget === 100) &&
          (parsed.time === undefined || parsed.time === 24);
        if (isUntouchedDefault) {
          return null;
        }
        if (typeof parsed.orbitX === 'number' && typeof parsed.orbitY === 'number') {
          return { orbitX: parsed.orbitX, orbitY: parsed.orbitY };
        }
      }
    } catch (e) { console.warn(e); }
    return null;
  });
  const [hasRecalibratedInSession, setHasRecalibratedInSession] = useState<boolean>(false);
  const [timeOfDay, setTimeOfDay] = useState(() => {
    try {
      const h = new Date().getHours();
      return (h >= 9 && h < 18) ? 'Working hours' : 'Evening';
    } catch {
      return 'All';
    }
  });
  const [selectedCats, setSelectedCats] = useState<Category[]>(() => {
    try {
      const saved = safeStorage.getItem('idemo_selected_cats_v1');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {}
    return [];
  });

  useEffect(() => {
    try {
      safeStorage.setItem('idemo_selected_cats_v1', JSON.stringify(selectedCats));
    } catch (e) {}
  }, [selectedCats]);

  // Contextual Intelligence States (Dynamic Local Engine)
  const [currentWeather, setCurrentWeather] = useState<'Sunny' | 'Rainy' | 'Snowy' | 'Cloudy'>('Sunny');
  const weatherManuallyOverriddenRef = useRef<boolean>(false);
  const handleManualWeatherChange = useCallback((weather: 'Sunny' | 'Rainy' | 'Snowy' | 'Cloudy') => {
    weatherManuallyOverriddenRef.current = true;
    setCurrentWeather(weather);
  }, []);

  // Quietly auto-sync regional weather via keyless Open-Meteo (respects lowSignalMode & manual override)
  useEffect(() => {
    if (lowSignalMode || deferStartupBackgroundWork) return;
    let active = true;

    const syncRegionalWeather = () => {
      if (weatherManuallyOverriddenRef.current) return;
      const origin = locationService.getActiveOrigin().coords;
      fetchWeatherForecast(origin.lat, origin.lng, { lowSignalMode }).then((bundle) => {
        if (!active || !bundle || weatherManuallyOverriddenRef.current) return;
        const mapped = mapWmoCodeToWeatherCategory(bundle.current.weatherCode);
        setCurrentWeather(mapped);
      });
    };

    syncRegionalWeather();
    const unsub = locationService.subscribe(syncRegionalWeather);
    return () => {
      active = false;
      unsub();
    };
  }, [lowSignalMode, deferStartupBackgroundWork]);
  const [currentDayOfWeek, setCurrentDayOfWeek] = useState<'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday'>(() => {
    try {
      const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
      return daysOfWeek[new Date().getDay()] || 'Tuesday';
    } catch {
      return 'Tuesday';
    }
  });
  const [currentTimeMinutes, setCurrentTimeMinutes] = useState<number>(() => {
    try {
      const d = new Date();
      return d.getHours() * 60 + d.getMinutes();
    } catch {
      return 600; // 10:00 AM default
    }
  });
  const [proximityReference, setProximityReference] = useState<'expo' | 'hotel' | 'zemun' | 'none'>('none');
  const [maxWalkingDistanceKm, setMaxWalkingDistanceKm] = useState<number>(0);
  const [showEverything, setShowEverything] = useState<boolean>(false);
  const [openQuickPlansSignal, setOpenQuickPlansSignal] = useState<number>(0);
  const [medicalRecoveryAnchor, setMedicalRecoveryAnchor] = useState<MedicalRecoveryAnchor | null>(null);
  const [activeJourneyOrigin, setActiveJourneyOrigin] = useState<JourneyOriginContext | null>(null);
  const [sessionItineraryOriginRef, setSessionItineraryOriginRef] = useState<SessionItineraryOriginRef | null>(() =>
    readSessionItineraryOriginRef()
  );
  const prevJourneyCountryRef = useRef<CountryId>(selectedCountryId);

  // Strict country isolation: clear transient & mismatched session journey origin whenever the destination country changes
  useEffect(() => {
    if (prevJourneyCountryRef.current !== selectedCountryId) {
      prevJourneyCountryRef.current = selectedCountryId;
      setActiveJourneyOrigin(null);
      const existingRef = readSessionItineraryOriginRef();
      if (!existingRef || existingRef.countryId !== selectedCountryId) {
        setSessionItineraryOriginRef(null);
        clearSessionItineraryOriginRef();
      }
    }
  }, [selectedCountryId]);

  const [ratings, setRatings] = useState<Record<string, { vibe: 'like' | 'intrigue' | 'dislike', tags: string[] }>>(() => {
    try {
      const saved = safeStorage.getItem('idemo_ratings');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const saveRating = (recId: string, vibe: 'like' | 'intrigue' | 'dislike', tags: string[] = []) => {
    const newRatings = { ...ratings };
    if (ratings[recId]?.vibe === vibe && tags.length === 0) {
      delete newRatings[recId];
    } else {
      newRatings[recId] = { vibe, tags };
    }
    setRatings(newRatings);
    try {
      safeStorage.setItem('idemo_ratings', JSON.stringify(newRatings));
    } catch (e) {
      console.warn('Could not save rating locally:', e);
    }
  };

  // On-Device Silent Taste Profile: Category Views & Clicks Tracking
  const [implicitTastes, setImplicitTastes] = useState<Record<string, number>>(() => {
    try {
      const saved = safeStorage.getItem('idemo_taste_profile');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const trackImplicitInterest = (recId: string, category: string) => {
    setImplicitTastes(prev => {
      const updated = { ...prev };
      
      const recKey = `rec_${recId}`;
      updated[recKey] = (updated[recKey] || 0) + 1;

      const cats = typeof category === 'string'
        ? category.split(',').map(s => s.trim())
        : [category];

      for (const cat of cats) {
        const catKey = `cat_${cat}`;
        updated[catKey] = (updated[catKey] || 0) + 1;
      }

      try {
        safeStorage.setItem('idemo_taste_profile', JSON.stringify(updated));
      } catch (e) {
        console.warn('Could not save taste profile locally:', e);
      }
      return updated;
    });
  };

  const [lpeProfile, setLpeProfile] = useState(() => getPreferenceProfile());

  useEffect(() => {
    setLpeProfile(getPreferenceProfile());
  }, [currentScreen]);

  const recordFavoriteSignal = (rec: Recommendation, isSaved: boolean) => {
    trackFavoriteSignal(rec, isSaved);
    setLpeProfile(getPreferenceProfile());
  };

  const recordCategoryViewSignal = (category: string) => {
    trackCategoryViewSignal(category);
    setLpeProfile(getPreferenceProfile());
  };

  const recordQRScanSignal = (rec: Recommendation) => {
    trackQRScanSignal(rec);
    setLpeProfile(getPreferenceProfile());
  };

  const recordMapOpenSignal = (rec: Recommendation) => {
    trackMapOpenSignal(rec);
    setLpeProfile(getPreferenceProfile());
  };

  const recordCalendarExportSignal = (rec: Recommendation) => {
    trackCalendarExportSignal(rec);
    setLpeProfile(getPreferenceProfile());
  };

  const recordViewDetailsSignal = (rec: Recommendation) => {
    trackViewDetailsSignal(rec);
    setLpeProfile(getPreferenceProfile());
  };

  const handleSelectRec = useCallback((id: string, journeyOrigin?: JourneyOriginContext | null) => {
    const fromScreen = currentScreenRef.current === 'details' ? previewPreviousScreenRef.current : currentScreenRef.current;
    setPreviewPreviousScreen(fromScreen);
    const activeCountry = selectedCountryIdRef.current;
    const rec =
      allRecommendations.find(
        r => (r.id === id || r.dbId === id) && isScheduledItemInCountry(r, activeCountry)
      ) || allRecommendations.find(r => r.id === id || r.dbId === id);
    const canonicalRecId = String(rec?.id || id).trim();

    const canPersistSessionRef = Boolean(
      journeyOrigin &&
      journeyOrigin.countryId === activeCountry &&
      canPersistSessionItineraryOriginRef(journeyOrigin)
    );

    if (journeyOrigin && journeyOrigin.countryId === activeCountry) {
      setActiveJourneyOrigin(journeyOrigin);
      if (canPersistSessionRef) {
        const nextSessionRef: SessionItineraryOriginRef = {
          recId: canonicalRecId,
          countryId: activeCountry,
          planBundleId: journeyOrigin.planBundleId,
        };
        setSessionItineraryOriginRef(nextSessionRef);
        saveSessionItineraryOriginRef(nextSessionRef);
      } else {
        setSessionItineraryOriginRef(null);
        clearSessionItineraryOriginRef();
      }
    } else {
      setActiveJourneyOrigin(null);
      setSessionItineraryOriginRef(null);
      clearSessionItineraryOriginRef();
    }

    setSelectedRecId(id);
    if (rec) {
      trackImplicitInterest(rec.id, rec.category);
      trackRecView(rec.id); // Track recommendation views for privacy analytics
      recordViewDetailsSignal(rec);
    }
    setCurrentScreen('details');

    if (!isPoppingStateRef.current) {
      const currentDepth = typeof window.history.state?.depth === 'number' ? window.history.state.depth : 0;
      const canonicalRecUrl = buildCanonicalRecommendationPath({
        countryId: activeCountry,
        lang: languageRef.current,
        recId: canonicalRecId,
        includePreview: isPreviewMode,
      });
      window.history.pushState(
        {
          screen: 'details',
          countryId: activeCountry,
          recId: canonicalRecId,
          collectionId: fromScreen === 'collection' ? selectedCollectionId : null,
          previousScreen: fromScreen,
          fromItinerary: canPersistSessionRef,
          itineraryBundleId: canPersistSessionRef ? (journeyOrigin?.planBundleId || null) : null,
          depth: currentDepth + 1,
        } as NavigationHistoryEntry,
        document.title,
        canonicalRecUrl
      );
    }
  }, [allRecommendations, isPreviewMode, selectedCollectionId]);

  const openDirectConciergeForRecommendation = useCallback(
    (recOrId: Recommendation | string, initialNote?: string) => {
      if (!activeCountryHasLocalPartnersRef.current) return;
      const resolvedRec =
        typeof recOrId === 'string'
          ? allRecommendations.find((r) => String(r.id) === String(recOrId) || String(r.dbId) === String(recOrId))
          : recOrId;
      if (!resolvedRec) return;
      triggerHaptic(10);
      setDirectConciergeTarget({
        recommendation: resolvedRec,
        initialNote,
      });
    },
    [allRecommendations]
  );

  const handleOpenCollectionFromExplore = useCallback(
    (collection: EditorialCollection) => {
      const slugOrId = collection.slug || collection.id;
      triggerHaptic(8);
      setPreviewPreviousScreen('explore');
      setSelectedCollectionId(slugOrId);
      setCurrentScreen('collection');
      if (!isPoppingStateRef.current) {
        const currentDepth = typeof window.history.state?.depth === 'number' ? window.history.state.depth : 0;
        const canonicalColUrl = buildCanonicalCollectionPath({
          countryId: selectedCountryIdRef.current,
          lang: languageRef.current,
          collectionSlugOrId: slugOrId,
          includePreview: Boolean(collection.isPublished === false && isPreviewMode),
        });
        window.history.pushState(
          {
            screen: 'collection',
            collectionId: slugOrId,
            previousScreen: 'explore',
            depth: currentDepth + 1,
          } as NavigationHistoryEntry,
          document.title,
          canonicalColUrl
        );
      }
    },
    [isPreviewMode]
  );

  // Centralized Android Back / Edge Gesture & Browser PopState Navigation Engine
  useEffect(() => {
    // Ensure initial entry has valid navigation state without clobbering deep-link URLs
    if (!window.history.state || typeof window.history.state.depth !== 'number') {
      const parsed = parseCampaignDeepLink(window.location.search);
      const initialScreen: AppScreen = parsed.recIdParam
        ? 'details'
        : parsed.collectionParam
          ? 'collection'
          : resolveInitialScreen();
      window.history.replaceState(
        {
          screen: initialScreen,
          recId: parsed.recIdParam || null,
          collectionId: parsed.collectionParam || null,
          depth: 0,
        } as NavigationHistoryEntry,
        document.title
      );
    }

    const handlePopState = (event: PopStateEvent) => {
      if (suppressNextCompanionPopRef.current) {
        suppressNextCompanionPopRef.current = false;
        return;
      }

      isPoppingStateRef.current = true;
      const state = event.state as NavigationHistoryEntry | null;

      // 1. Traveller's Companion / Onboarding Back Navigation (closes Companion first without leaving underlying screen/modal)
      if (onboardingBackHandlerRef.current) {
        const handled = onboardingBackHandlerRef.current();
        if (handled) {
          setTimeout(() => { isPoppingStateRef.current = false; }, 50);
          return;
        }
      }

      // 2. Pending external link modal (z-[150], sits above nested modals)
      if (pendingExternalLinkRef.current) {
        pendingExternalLinkRef.current = null;
        setPendingExternalLink(null);
        setPendingExternalLinkLabel(null);
        setExternalLinkLaunched(false);
        setTimeout(() => { isPoppingStateRef.current = false; }, 50);
        return;
      }

      // 2b. Unified Real Direct Concierge Sheet
      if (directConciergeTargetRef.current) {
        directConciergeTargetRef.current = null;
        setDirectConciergeTarget(null);
        setTimeout(() => { isPoppingStateRef.current = false; }, 50);
        return;
      }

      // 3. Nested modal inside DetailsScreen (Partner modal, driver card, etc.)
      if (detailNestedModalCloseRef.current) {
        const closeFn = detailNestedModalCloseRef.current;
        detailNestedModalCloseRef.current = null;
        closeFn();
        setTimeout(() => { isPoppingStateRef.current = false; }, 50);
        return;
      }

      // 4. Accuracy feedback modal
      if (accuracyModalOpenRef.current) {
        setAccuracyModalOpen(false);
        setTimeout(() => { isPoppingStateRef.current = false; }, 50);
        return;
      }

      // 5. Admin login popup
      if (showAdminLoginRef.current) {
        setShowAdminLogin(false);
        setTimeout(() => { isPoppingStateRef.current = false; }, 50);
        return;
      }

      const parsedUrl = parseCampaignDeepLink(window.location.search);
      const popCountry = state?.countryId || parsedUrl.countryId || null;
      if (popCountry && popCountry !== selectedCountryIdRef.current) {
        selectedCountryIdRef.current = popCountry;
        setSelectedCountryId(popCountry);
        setPersistedCountryId(popCountry);
      }
      const effectivePopCountry = popCountry || selectedCountryIdRef.current;

      // 6a. Browser Forward / Back into Recommendation Details
      if (state?.screen === 'details' && (state.recId || parsedUrl.recIdParam)) {
        const popRecId = String(state.recId || parsedUrl.recIdParam || '').trim();
        setSelectedRecId(popRecId);
        setActiveJourneyOrigin(null);
        if (state.fromItinerary) {
          const restoredRef: SessionItineraryOriginRef = {
            recId: popRecId,
            countryId: effectivePopCountry,
            planBundleId: state.itineraryBundleId || undefined,
          };
          setSessionItineraryOriginRef(restoredRef);
          saveSessionItineraryOriginRef(restoredRef);
        } else {
          setSessionItineraryOriginRef(null);
          clearSessionItineraryOriginRef();
        }
        if (state.previousScreen) {
          setPreviewPreviousScreen(state.previousScreen);
        }
        setCurrentScreen('details');
        setTimeout(() => { isPoppingStateRef.current = false; }, 50);
        return;
      }

      // 6b. Browser Forward / Back into Collection View
      if (state?.screen === 'collection' && (state.collectionId || parsedUrl.collectionParam)) {
        setSelectedRecId(null);
        setActiveJourneyOrigin(null);
        setSessionItineraryOriginRef(null);
        clearSessionItineraryOriginRef();
        setSelectedCollectionId(state.collectionId || parsedUrl.collectionParam || null);
        setCurrentScreen('collection');
        setTimeout(() => { isPoppingStateRef.current = false; }, 50);
        return;
      }

      // 6c. DetailsScreen -> return to previous screen (preserving collection context if applicable)
      if (currentScreenRef.current === 'details') {
        setSelectedRecId(null);
        setActiveJourneyOrigin(null);
        setSessionItineraryOriginRef(null);
        clearSessionItineraryOriginRef();
        const targetScreen = (state?.screen && state.screen !== 'details')
          ? state.screen
          : (previewPreviousScreenRef.current || 'home');
        if (targetScreen === 'collection' && state?.collectionId) {
          setSelectedCollectionId(state.collectionId);
        }
        setCurrentScreen(targetScreen);
        setTimeout(() => { isPoppingStateRef.current = false; }, 50);
        return;
      }

      // 7. Country Home -> return to Country Selector when popping back from a country welcome page
      if (currentScreenRef.current === 'home' && (state?.screen === 'country-selector' || (HIDE_COUNTRY_LANDING_CARDS && state?.screen === 'landing'))) {
        setActiveJourneyOrigin(null);
        setSessionItineraryOriginRef(null);
        clearSessionItineraryOriginRef();
        setCurrentScreen('country-selector');
        setTimeout(() => { isPoppingStateRef.current = false; }, 50);
        return;
      }

      // 8. Browser Forward / Back between top-level screens (home, explore, plan, partners, profile, studio, country-selector)
      if (state?.screen && state.screen !== currentScreenRef.current) {
        const rawTarget = state.screen;
        const targetScreen = HIDE_COUNTRY_LANDING_CARDS && rawTarget === 'landing' ? 'country-selector' : rawTarget;
        setSelectedRecId(null);
        setActiveJourneyOrigin(null);
        setSessionItineraryOriginRef(null);
        clearSessionItineraryOriginRef();
        setCurrentScreen(targetScreen);
        setTimeout(() => { isPoppingStateRef.current = false; }, 50);
        return;
      }

      if (currentScreenRef.current !== 'home' && currentScreenRef.current !== 'landing' && currentScreenRef.current !== 'country-selector') {
        const rawTarget = state?.screen || 'home';
        const targetScreen = HIDE_COUNTRY_LANDING_CARDS && rawTarget === 'landing' ? 'country-selector' : rawTarget;
        setSelectedRecId(null);
        setActiveJourneyOrigin(null);
        setSessionItineraryOriginRef(null);
        clearSessionItineraryOriginRef();
        setCurrentScreen(targetScreen);
        setTimeout(() => { isPoppingStateRef.current = false; }, 50);
        return;
      }

      // 9. At root (home / country-selector / landing with depth 0) -> let Android / browser execute default exit/background
      setTimeout(() => { isPoppingStateRef.current = false; }, 50);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  // Calculate current coordinate representation for MoodOrbit
  const { orbitX, orbitY } = useMemo(() => {
    if (customOrbit) {
      return customOrbit;
    }
    let totalX = 0;
    let totalY = 0;
    let count = 0;

    for (const cat of selectedCats) {
      if (CATEGORY_COORDS[cat]) {
        totalX += CATEGORY_COORDS[cat].x;
        totalY += CATEGORY_COORDS[cat].y;
        count++;
      }
    }

    let ox = count > 0 ? totalX / count : 0.5;
    let oy = count > 0 ? totalY / count : 0.5;

    // Blend coordinates with budget and time sliders to keep perfect 2-way sync
    const budgetFactor = budgetToNormalizedRatio(budget); // App budget [50, 2000]
    ox = ox * 0.75 + (1 - budgetFactor) * 0.25;

    const timeFactor = timeToNormalizedRatio(time); // App time [2, 240] (up to 10 days)
    oy = oy * 0.75 + timeFactor * 0.25;

    ox = Math.min(0.92, Math.max(0.08, ox));
    oy = Math.min(0.92, Math.max(0.08, oy));

    return { orbitX: ox, orbitY: oy };
  }, [selectedCats, budget, time, customOrbit]);

  // Dynamically derive visitor archetype in real-time based on spatial coordinates, budget, time, and categories
  const currentArchetype = React.useMemo(() => {
    return deriveArchetype(orbitX, orbitY, budget, time, selectedCats);
  }, [orbitX, orbitY, budget, time, selectedCats]);

  // Synchronize canonical orbit coordinates and budget/time preferences to safeStorage
  useEffect(() => {
    try {
      if (customOrbit !== null) {
        safeStorage.setItem('idemo_custom_orbit_v1', JSON.stringify({
          isCustom: true,
          orbitX: customOrbit.orbitX,
          orbitY: customOrbit.orbitY,
          budget,
          time
        }));
      } else {
        safeStorage.setItem('idemo_custom_orbit_v1', JSON.stringify({
          isCustom: false,
          budget,
          time
        }));
      }
    } catch (e) {
      console.warn('Failed to persist custom orbit and budget/time preferences:', e);
    }
  }, [customOrbit, budget, time]);

  const prefs: UserPreferences = useMemo(
    () => ({
      budget,
      time,
      days,
      timeOfDay,
      selectedCategories: selectedCats,
      ratings,
      implicitTastes,
      lpeProfile,
      currentWeather,
      currentDayOfWeek,
      currentTimeMinutes,
      proximityReference,
      maxWalkingDistanceKm,
      orbitX,
      orbitY,
      isCustomOrbit: customOrbit !== null,
    }),
    [
      budget,
      time,
      days,
      timeOfDay,
      selectedCats,
      ratings,
      implicitTastes,
      lpeProfile,
      currentWeather,
      currentDayOfWeek,
      currentTimeMinutes,
      proximityReference,
      maxWalkingDistanceKm,
      orbitX,
      orbitY,
      customOrbit,
    ]
  );

  const userFacingRecommendations = useMemo(() => {
    if (studioDraftPreview && studioDraftPreview.countryId === selectedCountryId) {
      return studioDraftPreview.recs;
    }
    return allRecommendations.filter(r => {
      const inActiveCountry = isRecordForCountry(selectedCountryId, r as Record<string, any>, {
        isKnownCanonicalSerbiaRecord: !r.countryCode,
        idCandidates: [r.id],
        textCandidates: [r.location, (r as any).region, r.title],
      });
      if (!inActiveCountry) return false;

      const explicitStatus = editorialStatuses[r.id];
      if (explicitStatus) {
        return explicitStatus === 'APPROVED';
      }
      if (liveIdsSet !== null) {
        return liveIdsSet.has(r.id);
      }
      return false;
    });
  }, [studioDraftPreview, allRecommendations, editorialStatuses, liveIdsSet, selectedCountryId]);

  const resolvedScheduledItems = React.useMemo(() => {
    return resolvePlannerItems(
      scheduledItems as ScheduledJourneyItem[],
      userFacingRecommendations,
      selectedCountryId,
      allRecommendations
    );
  }, [scheduledItems, userFacingRecommendations, selectedCountryId, allRecommendations]);

  const effectiveJourneyOrigin = React.useMemo<JourneyOriginContext | null>(() => {
    if (activeJourneyOrigin && activeJourneyOrigin.countryId === selectedCountryId) {
      return activeJourneyOrigin;
    }
    if (currentScreen !== 'details' || !selectedRecId || !sessionItineraryOriginRef) {
      return null;
    }
    return reconstructJourneyOriginFromSavedItinerary({
      recId: selectedRecId,
      countryId: selectedCountryId,
      resolvedScheduledItems,
      language,
      sessionRef: sessionItineraryOriginRef,
    });
  }, [
    activeJourneyOrigin,
    selectedCountryId,
    currentScreen,
    selectedRecId,
    sessionItineraryOriginRef,
    resolvedScheduledItems,
    language,
  ]);

  const rankedRecommendations = useMemo(
    () => getRankedRecommendations(userFacingRecommendations, prefs),
    [userFacingRecommendations, prefs]
  );

  const welcomeCarouselRecommendations = useMemo(() => {
    if (selectedCountryId !== 'serbia' || hasRecalibratedInSession || customOrbit !== null) {
      return applyCarouselAntiDuplicateGuardrail(rankedRecommendations, {
        minImageSpacing: 4,
        preservePrefixCount: 0,
      });
    }
    const firstImpressionIds = ['1', '12', '9'];
    const pinned: Recommendation[] = [];
    for (const id of firstImpressionIds) {
      const match =
        rankedRecommendations.find(r => String(r.id).trim() === id) ||
        userFacingRecommendations.find(r => String(r.id).trim() === id) ||
        allRecommendations.find(r => String(r.id).trim() === id);
      if (match) {
        pinned.push(match);
      }
    }
    const remaining = rankedRecommendations.filter(
      r => !firstImpressionIds.includes(String(r.id).trim())
    );
    return applyCarouselAntiDuplicateGuardrail([...pinned, ...remaining], {
      minImageSpacing: 4,
      preservePrefixCount: pinned.length,
    });
  }, [selectedCountryId, hasRecalibratedInSession, customOrbit, rankedRecommendations, userFacingRecommendations, allRecommendations]);

  const t = TRANSLATIONS[language] || TRANSLATIONS['en'];

  const SEASONAL_TIPS = [
    {
      id: 'january',
      title: 'JANUARY 2027',
      subtitle: 'WINTER MAJESTY & ALPINE REST',
      image: '/src/assets/images/january_kopaonik_1779810002641.webp', // Winter snowy scene
      highlights: [
        { label: 'Kopaonik Boarding', linkId: '57' }, // Kopaonik Mountain Resort
        { label: 'Old Zemun Kafanas', linkId: '58' }, // Kafanas of Old Zemun
        { label: 'Sirogojno Woolens', linkId: '66' }, // Sirogojno Hand-Knitted Wool
        { label: 'Humska Club Lounge', linkId: '41' }, // Humska Cigar Lounge
        { label: 'Gilded Fine-Dining', linkId: '42' }, // Salon 1905
        { label: 'Snowy Peaks', linkId: '26' }, // Stara Planina
        { label: 'Rakija Tasting', linkId: '63' }, // Boutique Rakija Distilleries
        { label: 'Saint Sava Temple', linkId: '54' } // Temple of Saint Sava
      ],
      mood: 'Crisp, majestic, cozy winter comfort'
    },
    {
      id: 'february',
      title: 'FEBRUARY 2027',
      subtitle: 'THERMAL SANCTUARIES & DETOX',
      image: '/src/assets/images/february_spa_1779810023424.webp', // Therapeutic spa wellness pool
      highlights: [
        { label: 'Japanese Head Spa', linkId: '89' }, // Medical Package: Japanese Head Spa & Anti-Stress Belgrade Circuit
        { label: 'Vrnjačka Thermal', linkId: '86' }, // Medical Package: Vrnjačka Banja Medical Spa Recovery Circuit
        { label: 'Sokobanja Air Spa', linkId: '90' }, // Medical Package: Sokobanja Respiratory & Herbal Recovery Retreat
        { label: 'Čigota Metabolic', linkId: '88' }, // Medical Package: Čigota Zlatibor Metabolic Reset Program
        { label: 'Zepter Wellness', linkId: '40' }, // Zepter Hotel & Wellness
        { label: 'Medical Rehab', linkId: '43' }, // Serbian Medical Rehabilitation
        { label: 'Dermatology Care', linkId: '14' }, // Clinic Dr Kozarev
        { label: 'Dental Premium', linkId: '15' } // Clinic Dr Popovic
      ],
      mood: 'Restorative, warm, clinically pure'
    },
    {
      id: 'march',
      title: 'MARCH 2027',
      subtitle: 'CULTURAL HERITAGE & ARCHITECTURE',
      image: '/media/serbia-curated/rs_seasonal_march_studenica_p2b.webp', // Phase 2B Batch 2 Creator-Approved Studenica Monastery
      highlights: [
        { label: 'Secession Design', linkId: '124' }, // Subotica Art Nouveau North (canonical)
        { label: 'Baroque Heritage', linkId: '6' }, // Sremski Karlovci
        { label: 'Oplenac Crypt', linkId: '56' }, // Oplenac & Royal Mausoleum
        { label: 'Monastic Calm', linkId: '2' }, // Manasija Monastery
        { label: 'Felix Romuliana', linkId: '16' }, // Felix Romuliana
        { label: 'Lepenski Vir Cradle', linkId: '20' }, // Lepenski Vir
        { label: 'Viminacium Ruins', linkId: '17' }, // Viminacium Archaeological Park
        { label: 'Boutique Shopping', linkId: '51' } // Belgrade Design Districts
      ],
      mood: 'Intellectual, historic, fresh'
    },
    {
      id: 'april',
      title: 'APRIL 2027',
      subtitle: 'ECO-ADVENTURES & FOREST PATHING',
      image: '/media/serbia-curated/rs_seasonal_april_fruska_p2b.webp', // Phase 2B Batch 2 Creator-Approved Fruška Gora Spring Forest
      highlights: [
        { label: 'Fruška Gora Hiking', linkId: '21' }, // Fruška Gora
        { label: 'Zasavica Wetland', linkId: '5' }, // Zasavica Special Nature Reserve
        { label: 'Uvac Meanders', linkId: '1' }, // Uvac Meanders
        { label: 'Tara Pine Forest', linkId: '32' }, // Tara National Park
        { label: 'Ovčar-Kablar Gorge', linkId: '38' }, // Ovčar-Kablar Gorge
        { label: 'Carska Bara Birds', linkId: '62' }, // Carska Bara Wetlands
        { label: 'Divčibare Forest', linkId: '50' }, // Divčibare Air Spa
        { label: 'Rtanj Hermetic Peak', linkId: '28' } // Rtanj Mountain & Sokobanja
      ],
      mood: 'Vibrant, green, optimistic'
    },
    {
      id: 'may',
      title: 'MAY 2027',
      subtitle: 'SPRINGTIME AWAKENINGS',
      image: '/src/assets/images/may_zasavica_1779810079166.webp', // Lush spring valley
      highlights: [
        { label: 'Dance Festival', linkId: '96' }, // Belgrade Dance Festival
        { label: 'Tesla Legacies', linkId: '7' }, // Tesla Museum
        { label: 'Fortress Views', linkId: '19' }, // Golubac Fortress
        { label: 'Baroque Spirit', linkId: '6' }, // Sremski Karlovci
        { label: 'Monastic Calm', linkId: '2' }, // Manasija Monastery
        { label: 'Organic Soul', linkId: '5' }, // Zasavica
        { label: 'Meander Cruise', linkId: '1' }, // Uvac Meanders
        { label: 'Ancient Vistas', linkId: '16' } // Felix Romuliana
      ],
      mood: 'Inspirational, fresh, vibrant'
    },
    {
      id: 'june',
      title: 'JUNE 2027',
      subtitle: 'CREATIVE ENERGY & URBAN RHYTHMS',
      image: '/src/assets/images/june_silosi_1779810096101.webp', // Emerald river/kayaking
      highlights: [
        { label: 'Mikser Design', linkId: '97' }, // Mikser Festival
        { label: 'Arsenal Rock', linkId: '98' }, // Arsenal Fest
        { label: 'Riverside Beer', linkId: '102' }, // Belgrade Beer Fest
        { label: 'Industrial Hub', linkId: '23' }, // Silosi Belgrade
        { label: 'Meander Cruise', linkId: '1' }, // Uvac
        { label: 'Secession Art', linkId: '124' }, // Subotica Art Nouveau North (canonical)
        { label: 'River Rhythm', linkId: '3' }, // Belgrade Waterfront Clubbing
        { label: 'Cinema Village', linkId: '30' } // Drvengrad
      ],
      mood: 'Dynamic, creative, rhythmic'
    },
    {
      id: 'july',
      title: 'JULY 2027',
      subtitle: 'PEAK SUMMER IN THE BALKANS',
      image: '/media/serbia-curated/rs_seasonal_july_petrovaradin_p2b.webp', // Phase 2B Batch 2 Creator-Approved Petrovaradin Summer
      highlights: [
        { label: 'EXIT Festival', linkId: '99' }, // EXIT Festival
        { label: 'Sava Lake Swim', linkId: '80' }, // Ada Ciganlija
        { label: 'Drina Regatta', linkId: '79' }, // Drina Regatta
        { label: 'Tara Wilderness', linkId: '32' }, // Tara National Park
        { label: 'Canyon Vistas', linkId: '12' }, // Banjska Stena
        { label: 'Naïve Paintings', linkId: 'G-03' }, // Kovačica Naïve Art Painter Ateliers (canonical)
        { label: 'Drina Rafting', linkId: '76' }, // Drina River Soft Rafting
        { label: 'Scenic Train', linkId: '22' } // Mokra Gora
      ],
      mood: 'Electrifying, sun-drenched, wild'
    },
    {
      id: 'august',
      title: 'AUGUST 2027',
      subtitle: 'MID-SUMMER FESTIVITIES & ESCAPERIES',
      image: '/media/serbia-curated/rs_seasonal_august_guca_p2b.webp', // Phase 2B Batch 2 Creator-Approved Guča Late Summer
      highlights: [
        { label: 'Lovefest Beats', linkId: '100' }, // Lovefest
        { label: 'Nišville Jazz', linkId: '101' }, // Nišville Jazz Festival
        { label: 'Guča Trumpet', linkId: '70' }, // Guča Trumpet Festival Grounds
        { label: 'Thermal Retreat', linkId: 'PKG-024' }, // Vrnjačka Banja Mineral Springs (canonical)
        { label: 'Wine Stone Cellars', linkId: '132' }, // Rajačke Pimnice at Dusk (canonical)
        { label: 'Medical Spa', linkId: '43' }, // Serbian Medical Rehab
        { label: 'Boho Dining', linkId: '33' }, // Tri Šešira (Three Hats)
        { label: 'Thermal Gold', linkId: '24' } // Special Hospital Čigota
      ],
      mood: 'Warm, soul-stirring, folk-infused'
    },
    {
      id: 'september',
      title: 'SEPTEMBER 2027',
      subtitle: 'GOLDEN HARVESTS & STAGE ARTS',
      image: '/media/serbia-curated/rs_seasonal_september_vineyards_p2b.webp', // Phase 2B Batch 2 Creator-Approved Golden Harvest Vineyards
      highlights: [
        { label: 'Bitef Avant-Garde', linkId: '68' }, // Bitef Theatre & Festival
        { label: 'Šumadija Wine', linkId: '55' }, // Wine Routes of Šumadija
        { label: 'Bermet Culinary', linkId: '6' }, // Sremski Karlovci
        { label: 'Sargan Eight Rail', linkId: '22' }, // Mokra Gora
        { label: 'Fairytale Village', linkId: '30' }, // Drvengrad
        { label: 'Oplenac Heritage', linkId: '56' }, // Oplenac & Royal Mausoleum
        { label: 'Imperial Glory', linkId: '16' }, // Felix Romuliana
        { label: 'Zlakusa Clay', linkId: 'G-01' } // Zlakusa Hand-Thrown Pottery Ateliers (canonical)
      ],
      mood: 'Mellow, vintage, grape-scented'
    },
    {
      id: 'october',
      title: 'OCTOBER 2027',
      subtitle: 'CRIMSON FORESTS & HIGH OPERA',
      image: '/src/assets/images/october_tara_1779810171643.webp', // Autumn forest
      highlights: [
        { label: 'Belgrade Jazz', linkId: '71' }, // Belgrade Jazz Festival Venues
        { label: 'Forest Hike', linkId: '12' }, // Banjska Stena Viewpoint (canonical)
        { label: 'Danube Autumn', linkId: '18' }, // Đerdap Gorge
        { label: 'Neolithic Mystery', linkId: '20' }, // Lepenski Vir
        { label: 'Opera Season', linkId: '69' }, // Serbian National Theatre
        { label: 'Salaš Comfort', linkId: '72' }, // Vojvodina Salaš (Ethno-Farms)
        { label: 'Air Spa Wells', linkId: '28' }, // Rtanj & Sokobanja
        { label: 'Pirot Flavors', linkId: '140' } // Pirot at the Table (canonical)
      ],
      mood: 'Intellectual, leafy, acoustic'
    },
    {
      id: 'november',
      title: 'NOVEMBER 2027',
      subtitle: 'RESTORATIVE WINTER DETOX CIRCUIT',
      image: '/src/assets/images/november_temple_1779810188541.webp', // Spa wellness interior
      highlights: [
        { label: 'Anti-Stress Spa', linkId: '89' }, // Medical Package: Japanese Head Spa
        { label: 'Danube & Dental', linkId: '87' }, // Medical Package: Dental Tourism
        { label: 'Aesthetic Fashion', linkId: '51' }, // Belgrade Design Districts
        { label: 'Cozy Cigar Lounge', linkId: '41' }, // Humska Cigar Lounge
        { label: 'Saint Sava Temple', linkId: '54' }, // Temple of Saint Sava
        { label: 'Avala Panorama', linkId: '64' }, // Avala Tower & Mountain
        { label: 'Dermatology Care', linkId: '14' }, // Clinic Dr Kozarev
        { label: 'Dental Premium', linkId: '15' } // Clinic Dr Popovic
      ],
      mood: 'Warm, healing, clinical precision'
    },
    {
      id: 'december',
      title: 'DECEMBER 2027',
      subtitle: 'WINTER WONDERLANDS & HIGH ALPS',
      image: '/media/serbia-curated/rs_seasonal_december_zemun_p2b.webp', // Phase 2B Batch 2 Creator-Approved Zemun Winter Dusk
      highlights: [
        { label: 'Kopaonik Skiing', linkId: '57' }, // Kopaonik Mountain Resort
        { label: 'Snowy Peaks', linkId: '26' }, // Stara Planina
        { label: 'Zemun Winter Cozy', linkId: '58' }, // Kafanas of Old Zemun
        { label: 'Gilded Fine-Dining', linkId: '42' }, // Salon 1905
        { label: 'Warm Wool Artisan', linkId: '66' }, // Sirogojno Hand-Knitted Wool
        { label: 'Kilim Weaving', linkId: 'G-02' }, // Pirot Kilim Weaving Looms (canonical)
        { label: 'Clubbing Pulse', linkId: '31' }, // Drugstore Belgrade
        { label: 'Zepter Wellness', linkId: '40' } // Zepter Hotel & Wellness
      ],
      mood: 'Festive, alpine, snug comfort'
    }
  ];

  // Disclaimer constants as per user request
  const DISCLAIMER_1 = t.disclaimer_1;
  const DISCLAIMER_2 = t.disclaimer_2;

  const toggleLike = (id: string) => {
    const normId = String(id).trim();
    if (!normId || normId === '[object Object]') return;

    const { next, isAdding } = toggleCountryBookmark(
      likedIdsRef.current,
      activeCountryBookmarkScope,
      normId,
      allRecommendations,
      bookmarkCatalogContext
    );

    likedIdsRef.current = next;
    setLikedIds(next);

    try {
      safeStorage.setItem('idemo_favorites_v1', JSON.stringify(Array.from(next)));
    } catch (e) {
      console.warn('Could not save favorites to safeStorage:', e);
    }

    const rec = userFacingRecommendations.find(r => String(r.id).trim() === normId);
    if (rec) {
      recordFavoriteSignal(rec, isAdding);
    }
  };

  const scheduleItem = (rec: Recommendation, date: string, preventRedirect = false) => {
    const normId = String(rec.id).trim();
    if (!normId || normId === '[object Object]') return;

    const activeCountry = selectedCountryId;
    const activeIso = countryIdToIsoCode(activeCountry);
    if (
      scheduledItems.find(
        (item) =>
          String(item.id).trim() === normId &&
          isScheduledItemInCountry(item as ScheduledJourneyItem, activeCountry, allRecommendations)
      )
    ) {
      return;
    }
    trackRecSave(normId);
    recordCalendarExportSignal(rec);

    const validDate = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined;

    const updated = [...scheduledItems, { ...rec, id: normId, countryCode: activeIso, scheduledDate: validDate }];
    setScheduledItems(updated);
    try {
      safeStorage.setItem('idemo_schedule', JSON.stringify(updated));
    } catch (e) {
      console.warn('Could not save schedule locally:', e);
    }
    if (!preventRedirect) {
      navigateToScreen('plan');
    }
  };

  const addBundleToPlanWithOrigin = (
    bundleRecIds: string[],
    targetDate?: string,
    persistedOrigin?: PersistedJourneyOriginMeta | null
  ): boolean => {
    if (!Array.isArray(bundleRecIds) || bundleRecIds.length === 0) return false;
    const matchedRecs = bundleRecIds
      .map((id) => {
        const normId = String(id).trim();
        return userFacingRecommendations.find((r) => String(r.id).trim() === normId);
      })
      .filter((r): r is Recommendation => Boolean(r));

    if (matchedRecs.length === 0) return false;

    const activeCountry = selectedCountryId;
    const activeIso = countryIdToIsoCode(activeCountry);
    const dateStr =
      typeof targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)
        ? targetDate
        : getDestinationTodayIso(activeCountry);

    const safeOrigin = sanitizeOriginForPersistence(persistedOrigin, activeCountry);
    const updated: ScheduledJourneyItem[] = [...(scheduledItems as ScheduledJourneyItem[])];
    matchedRecs.forEach((rec) => {
      const normId = String(rec.id).trim();
      if (
        !updated.find(
          (item) =>
            String(item.id).trim() === normId &&
            isScheduledItemInCountry(item, activeCountry, allRecommendations)
        )
      ) {
        const nextItem: ScheduledJourneyItem = {
          ...rec,
          id: normId,
          countryCode: activeIso,
          scheduledDate: dateStr,
        };
        if (safeOrigin) {
          nextItem.journeyOrigin = safeOrigin;
        }
        updated.push(nextItem);
        recordCalendarExportSignal(rec);
      }
    });

    try {
      safeStorage.setItem('idemo_schedule', JSON.stringify(updated));
    } catch (e) {
      console.warn('Could not save schedule locally:', e);
      return false;
    }

    setScheduledItems(updated);
    if (currentScreenRef.current !== 'plan') {
      navigateToScreen('plan');
    }
    return true;
  };

  const addBundleToPlan = (bundleRecIds: string[], targetDate?: string): boolean =>
    addBundleToPlanWithOrigin(bundleRecIds, targetDate, null);

  const updateScheduledDate = (id: string, date: string) => {
    const normId = String(id).trim();
    const activeCountry = selectedCountryId;
    const validDate = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined;

    setScheduledItems(prev => {
      const updated = prev.map(item =>
        String(item.id).trim() === normId &&
        isScheduledItemInCountry(item as ScheduledJourneyItem, activeCountry, allRecommendations)
          ? { ...item, scheduledDate: validDate }
          : item
      );
      try {
        safeStorage.setItem('idemo_schedule', JSON.stringify(updated));
      } catch (e) {
        console.warn('Could not save schedule locally:', e);
      }
      return updated;
    });
  };

  const removeScheduledItem = (id: string) => {
    const normId = String(id).trim();
    const activeCountry = selectedCountryId;
    setScheduledItems(prev => {
      const updated = prev.filter(
        item =>
          !(
            String(item.id).trim() === normId &&
            isScheduledItemInCountry(item as ScheduledJourneyItem, activeCountry, allRecommendations)
          )
      );
      try {
        safeStorage.setItem('idemo_schedule', JSON.stringify(updated));
      } catch (e) {
        console.warn('Could not save schedule locally:', e);
      }
      return updated;
    });
    if (
      sessionItineraryOriginRef &&
      sessionItineraryOriginRef.recId === normId &&
      sessionItineraryOriginRef.countryId === activeCountry
    ) {
      setActiveJourneyOrigin(null);
      setSessionItineraryOriginRef(null);
      clearSessionItineraryOriginRef();
    }
  };

  const selectedRec = React.useMemo(() => {
    if (!selectedRecId) return null;
    const normId = String(selectedRecId).trim();
    const matchRec = (r: Recommendation) =>
      String(r.id).trim() === normId || (r.dbId ? String(r.dbId).trim() === normId : false);
    let found = userFacingRecommendations.find(matchRec);
    if (!found && (isPreviewMode || isAdmin || currentScreen === 'studio')) {
      found = allRecommendations.find(matchRec);
    }
    if (!found) {
      const canonicalId = resolveCanonicalRecommendationId(normId);
      if (canonicalId !== normId) {
        found = userFacingRecommendations.find((r) => String(r.id).trim() === canonicalId);
      }
    }
    return found || null;
  }, [selectedRecId, userFacingRecommendations, allRecommendations, isPreviewMode, isAdmin, currentScreen]);

  const [madeInSerbiaProducers, setMadeInSerbiaProducers] = useState<MadeInSerbiaProducer[]>(() =>
    getMadeInSerbiaProducers()
  );

  useEffect(() => {
    const syncProducers = () => setMadeInSerbiaProducers(getMadeInSerbiaProducers());
    if (typeof window !== 'undefined') {
      window.addEventListener(MADE_IN_SERBIA_UPDATED_EVENT, syncProducers);
      window.addEventListener(MADE_IN_SERBIA_CACHE_UPDATED_EVENT, syncProducers);
      void fetchMadeInSerbiaPublicCatalog();
      return () => {
        window.removeEventListener(MADE_IN_SERBIA_UPDATED_EVENT, syncProducers);
        window.removeEventListener(MADE_IN_SERBIA_CACHE_UPDATED_EVENT, syncProducers);
      };
    }
  }, []);

  const activeCountryProducers = useMemo(
    () =>
      selectedCountryId === 'serbia'
        ? madeInSerbiaProducers
        : selectedCountryId === 'montenegro'
          ? DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS
          : selectedCountryId === 'croatia'
            ? DEFAULT_MADE_IN_CROATIA_PRODUCERS
            : selectedCountryId === 'hungary'
              ? DEFAULT_MADE_IN_HUNGARY_PRODUCERS
              : [],
    [selectedCountryId, madeInSerbiaProducers]
  );

  // 3C-B1: Fail-closed country ISO resolution (preserve RS/ME/HR/HU + dynamic LIVE; never coerce unknown/draft/ZZ to RS)
  const activeCountryIsoCode = useMemo(
    () => (findCountryConfigStrict(selectedCountryId)?.countryCode || '').trim().toUpperCase(),
    [selectedCountryId, liveCountryRegistryTick]
  );
  const [publicPrivileges, setPublicPrivileges] = useState<PublicPartnerPrivilege[]>([]);
  const [isPrivatePrivilegesOpen, setIsPrivatePrivilegesOpen] = useState(false);

  // Private Escapes Visitor Discovery & 4-Stage Disclosure (Gate 3C: renders 0px when no live offers exist)
  const [publicPrivateEscapes, setPublicPrivateEscapes] = useState<PublicPrivateEscapeCardPreview[]>([]);
  const [visitorPrivateEscapeInquiries, setVisitorPrivateEscapeInquiries] = useState<VisitorPrivateEscapeDisclosure[]>([]);
  const [isPrivateEscapesOpen, setIsPrivateEscapesOpen] = useState(false);
  const [privateEscapesInitialTab, setPrivateEscapesInitialTab] = useState<'offers' | 'requests'>('offers');
  const [privateEscapesInitialInquiryId, setPrivateEscapesInitialInquiryId] = useState<string | null>(null);

  const [privateEscapeSeenTick, setPrivateEscapeSeenTick] = useState(0);
  const [whiteboardSeenTick, setWhiteboardSeenTick] = useState(0);
  const [unreadWhiteboardRepliesCount, setUnreadWhiteboardRepliesCount] = useState(0);
  const whiteboardProposalsByReqRef = useRef<Record<string, WhiteboardReplyBadgeItem[]>>({});
  const whiteboardPrevCountryRef = useRef<string>(activeCountryIsoCode);
  const whiteboardFetchSeqRef = useRef<number>(0);
  const privateEscapesSeqRef = useRef<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPeSeen = () => setPrivateEscapeSeenTick((v) => v + 1);
    const onWbSeen = () => setWhiteboardSeenTick((v) => v + 1);
    window.addEventListener(PRIVATE_ESCAPE_SEEN_CHANGE_EVENT, onPeSeen);
    window.addEventListener(WHITEBOARD_SEEN_CHANGE_EVENT, onWbSeen);
    window.addEventListener('storage', onPeSeen);
    window.addEventListener('storage', onWbSeen);
    return () => {
      window.removeEventListener(PRIVATE_ESCAPE_SEEN_CHANGE_EVENT, onPeSeen);
      window.removeEventListener(WHITEBOARD_SEEN_CHANGE_EVENT, onWbSeen);
      window.removeEventListener('storage', onPeSeen);
      window.removeEventListener('storage', onWbSeen);
    };
  }, []);

  // AUD-019: Recompute Whiteboard unread count locally whenever a request is opened/marked seen
  useEffect(() => {
    if (!isAuthorizedLiveWhiteboardCountry(activeCountryIsoCode)) {
      setUnreadWhiteboardRepliesCount(0);
      return;
    }
    const refs = getStoredVisitorPersonalRequestsForCountry(activeCountryIsoCode);
    if (refs.length === 0) {
      setUnreadWhiteboardRepliesCount(0);
      return;
    }
    let unread = 0;
    for (const ref of refs) {
      const proposals = whiteboardProposalsByReqRef.current[ref.requestId];
      if (Array.isArray(proposals) && proposals.length > 0) {
        unread += countUnreadWhiteboardRepliesForRequest(activeCountryIsoCode, ref.requestId, proposals);
      }
    }
    setUnreadWhiteboardRepliesCount(unread);
  }, [activeCountryIsoCode, whiteboardSeenTick, personalRequestRevision]);

  // AUD-019 / 3C-B6: Reuse existing scoped Whiteboard lookup ONLY when visitor has stored refs in an authorized LIVE country
  // (zero calls without refs, zero calls for ZZ/draft/unknown, no new polling interval, guarded against async country switches)
  useEffect(() => {
    let active = true;
    const reqSeq = ++whiteboardFetchSeqRef.current;
    const countryChanged = whiteboardPrevCountryRef.current !== activeCountryIsoCode;
    whiteboardPrevCountryRef.current = activeCountryIsoCode;
    if (countryChanged) {
      whiteboardProposalsByReqRef.current = {};
      setUnreadWhiteboardRepliesCount(0);
    }
    if (lowSignalMode || !isAuthorizedLiveWhiteboardCountry(activeCountryIsoCode)) {
      whiteboardProposalsByReqRef.current = {};
      setUnreadWhiteboardRepliesCount(0);
      return;
    }
    const refs = getStoredVisitorPersonalRequestsForCountry(activeCountryIsoCode);
    if (refs.length === 0) {
      whiteboardProposalsByReqRef.current = {};
      setUnreadWhiteboardRepliesCount(0);
      return;
    }
    const targetIso = activeCountryIsoCode;
    Promise.all(
      refs.map(async (ref) => {
        try {
          const res = await fetchVisitorPersonalRequestStatus(ref.requestId, ref.rawToken);
          return { requestId: ref.requestId, proposals: res?.success && Array.isArray(res.proposals) ? res.proposals : [] };
        } catch {
          return { requestId: ref.requestId, proposals: [] as WhiteboardReplyBadgeItem[] };
        }
      })
    ).then((results) => {
      if (!active || whiteboardFetchSeqRef.current !== reqSeq) return;
      const nextCache: Record<string, WhiteboardReplyBadgeItem[]> = {};
      let unread = 0;
      for (const entry of results) {
        nextCache[entry.requestId] = entry.proposals;
        if (entry.proposals.length > 0) {
          unread += countUnreadWhiteboardRepliesForRequest(targetIso, entry.requestId, entry.proposals);
        }
      }
      whiteboardProposalsByReqRef.current = nextCache;
      setUnreadWhiteboardRepliesCount(unread);
    });
    return () => {
      active = false;
      whiteboardFetchSeqRef.current += 1;
    };
  }, [activeCountryIsoCode, lowSignalMode, personalRequestRevision, whiteboardRefreshTick]);

  // AUD-020 / 3C-B1 / 3C-B2: Separate Stage 3 unread count (Red Dot / OS badge) from pending action count;
  // fail closed whenever activeCountryIsoCode is empty, draft, unknown, or ZZ (never pass '' as unfiltered)
  const privateEscapeAttention = useMemo(
    () =>
      isAuthorizedLiveWhiteboardCountry(activeCountryIsoCode)
        ? summarizePrivateEscapeVisitorAttention(visitorPrivateEscapeInquiries, activeCountryIsoCode)
        : { unreadCount: 0, pendingActionCount: 0 },
    [visitorPrivateEscapeInquiries, activeCountryIsoCode, privateEscapeSeenTick]
  );
  const unreadPrivateEscapeProposalsCount = privateEscapeAttention.unreadCount;
  const hasUnreadPrivateEscapeProposal = unreadPrivateEscapeProposalsCount > 0;

  // AUD-017: Single authoritative OS/favicon badge + Planner/Welcome indicator aggregator
  const appBadgeSummary = useMemo(
    () =>
      computeAppBadgeSummary({
        standardProposalUnreadCount: unreadPartnerProposalsCount,
        privateEscapeUnreadCount: unreadPrivateEscapeProposalsCount,
        whiteboardUnreadCount: unreadWhiteboardRepliesCount,
        hasPartnerUnseenBadge,
      }),
    [
      unreadPartnerProposalsCount,
      unreadPrivateEscapeProposalsCount,
      unreadWhiteboardRepliesCount,
      hasPartnerUnseenBadge,
    ]
  );

  React.useEffect(() => {
    if (appBadgeSummary.totalAppBadgeCount > 0) {
      badgingService.setBadge(appBadgeSummary.totalAppBadgeCount);
    } else {
      badgingService.clearBadge();
    }
  }, [appBadgeSummary.totalAppBadgeCount]);

  // 3C-B2: Guard Private Escapes async fetches with monotonic sequence + LIVE-country check + immediate stale clear
  const refreshPrivateEscapesData = useCallback(async () => {
    const reqSeq = ++privateEscapesSeqRef.current;
    if (lowSignalMode || !isAuthorizedLiveWhiteboardCountry(activeCountryIsoCode)) {
      setPublicPrivateEscapes([]);
      setVisitorPrivateEscapeInquiries([]);
      return;
    }
    const targetIso = activeCountryIsoCode;
    const [offersList, inquiriesList] = await Promise.all([
      fetchPublicPrivateEscapes(targetIso),
      fetchVisitorPrivateEscapeInquiries(targetIso),
    ]);
    if (privateEscapesSeqRef.current !== reqSeq) return;
    setPublicPrivateEscapes(offersList);
    setVisitorPrivateEscapeInquiries(inquiriesList);
  }, [activeCountryIsoCode, lowSignalMode]);

  useEffect(() => {
    let active = true;
    const sync = () => {
      const reqSeq = ++privateEscapesSeqRef.current;
      if (lowSignalMode || !isAuthorizedLiveWhiteboardCountry(activeCountryIsoCode)) {
        setPublicPrivateEscapes([]);
        setVisitorPrivateEscapeInquiries([]);
        return;
      }
      const targetIso = activeCountryIsoCode;
      Promise.all([
        fetchPublicPrivateEscapes(targetIso),
        fetchVisitorPrivateEscapeInquiries(targetIso),
      ])
        .then(([offersList, inquiriesList]) => {
          if (!active || privateEscapesSeqRef.current !== reqSeq) return;
          setPublicPrivateEscapes(offersList);
          setVisitorPrivateEscapeInquiries(inquiriesList);
        })
        .catch(() => {
          if (!active || privateEscapesSeqRef.current !== reqSeq) return;
          setPublicPrivateEscapes([]);
          setVisitorPrivateEscapeInquiries([]);
        });
    };
    // Immediately clear stale previous-country offers & inquiries on country/low-signal switch
    setPublicPrivateEscapes([]);
    setVisitorPrivateEscapeInquiries([]);
    sync();
    const handleSyncEvent = () => sync();
    window.addEventListener(PRIVATE_ESCAPES_DEMO_UPDATED_EVENT, handleSyncEvent);
    window.addEventListener('storage', handleSyncEvent);
    return () => {
      active = false;
      privateEscapesSeqRef.current += 1;
      window.removeEventListener(PRIVATE_ESCAPES_DEMO_UPDATED_EVENT, handleSyncEvent);
      window.removeEventListener('storage', handleSyncEvent);
    };
  }, [activeCountryIsoCode, lowSignalMode]);

  const refreshPublicPrivileges = useCallback(async () => {
    if (lowSignalMode || !activeCountryIsoCode) {
      setPublicPrivileges([]);
      return;
    }
    const items = await fetchPublicPartnerPrivileges(activeCountryIsoCode);
    setPublicPrivileges(items);
  }, [activeCountryIsoCode, lowSignalMode]);

  useEffect(() => {
    let active = true;
    if (lowSignalMode || !activeCountryIsoCode) {
      setPublicPrivileges([]);
      return;
    }
    fetchPublicPartnerPrivileges(activeCountryIsoCode)
      .then((items) => {
        if (active) setPublicPrivileges(items);
      })
      .catch(() => {
        if (active) setPublicPrivileges([]);
      });
    return () => {
      active = false;
    };
  }, [activeCountryIsoCode, lowSignalMode]);

  const exploreViewStateRef = useRef<{
    searchQuery: string;
    selectedCategory: string | null;
    selectedAreaId: string | null;
    selectedVibes: string[];
    sortBy: 'featured' | 'shortest' | 'longest';
    scrollTop: number;
    selectedProducerRegion?: MadeInCountryRegionId;
    selectedProducerId?: string | null;
  }>({
    searchQuery: '',
    selectedCategory: null,
    selectedAreaId: null,
    selectedVibes: [],
    sortBy: 'featured',
    scrollTop: 0,
    selectedProducerRegion: 'all',
    selectedProducerId: null,
  });

  const handleOpenMadeInSerbiaProducer = useCallback(
    (producerId: string) => {
      exploreViewStateRef.current = {
        ...exploreViewStateRef.current,
        selectedCategory: Category.MADE_IN_SERBIA,
        selectedProducerId: producerId,
        scrollTop: 0,
      };
      triggerHaptic(8);
      navigateToScreen('explore');
    },
    [navigateToScreen, triggerHaptic]
  );

  const handleSubmitMadeInSerbiaEnquiry = useCallback(
    async (
      payload: ProducerEnquiryDraftPayload
    ): Promise<{ success: boolean; referenceCode?: string; error?: string }> => {
      const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!isSupabaseConfigured()) {
        return {
          success: false,
          error:
            'Live tasting requests require an online connection to reach the host directly.',
        };
      }
      if (!payload.sessionId || !UUID_RE.test(payload.sessionId)) {
        return {
          success: false,
          error:
            'This tasting session is illustrative only and is not yet open for live requests.',
        };
      }

      const linkedRec = payload.linkedRecommendationId
        ? allRecommendations.find(
            (r) => String(r.id).trim() === String(payload.linkedRecommendationId).trim()
          )
        : undefined;
      const producerRecord =
        activeCountryProducers.find((p) => p.id === payload.producerId) ||
        madeInSerbiaProducers.find((p) => p.id === payload.producerId) ||
        DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS.find((p) => p.id === payload.producerId) ||
        DEFAULT_MADE_IN_CROATIA_PRODUCERS.find((p) => p.id === payload.producerId) ||
        DEFAULT_MADE_IN_HUNGARY_PRODUCERS.find((p) => p.id === payload.producerId);

      const res = await submitInquiry({
        recommendation: linkedRec,
        madeInSerbiaOfferId: payload.sessionId,
        partySize: payload.partySize,
        clientRequestId: payload.clientRequestId,
        inquiryTitle: payload.producerName,
        visitorName: payload.visitorName,
        email: payload.visitorEmail,
        phoneNumber: payload.visitorPhone,
        visitorNotes: payload.structuredNotes,
        preferredDate: payload.preferredDate,
        preferredTime: payload.preferredTime,
      });

      if (!res.success || !res.referenceCode) {
        return {
          success: false,
          error: res.error || 'Could not submit tasting request right now.',
        };
      }

      // Only schedule linked outing and record Planner request after authoritative server acceptance
      if (linkedRec) {
        scheduleItem(linkedRec, payload.preferredDate, true);
      }

      const fallbackHeroImage = payload.producerId.startsWith('mim-')
        ? '/media/made-in-montenegro/crmnica_vranac_cellar.jpg'
        : payload.producerId.startsWith('mic-')
          ? '/media/made-in-croatia/peljesac_dingac_wine.jpg'
          : payload.producerId.startsWith('mih-')
            ? '/media/made-in-hungary/tokaji_aszu_cellar.jpg'
            : '/media/made-in-serbia/karlovci_bermet_cellar.jpg';

      upsertSavedProducerPlanItem({
        id: `${payload.kind}_${payload.producerId}_${payload.sessionId}`,
        producerId: payload.producerId,
        producerName: payload.producerName,
        originDisplay: payload.originDisplay,
        heroImage: producerRecord?.heroImage || fallbackHeroImage,
        kind: payload.kind,
        state: 'requested',
        savedAt: new Date().toISOString(),
        linkedRecommendationId: payload.linkedRecommendationId,
        sessionId: payload.sessionId,
        fulfilmentPartnerName: payload.fulfilmentPartnerName,
        agreedDate: payload.preferredDate,
        agreedLocalTime: payload.preferredTime,
        agreedVenue: payload.venue,
        partySize: payload.partySize,
        inquiryReferenceCode: res.referenceCode,
        inquiryLocalQueueId: res.inquiryId,
        notes: payload.personalNote,
      });

      return { success: true, referenceCode: res.referenceCode };
    },
    [allRecommendations, activeCountryProducers, madeInSerbiaProducers, scheduleItem]
  );

  const isAfterSunset = React.useMemo(() => {
    try {
      const h = new Date().getHours();
      return h >= 20 || h < 6; // After 8 PM or before 6 AM
    } catch {
      return false;
    }
  }, []);

  const isCountrySelectorVisible =
    currentScreen === 'country-selector' ||
    (HIDE_COUNTRY_LANDING_CARDS && currentScreen === 'landing');

  const companionContextValue = React.useMemo(
    () => ({
      language,
      openCompanion,
      triggerHaptic,
    }),
    [language, openCompanion]
  );

  return (
    <>
      <TravellersCompanionProvider value={companionContextValue}>
      <div 
        id="app-main-layout"
        className={`h-full max-h-full max-w-[420px] mx-auto relative overflow-hidden overscroll-x-contain flex flex-col font-sans select-none transition-all duration-1000 ${
          isCountrySelectorVisible
            ? 'bg-[#FAF9F5]'
            : `pt-[env(safe-area-inset-top,0px)] bg-brand-bg shadow-2xl border-x border-border-main ${isAfterSunset ? 'sepia-[0.025] saturate-[0.97]' : ''}`
        }`}
        style={isCountrySelectorVisible ? undefined : { transform: 'translate3d(0, 0, 0)' }}
      >
      {studioDraftPreview && currentScreen !== 'studio' && (
        <div
          data-testid="studio-draft-preview-banner"
          className="shrink-0 z-40 bg-[#1F2119] text-[#FAF9F5] px-2.5 py-1.5 border-b border-[#800020]/50 flex items-center justify-between gap-2 text-[11px]"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="px-1.5 py-0.5 rounded bg-[#800020] text-white font-mono text-[9.5px] font-bold uppercase tracking-wider shrink-0">
              Preview
            </span>
            <div className="inline-flex items-center bg-white/10 rounded-lg p-0.5 shrink-0">
              <button
                type="button"
                data-testid="preview-banner-switch-ES"
                disabled={isSwitchingDraftPreview}
                onClick={() => void handleSwitchDraftPreviewCountry('ES')}
                className={`px-2.5 py-0.5 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  studioDraftPreview.countryCode === 'ES'
                    ? 'bg-[#FAF9F5] text-[#1F2119]'
                    : 'text-[#FAF9F5]/80 hover:text-white'
                }`}
              >
                Spain
              </button>
              <button
                type="button"
                data-testid="preview-banner-switch-GR"
                disabled={isSwitchingDraftPreview}
                onClick={() => void handleSwitchDraftPreviewCountry('GR')}
                className={`px-2.5 py-0.5 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  studioDraftPreview.countryCode === 'GR'
                    ? 'bg-[#FAF9F5] text-[#1F2119]'
                    : 'text-[#FAF9F5]/80 hover:text-white'
                }`}
              >
                Greece
              </button>
              <button
                type="button"
                data-testid="preview-banner-switch-TR"
                disabled={isSwitchingDraftPreview}
                onClick={() => void handleSwitchDraftPreviewCountry('TR')}
                className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  studioDraftPreview.countryCode === 'TR'
                    ? 'bg-[#FAF9F5] text-[#1F2119]'
                    : 'text-[#FAF9F5]/80 hover:text-white'
                }`}
              >
                Turkey
              </button>
              <button
                type="button"
                data-testid="preview-banner-switch-IT"
                disabled={isSwitchingDraftPreview}
                onClick={() => void handleSwitchDraftPreviewCountry('IT')}
                className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  studioDraftPreview.countryCode === 'IT'
                    ? 'bg-[#FAF9F5] text-[#1F2119]'
                    : 'text-[#FAF9F5]/80 hover:text-white'
                }`}
              >
                Italy
              </button>
            </div>
            {isSwitchingDraftPreview && (
              <span className="text-[10px] text-[#D4B675] truncate">Loading…</span>
            )}
          </div>
          <button
            type="button"
            data-testid="preview-banner-back-to-studio"
            onClick={() => handleExitStudioDraftPreview(true)}
            className="px-2.5 py-1 rounded-lg bg-[#FAF9F5]/12 hover:bg-[#FAF9F5]/22 text-[#FAF9F5] font-semibold text-[10.5px] shrink-0 transition-colors cursor-pointer"
          >
            ← Studio
          </button>
        </div>
      )}
      <AnimatePresence mode="wait">
        {isCountrySelectorVisible && (
          <CountrySelectorScreen
            key="country-selector"
            initialCountryId={selectedCountryId}
            initialUpcomingCountryId={deepLinkedUpcomingCountryId}
            onClearInitialUpcomingCountry={() => setDeepLinkedUpcomingCountryId(null)}
            playOpeningAnimation={openingAnimationPending}
            onOpeningAnimationComplete={handleOpeningAnimationComplete}
            language={language}
            setLanguage={setLanguage}
            isPreviewMode={isPreviewMode && (isAdmin || hasAuthorizedStudioSession)}
            onEmblemTap={handleStudioEmblemTap}
            triggerHaptic={triggerHaptic}
            onSelectCountry={(countryId) => {
              setStudioDraftPreview(null);
              setOpeningAnimationPending(false);
              selectedCountryIdRef.current = countryId;
              setSelectedCountryId(countryId);
              setPersistedCountryId(countryId);
              setSelectedRecId(null);
              setSelectedCollectionId(null);
              setActiveJourneyOrigin(null);
              setSessionItineraryOriginRef(null);
              clearSessionItineraryOriginRef();
              const hasSavedLang = (() => {
                try {
                  return Boolean(safeStorage.getItem(PREFERRED_LANGUAGE_STORAGE_KEY));
                } catch {
                  return false;
                }
              })();
              if (countryId === 'hungary' && language === 'sr' && !hasSavedLang && !hasCampaignLangOverrideRef.current) {
                languageRef.current = 'hu';
                setLanguageState('hu');
              }
              navigateToScreen('home', { countryIdOverride: countryId });
            }}
          />
        )}

        {!HIDE_COUNTRY_LANDING_CARDS && currentScreen === 'landing' && (
          <LandingScreen 
            key={`landing-${selectedCountryId}`}
            selectedCountryId={selectedCountryId}
            onOpenCountrySelector={
              isPreviewMode || shouldShowPublicCountrySelector()
                ? () => {
                    triggerHaptic(8);
                    navigateToScreen('country-selector');
                  }
                : undefined
            }
            onStart={() => {
              navigateToScreen('home');
            }} 
            onEmblemTap={handleStudioEmblemTap}
            onExploreOffline={!isOnline && userFacingRecommendations.length > 0
              ? () => {
                  setShowOnboarding(false);
                  navigateToScreen('explore');
                }
              : undefined}
            onNavigateToProfile={() => {
              navigateToScreen('profile');
            }}
            language={language}
            setLanguage={setLanguage}
            seasonalTips={
              selectedCountryId === 'serbia'
                ? SEASONAL_TIPS
                : selectedCountryId === 'montenegro'
                  ? MONTENEGRO_SEASONAL_TIPS
                  : selectedCountryId === 'croatia'
                    ? CROATIA_SEASONAL_TIPS
                    : selectedCountryId === 'hungary'
                      ? HUNGARY_SEASONAL_TIPS
                      : selectedCountryId === 'spain'
                        ? SPAIN_SEASONAL_TIPS
                        : selectedCountryId === 'greece'
                          ? GREECE_SEASONAL_TIPS
                          : selectedCountryId === 'turkey'
                            ? TURKEY_SEASONAL_TIPS
                            : selectedCountryId === 'italy'
                              ? ITALY_SEASONAL_TIPS
                              : []
            }
            landingImage={landingImage}
            triggerHaptic={triggerHaptic}
            hasUnreadBadge={appBadgeSummary.hasWelcomeBadge}
          />
        )}

        {currentScreen === 'home' && (
          <HomeScreen 
            key="home"
            selectedCountryId={selectedCountryId}
            onOpenCountrySelector={() => {
              triggerHaptic(8);
              navigateToScreen('country-selector');
            }}
            onSwitchToSerbia={() => {
              triggerHaptic(8);
              selectedCountryIdRef.current = 'serbia';
              setSelectedCountryId('serbia');
              setPersistedCountryId('serbia');
              setSelectedRecId(null);
              setSelectedCollectionId(null);
              setActiveJourneyOrigin(null);
              setSessionItineraryOriginRef(null);
              clearSessionItineraryOriginRef();
              navigateToScreen('home', { replace: true, countryIdOverride: 'serbia' });
            }}
            likedIds={activeCountryLikedIds}
            onToggleLike={toggleLike}
            language={language}
            setLanguage={setLanguage}
            recommendations={welcomeCarouselRecommendations}
            allRecommendations={
              studioDraftPreview && studioDraftPreview.countryId === selectedCountryId
                ? studioDraftPreview.recs
                : allRecommendations
            }
            onNavigateToProfile={() => navigateToScreen('profile')}
            onOpenQuickPlans={() => {
              triggerHaptic(8);
              setOpenQuickPlansSignal((n) => n + 1);
              navigateToScreen('plan');
            }}
            onBackToLanding={() => {
              triggerHaptic(8);
              navigateToScreen('country-selector');
            }}
            seasonalTips={
              selectedCountryId === 'serbia'
                ? SEASONAL_TIPS
                : selectedCountryId === 'montenegro'
                  ? MONTENEGRO_SEASONAL_TIPS
                  : selectedCountryId === 'croatia'
                    ? CROATIA_SEASONAL_TIPS
                    : selectedCountryId === 'hungary'
                      ? HUNGARY_SEASONAL_TIPS
                      : selectedCountryId === 'spain'
                        ? SPAIN_SEASONAL_TIPS
                        : selectedCountryId === 'greece'
                          ? GREECE_SEASONAL_TIPS
                          : selectedCountryId === 'turkey'
                            ? TURKEY_SEASONAL_TIPS
                            : selectedCountryId === 'italy'
                              ? ITALY_SEASONAL_TIPS
                              : []
            }
            onSelectRec={handleSelectRec}
            vibeSettings={currentArchetype.targetVibe}
            orbitX={orbitX}
            orbitY={orbitY}
            isCustomOrbit={customOrbit !== null}
            ratings={ratings}
            lowSignalMode={lowSignalMode}
            onToggleLowSignal={toggleLowSignalMode}
            onEmblemTap={handleStudioEmblemTap}
            onOpenExternalLink={handleOpenPendingExternalLink}
            triggerHaptic={triggerHaptic}
            budget={budget}
            time={time}
            isSeasonalGreetingReady={true}
            publicPrivileges={publicPrivileges}
            onOpenPrivatePrivileges={() => {
              triggerHaptic(8);
              setIsPrivatePrivilegesOpen(true);
            }}
            publicPrivateEscapes={publicPrivateEscapes}
            visitorPrivateEscapeInquiries={visitorPrivateEscapeInquiries}
            onOpenPrivateEscapes={() => {
              triggerHaptic(8);
              const pendingStage3 = visitorPrivateEscapeInquiries.find(
                (i) => i.disclosure_stage === 'stage_3_proposal'
              );
              setPrivateEscapesInitialTab(pendingStage3 ? 'requests' : 'offers');
              // 3C-B3: Opening Private Escapes from Home must NEVER implicitly auto-focus/auto-read
              // a Stage 3 offer before the visitor explicitly selects/views it.
              setPrivateEscapesInitialInquiryId(null);
              setIsPrivateEscapesOpen(true);
            }}
            personalRequestsEnabled={personalRequestsEnabled}
            onOpenPersonalRequest={handleOpenPersonalRequest}
            onOpenCompanion={handleOpenIntroCards}
          />
        )}

        {currentScreen === 'collection' && (() => {
          const targetCountryCode = countryIdToIsoCode(selectedCountryId);
          const allowUnpublishedPreview = canPreviewUnpublishedCollection({
            isDevBuild: Boolean(import.meta.env.DEV),
            isAdmin,
            hasAuthorizedStudioSession,
            isSuperAdmin: studioPreviewScope.isSuperAdmin,
            authorizedCountries: studioPreviewScope.authorizedCountries,
            targetCountryCode,
            hasPreviewParam: isPreviewMode,
          });
          const resolved = resolvePublicCollectionById(
            selectedCollectionId || '',
            editorialCollections,
            allowUnpublishedPreview,
            {
              countryCode: targetCountryCode,
              isLiveAuthoritative: collectionsIsLive,
            }
          );
          return (
            <EditorialCollectionViewer
              key="collection"
              collection={resolved.collection}
              knownPillars={editorialPillars}
              selectedCountryId={selectedCountryId}
              blockedAsUnpublished={resolved.blockedAsUnpublished}
              isPreviewMode={allowUnpublishedPreview}
              isLoading={isLoadingCollections}
              language={language}
              onChangeLanguage={(nextLang) => {
                setLanguage(nextLang);
                if (typeof window !== 'undefined' && selectedCollectionId) {
                  const canonicalPath = buildCanonicalCollectionPath({
                    countryId: selectedCountryId,
                    lang: nextLang,
                    collectionSlugOrId: resolved.collection?.slug || selectedCollectionId,
                    includePreview: Boolean(
                      resolved.collection?.isPublished === false && allowUnpublishedPreview
                    ),
                  });
                  window.history.replaceState(window.history.state, document.title, canonicalPath);
                }
              }}
              allRecommendations={allowUnpublishedPreview ? allRecommendations : userFacingRecommendations}
              scheduledRecIds={new Set(resolvedScheduledItems.map((item: any) => String(item.id)))}
              onSelectRec={handleSelectRec}
              onInquireRec={activeCountryHasLocalPartners ? openDirectConciergeForRecommendation : undefined}
              onAddToPlanner={(rec) => {
                triggerHaptic(10);
                scheduleItem(rec, getDestinationTodayIso(selectedCountryId), true);
              }}
              onOpenExplore={() => {
                triggerHaptic(8);
                navigateToScreen('explore');
              }}
            />
          );
        })()}

        {currentScreen === 'details' && selectedRec && (
          <DetailsScreen 
            key="details"
            selectedCountryId={selectedCountryId}
            recommendation={selectedRec}
            journeyOrigin={effectiveJourneyOrigin}
            onClearJourneyOrigin={() => {
              setActiveJourneyOrigin(null);
              setSessionItineraryOriginRef(null);
              clearSessionItineraryOriginRef();
            }}
            language={language}
            isLiked={activeCountryLikedIds.has(String(selectedRec.id).trim())}
            onToggleLike={() => toggleLike(selectedRec.id)}
            onBack={handleBackFromDetails}
            onSchedule={(date, preventRedirect) => scheduleItem(selectedRec, date, preventRedirect)}
            onNavigate={(screen: string) => navigateToScreen(screen as AppScreen)}
            onRemove={() => removeScheduledItem(selectedRec.id)}
            rating={ratings[selectedRec.id]}
            onSaveRating={(vibe: any, tags: string[]) => saveRating(selectedRec.id, vibe, tags)}
            vibeSettings={currentArchetype.targetVibe}
            onSelectRec={handleSelectRec}
            lowSignalMode={lowSignalMode}
            allRecommendations={
              studioDraftPreview && studioDraftPreview.countryId === selectedCountryId
                ? studioDraftPreview.recs
                : isPreviewMode || currentScreen === 'studio'
                  ? allRecommendations
                  : userFacingRecommendations
            }
            isAdminPreview={isPreviewMode || isAdmin}
            onOpenConcierge={
              activeCountryHasLocalPartners
                ? (rec: Recommendation, note?: string) => openDirectConciergeForRecommendation(rec, note)
                : undefined
            }
            onConfirmAccuracy={() => handleOpenAccuracyModal(selectedRec)}
            onNestedModalStateChange={handleDetailNestedModalStateChange}
            onExploreRecoveryPlans={(rec: Recommendation) => {
              const fallbackCenter = getCountryConfig(selectedCountryId).defaultCenter;
              const fallbackLabel =
                selectedCountryId === 'serbia'
                  ? 'Belgrade'
                  : selectedCountryId === 'montenegro'
                    ? 'Podgorica, Montenegro'
                    : selectedCountryId === 'croatia'
                      ? 'Zagreb, Croatia'
                      : selectedCountryId === 'hungary'
                        ? 'Budapest, Hungary'
                        : getCountryConfig(selectedCountryId).brandTitle.replace(/^IDEMO\s+/i, '');
              const coords = rec.coordinates && rec.coordinates.lat !== 0 && rec.coordinates.lng !== 0
                ? rec.coordinates
                : fallbackCenter;
              const pace = rec.medicalClinic?.recoveryPace === 'indoor_uv_safe' ? 'indoor_uv_safe' : 'gentle_calm';
              setMedicalRecoveryAnchor({
                originLabel: getLocalizedValue(rec, 'location', language) || rec.location || fallbackLabel,
                coords,
                recoveryPace: pace,
                clinicTitle: getLocalizedValue(rec, 'title', language) || rec.title,
              });
              triggerHaptic(10);
              navigateToScreen('plan');
            }}
            madeInSerbiaProducers={
              selectedCountryId === 'serbia' || selectedCountryId === 'montenegro' || selectedCountryId === 'croatia' || selectedCountryId === 'hungary'
                ? activeCountryProducers
                : []
            }
            onOpenMadeInSerbiaProducer={
              selectedCountryId === 'serbia' || selectedCountryId === 'montenegro' || selectedCountryId === 'croatia' || selectedCountryId === 'hungary'
                ? handleOpenMadeInSerbiaProducer
                : undefined
            }
            publicPrivileges={publicPrivileges}
            onOpenPrivatePrivileges={() => {
              triggerHaptic(8);
              setIsPrivatePrivilegesOpen(true);
            }}
            triggerHaptic={triggerHaptic}
          />
        )}

        {currentScreen === 'plan' && (
          <PlanScreen 
            key="plan"
            selectedCountryId={selectedCountryId}
            scheduledItems={resolvedScheduledItems}
            likedIds={activeCountryLikedIds}
            onToggleLike={toggleLike}
            language={language}
            setLanguage={setLanguage}
            onEmblemTap={handleStudioEmblemTap}
            currentArchetype={currentArchetype}
            sortedMonths={sortedMonths}
            onSelectRec={handleSelectRec}
            onUpdateDate={updateScheduledDate}
            onRemove={removeScheduledItem}
            onExplore={() => { triggerHaptic(8); navigateToScreen('explore'); }}
            onAddBundle={addBundleToPlan}
            onAddBundleWithOrigin={addBundleToPlanWithOrigin}
            lowSignalMode={lowSignalMode}
            allRecommendations={userFacingRecommendations}
            budget={budget}
            time={time}
            days={days}
            timeOfDay={timeOfDay}
            selectedCats={selectedCats}
            orbitX={orbitX}
            orbitY={orbitY}
            hasAppliedMoodOrbit={customOrbit !== null}
            currentWeather={currentWeather}
            openQuickPlansSignal={openQuickPlansSignal}
            recoveryAnchor={medicalRecoveryAnchor}
            onClearRecoveryAnchor={() => setMedicalRecoveryAnchor(null)}
            onApplyMoodOrbit={(x: number, y: number, b: number, tVal: number) => {
              setHasRecalibratedInSession(true);
              setCustomOrbit({ orbitX: x, orbitY: y });
              setBudget(b);
              setTime(tVal);
              try {
                safeStorage.setItem('idemo_profile_applied_v1', 'true');
                safeStorage.setItem('idemo_custom_orbit_v1', JSON.stringify({
                  isCustom: true,
                  orbitX: x,
                  orbitY: y,
                  budget: b,
                  time: tVal
                }));
              } catch (err) {
                console.warn('Failed to persist Mood Orbit from Planner:', err);
              }
            }}
            onOpenMadeInSerbiaProducer={
              selectedCountryId === 'serbia' || selectedCountryId === 'montenegro' || selectedCountryId === 'croatia' || selectedCountryId === 'hungary'
                ? handleOpenMadeInSerbiaProducer
                : undefined
            }
            onOpenIntroCards={handleOpenIntroCards}
            personalRequestsEnabled={personalRequestsEnabled}
            onOpenPersonalRequest={handleOpenPersonalRequest}
            personalRequestRevision={personalRequestRevision}
            visitorPrivateEscapeInquiries={visitorPrivateEscapeInquiries}
            onOpenPrivateEscapeInquiry={(inquiryId: string) => {
              triggerHaptic(8);
              setPrivateEscapesInitialTab('requests');
              setPrivateEscapesInitialInquiryId(inquiryId);
              setIsPrivateEscapesOpen(true);
            }}
            initialPlanTab={initialPlanTab}
            initialPlanTabNonce={initialPlanTabNonce}
            triggerHaptic={triggerHaptic}
          />
        )}

        {currentScreen === 'explore' && (
          <ExploreScreen 
            key="explore"
            selectedCountryId={selectedCountryId}
            language={language}
            setLanguage={setLanguage}
            onEmblemTap={handleStudioEmblemTap}
            persistedState={exploreViewStateRef.current}
            onPersistState={(nextState: any) => {
              exploreViewStateRef.current = nextState;
            }}
            recommendations={rankedRecommendations}
            likedIds={activeCountryLikedIds}
            onToggleLike={toggleLike}
            onNavigateToProfile={() => navigateToScreen('profile')}
            onSelectRec={handleSelectRec}
            currentArchetype={currentArchetype}
            vibeSettings={currentArchetype.targetVibe}
            ratings={ratings}
            lowSignalMode={lowSignalMode}
            onToggleLowSignal={toggleLowSignalMode}
            recordCategoryViewSignal={recordCategoryViewSignal}
            recordQRScanSignal={recordQRScanSignal}
            recordMapOpenSignal={recordMapOpenSignal}
            lpeProfile={lpeProfile}
            currentWeather={currentWeather}
            setCurrentWeather={handleManualWeatherChange}
            currentDayOfWeek={currentDayOfWeek}
            setCurrentDayOfWeek={setCurrentDayOfWeek}
            currentTimeMinutes={currentTimeMinutes}
            setCurrentTimeMinutes={setCurrentTimeMinutes}
            proximityReference={proximityReference}
            setProximityReference={setProximityReference}
            maxWalkingDistanceKm={maxWalkingDistanceKm}
            setMaxWalkingDistanceKm={setMaxWalkingDistanceKm}
            showEverything={showEverything}
            setShowEverything={setShowEverything}
            allRecommendationsLength={userFacingRecommendations.length}
            budget={budget}
            time={time}
            days={days}
            selectedCats={selectedCats}
            orbitX={orbitX}
            orbitY={orbitY}
            hasAppliedMoodOrbit={customOrbit !== null}
            onApplyMoodOrbit={(x: number, y: number, b: number, tVal: number) => {
              setHasRecalibratedInSession(true);
              setCustomOrbit({ orbitX: x, orbitY: y });
              setBudget(b);
              setTime(tVal);
              try {
                safeStorage.setItem('idemo_profile_applied_v1', 'true');
                safeStorage.setItem('idemo_custom_orbit_v1', JSON.stringify({
                  isCustom: true,
                  orbitX: x,
                  orbitY: y,
                  budget: b,
                  time: tVal
                }));
              } catch (err) {
                console.warn('Failed to persist Mood Orbit from Explore:', err);
              }
            }}
            madeInSerbiaProducers={activeCountryProducers}
            onOpenIntroCards={handleOpenIntroCards}
            allRecommendations={userFacingRecommendations}
            editorialCollections={editorialCollections.filter(
              (c) => String(c.countryCode || '').trim().toUpperCase() === activeCountryIsoCode
            )}
            editorialPillars={editorialPillars}
            onSelectCollection={handleOpenCollectionFromExplore}
            onSubmitMadeInSerbiaEnquiry={handleSubmitMadeInSerbiaEnquiry}
            onOpenPlanner={() => {
              triggerHaptic(8);
              navigateToScreen('plan');
            }}
            personalRequestsEnabled={personalRequestsEnabled}
            onOpenPersonalRequest={handleOpenPersonalRequest}
            triggerHaptic={triggerHaptic}
          />
        )}

        {currentScreen === 'partners' && (
          <PartnerPortalErrorBoundary
            key="partners-boundary"
            language={language}
            countryId={selectedCountryId}
            onReturnHome={() => navigateToScreen('home')}
          >
            <React.Suspense key="partners" fallback={<div className="min-h-[60vh] flex items-center justify-center font-mono text-xs text-brand-charcoal/40 animate-pulse">Loading...</div>}>
              <PartnersScreen
                selectedCountryId={selectedCountryId}
                allRecommendations={allRecommendations}
                language={language}
                setLanguage={setLanguage}
                onEmblemTap={handleStudioEmblemTap}
                triggerHaptic={triggerHaptic}
                onNavigateToProfile={() => navigateToScreen('profile')}
                onSelectRec={handleSelectRec}
                onNavigate={(screen: string) => navigateToScreen(screen as AppScreen)}
                isPartnerInviteMode={isPartnerInviteSession}
              />
            </React.Suspense>
          </PartnerPortalErrorBoundary>
        )}

        {currentScreen === 'profile' && (
          <React.Suspense key="profile" fallback={<div className="min-h-[60vh] flex items-center justify-center font-mono text-xs text-brand-charcoal/40 animate-pulse">Loading...</div>}>
            <ProfileScreen
              selectedCountryId={selectedCountryId}
              language={language}
              setLanguage={setLanguage}
              budget={budget} setBudget={(b: number) => { setHasRecalibratedInSession(true); setBudget(b); }}
              time={time} setTime={(tVal: number) => { setHasRecalibratedInSession(true); setTime(tVal); }}
              days={days} setDays={setDays}
              timeOfDay={timeOfDay} setTimeOfDay={setTimeOfDay}
              selectedCats={selectedCats} setSelectedCats={(cats: any) => { setHasRecalibratedInSession(true); setSelectedCats(cats); }}
              recommendations={rankedRecommendations}
              onSelectRec={handleSelectRec}
              ratings={ratings}
              likedIds={activeCountryLikedIds}
              lowSignalMode={lowSignalMode}
              onToggleLowSignal={toggleLowSignalMode}
              onPurgeMemories={handlePurgeMemories}
              onResetOnboarding={handleResetOnboarding}
              onOpenIntroCards={handleOpenIntroCards}
              onTriggerAdmin={() => {
                if (import.meta.env.DEV) {
                  setShowAdminLogin(true);
                }
              }}
              onNavigate={(screen: string) => navigateToScreen(screen as AppScreen)}
              onAddCustomRecommendations={(recs: Recommendation[]) => {
                setCustomRecommendations(prev => {
                  const updated = [...prev];
                  for (const r of recs) {
                    if (!updated.some(item => item.id === r.id)) {
                      updated.push(r);
                    }
                  }
                  try {
                    safeStorage.setItem('idemo_custom_recommendations_v1', JSON.stringify(updated));
                  } catch (e) {
                    console.warn(e);
                  }
                  return updated;
                });
              }}
              orbitX={orbitX}
              orbitY={orbitY}
              onOrbitChange={(x: number, y: number, b?: number, t?: number) => {
                setHasRecalibratedInSession(true);
                setCustomOrbit({ orbitX: x, orbitY: y });
                if (typeof b === 'number') setBudget(b);
                if (typeof t === 'number') setTime(t);

                try {
                  safeStorage.setItem('idemo_custom_orbit_v1', JSON.stringify({
                    isCustom: true,
                    orbitX: x,
                    orbitY: y,
                    budget: b ?? budget,
                    time: t ?? time
                  }));
                } catch (err) {
                  console.warn('Failed to persist custom orbit:', err);
                }
              }}
              confirmedAccuracyRecs={confirmedAccuracyRecs}
              onConfirmAccuracy={(exp: any) => handleOpenAccuracyModal(exp)}
            />
          </React.Suspense>
        )}
      </AnimatePresence>

      {/* Bottom Navigation: 6 Equal Segments Layout (Strictly hidden on Country Selector, Landing, Partner Mode & Review Spaces) */}
      {!isCountrySelectorVisible && currentScreen !== 'landing' && currentScreen !== 'country-selector' && currentScreen !== 'partners' && currentScreen !== 'opening-review' && (
        <nav className="fixed bottom-0 left-0 right-0 max-w-[420px] mx-auto bg-white/90 backdrop-blur-xl border-t border-border-main px-2 xs:px-3 pt-3.5 pb-[max(2.25rem,env(safe-area-inset-bottom))] z-[110] rounded-t-[40px] shadow-[0_-8px_40px_rgba(0,0,0,0.08)]">
          {/* 6 Equal Segments Grid: Segments 1-4 for consumer icons, Segment 5 empty, Segment 6 for partner icon */}
          <div className="grid grid-cols-6 items-center w-full">
            {/* Segment 1: Home */}
            <div className="flex items-center justify-center">
              <NavButton icon={<CustomHomeIcon size={24} />} label={t.home} active={currentScreen === 'home'} onClick={() => { triggerHaptic(8); navigateToScreen('home'); }} />
            </div>

            {/* Segment 2: My Profile */}
            <div className="flex items-center justify-center">
              <NavButton icon={<CustomProfileIcon size={24} />} label={t.profile} active={currentScreen === 'profile'} onClick={() => { triggerHaptic(8); navigateToScreen('profile'); }} />
            </div>

            {/* Segment 3: Explore */}
            <div className="flex items-center justify-center">
              <NavButton icon={<CustomExploreIcon size={24} />} label={t.explore} active={currentScreen === 'explore'} onClick={() => { triggerHaptic(8); navigateToScreen('explore'); }} />
            </div>

            {/* Segment 4: Planner */}
            <div className="flex items-center justify-center">
              <NavButton icon={<CustomPlannerIcon size={24} />} label={t.plan} active={currentScreen === 'plan'} onClick={() => { triggerHaptic(8); navigateToScreen('plan'); }} showIndicator={appBadgeSummary.hasVisitorPlannerDot} />
            </div>

            {/* Segment 5: Empty Spacer Segment */}
            <div className="flex items-center justify-center" aria-hidden="true" />

            {/* Segment 6: Partner Portal */}
            <div className="flex items-center justify-center">
              <NavButton 
                icon={<CustomPartnersIcon size={24} />} 
                label={t.partners || 'Partners'} 
                active={false} 
                onClick={() => { triggerHaptic(8); navigateToScreen('partners'); }} 
                isQuiet={true}
                showIndicator={hasPartnerUnseenBadge}
              />
            </div>
          </div>
        </nav>
      )}

      {/* Unified Real Server-Backed Direct Concierge Sheet (Single Pipeline via PlanCard) */}
      <AnimatePresence>
        {directConciergeTarget && (
          <React.Fragment key="unified-direct-concierge-sheet">
            <motion.div
              data-testid="direct-concierge-backdrop"
              className="fixed inset-0 bg-black/55 backdrop-blur-xs z-[500]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDirectConciergeTarget(null)}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              data-testid="direct-concierge-sheet"
              className="fixed bottom-0 left-0 right-0 max-w-[440px] mx-auto bg-[#FAF9F5] border-t border-[#E5E3DB] rounded-t-[28px] z-[510] shadow-2xl flex flex-col max-h-[90vh] overflow-hidden pb-[env(safe-area-inset-bottom,0px)]"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 26, stiffness: 240 }}
            >
              <div className="px-5 pt-3.5 pb-2.5 border-b border-[#E5E3DB] flex items-center justify-between gap-3 bg-[#FAF9F5] shrink-0">
                <div className="min-w-0">
                  <p className="text-[10px] font-sans font-extrabold uppercase tracking-[0.2em] text-[#800020]">
                    {CONCIERGE_T[language]?.desk || CONCIERGE_T.en.desk}
                  </p>
                  <p className="text-[12.5px] font-sans text-[#5C5E54] truncate">
                    {getLocalizedValue(directConciergeTarget.recommendation, 'title', language) || directConciergeTarget.recommendation.title}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="direct-concierge-close-btn"
                  onClick={() => setDirectConciergeTarget(null)}
                  aria-label={CONCIERGE_T[language]?.close || 'Close'}
                  className="min-w-[44px] min-h-[44px] -mr-2 rounded-full flex items-center justify-center text-[#5C5E54] hover:text-[#1D1F19] hover:bg-[#EFECE4] cursor-pointer text-[16px] font-bold"
                >
                  ✕
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 no-scrollbar">
                <React.Suspense
                  fallback={
                    <div className="py-10 text-center text-[13px] font-sans text-[#6C6A5D]">
                      {language === 'sr' ? 'Učitavanje konsijerž formulara…' : 'Loading Concierge form…'}
                    </div>
                  }
                >
                  <PlanCard
                    key={`direct-concierge-${directConciergeTarget.recommendation.id}`}
                    item={{
                      ...directConciergeTarget.recommendation,
                      scheduledDate:
                        directConciergeTarget.recommendation.scheduledDate ||
                        getDestinationTodayIso(selectedCountryId),
                    }}
                    language={language}
                    onRemove={() => setDirectConciergeTarget(null)}
                    onUpdateDate={(id, date) => updateScheduledDate(id, date)}
                    onSelectRec={(recId) => {
                      setDirectConciergeTarget(null);
                      handleSelectRec(recId);
                    }}
                    orbTime={time}
                    orbBudget={budget}
                    lowSignalMode={lowSignalMode}
                    autoOpenInquiry={true}
                    initialNote={directConciergeTarget.initialNote}
                    hideRemoveButton={true}
                    onSubmissionSuccess={(rec, effectiveDate) => {
                      // Silently add confirmed server-backed inquiry to Planner for ongoing 4-stage tracking
                      scheduleItem(rec, effectiveDate, true);
                    }}
                  />
                </React.Suspense>
              </div>
            </motion.div>
          </React.Fragment>
        )}
      </AnimatePresence>

      {/* All-Country Partner Private Openings Modal */}
      <PrivatePrivilegesModal
        isOpen={isPrivatePrivilegesOpen}
        onClose={() => setIsPrivatePrivilegesOpen(false)}
        countryName={findCountryConfigStrict(selectedCountryId)?.name?.en || activeCountryIsoCode}
        countryCode={activeCountryIsoCode}
        privileges={publicPrivileges}
        allRecommendations={allRecommendations}
        isSr={language === 'sr'}
        onInquirySubmitted={() => {
          void refreshPublicPrivileges();
        }}
      />

      {/* Gate 3C Private Escapes Visitor Modal (Strict 4-Stage Disclosure) */}
      <PrivateEscapesVisitorModal
        isOpen={isPrivateEscapesOpen}
        onClose={() => setIsPrivateEscapesOpen(false)}
        language={language}
        countryCode={activeCountryIsoCode}
        offers={publicPrivateEscapes}
        inquiries={visitorPrivateEscapeInquiries}
        initialTab={privateEscapesInitialTab}
        initialInquiryId={privateEscapesInitialInquiryId}
        onDataChanged={() => {
          void refreshPrivateEscapesData();
        }}
      />

      {/* Hidden Admin Verification Popup dialog */}
      <AnimatePresence>
        {import.meta.env.DEV && showAdminLogin && (
          <React.Suspense key="admin-login-dialog" fallback={null}>
            <AdminAccessDialog 
              language={language}
              onSuccess={() => {
                if (import.meta.env.DEV) {
                  setShowAdminLogin(false);
                  setIsAdmin(true);
                }
              }}
              onClose={() => setShowAdminLogin(false)}
            />
          </React.Suspense>
        )}
      </AnimatePresence>

      {/* CEMS ACCURACY CONFIRMATION OVERLAY MODAL */}
      <AnimatePresence>
        {accuracyModalOpen && accuracySelectedItem && (
          <React.Fragment key="cems-accuracy-modal">
            {/* Backdrop */}
            <motion.div 
              className="fixed inset-0 bg-black/60 backdrop-blur-md z-[700]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleCloseAccuracyModal}
            />
            {/* Modal Container */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 30 }}
              className="fixed inset-x-4 top-16 bottom-24 max-w-[400px] mx-auto bg-brand-bg rounded-[32px] border border-border-main p-6 z-[710] shadow-2xl flex flex-col justify-between overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-border-main/50 pb-4 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent-teal" />
                  <span className="text-[10px] font-mono font-black uppercase tracking-widest text-[#44463C]">
                    {language === 'sr' ? 'CEMS VERIFIKACIJA' : language === 'zh' ? 'CEMS 信息校验' : 'CEMS VERIFICATION'}
                  </span>
                </div>
                <button 
                  onClick={handleCloseAccuracyModal}
                  className="w-7 h-7 rounded-full bg-white border border-border-main/60 flex items-center justify-center text-brand-charcoal/60 hover:text-brand-charcoal active:scale-90 transition-all cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Content Panel (Scrollable) */}
              <div className="flex-1 overflow-y-auto py-5 no-scrollbar space-y-5 text-left">
                {accuracyQuestionStep === 1 && (() => {
                  const accuracyRecFull = (allRecommendations && accuracySelectedItem)
                    ? (allRecommendations.find((r: any) => r.id === accuracySelectedItem.id) || accuracySelectedItem)
                    : accuracySelectedItem;

                  return (
                    <div className="space-y-4 animate-fade-in">
                      <div className="space-y-1">
                        <span className="text-[10px] font-mono font-extrabold uppercase text-[#6C5A4D] tracking-wider">
                          {accuracySelectedItem.visited || (language === 'sr' ? 'PREPORUKA' : language === 'zh' ? '推荐地点' : 'RECOMMENDATION')}
                        </span>
                        <h4 className="font-serif text-lg font-black text-brand-charcoal leading-snug">
                          {accuracyRecFull.title}
                        </h4>
                      </div>

                      {/* Key Place Details Being Verified */}
                      <div className="bg-white/80 border border-border-main/50 rounded-2xl p-3.5 space-y-2 text-[11px]">
                        <div className="text-[9.5px] font-mono font-extrabold uppercase text-brand-charcoal/50 tracking-wider">
                          {language === 'sr' ? 'PODACI ZA PROVERU' : language === 'zh' ? '待核对事实数据' : 'PLACE DETAILS TO VERIFY'}
                        </div>
                        <div className="grid grid-cols-1 gap-1.5 text-brand-charcoal">
                          {accuracyRecFull.location && (
                            <div className="flex items-center gap-2">
                              <span className="text-accent-teal font-bold shrink-0">📍</span>
                              <span className="font-medium truncate">{accuracyRecFull.location}</span>
                            </div>
                          )}
                          {accuracyRecFull.estimatedCost && (
                            <div className="flex items-center gap-2">
                              <span className="text-accent-teal font-bold shrink-0">💶</span>
                              <span className="font-medium">{accuracyRecFull.estimatedCost}</span>
                            </div>
                          )}
                          {(accuracyRecFull.operatingHours || accuracyRecFull.duration) && (
                            <div className="flex items-center gap-2">
                              <span className="text-accent-teal font-bold shrink-0">⏱</span>
                              <span className="font-medium">{accuracyRecFull.operatingHours || accuracyRecFull.duration}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="p-3.5 bg-white/60 border border-border-main/40 rounded-2xl space-y-1">
                        <h5 className="text-[12px] font-serif font-bold text-brand-charcoal leading-snug">
                          {language === 'sr' ? 'Da li su podaci o ovom mestu i dalje tačni?' : language === 'zh' ? '该地点的各项信息目前依然准确吗？' : 'Are the details for this place still accurate?'}
                        </h5>
                        <p className="text-[10px] leading-relaxed text-brand-charcoal/60">
                          {language === 'sr'
                            ? 'Potvrdite da li su radno vreme, cene i lokacija i dalje tačni. Vaša potvrda direktno pomaže kustosima i putnicima.'
                            : language === 'zh'
                              ? '请确认营业时间、消费价格与位置信息是否依然准确。您的客观反馈直接协助编辑部与旅行者。'
                              : 'Confirm whether the hours, prices, and location remain accurate. Your feedback directly helps curators and travelers.'}
                        </p>
                      </div>

                      {/* Quiet Confirmation Choices */}
                      <div className="space-y-2 pt-2">
                        <button
                          onClick={() => {
                            triggerHaptic(5);
                            setAccuracyAnswers(prev => ({ ...prev, accurate: 'Yes' }));
                            // Yes is a quiet confirmation signal
                            const timestamp = new Date().toISOString();
                            const recId = accuracySelectedItem.id;

                            // ANTI-ABUSE: One submission per recommendation per device per 24 hours
                            const now = Date.now();
                            const existingConf = confirmedAccuracyRecs[recId];
                            if (existingConf && existingConf.timestamp) {
                              const confTime = new Date(existingConf.timestamp).getTime();
                              const diffHrs = (now - confTime) / (1000 * 60 * 60);
                              if (diffHrs < 24) {
                                alert(
                                  language === 'sr' 
                                    ? 'Već ste poslali potvrdu za ovu lokaciju u poslednja 24 sata.' 
                                    : language === 'zh' 
                                    ? '您在过去 24 小时内已提交过该地点的验证。' 
                                    : 'You have already submitted a confirmation for this location in the last 24 hours.'
                                );
                                setAccuracyModalOpen(false);
                                return;
                              }
                            }

                            // ANTI-ABUSE: Ignore identical duplicate submissions
                            let list: any[] = [];
                            try {
                              const saved = safeStorage.getItem('idemo_editorial_observations_v1');
                              list = saved ? JSON.parse(saved) : [];
                            } catch (e) {
                              console.warn(e);
                            }

                            const isDuplicate = list.some((s: any) => 
                              s.recId === recId && 
                              s.category === 'Yes' && 
                              s.note === ''
                            );

                            if (isDuplicate) {
                              console.log("Ignored identical duplicate submission");
                              setAccuracyQuestionStep('success');
                              setTimeout(() => {
                                setAccuracyModalOpen(false);
                              }, 2500);
                              return;
                            }

                            const updatedConfirmations = {
                              ...confirmedAccuracyRecs,
                              [recId]: {
                                timestamp,
                                result: 'Yes'
                              }
                            };
                            setConfirmedAccuracyRecs(updatedConfirmations);
                            try {
                              safeStorage.setItem('idemo_accuracy_confirmations_v1', JSON.stringify(updatedConfirmations));
                            } catch (e) {
                              console.warn("Storage failed:", e);
                            }

                            // Add to CEMS Editorial Inbox
                            try {
                              list.push({
                                id: 'sub-' + Math.random().toString(36).substring(2, 9),
                                recId,
                                recTitle: accuracyRecFull.title || accuracySelectedItem.title,
                                category: 'Yes',
                                note: '',
                                language,
                                appVersion: '1.0.0',
                                timestamp,
                                status: 'New'
                              });
                              safeStorage.setItem('idemo_editorial_observations_v1', JSON.stringify(list));
                            } catch (e) {
                              console.warn(e);
                            }

                            setAccuracyQuestionStep('success');
                            setTimeout(() => {
                              setAccuracyModalOpen(false);
                            }, 2500);
                          }}
                          className="w-full p-4 bg-white hover:bg-white/80 border border-border-main rounded-2xl flex items-center justify-between text-left active:scale-[0.99] transition-all cursor-pointer group shadow-sm"
                        >
                          <div className="space-y-0.5">
                            <span className="text-[12.5px] font-bold text-brand-charcoal flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-[#2E7D32]" />
                              {language === 'sr' ? 'Da, sve je tačno' : language === 'zh' ? '是的，准确无误' : "Yes, it's accurate"}
                            </span>
                            <span className="text-[10px] text-brand-charcoal/50 block font-medium">
                              {language === 'sr' ? 'Radno vreme, cene i lokacija u potpunosti odgovaraju' : language === 'zh' ? '营业时间、价格与位置完全符合事实' : 'Hours, price & location match reality'}
                            </span>
                          </div>
                          <span className="text-brand-charcoal/30 group-hover:text-brand-charcoal transition-colors">➔</span>
                        </button>

                        <button
                          onClick={() => {
                            triggerHaptic(5);
                            setAccuracyAnswers(prev => ({ ...prev, accurate: 'Mostly' }));
                            setAccuracyQuestionStep(2);
                          }}
                          className="w-full p-4 bg-white hover:bg-white/80 border border-border-main rounded-2xl flex items-center justify-between text-left active:scale-[0.99] transition-all cursor-pointer group shadow-sm"
                        >
                          <div className="space-y-0.5">
                            <span className="text-[12.5px] font-bold text-brand-charcoal flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-[#E65100]" />
                              {language === 'sr' ? 'Uglavnom tačno' : language === 'zh' ? '基本准确' : 'Mostly accurate'}
                            </span>
                            <span className="text-[10px] text-brand-charcoal/50 block font-medium">
                              {language === 'sr' ? 'Mala odstupanja (npr. neznatno promenjene cene ili radno vreme)' : language === 'zh' ? '基本符合，仅有微小价格或时段变动' : 'Minor variations in prices, hours, or description'}
                            </span>
                          </div>
                          <span className="text-brand-charcoal/30 group-hover:text-brand-charcoal transition-colors">➔</span>
                        </button>

                        <button
                          onClick={() => {
                            triggerHaptic(5);
                            setAccuracyAnswers(prev => ({ ...prev, accurate: 'NeedsUpdate' }));
                            setAccuracyQuestionStep(2);
                          }}
                          className="w-full p-4 bg-white hover:bg-white/80 border border-border-main rounded-2xl flex items-center justify-between text-left active:scale-[0.99] transition-all cursor-pointer group shadow-sm"
                        >
                          <div className="space-y-0.5">
                            <span className="text-[12.5px] font-bold text-brand-charcoal flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-[#C62828]" />
                              {language === 'sr' ? 'Nešto treba ažurirati' : language === 'zh' ? '信息需要更新' : 'Something needs updating'}
                            </span>
                            <span className="text-[10px] text-brand-charcoal/50 block font-medium">
                              {language === 'sr' ? 'Važna promena radnog vremena, cena, lokacije ili zatvoreno' : language === 'zh' ? '营业时间、价格、位置有重大变动或已停业' : 'Important changes in hours, prices, location, or status'}
                            </span>
                          </div>
                          <span className="text-brand-charcoal/30 group-hover:text-brand-charcoal transition-colors">➔</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}

                  {accuracyQuestionStep === 2 && (
                    <div className="space-y-4 animate-fade-in">
                      <div className="space-y-1">
                        <span className="text-[10px] font-mono font-extrabold uppercase text-[#6C5A4D] tracking-wider">
                          {language === 'sr' ? 'ČINJENIČNA DETEKCIJA' : language === 'zh' ? '精准指出待更新项' : 'FACTUAL CHECKLIST'}
                        </span>
                        <h4 className="font-serif text-base font-black text-brand-charcoal">
                          {language === 'sr' ? 'Šta je potrebno ažurirati?' : language === 'zh' ? '哪些信息需要更新？' : 'What needs to be updated?'}
                        </h4>
                      </div>

                      {/* Chip Multi-select Layout */}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {[
                          { id: 'hours', label_en: 'Opening hours', label_sr: 'Radno vreme', label_zh: '营业时间' },
                          { id: 'price', label_en: 'Price details', label_sr: 'Cene', label_zh: '价格变动' },
                          { id: 'contact', label_en: 'Contact info', label_sr: 'Kontakt podaci', label_zh: '联系方式' },
                          { id: 'location', label_en: 'Location / Address', label_sr: 'Adresa / Lokacija', label_zh: '地理位置' },
                          { id: 'perm_closed', label_en: 'Closed permanently', label_sr: 'Trajno zatvoreno', label_zh: '永久停业' },
                          { id: 'temp_closed', label_en: 'Temporarily closed', label_sr: 'Privremeno zatvoreno', label_zh: '暂停营业' },
                          { id: 'desc', label_en: 'Description', label_sr: 'Tekst / Opis', label_zh: '描述内容' },
                          { id: 'photos', label_en: 'Photos', label_sr: 'Slike / Galerija', label_zh: '实景照片' },
                          { id: 'other', label_en: 'Other', label_sr: 'Drugo / Ostalo', label_zh: '其它' }
                        ].map(chip => {
                          const chipLabel = language === 'sr' ? chip.label_sr : language === 'zh' ? chip.label_zh : chip.label_en;
                          const isSelected = accuracyAnswers.categories.includes(chipLabel);
                          return (
                            <button
                              key={chip.id}
                              onClick={() => {
                                triggerHaptic(3);
                                setAccuracyAnswers(prev => {
                                  const updated = prev.categories.includes(chipLabel)
                                    ? prev.categories.filter(c => c !== chipLabel)
                                    : [...prev.categories, chipLabel];
                                  return { ...prev, categories: updated };
                                });
                                if (chip.id === 'other') {
                                  setShowAccuracyNoteField(true);
                                }
                              }}
                              className={`px-3 py-2 rounded-full text-[11px] font-bold uppercase tracking-wider border transition-all active:scale-95 cursor-pointer flex items-center gap-1.5 ${
                                isSelected
                                  ? 'bg-[#2E7D32]/5 text-[#1B5E20] border-[#1B5E20]'
                                  : 'bg-white text-brand-charcoal/70 border-border-main/60 hover:border-brand-charcoal/30'
                              }`}
                            >
                              <span>{chipLabel}</span>
                              {isSelected && <span className="text-[9.5px]">✓</span>}
                            </button>
                          );
                        })}
                      </div>

                      {/* Optional Note Trigger / Note Input Field */}
                      {!showAccuracyNoteField ? (
                        <button
                          type="button"
                          onClick={() => setShowAccuracyNoteField(true)}
                          className="text-[10px] font-extrabold uppercase tracking-widest text-[#6C5A4D] hover:text-[#4e4036] flex items-center gap-1 py-1 cursor-pointer"
                        >
                          + {language === 'sr' ? 'Dodaj belešku kustosu' : language === 'zh' ? '添加附加备注说明' : 'Add custom note to editors'}
                        </button>
                      ) : (
                        <div className="space-y-1.5 animate-fade-in pt-1">
                          <label className="text-[9.5px] uppercase tracking-wider text-brand-charcoal/50 font-extrabold block">
                            {language === 'sr' ? 'Detalji (maksimalno 200 karaktera)' : language === 'zh' ? '详细备注（最多200字）' : 'Additional Details (Max 200 Characters)'}
                          </label>
                          <textarea
                            value={accuracyAnswers.note}
                            onChange={(e) => {
                              const val = e.target.value.slice(0, 200);
                              setAccuracyAnswers(prev => ({ ...prev, note: val }));
                            }}
                            placeholder={
                              language === 'sr' 
                                ? 'Unesite tačne podatke ako su vam poznati...' 
                                : language === 'zh' 
                                ? '请输入正确的商家信息或发现的事实误差...' 
                                : 'Provide accurate details here...'
                            }
                            className="w-full p-3 bg-white border border-border-main rounded-2xl text-[12px] text-[#2D2D2D] placeholder-brand-charcoal/40 font-sans h-20 resize-none focus:outline-none focus:border-accent-teal"
                          />
                          <div className="flex justify-between text-[9px] text-brand-charcoal/40 font-mono font-bold px-1">
                            <span>{language === 'sr' ? 'Samo činjenice' : language === 'zh' ? '限客观事实' : 'Factual updates only'}</span>
                            <span>{accuracyAnswers.note.length}/200</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {accuracyQuestionStep === 'success' && (
                    <div className="py-8 text-center space-y-6 animate-fade-in flex flex-col items-center">
                      <div className="w-14 h-14 rounded-full bg-[#E8F5E9] border border-[#1B5E20]/20 flex items-center justify-center text-[#1B5E20] text-xl font-bold shadow-sm">
                        ✓
                      </div>

                      <div className="space-y-2 max-w-[280px]">
                        <h4 className="font-serif text-base font-black text-brand-charcoal leading-snug">
                          {language === 'sr' ? 'Potvrda uspešno poslata' : language === 'zh' ? '校准校对提交成功' : 'Verification Received'}
                        </h4>
                        <p className="text-[12px] leading-relaxed text-brand-charcoal/60">
                          {language === 'sr'
                            ? 'Hvala vam. Pomogli ste nam da održimo tačnost IDEMO baze preporuka.'
                            : language === 'zh'
                              ? '感谢您的客观测定。您已协助独立编辑部保持 IDEMO 甄选信息的严密与精确。'
                              : 'Thank you. You have helped us keep IDEMO accurate.'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Controls */}
                <div className="border-t border-border-main/50 pt-4 shrink-0 flex gap-2">
                  {accuracyQuestionStep === 1 && (
                    <button
                      onClick={() => setAccuracyModalOpen(false)}
                      className="w-full h-11 rounded-xl bg-brand-pearl border border-border-main/60 hover:bg-brand-pearl/80 text-brand-charcoal text-[10px] uppercase tracking-widest font-extrabold active:scale-95 transition-all cursor-pointer"
                    >
                      {language === 'sr' ? 'Odustani' : language === 'zh' ? '取消' : 'Cancel'}
                    </button>
                  )}

                  {accuracyQuestionStep === 2 && (
                    <>
                      <button
                        onClick={() => {
                          triggerHaptic(3);
                          setAccuracyQuestionStep(1);
                        }}
                        className="w-1/3 h-11 rounded-xl bg-brand-pearl border border-border-main/60 hover:bg-brand-pearl/80 text-brand-charcoal text-[10px] uppercase tracking-widest font-extrabold active:scale-95 transition-all cursor-pointer"
                      >
                        {language === 'sr' ? 'Nazad' : language === 'zh' ? '上一步' : 'Back'}
                      </button>
                      <button
                        onClick={handleConfirmAccuracySubmit}
                        disabled={accuracyAnswers.categories.length === 0 && accuracyAnswers.note.trim().length === 0}
                        className={`w-2/3 h-11 rounded-xl text-[10px] uppercase tracking-widest font-extrabold active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          (accuracyAnswers.categories.length > 0 || accuracyAnswers.note.trim().length > 0)
                            ? 'bg-[#2E7D32] text-white hover:bg-[#1B5E20]'
                            : 'bg-brand-charcoal/15 text-brand-charcoal/40 cursor-not-allowed'
                        }`}
                      >
                        {language === 'sr' ? 'Pošalji' : language === 'zh' ? '提交校准' : 'Submit'}
                      </button>
                    </>
                  )}

                  {accuracyQuestionStep === 'success' && (
                    <button
                      onClick={() => {
                        triggerHaptic(5);
                        handleCloseAccuracyModal();
                      }}
                      className="w-full h-11 rounded-xl bg-brand-charcoal text-white hover:bg-brand-charcoal/90 text-[10px] uppercase tracking-widest font-extrabold active:scale-95 transition-all cursor-pointer"
                    >
                      {language === 'sr' ? 'Zatvori' : language === 'zh' ? '返回探索' : 'Return to Journey'}
                    </button>
                  )}
                </div>
              </motion.div>
            </React.Fragment>
          )}
        </AnimatePresence>

      {/* Hidden Admin Executive Campaign Dashboard overlay */}
      <AnimatePresence>
        {import.meta.env.DEV && isAdmin && (
          <React.Suspense key="admin-dashboard-overlay" fallback={null}>
            <AdminDashboard 
              language={language}
              onClose={() => setIsAdmin(false)}
            customRecommendations={customRecommendations}
            onUpdateCustomRecommendations={(recs) => {
              setCustomRecommendations(recs);
              try {
                safeStorage.setItem('idemo_custom_recommendations_v1', JSON.stringify(recs));
              } catch (e) {
                console.warn('Could not save custom recommendations:', e);
              }
            }}
            modifiedRecommendations={modifiedRecommendations}
            onUpdateModifiedRecommendations={(mods) => {
              setModifiedRecommendations(mods);
              try {
                safeStorage.setItem('idemo_modified_recommendations_v1', JSON.stringify(mods));
              } catch (e) {
                console.warn('Could not save modified recommendations:', e);
              }
            }}
            deletedRecommendationIds={deletedRecommendationIds}
            onUpdateDeletedRecommendationIds={(deleted) => {
              setDeletedRecommendationIds(deleted);
              try {
                safeStorage.setItem('idemo_deleted_recommendations_v1', JSON.stringify(deleted));
              } catch (e) {
                console.warn('Could not save deleted recommendations:', e);
              }
            }}
            allRecommendations={adminAllRecommendations}
            landingImage={landingImage}
            onUpdateLandingImage={handleUpdateLandingImage}
            editorialStatuses={editorialStatuses}
            onUpdateEditorialStatuses={handleUpdateEditorialStatuses}
            renderRecommendationCard={(item: any, onClick: () => void) => {
              const t = TRANSLATIONS[language] || TRANSLATIONS['en'];
              return (
                <div 
                  onClick={onClick}
                  className="relative h-[480px] w-[310px] rounded-[20px] overflow-hidden shadow-2xl border border-[#E2DFD6] bg-[#EFECE3] cursor-pointer flex-shrink-0 transition-transform duration-300 hover:scale-[1.02]"
                >
                  {lowSignalMode ? (
                    <div className="w-full h-full bg-[#EFECE3] flex flex-col items-center justify-center p-6 pb-28 text-center select-none">
                      <span className="text-[24px] mb-2 font-serif opacity-40 text-[#2D3025]">✦</span>
                      <span className="text-xs uppercase tracking-[0.2em] font-black text-[#2D3025] leading-snug px-6">{getLocalizedValue(item, 'title', language)}</span>
                      <span className="text-[11px] font-mono tracking-wider text-[#5C5A4D] uppercase mt-4 bg-[#FAF9F5] px-3.5 py-1.5 rounded-full border border-[#D8D3C8] font-bold">Bandwidth Optimized</span>
                    </div>
                  ) : (
                    <LazyImage 
                      src={item.image} 
                      alt={getLocalizedValue(item, 'title', language)} 
                      containerClassName="w-full h-full bg-[#EFECE3]"
                      className="w-full h-full object-cover object-center" 
                      fallbackNode={
                        <div className="w-full h-full bg-[#EFECE3] flex flex-col items-center justify-center p-6 pb-28 text-center select-none text-[#6E6C60]">
                          <span className="font-serif text-base tracking-wide opacity-70">{formatCategory(item.category, t)}</span>
                        </div>
                      }
                      isAdminPreview={true}
                    />
                  )}
                  
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent p-5 flex flex-col justify-end text-white text-left pointer-events-none">
                    <div className="flex justify-between items-start mb-auto w-full">
                      <div className="flex flex-col items-start gap-1.5 animate-fade-in-slow">
                        <span className="text-[12px] uppercase tracking-widest text-[#FFF] bg-[#8A1F1F] px-2.5 py-1 rounded-md font-bold leading-none">{formatCategory(item.category, t)}</span>
                        {item.badge && (
                          <div className="origin-top-left">
                            <PremiumBadge type={item.badge} compact />
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="min-w-0 flex flex-col justify-end pr-[72px]">
                      <h3 className="text-xl font-serif leading-tight line-clamp-2 text-white">{getLocalizedValue(item, 'title', language)}</h3>
                      <div className="mt-2.5 flex items-center gap-2 opacity-90">
                         <div className="h-[1.5px] w-4 bg-white shrink-0" />
                         <span className="text-[12px] uppercase tracking-widest truncate font-extrabold">{t.explore_narrative}</span>
                      </div>
                    </div>
                  </div>

                  <MiniMoodGrid
                    coordinateX={item.coordinateX}
                    coordinateY={item.coordinateY}
                    language={language}
                    className="absolute bottom-3 right-3 z-20"
                  />
                </div>
              );
            }}
            renderDetailsScreen={(rec: any, onBack: () => void) => (
              <DetailsScreen 
                selectedCountryId={selectedCountryId}
                recommendation={rec}
                language={language}
                isLiked={activeCountryLikedIds.has(String(rec.id).trim())}
                onToggleLike={() => toggleLike(rec.id)}
                onBack={onBack}
                onSchedule={(date, preventRedirect) => scheduleItem(rec, date, preventRedirect)}
                onNavigate={(screen: string) => navigateToScreen(screen as AppScreen)}
                onRemove={() => removeScheduledItem(rec.id)}
                rating={ratings[rec.id]}
                onSaveRating={(vibe: any, tags: string[]) => saveRating(rec.id, vibe, tags)}
                vibeSettings={currentArchetype.targetVibe}
                onSelectRec={handleSelectRec}
                lowSignalMode={lowSignalMode}
                allRecommendations={userFacingRecommendations}
                isAdminPreview={true}
                onConfirmAccuracy={() => handleOpenAccuracyModal(rec)}
                onNestedModalStateChange={handleDetailNestedModalStateChange}
              />
            )}
          />
          </React.Suspense>
        )}
      </AnimatePresence>

      {/* Network Connectivity Toast Overlays (Proposal 2) */}
      <AnimatePresence>
        {networkToast && (
          <motion.div
            key="network-toast"
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className="absolute top-20 left-4 right-4 z-[99] flex justify-center pointer-events-none"
          >
            <div className={`px-4 py-2 w-full max-w-[340px] text-[10px] font-mono tracking-wider uppercase font-semibold text-center border rounded-full backdrop-blur-md shadow-[0_10px_25px_rgba(0,0,0,0.1)] flex items-center justify-center gap-2 ${
              networkToast === 'online' 
                ? 'bg-[#1E2E20]/95 border-emerald-500/20 text-emerald-400' 
                : 'bg-amber-950/95 border-amber-500/20 text-amber-400'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${networkToast === 'online' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400 animate-pulse'}`} />
              <span>
                {networkToast === 'online' 
                  ? (language === 'sr' ? 'Veza uspostavljena • Online' : language === 'zh' ? '网络已连接 • 在线模式' : 'Network link secured • Online') 
                  : (language === 'sr' ? 'Sistem u lokalu • Ofline' : language === 'zh' ? '本地缓存运行 • 离线模式' : 'Operating in local cache • Offline')
                }
              </span>
            </div>
          </motion.div>
        )}
        {actionToast && (
          <motion.div
            key="action-toast"
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className="absolute top-20 left-4 right-4 z-[100] flex justify-center pointer-events-none"
          >
            <div className="px-4 py-2.5 w-full max-w-[340px] text-[10.5px] font-mono tracking-wider uppercase font-bold text-center border rounded-full backdrop-blur-md shadow-[0_10px_25px_rgba(0,0,0,0.15)] flex items-center justify-center gap-2 bg-[#1E2E20]/95 border-emerald-500/20 text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>{actionToast}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* First-Ever Launch Offline Guard (only shown if zero local recommendations exist while offline) */}
      {!isOnline && allRecommendations.length === 0 && (
        <div className="fixed inset-0 z-[120] bg-[#F5F4EE] flex items-center justify-center p-6 text-center">
          <div className="max-w-xs w-full bg-white rounded-3xl p-7 shadow-xl border border-brand-charcoal/10 space-y-4">
            <div className="text-[10px] font-black tracking-[0.2em] uppercase text-[#800020]">
              {getCountryConfig(selectedCountryId).brandTitle.toUpperCase()}
            </div>
            <h2 className="text-lg font-serif font-bold text-brand-charcoal leading-snug">
              Connect once to get IDEMO ready for offline use.
            </h2>
            <p className="text-xs text-brand-charcoal/70 leading-relaxed">
              {(COUNTRY_FOOTER_COPY[selectedCountryId] || COUNTRY_FOOTER_COPY.serbia).offlineBanner}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-[#800020] text-white text-xs font-bold uppercase tracking-widest active:scale-[0.98] transition-transform cursor-pointer"
            >
              Try Again
            </button>
          </div>
        </div>
      )}

      {/* Shared Personal Request Modal (reused across Welcome, Explore, Search empty state & My Planner) */}
      <PersonalRequestModal
        isOpen={personalRequestModalOpen}
        onClose={() => {
          setPersonalRequestModalOpen(false);
          setPersonalRequestRevision((n) => n + 1);
        }}
        countryCode={countryIdToIsoCode(selectedCountryId)}
        countryName={getCountryConfig(selectedCountryId).brandTitle.replace(/^IDEMO\s+/i, '')}
        language={language}
        onOpenPlanner={
          currentScreen === 'plan'
            ? undefined
            : () => {
                triggerHaptic(8);
                navigateToScreen('plan');
              }
        }
      />

      {/* External Link Safety Handoff & Return-to-IDEMO Sheet */}
      <AnimatePresence>
        {pendingExternalLink && (() => {
          let displayHost = pendingExternalLink;
          try {
            displayHost = new URL(pendingExternalLink).hostname.replace(/^www\./, '');
          } catch {}

          const copy = {
            en: {
              leavingTitle: 'Leaving IDEMO Guide',
              returnedTitle: 'External Site Opened',
              leavingDesc: 'This verified external site opens in a separate browser tab so IDEMO stays open right here.',
              returnedDesc: 'Finished viewing the external site? Tap below to continue right where you left off in IDEMO.',
              returnHint: 'To get back to IDEMO from the external site, tap Done / Back or close that tab — IDEMO stays open right underneath.',
              offlineWarn: 'You are currently offline. External pages require an active internet connection.',
              stayBtn: 'Back to IDEMO',
              returnBtn: 'Return to IDEMO',
              copyBtn: 'Copy Link',
              openBtn: 'Open Site',
              openAgainBtn: 'Open Again',
              copiedToast: 'Link copied to clipboard',
            },
            sr: {
              leavingTitle: 'Otvaranje spoljnog sajta',
              returnedTitle: 'Spoljni sajt je otvoren',
              leavingDesc: 'Ovaj provereni spoljni sajt se otvara u novoj kartici pregledača, dok IDEMO ostaje otvoren ovde.',
              returnedDesc: 'Završili ste pregled spoljnog sajta? Dodirnite ispod da nastavite tačno gde ste stali u IDEMO aplikaciji.',
              returnHint: 'Za povratak u IDEMO sa spoljnog sajta, dodirnite Gotovo / Nazad ili zatvorite tu karticu — IDEMO ostaje otvoren u pozadini.',
              offlineWarn: 'Trenutno ste oflajn. Spoljne stranice zahtevaju aktivnu internet vezu.',
              stayBtn: 'Nazad u IDEMO',
              returnBtn: 'Vrati se u IDEMO',
              copyBtn: 'Kopiraj link',
              openBtn: 'Otvori sajt',
              openAgainBtn: 'Otvori ponovo',
              copiedToast: 'Link kopiran u međuspremnik',
            },
            es: {
              leavingTitle: 'Abriendo sitio externo',
              returnedTitle: 'Sitio externo abierto',
              leavingDesc: 'Este sitio verificado se abre en otra pestaña para que IDEMO permanezca abierto aquí.',
              returnedDesc: '¿Terminaste de consultarlo? Toca abajo para volver exactamente donde estabas en IDEMO.',
              returnHint: 'Para volver a IDEMO desde el sitio externo, toca Listo / Atrás o cierra esa pestaña — IDEMO sigue abierto detrás.',
              offlineWarn: 'Estás sin conexión. Las páginas externas requieren acceso a internet.',
              stayBtn: 'Volver a IDEMO',
              returnBtn: 'Volver a IDEMO',
              copyBtn: 'Copiar enlace',
              openBtn: 'Abrir sitio',
              openAgainBtn: 'Abrir de nuevo',
              copiedToast: 'Enlace copiado al portapapeles',
            },
            de: {
              leavingTitle: 'Externe Website öffnen',
              returnedTitle: 'Externe Seite geöffnet',
              leavingDesc: 'Diese geprüfte externe Seite öffnet sich in einem neuen Tab, damit IDEMO hier geöffnet bleibt.',
              returnedDesc: 'Fertig gelesen? Tippen Sie unten, um direkt an dieser Stelle in IDEMO weiterzumachen.',
              returnHint: 'Um von der externen Seite zu IDEMO zurückzukehren, tippen Sie auf Fertig / Zurück oder schließen Sie den Tab — IDEMO bleibt dahinter geöffnet.',
              offlineWarn: 'Sie sind offline. Externe Seiten erfordern eine aktive Internetverbindung.',
              stayBtn: 'Zurück zu IDEMO',
              returnBtn: 'Zurück zu IDEMO',
              copyBtn: 'Link kopieren',
              openBtn: 'Seite öffnen',
              openAgainBtn: 'Erneut öffnen',
              copiedToast: 'Link in die Zwischenablage kopiert',
            },
            ru: {
              leavingTitle: 'Переход на внешний сайт',
              returnedTitle: 'Внешний сайт открыт',
              leavingDesc: 'Проверенный внешний сайт откроется в новой вкладке, а IDEMO останется открытым здесь.',
              returnedDesc: 'Закончили просмотр? Нажмите ниже, чтобы вернуться точно на то же место в IDEMO.',
              returnHint: 'Чтобы вернуться в IDEMO с внешнего сайта, нажмите Готово / Назад или закройте вкладку — IDEMO остаётся открытым здесь.',
              offlineWarn: 'Вы сейчас офлайн. Для внешних страниц требуется подключение к интернету.',
              stayBtn: 'Назад в IDEMO',
              returnBtn: 'Вернуться в IDEMO',
              copyBtn: 'Копировать',
              openBtn: 'Открыть сайт',
              openAgainBtn: 'Открыть снова',
              copiedToast: 'Ссылка скопирована',
            },
            zh: {
              leavingTitle: '打开外部网站',
              returnedTitle: '已打开外部网站',
              leavingDesc: '此经核验的外部网站将在新标签页打开，IDEMO 将保持在此处运行。',
              returnedDesc: '浏览完成后，点击下方即可直接回到刚才所在的 IDEMO 页面。',
              returnHint: '从外部网站返回 IDEMO 时，请点击“完成/返回”或关闭该标签页，IDEMO 始终保持在后台打开。',
              offlineWarn: '当前处于离线状态，外部网页需要联网访问。',
              stayBtn: '返回 IDEMO',
              returnBtn: '返回 IDEMO',
              copyBtn: '复制链接',
              openBtn: '打开网站',
              openAgainBtn: '再次打开',
              copiedToast: '链接已复制到剪贴板',
            },
          }[language as 'en' | 'sr' | 'es' | 'de' | 'ru' | 'zh'] || {
            leavingTitle: 'Leaving IDEMO Guide',
            returnedTitle: 'External Site Opened',
            leavingDesc: 'This verified external site opens in a separate browser tab so IDEMO stays open right here.',
            returnedDesc: 'Finished viewing the external site? Tap below to continue right where you left off in IDEMO.',
            returnHint: 'To get back to IDEMO from the external site, tap Done / Back or close that tab — IDEMO stays open right underneath.',
            offlineWarn: 'You are currently offline. External pages require an active internet connection.',
            stayBtn: 'Back to IDEMO',
            returnBtn: 'Return to IDEMO',
            copyBtn: 'Copy Link',
            openBtn: 'Open Site',
            openAgainBtn: 'Open Again',
            copiedToast: 'Link copied to clipboard',
          };

          const handleDirectExternalLaunch = (e: React.MouseEvent<HTMLAnchorElement>) => {
            triggerHaptic(8);
            // If running inside a native iOS/Android shell, prefer native in-app browser (SFSafariViewController / Chrome Custom Tabs) which includes a native Done/Back bar
            if (typeof window !== 'undefined' && (window.IDEMONative?.openInAppBrowser || window.FlutterInAppBrowser?.postMessage)) {
              e.preventDefault();
              routeOutboundAction({ url: pendingExternalLink, type: 'WEB', bypassHandoff: true, onToast: setToastMessage });
            }
            // Otherwise let the native <a target="_blank" rel="noopener noreferrer"> open without popup blocking, and keep IDEMO in Return-to-IDEMO state
            setExternalLinkLaunched(true);
          };

          return (
            <motion.div
              data-testid="external-handoff-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/45 backdrop-blur-md z-[150] flex items-center justify-center p-5"
              onClick={handleClosePendingExternalLink}
            >
              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-[#FAF9F5] border-2 border-[#E7E4DB] rounded-[28px] p-6 max-w-[360px] w-full text-center shadow-[0_24px_60px_rgba(0,0,0,0.24)] flex flex-col relative font-sans"
              >
                {/* Persistent top Back-to-IDEMO bar */}
                <div className="flex items-center justify-between -mt-1 mb-3 pb-2.5 border-b border-[#E7E4DB]">
                  <button
                    type="button"
                    data-testid="external-top-back-btn"
                    onClick={handleClosePendingExternalLink}
                    className="min-h-[44px] -ml-1.5 px-2.5 py-2 rounded-xl inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#800020] hover:bg-[#800020]/5 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <ArrowLeft size={15} />
                    <span>{externalLinkLaunched ? copy.returnBtn : copy.stayBtn}</span>
                  </button>
                  <span className="text-[10px] font-mono uppercase tracking-[0.16em] font-bold text-brand-charcoal/45">
                    IDEMO
                  </span>
                </div>

                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3.5 border shadow-sm ${
                  externalLinkLaunched
                    ? 'bg-[#800020] text-[#FAF9F5] border-[#800020]'
                    : 'bg-brand-charcoal text-white border-[#E7E4DB]'
                }`}>
                  {externalLinkLaunched ? <ArrowLeft size={20} /> : <ExternalLink size={20} className="text-[#FAF9F5]" />}
                </div>

                {pendingExternalLinkLabel && (
                  <p className="text-[10.5px] uppercase tracking-[0.16em] font-bold text-[#800020] mb-1">
                    {pendingExternalLinkLabel}
                  </p>
                )}

                <h3 className="font-serif text-[19px] font-bold text-brand-charcoal leading-snug mb-1.5">
                  {externalLinkLaunched ? copy.returnedTitle : copy.leavingTitle}
                </h3>

                <p className="text-[12.5px] text-brand-charcoal/75 leading-relaxed mb-3">
                  {externalLinkLaunched ? copy.returnedDesc : copy.leavingDesc}
                </p>

                <div className="bg-[#EAE8DF]/50 px-3 py-2.5 rounded-xl text-center border border-border-main/25 mb-3 select-all">
                  <div className="text-[12px] font-bold text-brand-charcoal">{displayHost}</div>
                  <div className="text-[10px] font-mono tracking-tight text-brand-charcoal/65 break-all mt-0.5">
                    {pendingExternalLink}
                  </div>
                </div>

                {!isOnline && (
                  <div className="p-2.5 bg-amber-50/70 border border-amber-200/50 rounded-xl mb-3 text-left">
                    <p className="text-[10.5px] text-amber-900 leading-normal font-medium">
                      {copy.offlineWarn}
                    </p>
                  </div>
                )}

                {!externalLinkLaunched && (
                  <p className="text-[11px] text-brand-charcoal/70 font-medium leading-relaxed mb-3">
                    {copy.returnHint}
                  </p>
                )}

                <p className="text-[9.5px] text-brand-charcoal/45 italic leading-snug mb-4">
                  "{branding.notAffiliatedDisclaimer}"
                </p>

                {externalLinkLaunched ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      data-testid="external-return-to-idemo-btn"
                      onClick={handleClosePendingExternalLink}
                      className="w-full min-h-[46px] py-3 px-4 rounded-full bg-[#800020] hover:bg-[#660019] text-[#FAF9F5] text-[12px] uppercase tracking-[0.14em] font-bold active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                    >
                      <ArrowLeft size={15} />
                      <span>{copy.returnBtn}</span>
                    </button>
                    <div className="flex gap-2">
                      <a
                        data-idemo-direct-outbound="true"
                        data-testid="external-open-again-link"
                        href={pendingExternalLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={handleDirectExternalLaunch}
                        className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-white hover:bg-[#EAE8DF]/50 border border-[#D5D3C8] text-brand-charcoal text-[11px] uppercase tracking-wider font-bold flex items-center justify-center gap-1.5 transition-all"
                      >
                        <span>{copy.openAgainBtn}</span>
                        <ExternalLink size={12} />
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          copyToClipboardSafely(pendingExternalLink).then(() => {
                            setToastMessage(copy.copiedToast);
                          });
                        }}
                        className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-[#F3F1ED] hover:bg-[#EAE8DF] border border-[#D5D3C8] text-brand-charcoal text-[11px] uppercase tracking-wider font-bold transition-all cursor-pointer"
                      >
                        {copy.copyBtn}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <a
                      data-idemo-direct-outbound="true"
                      data-testid="external-open-link"
                      href={pendingExternalLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleDirectExternalLaunch}
                      className="w-full min-h-[46px] py-3 px-4 rounded-full bg-[#800020] hover:bg-[#660019] text-[#FAF9F5] text-[12px] uppercase tracking-[0.14em] font-bold active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                    >
                      <span>{copy.openBtn}</span>
                      <ExternalLink size={14} />
                    </a>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        data-testid="external-stay-in-idemo-btn"
                        onClick={handleClosePendingExternalLink}
                        className="flex-1 min-h-[44px] py-2.5 px-3 text-[11px] uppercase tracking-wider font-bold text-brand-charcoal bg-white hover:bg-[#EAE8DF]/40 border border-[#D5D3C8] rounded-xl active:scale-[0.98] transition-all cursor-pointer"
                      >
                        {copy.stayBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          copyToClipboardSafely(pendingExternalLink).then(() => {
                            setToastMessage(copy.copiedToast);
                          });
                        }}
                        className="flex-1 min-h-[44px] py-2.5 px-3 text-[11px] uppercase tracking-wider font-bold text-brand-charcoal bg-[#F3F1ED] hover:bg-[#EAE8DF] border border-[#D5D3C8] rounded-xl active:scale-[0.98] transition-all cursor-pointer"
                      >
                        {copy.copyBtn}
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>

    {/* Visitor Handbook — Contextual Quick Help Bottom Sheet (A) + Illustrated Full Handbook (B) */}
    <TravellersCompanionModal
      isOpen={showOnboarding && currentScreen !== 'landing' && currentScreen !== 'country-selector'}
      mode={companionMode}
      language={language}
      countryId={selectedCountryId}
      personalRequestsEnabled={personalRequestsEnabled}
      hasStoredPersonalRequests={
        getStoredVisitorPersonalRequestsForCountry(countryIdToIsoCode(selectedCountryId)).length > 0
      }
      contextId={companionContextId}
      autoTurnToPageId={companionAutoTargetPage}
      returnDestination={companionReturnDest}
      openingNonce={companionOpeningNonce}
      onClose={() => handleCloseCompanion(false)}
      onOpenAllTopics={handleOpenAllTopicsFromQuickHelp}
      onAction={(actionId: CompanionActionId) => {
        triggerHaptic(8);
        onboardingBackHandlerRef.current = null;
        setShowOnboarding(false);
        setCompanionAutoTargetPage(null);
        setCompanionContextId(null);
        if (companionHistoryPushedRef.current) {
          companionHistoryPushedRef.current = false;
          if (typeof window !== 'undefined' && window.history?.state?.__idemoCompanionOpen) {
            try {
              const cleanedState = { ...(window.history.state || {}) };
              delete cleanedState.__idemoCompanionOpen;
              window.history.replaceState(cleanedState, '');
            } catch {}
          }
        }
        switch (actionId) {
          case 'start_exploring':
            navigateToScreen('home');
            window.setTimeout(() => {
              document.getElementById('recommendations-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 160);
            break;
          case 'try_mood_orbit':
            navigateToScreen('profile');
            break;
          case 'explore_experiences':
            navigateToScreen('explore');
            break;
          case 'view_saved_places':
            setInitialPlanTab('saved');
            setInitialPlanTabNonce((n) => n + 1);
            navigateToScreen('plan');
            break;
          case 'open_planner':
            setInitialPlanTab('itinerary');
            setInitialPlanTabNonce((n) => n + 1);
            navigateToScreen('plan');
            break;
          case 'make_personal_request':
            if (personalRequestsEnabled) {
              setPersonalRequestModalOpen(true);
            } else {
              navigateToScreen('explore');
            }
            break;
          case 'view_my_requests':
            setInitialPlanTab('itinerary');
            setInitialPlanTabNonce((n) => n + 1);
            navigateToScreen('plan');
            break;
          case 'view_useful_tips':
            navigateToScreen('home');
            window.setTimeout(() => {
              document.getElementById('home-cultural-briefings')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 220);
            break;
        }
      }}
    />
    </TravellersCompanionProvider>

    {/* Elegant printing portfolio - Hidden in web layout, visible only during print/PDF generation */}
    <div id="print-portfolio-element" className="hidden print:block font-sans antialiased text-[11px] leading-relaxed select-text">
      {/* Absolute Svg Artistic Watermarks */}
      <div className="absolute top-[12%] left-[4%] opacity-[0.035] pointer-events-none z-[-10] w-[140px]">
        <svg viewBox="0 0 100 150" fill="none" stroke="#2D3025" strokeWidth="0.5" className="w-full h-auto">
          <polygon points="50,15 25,45 75,45" />
          <line x1="38" y1="33" x2="45" y2="35" />
          <line x1="62" y1="33" x2="55" y2="35" />
          <line x1="50" y1="15" x2="50" y2="45" />
          <polygon points="35,45 65,45 75,100 25,100" />
          <line x1="30" y1="60" x2="20" y2="75" />
          <line x1="70" y1="60" x2="80" y2="75" />
          <line x1="35" y1="65" x2="65" y2="65" />
          <line x1="33" y1="75" x2="67" y2="75" />
          <line x1="30" y1="85" x2="70" y2="85" />
          <path d="M45,110 L50,115 L55,110 M40,120 L50,127 L60,120 M35,130 L50,140 L65,130" strokeWidth="0.4"/>
        </svg>
      </div>
      
      <div className="absolute top-[42%] right-[4%] opacity-[0.035] pointer-events-none z-[-10] w-[170px]">
        <svg viewBox="0 0 200 200" fill="none" stroke="#2D3025" strokeWidth="0.4" className="w-full h-auto">
          <circle cx="100" cy="100" r="15" strokeDasharray="2,2" />
          <circle cx="100" cy="100" r="30" />
          <circle cx="100" cy="100" r="45" strokeDasharray="4,2" />
          <circle cx="100" cy="100" r="60" />
          <circle cx="100" cy="100" r="75" strokeDasharray="6,3" />
          <circle cx="100" cy="100" r="90" />
          <path d="M100,25 L100,175" />
          <path d="M25,100 L175,100" />
          <path d="M47,47 L153,153" strokeDasharray="3,3" />
          <path d="M47,153 L153,47" strokeDasharray="3,3" />
          <circle cx="100" cy="100" r="5" fill="#2D3025" />
          <rect x="94" y="25" width="12" height="150" rx="4" strokeDasharray="1,1" />
          <path d="M10,100 Q 32.5,130 55,100 T 100,100 T 145,100 T 190,100" />
          <path d="M10,100 Q 32.5,70 55,100 T 100,100 T 145,100 T 190,100" strokeDasharray="2,2" />
        </svg>
      </div>

      <div className="absolute bottom-[10%] left-[8%] opacity-[0.035] pointer-events-none z-[-10] w-[150px]">
        <svg viewBox="0 0 120 120" fill="none" stroke="#2D3025" strokeWidth="0.5" className="w-full h-auto">
          <circle cx="60" cy="60" r="52" strokeDasharray="3,1" />
          <circle cx="60" cy="60" r="48" />
          <path d="M 45,85 C 45,75 50,70 50,65 C 50,60 42,58 40,50 C 38,42 45,35 55,33 C 65,31 75,37 77,48 C 78,54 75,56 73,59 C 71,62 76,65 74,72 C 72,78 68,82 65,85 Z" />
          <path d="M 40,50 L 37,53 L 41,55 L 39,58 L 43,60 M 42,65 C 44,70 48,72 50,72" />
          <path d="M 52,32 Q 55,27 60,30 Q 56,33 53,35" />
          <path d="M 58,30 Q 62,25 66,29 Q 62,32 59,34" />
          <path d="M 64,29 Q 69,26 71,31 Q 67,33 65,35" />
          <path d="M 69,32 Q 74,31 74,36 Q 70,37 69,37" />
          <path d="M 76,48 Q 83,46 81,54 Q 75,52 76,48 Z" />
          <path d="M 77,53 Q 86,55 83,62 Q 78,58 77,53 Z" />
          <path id="roman_txt_print" d="M 18,60 A 42,42 0 1,1 102,60" fill="none" stroke="none" />
          <text fontSize="5.5" fontFamily="serif" letterSpacing="1">
            <textPath href="#roman_txt_print" startOffset="5%">IMP CONSTANTINVS P F AVG</textPath>
          </text>
        </svg>
      </div>

      {/* Cyrillic Column Margin Label */}
      <div 
        className="absolute top-[2cm] right-[0.5cm] h-[85%] text-[10px] uppercase font-bold text-[#2D3025] opacity-[0.05] pointer-events-none z-[-5]"
        style={{
          writingMode: 'vertical-rl',
          textOrientation: 'mixed',
          letterSpacing: '0.9em',
          fontFamily: '"Playfair Display", serif'
        }}
      >
        {selectedCountryId === 'montenegro'
          ? (language === 'sr'
              ? 'CRNA GORA • BOKA • LOVĆEN • DURMITOR'
              : 'MONTENEGRO • BOKA • LOVĆEN • DURMITOR')
          : selectedCountryId === 'croatia'
            ? (language === 'sr'
                ? 'HRVATSKA • DUBROVNIK • SPLIT • ISTRA'
                : 'CROATIA • DUBROVNIK • SPLIT • ISTRIA')
            : selectedCountryId === 'hungary'
              ? (language === 'hu'
                  ? 'MAGYARORSZÁG • BUDAPEST • BALATON • TOKAJ'
                  : language === 'sr'
                    ? 'MAĐARSKA • BUDIMPEŠTA • BALATON • TOKAJ'
                    : 'HUNGARY • BUDAPEST • BALATON • TOKAJ')
              : selectedCountryId === 'turkey'
                ? (language === 'sr'
                    ? 'TURSKA • ISTANBUL • KAPADOKIJA • EFES'
                    : language === 'hu'
                      ? 'TÖRÖKORSZÁG • ISZTAMBUL • KAPPADÓKIA • EPHESZOSZ'
                      : 'TURKEY • ISTANBUL • CAPPADOCIA • EPHESUS')
                : selectedCountryId === 'spain'
                  ? 'SPAIN • MADRID • SEVILLE • BARCELONA'
                  : selectedCountryId === 'greece'
                    ? 'GREECE • ATHENS • CYCLADES • CRETE'
                    : selectedCountryId === 'italy'
                      ? 'ITALY • ROME • FLORENCE • VENICE'
                      : language === 'sr' 
                        ? 'СРБИЈА • БЕОГРАД • ВИНЧА • ТЕСЛА' 
                        : 'SERBIA • BELGRADE • VINCA • TESLA'}
      </div>

      {/* Crisp Header Box */}
      <div className="bg-white border border-[#E0DDD5] border-b-[3px] border-b-[#1E2E20] p-6 mb-6 rounded-lg relative">
        <div className="text-[8px] uppercase tracking-[0.4em] text-[#8F8B73] font-bold mb-1.5">
          {language === 'hu'
            ? 'IDEMO • SZEMÉLYES ÚTITERV'
            : language === 'sr'
              ? (selectedCountryId === 'croatia' ? 'IDEMO • OSOBNI PLAN PUTOVANJA' : selectedCountryId !== 'serbia' ? 'IDEMO • LIČNI PLAN PUTOVANJA' : 'ИДЕМО • ЛИЧНИ ПЛАН ПУТОВАЊА')
              : 'IDEMO • PERSONAL TRAVEL PLAN'}
        </div>
        <h1 className="font-serif text-[26px] font-bold text-[#1E2E20] tracking-tight leading-none mb-2">
          {selectedCountryId === 'montenegro'
            ? (language === 'sr' ? 'VAŠE LIČNO PUTOVANJE KROZ CRNU GORU' : 'YOUR PERSONAL MONTENEGRO JOURNEY')
            : selectedCountryId === 'croatia'
              ? (language === 'sr' ? 'VAŠE OSOBNO PUTOVANJE KROZ HRVATSKU' : 'YOUR PERSONAL CROATIA JOURNEY')
              : selectedCountryId === 'hungary'
                ? (language === 'hu' ? 'AZ ÖN SZEMÉLYES MAGYARORSZÁGI UTAZÁSA' : language === 'sr' ? 'VAŠE LIČNO PUTOVANJE KROZ MAĐARSKU' : 'YOUR PERSONAL HUNGARY JOURNEY')
                : selectedCountryId === 'turkey'
                  ? (language === 'hu' ? 'AZ ÖN SZEMÉLYES TÖRÖKORSZÁGI UTAZÁSA' : language === 'sr' ? 'VAŠE LIČNO PUTOVANJE KROZ TURSKU' : 'YOUR PERSONAL TURKEY JOURNEY')
                  : selectedCountryId === 'spain'
                    ? (language === 'sr' ? 'VAŠE LIČNO PUTOVANJE KROZ ŠPANIJU' : 'YOUR PERSONAL SPAIN JOURNEY')
                    : selectedCountryId === 'greece'
                      ? (language === 'sr' ? 'VAŠE LIČNO PUTOVANJE KROZ GRČKU' : 'YOUR PERSONAL GREECE JOURNEY')
                      : selectedCountryId === 'italy'
                        ? (language === 'sr' ? 'VAŠE LIČNO PUTOVANJE KROZ ITALIJU' : 'YOUR PERSONAL ITALY JOURNEY')
                        : (language === 'sr' ? 'ВАШЕ ЛИЧНО ПУТОВАЊЕ КРОЗ СРБИЈУ' : 'YOUR PERSONAL SERBIA JOURNEY')}
        </h1>
        <p className="text-[10px] italic text-[#5C5E54] max-w-[80%] leading-relaxed">
          {language === 'hu'
            ? (selectedCountryId === 'hungary'
                ? 'Személyre szabott, gondosan összeállított magyarországi útiterv kulturális felfedezőknek és látogatóknak.'
                : 'Személyre szabott, gondosan összeállított útiterv kulturális felfedezőknek és látogatóknak.')
            : language === 'sr' 
              ? 'Prilagođen i kalibrisan plan puta za posetioce – privatno, premium i lokalno vođeno.'
              : 'A premium, custom-calibrated travel plan for cultural explorers and visitors.'}
        </p>
      </div>

      {/* Metadata Details Row */}
      <div className="grid grid-cols-12 gap-5 mb-6">
        {/* Profile Card */}
        <div className="col-span-5 bg-white border-2 border-[#D5D3C8] rounded-xl p-5 flex flex-col justify-between shadow-xs">
          <div>
            <h2 className="font-serif text-[11.5px] font-extrabold text-[#5C5A4D] uppercase tracking-[0.18em] border-b-2 border-[#FAF9F5] pb-1.5 mb-2.5">
              {language === 'sr' ? 'ВАШ СТИЛ ПУТОВАЊА' : 'YOUR TRAVEL STYLE'}
            </h2>
            <h3 className="font-serif text-[16px] font-black text-[#1B5E20] leading-snug mb-3">
              {getDynamicStyle(language, selectedCats, days, budget, time).styleName}
            </h3>
            <div className="space-y-2">
              {getDynamicStyle(language, selectedCats, days, budget, time).whyBullets.map((bullet, idx) => (
                <div key={idx} className="flex items-start gap-2 text-[11.5px] text-brand-charcoal font-semibold leading-relaxed">
                  <span className="w-2 h-2 rounded-full bg-accent-teal flex-shrink-0 mt-1.5" />
                  <span>{bullet}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Calendar Card */}
        <div className="col-span-4 bg-white border border-[#E5E3DB] rounded-xl p-4 flex flex-col">
          <h2 className="font-serif text-[11px] font-bold text-[#1E2E20] uppercase tracking-[0.15em] border-b border-[#E0DDD5] pb-1.5 mb-2">
            {language === 'sr' ? 'КАЛЕНДАР ПУТОВАЊА' : 'SCHEDULED DATES'}
          </h2>
          <div className="flex-1 flex flex-col justify-center gap-1.5">
            {sortedMonths.slice(0, 1).map((m) => (
              <CalendarMonthView 
                key={`${m.year}-${m.month}`}
                year={m.year}
                month={m.month}
                highlightedDays={m.days}
                language={language}
              />
            ))}
            {sortedMonths.length > 1 && (
              <p className="text-[7.5px] text-[#8C8A7D] text-center italic mt-1">
                {language === 'sr' ? '*Додатни месеци планирани у наставку' : '*Additional months scheduled below'}
              </p>
            )}
          </div>
        </div>

        {/* Essential Protocol Card */}
        <div className="col-span-3 bg-white border border-[#E5E3DB] rounded-xl p-4">
          <h2 className="font-serif text-[11px] font-bold text-[#1E2E20] uppercase tracking-[0.15em] border-b border-[#E0DDD5] pb-1.5 mb-2.5">
            {language === 'sr' ? 'КЉУЧНЕ ИНФОРМАЦИЈЕ' : 'ESSENTIAL PROTOCOL'}
          </h2>
          <table className="w-full text-[9px]">
            <tbody>
              <tr className="border-b border-[#F3F1ED]">
                <td className="py-1 font-black text-[#8C8A7D] uppercase text-[7.5px] tracking-wider w-[40%]">
                  {language === 'sr' ? 'Валута' : 'Currency'}
                </td>
                <td className="py-1 text-[#2F3126]">
                  {selectedCountryId === 'hungary'
                    ? 'HUF (Ft Forint)'
                    : selectedCountryId === 'montenegro' || selectedCountryId === 'croatia'
                      ? 'EUR (€ Euro)'
                      : 'RSD (Srpski dinar)'}
                </td>
              </tr>
              <tr className="border-b border-[#F3F1ED]">
                <td className="py-1 font-black text-[#8C8A7D] uppercase text-[7.5px] tracking-wider">
                  {language === 'sr' ? 'Вр. зона' : 'Timezone'}
                </td>
                <td className="py-1 text-[#2F3126]">CET/CEST</td>
              </tr>
              <tr className="border-b border-[#F3F1ED]">
                <td className="py-1 font-black text-[#8C8A7D] uppercase text-[7.5px] tracking-wider">
                  {language === 'sr' ? 'Хитне службе' : 'Emergency'}
                </td>
                <td className="py-1 text-[#2F3126]">
                  {selectedCountryId === 'montenegro'
                    ? (language === 'sr'
                        ? '112 / 122 (Policija) / 123 (Vatrogasci) / 124 (Hitna)'
                        : '112 / 122 (Police) / 123 (Fire) / 124 (Ambulance)')
                    : selectedCountryId === 'croatia'
                      ? (language === 'sr'
                          ? '112 / 192 (Policija) / 193 (Vatrogasci) / 194 (Hitna) / 195 (More)'
                          : '112 / 192 (Police) / 193 (Fire) / 194 (Ambulance) / 195 (Sea Rescue)')
                      : selectedCountryId === 'hungary'
                        ? (language === 'hu'
                            ? '112 / 107 (Rendőrség) / 105 (Tűzoltóság) / 104 (Mentők)'
                            : language === 'sr'
                              ? '112 / 107 (Policija) / 105 (Vatrogasci) / 104 (Hitna)'
                              : '112 / 107 (Police) / 105 (Fire) / 104 (Ambulance)')
                        : (language === 'sr' 
                            ? '192 (Полиција) / 193 (Ватрогасци) / 194 (Хитна)' 
                            : '192 (Police) / 193 (Fire) / 194 (Ambulance)')}
                </td>
              </tr>
              <tr className="border-b border-[#F3F1ED]">
                <td className="py-1 font-black text-[#8C8A7D] uppercase text-[7.5px] tracking-wider">
                  {language === 'hu' ? 'Írásrendszer' : language === 'sr' ? 'Слово' : 'Alphabet'}
                </td>
                <td className="py-1 text-[#2F3126]">
                  {selectedCountryId === 'montenegro'
                    ? (language === 'sr' ? 'Latinica i ćirilica' : 'Latin & Cyrillic')
                    : selectedCountryId === 'croatia' || selectedCountryId === 'hungary'
                      ? (language === 'hu' ? 'Latin ábécé' : language === 'sr' ? 'Latinica' : 'Latin')
                      : (language === 'sr' ? 'Ћирилица' : 'Cyrillic & Latin')}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Scheduled list cards sorted chronologically */}
      <div className="mb-6">
        <h2 className="font-serif text-[12px] font-bold text-[#1E2E20] uppercase tracking-[0.15em] border-b border-[#E0DDD5] pb-1.5 mb-4">
          {language === 'sr' ? 'ХРОНОЛОШКИ ПЛАН И САТНИЦА' : 'YOUR ITINERARY'}
        </h2>
        
        <div className="space-y-3">
          {(() => {
            const printLegs = resolveConsecutiveJourneyLegs(
              resolvedScheduledItems,
              selectedCountryId,
              language
            );
            return [...resolvedScheduledItems]
            .sort((a: any, b: any) => {
              if (!a.scheduledDate) return 1;
              if (!b.scheduledDate) return -1;
              return new Date(a.scheduledDate).getTime() - new Date(b.scheduledDate).getTime();
            })
            .map((item: any, idx: number) => {
              const printLocaleMap: Record<string, string> = {
                sr: 'sr-RS',
                hu: 'hu-HU',
                de: 'de-DE',
                es: 'es-ES',
                ru: 'ru-RU',
                zh: 'zh-CN',
                en: 'en-US',
              };
              const printUi: Record<string, { flex: string; duration: string; transit: string; transport: string; cost: string; website: string; phone: string }> = {
                en: { flex: 'Flexible Schedule', duration: 'Duration', transit: 'Transit', transport: 'Transport', cost: 'Cost', website: 'Website', phone: 'Phone' },
                sr: { flex: 'Fleksibilan raspored', duration: 'Trajanje', transit: 'Tranzit', transport: 'Prevoz', cost: 'Budžet', website: 'Vebsajt', phone: 'Telefon' },
                hu: { flex: 'Rugalmas időbeosztás', duration: 'Időtartam', transit: 'Utazás', transport: 'Közlekedés', cost: 'Költség', website: 'Weboldal', phone: 'Telefon' },
                de: { flex: 'Flexibler Zeitplan', duration: 'Dauer', transit: 'Anreise', transport: 'Transport', cost: 'Kosten', website: 'Webseite', phone: 'Telefon' },
                es: { flex: 'Horario flexible', duration: 'Duración', transit: 'Traslado', transport: 'Transporte', cost: 'Presupuesto', website: 'Sitio web', phone: 'Teléfono' },
                ru: { flex: 'Гибкий график', duration: 'Длительность', transit: 'Дорога', transport: 'Транспорт', cost: 'Бюджет', website: 'Веб-сайт', phone: 'Телефон' },
                zh: { flex: '灵活安排', duration: '时长', transit: '路程', transport: '交通', cost: '费用', website: '网站', phone: '电话' },
              };
              const pUi = printUi[language] || printUi.en;
              const dateFormatted = item.scheduledDate 
                ? new Date(item.scheduledDate.split('T')[0].replace(/-/g, '/')).toLocaleDateString(printLocaleMap[language] || 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
                : pUi.flex;
              const localizedPrintDuration = item.duration ? getLocalizedValue(item, 'duration', language) : '';
              const localizedPrintCost = item.estimatedCost ? getLocalizedValue(item, 'estimatedCost', language) : '';
              const itemPrintLeg = printLegs.get(String(item.id).trim()) || null;
              const printLegSummary =
                itemPrintLeg && itemPrintLeg.hasExplicitJourneyContext
                  ? formatLegTravelSummary(itemPrintLeg, language, t, true)
                  : null;
              
              return (
                <div key={item.id} className="bg-white border border-[#E5E3DB] rounded-xl overflow-hidden itinerary-card">
                  <div className="bg-[#F8F7F4] border-b border-[#E5E3DB] px-4 py-2 flex justify-between items-center">
                    <span className="font-mono font-bold text-[#2E7D32] text-[10px]">#{idx + 1}</span>
                    <span className="font-bold text-[10px] text-[#1E2E20] uppercase tracking-wide">{dateFormatted}</span>
                  </div>
                  <div className="p-4 flex gap-5 animate-none">
                    <div className="flex-[1.2]">
                      <h4 className="font-serif text-[15px] font-bold text-[#1E2E20] mb-0.5">{getLocalizedValue(item, 'title', language)}</h4>
                      <p className="text-[8px] uppercase tracking-widest text-[#2E7D32] font-black mb-2">{formatCategory(item.category, t)}</p>
                      <p className="text-[9.5px] text-[#8C8A7D] mb-2.5">📍 {getLocalizedValue(item, 'location', language)}</p>
                      
                      <div className="flex flex-wrap gap-1.5">
                        {localizedPrintDuration && (
                          <span className="bg-[#F3F1ED] border border-[#E5E3DB] rounded px-2 py-0.5 text-[8.5px] font-medium text-[#5C5E54]">
                            🕒 {pUi.duration}: {localizedPrintDuration}
                          </span>
                        )}
                        {(() => {
                          const exportSafePrintTravelTime = resolvePrivacySafeExportTravelTime(
                            printLegSummary,
                            item.travelTime
                          );
                          return exportSafePrintTravelTime ? (
                            <span className="bg-[#F3F1ED] border border-[#E5E3DB] rounded px-2 py-0.5 text-[8.5px] font-medium text-[#5C5E54]">
                              ⚡ {pUi.transit}: {exportSafePrintTravelTime}
                            </span>
                          ) : null;
                        })()}
                        {item.preferredTransport && (
                          <span className="bg-[#F3F1ED] border border-[#E5E3DB] rounded px-2 py-0.5 text-[8.5px] font-medium text-[#5C5E54]">
                            🚗 {pUi.transport}: {item.preferredTransport}
                          </span>
                        )}
                        {localizedPrintCost && (
                          <span className="bg-[#F3F1ED] border border-[#E5E3DB] rounded px-2 py-0.5 text-[8.5px] font-medium text-[#5C5E54]">
                            💶 {pUi.cost}: {localizedPrintCost}
                          </span>
                        )}
                      </div>

                      {(item.website || item.phone) && (
                        <div className="mt-3 text-[8.5px] text-[#5C5E54] space-y-0.5 border-t border-[#E5E3DB]/80 pt-2">
                          {item.website && (
                            <p className="truncate">
                              🌐 <span className="font-bold">{pUi.website}:</span> {item.website}
                            </p>
                          )}
                          {item.phone && (
                            <p className="truncate">
                              📞 <span className="font-bold">{pUi.phone}:</span> {item.phone}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex-[1.8] border-l border-dashed border-[#E0DDD5] pl-4">
                      <p className="text-[#5C5E54] text-[10px] leading-[1.45] m-0">
                        {getLocalizedValue(item, 'shortDescription', language) || getLocalizedValue(item, 'longDescription', language)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            });
          })()}
        </div>
      </div>

      {/* Footer info and Disclaimer */}
      <div className="border-t border-dashed border-[#E0DDD5] pt-4 mt-8 flex justify-between items-center text-[8.5px] text-[#8C8A7D] uppercase tracking-wider">
        <span>IDEMO • CONCIERGE BRIEF</span>
        <span>{(COUNTRY_FOOTER_COPY[selectedCountryId] || COUNTRY_FOOTER_COPY.serbia).editionBadge}</span>
      </div>

      <p className="text-[8px] text-[#A3A195] text-center max-w-[90%] mx-auto mt-5 leading-normal">
        {language === 'sr'
          ? (COUNTRY_FOOTER_COPY[selectedCountryId] || COUNTRY_FOOTER_COPY.serbia).disclaimerSr
          : (COUNTRY_FOOTER_COPY[selectedCountryId] || COUNTRY_FOOTER_COPY.serbia).disclaimerEn}
      </p>
    </div>

    {/* IDEMO Studio Operations Shell */}
    <AnimatePresence>
      {currentScreen === 'studio' && (
        <React.Suspense key="studio-shell" fallback={<div className="fixed inset-0 z-[200] bg-[#FAF9F5] flex items-center justify-center font-mono text-xs text-[#1E2E20]">Loading IDEMO Studio...</div>}>
          <div className="fixed inset-0 z-[200] bg-[#FAF9F5] overflow-y-auto overflow-x-hidden overscroll-y-contain flex flex-col">
            <IdemoStudio
              onReturnToApp={() => {
                setStudioInitialTab('dashboard');
                setCurrentScreen('home');
              }}
              initialTab={studioInitialTab}
              customRecommendations={customRecommendations}
              editorialStatuses={editorialStatuses}
              onUpdateEditorialStatuses={handleUpdateEditorialStatuses}
              onPreviewInTravelerApp={handlePreviewInTravelerApp}
              onLaunchCountryPreview={handleLaunchStudioCountryPreview}
            />
          </div>
        </React.Suspense>
      )}
      {currentScreen === 'mis-review' && (() => {
        const allowCandidatePreview = canPreviewUnpublishedCollection({
          isDevBuild: Boolean(import.meta.env.DEV),
          isAdmin,
          hasAuthorizedStudioSession,
          hasPreviewParam: isPreviewMode,
        });
        return (
          <div key="mis-review-shell" className="fixed inset-0 z-[200] bg-[#FAF9F5] overflow-y-auto overflow-x-hidden overscroll-y-contain select-text">
            {!allowCandidatePreview ? (
              <div
                data-testid="mis-candidate-review-blocked"
                className="min-h-screen bg-[#FAF9F5] text-[#2D3025] flex items-center justify-center p-6"
              >
                <div className="max-w-md w-full bg-white border border-[#DFDAD0] rounded-xl p-6 space-y-4">
                  <p className="text-xs font-mono text-[#800020] font-semibold">
                    IDEMO Studio · Restricted Preview
                  </p>
                  <h1 className="font-serif text-xl font-bold text-[#2D3025]">
                    Unpublished Candidate Dossier
                  </h1>
                  <p className="text-sm text-[#5B584E] leading-relaxed">
                    This Made in Serbia review workspace is restricted to authorized IDEMO Studio
                    sessions and development previews.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateToScreen('explore')}
                    className="min-h-[44px] px-4 rounded-lg bg-[#2D3025] text-white text-xs font-semibold cursor-pointer"
                  >
                    Return to Explore
                  </button>
                </div>
              </div>
            ) : (
              <React.Suspense fallback={<div className="min-h-screen bg-[#FAF9F5]" />}>
                <MadeInSerbiaCandidateReview
                  key="mis-review"
                  standalone
                  onExitStandalone={() => {
                    triggerHaptic(8);
                    navigateToScreen('explore');
                  }}
                />
              </React.Suspense>
            )}
          </div>
        );
      })()}

      {currentScreen === 'opening-review' && (
        <div
          key="opening-review-shell"
          className="fixed inset-0 z-[200] bg-[#FAF9F5] overflow-y-auto overflow-x-hidden overscroll-y-contain select-text"
        >
          <React.Suspense fallback={<div className="min-h-screen bg-[#FAF9F5]" />}>
            <SignatureOpeningReviewSpace
              language={language}
              onExit={() => {
                triggerHaptic(8);
                setOpeningAnimationPending(false);
                try {
                  window.history.replaceState({}, document.title, window.location.pathname || '/');
                } catch {
                  // Ignore history restrictions
                }
                navigateToScreen('country-selector');
              }}
              onTestLiveLaunch={(variant) => {
                triggerHaptic(10);
                const target = `${window.location.pathname || '/'}?opening=${encodeURIComponent(variant)}`;
                window.location.assign(target);
              }}
            />
          </React.Suspense>
        </div>
      )}
    </AnimatePresence>
  </>
);
}

// --- SUB-COMPONENTS ---

const OFFLINE_EXPLORE_LABELS: Record<string, string> = {
  en: 'Explore offline',
  sr: 'Istražite oflajn',
  es: 'Explorar sin conexión',
  de: 'Offline erkunden',
  ru: 'Исследовать офлайн',
  zh: '离线探索',
};

function LandingScreen({
  selectedCountryId = 'serbia',
  onOpenCountrySelector,
  onStart,
  onExploreOffline,
  language,
  setLanguage,
  landingImage,
  onEmblemTap,
  triggerHaptic: propHaptic,
  hasUnreadBadge,
}: any) {
  const safeHaptic = (pattern: number | number[] = 10) => {
    try {
      if (typeof propHaptic === 'function') propHaptic(pattern);
      else triggerHaptic(pattern);
    } catch (e) {}
  };
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const t = TRANSLATIONS[language] || TRANSLATIONS['en'];

  const activeCountryId: CountryId = selectedCountryId || 'serbia';
  const activeCountryConfig = getCountryConfig(activeCountryId);
  const activeCollection = getWelcomeDailyCollectionForCountry(activeCountryId, HERO_DAILY_COLLECTION);
  const switchCopy = COUNTRY_SWITCH_COPY[language] || COUNTRY_SWITCH_COPY.en;
  const welcomeHeadline = getWelcomeHeadlineForCountry(activeCountryId, language, {
    line1: t.serbia_subheadline_line1_l1,
    line2: t.serbia_subheadline_line1_l2,
  });

  // Default day index (0 = Sunday, 1 = Monday ... 6 = Saturday)
  const defaultDayIndex = new Date().getDay() % activeCollection.length;
  const [activeHeroIndex, setActiveHeroIndex] = useState<number>(defaultDayIndex);

  useEffect(() => {
    setActiveHeroIndex(new Date().getDay() % activeCollection.length);
  }, [activeCountryId, activeCollection.length]);

  const safeHeroIndex = activeHeroIndex % activeCollection.length;
  const activeCard = activeCollection[safeHeroIndex] || activeCollection[0];

  const subData = {
    en: {
      line2: "Configure - Discover - Private - Travel Pass",
      line3: "GUIDANCE NEEDED?",
      line4: "Ask IDEMO directly from within the app."
    },
    sr: {
      line2: "Podesite - Istražite - Privatno - Propusnica",
      line3: "TREBATE LI SMERNICE?",
      line4: "Pitajte IDEMO direktno unutar aplikacije."
    },
    es: {
      line2: "Configurar - Descubrir - Privado - Pase de viaje",
      line3: "¿NECESITA ORIENTACIÓN?",
      line4: "Pregunte a IDEMO directamente desde la aplicación."
    },
    de: {
      line2: "Konfigurieren - Entdecken - Privat - Reisepass",
      line3: "HILFE BENÖTIGT?",
      line4: "Fragen Sie IDEMO direkt in der App."
    },
    ru: {
      line2: "Настроить - Открыть - Приватно - Пропуск",
      line3: "ТРЕБУЕТСЯ ПОМОЩЬ?",
      line4: "Спросите IDEMO прямо в приложении."
    },
    zh: {
      line2: "配置 - 探索 - 私密 - 旅行卡",
      line3: "需要指导吗？",
      line4: "在应用内直接咨询 IDEMO。"
    }
  }[language as string] || {
    line2: "Configure - Discover - Private - Travel Pass",
    line3: "GUIDANCE NEEDED?",
    line4: "Ask IDEMO directly from within the app."
  };

  const handleStart = (e: MouseEvent) => {
    e.stopPropagation();
    if (onEmblemTap) onEmblemTap();
    onStart();
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      data-testid={`landing-screen-${activeCountryId}`}
      className="flex-1 flex flex-col justify-between items-center py-2 xs:py-2.5 px-3.5 relative h-full max-h-full overflow-hidden bg-[#FAF9F5] select-none gap-y-1.5"
    >
      {/* 1. Top Section (Promotional Statement - Oxblood #800020, Scaled -20% for 1-Screen Precision & Extra BOLD) */}
      <div className="flex-shrink-0 flex flex-col justify-center items-center max-w-[360px] mx-auto w-full pt-1 pb-1 z-20 relative">
        {onOpenCountrySelector && (
          <div className="w-full flex items-center justify-between pb-1 mb-0.5">
            <button
              type="button"
              data-testid="welcome-country-switch-btn"
              onClick={() => {
                safeHaptic(8);
                onOpenCountrySelector();
              }}
              className="inline-flex items-center gap-1 min-h-[34px] px-2 -ml-1 text-[11px] font-sans font-semibold text-[#5C5A4D] hover:text-[#800020] transition-colors cursor-pointer touch-manipulation"
            >
              <span aria-hidden="true">‹</span>
              <span>{switchCopy.switchLabel}</span>
              <span aria-hidden="true" className="text-[#8C8A7D]">·</span>
              <span className="text-[#800020] font-bold">
                {activeCountryConfig.name[language] || activeCountryConfig.name.en}
              </span>
            </button>
          </div>
        )}
        <div className="text-center w-full flex flex-col justify-center items-center gap-y-0.5 px-2">
          <p className="font-sans text-[15px] xs:text-[18px] sm:text-[21px] text-[#800020] font-black uppercase tracking-[0.03em] xs:tracking-[0.04em] text-center leading-[1.2]">
            {welcomeHeadline.line1}
          </p>
          <p className="font-sans text-[15px] xs:text-[18px] sm:text-[21px] text-[#800020] font-black uppercase tracking-[0.03em] xs:tracking-[0.04em] text-center leading-[1.2]">
            {welcomeHeadline.line2}
          </p>
        </div>
      </div>

      {/* 2. Middle Section (Tactile IDEMO Button + Language Selector - Seamless Background Blend) */}
      <div className="flex-1 flex flex-col justify-center items-center gap-y-2 my-auto w-full min-h-0 relative z-10">
        {/* IDEMO Hero Emblem (Prime Ultra-Resolution, Seamless Blend, Locked 1122:1402) */}
        <div className="relative flex justify-center items-center">
          <div 
            className={`relative flex justify-center items-center shrink min-h-0 ${
            USE_CUSTOM_HERO_IMAGE 
              ? "w-full max-w-[360px] xs:max-w-[380px] sm:max-w-[420px] aspect-[1122/1402] max-h-[48vh] xs:max-h-[52vh] rounded-[22px] overflow-hidden" 
              : "w-[210px] h-[52px]"
          }`} 
          style={{ perspective: "1000px" }}
        >
          {/* 3D solid thickness plate base (Only shown when not using custom hero image) */}
          {!USE_CUSTOM_HERO_IMAGE && (
            <div 
              className="absolute inset-0 bg-[#C4C2B8] translate-y-[3.5px] xs:translate-y-[4px] border border-brand-charcoal/[0.04] pointer-events-none rounded-[14px] shadow-[0_4px_8px_rgba(35,37,30,0.12),0_1px_2px_rgba(35,37,30,0.08)]"
            />
          )}
          
          <motion.div 
            onClick={handleStart}
            className={`relative w-full h-full cursor-pointer select-none flex items-center justify-center overflow-hidden ${
              USE_CUSTOM_HERO_IMAGE 
                ? "bg-transparent border-none shadow-none p-0" 
                : "bg-[#FAF9F5] rounded-[14px] px-4 border border-brand-charcoal/[0.12]"
            }`}
            initial={{ scale: 1, y: 0 }}
            whileHover={{ scale: 1.02, y: -1 }}
            whileTap={{ scale: 0.97, y: 2 }}
            transition={{ type: "spring", stiffness: 450, damping: 25 }}
            onMouseDown={() => safeHaptic(8)}
            onTouchStart={() => safeHaptic(8)}
            id="tactile-hero-logo"
          >
            {/* Premium Glass reflection glaze (Only for plaque mode) */}
            {!USE_CUSTOM_HERO_IMAGE && (
              <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-white/20 pointer-events-none z-10 rounded-[14px]" />
            )}
            
            {USE_CUSTOM_HERO_IMAGE ? (
              <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${activeCountryId}-${safeHeroIndex}`}
                    initial={{ opacity: 0.85, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0.85, scale: 0.98 }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                    className="w-full h-full flex items-center justify-center"
                  >
                    {activeCard.isCustomHeroPng ? (
                      <img 
                        src={activeCard.src} 
                        alt={activeCountryConfig.brandTitle} 
                        className="w-full h-full object-contain select-none pointer-events-none drop-shadow-[0_8px_24px_rgba(35,37,30,0.06)] mix-blend-multiply"
                        style={{ imageRendering: "-webkit-optimize-contrast" }}
                        draggable={false}
                      />
                    ) : (
                      <div className="relative w-full h-full rounded-[20px] overflow-hidden border border-[#23251E]/12 shadow-[0_6px_24px_rgba(0,0,0,0.08)] bg-stone-900 group">
                        <img 
                          src={getOptimizedImageUrl(activeCard.src)} 
                          alt={activeCard.titleEn} 
                          className="w-full h-full object-cover select-none pointer-events-none transition-transform duration-700 group-hover:scale-105"
                          draggable={false}
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-3.5 pb-8 pt-8 flex flex-col justify-end text-left pointer-events-none z-20">
                          <span className="text-[9px] font-mono font-bold tracking-[0.12em] text-[#C5A059] uppercase block drop-shadow-xs">
                            ✦ {getLocalizedHeroCard(activeCard, language).dayName}
                          </span>
                          <span className="font-serif text-xs font-bold text-white tracking-tight leading-tight block drop-shadow-xs mt-0.5">
                            {getLocalizedHeroCard(activeCard, language).title}
                          </span>
                          <span className="text-[9.5px] font-mono text-white/90 tracking-wide block mt-0.5">
                            📍 {getLocalizedHeroCard(activeCard, language).location}
                          </span>
                        </div>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>

                {/* Daily Rotating Carousel Controls */}
                <div 
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  className="absolute top-2.5 z-30 flex items-center gap-1.5 px-2.5 py-1 bg-white/95 backdrop-blur-md rounded-full border border-[#E2DFD6] shadow-sm select-none"
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      safeHaptic(6);
                      setActiveHeroIndex((prev) => (prev - 1 + activeCollection.length) % activeCollection.length);
                    }}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    className="text-[12px] font-mono font-bold text-[#8C8A7D] hover:text-[#1E2E20] px-1.5 py-1 -my-1 cursor-pointer select-none touch-manipulation flex items-center justify-center min-w-[20px] min-h-[24px]"
                    title="Previous Day"
                  >
                    ‹
                  </button>
                  {activeCollection.map((card, idx) => {
                    const isActive = idx === safeHeroIndex;
                    const isToday = idx === defaultDayIndex;
                    const localizedIndicatorCard = getLocalizedHeroCard(card, language);
                    const todayLabel = language === 'sr' ? ' (Danas)' : language === 'es' ? ' (Hoy)' : language === 'de' ? ' (Heute)' : language === 'ru' ? ' (Сегодня)' : language === 'zh' ? ' (今天)' : ' (Today)';
                    return (
                      <button
                        key={card.dayIndex}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          safeHaptic(8);
                          setActiveHeroIndex(idx);
                        }}
                        onMouseDown={(e) => e.stopPropagation()}
                        onTouchStart={(e) => e.stopPropagation()}
                        className="py-1.5 -my-1 px-0.5 flex items-center justify-center cursor-pointer select-none touch-manipulation"
                        title={`${localizedIndicatorCard.dayName}: ${localizedIndicatorCard.title}${isToday ? todayLabel : ''}`}
                      >
                        <span
                          className={`h-2 rounded-full transition-all duration-300 block relative ${
                            isActive
                              ? 'w-4.5 bg-[#800020]'
                              : 'w-2 bg-[#8C8A7D]/40 hover:bg-[#8C8A7D]/70'
                          }`}
                        >
                          {isToday && !isActive && (
                            <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-[#C5A059] rounded-full" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      safeHaptic(6);
                      setActiveHeroIndex((prev) => (prev + 1) % activeCollection.length);
                    }}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    className="text-[12px] font-mono font-bold text-[#8C8A7D] hover:text-[#1E2E20] px-1.5 py-1 -my-1 cursor-pointer select-none touch-manipulation flex items-center justify-center min-w-[20px] min-h-[24px]"
                    title="Next Day"
                  >
                    ›
                  </button>
                </div>
              </div>
            ) : (
              <IdemoLogo 
                width="100%" 
                height="100%" 
                showBg={false}
                className="text-brand-charcoal select-none pointer-events-none" 
              />
            )}
          </motion.div>
        </div>
        {hasUnreadBadge && (
          <span 
            className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-accent-red border-2 border-[#FAF9F5] shadow-md animate-pulse z-30 pointer-events-none shrink-0" 
            title={language === 'sr' ? 'Nova aktivnost (upit ili odgovor)' : 'New activity (inquiry or response)'}
          />
        )}
      </div>

        {onExploreOffline && (
          <button
            type="button"
            onClick={onExploreOffline}
            className="relative z-40 min-h-[44px] max-w-full shrink-0 touch-manipulation rounded-full bg-[#800020] px-5 py-2 text-center text-xs font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#800020]"
          >
            {OFFLINE_EXPLORE_LABELS[language] ?? OFFLINE_EXPLORE_LABELS.en}
          </button>
        )}

        {/* Language Selector (Exact match to IMG_8431.png reference) */}
        <div className="w-full max-w-[280px] px-1.5 z-50">
          <div className="flex justify-between p-[3px] bg-white/40 rounded-full border border-[#E2DFD6]/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
            {getLanguagesForCountry(activeCountryId).map((lang) => {
              const isSelected = language === lang.code;
              return (
                <motion.button
                  key={lang.code}
                  onClick={() => {
                    safeHaptic(10);
                    setLanguage(lang.code);
                  }}
                  whileTap={{ scale: 0.95 }}
                  className={`flex-1 py-1 rounded-full text-[9.5px] xs:text-[10.5px] tracking-wider transition-all duration-200 select-none cursor-pointer text-center relative ${
                    isSelected
                      ? 'bg-[#800020] text-white font-extrabold border border-[#800020] shadow-xs active:translate-y-[1px]'
                      : 'text-[#8C8A7D] hover:text-[#5C5A4D] font-bold bg-transparent border border-transparent'
                  }`}
                  style={{ touchAction: 'manipulation' }}
                  id={`premium-lang-${lang.code}`}
                >
                  <span className="relative z-10">{lang.badge}</span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Bottom Section (Disclaimer Card - Exact match to IMG_8431.png reference) */}
      <div className="flex-shrink-0 w-full max-w-[340px] mx-auto pt-0 pb-1">
        <div className="text-center space-y-2 bg-[#F5F4EC]/60 border border-[#E5E3DB]/60 rounded-[16px] py-3.5 px-4 shadow-2xs backdrop-blur-xs flex flex-col items-center justify-center" id="refined-disclaimer-card">
          <p className="text-[9.5px] xs:text-[10px] font-medium uppercase tracking-[0.08em] text-[#8C8A7D] leading-normal">
            {activeCountryId === 'montenegro'
              ? (({
                  en: 'INDEPENDENT CURATED GUIDE TO MONTENEGRO. PRIVACY-FIRST TRAVEL COMPANION.',
                  sr: 'NEZAVISNI KURIRANI VODIČ ZA CRNU GORU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                  es: 'GUÍA CURADA INDEPENDIENTE DE MONTENEGRO. COMPAÑERO DE VIAJE PRIVADO.',
                  de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR MONTENEGRO. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                  ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ЧЕРНОГОРИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                  zh: '独立精选黑山旅行指南。注重隐私的专属旅伴。',
                } as Record<string, string>)[language] || 'INDEPENDENT CURATED GUIDE TO MONTENEGRO. PRIVACY-FIRST TRAVEL COMPANION.')
              : activeCountryId === 'croatia'
                ? (({
                    en: 'INDEPENDENT CURATED GUIDE TO CROATIA. PRIVACY-FIRST TRAVEL COMPANION.',
                    sr: 'NEOVISNI KURIRANI VODIČ ZA HRVATSKU. PUTNI SUPUTNIK BEZ PRAĆENJA.',
                    es: 'GUÍA CURADA INDEPENDIENTE DE CROACIA. COMPAÑERO DE VIAJE PRIVADO.',
                    de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR KROATIEN. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                    ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ХОРВАТИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                    zh: '独立精选克罗地亚旅行指南。注重隐私的专属旅伴。',
                  } as Record<string, string>)[language] || 'INDEPENDENT CURATED GUIDE TO CROATIA. PRIVACY-FIRST TRAVEL COMPANION.')
                : activeCountryId === 'hungary'
                  ? (({
                      en: 'INDEPENDENT CURATED GUIDE TO HUNGARY. PRIVACY-FIRST TRAVEL COMPANION.',
                      sr: 'NEZAVISNI KURIRANI VODIČ ZA MAĐARSKU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                      hu: 'FÜGGETLEN KURÁTORT ÚTIKALAUZ MAGYARORSZÁGHOZ. ADATVÉDELEM-ELSŐ ÚTITÁRS.',
                      es: 'GUÍA CURADA INDEPENDIENTE DE HUNGRÍA. COMPAÑERO DE VIAJE PRIVADO.',
                      de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR UNGARN. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                      ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ВЕНГРИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                      zh: '独立精选匈牙利旅行指南。注重隐私的专属旅伴。',
                    } as Record<string, string>)[language] || 'INDEPENDENT CURATED GUIDE TO HUNGARY. PRIVACY-FIRST TRAVEL COMPANION.')
                  : activeCountryId === 'turkey'
                    ? (({
                        en: 'INDEPENDENT CURATED GUIDE TO TURKEY. PRIVACY-FIRST TRAVEL COMPANION.',
                        sr: 'NEZAVISNI KURIRANI VODIČ ZA TURSKU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                        hu: 'FÜGGETLEN KURÁTORT ÚTIKALAUZ TÖRÖKORSZÁGHOZ. ADATVÉDELEM-ELSŐ ÚTITÁRS.',
                        es: 'GUÍA CURADA INDEPENDIENTE DE TURQUÍA. COMPAÑERO DE VIAJE PRIVADO.',
                        de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR DIE TÜRKEI. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                        ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ТУРЦИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                        zh: '独立精选土耳其旅行指南。注重隐私的专属旅伴。',
                      } as Record<string, string>)[language] || 'INDEPENDENT CURATED GUIDE TO TURKEY. PRIVACY-FIRST TRAVEL COMPANION.')
                    : activeCountryId === 'spain'
                      ? (({
                          en: 'INDEPENDENT CURATED GUIDE TO SPAIN. PRIVACY-FIRST TRAVEL COMPANION.',
                          sr: 'NEZAVISNI KURIRANI VODIČ ZA ŠPANIJU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                          hu: 'FÜGGETLEN KURÁTORT ÚTIKALAUZ SPANYOLORSZÁGHOZ. ADATVÉDELEM-ELSŐ ÚTITÁRS.',
                          es: 'GUÍA CURADA INDEPENDIENTE DE ESPAÑA. COMPAÑERO DE VIAJE PRIVADO.',
                          de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR SPANIEN. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                          ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ИСПАНИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                          zh: '独立精选西班牙旅行指南。注重隐私的专属旅伴。',
                        } as Record<string, string>)[language] || 'INDEPENDENT CURATED GUIDE TO SPAIN. PRIVACY-FIRST TRAVEL COMPANION.')
                      : activeCountryId === 'greece'
                        ? (({
                            en: 'INDEPENDENT CURATED GUIDE TO GREECE. PRIVACY-FIRST TRAVEL COMPANION.',
                            sr: 'NEZAVISNI KURIRANI VODIČ ZA GRČKU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                            hu: 'FÜGGETLEN KURÁTORT ÚTIKALAUZ GÖRÖGORSZÁGHOZ. ADATVÉDELEM-ELSŐ ÚTITÁRS.',
                            es: 'GUÍA CURADA INDEPENDIENTE DE GRECIA. COMPAÑERO DE VIAJE PRIVADO.',
                            de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR GRIECHENLAND. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                            ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ГРЕЦИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                            zh: '独立精选希腊旅行指南。注重隐私的专属旅伴。',
                          } as Record<string, string>)[language] || 'INDEPENDENT CURATED GUIDE TO GREECE. PRIVACY-FIRST TRAVEL COMPANION.')
                        : activeCountryId === 'italy'
                          ? (({
                              en: 'INDEPENDENT CURATED GUIDE TO ITALY. PRIVACY-FIRST TRAVEL COMPANION.',
                              sr: 'NEZAVISNI KURIRANI VODIČ ZA ITALIJU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                              hu: 'FÜGGETLEN KURÁTORT ÚTIKALAUZ OLASZORSZÁGHOZ. ADATVÉDELEM-ELSŐ ÚTITÁRS.',
                              es: 'GUÍA CURADA INDEPENDIENTE DE ITALIA. COMPAÑERO DE VIAJE PRIVADO.',
                              de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR ITALIEN. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                              ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ИТАЛИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                              zh: '独立精选意大利旅行指南。注重隐私的专属旅伴。',
                            } as Record<string, string>)[language] || 'INDEPENDENT CURATED GUIDE TO ITALY. PRIVACY-FIRST TRAVEL COMPANION.')
                          : t.disclaimer_1}
          </p>
          <p className="text-[9px] xs:text-[9.5px] font-medium uppercase tracking-[0.07em] text-[#8C8A7D] leading-normal">
            {t.disclaimer_2}
          </p>
          <button
            onClick={() => {
              triggerHaptic(10);
              setShowPrivacy(true);
            }}
            className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#1B6B68] hover:text-[#1B6B68]/80 transition-colors cursor-pointer underline decoration-dotted underline-offset-3 pt-0.5"
          >
            {language === 'sr' ? 'POLITIKA PRIVATNOSTI' : language === 'es' ? 'POLÍTICA DE PRIVACIDAD' : language === 'de' ? 'DATENSCHUTZERKLÄRUNG' : language === 'ru' ? 'ПОЛИТИКА КОНФИДЕНЦИАЛЬНОСТИ' : language === 'zh' ? '隐私政策' : 'PRIVACY POLICY'}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showPrivacy && (
          <React.Fragment key="landing-privacy-modal">
            {/* Backdrop */}
            <motion.div 
              className="fixed inset-0 bg-black/50 backdrop-blur-md z-[600]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPrivacy(false)}
            />
            {/* Content Drawer/Card */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-x-4 top-[8%] bottom-[8%] max-w-[420px] mx-auto bg-[#FAF9F5]/82 backdrop-blur-md rounded-[28px] border border-[#E5E3DB] p-6 z-[610] shadow-[0_25px_60px_rgba(0,0,0,0.25)] flex flex-col overflow-hidden"
            >
              <div className="flex justify-between items-center pb-3 border-b border-[#E5E3DB] shrink-0">
                <h3 className="font-serif text-[12.5px] font-black text-brand-charcoal uppercase tracking-wider">
                  {language === 'sr' ? 'Politika Privatnosti (GDPR)' : language === 'es' ? 'Política de Privacidad (GDPR)' : language === 'de' ? 'Datenschutzerklärung (DSGVO)' : language === 'ru' ? 'Политика конфиденциальности (GDPR)' : language === 'zh' ? '隐私政策 (GDPR)' : 'Privacy Policy (GDPR Compliant)'}
                </h3>
                <button
                  onClick={() => setShowPrivacy(false)}
                  className="w-8 h-8 rounded-full bg-brand-charcoal/10 flex items-center justify-center text-brand-charcoal text-xs font-bold hover:bg-brand-charcoal/20 active:scale-95 transition-all cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>
              <div className="flex-1 overflow-y-auto py-4 space-y-4 text-left pb-6">
                <React.Suspense fallback={<div className="py-12 text-center font-mono text-xs text-brand-charcoal/50 animate-pulse">Loading...</div>}>
                  <PrivacyPolicyContent language={language} countryId={activeCountryId} />
                </React.Suspense>
              </div>
              <button
                onClick={() => setShowPrivacy(false)}
                className="w-full h-11 shrink-0 rounded-xl bg-[#800020] hover:bg-[#660019] text-white font-sans font-bold text-[11px] uppercase tracking-widest active:translate-y-[1px] active:shadow-none transition-all cursor-pointer mt-3 shadow-xs border border-[#800020]/20"
              >
                {language === 'sr' ? 'Zatvori' : language === 'es' ? 'Cerrar' : language === 'de' ? 'Schließen' : language === 'ru' ? 'Закрыть' : language === 'zh' ? '关闭' : 'Close'}
              </button>
            </motion.div>
          </React.Fragment>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function PulsatingProfileButton({ 
  onClick, 
  language, 
  size = 48, 
  iconSize = 20,
  budget = 250,
  time = 4
}: any) {
  const [isPressed, setIsPressed] = useState(false);

  const text = "TO START CLICK HERE";

  // Match Mood Orbit magnetic visual dial calculation (4h to 10 days, €50 to €2,000)
  const visualAngle = computeMoodAngleFromTime(time || 4);
  const ratio = budgetToNormalizedRatio(budget || 250);
  const outerBezelWidth = 8 + ratio * 4;
  
  // Custom micro-jitter haptic values for premium tactile physical feel on press
  const jitterX = isPressed ? [0, -1.2, 1.2, -0.8, 0.8, -0.4, 0.4, 0] : 0;
  const jitterY = isPressed ? [0, 0.9, -0.9, 0.6, -0.6, 0.4, -0.4, 0] : 0;

  return (
    <button 
      onPointerDown={() => setIsPressed(true)}
      onPointerUp={() => setIsPressed(false)}
      onPointerLeave={() => setIsPressed(false)}
      onTouchStart={() => setIsPressed(true)}
      onTouchEnd={() => setIsPressed(false)}
      onClick={onClick} 
      className="relative flex items-center justify-center cursor-pointer select-none outline-none group active:outline-none"
      style={{ width: size, height: size }}
    >
      {/* Prominent Radiating Oxblood Ripple Pulse (Draws Visitor Attention) */}
      <motion.div 
        animate={{ 
          scale: [1, 1.38, 1.62],
          opacity: [0.65, 0.22, 0] 
        }}
        transition={{ 
          duration: 2.4, 
          repeat: Infinity, 
          ease: "easeOut" 
        }}
        className="absolute inset-[-4px] rounded-full border-2 border-[#800020]/70 pointer-events-none"
      />

      {/* Prominent Breathing Oxblood Ambient Core Glow */}
      <motion.div 
        animate={{ 
          scale: isPressed ? 0.95 : [1, 1.26, 1],
          opacity: isPressed ? 0.2 : [0.55, 0.95, 0.55] 
        }}
        transition={{ 
          duration: 2.4, 
          repeat: isPressed ? 0 : Infinity, 
          ease: "easeInOut" 
        }}
        className="absolute inset-[-8px] rounded-full bg-[#800020]/45 blur-lg pointer-events-none"
      />
      
      {/* Circular Rotating Text: "TO START CLICK HERE" */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ 
          duration: 16, 
          repeat: Infinity, 
          ease: "linear" 
        }}
        className="absolute pointer-events-none"
        style={{ 
          inset: "-13px",
          transformOrigin: "center"
        }}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
          <defs>
            {/* Circular text path centered at (50, 50) with radius 36.5 */}
            <path id="buttonCirclePath" d="M 50, 50 m -36.5, 0 a 36.5,36.5 0 1,1 73,0 a 36.5,36.5 0 1,1 -73,0" />
          </defs>
          <text 
            className="text-[14.4px] uppercase font-mono font-black tracking-[0.16em] fill-brand-charcoal/45 group-hover:fill-[#800020] transition-colors duration-300"
            style={{ fontSize: '14.4px' }}
          >
            <textPath xlinkHref="#buttonCirclePath" startOffset="0%">
              {text}
            </textPath>
          </text>
        </svg>
      </motion.div>

      {/* The 3D Tactile Mood ORB - Visually consistent with Intro Card 1 */}
      <motion.div
        animate={{
          scale: isPressed ? 0.92 : 1,
          x: jitterX,
          y: isPressed ? [3, 2.2, 3.8, 2.4, 3.6, 2.7, 3.3, 3] : 0, // Sinks 3px down + high-frequency vibration
          boxShadow: isPressed 
            ? "0 2px 4px rgba(128, 0, 32, 0.2), inset 0 2px 4px rgba(0,0,0,0.15)"
            : "0 6px 16px rgba(128, 0, 32, 0.16), 0 2px 6px rgba(15, 23, 42, 0.08), inset 0 1.5px 0.5px rgba(255,255,255,0.65)"
        }}
        transition={isPressed ? {
          x: { repeat: Infinity, duration: 0.15, ease: "linear" },
          y: { repeat: Infinity, duration: 0.15, ease: "linear" },
          scale: { type: "spring", stiffness: 450, damping: 20 },
          boxShadow: { duration: 0.08 }
        } : {
          type: "spring",
          stiffness: 400,
          damping: 25
        }}
        className="w-full h-full rounded-full border border-[#D9D8D0] bg-brand-charcoal flex items-center justify-center relative overflow-hidden"
      >
        <svg viewBox="-100 -100 200 200" className="w-full h-full select-none pointer-events-none overflow-hidden rounded-full">
          <defs>
            {/* Metallic Titanium Outer Ring Bezel matching Intro Card 1 */}
            <linearGradient id="orbButtonBezel" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="20%" stopColor="#F4F4F5" />
              <stop offset="40%" stopColor="#D4D4D8" />
              <stop offset="50%" stopColor="#A1A1AA" />
              <stop offset="60%" stopColor="#E4E4E7" />
              <stop offset="80%" stopColor="#71717A" />
              <stop offset="90%" stopColor="#3F3F46" />
              <stop offset="100%" stopColor="#18181B" />
            </linearGradient>

            {/* Slate Navy Time Segment matching Intro Card 1 */}
            <linearGradient id="orbButtonTime" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>

            {/* IDEMO Oxblood Red Budget Segment matching Intro Card 1 */}
            <linearGradient id="orbButtonBudget" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={(budget || 250) >= 300 ? "#9E2A2A" : "#800020"} />
              <stop offset="100%" stopColor={(budget || 250) >= 300 ? "#6B001B" : "#500014"} />
            </linearGradient>

            {/* Glass Convex Reflection matching Intro Card 1 */}
            <radialGradient id="orbButtonReflection" cx="30%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>

            {/* Sapphire glass AR Sheen matching Intro Card 1 */}
            <linearGradient id="orbButtonSapphire" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.12" />
              <stop offset="30%" stopColor="#818CF8" stopOpacity="0.04" />
              <stop offset="70%" stopColor="#C084FC" stopOpacity="0" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.06" />
            </linearGradient>
          </defs>

          {/* Time Segment base layer */}
          <circle r="98" fill="url(#orbButtonTime)" stroke="#334155" strokeWidth="1" />

          {/* Budget segment overlaid */}
          <path 
            d="M -90,0 C -45,12 45,-12 90,0 A 90,90 0 0,0 -90,0 Z" 
            fill="url(#orbButtonBudget)" 
            transform={`rotate(${visualAngle})`}
          />

          {/* Beveled Seam Divider */}
          <path 
            d="M -90,0 C -45,12 45,-12 90,0" 
            fill="none" 
            stroke="#0F172A" 
            strokeWidth="2" 
            className="opacity-45 pointer-events-none"
            transform={`rotate(${visualAngle})`}
          />
          <path 
            d="M -90,0 C -45,12 45,-12 90,0" 
            fill="none" 
            stroke="#E2E8F0" 
            strokeWidth="0.75" 
            className="opacity-90 pointer-events-none"
            transform={`rotate(${visualAngle})`}
          />

          {/* Time text indicator in dial */}
          <text 
            x="0" 
            y="-32" 
            textAnchor="middle" 
            fill="#FFFFFF" 
            fontSize="18" 
            fontWeight="bold" 
            fontFamily="sans-serif"
            className="select-none pointer-events-none"
          >
            {time || 4}h
          </text>

          {/* Budget text indicator in dial */}
          <text 
            x="0" 
            y="42" 
            textAnchor="middle" 
            fill="#FFFFFF" 
            fontSize="18" 
            fontWeight="bold" 
            fontFamily="sans-serif"
            className="select-none pointer-events-none"
          >
            €{Math.round(budget || 250)}
          </text>

          {/* Center Compass Needle matching Intro Card 1 */}
          <g className="pointer-events-none">
            <polygon points="0,-22 5,0 0,6 -5,0" fill="#FFFFFF" />
            <polygon points="0,22 5,0 0,6 -5,0" fill="#94A3B8" />
            <circle r="3" fill="#800020" />
          </g>

          {/* Bezel Ring matching Intro Card 1 */}
          <circle 
            r={98 - outerBezelWidth / 2} 
            fill="none" 
            stroke="url(#orbButtonBezel)" 
            strokeWidth={outerBezelWidth} 
            className="opacity-85 pointer-events-none" 
          />

          {/* Sapphire glass and reflection matching Intro Card 1 */}
          <circle r="96" fill="url(#orbButtonReflection)" className="pointer-events-none mix-blend-overlay" />
          <circle r="96" fill="url(#orbButtonSapphire)" className="pointer-events-none mix-blend-screen" />
        </svg>
      </motion.div>
    </button>
  );
}

function HomeScreen({ selectedCountryId = 'serbia', onOpenCountrySelector, onSwitchToSerbia, likedIds, onToggleLike, onSelectRec, language, setLanguage, recommendations, allRecommendations, onNavigateToProfile, onOpenQuickPlans, seasonalTips, vibeSettings, orbitX, orbitY, isCustomOrbit, ratings, lowSignalMode, onToggleLowSignal, onEmblemTap, onOpenExternalLink, triggerHaptic: propHaptic, budget, time, onBackToLanding, isSeasonalGreetingReady = true, publicPrivileges = [], onOpenPrivatePrivileges, publicPrivateEscapes = [], visitorPrivateEscapeInquiries = [], onOpenPrivateEscapes, personalRequestsEnabled = false, onOpenPersonalRequest, onOpenCompanion }: any) {
  const activeCountryId: CountryId = selectedCountryId || 'serbia';
  const activeCountryConfig = getCountryConfig(activeCountryId);
  const switchCopy = COUNTRY_SWITCH_COPY[language] || COUNTRY_SWITCH_COPY.en;
  const isExpansionCurationEmpty = activeCountryId !== 'serbia' && recommendations.length === 0;
  const triggerHaptic = (pattern: number | number[] = 10) => {
    try {
      if (typeof propHaptic === 'function') propHaptic(pattern);
      else defaultHaptic(pattern);
    } catch (e) {}
  };
  const t = TRANSLATIONS[language] || TRANSLATIONS['en'];
  const personalReqCopy = useMemo(() => getPersonalRequestsUiCopy(language), [language]);
  const [activeRecIndex, setActiveRecIndex] = useState(0);
  const [activeTooltipId, setActiveTooltipId] = useState<string | null>(null);
  const [openedEnvelope, setOpenedEnvelope] = useState<'sunset' | 'gastronomy' | 'after_hours' | null>(null);
  const [envelopeRevealed, setEnvelopeRevealed] = useState(false);
  const [selectedTip, setSelectedTip] = useState<any | null>(null);
  const [selectedFact, setSelectedFact] = useState<any | null>(null);
  const [expandedSeasonalTip, setExpandedSeasonalTip] = useState<any | null>(null);
  const [activeBriefingTab, setActiveBriefingTab] = useState<'stories' | 'wisdom' | 'slang' | 'quiz'>('stories');
  const isSerbia = activeCountryId === 'serbia';
  const isMontenegro = activeCountryId === 'montenegro';
  const isCroatia = activeCountryId === 'croatia';
  const isHungary = activeCountryId === 'hungary';
  const isSpain = activeCountryId === 'spain';
  const isGreece = activeCountryId === 'greece';
  const isTurkey = activeCountryId === 'turkey';
  const isItaly = activeCountryId === 'italy';
  const activeUsefulTips = isSerbia
    ? USEFUL_TIPS
    : isMontenegro
      ? MONTENEGRO_USEFUL_TIPS
      : isCroatia
        ? CROATIA_USEFUL_TIPS
        : isHungary
          ? HUNGARY_USEFUL_TIPS
          : isSpain
            ? SPAIN_USEFUL_TIPS
            : isGreece
              ? GREECE_USEFUL_TIPS
              : isTurkey
                ? TURKEY_USEFUL_TIPS
                : isItaly
                  ? ITALY_USEFUL_TIPS
                  : [];
  const activeDidYouKnow = isSerbia
    ? DID_YOU_KNOW
    : isMontenegro
      ? MONTENEGRO_DID_YOU_KNOW
      : isCroatia
        ? CROATIA_DID_YOU_KNOW
        : isHungary
          ? HUNGARY_DID_YOU_KNOW
          : isSpain
            ? SPAIN_DID_YOU_KNOW
            : isGreece
              ? GREECE_DID_YOU_KNOW
              : isTurkey
                ? TURKEY_DID_YOU_KNOW
                : isItaly
                  ? ITALY_DID_YOU_KNOW
                  : [];
  const activeSeasonalTips = isSerbia
    ? seasonalTips
    : isMontenegro
      ? MONTENEGRO_SEASONAL_TIPS
      : isCroatia
        ? CROATIA_SEASONAL_TIPS
        : isHungary
          ? HUNGARY_SEASONAL_TIPS
          : isSpain
            ? SPAIN_SEASONAL_TIPS
            : isGreece
              ? GREECE_SEASONAL_TIPS
              : isTurkey
                ? TURKEY_SEASONAL_TIPS
                : isItaly
                  ? ITALY_SEASONAL_TIPS
                  : [];

  useEffect(() => {
    setSelectedTip(null);
    setSelectedFact(null);
    setExpandedSeasonalTip(null);
    setActiveRecIndex(0);
  }, [activeCountryId]);
  const [showDiscoveryBanner, setShowDiscoveryBanner] = useState<boolean>(() => {
    try {
      return safeStorage.getItem('idemo_discovery_dismissed_v1') !== 'true';
    } catch {
      return true;
    }
  });

  // Strictly development-only seasonal greeting preview state (inert in production builds)
  const [devPreviewOpen, setDevPreviewOpen] = useState<boolean>(() =>
    import.meta.env.DEV ? isDevSeasonalPreviewQueryEnabled(true) : false
  );
  const [devSimulatedDateIso, setDevSimulatedDateIso] = useState<string>(() => {
    if (!import.meta.env.DEV) return '';
    const override = getDevSeasonalDateOverride(true);
    return override ? formatIsoCalendarDate(override) : '2027-10-31';
  });
  const [devPreviewHolidayId, setDevPreviewHolidayId] = useState<SeasonalHeaderHolidayId | null>(() => {
    if (!import.meta.env.DEV) return null;
    return getDevSeasonalHolidayOverride(true) as SeasonalHeaderHolidayId | null;
  });
  const [devReplayToken, setDevReplayToken] = useState<number>(0);

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'h') {
        event.preventDefault();
        setDevPreviewOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const devSeasonalPreviewConfig: HomeSeasonalPreviewConfig | null = import.meta.env.DEV
    ? devPreviewOpen || Boolean(devPreviewHolidayId)
      ? {
          active: true,
          includeUnenabled: true,
          simulatedDate: parseIsoCalendarDate(devSimulatedDateIso),
          previewHolidayId: devPreviewHolidayId,
          replayToken: devReplayToken,
        }
      : null
    : null;

  const handleDismissDiscovery = () => {
    triggerHaptic(5);
    setShowDiscoveryBanner(false);
    try {
      safeStorage.setItem('idemo_discovery_dismissed_v1', 'true');
    } catch (e) {}
  };

  const getMysteryRec = (type: 'sunset' | 'gastronomy' | 'after_hours' | null) => {
    if (!type) return recommendations[0];
    return recommendations.find((item: any) => {
      const cats = (item.category || '').toLowerCase();
      const title = (item.title || '').toLowerCase();
      if (type === 'sunset') {
        return cats.includes('nature') || cats.includes('travel') || cats.includes('history') || title.includes('lookout') || title.includes('fortress') || title.includes('view') || title.includes('peak') || title.includes('canyon');
      } else if (type === 'gastronomy') {
        return cats.includes('gastronomy') || title.includes('kafana') || title.includes('dining') || title.includes('distillery');
      } else { // after_hours
        return cats.includes('clubbing') || cats.includes('entertainment') || cats.includes('bar') || cats.includes('music') || cats.includes('nightlife');
      }
    }) || recommendations[0];
  };

  // Format visitor's live Mood · Time · Budget summary for the compact preferences row
  const preferencesSummaryText = (() => {
    let moodSummary = t.home_mood_short || 'Mood';
    if (isCustomOrbit && typeof orbitX === 'number' && typeof orbitY === 'number') {
      const xAxis = orbitX <= 0.44 ? (t.mood_axis_hedonist || 'Hedonist') : orbitX >= 0.56 ? (t.mood_axis_adventurer || 'Adventurer') : null;
      const yAxis = orbitY <= 0.44 ? (t.mood_axis_urban || 'Urban') : orbitY >= 0.56 ? (t.mood_axis_nature || 'Nature') : null;
      if (xAxis && yAxis) moodSummary = `${xAxis} / ${yAxis}`;
      else if (xAxis) moodSummary = xAxis;
      else if (yAxis) moodSummary = yAxis;
      else moodSummary = t.mood_balanced || 'Balanced';
    }
    const safeHours = Math.max(1, Math.round(typeof time === 'number' && Number.isFinite(time) ? time : 24));
    const safeBudget = Math.max(0, Math.round(typeof budget === 'number' && Number.isFinite(budget) ? budget : 100));
    return `${moodSummary} · ${formatMoodDurationCompact(safeHours, language)} · ${formatMoodBudgetDisplay(safeBudget, language)}`;
  })();

  const kafanaDiscoveryThumb = getOptimizedImageUrl('/media/serbia-curated/rs_home_insider_kafana_p2b.webp');

  return (
    <motion.div 
      className="flex-1 px-5 pt-3 space-y-7 overflow-y-auto overflow-x-hidden pb-32 no-scrollbar"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
    >
      {/* Top Viewport Editorial Composition: Masthead → Heading → Preferences → Carousel → Insider Discoveries */}
      <div>
        {/* 1. Shared Masthead Row: Official IDEMO Logo + Home-Scoped Seasonal Greeting + 6-Language Selector + Thin Charcoal Rule */}
        <IdemoScreenMasthead
          language={language}
          setLanguage={setLanguage}
          onEmblemTap={onEmblemTap}
          onBack={onBackToLanding}
          backAriaLabel={t.back || 'Back'}
          triggerHaptic={triggerHaptic}
          t={t}
          testIdPrefix="home"
          selectedCountryId={activeCountryId}
          seasonalBannerSlot={
            <HomeSeasonalGreeting
              language={language}
              greetingText={t.seasonal_greeting_halloween}
              isVisible={isSeasonalGreetingReady}
              devPreview={devSeasonalPreviewConfig}
            />
          }
        />

        {/* 2. Home Heading ("Where shall we go?") + Discreet Editorial Subtitle + Compact Full-Width Preferences Row */}
        <h1
          data-testid="home-heading"
          className="mt-3 font-serif text-[32px] leading-[1.08] font-bold tracking-[-0.02em] text-[#1D1F19]"
        >
          {t.home_heading || 'Where shall we go?'}
        </h1>
        <p
          data-testid="home-gallery-subtitle"
          className="mt-0.5 font-serif italic text-[14.5px] leading-snug text-[#5A584F]"
        >
          {t.home_gallery_subtitle || 'The art of collecting memories'}
        </p>

        <button
          type="button"
          data-testid="home-preferences-row"
          onClick={() => {
            triggerHaptic(10);
            onNavigateToProfile();
          }}
          className="mt-2.5 w-full rounded-[14px] border border-[#23251E]/20 bg-white/80 px-3.5 py-2 flex items-center gap-3 text-left min-h-[54px] shadow-[0_1px_6px_rgba(29,31,25,0.04)] hover:bg-white hover:border-[#800020]/40 active:scale-[0.99] transition-all cursor-pointer"
        >
          {/* Compact Official Black-and-Oxblood IDEMO Orb */}
          <span className="w-9 h-9 rounded-full shrink-0 overflow-hidden border border-[#23251E]/15 shadow-[0_1px_4px_rgba(0,0,0,0.16)] block" aria-hidden="true">
            <svg viewBox="0 0 36 36" className="w-full h-full block">
              <rect x="0" y="0" width="36" height="18" fill="#171B22" />
              <rect x="0" y="18" width="36" height="18" fill="#800020" />
              <line x1="0" y1="18" x2="36" y2="18" stroke="rgba(255,255,255,0.18)" strokeWidth="0.7" />
            </svg>
          </span>

          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-sans font-bold text-[#1D1F19] leading-tight truncate">
              {t.home_set_preferences || 'Set your preferences'}
            </span>
            <span
              data-testid="home-preferences-summary"
              className="block text-[13px] font-sans text-[#43453C] leading-tight mt-0.5 truncate"
            >
              {preferencesSummaryText}
            </span>
          </span>

          <ChevronRight size={19} className="text-[#23251E] shrink-0 stroke-[1.8]" aria-hidden="true" />
        </button>

        {/* Quiet All-Country Private Openings Entry (renders 0 pixels when none live) */}
        {Array.isArray(publicPrivileges) && publicPrivileges.length > 0 && onOpenPrivatePrivileges && (
          <button
            type="button"
            data-testid="home-private-openings-trigger"
            onClick={onOpenPrivatePrivileges}
            className="mt-2 w-full rounded-[12px] border border-[#800020]/30 bg-[#FAF9F5]/85 hover:bg-[#FAF9F5] px-3.5 py-2.5 flex items-center gap-3 text-left min-h-[48px] transition-colors cursor-pointer"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#800020] shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-sans font-semibold text-[#1D1F19] leading-tight truncate">
                {language === 'sr'
                  ? `Privatne ponude (${publicPrivileges.length})`
                  : `Private Openings (${publicPrivileges.length})`}
              </span>
              <span className="block text-[12px] font-sans text-[#5A5950] leading-tight mt-0.5 truncate">
                {publicPrivileges[0].headline} · {publicPrivileges[0].spots_remaining}{' '}
                {language === 'sr' ? 'slobodno' : 'left'} ·{' '}
                {formatPrivilegeTimeRemaining(publicPrivileges[0].expires_at)}
              </span>
            </span>
            <ChevronRight size={17} className="text-[#800020] shrink-0" aria-hidden="true" />
          </button>
        )}

        {/* Secondary Personal Request CTA (Welcome Screen — compact outlined button immediately above discovery carousel, country-gated) */}
        {personalRequestsEnabled && typeof onOpenPersonalRequest === 'function' && (
          <div className="mt-2.5">
            <button
              type="button"
              data-testid="welcome-personal-request-cta"
              onClick={() => {
                triggerHaptic(8);
                onOpenPersonalRequest();
              }}
              className="w-full min-h-[44px] px-4 py-2 rounded-[12px] bg-[#FAF9F5] border border-[#800020] hover:bg-[#800020]/[0.05] active:scale-[0.99] text-[#800020] font-sans font-semibold text-[14.5px] leading-tight flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F5]"
            >
              <span>{personalReqCopy.ctaButton}</span>
              <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Private Escapes Homepage Card — immediately below Make a personal request and above Curator's Picks (0px when no eligible offers exist) */}
        {typeof onOpenPrivateEscapes === 'function' && (
          <PrivateEscapesHomeCard
            offers={Array.isArray(publicPrivateEscapes) ? publicPrivateEscapes : []}
            language={language}
            hasPendingStage3={
              Array.isArray(visitorPrivateEscapeInquiries) &&
              visitorPrivateEscapeInquiries.some(
                (inq: VisitorPrivateEscapeDisclosure) => inq.disclosure_stage === 'stage_3_proposal'
              )
            }
            onOpen={() => {
              triggerHaptic(8);
              onOpenPrivateEscapes();
            }}
          />
        )}

        {/* 3. Prominent Destination Carousel (or clean Editorial Curation Preview for non-Serbia draft countries) */}
        {isExpansionCurationEmpty ? (
          <section
            data-testid={`country-curation-empty-${activeCountryId}`}
            className="mt-4 rounded-[18px] border border-[#23251E]/15 bg-white/85 overflow-hidden shadow-[0_8px_24px_rgba(35,37,30,0.06)]"
          >
            <div className="relative h-44 w-full overflow-hidden bg-[#1D1F19]">
              <img
                src={getOptimizedImageUrl(activeCountryConfig.wheelImage)}
                alt={activeCountryConfig.wheelImageAlt}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
              <div className="absolute inset-x-4 bottom-3.5 text-left">
                <p className="text-[10px] font-mono font-semibold tracking-[0.12em] uppercase text-[#E4C98A]">
                  {switchCopy.curationKicker}
                </p>
                <h2 className="font-serif text-[22px] font-bold text-white leading-tight mt-0.5">
                  {switchCopy.curationTitle(activeCountryConfig.name[language] || activeCountryConfig.name.en)}
                </h2>
              </div>
            </div>
            <div className="p-4 space-y-3.5 text-left">
              <p className="text-[13.5px] font-sans text-[#3E4036] leading-relaxed">
                {switchCopy.curationBody(activeCountryConfig.name[language] || activeCountryConfig.name.en)}
              </p>
              <div className="pt-2.5 border-t border-[#23251E]/10">
                <p className="text-[10.5px] font-sans font-semibold text-[#7A786C] uppercase tracking-[0.08em] mb-1">
                  {switchCopy.regionsLabel}
                </p>
                <p className="text-[12.5px] font-sans text-[#1D1F19] leading-relaxed">
                  {activeCountryConfig.serviceAreas
                    .map((area) => (language === 'sr' || language === 'hu' ? area.nameLocal : area.nameEn))
                    .join(' · ')}
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                {onOpenCountrySelector && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      onOpenCountrySelector();
                    }}
                    className="w-full min-h-[44px] rounded-[12px] bg-[#800020] hover:bg-[#6A001A] text-white text-[13px] font-sans font-bold tracking-wide transition-all active:translate-y-[1px] cursor-pointer"
                  >
                    {switchCopy.switchCountryCta}
                  </button>
                )}
                {onSwitchToSerbia && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      onSwitchToSerbia();
                    }}
                    className="w-full min-h-[44px] rounded-[12px] border border-[#23251E]/25 bg-[#FAF9F5] hover:bg-[#F2EFE6] text-[#1D1F19] text-[13px] font-sans font-semibold transition-all active:translate-y-[1px] cursor-pointer"
                  >
                    {switchCopy.exploreSerbiaCta}
                  </button>
                )}
              </div>
            </div>
          </section>
        ) : (
        <section id="recommendations-section" className="relative -mx-5 mt-3.5">
          <div className="px-5 mb-1.5 flex items-center justify-between gap-2">
            <h2
              data-testid="home-curators-picks-heading"
              className="text-[11px] font-sans font-bold uppercase tracking-[0.16em] text-[#800020]"
            >
              {t.home_curators_picks || "Curator's picks"}
            </h2>
            <CompanionHelpButton context="home_discovery" className="-my-2 -mr-2" />
          </div>
          <PremiumCarousel
            key={`editorial-carousel-${activeCountryId}`}
            variant="editorial"
            items={recommendations}
            onSelect={onSelectRec}
            onIndexChange={(idx) => {
              setActiveRecIndex(idx);
              setActiveTooltipId(null);
            }}
            height="auto"
            renderItem={(item, isCenter) => (
              <HomeRecommendationCard
                item={item}
                isCenter={isCenter}
                language={language}
                t={t}
                lowSignalMode={lowSignalMode}
                onSelect={onSelectRec}
                isLiked={Boolean(likedIds?.has(String(item.id).trim()))}
                onToggleLike={onToggleLike}
                triggerHaptic={triggerHaptic}
              />
            )}
          />
        </section>
        )}

        {/* 3b. The Traveller's Companion — Compact Miniature Forest-Green Leather Book Invitation (immediately below Curators' Picks) */}
        {typeof onOpenCompanion === 'function' && (
          <TravellersCompanionShelfCard
            language={language}
            onOpen={() => {
              triggerHaptic(8);
              onOpenCompanion();
            }}
          />
        )}

        {/* 4. Thin Divider + Insider Discoveries Section */}
        {!isExpansionCurationEmpty && (() => {
          const isMontenegroHome = activeCountryId === 'montenegro';
          const isCroatiaHome = activeCountryId === 'croatia';
          const isHungaryHome = activeCountryId === 'hungary';
          const isSpainHome = activeCountryId === 'spain';
          const isGreeceHome = activeCountryId === 'greece';
          const isTurkeyHome = activeCountryId === 'turkey';
          const isItalyHome = activeCountryId === 'italy';
          const isNonSerbiaHome = activeCountryId !== 'serbia';
          const meHomeCopy = MONTENEGRO_UI_COPY[language] || MONTENEGRO_UI_COPY.en;
          const hrHomeCopy = CROATIA_UI_COPY[language] || CROATIA_UI_COPY.en;
          const huHomeCopy = HUNGARY_UI_COPY[language] || HUNGARY_UI_COPY.en;
          const esHomeCopy = SPAIN_UI_COPY[language] || SPAIN_UI_COPY.en;
          const grHomeCopy = GREECE_UI_COPY[language] || GREECE_UI_COPY.en;
          const trHomeCopy = TURKEY_UI_COPY[language] || TURKEY_UI_COPY.en;
          const itHomeCopy = ITALY_UI_COPY[language] || ITALY_UI_COPY.en;
          const featuredThumb = isMontenegroHome
            ? meHomeCopy.featuredThumb
            : isCroatiaHome
              ? hrHomeCopy.featuredThumb
              : isHungaryHome
                ? huHomeCopy.featuredThumb
                : isSpainHome
                  ? esHomeCopy.featuredThumb
                  : isGreeceHome
                    ? grHomeCopy.featuredThumb
                    : isTurkeyHome
                      ? trHomeCopy.featuredThumb
                      : isItalyHome
                        ? itHomeCopy.featuredThumb
                        : isNonSerbiaHome
                          ? (activeCountryConfig.wheelImage || '')
                          : kafanaDiscoveryThumb;
          const activeCountryNameEn = activeCountryConfig.brandTitle.replace(/^IDEMO\s+/i, '');
          const featuredTitle = isMontenegroHome
            ? meHomeCopy.featuredTitle
            : isCroatiaHome
              ? hrHomeCopy.featuredTitle
              : isHungaryHome
                ? huHomeCopy.featuredTitle
                : isSpainHome
                  ? esHomeCopy.featuredTitle
                  : isGreeceHome
                    ? grHomeCopy.featuredTitle
                    : isTurkeyHome
                      ? trHomeCopy.featuredTitle
                      : isItalyHome
                        ? itHomeCopy.featuredTitle
                        : isNonSerbiaHome
                          ? `Heritage table & local wine in ${activeCountryNameEn}`
                          : (t.home_discovery_kafana || 'A night in a kafana');
          const vistaTitle = isMontenegroHome
            ? meHomeCopy.vistaTitle
            : isCroatiaHome
              ? hrHomeCopy.vistaTitle
              : isHungaryHome
                ? huHomeCopy.vistaTitle
                : isSpainHome
                  ? esHomeCopy.vistaTitle
                  : isGreeceHome
                    ? grHomeCopy.vistaTitle
                    : isTurkeyHome
                      ? trHomeCopy.vistaTitle
                      : isItalyHome
                        ? itHomeCopy.vistaTitle
                        : isNonSerbiaHome
                          ? `Hidden panoramic vista in ${activeCountryNameEn}`
                          : (t.home_discovery_vista || 'Hidden summit vista');
          const eveningTitle = isMontenegroHome
            ? meHomeCopy.eveningTitle
            : isCroatiaHome
              ? hrHomeCopy.eveningTitle
              : isHungaryHome
                ? huHomeCopy.eveningTitle
                : isSpainHome
                  ? esHomeCopy.eveningTitle
                  : isGreeceHome
                    ? grHomeCopy.eveningTitle
                    : isTurkeyHome
                      ? trHomeCopy.eveningTitle
                      : isItalyHome
                        ? itHomeCopy.eveningTitle
                        : isNonSerbiaHome
                          ? `Old Town evenings in ${activeCountryNameEn}`
                          : (t.home_discovery_after_hours || 'After-hours Belgrade');
          return (
        <section
          data-testid="home-insider-section"
          className="mt-2.5 pt-2.5 border-t border-[#23251E]/75"
        >
          <h2
            data-testid="home-insider-heading"
            className="font-serif text-[22px] font-bold tracking-[-0.015em] text-[#1D1F19] leading-tight"
          >
            {t.home_insider_discoveries || 'Insider discoveries'}
          </h2>

          {/* Featured First Discovery Row */}
          <button
            type="button"
            data-testid="home-first-discovery-row"
            onClick={() => {
              triggerHaptic(15);
              setOpenedEnvelope('gastronomy');
              setEnvelopeRevealed(false);
            }}
            className="mt-2.5 w-full rounded-[12px] border border-[#23251E]/75 bg-[#FAF9F5]/60 p-2 pr-3.5 flex items-center gap-3.5 text-left min-h-[66px] hover:bg-[#FAF9F5] active:scale-[0.99] transition-all cursor-pointer"
          >
            <div className="w-[78px] h-[50px] rounded-[8px] overflow-hidden shrink-0 bg-[#E6E2D6] border border-[#23251E]/10">
              <LazyImage
                src={featuredThumb}
                alt={featuredTitle}
                loading="eager"
                containerClassName="w-full h-full bg-[#E6E2D6]"
                className="w-full h-full object-cover object-center"
                fallbackNode={
                  <div className="w-full h-full bg-[#EFECE3] flex items-center justify-center">
                    <EditorialKafanaRitualIcon size={22} className="text-brand-charcoal/75" />
                  </div>
                }
              />
            </div>
            <span className="flex-1 min-w-0 text-[15.5px] font-sans font-bold text-[#1D1F19] leading-snug truncate">
              {featuredTitle}
            </span>
            <ChevronRight size={19} className="text-[#23251E] shrink-0 stroke-[1.8]" aria-hidden="true" />
          </button>

          {/* Remaining Real Insider Discoveries (Summit Vista & Evening) cleanly reachable on scroll */}
          <div className="mt-12 space-y-2.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(15);
                setOpenedEnvelope('sunset');
                setEnvelopeRevealed(false);
              }}
              className="w-full rounded-[12px] border border-[#23251E]/35 bg-[#FAF9F5]/70 px-3.5 py-3 flex items-center justify-between gap-3 text-left min-h-[52px] hover:bg-[#FAF9F5] active:scale-[0.99] transition-all cursor-pointer"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-[8px] bg-[#EFECE3] border border-[#23251E]/10 flex items-center justify-center shrink-0">
                  <EditorialSummitVapourIcon size={18} className="text-brand-charcoal shrink-0" />
                </span>
                <span className="text-[14.5px] font-sans font-semibold text-[#1D1F19] leading-tight">
                  {vistaTitle}
                </span>
              </span>
              <ChevronRight size={17} className="text-[#5A584F] shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(15);
                setOpenedEnvelope('after_hours');
                setEnvelopeRevealed(false);
              }}
              className="w-full rounded-[12px] border border-[#23251E]/35 bg-[#FAF9F5]/70 px-3.5 py-3 flex items-center justify-between gap-3 text-left min-h-[52px] hover:bg-[#FAF9F5] active:scale-[0.99] transition-all cursor-pointer"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-[8px] bg-[#EFECE3] border border-[#23251E]/10 flex items-center justify-center shrink-0">
                  <EditorialAfterHoursIcon size={18} className="text-brand-charcoal shrink-0" />
                </span>
                <span className="text-[14.5px] font-sans font-semibold text-[#1D1F19] leading-tight">
                  {eveningTitle}
                </span>
              </span>
              <ChevronRight size={17} className="text-[#5A584F] shrink-0" aria-hidden="true" />
            </button>

            {(!isNonSerbiaHome || isMontenegroHome || isCroatiaHome) && typeof onOpenQuickPlans === 'function' && (
              <button
                type="button"
                data-testid="home-quick-plans-entry"
                onClick={onOpenQuickPlans}
                className="w-full rounded-[12px] border border-[#800020]/30 bg-[#FAF9F5] px-3.5 py-3 flex items-center justify-between gap-3 text-left min-h-[54px] hover:bg-[#F5F1E7] active:scale-[0.99] transition-all cursor-pointer"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-[8px] bg-[#800020]/10 border border-[#800020]/15 flex items-center justify-center shrink-0 text-[#800020]">
                    <Clock size={17} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14.5px] font-sans font-bold text-[#1D1F19] leading-tight">
                      {language === 'sr'
                        ? 'Imate par slobodnih sati?'
                        : language === 'hu'
                          ? 'Van pár szabad órája?'
                          : language === 'es'
                            ? '¿Tienes unas horas libres?'
                            : language === 'de'
                              ? 'Ein paar Stunden frei?'
                              : language === 'ru'
                                ? 'Есть пара свободных часов?'
                                : language === 'zh'
                                  ? '有几小时空闲？'
                                  : 'Free for a few hours?'}
                    </span>
                    <span className="block text-[12px] font-sans text-[#5A584F] leading-tight mt-0.5 truncate">
                      {isMontenegroHome
                        ? (language === 'sr'
                            ? 'Spremni planovi · npr. 4h, Boka Kotorska, bez auta'
                            : language === 'es'
                              ? 'Planes listos · ej. 4h, Bahía de Kotor, sin coche'
                              : language === 'de'
                                ? 'Fertige Pläne · z. B. 4 Std., Bucht von Kotor, ohne Auto'
                                : language === 'ru'
                                  ? 'Готовые планы · напр. 4ч, Бока-Которска, без авто'
                                  : language === 'zh'
                                    ? '即用精选行程 · 如 4小时、科托尔湾、无车'
                                    : 'Ready-made plans · e.g. 4h, Kotor Bay, no car')
                        : isCroatiaHome
                          ? (language === 'sr'
                              ? 'Spremni planovi · npr. 4h, Dubrovnik, bez auta'
                              : language === 'es'
                                ? 'Planes listos · ej. 4h, Dubrovnik, sin coche'
                                : language === 'de'
                                  ? 'Fertige Pläne · z. B. 4 Std., Dubrovnik, ohne Auto'
                                  : language === 'ru'
                                    ? 'Готовые планы · напр. 4ч, Дубровник, без авто'
                                    : language === 'zh'
                                      ? '即用精选行程 · 如 4小时、杜布罗夫尼克、无车'
                                      : 'Ready-made plans · e.g. 4h, Dubrovnik, no car')
                          : (language === 'sr'
                              ? 'Spremni planovi · npr. 4h, Novi Beograd, bez auta'
                              : language === 'es'
                                ? 'Planes listos · ej. 4h, Nuevo Belgrado, sin coche'
                                : language === 'de'
                                  ? 'Fertige Pläne · z. B. 4 Std., Neu-Belgrad, ohne Auto'
                                  : language === 'ru'
                                    ? 'Готовые планы · напр. 4ч, Новый Белград, без авто'
                                    : language === 'zh'
                                      ? '即用编辑行程 · 如 4小时、新贝尔格莱德、无车'
                                      : 'Ready-made plans · e.g. 4h, New Belgrade, no car')}
                    </span>
                  </span>
                </span>
                <ChevronRight size={17} className="text-[#800020] shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>

          {(isMontenegroHome || isCroatiaHome || isHungaryHome || isSpainHome || isGreeceHome || isTurkeyHome || isItalyHome) && (
            <div className="mt-6 pt-5 border-t border-[#E2DDD1] space-y-4">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] font-black text-[#800020]">
                  {isCroatiaHome
                    ? (language === 'sr' ? 'HRVATSKA — UREDNIČKE BILJEŠKE' : 'CROATIA DECODED')
                    : isHungaryHome
                      ? (language === 'hu' ? 'MAGYARORSZÁG — SZERKESZTŐI JEGYZETEK' : language === 'sr' ? 'MAĐARSKA — UREDNIČKE BELEŠKE' : 'HUNGARY DECODED')
                      : isSpainHome
                        ? (language === 'es' ? 'ESPAÑA — NOTAS EDITORIALES' : language === 'sr' ? 'ŠPANIJA — UREDNIČKE BELEŠKE' : language === 'de' ? 'SPANIEN — REDAKTIONSNOTIZEN' : language === 'hu' ? 'SPANYOLORSZÁG — SZERKESZTŐI JEGYZETEK' : language === 'ru' ? 'ИСПАНИЯ — ЗАМЕТКИ РЕДАКЦИИ' : language === 'zh' ? '西班牙 — 编辑深度指南' : 'SPAIN DECODED')
                        : isGreeceHome
                          ? (language === 'sr' ? 'GRČKA — UREDNIČKE BELEŠKE' : language === 'es' ? 'GRECIA — NOTAS EDITORIALES' : language === 'de' ? 'GRIECHENLAND — REDAKTIONSNOTIZEN' : language === 'hu' ? 'GÖRÖGORSZÁG — SZERKESZTŐI JEGYZETEK' : language === 'ru' ? 'ГРЕЦИЯ — ЗАМЕТКИ РЕДАКЦИИ' : language === 'zh' ? '希腊 — 编辑深度指南' : 'GREECE DECODED')
                          : isTurkeyHome
                            ? (language === 'sr' ? 'TURSKA — UREDNIČKE BELEŠKE' : language === 'es' ? 'TURQUÍA — NOTAS EDITORIALES' : language === 'de' ? 'TÜRKEI — REDAKTIONSNOTIZEN' : language === 'hu' ? 'TÖRÖKORSZÁG — SZERKESZTŐI JEGYZETEK' : language === 'ru' ? 'ТУРЦИЯ — ЗАМЕТКИ РЕДАКЦИИ' : language === 'zh' ? '土耳其 — 编辑深度指南' : 'TURKEY DECODED')
                            : isItalyHome
                              ? (language === 'sr' ? 'ITALIJA — UREDNIČKE BELEŠKE' : language === 'es' ? 'ITALIA — NOTAS EDITORIALES' : language === 'de' ? 'ITALIEN — REDAKTIONSNOTIZEN' : language === 'hu' ? 'OLASZORSZÁG — SZERKESZTŐI JEGYZETEK' : language === 'ru' ? 'ИТАЛИЯ — ЗАМЕТКИ РЕДАКЦИИ' : language === 'zh' ? '意大利 — 编辑深度指南' : 'ITALY DECODED')
                              : (language === 'sr' ? 'CRNA GORA — UREDNIČKE BELEŠKE' : 'MONTENEGRO DECODED')}
                </p>
                <h3 className="font-serif text-[19px] font-bold text-[#1D1F19] mt-0.5">
                  {language === 'hu'
                    ? 'Hasznos tippek és helyi kifejezések'
                    : language === 'sr'
                      ? 'Korisni saveti i lokalni izrazi'
                      : language === 'es'
                        ? 'Notas esenciales y ritmo local'
                        : language === 'de'
                          ? 'Wichtige Hinweise & lokaler Rhythmus'
                          : language === 'ru'
                            ? 'Полезные заметки и местный ритм'
                            : language === 'zh'
                              ? '实用贴士与当地生活节奏'
                              : 'Essential Field Notes & Local Rhythm'}
                </h3>
              </div>
              <div className="space-y-2.5">
                {(isCroatiaHome ? CROATIA_ESSENTIALS_NOTES : isHungaryHome ? HUNGARY_ESSENTIALS_NOTES : isSpainHome ? SPAIN_ESSENTIALS_NOTES : isGreeceHome ? GREECE_ESSENTIALS_NOTES : isTurkeyHome ? TURKEY_ESSENTIALS_NOTES : isItalyHome ? ITALY_ESSENTIALS_NOTES : MONTENEGRO_ESSENTIALS_NOTES).map((note: any) => (
                  <div
                    key={note.titleEn}
                    className="rounded-2xl bg-white border border-[#E5E2D8] p-3.5 space-y-1 text-left"
                  >
                    <p className="text-[13px] font-bold text-[#1D1F19]">
                      {language === 'hu' && note.titleHu
                        ? note.titleHu
                        : language === 'sr' && note.titleSr
                          ? note.titleSr
                          : language === 'es' && note.titleEs
                            ? note.titleEs
                            : language === 'de' && note.titleDe
                              ? note.titleDe
                              : language === 'ru' && note.titleRu
                                ? note.titleRu
                                : language === 'zh' && note.titleZh
                                  ? note.titleZh
                                  : note.titleEn}
                    </p>
                    <p className="text-[12px] leading-relaxed text-[#555348]">
                      {language === 'hu' && note.bodyHu
                        ? note.bodyHu
                        : language === 'sr' && note.bodySr
                          ? note.bodySr
                          : language === 'es' && note.bodyEs
                            ? note.bodyEs
                            : language === 'de' && note.bodyDe
                              ? note.bodyDe
                              : language === 'ru' && note.bodyRu
                                ? note.bodyRu
                                : language === 'zh' && note.bodyZh
                                  ? note.bodyZh
                                  : note.bodyEn}
                    </p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(isCroatiaHome ? CROATIA_LOCAL_EXPRESSIONS : isHungaryHome ? HUNGARY_LOCAL_EXPRESSIONS : isSpainHome ? SPAIN_LOCAL_EXPRESSIONS : isGreeceHome ? GREECE_LOCAL_EXPRESSIONS : isTurkeyHome ? TURKEY_LOCAL_EXPRESSIONS : isItalyHome ? ITALY_LOCAL_EXPRESSIONS : MONTENEGRO_LOCAL_EXPRESSIONS).map((expr) => (
                  <div
                    key={expr.term}
                    className="rounded-2xl bg-[#F5F2EA] border border-[#E5E2D8] p-3 text-left space-y-0.5"
                  >
                    <p className="font-serif text-[14px] font-black text-[#800020]">{expr.term}</p>
                    <p className="text-[11px] font-bold text-[#23251E]">{expr.meaning}</p>
                    <p className="text-[10.5px] leading-snug text-[#5A584F]">{expr.context}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
          );
        })()}
      </div>

      {/* Dynamic Dispatch Modal Reveal */}
      <AnimatePresence>
        {openedEnvelope && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-black/40 backdrop-blur-sm flex items-center justify-center p-6"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 15 }}
              className="bg-[#FAF9F5] border-2 border-[#E3DFD5] w-full max-w-[360px] rounded-[36px] overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.15)] p-8 flex flex-col items-center text-center relative"
            >
              <button 
                onClick={() => {
                  setOpenedEnvelope(null);
                  setEnvelopeRevealed(false);
                  triggerHaptic(10);
                }} 
                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-brand-charcoal/5 flex items-center justify-center text-brand-charcoal hover:bg-brand-charcoal/10 transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>

              {/* Physical Sealed Letter Visual Interface */}
              {!envelopeRevealed ? (
                <div className="space-y-6 py-6 w-full flex flex-col items-center">
                  <div className="w-16 h-12 border border-[#8C8A7D]/30 bg-white/40 rounded-lg relative flex items-center justify-center shadow-inner">
                    <div className="absolute top-0 inset-x-0 h-0.5 bg-[#8C8A7D]/10" />
                    {/* The Crimson Monogram Wax Seal */}
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        triggerHaptic([10, 30]);
                        setEnvelopeRevealed(true);
                      }}
                      className="w-10 h-10 rounded-full bg-[#8A1F1F] text-[#FFF4F4] flex items-center justify-center font-serif text-xs font-bold shadow-[0_4px_10px_rgba(138,31,31,0.4)] border border-[#751717] relative z-10 cursor-pointer"
                    >
                      С
                    </motion.button>
                  </div>
                  
                  <div className="space-y-2">
                    <span className="text-[10px] uppercase tracking-[0.3em] font-black text-accent-red">SECRET NO: {openedEnvelope === 'sunset' ? '01' : openedEnvelope === 'gastronomy' ? '02' : '03'}</span>
                    <h4 className="text-xl font-serif text-brand-charcoal">
                      {activeCountryId === 'hungary'
                        ? openedEnvelope === 'sunset'
                          ? 'The Danube & Hilltop Vista'
                          : openedEnvelope === 'gastronomy'
                            ? 'The Csárda & Cellar Dispatch'
                            : 'The Thermal & Evening Dispatch'
                        : activeCountryId === 'spain'
                          ? openedEnvelope === 'sunset'
                            ? 'The Plaza & Sierra Vista'
                            : openedEnvelope === 'gastronomy'
                              ? 'The Taberna & Bodega Dispatch'
                              : 'The Paseo & Evening Dispatch'
                          : activeCountryId === 'greece'
                            ? openedEnvelope === 'sunset'
                              ? 'The Acropolis & Sanctuary Vista'
                              : openedEnvelope === 'gastronomy'
                                ? 'The Taverna & Cellar Dispatch'
                                : 'The Plaka & Aegean Dispatch'
                            : activeCountryId === 'turkey'
                              ? openedEnvelope === 'sunset'
                                ? 'The Bosphorus & Cappadocia Vista'
                                : openedEnvelope === 'gastronomy'
                                  ? 'The Meyhane & Ocakbaşı Dispatch'
                                  : 'The Galata & Golden Horn Dispatch'
                              : activeCountryId === 'italy'
                                ? openedEnvelope === 'sunset'
                                  ? 'The Dolomites & Amalfi Vista'
                                  : openedEnvelope === 'gastronomy'
                                    ? 'The Trattoria & Cellar Dispatch'
                                    : 'The Trastevere & Lagoon Dispatch'
                                : activeCountryId === 'montenegro' || activeCountryId === 'croatia'
                                  ? openedEnvelope === 'sunset'
                                    ? 'The Coast & Mountain Vista'
                                    : openedEnvelope === 'gastronomy'
                                      ? 'The Konoba & Cellar Dispatch'
                                      : 'The Old Town Evening Dispatch'
                                  : activeCountryId !== 'serbia'
                                    ? openedEnvelope === 'sunset'
                                      ? 'The Panoramic Vista Dispatch'
                                      : openedEnvelope === 'gastronomy'
                                        ? 'The Heritage Table Dispatch'
                                        : 'The Old Town Evening Dispatch'
                                    : openedEnvelope === 'sunset'
                                      ? 'The Summit & Vapour Link'
                                      : openedEnvelope === 'gastronomy'
                                        ? 'The Kafana Code Link'
                                        : 'The Gilded After-Hours Link'}
                    </h4>
                    <p className="text-xs text-brand-charcoal/60 leading-relaxed max-w-[240px] mx-auto">
                      {activeCountryId === 'montenegro'
                        ? (MONTENEGRO_UI_COPY[language] || MONTENEGRO_UI_COPY.en).dispatchSubtitle
                        : activeCountryId === 'croatia'
                          ? (CROATIA_UI_COPY[language] || CROATIA_UI_COPY.en).dispatchSubtitle
                          : activeCountryId === 'hungary'
                            ? (HUNGARY_UI_COPY[language] || HUNGARY_UI_COPY.en).dispatchSubtitle
                            : activeCountryId === 'spain'
                              ? (SPAIN_UI_COPY[language] || SPAIN_UI_COPY.en).dispatchSubtitle
                              : activeCountryId === 'greece'
                                ? (GREECE_UI_COPY[language] || GREECE_UI_COPY.en).dispatchSubtitle
                                : activeCountryId === 'turkey'
                                  ? (TURKEY_UI_COPY[language] || TURKEY_UI_COPY.en).dispatchSubtitle
                                  : activeCountryId === 'italy'
                                    ? (ITALY_UI_COPY[language] || ITALY_UI_COPY.en).dispatchSubtitle
                                    : activeCountryId !== 'serbia'
                                      ? `This sealed dispatch selects a curated ${activeCountryConfig.brandTitle.replace(/^IDEMO\s+/i, '')} experience matched to your active Mood Orbit.`
                                      : 'This sealed dispatch contains a personalized recommendation aligned with your active vibe match matrix and the Belgrade Waterfront spring calendar.'}
                    </p>
                  </div>

                  <button 
                    onClick={() => {
                      triggerHaptic([10, 30]);
                      setEnvelopeRevealed(true);
                    }}
                    className="w-full h-11 bg-[#800020] hover:bg-[#660019] text-white rounded-xl font-sans font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-xs border border-[#800020]/20 active:translate-y-[1px] active:shadow-none cursor-pointer"
                  >
                    Break Wax Seal & Read
                  </button>
                </div>
              ) : (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6 py-2 w-full text-left"
                >
                  {(() => {
                    const mystery = getMysteryRec(openedEnvelope) || {};
                    const mysteryId = mystery.id || '';
                    const mysteryUi: Record<string, { dispatch: string; match: string; note: string; duration: string; transit: string; viewDetails: string; flexible: string; calibrated: string; central: string }> = {
                      en: { dispatch: 'REVEALED DISPATCH', match: 'DYNAMIC CALIBRATION MATCH', note: 'Concierge Secret Note:', duration: 'Duration', transit: 'Transit', viewDetails: 'View Details', flexible: 'Flexible', calibrated: 'Calibrated experience.', central: 'Central' },
                      sr: { dispatch: 'OTKRIVENA PREPORUKA', match: 'KALIBRISANI IZBOR', note: 'Tajna beleška konsijerža:', duration: 'Trajanje', transit: 'Prevoz', viewDetails: 'Prikaži detalje', flexible: 'Fleksibilno', calibrated: 'Kalibrisano iskustvo.', central: 'Centar' },
                      hu: { dispatch: 'FELFEDEZETT AJÁNLÁS', match: 'SZEMÉLYRE SZABOTT TALÁLAT', note: 'Concierge titkos jegyzet:', duration: 'Időtartam', transit: 'Közlekedés', viewDetails: 'Részletek megtekintése', flexible: 'Rugalmas', calibrated: 'Személyre szabott élmény.', central: 'Központi' },
                      de: { dispatch: 'ENTHÜLLTE EMPFEHLUNG', match: 'PERSÖNLICHE PASSUNG', note: 'Geheimtipp des Concierge:', duration: 'Dauer', transit: 'Anreise', viewDetails: 'Details ansehen', flexible: 'Flexibel', calibrated: 'Kuratierte Empfehlung.', central: 'Zentral' },
                      es: { dispatch: 'RECOMENDACIÓN REVELADA', match: 'SELECCIÓN CALIBRADA', note: 'Nota secreta del Concierge:', duration: 'Duración', transit: 'Traslado', viewDetails: 'Ver detalles', flexible: 'Flexible', calibrated: 'Experiencia calibrada.', central: 'Céntrico' },
                      ru: { dispatch: 'ОТКРЫТАЯ РЕКОМЕНДАЦИЯ', match: 'ПОДБОР ПО НАСТРОЕНИЮ', note: 'Секретная заметка консьержа:', duration: 'Длительность', transit: 'Транспорт', viewDetails: 'Подробнее', flexible: 'Гибко', calibrated: 'Подобранный опыт.', central: 'Центр' },
                      zh: { dispatch: '专属揭晓推荐', match: '动态灵感匹配', note: '礼宾私藏笔记：', duration: '时长', transit: '交通', viewDetails: '查看详情', flexible: '灵活安排', calibrated: '为您臻选的体验。', central: '市中心' },
                    };
                    const mUi = mysteryUi[language] || mysteryUi.en;
                    const localizedMysteryTitle = getLocalizedValue(mystery, 'title', language) || mystery.title || 'Exclusive Secret';
                    const localizedMysteryNote =
                      (language === 'en' && activeCountryId === 'serbia' ? CYRILLIC_DICTIONARY[mysteryId]?.tip : null) ||
                      resolveLocalizedPlanField(mystery, 'insiderTip', language) ||
                      getLocalizedValue(mystery, 'shortDescription', language) ||
                      mUi.calibrated;
                    const localizedMysteryDuration = mystery.duration
                      ? getLocalizedValue(mystery, 'duration', language)
                      : mUi.flexible;
                    const localizedMysteryTransit = mystery.preferredTransport
                      ? getCompactTransportIndicator(mystery.preferredTransport, language)
                      : mUi.central;
                    return (
                      <>
                        <div className="border-b border-border-main/50 pb-4">
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-[8px] uppercase tracking-[0.2em] font-black text-accent-red">{mUi.dispatch}</span>
                            <span className="text-[9px] font-mono text-[#8C8A7D]">🌿 {mUi.match}</span>
                          </div>
                          <h4 className="text-2xl font-serif text-brand-charcoal tracking-tight">
                            {localizedMysteryTitle}
                          </h4>
                          {activeCountryId === 'serbia' && CYRILLIC_DICTIONARY[mysteryId] && (
                            <p className="text-xs font-serif italic text-[#8C8A7D] mt-1">
                              {CYRILLIC_DICTIONARY[mysteryId].cyrillic}
                            </p>
                          )}
                        </div>

                        <div className="space-y-3.5">
                          <div className="p-4 bg-[#F5F4EE] rounded-2xl border border-border-main/40 text-xs text-[#3A3D32] leading-relaxed relative">
                            <p className="font-serif italic text-brand-charcoal/80 mb-2 font-medium font-bold text-accent-red">{mUi.note}</p>
                            <p className="font-sans font-light">
                              {localizedMysteryNote}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-[10px] text-brand-charcoal/70 bg-white/40 border border-[#EBEBE6] p-3 rounded-2xl">
                            <div>
                              <span className="block text-[#8C8A7D] uppercase tracking-wider text-[7.5px] font-bold">{mUi.duration}</span>
                              <span className="font-medium text-brand-charcoal">{localizedMysteryDuration}</span>
                            </div>
                            <div>
                              <span className="block text-[#8C8A7D] uppercase tracking-wider text-[7.5px] font-bold">{mUi.transit}</span>
                              <span className="font-medium text-brand-charcoal">{localizedMysteryTransit}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <button 
                            onClick={() => {
                              if (mysteryId) onSelectRec(mysteryId);
                              setOpenedEnvelope(null);
                              setEnvelopeRevealed(false);
                              triggerHaptic(10);
                            }}
                            className="flex-1 h-11 bg-[#800020] hover:bg-[#660019] text-white rounded-xl font-sans font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-xs border border-[#800020]/20 active:translate-y-[1px] active:shadow-none cursor-pointer"
                          >
                            <Eye size={14} /> {mUi.viewDetails}
                          </button>
                          <button 
                            onClick={() => {
                              setOpenedEnvelope(null);
                              setEnvelopeRevealed(false);
                            }}
                            className="px-4 h-11 bg-white border border-[#E5E3DB] text-brand-charcoal font-sans font-bold rounded-xl text-xs hover:bg-[#F3F2EC] active:translate-y-[1px] transition-all cursor-pointer"
                          >
                            Dismiss
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </motion.div>
              )}
            </motion.div>
          </motion.div>
        )}

        {/* Expanded Useful Tip (Serbia Decoded) Modal */}
        {selectedTip && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-black/40 backdrop-blur-sm flex items-center justify-center p-6"
            onClick={() => {
              setSelectedTip(null);
              triggerHaptic(10);
            }}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 15 }}
              className="bg-[#FAF9F5] border-2 border-[#E3DFD5] w-full max-w-[420px] rounded-[36px] overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.15)] p-8 flex flex-col relative text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                onClick={() => {
                  setSelectedTip(null);
                  triggerHaptic(10);
                }} 
                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-brand-charcoal/5 flex items-center justify-center text-brand-charcoal hover:bg-brand-charcoal/10 transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>

              <div className="space-y-4 pt-2">
                <div className="flex justify-between items-center border-b border-border-main/30 pb-3">
                  <span className="text-[12px] uppercase tracking-widest text-accent-red font-bold">
                    {formatCategory(selectedTip.category, t)}
                  </span>
                  <span className="text-[14px] font-serif italic text-brand-charcoal/40 font-bold">
                    {selectedTip.id.replace(/[_-]/g, ' ').toUpperCase()}
                  </span>
                </div>

                <h4 className="text-[24px] font-serif font-bold leading-tight text-brand-charcoal">
                  {getLocalizedValue(selectedTip, 'title', language)}
                </h4>

                <div className="max-h-[300px] overflow-y-auto pr-1 text-[16.5px] text-brand-charcoal/80 leading-relaxed font-normal space-y-3 font-sans">
                  <p>{getLocalizedValue(selectedTip, 'description', language)}</p>
                  {selectedTip.equivalentPhrases && (
                    <div className="pt-3 border-t border-border-main/20 mt-3 bg-brand-pearl/25 p-3.5 rounded-2xl border border-border-main/10">
                      <span className="block text-[11px] uppercase tracking-wider text-[#8C8A7D] font-black mb-1">Equivalent / Pronunciation</span>
                      <p className="text-[15px] text-[#8C8A7D] italic">
                        {selectedTip.equivalentPhrases}
                      </p>
                    </div>
                  )}
                </div>

                {(selectedTip.link || selectedTip.androidLink || selectedTip.iosLink) && (
                  <div className="pt-4 border-t border-border-main/20 flex flex-wrap gap-2 items-center justify-end w-full">
                    {(selectedTip.id === '11' || selectedTip.id === 'belgrade-parking') ? (
                      <div className="flex flex-col sm:flex-row gap-2.5 w-full justify-between items-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            routeOutboundAction({
                              type: 'INTERNAL',
                              onInternalAction: () => {
                                setSelectedTip(null);
                                if (onNavigateToProfile) onNavigateToProfile();
                              }
                            });
                          }}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-wider bg-[#8A1F1F] text-white hover:bg-[#721919] transition-all active:scale-95 cursor-pointer shadow-sm"
                        >
                          {language === 'sr' ? 'Otvori Pomoćnik za parking (IDEMO)' : language === 'zh' ? '打开 IDEMO 停车助手' : 'Open IDEMO Parking Assistant'} <ArrowRight size={12} />
                        </button>
                        {selectedTip.link && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onOpenExternalLink) {
                                onOpenExternalLink(selectedTip.link, getLocalizedValue(selectedTip, 'title', language));
                              } else {
                                routeOutboundAction({ url: selectedTip.link, type: 'WEB', title: getLocalizedValue(selectedTip, 'title', language) });
                              }
                            }}
                            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl text-[11px] uppercase tracking-wider font-bold text-brand-charcoal/80 hover:underline cursor-pointer"
                          >
                            {language === 'sr' ? 'Zvanični sajt (Parking Servis)' : language === 'zh' ? '官方网站' : 'Official Site'} <ExternalLink size={11} />
                          </button>
                        )}
                      </div>
                    ) : (
                      <>
                        {selectedTip.androidLink && (
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onOpenExternalLink) {
                                onOpenExternalLink(selectedTip.androidLink, `${getLocalizedValue(selectedTip, 'title', language)} — Android`);
                              } else {
                                routeOutboundAction({ 
                                  url: selectedTip.androidLink, 
                                  type: 'EXTERNAL_INTENT', 
                                  fallbackData: { fallbackUrl: selectedTip.link }
                                });
                              }
                            }} 
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider bg-brand-charcoal text-[#FAF9F5] hover:bg-brand-charcoal/95 transition-all active:scale-95 cursor-pointer"
                          >
                            Android <ExternalLink size={11} />
                          </button>
                        )}
                        {selectedTip.iosLink && (
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onOpenExternalLink) {
                                onOpenExternalLink(selectedTip.iosLink, `${getLocalizedValue(selectedTip, 'title', language)} — iOS`);
                              } else {
                                routeOutboundAction({ 
                                  url: selectedTip.iosLink, 
                                  type: 'EXTERNAL_INTENT', 
                                  fallbackData: { fallbackUrl: selectedTip.link }
                                });
                              }
                            }} 
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider bg-brand-charcoal text-[#FAF9F5] hover:bg-brand-charcoal/95 transition-all active:scale-95 cursor-pointer"
                          >
                            iOS App <ExternalLink size={11} />
                          </button>
                        )}
                        {selectedTip.link && !selectedTip.androidLink && !selectedTip.iosLink && (
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onOpenExternalLink) {
                                onOpenExternalLink(selectedTip.link, getLocalizedValue(selectedTip, 'title', language));
                              } else {
                                routeOutboundAction({ url: selectedTip.link, type: 'WEB', title: getLocalizedValue(selectedTip, 'title', language) });
                              }
                            }} 
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-[13.5px] uppercase tracking-widest font-bold text-accent-red hover:underline cursor-pointer"
                          >
                            {t.action_link || 'Learn More'} <ExternalLink size={12} />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* Expanded Did You Know (Fun Fact) Modal */}
        {selectedFact && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-black/40 backdrop-blur-sm flex items-center justify-center p-6"
            onClick={() => {
              setSelectedFact(null);
              triggerHaptic(10);
            }}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 15 }}
              className="bg-[#FAF9F5] border-2 border-[#E3DFD5] w-full max-w-[420px] rounded-[36px] overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.15)] p-8 flex flex-col relative text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                onClick={() => {
                  setSelectedFact(null);
                  triggerHaptic(10);
                }} 
                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-brand-charcoal/5 flex items-center justify-center text-brand-charcoal hover:bg-brand-charcoal/10 transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>

              <div className="space-y-4 pt-2">
                <div className="flex items-center gap-2 border-b border-border-main/30 pb-3">
                  <div className="w-2.5 h-2.5 bg-accent-red rounded-sm rotate-45" />
                  <p className="text-[12px] uppercase font-black tracking-[0.2em] text-[#8C8A7D]">
                    {t.mystery_label || 'Did You Know'}
                  </p>
                </div>

                <div className="max-h-[350px] overflow-y-auto pr-1 space-y-4">
                  <p className="text-[21px] font-serif text-brand-charcoal leading-snug">
                    {getLocalizedValue(selectedFact, 'fact', language)}
                  </p>
                  
                  <div className="pt-4 border-t border-border-main">
                    <p className="text-[12px] uppercase tracking-[0.3em] text-accent-red font-black mb-1.5">{t.revelation_label}</p>
                    <p className="text-[16.5px] text-[#5C5E54] leading-relaxed italic">
                      {getLocalizedValue(selectedFact, 'whyItMatters', language)}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. CULTURAL BRIEFINGS PILLAR (rendered only for destinations with curated cultural modules; fail-closed for future countries) */}
      {(activeUsefulTips.length > 0 || activeDidYouKnow.length > 0) && (
      <section id="home-cultural-briefings" className="space-y-4 pt-2 border-t border-border-main/20">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <h3 className="text-xl font-serif tracking-tight text-brand-charcoal">
              {isMontenegro || isCroatia || isHungary || isSpain || isGreece || isTurkey || isItaly
                ? language === 'hu'
                  ? 'Kulturális tájékoztató'
                  : language === 'sr'
                  ? 'Kulturni brifinzi'
                  : language === 'es'
                  ? 'Informes Culturales'
                  : language === 'de'
                  ? 'Kultur-Briefings'
                  : language === 'ru'
                  ? 'Культурные заметки'
                  : language === 'zh'
                  ? '文化简报'
                  : 'Cultural Briefings'
                : language === 'sr'
                ? 'Kulturni brifinzi'
                : language === 'zh'
                ? '文化简报'
                : 'Cultural Briefings'}
            </h3>
            <p className="text-[12px] uppercase tracking-[0.2em] font-extrabold text-[#5C5A4D]">
            {isMontenegro
              ? language === 'sr'
                ? 'SVE ŠTO TREBA DA ZNATE O CRNOJ GORI'
                : language === 'es'
                ? '¿QUÉ DEBO SABER SOBRE MONTENEGRO?'
                : language === 'de'
                ? 'WAS SOLLTE ICH ÜBER MONTENEGRO WISSEN?'
                : language === 'ru'
                ? 'ЧТО СТОИТ ЗНАТЬ О ЧЕРНОГОРИИ?'
                : language === 'zh'
                ? '深入了解黑山风土的专属窗口'
                : 'WHAT SHOULD I KNOW ABOUT MONTENEGRO?'
              : isCroatia
                ? language === 'sr'
                  ? 'SVE ŠTO TREBATE ZNATI O HRVATSKOJ'
                  : language === 'es'
                  ? '¿QUÉ DEBO SABER SOBRE CROACIA?'
                  : language === 'de'
                  ? 'WAS SOLLTE ICH ÜBER KROATIEN WISSEN?'
                  : language === 'ru'
                  ? 'ЧТО СТОИТ ЗНАТЬ О ХОРВАТИИ?'
                  : language === 'zh'
                  ? '深入了解克罗地亚风土的专属窗口'
                  : 'WHAT SHOULD I KNOW ABOUT CROATIA?'
                : isHungary
                ? language === 'hu'
                  ? 'MIT ÉRDEMES TUDNI MAGYARORSZÁGRÓL?'
                  : language === 'sr'
                  ? 'SVE ŠTO TREBA DA ZNATE O MAĐARSKOJ'
                  : language === 'es'
                  ? '¿QUÉ DEBO SABER SOBRE HUNGRÍA?'
                  : language === 'de'
                  ? 'WAS SOLLTE ICH ÜBER UNGARN WISSEN?'
                  : language === 'ru'
                  ? 'ЧТО СТОИТ ЗНАТЬ О ВЕНГРИИ?'
                  : language === 'zh'
                  ? '深入了解匈牙利风土的专属窗口'
                  : 'WHAT SHOULD I KNOW ABOUT HUNGARY?'
                : isSpain
                ? language === 'es'
                  ? '¿QUÉ DEBO SABER SOBRE ESPAÑA?'
                  : language === 'sr'
                  ? 'SVE ŠTO TREBA DA ZNATE O ŠPANIJI'
                  : language === 'hu'
                  ? 'MIT ÉRDEMES TUDNI SPANYOLORSZÁGRÓL?'
                  : language === 'de'
                  ? 'WAS SOLLTE ICH ÜBER SPANIEN WISSEN?'
                  : language === 'ru'
                  ? 'ЧТО СТОИТ ЗНАТЬ ОБ ИСПАНИИ?'
                  : language === 'zh'
                  ? '深入了解西班牙风土的专属窗口'
                  : 'WHAT SHOULD I KNOW ABOUT SPAIN?'
                : isGreece
                ? language === 'sr'
                  ? 'SVE ŠTO TREBA DA ZNATE O GRČKOJ'
                  : language === 'es'
                  ? '¿QUÉ DEBO SABER SOBRE GRECIA?'
                  : language === 'hu'
                  ? 'MIT ÉRDEMES TUDNI GÖRÖGORSZÁGRÓL?'
                  : language === 'de'
                  ? 'WAS SOLLTE ICH ÜBER GRIECHENLAND WISSEN?'
                  : language === 'ru'
                  ? 'ЧТО СТОИТ ЗНАТЬ О ГРЕЦИИ?'
                  : language === 'zh'
                  ? '深入了解希腊风土的专属窗口'
                  : 'WHAT SHOULD I KNOW ABOUT GREECE?'
                : isTurkey
                ? language === 'sr'
                  ? 'SVE ŠTO TREBA DA ZNATE O TURSKOJ'
                  : language === 'es'
                  ? '¿QUÉ DEBO SABER SOBRE TURQUÍA?'
                  : language === 'hu'
                  ? 'MIT ÉRDEMES TUDNI TÖRÖKORSZÁGRÓL?'
                  : language === 'de'
                  ? 'WAS SOLLTE ICH ÜBER DIE TÜRKEI WISSEN?'
                  : language === 'ru'
                  ? 'ЧТО СТОИТ ЗНАТЬ О ТУРЦИИ?'
                  : language === 'zh'
                  ? '深入了解土耳其风土的专属窗口'
                  : 'WHAT SHOULD I KNOW ABOUT TURKEY?'
                : isItaly
                ? language === 'sr'
                  ? 'SVE ŠTO TREBA DA ZNATE O ITALIJI'
                  : language === 'es'
                  ? '¿QUÉ DEBO SABER SOBRE ITALIA?'
                  : language === 'hu'
                  ? 'MIT ÉRDEMES TUDNI OLASZORSZÁGRÓL?'
                  : language === 'de'
                  ? 'WAS SOLLTE ICH ÜBER ITALIEN WISSEN?'
                  : language === 'ru'
                  ? 'ЧТО СТОИТ ЗНАТЬ ОБ ИТАЛИИ?'
                  : language === 'zh'
                  ? '深入了解意大利风土的专属窗口'
                  : 'WHAT SHOULD I KNOW ABOUT ITALY?'
                : language === 'sr'
                ? 'SVE ŠTO TREBA DA ZNATE O SRBIJI'
                : language === 'zh'
                ? '帮助您深入了解塞尔维亚的专属窗口'
                : 'WHAT SHOULD I KNOW ABOUT SERBIA?'}
            </p>
          </div>
          <CompanionHelpButton context="useful_tips" className="-mt-1.5 -mr-2 shrink-0" />
        </div>

        {/* Tab switcher */}
        <HorizontalScrollNav
          className="border-b border-border-main/10"
          fadeBg="#FAF9F5"
          ariaLabel="Useful tips sections"
          trackClassName="flex gap-2 pb-1 pt-1"
        >
          {[
            {
              id: 'stories',
              label: isMontenegro || isCroatia || isHungary || isSpain || isGreece || isTurkey || isItaly
                ? language === 'hu' ? 'Történetek és szokások' : language === 'sr' ? 'Priče i običaji' : language === 'es' ? 'Historias y Costumbres' : language === 'de' ? 'Geschichten & Bräuche' : language === 'ru' ? 'Истории и обычаи' : language === 'zh' ? '故事与习俗' : 'Stories & Customs'
                : language === 'sr' ? 'Priče i običaji' : language === 'zh' ? '故事与习俗' : 'Stories & Customs',
              icon: <EditorialStoriesCustomsIcon size={18} />
            },
            {
              id: 'quiz',
              label: isMontenegro || isCroatia || isHungary || isSpain || isGreece || isTurkey || isItaly
                ? language === 'hu' ? 'Kulturális kvíz' : language === 'sr' ? 'Kulturni kviz' : language === 'es' ? 'Cuestionario Cultural' : language === 'de' ? 'Kultur-Quiz' : language === 'ru' ? 'Культурная викторина' : language === 'zh' ? '文化问答' : 'Cultural Quiz'
                : language === 'sr' ? 'Kulturni kviz' : language === 'zh' ? '文化问答' : 'Cultural Quiz',
              icon: '✨'
            },
            {
              id: 'wisdom',
              label: isMontenegro || isCroatia || isHungary || isSpain || isGreece || isTurkey || isItaly
                ? language === 'hu' ? 'Helyi bölcsesség' : language === 'sr' ? 'Lokalna mudrost' : language === 'es' ? 'Sabiduría Local' : language === 'de' ? 'Lokale Weisheit' : language === 'ru' ? 'Местная мудрость' : language === 'zh' ? '地方智慧' : 'Local Wisdom'
                : language === 'sr' ? 'Lokalna mudrost' : language === 'zh' ? '地方智慧' : 'Local Wisdom',
              icon: <EditorialLocalWisdomIcon size={18} />
            },
            {
              id: 'slang',
              label: isMontenegro || isCroatia || isHungary || isSpain || isGreece || isTurkey || isItaly
                ? language === 'hu' ? 'Helyi etikett és szleng' : language === 'sr' ? 'Sleng i bonton' : language === 'es' ? 'Códigos y Jerga' : language === 'de' ? 'Knigge & Slang' : language === 'ru' ? 'Этикет и сленг' : language === 'zh' ? '社交礼仪与方言' : 'Social Codes & Slang'
                : language === 'sr' ? 'Sleng i bonton' : language === 'zh' ? '社交礼仪与方言' : 'Social Codes & Slang',
              icon: '💬'
            }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                triggerHaptic(6);
                setActiveBriefingTab(tab.id as any);
              }}
              className={`px-4 py-2.5 rounded-xl text-[12px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-all shrink-0 cursor-pointer min-h-[44px] active:translate-y-[1px] ${
                activeBriefingTab === tab.id
                  ? 'bg-[#800020] text-white border-[#800020] shadow-xs font-bold'
                  : 'bg-[#FAF9F5] hover:bg-[#F3F2EC] border-border-main text-[#5C5A4D]'
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </HorizontalScrollNav>

        {/* Tab content renderer inside motion container */}
        <AnimatePresence mode="wait">
          {activeBriefingTab === 'stories' && (
            <motion.div 
              key={`briefing-stories-${activeCountryId}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-4 pt-1"
            >
              <div className="relative -mx-6">
                <PremiumCarousel 
                  items={activeUsefulTips}
                  height="430px"
                  itemWidth={280}
                  onSelect={(id) => {
                    const tip = activeUsefulTips.find(t => t.id === id);
                    if (tip) {
                      setSelectedTip(tip);
                      triggerHaptic(15);
                    }
                  }}
                  renderItem={(tip, isCenter) => (
                    <div className={`h-[400px] p-6 rounded-[32px] flex flex-col justify-between items-start text-left group transition-all duration-300 ${
                      isCenter 
                        ? 'bg-white border-2 border-brand-charcoal/25 shadow-[0_12px_28px_rgba(45,48,37,0.14)]' 
                        : 'bg-[#EDE9DE] border border-border-main shadow-[0_4px_12px_rgba(0,0,0,0.06)]'
                    }`}>
                      <div className="w-full">
                        <div className="flex justify-between items-start mb-2">
                          <span className="text-[12px] uppercase tracking-widest text-accent-red font-bold">{formatCategory(tip.category, t)}</span>
                          <span className="text-[15px] font-serif italic text-brand-charcoal/40">
                            {String(Math.max(1, activeUsefulTips.findIndex((entry: any) => entry.id === tip.id) + 1)).padStart(2, '0')}
                          </span>
                        </div>
                        <h4 className="text-[24px] font-serif font-bold leading-tight text-brand-charcoal mb-2">{getLocalizedValue(tip, 'title', language)}</h4>
                        <p className="text-[21px] text-brand-charcoal/70 leading-relaxed font-normal line-clamp-4">{getLocalizedValue(tip, 'description', language)}</p>
                        {tip.equivalentPhrases && (
                          <p className="mt-2 text-[13.5px] text-[#8C8A7D] italic border-t border-border-main/40 pt-2">
                             {tip.equivalentPhrases}
                          </p>
                        )}
                      </div>
                      <div className="mt-auto pt-3 border-t border-border-main/20 flex items-center justify-between w-full">
                        <span className="text-[18px] uppercase tracking-[0.1em] text-[#8A1F1F] font-black opacity-90">
                          {language === 'hu' ? 'Részletek megtekintése' : language === 'sr' ? 'Dodirni za detalje' : language === 'zh' ? '点击查看详情' : 'Tap for details'}
                        </span>
                        {(tip.link || tip.androidLink || tip.iosLink) && (
                          <div className="flex flex-wrap gap-2 items-center" onClick={(e) => e.stopPropagation()}>
                            {(tip.id === '11' || tip.id === 'belgrade-parking') ? (
                              <button
                                onClick={() => {
                                  routeOutboundAction({
                                    type: 'INTERNAL',
                                    onInternalAction: () => {
                                      if (onNavigateToProfile) onNavigateToProfile();
                                    }
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider bg-[#8A1F1F] text-white hover:bg-[#721919] transition-all active:scale-95 cursor-pointer"
                              >
                                {language === 'sr' ? 'Parking Pomoćnik' : language === 'zh' ? '停车助手' : 'Parking Assistant'} <ArrowRight size={10} />
                              </button>
                            ) : (
                              <>
                                {tip.androidLink && (
                                  <button 
                                    onClick={() => {
                                      if (onOpenExternalLink) {
                                        onOpenExternalLink(tip.androidLink, `${getLocalizedValue(tip, 'title', language)} — Android`);
                                      } else {
                                        routeOutboundAction({ 
                                          url: tip.androidLink, 
                                          type: 'EXTERNAL_INTENT', 
                                          fallbackData: { fallbackUrl: tip.link }
                                        });
                                      }
                                    }} 
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider bg-brand-charcoal text-[#FAF9F5] hover:bg-brand-charcoal/95 transition-all active:scale-95 cursor-pointer"
                                  >
                                    Android <ExternalLink size={10} />
                                  </button>
                                )}
                                {tip.iosLink && (
                                  <button 
                                    onClick={() => {
                                      if (onOpenExternalLink) {
                                        onOpenExternalLink(tip.iosLink, `${getLocalizedValue(tip, 'title', language)} — iOS`);
                                      } else {
                                        routeOutboundAction({ 
                                          url: tip.iosLink, 
                                          type: 'EXTERNAL_INTENT', 
                                          fallbackData: { fallbackUrl: tip.link }
                                        });
                                      }
                                    }} 
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider bg-brand-charcoal text-[#FAF9F5] hover:bg-brand-charcoal/95 transition-all active:scale-95 cursor-pointer"
                                  >
                                    iOS <ExternalLink size={10} />
                                  </button>
                                )}
                                {tip.link && !tip.androidLink && !tip.iosLink && (
                                  <button 
                                    onClick={() => {
                                      if (onOpenExternalLink) {
                                        onOpenExternalLink(tip.link, getLocalizedValue(tip, 'title', language));
                                      } else {
                                        routeOutboundAction({ url: tip.link, type: 'WEB' });
                                      }
                                    }} 
                                    className="flex items-center gap-1.5 text-[13.5px] uppercase tracking-widest font-bold text-accent-red hover:underline cursor-pointer"
                                  >
                                    {t.action_link} <ExternalLink size={12} />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                />
              </div>
            </motion.div>
          )}

          {activeBriefingTab === 'quiz' && (
            <motion.div 
              key={`briefing-quiz-${activeCountryId}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="pt-1"
            >
              <React.Suspense fallback={<div className="min-h-[220px] flex items-center justify-center font-mono text-xs text-brand-charcoal/40 animate-pulse">Loading Quiz...</div>}>
                <CulturalQuiz
                  language={language}
                  selectedCountryId={activeCountryId}
                  allRecommendations={allRecommendations || recommendations || []}
                  onSelectRec={onSelectRec}
                  triggerHaptic={triggerHaptic}
                />
              </React.Suspense>
            </motion.div>
          )}

          {activeBriefingTab === 'wisdom' && (
            <motion.div 
              key={`briefing-wisdom-${activeCountryId}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-4 pt-1"
            >
              <div className="relative -mx-6">
                <PremiumCarousel 
                  items={activeDidYouKnow}
                  height="430px"
                  itemWidth={280}
                  onSelect={(id) => {
                    const item = activeDidYouKnow.find(k => k.id === id);
                    if (item) {
                      setSelectedFact(item);
                      triggerHaptic(15);
                    }
                  }}
                  renderItem={(item, isCenter) => (
                    <div className={`h-[400px] p-6 rounded-[32px] space-y-4 flex flex-col justify-between transition-all duration-300 ${
                      isCenter 
                        ? 'bg-white border-2 border-brand-charcoal/25 shadow-[0_12px_28px_rgba(45,48,37,0.14)]' 
                        : 'bg-[#EDE9DE] border border-border-main shadow-[0_4px_12px_rgba(0,0,0,0.06)]'
                    }`}>
                      <div>
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 bg-accent-red rounded-sm rotate-45" />
                          <p className="text-[13.5px] uppercase font-black tracking-[0.2em] text-[#8C8A7D]">{t.mystery_label}</p>
                        </div>
                      </div>
                      <p className="text-[21px] font-serif text-brand-charcoal leading-snug flex-1">{getLocalizedValue(item, 'fact', language)}</p>
                      <div className="pt-4 border-t border-border-main flex flex-col justify-between items-start gap-2.5 w-full">
                        <div className="w-full">
                          <p className="text-[12px] uppercase tracking-[0.3em] text-accent-red font-black mb-1">{t.revelation_label}</p>
                          <p className="text-[16.5px] text-[#5C5E54] leading-relaxed italic line-clamp-2">{getLocalizedValue(item, 'whyItMatters', language)}</p>
                        </div>
                        <span className="text-[18px] uppercase tracking-[0.1em] text-[#8A1F1F] font-black opacity-90">
                          {language === 'hu' ? 'Részletek megtekintése' : language === 'sr' ? 'Dodirni za detalje' : language === 'zh' ? '点击查看详情' : 'Tap for details'}
                        </span>
                      </div>
                    </div>
                  )}
                />
              </div>
            </motion.div>
          )}

          {activeBriefingTab === 'slang' && (
            <motion.div 
              key={`briefing-slang-${activeCountryId}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="pt-1"
            >
              <React.Suspense fallback={<div className="min-h-[160px] flex items-center justify-center font-mono text-xs text-brand-charcoal/40 animate-pulse">Loading Slang...</div>}>
                <SlangCrypt language={language} selectedCountryId={activeCountryId} />
              </React.Suspense>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
      )}

      {/* Seasonal Tips Carousel (Seasonal Highlights — fail-closed when destination has no seasonal calendar yet) */}
      {activeSeasonalTips.length > 0 && (
      <section className="space-y-6 pt-4">
        <div className="flex items-end justify-between">
          <div className="space-y-1">
            <p className="text-[10px] uppercase tracking-[0.4em] text-accent-red font-black">
              {isMontenegro
                ? language === 'sr'
                  ? 'AKTUELNA SEZONA U CRNOJ GORI'
                  : language === 'es'
                  ? 'ESTA TEMPORADA EN MONTENEGRO'
                  : language === 'de'
                  ? 'DIESE SAISON IN MONTENEGRO'
                  : language === 'ru'
                  ? 'ЭТОТ СЕЗОН В ЧЕРНОГОРИИ'
                  : language === 'zh'
                  ? '黑山本季限定游览精选'
                  : 'THIS SEASON IN MONTENEGRO'
                : isCroatia
                ? language === 'sr'
                  ? 'OVA SEZONA U HRVATSKOJ'
                  : language === 'es'
                  ? 'ESTA TEMPORADA EN CROACIA'
                  : language === 'de'
                  ? 'DIESE SAISON IN KROATIEN'
                  : language === 'ru'
                  ? 'ЭТОТ СЕЗОН В ХОРВАТИИ'
                  : language === 'zh'
                  ? '克罗地亚本季限定游览精选'
                  : 'THIS SEASON IN CROATIA'
                : isHungary
                ? language === 'hu'
                  ? 'EZ A SZEZON MAGYARORSZÁGON'
                  : language === 'sr'
                  ? 'OVA SEZONA U MAĐARSKOJ'
                  : language === 'es'
                  ? 'ESTA TEMPORADA EN HUNGRÍA'
                  : language === 'de'
                  ? 'DIESE SAISON IN UNGARN'
                  : language === 'ru'
                  ? 'ЭТОТ СЕЗОН В ВЕНГРИИ'
                  : language === 'zh'
                  ? '匈牙利本季限定游览精选'
                  : 'THIS SEASON IN HUNGARY'
                : isSpain
                ? language === 'es'
                  ? 'ESTA TEMPORADA EN ESPAÑA'
                  : language === 'sr'
                  ? 'OVA SEZONA U ŠPANIJI'
                  : language === 'hu'
                  ? 'EZ A SZEZON SPANYOLORSZÁGBAN'
                  : language === 'de'
                  ? 'DIESE SAISON IN SPANIEN'
                  : language === 'ru'
                  ? 'ЭТОТ СЕЗОН В ИСПАНИИ'
                  : language === 'zh'
                  ? '西班牙本季限定游览精选'
                  : 'THIS SEASON IN SPAIN'
                : isGreece
                ? language === 'sr'
                  ? 'OVA SEZONA U GRČKOJ'
                  : language === 'es'
                  ? 'ESTA TEMPORADA EN GRECIA'
                  : language === 'hu'
                  ? 'EZ A SZEZON GÖRÖGORSZÁGBAN'
                  : language === 'de'
                  ? 'DIESE SAISON IN GRIECHENLAND'
                  : language === 'ru'
                  ? 'ЭТОТ СЕЗОН В ГРЕЦИИ'
                  : language === 'zh'
                  ? '希腊本季限定游览精选'
                  : 'THIS SEASON IN GREECE'
                : isTurkey
                ? language === 'sr'
                  ? 'OVA SEZONA U TURSKOJ'
                  : language === 'es'
                  ? 'ESTA TEMPORADA EN TURQUÍA'
                  : language === 'hu'
                  ? 'EZ A SZEZON TÖRÖKORSZÁGBAN'
                  : language === 'de'
                  ? 'DIESE SAISON IN DER TÜRKEI'
                  : language === 'ru'
                  ? 'ЭТОТ СЕЗОН В ТУРЦИИ'
                  : language === 'zh'
                  ? '土耳其本季限定游览精选'
                  : 'THIS SEASON IN TURKEY'
                : isItaly
                ? language === 'sr'
                  ? 'OVA SEZONA U ITALIJI'
                  : language === 'es'
                  ? 'ESTA TEMPORADA EN ITALIA'
                  : language === 'hu'
                  ? 'EZ A SZEZON OLASZORSZÁGBAN'
                  : language === 'de'
                  ? 'DIESE SAISON IN ITALIEN'
                  : language === 'ru'
                  ? 'ЭТОТ СЕЗОН В ИТАЛИИ'
                  : language === 'zh'
                  ? '意大利本季限定游览精选'
                  : 'THIS SEASON IN ITALY'
                : language === 'sr'
                ? 'AKTUELNA SEZONA U SRBIJI'
                : language === 'zh'
                ? '本季限定游览精选'
                : 'THIS SEASON IN SERBIA'}
            </p>
            <h2 className="text-3xl font-serif text-brand-charcoal tracking-tighter">
              {isMontenegro || isCroatia || isHungary || isSpain || isGreece || isTurkey || isItaly
                ? language === 'hu'
                  ? 'Szezonális kalendárium'
                  : language === 'sr'
                  ? isCroatia
                    ? 'Sezonski kalendar'
                    : 'Sezonski noviteti'
                  : language === 'es'
                  ? 'Calendario de Eventos'
                  : language === 'de'
                  ? 'Saison-Highlights'
                  : language === 'ru'
                  ? 'Сезонный календарь'
                  : language === 'zh'
                  ? '季节限定推荐'
                  : 'Seasonal Highlights'
                : language === 'sr'
                ? 'Sezonski noviteti'
                : language === 'zh'
                ? '季节限定推荐'
                : 'Seasonal Highlights'}
            </h2>
          </div>
        </div>

        <div className="relative -mx-6">
          <PremiumCarousel
            key={`seasonal-calendar-${activeCountryId}`}
            items={activeSeasonalTips}
            height="505px"
            itemWidth={310}
            renderItem={(tip, isCenter) => {
              const localizedTip = (tip as any).translations?.[language];
              const cardTitle = localizedTip?.title || tip.title;
              const cardSubtitle = localizedTip?.subtitle || tip.subtitle;
              const cardMood = localizedTip?.mood || tip.mood;
              const curatedLabel =
                isMontenegro || isCroatia || isHungary || isSpain || isGreece || isTurkey || isItaly
                  ? language === 'hu'
                    ? 'Válogatott élmények és helyek'
                    : language === 'sr'
                    ? 'Odabrani događaji i mesta'
                    : language === 'es'
                    ? 'Eventos y Experiencias'
                    : language === 'de'
                    ? 'Events & Erlebnisse'
                    : language === 'ru'
                    ? 'События и маршруты'
                    : language === 'zh'
                    ? '精选节庆与目的地'
                    : 'Curated Experiences'
                  : 'Curated Experiences';

              const featuredHighlights = Array.isArray(tip.highlights) ? tip.highlights.slice(0, 2) : [];
              const totalHighlightsCount = Array.isArray(tip.highlights) ? tip.highlights.length : 0;
              const viewAllLabel =
                language === 'sr'
                  ? `Svi predlozi (${totalHighlightsCount})`
                  : language === 'de'
                  ? `Alle ${totalHighlightsCount} Highlights`
                  : language === 'es'
                  ? `Ver los ${totalHighlightsCount} destacados`
                  : language === 'ru'
                  ? `Все ${totalHighlightsCount} направлений`
                  : language === 'zh'
                  ? `查看全部 ${totalHighlightsCount} 项精选`
                  : `View all ${totalHighlightsCount} highlights`;

              return (
              <div 
                className={`relative h-[480px] rounded-[40px] overflow-hidden shadow-xl transition-all duration-500 border border-border-main group ${isCenter ? 'scale-100 opacity-100' : 'scale-95 opacity-55'}`}
              >
                {lowSignalMode ? (
                  <div className="w-full h-full bg-[#F3EFE6] flex flex-col items-center justify-center px-6 text-center select-none">
                    <span aria-hidden="true" className="text-[36px] font-serif text-[#800020]/30 leading-none">✦</span>
                  </div>
                ) : (
                  <>
                    <LazyImage 
                      src={tip.image} 
                      alt={cardTitle} 
                      className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                    />
                    {/* Restrained top & bottom editorial scrim — preserves mid-frame photograph clarity */}
                    <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/5 to-black/75 pointer-events-none" />
                  </>
                )}
                
                <div className={`absolute inset-0 p-6 flex flex-col justify-between ${lowSignalMode ? 'text-[#1D1F19]' : 'text-white'}`}>
                  <div className="space-y-1.5">
                    <p className={`text-[11px] uppercase tracking-[0.36em] font-black ${lowSignalMode ? 'text-[#800020]' : 'opacity-85 drop-shadow-sm'}`}>{cardSubtitle}</p>
                    <h3 className={`text-[34px] font-serif tracking-tight leading-[1.02] font-bold ${lowSignalMode ? 'text-[#1D1F19]' : 'drop-shadow-sm'}`}>{cardTitle}</h3>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-2">
                      <p className={`text-[10px] uppercase tracking-[0.28em] font-bold ${lowSignalMode ? 'text-[#5A584F]' : 'opacity-80'}`}>{curatedLabel}</p>
                      <div className="flex flex-col gap-2">
                        {featuredHighlights.map((h: any) => (
                          <button 
                            key={h.label} 
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (h.linkId) {
                                onSelectRec(h.linkId);
                              }
                            }}
                            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-[13px] font-sans font-bold tracking-[0.02em] border transition-all active:scale-[0.98] flex items-center justify-between gap-2 text-left shadow-sm ${
                              lowSignalMode
                                ? 'bg-white/90 text-[#1D1F19] border-[#DED9CD] hover:bg-white'
                                : isCenter
                                ? 'bg-black/35 hover:bg-black/50 active:bg-black/60 text-white border-white/25 backdrop-blur-md'
                                : 'bg-black/30 text-white border-white/15'
                            }`}
                          >
                            <span className="leading-snug line-clamp-1">{h.label}</span>
                            {h.linkId && <span aria-hidden="true" className="shrink-0 opacity-75">→</span>}
                          </button>
                        ))}
                      </div>
                      {totalHighlightsCount > 2 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedSeasonalTip({
                              title: cardTitle,
                              subtitle: cardSubtitle,
                              mood: cardMood,
                              curatedLabel,
                              highlights: tip.highlights,
                            });
                            triggerHaptic(15);
                          }}
                          className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-[12px] uppercase tracking-[0.14em] font-black transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 ${
                            lowSignalMode
                              ? 'text-[#800020] hover:bg-[#800020]/5'
                              : 'text-white/95 hover:bg-white/15 border border-white/20 backdrop-blur-sm'
                          }`}
                        >
                          <span>{viewAllLabel}</span>
                          <span aria-hidden="true">→</span>
                        </button>
                      )}
                    </div>
                    <div className={`pt-2.5 border-t flex items-center justify-between ${lowSignalMode ? 'border-[#DED9CD]' : 'border-white/20'}`}>
                      <p className={`text-[10px] uppercase tracking-[0.26em] font-bold italic ${lowSignalMode ? 'text-[#5A584F]' : 'opacity-75'}`}>{cardMood}</p>
                    </div>
                  </div>
                </div>
              </div>
              );
            }}
          />
        </div>

        {/* Discreet Seasonal Highlights Full-List Modal (preserves all 8 curated links cleanly) */}
        <AnimatePresence>
          {expandedSeasonalTip && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[140] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
              onClick={() => setExpandedSeasonalTip(null)}
            >
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 24 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-[28px] bg-[#FAF9F5] border border-[#DED9CD] shadow-2xl p-6 max-h-[82vh] overflow-y-auto"
              >
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E5E0D4]">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.24em] font-black text-[#800020]">
                      {expandedSeasonalTip.subtitle}
                    </p>
                    <h3 className="text-[26px] font-serif font-bold text-[#1D1F19] leading-tight mt-0.5">
                      {expandedSeasonalTip.title}
                    </h3>
                    <p className="text-[12px] uppercase tracking-[0.16em] text-[#5A584F] italic mt-1">
                      {expandedSeasonalTip.mood}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedSeasonalTip(null)}
                    aria-label="Close seasonal highlights"
                    className="w-11 h-11 rounded-xl bg-white border border-[#DED9CD] flex items-center justify-center text-[#1D1F19] shrink-0 active:scale-95"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="mt-4 space-y-2">
                  {(expandedSeasonalTip.highlights || []).map((h: any) => (
                    <button
                      key={h.label}
                      type="button"
                      onClick={() => {
                        setExpandedSeasonalTip(null);
                        if (h.linkId) {
                          onSelectRec(h.linkId);
                        }
                      }}
                      className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-white hover:bg-[#F3EFE6] border border-[#E5E0D4] text-left flex items-center justify-between gap-3 transition-colors active:scale-[0.99]"
                    >
                      <span className="font-serif text-[16px] font-bold text-[#1D1F19] leading-snug">
                        {h.label}
                      </span>
                      {h.linkId && <span aria-hidden="true" className="text-[#800020] font-bold shrink-0">→</span>}
                    </button>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
      )}

      {import.meta.env.DEV && DevSeasonalPreviewDrawer && devPreviewOpen && (
        <React.Suspense fallback={null}>
          <DevSeasonalPreviewDrawer
            isOpen={devPreviewOpen}
            onClose={() => {
              setDevPreviewOpen(false);
              setDevPreviewHolidayId(null);
            }}
            language={language}
            onSelectLanguage={(nextLang) => setLanguage(nextLang)}
            selectedHolidayId={devPreviewHolidayId}
            onSelectHolidayId={setDevPreviewHolidayId}
            simulatedDateIso={devSimulatedDateIso}
            onChangeSimulatedDateIso={setDevSimulatedDateIso}
            onReplay={() => setDevReplayToken((n) => n + 1)}
            onResetSession={() => {
              resetSeasonalGreetingSessionForTests();
              setDevReplayToken((n) => n + 1);
            }}
          />
        </React.Suspense>
      )}
    </motion.div>
  );
}

const FEEDBACK_TRANSLATIONS: Record<string, any> = {
  en: {
    title: "Vibe Match Check",
    perfect: "Fits Me",
    intrigue: "Intriguing",
    skip: "Not for Me",
    tags_title: "What defines it for you?",
    thank_you: "Sentiment saved. Your concierge is calibrated."
  },
  hu: {
    title: "Hangulat-egyezés",
    perfect: "Nekem való",
    intrigue: "Érdekes",
    skip: "Nem nekem való",
    tags_title: "Mi ragadta meg benne?",
    thank_you: "Mentve. Az Ön concierge-e kalibrálva."
  },
  sr: {
    title: "Usklađenost stila",
    perfect: "Moj stil",
    intrigue: "Zanimljivo",
    skip: "Nije za mene",
    tags_title: "Šta ga definiše za vas?",
    thank_you: "Stil je sačuvan. Vaš konsijerž je kalibrisan."
  },
  es: {
    title: "Ajuste de estilo",
    perfect: "Va conmigo",
    intrigue: "Intrigante",
    skip: "No es para mí",
    tags_title: "¿Qué cualidades destacan?",
    thank_you: "Estilo guardado. Conserjería calibrada."
  },
  de: {
    title: "Stimmungs-Check",
    perfect: "Passt genau",
    intrigue: "Interessant",
    skip: "Nicht für mich",
    tags_title: "Was zeichnet es aus?",
    thank_you: "Stimmung gespeichert. Concierge kalibriert."
  },
  ru: {
    title: "Настройка стиля",
    perfect: "В моем стиле",
    intrigue: "Интересно",
    skip: "Не для меня",
    tags_title: "Какие качества выделяются?",
    thank_you: "Настройки сохранены. Консьерж откалиброван."
  },
  zh: {
    title: "契合度测试",
    perfect: "深得我意",
    intrigue: "颇感兴趣",
    skip: "不合口味",
    tags_title: "令您印象最深的是什么？",
    thank_you: "偏好已保存。专属智囊校准完成。"
  }
};

const FEEDBACK_TAGS = [
  { id: 'authentic', label: { en: 'Authentic Curation', sr: 'Autentična priča', es: 'Curación auténtica', de: 'Authentisch', ru: 'Аутентично', zh: '正宗精选' } },
  { id: 'peaceful', label: { en: 'Serene Atmosphere', sr: 'Spokojna atmosfera', es: 'Ambiente sereno', de: 'Ruhig & Gelassen', ru: 'Умиротворенно', zh: '幽静宁谧' } },
  { id: 'unique', label: { en: 'True Hidden Gem', sr: 'Pravi skriveni dragulj', es: 'Joya oculta', de: 'Geheimtipp', ru: 'Скрытая жемчужина', zh: '隐秘宝藏' } },
  { id: 'magnificent', label: { en: 'Stunning Visuals', sr: 'Čarobni predeli', es: 'Paisaje magnífico', de: 'Atemberaubend', ru: 'Потрясающие виды', zh: '震撼景致' } },
  { id: 'gastronomy', label: { en: 'Exceptional Taste', sr: 'Izuzetan ukus', es: 'Sabor excepcional', de: 'Gaumenschmaus', ru: 'Изысканный вкус', zh: '极致风味' } }
];

export const CONCIERGE_T: Record<string, any> = {
  en: {
    desk: "✦ PREMIUM CONCIERGE DESK ✦",
    sub: "Securely brokering arrangements for",
    hidden_id: "Inquiry Reference",
    inquiry_reference: "Inquiry Reference",
    regarding: "Regarding",
    select_template: "Choose a pre-filled arrangement template:",
    custom_details: "Custom special requests & notes (optional)",
    placeholder: "e.g., Preferred time, party size, dietary bounds, language needs...",
    despatch: "Despatch to Concierge",
    submitting: "Securing connection...",
    logging: "Registering referral broker handshake...",
    confirmed_title: "ENQUIRY RECORDED",
    confirmed_msg: "Your inquiry has been registered in the IDEMO ecosystem. Verified partner proposals and updates will appear directly in My Travel Plan.",
    via_whatsapp: "Message via WhatsApp Gate",
    via_instagram: "Message via Instagram",
    via_call: "Initiate Private Call",
    close: "Return to Curation",
    warning: "IDEMO Concierge desk support is optional. All inquiries are fulfilled through our verified partner network.",
    temp_gastronomy: [
      "Request private table reservation",
      "Arrange curated chef's tasting menu",
      "Inquire about exclusive VIP seating"
    ],
    temp_medical: [
      "Coordinate priority appointment slot",
      "Request executive treatment pre-approval",
      "Arrange premium transfer from airport"
    ],
    temp_default: [
      "Request private guided VIP tour",
      "Arrange professional multilingual escort",
      "Request premium chauffeur transfer"
    ]
  },
  sr: {
    desk: "✦ ПРЕМИЈУМ СЛУЖБА КОНСИЈЕРЖА ✦",
    sub: "Безбедно посредовање у аранжманима за",
    hidden_id: "Упитна референца",
    inquiry_reference: "Упитна референца",
    regarding: "Поводом",
    select_template: "Изаберите шаблон за брзи упит:",
    custom_details: "Додатни захтеви и белешке (опционо)",
    placeholder: "нпр. Жељено време, број особа, дијететске преференције, језик...",
    despatch: "Пошаљи упит консијержу",
    submitting: "Успостављање сигурне везе...",
    logging: "Регистровање посредовања консијерж заједнице...",
    confirmed_title: "УПИТ ЈЕ УСПЕШНО ЗАБЕЛЕЖЕН",
    confirmed_msg: "Ваш упит је евидентиран у IDEMO систему. Понуде верификованих партнера стићи ће директно у Ваш План путовања.",
    via_whatsapp: "Пошаљи поруку преко WhatsApp-а",
    via_instagram: "Пошаљи поруку преко Instagram-а",
    via_call: "Оствари сигуран телефонски позив",
    close: "Повратак на водич",
    warning: "Подршка консијерж службе је опциона. Сви упити се обрађују кроз IDEMO мрежу верификованих партнера.",
    temp_gastronomy: [
      "Резервација приватног стола",
      "Договор специјалног менија за дегустацију",
      "Упит за ексклузивни ВИП сепаре"
    ],
    temp_medical: [
      "Координација приоритетног термина",
      "Упит за ексклузивни третман",
      "Приватни луксузни трансфер до клинике"
    ],
    temp_default: [
      "Резервација приватног ВИП водича",
      "Ангажовање професионалног пратиоца",
      "Луксузни трансфер возилом премијум класе"
    ]
  },
  es: {
    desk: "✦ SERVICIO DE CONSERJERÍA PREMIUM ✦",
    sub: "Intermediando de forma segura para",
    hidden_id: "Referencia de la Solicitud",
    inquiry_reference: "Referencia de la Solicitud",
    regarding: "Respecto a",
    select_template: "Seleccione una plantilla de solicitud preestablecida:",
    custom_details: "Detalles adicionales y notas especiales (opcional)",
    placeholder: "ej., Hora de preferencia, número de personas, alergias, idioma...",
    despatch: "Enviar a conserjería",
    submitting: "Asegurando conexión...",
    logging: "Registrando la firma de intermediación VIP...",
    confirmed_title: "SOLICITUD REGISTRADA",
    confirmed_msg: "Su solicitud ha sido registrada en el sistema IDEMO. Las ofertas de socios verificados aparecerán directamente en Su Plan de Viaje.",
    via_whatsapp: "Enviar Mensaje de WhatsApp",
    via_instagram: "Enviar Mensaje de Instagram",
    via_call: "Iniciar Llamada Privada",
    close: "Volver a la selección",
    warning: "El soporte de Concierge es opcional. Todas las solicitudes se gestionan a través de nuestra red de socios verificados en IDEMO.",
    temp_gastronomy: [
      "Solicitar reserva de mesa privada",
      "Organizar menú de gastronomía de autor",
      "Consultar por asientos VIP exclusivos"
    ],
    temp_medical: [
      "Coordinar turno de cita prioritaria",
      "Solicitar aprobación previa de tratamiento ejecutivo",
      "Organizar traslado de lujo de aeropuerto al centro"
    ],
    temp_default: [
      "Solicitar visita guided VIP privada",
      "Organizar acompañamiento profesional multilingüe",
      "Solicitar traslado con chofer de lujo"
    ]
  },
  de: {
    desk: "✦ PREMIUM-CONCIERGE-SERVICE ✦",
    sub: "Sichere Vermittlung von Arrangements für",
    hidden_id: "Anfrage-Referenz",
    inquiry_reference: "Anfrage-Referenz",
    regarding: "Betreffend",
    select_template: "Wählen Sie eine vorbereitete Vorlage aus:",
    custom_details: "Zusätzliche Wünsche & Notizen (optional)",
    placeholder: "z.B. Bevorzugte Uhrzeit, Personenanzahl, Ernährung, Sprache...",
    despatch: "An Concierge übermitteln",
    submitting: "Sichere Verbindung aufbauen...",
    logging: "Luxus-Broker-Handshake einloggen...",
    confirmed_title: "ANFRAGE ERFASST",
    confirmed_msg: "Ihre Anfrage wurde im IDEMO-System erfasst. Angebote verifizierter Partner erscheinen direkt in Ihrem Reiseplan.",
    via_whatsapp: "Per WhatsApp anfragen",
    via_instagram: "Per Instagram anfragen",
    via_call: "Privaten Anruf starten",
    close: "Zurück zur Übersicht",
    warning: "Concierge-Unterstützung ist optional. Alle Anfragen werden über unser verifiziertes Partnernetzwerk in IDEMO bearbeitet.",
    temp_gastronomy: [
      "Privaten Tisch reservieren",
      "Exklusives Degustationsmenü anfragen",
      "VIP-Sitzplätze anfragen"
    ],
    temp_medical: [
      "Prioritätstermin vereinbaren",
      "Zusage für Executive-Behandlung anfragen",
      "Luxustransfer vom Flughafen zur Klinik"
    ],
    temp_default: [
      "Private geführte VIP-Tour anfragen",
      "Professionelle mehrsprachige Begleitung",
      "Luxus-Chauffeurservice anfordern"
    ]
  },
  ru: {
    desk: "✦ ПРЕМИУМ-КОНСЬЕРЖ СЛУЖБА ✦",
    sub: "Безопасное посредничество бронирования для",
    hidden_id: "Номер запроса",
    inquiry_reference: "Номер запроса",
    regarding: "Касательно",
    select_template: "Выберите подходящий шаблон запроса:",
    custom_details: "Особые пожелания и комментарии (необязательно)",
    placeholder: "например, желаемое время, количество гостей, предпочтения по меню...",
    despatch: "Отправить запрос консьержу",
    submitting: "Установка защищенного канала...",
    logging: "Регистрация сделки во внутрисистемной базе...",
    confirmed_title: "ЗАПРОС ЗАРЕГИСТРИРОВАН",
    confirmed_msg: "Ваш запрос зарегистрирован в системе IDEMO. Предложения проверенных партнеров появятся непосредственно в Моем Плане Путешествия.",
    via_whatsapp: "Написать в WhatsApp",
    via_instagram: "Написать в Instagram",
    via_call: "Перейти к звонку",
    close: "Вернуться в гид",
    warning: "Поддержка консьерж-службы опциональна. Все запросы обрабатываются через проверенную сеть партнеров IDEMO.",
    temp_gastronomy: [
      "Запросить бронирование vip-стола",
      "Организовать дегустационное меню от шефа",
      "Узнать о наличии свободных VIP-мест"
    ],
    temp_medical: [
      "Согласовать приоритетное время приема",
      "Запросить предварительное подтверждение обслуживания",
      "Организовать премиум-трансфер из аэропорта"
    ],
    temp_default: [
      "Заказать частную VIP-экскурсию с гидом",
      "Организовать профессиональное сопровождение",
      "Заказать индивидуальный трансфер с водителем"
    ]
  },
  zh: {
    desk: "✦ 尊享高端礼宾服务台 ✦",
    sub: "已为您安全开启独家服务中介流程",
    hidden_id: "查询参考号",
    inquiry_reference: "查询参考号",
    regarding: "关于",
    select_template: "请选择快速预约服务模板：",
    custom_details: "个性化备忘与特别说明（选填）",
    placeholder: "如：期望时间、到店人数、饮食忌口、随员语言等...",
    despatch: "派遣该预约至礼宾部",
    submitting: "正在建立安全专线...",
    logging: "正在联结专有中介代理握手协议...",
    confirmed_title: "专享礼宾预约已登记",
    confirmed_msg: "您的需求已在 IDEMO 系统中成功登记。认证本土合作伙伴的服务方案与更新将直接呈现在“我的旅行计划”中。",
    via_whatsapp: "通过 WhatsApp 专线发送",
    via_instagram: "通过 Instagram 私信发送",
    via_call: "发起私密电话确认",
    close: "返回浏览",
    warning: "礼宾专线为可选支持服务。所有需求均通过 IDEMO 验证合作伙伴网络进行自动撮合与确认。",
    temp_gastronomy: [
      "申请贵宾专属桌位预订",
      "安排定制主厨品鉴菜单",
      "咨询奢华VIP专座空位"
    ],
    temp_medical: [
      "协调优先尊享面诊时间段",
      "申请高管治疗方案预先审核",
      "安排机场到医疗中心的豪华接送"
    ],
    temp_default: [
      "预约私人专属VIP导览服务",
      "安排专业多语种高端随行翻译",
      "预订奢华礼宾专车接送服务"
    ]
  },
  hu: {
    desk: "✦ PRÉMIUM CONCIERGE SZOLGÁLAT ✦",
    sub: "Biztonságos egyeztetés és szervezés ehhez:",
    hidden_id: "Érdeklődési azonosító",
    inquiry_reference: "Érdeklődési azonosító",
    regarding: "Tárgy",
    select_template: "Válasszon előre kitöltött kérési sablont:",
    custom_details: "Egyedi kérések és megjegyzések (opcionális)",
    placeholder: "pl. Preferált időpont, létszám, étrendi igények, nyelvi kérések...",
    despatch: "Küldés a Concierge-nek",
    submitting: "Biztonságos kapcsolat létrehozása...",
    logging: "Partner-egyeztetés rögzítése...",
    confirmed_title: "ÉRDEKLŐDÉS RÖGZÍTVE",
    confirmed_msg: "Érdeklődése rögzítésre került az IDEMO rendszerében. Az ellenőrzött partnerek ajánlatai közvetlenül az Utazási tervem felületen jelennek meg.",
    via_whatsapp: "Üzenet WhatsAppon",
    via_instagram: "Üzenet Instagramon",
    via_call: "Privát hívás indítása",
    close: "Vissza az ajánláshoz",
    warning: "Az IDEMO Concierge támogatás opcionális. Minden megkeresést ellenőrzött helyi partnerhálózatunk teljesít.",
    temp_gastronomy: [
      "Privát asztalfoglalás kérése",
      "Séf kóstolómenü egyeztetése",
      "Exkluzív VIP asztal elérhetőségének lekérdezése"
    ],
    temp_medical: [
      "Elsőbbségi konzultációs időpont egyeztetése",
      "Előzetes kezelési terv egyeztetése",
      "Prémium reptéri transzfer szervezése"
    ],
    temp_default: [
      "Privát vezetett VIP élmény kérése",
      "Többnyelvű szakértő kísérő egyeztetése",
      "Prémium sofőrös transzfer kérése"
    ]
  }
};

export const getConciergePhone = (rec: any, countryId?: CountryId): string => {
  const recIso = String(rec?.countryCode || '').trim().toUpperCase();
  const isMe =
    countryId === 'montenegro' ||
    recIso === 'ME' ||
    String(rec?.id || '').startsWith('me-');
  if (isMe) {
    const raw = String(rec?.phone || '').trim();
    if (raw.startsWith('+382')) return raw;
    return '';
  }
  const isSerbia =
    (!countryId && (!recIso || recIso === 'RS')) ||
    countryId === 'serbia' ||
    recIso === 'RS';
  if (isSerbia) {
    return "+381 62 187 3260"; // All Serbia concierge inquiries route to WhatsApp account +381 62 187 3260
  }
  return String(rec?.phone || '').trim();
};

export const getCompactTransportIndicator = (transportStr: string, lang: string): string => {
  const carByLang: Record<string, string> = {
    en: "🚗 Car Recommended",
    sr: "🚗 Preporučen auto",
    hu: "🚗 Autó ajánlott",
    de: "🚗 Auto empfohlen",
    es: "🚗 Coche recomendado",
    ru: "🚗 Рекомендуется авто",
    zh: "🚗 建议自驾",
  };
  const trainByLang: Record<string, string> = {
    en: "🚆 Accessible by Train",
    sr: "🚆 Voz dostupan",
    hu: "🚆 Vonattal elérhető",
    de: "🚆 Mit dem Zug erreichbar",
    es: "🚆 Accesible en tren",
    ru: "🚆 Доступно на поезде",
    zh: "🚆 火车可达",
  };
  const taxiByLang: Record<string, string> = {
    en: "🚕 Taxi Recommended",
    sr: "🚕 Preporučen taksi",
    hu: "🚕 Taxi ajánlott",
    de: "🚕 Taxi empfohlen",
    es: "🚕 Taxi recomendado",
    ru: "🚕 Рекомендуется такси",
    zh: "🚕 推荐打车",
  };
  if (!transportStr) return carByLang[lang] || carByLang.en;
  const lower = transportStr.toLowerCase();

  if (lower.includes("train") || lower.includes("soko")) {
    return trainByLang[lang] || trainByLang.en;
  }
  if (lower.includes("taxi") || lower.includes("rideshare") || lower.includes("cargo") || lower.includes("foot") || lower.includes("walking") || lower.includes("tram")) {
    return taxiByLang[lang] || taxiByLang.en;
  }
  return carByLang[lang] || carByLang.en;
};

const DETAIL_UI_T: Record<string, any> = {
  en: {
    ask_concierge: "Ask IDEMO Concierge",
    add_to_plan: "SAVE TO MY EVENT PLANNER",
    added_to_plan: "Saved to My Event Planner",
    pronunciation_title: "Local Name & Pronunciation",
    prep_title: "Preparation & Etiquette",
    anti_advice_title: "Local Insights & Advice",
    transit_title: "Logistics & Getting There",
    companions_title: "Nearby Discoveries",
    feedback_title: "Calibrate Your Concierge",
    history_title: "History & Cultural Context",
    show_more: "Expand",
    show_less: "Collapse"
  },
  sr: {
    ask_concierge: "Pitaj IDEMO konsijerža",
    add_to_plan: "SAČUVAJ U MOJ PLANER DOGAĐAJA",
    added_to_plan: "Sačuvano u planer",
    pronunciation_title: "Lokalni naziv i izgovor",
    prep_title: "Priprema i bonton",
    anti_advice_title: "Lokalni uvid i saveti",
    transit_title: "Logistika i dolazak",
    companions_title: "Okolna otkrića",
    feedback_title: "Kalibrišite vašeg konsijerža",
    history_title: "Istorija i kulturni kontekst",
    show_more: "Prikaži više",
    show_less: "Prikaži manje"
  },
  hu: {
    ask_concierge: "Kérdezze az IDEMO Concierge-t",
    add_to_plan: "MENTÉS AZ UTAZÁSI TERVBE",
    added_to_plan: "Mentve az utazási tervbe",
    pronunciation_title: "Helyi név és kiejtés",
    prep_title: "Felkészülés és etikett",
    anti_advice_title: "Helyi tippek és tanácsok",
    transit_title: "Megközelítés és logisztika",
    companions_title: "Közeli felfedezések",
    feedback_title: "Finomhangolja a Concierge-t",
    history_title: "Történelem és kulturális háttér",
    show_more: "Több mutatása",
    show_less: "Összecsukás"
  },
  de: {
    ask_concierge: "IDEMO Concierge fragen",
    add_to_plan: "IM REISEPLANER SPEICHERN",
    added_to_plan: "Im Reiseplaner gespeichert",
    pronunciation_title: "Lokaler Name & Aussprache",
    prep_title: "Vorbereitung & Etikette",
    anti_advice_title: "Lokale Einblicke & Hinweise",
    transit_title: "Anreise & Logistik",
    companions_title: "Entdeckungen in der Nähe",
    feedback_title: "Concierge kalibrieren",
    history_title: "Geschichte & kultureller Kontext",
    show_more: "Aufklappen",
    show_less: "Zuklappen"
  },
  es: {
    ask_concierge: "Consultar a IDEMO Concierge",
    add_to_plan: "GUARDAR EN MI PLANIFICADOR",
    added_to_plan: "Guardado en mi planificador",
    pronunciation_title: "Nombre local y pronunciación",
    prep_title: "Preparación y etiqueta",
    anti_advice_title: "Consejos e información local",
    transit_title: "Logística y cómo llegar",
    companions_title: "Descubrimientos cercanos",
    feedback_title: "Calibrar tu Concierge",
    history_title: "Historia y contexto cultural",
    show_more: "Expandir",
    show_less: "Contraer"
  },
  ru: {
    ask_concierge: "Спросить консьержа IDEMO",
    add_to_plan: "СОХРАНИТЬ В ПЛАНИРОВЩИК",
    added_to_plan: "Сохранено в планировщик",
    pronunciation_title: "Местное название и произношение",
    prep_title: "Подготовка и этикет",
    anti_advice_title: "Местные советы и детали",
    transit_title: "Логистика и как добраться",
    companions_title: "Интересное рядом",
    feedback_title: "Настроить консьержа",
    history_title: "История и культурный контекст",
    show_more: "Развернуть",
    show_less: "Свернуть"
  },
  zh: {
    ask_concierge: "联系 IDEMO 礼宾部",
    add_to_plan: "保存到我的活动计划器",
    added_to_plan: "已保存到活动计划器",
    pronunciation_title: "本地名称与发音",
    prep_title: "出行准备与当地礼仪",
    anti_advice_title: "行家本地洞察",
    transit_title: "交通物流与抵达指引",
    companions_title: "周边探索与发现",
    feedback_title: "校准您的私人礼宾",
    history_title: "历史与文化背景",
    show_more: "展开详情",
    show_less: "收起详情"
  }
};

function AccordionSection({ 
  id,
  icon, 
  title, 
  preview, 
  isOpen, 
  onToggle, 
  children 
}: { 
  id: string;
  icon: React.ReactNode; 
  title: string; 
  preview: string; 
  isOpen: boolean; 
  onToggle: () => void; 
  children: React.ReactNode;
}) {
  return (
    <div className="bg-[#FAF9F5]/70 border border-[#E5E3DB] rounded-3xl overflow-hidden shadow-[0_2px_8px_rgba(35,37,30,0.03)] transition-all duration-200">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-5 text-left active:bg-[#FAF9F5] transition-colors focus:outline-none focus:ring-1 focus:ring-[#800020]/20 min-h-[60px] cursor-pointer"
        aria-expanded={isOpen}
        id={`accordion-trigger-${id}`}
      >
        <div className="flex items-start gap-4 pr-2">
          <div className="text-[22px] shrink-0 mt-0.5 text-[#1C1E18]">{icon}</div>
          <div className="space-y-1">
            <span className="text-[15.5px] uppercase tracking-wider text-brand-charcoal font-black block leading-snug">
              {title}
            </span>
            {!isOpen && (
              <p className="text-[13px] text-[#4C4E43] leading-relaxed font-semibold mt-0.5">
                {preview}
              </p>
            )}
          </div>
        </div>
        <ChevronRight 
          className={`size-5 text-brand-charcoal/65 shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-90 text-[#800020] opacity-100' : ''}`} 
        />
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.25, 1, 0.5, 1] }}
          >
            <div className="p-5 pt-1 border-t border-[#E5E3DB]/60">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function getQuickFacts(rec: any, lang: string) {
  const cat = (rec.category || '').toLowerCase();
  const id = rec.id ? String(rec.id) : '';
  const facts: Array<{ label: string; value: string; iconElement: React.ReactNode }> = [];
  const qf = getDetailsScreenUiLabels(lang).quickFacts;

  // 1. Typical Duration: maps to rec.duration
  if (rec.duration) {
    facts.push({
      label: qf.duration,
      value: getLocalizedValue(rec, 'duration', lang) || rec.duration,
      iconElement: <Clock size={18} />
    });
  }

  // 2. Indoor / Outdoor
  const isOutdoor = cat.includes('nature') || id === '1' || id === '3' || id === '4' || id === '29';
  facts.push({
    label: qf.ambient,
    value: isOutdoor ? qf.outdoor : qf.indoor,
    iconElement: isOutdoor ? <Compass size={18} /> : <HomeIcon size={18} />
  });

  // 3. Best Time to Visit
  let bestTimeVal = qf.yearRound;
  if (id === '1') {
    bestTimeVal = qf.maySep;
  } else if (cat.includes('nature')) {
    bestTimeVal = qf.springSummer;
  } else if (cat.includes('gastronomy') || cat.includes('clubbing')) {
    bestTimeVal = qf.eveningNight;
  }
  facts.push({
    label: qf.bestTime,
    value: bestTimeVal,
    iconElement: <CalendarIcon size={18} />
  });

  // 4. Reservations Recommended
  const needsReservation = cat.includes('gastronomy') || id === '10' || id === '11' || cat.includes('medical');
  if (needsReservation) {
    facts.push({
      label: qf.reservations,
      value: qf.recommended,
      iconElement: <Sparkles size={18} />
    });
  }

  // 5. Cash / Card
  const isCashOnly = id === '1' || id === '13' || id === '18';
  facts.push({
    label: qf.payment,
    value: isCashOnly ? qf.cashOnly : qf.cardsCash,
    iconElement: <CreditCard size={18} />
  });

  // Note: Hardcoded Accessibility tile intentionally removed in Phase 1.
  // Verified, date-stamped practical access details are rendered via Insider Insight.

  // 6. Family Friendly
  if (!cat.includes('clubbing')) {
    facts.push({
      label: qf.familyFriendly,
      value: qf.yes,
      iconElement: <Users size={18} />
    });
  }

  // 7. Pet Friendly
  const isPetFriendly = cat.includes('nature') || cat.includes('travel') || id === '29';
  if (isPetFriendly) {
    facts.push({
      label: qf.petFriendly,
      value: qf.allowed,
      iconElement: <Heart size={18} />
    });
  }

  return facts;
}

function getConciergeButtonText(rec: any, lang: string) {
  const cat = (rec.category || '').toLowerCase();
  const title = (getLocalizedValue(rec, 'title', lang) || rec.title || '').toLowerCase();
  
  const isSr = lang === 'sr';
  const isZh = lang === 'zh';

  if (cat.includes('gastronomy') || title.includes('winery') || title.includes('restoran')) {
    if (isSr) return 'Pitaj o ovom restoranu';
    if (isZh) return '咨询此餐厅及预订';
    return 'Inquire on this dining';
  }
  if (cat.includes('wellbeing') || cat.includes('medical') || title.includes('spa') || title.includes('banja')) {
    if (isSr) return 'Konsultuj se o wellnessu';
    if (isZh) return '咨询此康养与疗愈计划';
    return 'Consult on this wellness';
  }
  if (cat.includes('nature') || title.includes('hike') || title.includes('meanders') || title.includes('gorge') || title.includes('trail')) {
    if (isSr) return 'Pitaj o ovoj stazi/hike-u';
    if (isZh) return '咨询此户外与远足建议';
    return 'Ask about this hike';
  }
  if (cat.includes('history') || cat.includes('culture') || title.includes('museum') || title.includes('muzej') || title.includes('monastery') || title.includes('manastir')) {
    if (isSr) return 'Pitaj o ovom istorijskom dragulju';
    if (isZh) return '咨询此历史地标深度游';
    return 'Consult on this history';
  }
  
  // General Fallback
  if (isSr) return 'Pitaj konsijerža o ovome';
  if (isZh) return '咨询专属礼宾助理';
  return 'Inquire on this discovery';
}

function DetailsCTA({ 
  language, 
  recommendation, 
  isAdding, 
  onAdd, 
  onHelp,
  helpAriaLabel,
  detailT, 
  idPrefix 
}: { 
  language: string; 
  recommendation: any; 
  isAdding: boolean; 
  onAdd: () => void; 
  onHelp: () => void;
  helpAriaLabel: string;
  detailT: any;
  idPrefix: string;
}) {
  return (
    <div className="w-full select-none">
      <div className="relative flex items-stretch w-full rounded-2xl bg-[#800020] shadow-xs border border-[#800020]/20 overflow-hidden">
        <motion.button
          type="button"
          disabled={isAdding}
          onClick={onAdd}
          whileTap={{ y: 1 }}
          transition={{ type: "tween", ease: "easeOut", duration: 0.14 }}
          className={`flex-1 min-w-0 h-13 bg-[#800020] hover:bg-[#660019] text-white font-bold uppercase text-[12px] xs:text-[13px] sm:text-[14px] tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 pl-4 pr-2.5 active:shadow-inner ${
            isAdding ? 'opacity-50 cursor-not-allowed' : ''
          }`}
          id={`${idPrefix}-add-to-plan`}
          data-testid={`${idPrefix}-add-to-plan`}
          style={{ touchAction: 'manipulation' }}
        >
          {isAdding ? (
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <CalendarIcon size={15} className="flex-shrink-0" aria-hidden="true" />
              <span className="truncate whitespace-nowrap">{detailT.add_to_plan}</span>
            </>
          )}
        </motion.button>
        <div className="w-[1px] my-2.5 bg-white/20 shrink-0" aria-hidden="true" />
        <button
          type="button"
          id={`${idPrefix}-save-plan-help`}
          data-testid={`${idPrefix}-save-plan-help`}
          onClick={onHelp}
          aria-label={helpAriaLabel}
          title={helpAriaLabel}
          className="min-w-[46px] h-13 px-2.5 flex items-center justify-center bg-[#800020] hover:bg-[#660019] active:bg-[#4D0013] text-white transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80"
          style={{ touchAction: 'manipulation' }}
        >
          <span
            aria-hidden="true"
            className="w-[24px] h-[24px] rounded-full bg-[#65765F] ring-1 ring-[#FAF9F5]/45 shadow-xs flex items-center justify-center text-[13px] font-sans font-bold leading-none text-[#FAF9F5]"
          >
            ?
          </span>
        </button>
      </div>
    </div>
  );
}

function DetailsScreen({ selectedCountryId = 'serbia', recommendation, journeyOrigin = null, onClearJourneyOrigin, isLiked, onToggleLike, onBack, onSchedule, onNavigate, onRemove, language, rating, onSaveRating, vibeSettings, onSelectRec, lowSignalMode, allRecommendations, isAdminPreview = false, onOpenConcierge, onConfirmAccuracy, onNestedModalStateChange, onExploreRecoveryPlans, madeInSerbiaProducers = [], onOpenMadeInSerbiaProducer, publicPrivileges = [], onOpenPrivatePrivileges, triggerHaptic: propHaptic }: any) {
  const activeCountryId: CountryId =
    (recommendation?.countryCode
      ? findCountryConfigStrict(recommendation.countryCode)?.id
      : undefined) ||
    (selectedCountryId ? findCountryConfigStrict(selectedCountryId)?.id || selectedCountryId : 'serbia');
  const isNonSerbiaDetail = activeCountryId !== 'serbia';
  const meDetailCopy = MONTENEGRO_UI_COPY[language] || MONTENEGRO_UI_COPY.en;
  const hrDetailCopy = CROATIA_UI_COPY[language] || CROATIA_UI_COPY.en;
  const huDetailCopy = HUNGARY_UI_COPY[language] || HUNGARY_UI_COPY.en;
  const esDetailCopy = SPAIN_UI_COPY[language] || SPAIN_UI_COPY.en;
  const grDetailCopy = GREECE_UI_COPY[language] || GREECE_UI_COPY.en;
  const trDetailCopy = TURKEY_UI_COPY[language] || TURKEY_UI_COPY.en;
  const itDetailCopy = ITALY_UI_COPY[language] || ITALY_UI_COPY.en;
  const triggerHaptic = (pattern: number | number[] = 10) => {
    try {
      if (typeof propHaptic === 'function') propHaptic(pattern);
      else defaultHaptic(pattern);
    } catch (e) {}
  };
  const [expanded, setExpanded] = useState(false);
  const [activeAccordion, setActiveAccordion] = useState<string | null>(null);
  const [scrolledPast, setScrolledPast] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [isNotesExpanded, setIsNotesExpanded] = useState(false);
  const [activeFactIndex, setActiveFactIndex] = useState(0);
  const factCarouselRef = React.useRef<HTMLDivElement>(null);
  const [showSaveToast, setShowSaveToast] = useState(false);
  const toastTimeoutRef = React.useRef<any>(null);
  const detailImageCandidate = typeof recommendation?.image === 'string'
    ? (getOptimizedImageUrl(recommendation.image) || recommendation.image)
    : '';
  const [detailLowSignalPhotoCached, setDetailLowSignalPhotoCached] = useState<boolean>(() =>
    Boolean(detailImageCandidate && isApprovedImageSessionCached(detailImageCandidate))
  );

  useEffect(() => {
    let active = true;
    if (!lowSignalMode || !detailImageCandidate) {
      setDetailLowSignalPhotoCached(false);
      return;
    }
    if (detailImageCandidate.startsWith('/') || isApprovedImageSessionCached(detailImageCandidate)) {
      setDetailLowSignalPhotoCached(true);
      return;
    }
    isUrlPresentInBrowserCache(detailImageCandidate).then((cached) => {
      if (active) setDetailLowSignalPhotoCached(cached);
    });
    return () => {
      active = false;
    };
  }, [lowSignalMode, detailImageCandidate]);

  const handleScroll = (e: any) => {
    if (e.target.scrollTop > 320) {
      setScrolledPast(true);
    } else {
      setScrolledPast(false);
    }
  };

  const detailT = DETAIL_UI_T[language] || DETAIL_UI_T['en'];
  const [copiedShare, setCopiedShare] = useState(false);
  const [whatsappCopied, setWhatsappCopied] = useState(false);
  const [instagramCopied, setInstagramCopied] = useState(false);
  const [callCopied, setCallCopied] = useState(false);
  const [showPronunciation, setShowPronunciation] = useState(false);
  const [showAssistanceChannels, setShowAssistanceChannels] = useState(false);
  const [assistanceCopied, setAssistanceCopied] = useState<string | null>(null);
  const [showPartnerModal, setShowPartnerModal] = useState(false);
  const [showDriverCard, setShowDriverCard] = useState(false);
  const [showSavePlanHelp, setShowSavePlanHelp] = useState(false);
  const [taxiCopied, setTaxiCopied] = useState(false);

  useEffect(() => {
    if (!showSavePlanHelp) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowSavePlanHelp(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showSavePlanHelp]);

  // Synchronize nested modal state with App-level navigation authority
  useEffect(() => {
    const hasOpenNestedModal = showPartnerModal || showDriverCard || showPronunciation || showAssistanceChannels || showSavePlanHelp;
    if (hasOpenNestedModal && onNestedModalStateChange) {
      onNestedModalStateChange(true, () => {
        if (showSavePlanHelp) setShowSavePlanHelp(false);
        else if (showPartnerModal) setShowPartnerModal(false);
        else if (showDriverCard) setShowDriverCard(false);
        else if (showPronunciation) setShowPronunciation(false);
        else if (showAssistanceChannels) setShowAssistanceChannels(false);
      });
    } else if (onNestedModalStateChange) {
      onNestedModalStateChange(false, null);
    }
  }, [showPartnerModal, showDriverCard, showPronunciation, showAssistanceChannels, showSavePlanHelp, onNestedModalStateChange]);

  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const isResourceCached = React.useMemo(() => {
    if (!recommendation) return false;
    const path = recommendation.image || '';
    // Standard static images packaged locally in assets are 100% pre-cached offline assets.
    const isLocalAsset = path.startsWith('/src/assets/images/') || path.startsWith('/assets/images/') || path.startsWith('assets/images/');
    const isStandardId = recommendation.id && !recommendation.id.toString().startsWith('cur_');
    return !!(isLocalAsset || isStandardId);
  }, [recommendation]);

  const t = TRANSLATIONS[language] || TRANSLATIONS['en'];
  const fT = FEEDBACK_TRANSLATIONS[language] || FEEDBACK_TRANSLATIONS['en'];

  const nearbyTrailsForRec = React.useMemo(() => {
    if (!recommendation?.id) return [];
    return NEARBY_TRAILS_BY_REC_ID[String(recommendation.id)] || [];
  }, [recommendation?.id]);

  const handleTrailGuideInquiry = (trailTitle: string) => {
    triggerHaptic(12);
    if (typeof onOpenConcierge === 'function') {
      const prefill = trailTitle ? `Trail guide enquiry: ${trailTitle}` : undefined;
      onOpenConcierge(recommendation, prefill);
      return;
    }
    if (typeof onSchedule === 'function') {
      onSchedule(undefined, true);
    }
    if (typeof onNavigate === 'function') {
      onNavigate('plan');
    }
  };

  const nearbyCompanions = React.useMemo(() => {
    if (!recommendation.coordinates) return [];

    const allRecs = allRecommendations || [];
    return allRecs
      .filter((r: any) => r.id !== recommendation.id && r.coordinates)
      .map((r: any) => {
        const check = isStrictlyNearbyDestination(recommendation, r);
        if (!check.nearby) return null;
        const mode: 'walking' | 'driving' = check.walkingMinutes !== null ? 'walking' : 'driving';
        const mins = check.walkingMinutes !== null ? check.walkingMinutes : check.driveMinutes;
        return {
          ...r,
          distance: check.roadKm,
          transitMins: mins,
          transitMode: mode,
        };
      })
      .filter(Boolean)
      .sort((a: any, b: any) => a.distance - b.distance)
      .slice(0, 2);
  }, [recommendation, allRecommendations, language]);

  const handleToggleTag = (tagId: string) => {
    if (!rating) return;
    const currentTags = rating.tags || [];
    const nextTags = currentTags.includes(tagId) 
      ? currentTags.filter((t: string) => t !== tagId)
      : [...currentTags, tagId];
    onSaveRating(rating.vibe, nextTags);
  };

  const handleAdd = () => {
    setIsAdding(true);
    setTimeout(() => {
      onSchedule(getDestinationTodayIso(selectedCountryId), true);
      setIsAdding(false);
      setShowSaveToast(true);
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
      toastTimeoutRef.current = setTimeout(() => {
        setShowSaveToast(false);
      }, 5000);
    }, 1200);
  };

  const localizedDetailTitle = getLocalizedValue(recommendation, 'title', language) || '';
  const showLowSignalHeroPlate = Boolean(lowSignalMode && !detailLowSignalPhotoCached);
  const placeTitleInContentSheet = showLowSignalHeroPlate || localizedDetailTitle.length > 34;
  const navBtnTheme = showLowSignalHeroPlate
    ? 'bg-white/90 text-[#1D1F19] border-[#23251E]/15 shadow-sm'
    : 'bg-black/30 backdrop-blur-3xl text-white border-white/30';

  return (
    <motion.div 
      initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%', opacity: 0 }}
      transition={{ type: 'spring', damping: 32, stiffness: 320 }}
      onScroll={handleScroll}
      className="absolute inset-0 bg-brand-bg z-[100] flex flex-col overflow-y-auto overflow-x-hidden pb-32 no-scrollbar"
    >
      <AnimatePresence>
        {copiedShare && (
          <motion.div 
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-12 left-1/2 -translate-x-1/2 bg-[#2D3025] border border-[#2D3025] text-[#FAF9F5] px-4 py-2 bg-opacity-95 backdrop-blur-md rounded-full shadow-xl z-[150] flex items-center gap-2 text-[10px] font-black uppercase tracking-wider select-none font-sans"
          >
            <Check size={12} className="text-emerald-500" />
            <span>{language === 'sr' ? 'PREPORUKA KOPIRANA!' : 'RECOMMENDATION COPIED!'}</span>
          </motion.div>
        )}
      </AnimatePresence>
      <div className={`relative ${showLowSignalHeroPlate ? 'h-[24vh] min-h-[164px]' : 'h-[38vh] min-h-[270px]'}`}>
              {showLowSignalHeroPlate ? (
                <div className="w-full h-full bg-[#F3EFE6] flex flex-col items-center justify-center pt-12 pb-6 px-6 text-center select-none border-b border-border-main">
                  <span aria-hidden="true" className="text-[28px] font-serif text-[#800020]/35 leading-none">✦</span>
                  <span className="mt-2 text-[10px] font-sans uppercase tracking-[0.2em] font-semibold text-[#5A584F]">
                    {formatCategory(recommendation.category, t)}
                  </span>
                </div>
              ) : isAdminPreview ? (
                <LazyImage 
                  src={recommendation.image} 
                  alt={localizedDetailTitle} 
                  className="w-full h-full object-cover" 
                  isAdminPreview={true}
                />
              ) : (
                <LazyImage 
                  src={recommendation.image} 
                  alt={localizedDetailTitle} 
                  loading="eager"
                  onLoad={() => markApprovedImageLoaded(detailImageCandidate)}
                  className="w-full h-full object-cover" 
                />
              )}

              {!showLowSignalHeroPlate && (
                <>
                  {/* Restrained top navigation contrast edge — keeps middle photograph un-darkened */}
                  <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/45 via-black/15 to-transparent pointer-events-none" />
                  {/* Bottom legibility scrim only where text/badge sits */}
                  <div className={`absolute inset-x-0 bottom-0 pointer-events-none ${placeTitleInContentSheet ? 'h-24 bg-gradient-to-t from-black/40 to-transparent' : 'h-40 bg-gradient-to-t from-black/70 via-black/25 to-transparent'}`} />
                </>
              )}
              
              <header className="absolute top-10 left-0 right-0 px-8 flex justify-between items-center z-30 pointer-events-auto">
                <button onClick={onBack} className={`w-12 h-12 rounded-2xl flex items-center justify-center border active:scale-90 transition-all cursor-pointer ${navBtnTheme}`}>
                  <ChevronRight className="rotate-180" size={22} />
                </button>

                <div className="flex items-center gap-2.5">
                  {recommendation.badge && (
                    <PremiumBadge type={recommendation.badge} onClick={() => setShowPartnerModal(true)} />
                  )}
                  
                  {/* Native Share Sheet Trigger */}
                  <button
                    onClick={async () => {
                      const title = getLocalizedValue(recommendation, 'title', language);
                      const desc = getLocalizedValue(recommendation, 'shortDescription', language) || '';
                      const loc = getLocalizedValue(recommendation, 'location', language);
                      const coords = recommendation.coordinates ? `${recommendation.coordinates.lat},${recommendation.coordinates.lng}` : '';
                      const shareText = `${title}\n${desc}\n📍 ${loc}\n🛰️ Coordinates: ${coords}`;
                      const canonicalShareUrl = sanitizeSharedUrlForPrivacy(
                        buildCanonicalRecommendationUrl({
                          origin: window.location.origin,
                          countryId: activeCountryId,
                          lang: language,
                          recId: String(recommendation.id),
                        })
                      );
                      
                      if (navigator.share) {
                        try {
                          await navigator.share({
                            title: title,
                            text: shareText,
                            url: canonicalShareUrl
                          });
                          triggerHaptic(30);
                        } catch (err) {
                          console.log('Share canceled/failed', err);
                        }
                      } else {
                        try {
                          await navigator.clipboard.writeText(`${shareText}\n${canonicalShareUrl}`);
                          setCopiedShare(true);
                          triggerHaptic(10);
                          setTimeout(() => setCopiedShare(false), 2000);
                        } catch (err) {
                          console.error('Copy failed', err);
                        }
                      }
                    }}
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center border active:scale-90 transition-all cursor-pointer ${navBtnTheme}`}
                    id="native-share-recommendation"
                    title="Share Recommendation"
                  >
                    <Share2 size={20} />
                  </button>

                  <button 
                    onClick={onToggleLike}
                    className={`w-12 h-12 rounded-2xl backdrop-blur-3xl flex items-center justify-center shadow-2xl transition-all border active:scale-90 cursor-pointer ${
                      rating?.vibe === 'like'
                        ? 'bg-accent-red/20 border-accent-red/50 text-[#FFAAAA] shadow-[0_0_15px_rgba(138,31,31,0.35)]'
                        : rating?.vibe === 'intrigue'
                        ? 'bg-yellow-500/20 border-yellow-500/50 text-[#FFE57F] shadow-[0_0_15px_rgba(234,179,8,0.35)]'
                        : isLiked 
                        ? 'bg-accent-red border-accent-red text-white' 
                        : navBtnTheme
                    }`}
                  >
                    <Heart 
                      size={20} 
                      fill={
                        rating?.vibe === 'like'
                          ? '#8A1F1F'
                          : rating?.vibe === 'intrigue'
                          ? '#EAB308'
                          : isLiked 
                          ? 'currentColor' 
                          : 'none'
                      }
                      className="transition-all duration-300"
                    />
                  </button>
                </div>
              </header>

              {!showLowSignalHeroPlate && !placeTitleInContentSheet && (
                <div className="absolute inset-x-0 bottom-0 pt-24 pb-10 px-8 z-10 pointer-events-none">
                  <div className="flex gap-2 items-center mb-2">
                    <motion.div 
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.25 }}
                      className="inline-flex px-2.5 py-0.5 bg-black/35 backdrop-blur-md rounded-lg text-white border border-white/25"
                    >
                      <span className="text-[9px] uppercase font-black tracking-[0.2em]">{formatCategory(recommendation.category, t)}</span>
                    </motion.div>
                  </div>
                  <motion.h2 
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35 }}
                    className="text-2xl sm:text-3xl md:text-4xl font-serif text-white tracking-tight leading-tight drop-shadow-sm"
                  >
                    {localizedDetailTitle}
                  </motion.h2>
                </div>
              )}
            </div>

            <div className="px-8 pt-9 pb-10 -mt-6 bg-brand-bg rounded-t-[48px] relative z-20 space-y-6 flex-1 border-t border-border-main">
              {placeTitleInContentSheet && (
                <div className="space-y-2 pb-1">
                  <span className="inline-block text-[11px] font-sans font-bold uppercase tracking-[0.18em] text-[#800020]">
                    {formatCategory(recommendation.category, t)}
                  </span>
                  <h2 className="text-[28px] sm:text-[32px] font-serif font-bold text-[#1D1F19] tracking-tight leading-[1.12]">
                    {localizedDetailTitle}
                  </h2>
                </div>
              )}
        {/* KEY METADATA BAR (JOURNEY TIME, ESTIMATED COST, DISTANCE, BEST TRANSPORT) */}
        {(() => {
          const isCalibrated = recommendation.coordinates && typeof recommendation.coordinates.lat === 'number' && typeof recommendation.coordinates.lng === 'number' && recommendation.coordinates.lat !== 0 && recommendation.coordinates.lng !== 0 && !(recommendation.id && recommendation.id.toString().startsWith('draft-'));
          const recCoords = recommendation.coordinates || getCountryConfig(activeCountryId).defaultCenter;
          const locState = locationService.getState();
          const validJourneyOrigin: JourneyOriginContext | null =
            journeyOrigin &&
            journeyOrigin.countryId === activeCountryId &&
            journeyOrigin.coords &&
            Number.isFinite(journeyOrigin.coords.lat) &&
            Number.isFinite(journeyOrigin.coords.lng)
              ? journeyOrigin
              : null;
          const transit =
            validJourneyOrigin && validJourneyOrigin.coords
              ? locationService.calculateTransitFromOrigin(
                  {
                    coords: validJourneyOrigin.coords,
                  labelEn: validJourneyOrigin.labels?.en || validJourneyOrigin.label,
                  labelSr: validJourneyOrigin.labels?.sr || validJourneyOrigin.label,
                  labels: validJourneyOrigin.labels || {
                    en: validJourneyOrigin.label,
                    sr: validJourneyOrigin.label,
                    hu: validJourneyOrigin.label,
                    es: validJourneyOrigin.label,
                    de: validJourneyOrigin.label,
                    ru: validJourneyOrigin.label,
                    zh: validJourneyOrigin.label,
                  },
                  isLiveGps: validJourneyOrigin.source === 'live_gps',
                },
                isCalibrated ? recCoords : null,
                activeCountryId
              )
            : locationService.calculateTransitTo(isCalibrated ? recCoords : null, activeCountryId);
          const dist = transit.distanceKm;
          const localizedError = getLocalizedLocationError(locState.locErrorCode, language, activeCountryId);

          const originPrefix = language === 'sr' ? 'Polazna tačka:' : language === 'hu' ? 'Kiindulópont:' : language === 'es' ? 'Origen:' : language === 'de' ? 'Startpunkt:' : language === 'ru' ? 'Точка старта:' : language === 'zh' ? '出发地:' : 'Origin:';
          const useGpsLabel = locState.isLocating
            ? (language === 'sr' ? 'Lociranje...' : language === 'hu' ? 'Helymeghatározás...' : language === 'es' ? 'Ubicando...' : language === 'de' ? 'Suche GPS...' : language === 'ru' ? 'Поиск GPS...' : language === 'zh' ? '定位中...' : 'Locating...')
            : transit.isLiveGps
              ? (language === 'sr' ? 'Centar grada' : language === 'hu' ? 'Főváros' : language === 'es' ? 'Centro' : language === 'de' ? 'Zentrum' : language === 'ru' ? 'Центр' : language === 'zh' ? '切换市中心' : 'City Center')
              : (language === 'sr' ? 'Koristi GPS' : language === 'hu' ? 'GPS használata' : language === 'es' ? 'Usar GPS' : language === 'de' ? 'GPS nutzen' : language === 'ru' ? 'Вкл. GPS' : language === 'zh' ? '开启GPS' : 'Use GPS');
          const fromYouLabel = language === 'sr' ? 'Od Vas' : language === 'hu' ? 'Öntől' : language === 'es' ? 'Desde ti' : language === 'de' ? 'Ab Standort' : language === 'ru' ? 'От вас' : language === 'zh' ? '距您' : 'From You';
          const distanceLabel = language === 'sr' ? 'Udaljenost' : language === 'hu' ? 'Távolság' : language === 'es' ? 'Distancia' : language === 'de' ? 'Entfernung' : language === 'ru' ? 'Расстояние' : language === 'zh' ? '距市中心' : 'Distance';
          const transportHeaderLabel = language === 'sr' ? 'Prevoz' : language === 'hu' ? 'Közlekedés' : language === 'es' ? 'Transporte' : language === 'de' ? 'Transport' : language === 'ru' ? 'Транспорт' : language === 'zh' ? '最佳交通' : 'Transport';

          const formatShortMins = (mins: number) => {
            if (mins >= 60) {
              const h = Math.floor(mins / 60);
              const m = mins % 60;
              return m > 0 ? `${h}h ${m}m` : `${h}h`;
            }
            return `${mins}m`;
          };

          // Determine transport display: if live GPS or explicit journey origin is active, dynamically recommend walk vs taxi vs car
          const dynamicTransportLabel = (transit.isLiveGps || Boolean(validJourneyOrigin))
            ? (transit.recommendedMode === 'walking'
                ? (language === 'sr' ? `Peške (~${formatShortMins(transit.walkingMins)})` : language === 'hu' ? `Gyalog (~${formatShortMins(transit.walkingMins)})` : language === 'es' ? `A pie (~${formatShortMins(transit.walkingMins)})` : language === 'de' ? `Zu Fuß (~${formatShortMins(transit.walkingMins)})` : language === 'ru' ? `Пешком (~${formatShortMins(transit.walkingMins)})` : language === 'zh' ? `步行 (~${transit.walkingMins}分)` : `Walk (~${formatShortMins(transit.walkingMins)})`)
                : transit.recommendedMode === 'car'
                  ? (language === 'sr' ? `Auto (~${formatShortMins(transit.drivingMins)})` : language === 'hu' ? `Autó (~${formatShortMins(transit.drivingMins)})` : language === 'es' ? `Coche (~${formatShortMins(transit.drivingMins)})` : language === 'de' ? `Auto (~${formatShortMins(transit.drivingMins)})` : language === 'ru' ? `Авто (~${formatShortMins(transit.drivingMins)})` : language === 'zh' ? `车程 (~${formatShortMins(transit.drivingMins)})` : `Drive (~${formatShortMins(transit.drivingMins)})`)
                  : (language === 'sr' ? `Taksi (~${formatShortMins(transit.drivingMins)})` : language === 'hu' ? `Taxi (~${formatShortMins(transit.drivingMins)})` : language === 'es' ? `Taxi (~${formatShortMins(transit.drivingMins)})` : language === 'de' ? `Taxi (~${formatShortMins(transit.drivingMins)})` : language === 'ru' ? `Такси (~${formatShortMins(transit.drivingMins)})` : language === 'zh' ? `出租车 (~${transit.drivingMins}分)` : `Taxi (~${formatShortMins(transit.drivingMins)})`))
            : (getCompactTransportIndicator(recommendation.preferredTransport, language) || (language === 'sr' ? `Taksi (~${formatShortMins(transit.drivingMins)})` : `Taxi (~${formatShortMins(transit.drivingMins)})`));

          const resolvedOriginDisplay =
            validJourneyOrigin?.legKind === 'previous_stop' && validJourneyOrigin.previousStopTitle
              ? (t.journey_from_previous_stop || 'From previous stop: {stop}').replace(
                  '{stop}',
                  validJourneyOrigin.previousStopTitle
                )
              : transit.originLabels[language] || transit.originLabelEn;

          return (
            <div className="space-y-2.5 mt-4">
              {/* Origin indicator & quick GPS switch button */}
              <div className="flex items-center justify-between gap-2 px-1 text-[11px] font-mono text-brand-charcoal/70">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Navigation size={12} className={`shrink-0 ${transit.isLiveGps ? 'text-emerald-700' : 'text-[#800020]'}`} />
                  <span className="font-bold uppercase tracking-wider text-[10px] shrink-0">
                    {originPrefix}
                  </span>
                  <span data-testid="details-origin-label" className="text-brand-charcoal font-black truncate text-[10.5px]">
                    {resolvedOriginDisplay}
                  </span>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    data-testid="details-gps-toggle"
                    disabled={locState.isLocating}
                    onClick={() => {
                      if (typeof onClearJourneyOrigin === 'function') {
                        onClearJourneyOrigin();
                      }
                      if (locationService.getState().selectedHubId === 'live_gps') {
                        locationService.setSelectedHub('republic_square');
                      } else {
                        locationService.requestDeviceLocation();
                      }
                      triggerHaptic(15);
                    }}
                    className="px-2.5 py-1 rounded-lg border text-[9.5px] font-bold uppercase tracking-wider transition-all cursor-pointer bg-white hover:bg-brand-pearl border-[#2D3025]/15 text-[#800020] active:scale-95 shrink-0 disabled:opacity-60"
                  >
                    {useGpsLabel}
                  </button>
                  <CompanionHelpButton context="recommendation_details" className="-my-2 -mr-2" />
                </div>
              </div>

              {transit.isAbroad && (
                <div data-testid="details-abroad-notice" className="text-[10.5px] font-bold text-amber-800 bg-amber-50/80 border border-amber-300/40 px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 select-none">
                  <Info size={12} className="shrink-0 text-amber-700" />
                  <span>{getLocalizedAbroadNotice(transit.distanceFromCapitalKm, language, activeCountryId)}</span>
                </div>
              )}

              {localizedError && (
                <div data-testid="details-gps-error" className="text-[10.5px] font-semibold text-[#800020] bg-[#800020]/5 border border-[#800020]/20 px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 select-none">
                  <Info size={12} className="shrink-0 text-[#800020]" />
                  <span>{localizedError}</span>
                </div>
              )}

              <div className="grid grid-cols-4 gap-1 sm:gap-2 border-y border-border-main/50 py-4 text-center px-0.5">
                {/* 1. Journey Time */}
                <div className="flex flex-col items-center justify-between min-h-[74px] leading-tight">
                  <Clock size={18} className="text-accent-red mb-2 shrink-0" />
                  <div className="flex flex-col items-center gap-1 w-full">
                    <span className="text-[8.5px] uppercase tracking-[0.12em] text-[#5C5A4D] font-black leading-none">{t.journey_time}</span>
                    <span className="text-[11px] sm:text-[12px] font-extrabold text-brand-charcoal break-words leading-tight px-0.5 max-w-full">
                      {getLocalizedValue(recommendation, 'duration', language) || recommendation.duration}
                    </span>
                  </div>
                </div>

                {/* 2. Estimated Cost */}
                <div className="flex flex-col items-center justify-between min-h-[74px] border-l border-border-main/30 leading-tight">
                  <span className="text-[17px] font-sans font-black text-accent-red mb-1.5 shrink-0 leading-none">€</span>
                  <div className="flex flex-col items-center gap-1 w-full">
                    <span className="text-[8.5px] uppercase tracking-[0.12em] text-[#5C5A4D] font-black leading-none">{t.exp_investment}</span>
                    <span className="text-[11px] sm:text-[12px] font-extrabold text-brand-charcoal break-words leading-tight px-0.5 max-w-full">
                      {getLocalizedValue(recommendation, 'estimatedCost', language) || recommendation.estimatedCost}
                    </span>
                  </div>
                </div>

                {/* 3. Distance */}
                <div className="flex flex-col items-center justify-between min-h-[74px] border-l border-border-main/30 leading-tight">
                  <MapPin size={18} className={`mb-2 shrink-0 ${transit.isLiveGps ? 'text-emerald-600' : 'text-accent-teal'}`} />
                  <div className="flex flex-col items-center gap-1 w-full">
                    <span data-testid="details-distance-label" className="text-[8.5px] uppercase tracking-[0.12em] text-[#5C5A4D] font-black leading-none">
                      {transit.isLiveGps ? fromYouLabel : distanceLabel}
                    </span>
                    <span data-testid="details-distance-value" className="text-[11px] sm:text-[12px] font-extrabold text-brand-charcoal leading-tight">
                      {isCalibrated ? `~${dist.toFixed(1)} km` : '—'}
                    </span>
                  </div>
                </div>

                {/* 4. Best Transport */}
                <div className="flex flex-col items-center justify-between min-h-[74px] border-l border-border-main/30 leading-tight">
                  <Navigation size={18} className="text-accent-red mb-2 shrink-0" />
                  <div className="flex flex-col items-center gap-1 w-full">
                    <span className="text-[8.5px] uppercase tracking-[0.12em] text-[#5C5A4D] font-black leading-none">
                      {transportHeaderLabel}
                    </span>
                    <span data-testid="details-transport-value" className="text-[11px] sm:text-[12px] font-extrabold text-brand-charcoal break-words leading-tight px-0.5 max-w-full">
                      {dynamicTransportLabel}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* LIVE WEATHER, RIVER/WATER ADVISORY & INDOOR ALTERNATIVES */}
        <WeatherAdvisoryCard
          recommendation={recommendation}
          allRecommendations={allRecommendations || []}
          language={language}
          lowSignalMode={lowSignalMode}
          onSelectRec={onSelectRec}
        />

        {/* MEDICAL CLINIC VERIFICATION STATUS, RECOVERY PLANNER BRIDGE & NON-EMERGENCY NOTICE */}
        {(recommendation.medicalClinic || String(recommendation.category || '').toLowerCase().includes('medical')) && (() => {
          const medCopy = getMedicalLocalizedCopy(language);
          const medMeta = recommendation.medicalClinic;
          const isVerifiedPartner = medMeta?.onboardingStatus === 'verified_partner';
          const betweenHint =
            medMeta?.betweenAppointmentsHint?.[String(language || 'en').toLowerCase()] ||
            medMeta?.betweenAppointmentsHint?.en ||
            medCopy.betweenAppointmentsSubtitle;

          return (
            <div className="space-y-3" data-testid="medical-clinic-detail-section">
              {/* 1. Independent Verified Clinic / Onboarding Status Banner */}
              {medMeta && (
                <div
                  data-testid="medical-clinic-status-card"
                  className={`rounded-[18px] p-4 border space-y-2 ${
                    isVerifiedPartner
                      ? 'bg-[#EEF5EF] border-[#C5DEC7]'
                      : 'bg-[#F8F5EC] border-[#DFD6C0]'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-sans font-bold tracking-wide ${
                        isVerifiedPartner
                          ? 'bg-[#1E4620] text-[#FAF9F5]'
                          : 'bg-[#7A4B12]/12 text-[#7A4B12] border border-[#7A4B12]/25'
                      }`}
                    >
                      <ShieldCheck size={13} className="shrink-0" />
                      <span>{isVerifiedPartner ? medCopy.verifiedPartnerBadge : medCopy.fullPendingBadge}</span>
                    </span>
                    {medMeta.typicalStay && (
                      <span className="text-[11.5px] font-sans font-semibold text-[#45433A]">
                        {language === 'sr' ? `Uobičajen boravak: ${medMeta.typicalStay}` : `Typical stay: ${medMeta.typicalStay}`}
                      </span>
                    )}
                  </div>

                  {medMeta.accreditationSummary && (
                    <p className="text-[12px] font-sans font-semibold text-[#2D3025]">
                      {medMeta.accreditationSummary}
                    </p>
                  )}

                  {!isVerifiedPartner && (
                    <p className="text-[12.5px] font-sans text-[#45433A] leading-relaxed">
                      {medCopy.onboardingNoticeBody}
                    </p>
                  )}
                </div>
              )}

              {/* 2. Between-Appointments Recovery Planner Bridge */}
              {onExploreRecoveryPlans && (
                <div
                  data-testid="medical-between-appointments-card"
                  className="rounded-[18px] bg-white border border-[#E2DFD6] p-4 space-y-2.5 shadow-[0_2px_10px_rgba(29,31,25,0.04)]"
                >
                  <div className="space-y-1">
                    <p className="font-serif text-[18px] font-bold text-[#2D3025] leading-snug">
                      {medCopy.betweenAppointmentsTitle}
                    </p>
                    <p className="font-sans text-[13px] text-[#5A584F] leading-relaxed">
                      {betweenHint}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="medical-explore-calm-plans-btn"
                    onClick={() => onExploreRecoveryPlans(recommendation)}
                    className="w-full min-h-[46px] px-4 rounded-[12px] bg-[#800020] hover:bg-[#660019] active:scale-[0.99] text-[#FAF9F5] font-sans text-[14px] font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <span>{medCopy.betweenAppointmentsCta}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              )}

              {/* 3. Non-Emergency Orientation Notice */}
              <div
                data-testid="medical-non-emergency-notice"
                className="rounded-[14px] bg-[#FAF9F5] border border-[#E5E2D9] px-3.5 py-2.5 flex items-start gap-2.5"
              >
                <Info size={14} className="text-[#6C6A5D] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-[11px] font-sans font-bold uppercase tracking-[0.08em] text-[#45433A]">
                    {medCopy.nonEmergencyTitle}
                  </p>
                  <p className="text-[11.5px] font-sans text-[#5A584F] leading-relaxed">
                    {medCopy.nonEmergencyBody}
                  </p>
                </div>
              </div>
            </div>
          );
        })()}

        {/* BRIEF EDITORIAL SUMMARY & CONVERSION CTAs */}
        <div className="space-y-4 pt-1">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="w-6 h-[1.5px] bg-accent-red" />
              <h3 className="text-[11px] uppercase tracking-[0.3em] text-[#6C6A5D] font-black">{t.the_curation}</h3>
            </div>
            {(() => {
              const fullText = getLocalizedValue(recommendation, 'longDescription', language) || '';
              const wordCount = fullText.split(/\s+/).length;
              const shouldTruncate = wordCount > 65;
              const displayedText = shouldTruncate && !isNotesExpanded
                ? fullText.split(/\s+/).slice(0, 65).join(' ') + '...'
                : fullText;
              return (
                <div className="space-y-4">
                  <p className="text-brand-charcoal leading-loose font-serif text-[17.5px] tracking-tight italic font-medium">
                    {displayedText}
                  </p>
                  {shouldTruncate && (
                    <button
                      onClick={() => {
                        triggerHaptic(30);
                        setIsNotesExpanded(!isNotesExpanded);
                      }}
                      className="text-[#8A1F1F] hover:text-[#8A1F1F]/80 font-extrabold uppercase text-[12px] tracking-widest transition-all flex items-center gap-1 cursor-pointer py-1.5"
                      id="toggle-curator-notes"
                    >
                      <span>
                        {isNotesExpanded 
                          ? getDetailsScreenUiLabels(language).collapseNotes
                          : getDetailsScreenUiLabels(language).readMoreNotes
                        }
                      </span>
                      <ChevronDown size={14} className={`transition-transform duration-300 ${isNotesExpanded ? 'rotate-180' : ''}`} />
                    </button>
                  )}
                </div>
              );
            })()}
          </div>

          {/* SUBTLE CONCIERGE INVITATION */}
          <div className="pt-2 pb-1 border-t border-[#E7E4DB]/40 mt-3 text-left">
            <p className="text-[12px] font-sans italic text-[#6C6A5D] leading-relaxed">
              {getDetailsScreenUiLabels(language).conciergeInvitation}
            </p>
          </div>

          {/* INSIDER INSIGHT (GOVERNED CONDITIONAL CALLOUT + VERIFIED PRACTICAL DETAILS) */}
          {(() => {
            const rawTip = getLocalizedValue(recommendation, 'insiderTip', language);
            if (typeof rawTip !== 'string') return null;
            const trimmedTip = rawTip.trim();
            if (!trimmedTip || trimmedTip === '[insiderTip]') return null;

            const parsedInsight = parseInsiderInsightWithPracticalNotes(trimmedTip);
            const detailsUi = getDetailsScreenUiLabels(language);

            const normalizeInsightText = (value: string) =>
              value
                .normalize('NFKC')
                .toLocaleLowerCase()
                .replace(/[^\p{L}\p{N}]+/gu, '');

            const fullCurationText = getLocalizedValue(recommendation, 'longDescription', language) || '';
            const normEditorial = normalizeInsightText(parsedInsight.editorialTip);
            const normCuration = normalizeInsightText(fullCurationText);
            const showEditorial = Boolean(
              parsedInsight.editorialTip &&
                !(normEditorial && normCuration && (normCuration.includes(normEditorial) || normEditorial.includes(normCuration)))
            );

            if (!showEditorial && !parsedInsight.practicalNotes) {
              return null;
            }

            return (
              <div className="pt-3 pb-1 border-t border-[#E7E4DB]/40 mt-3 text-left">
                <div className="bg-[#FAF9F5] border border-[#E5E3DB] rounded-3xl p-4.5 space-y-2.5 shadow-[0_2px_8px_rgba(35,37,30,0.03)]">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-[#8A1F1F] rounded-full" />
                    <span className="text-[9px] uppercase tracking-[0.2em] font-black text-[#8C8A7D]">
                      {detailsUi.insiderEyebrow}
                    </span>
                  </div>
                  <h4 className="text-[13px] font-serif font-bold text-brand-charcoal leading-tight">
                    {detailsUi.insiderHeading}
                  </h4>
                  {showEditorial && (
                    <p
                      data-testid="insider-editorial-copy"
                      className="text-[12.5px] font-sans text-brand-charcoal/90 leading-relaxed italic font-medium"
                    >
                      {parsedInsight.editorialTip}
                    </p>
                  )}
                  {parsedInsight.practicalNotes && (
                    <div
                      data-testid="verified-practical-notes-block"
                      className="bg-[#F1EFE6] border border-[#D4D0C2] rounded-2xl p-3.5 space-y-1.5 not-italic"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10.5px] font-sans font-extrabold uppercase tracking-wider text-[#1E2E20]">
                          {detailsUi.verifiedPracticalHeading}
                        </span>
                        <span className="text-[10px] font-mono font-semibold text-[#5C5E54] bg-white/80 border border-[#DCDAD0] px-2 py-0.5 rounded-md">
                          {detailsUi.checkedPrefix} {parsedInsight.practicalNotes.verifiedDate}
                        </span>
                      </div>
                      <p className="text-[12.5px] font-sans not-italic text-[#23251E] leading-relaxed">
                        {parsedInsight.practicalNotes.details}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* QUICK FACTS STRIP */}
          <div className="py-2.5 relative">
            <div 
              ref={factCarouselRef}
              onScroll={() => {
                if (factCarouselRef.current) {
                  const { scrollLeft, scrollWidth, clientWidth } = factCarouselRef.current;
                  const totalItems = getQuickFacts(recommendation, language).length;
                  if (totalItems > 1) {
                    const scrollRatio = scrollLeft / (scrollWidth - clientWidth || 1);
                    const idx = Math.min(
                      totalItems - 1,
                      Math.max(0, Math.round(scrollRatio * (totalItems - 1)))
                    );
                    setActiveFactIndex(idx);
                  }
                }
              }}
              className="flex gap-3.5 overflow-x-auto pb-3.5 no-scrollbar border-y border-[#E7E4DB]/40 py-4 scroll-smooth snap-x snap-mandatory"
            >
              {getQuickFacts(recommendation, language).map((fact, idx) => (
                <div 
                  key={idx} 
                  className="flex items-center gap-3 shrink-0 bg-[#FAF9F5]/90 border border-[#E7E4DB]/60 rounded-2xl px-4 py-3 shadow-[0_2px_4px_rgba(0,0,0,0.02)] snap-center select-none w-[165px] min-w-[165px]"
                >
                  <span className="text-[#8C8A7D] shrink-0">{fact.iconElement}</span>
                  <div className="flex flex-col text-left leading-tight">
                    <span className="text-[10px] uppercase tracking-wider text-[#8C8A7D] font-extrabold mb-0.5">{fact.label}</span>
                    <span className="text-[13px] font-black text-brand-charcoal">{fact.value}</span>
                  </div>
                </div>
              ))}
            </div>
            
            {/* Universal Carousel Indicator for Quick Facts */}
            {(() => {
              const totalItems = getQuickFacts(recommendation, language).length;
              if (totalItems <= 1) return null;
              return (
                <CarouselIndicator
                  total={totalItems}
                  activeIndex={activeFactIndex}
                  onChange={(nextIdx) => {
                    triggerHaptic(5);
                    if (factCarouselRef.current) {
                      const scrollWidth = factCarouselRef.current.scrollWidth;
                      const clientWidth = factCarouselRef.current.clientWidth;
                      const maxScrollLeft = scrollWidth - clientWidth;
                      const targetScroll = (nextIdx / (totalItems - 1 || 1)) * maxScrollLeft;
                      factCarouselRef.current.scrollTo({ left: targetScroll, behavior: 'smooth' });
                    }
                  }}
                  ariaLabel="Quick facts navigation"
                  compact
                  className="mt-1"
                />
              );
            })()}
          </div>

          {recommendation.equivalents?.[language] && (
            <div className="pt-3 border-t border-[#E7E4DB]/40">
              <div className="flex items-center gap-2 mb-1">
                <Globe size={11} className="text-[#8A1F1F] opacity-80" />
                <span className="text-[9px] uppercase tracking-[0.2em] text-[#8C8A7D] font-black">{t.local_equivalent}</span>
              </div>
              <p className="text-brand-charcoal font-serif text-[15px] leading-tight font-medium">
                {recommendation.equivalents[language]}
              </p>
            </div>
          )}

          {/* FIRST VIEWPORT CONVERSION ACTIONS */}
          <div className="pt-3 w-full space-y-2.5">
            <DetailsCTA
              language={language}
              recommendation={recommendation}
              isAdding={isAdding}
              onAdd={handleAdd}
              onHelp={() => {
                triggerHaptic(6);
                setShowSavePlanHelp(true);
              }}
              helpAriaLabel={t.details_save_plan_help_aria || 'How Save to My Event Planner works'}
              detailT={detailT}
              idPrefix="first-viewport"
            />
            {typeof onOpenConcierge === 'function' && (
              <button
                type="button"
                data-testid="details-direct-concierge-btn"
                onClick={() => {
                  triggerHaptic(10);
                  onOpenConcierge(recommendation);
                }}
                className="w-full min-h-[46px] px-4 rounded-2xl border border-[#800020] bg-white hover:bg-[#800020]/5 active:scale-[0.99] text-[#800020] font-sans font-bold uppercase text-[12px] tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <MessageSquare size={15} className="shrink-0" aria-hidden="true" />
                <span>{CONCIERGE_T[language]?.desk || CONCIERGE_T.en.desk}</span>
              </button>
            )}
          </div>
        </div>

        {/* PROGRESSIVE DISCLOSURE EXPANDABLE PANELS */}
        <div className="space-y-4 pt-4 border-t border-border-main/70">
          {/* 1. LOGISTICS & GETTING THERE ACCORDION */}
          <AccordionSection
            id="transit"
            icon="🚖"
            title={detailT.transit_title}
            preview={(() => {
              const isCalibrated = recommendation.coordinates && typeof recommendation.coordinates.lat === 'number' && typeof recommendation.coordinates.lng === 'number' && recommendation.coordinates.lat !== 0 && recommendation.coordinates.lng !== 0 && !(recommendation.id && recommendation.id.toString().startsWith('draft-'));
              if (!isCalibrated) {
                if (language === 'sr') {
                  return 'Tranzitni podaci: Nisu još kalibrisani za ovaj nacrt.';
                } else if (language === 'zh') {
                  return '交通数据：此草案尚未校准。';
                } else {
                  return 'Transit data: Not yet calibrated for this draft.';
                }
              }
              const recCoords = recommendation.coordinates || getCountryConfig(activeCountryId).defaultCenter;
              const validJourneyOrigin: JourneyOriginContext | null =
                journeyOrigin &&
                journeyOrigin.countryId === activeCountryId &&
                journeyOrigin.coords &&
                Number.isFinite(journeyOrigin.coords.lat) &&
                Number.isFinite(journeyOrigin.coords.lng)
                  ? journeyOrigin
                  : null;
              const transit =
                validJourneyOrigin && validJourneyOrigin.coords
                  ? locationService.calculateTransitFromOrigin(
                      {
                        coords: validJourneyOrigin.coords,
                      labelEn: validJourneyOrigin.labels?.en || validJourneyOrigin.label,
                      labelSr: validJourneyOrigin.labels?.sr || validJourneyOrigin.label,
                      labels: validJourneyOrigin.labels || {
                        en: validJourneyOrigin.label,
                        sr: validJourneyOrigin.label,
                        hu: validJourneyOrigin.label,
                        es: validJourneyOrigin.label,
                        de: validJourneyOrigin.label,
                        ru: validJourneyOrigin.label,
                        zh: validJourneyOrigin.label,
                      },
                      isLiveGps: validJourneyOrigin.source === 'live_gps',
                    },
                    recCoords,
                    activeCountryId
                  )
                : locationService.calculateTransitTo(recCoords, activeCountryId);
              const dist = transit.distanceKm;
              const taxi = transit.taxi;
              const capitalDef = COUNTRY_CAPITAL_HUBS[activeCountryId] || COUNTRY_CAPITAL_HUBS.serbia;
              const capName = capitalDef.capitalName[language] || capitalDef.capitalName.en;
              const fromLabel = validJourneyOrigin
                ? validJourneyOrigin.legKind === 'previous_stop' && validJourneyOrigin.previousStopTitle
                  ? (t.journey_from_previous_stop || 'From previous stop: {stop}').replace(
                      '{stop}',
                      validJourneyOrigin.previousStopTitle
                    )
                  : (t.journey_from_origin || 'From {origin}').replace(
                      '{origin}',
                      validJourneyOrigin.labels?.[language] ||
                        validJourneyOrigin.labels?.en ||
                        validJourneyOrigin.label
                    )
                : transit.isLiveGps
                  ? (language === 'sr' ? 'od Vas' : language === 'hu' ? 'Öntől' : language === 'es' ? 'desde ti' : language === 'de' ? 'ab Standort' : language === 'ru' ? 'от вас' : language === 'zh' ? '距您' : 'from you')
                  : activeCountryId === 'serbia'
                    ? (language === 'sr' ? 'od centra' : language === 'hu' ? 'Belgrád központjától' : language === 'es' ? 'desde el centro' : language === 'de' ? 'ab Zentrum' : language === 'ru' ? 'от центра' : language === 'zh' ? '距市中心' : 'from Center')
                    : (language === 'sr' ? `od ${capName}` : language === 'hu' ? `${capName} központjától` : language === 'es' ? `desde ${capName}` : language === 'de' ? `ab ${capName}` : language === 'ru' ? `от ${capName}` : language === 'zh' ? `距${capName}` : `from ${capName}`);
              const fareStr = taxi.localDisplay;
              
              if (language === 'sr') {
                return `Taksi: ~${fareStr} (~${transit.drivingMins} min). Udaljenost: ~${dist.toFixed(1)} km (${fromLabel}).`;
              } else if (language === 'hu') {
                return `Taxi: ~${fareStr} (~${transit.drivingMins} perc). Távolság: ~${dist.toFixed(1)} km (${fromLabel}).`;
              } else if (language === 'zh') {
                return `出租车: ~${fareStr} (~${transit.drivingMins} 分钟)。距离: 约 ${dist.toFixed(1)} 公里 (${fromLabel})。`;
              } else if (language === 'ru') {
                return `Такси: ~${fareStr} (~${transit.drivingMins} мин). Расстояние: ~${dist.toFixed(1)} км (${fromLabel}).`;
              } else if (language === 'de') {
                return `Taxi: ~${fareStr} (~${transit.drivingMins} Min.). Entfernung: ~${dist.toFixed(1)} km (${fromLabel}).`;
              } else if (language === 'es') {
                return `Taxi: ~${fareStr} (~${transit.drivingMins} min). Distancia: ~${dist.toFixed(1)} km (${fromLabel}).`;
              } else {
                return `Taxi: ~${fareStr} (~${transit.drivingMins} min). Distance: ~${dist.toFixed(1)} km (${fromLabel}).`;
              }
            })()}
            isOpen={activeAccordion === 'transit'}
            onToggle={() => setActiveAccordion(activeAccordion === 'transit' ? null : 'transit')}
          >
            <div className="space-y-4 py-1.5">
              {/* Compact Grid with Travel Time & Primary Transport */}
              <div className="grid grid-cols-2 gap-3">
                <DetailStatSmall 
                  icon={<MapIcon size={14} />} 
                  label={t.travel_time} 
                  value={(() => {
                    const validJourneyOrigin: JourneyOriginContext | null =
                      journeyOrigin &&
                      journeyOrigin.countryId === activeCountryId &&
                      journeyOrigin.coords &&
                      Number.isFinite(journeyOrigin.coords.lat) &&
                      Number.isFinite(journeyOrigin.coords.lng)
                        ? journeyOrigin
                        : null;
                    const isCalibratedCoords =
                      Boolean(recommendation.coordinates) &&
                      typeof recommendation.coordinates?.lat === 'number' &&
                      recommendation.coordinates.lat !== 0;
                    if (validJourneyOrigin && validJourneyOrigin.coords && isCalibratedCoords) {
                      const ctxTransit = locationService.calculateTransitFromOrigin(
                        {
                          coords: validJourneyOrigin.coords,
                          labelEn: validJourneyOrigin.labels?.en || validJourneyOrigin.label,
                          labelSr: validJourneyOrigin.labels?.sr || validJourneyOrigin.label,
                          labels: validJourneyOrigin.labels,
                          isLiveGps: validJourneyOrigin.source === 'live_gps',
                        },
                        recommendation.coordinates,
                        activeCountryId
                      );
                      const originName =
                        validJourneyOrigin.legKind === 'previous_stop' &&
                        validJourneyOrigin.previousStopTitle
                          ? validJourneyOrigin.previousStopTitle
                          : validJourneyOrigin.labels?.[language] ||
                            validJourneyOrigin.labels?.en ||
                            validJourneyOrigin.label;
                      return formatContextualTravelTime(ctxTransit, originName, language);
                    }
                    return locationService.resolveDisplayTravelTime(
                      recommendation.coordinates,
                      getLocalizedValue(recommendation, 'travelTime', language) || recommendation.travelTime,
                      language,
                      activeCountryId
                    );
                  })()} 
                />
                <DetailStatSmall 
                  icon={<Compass size={14} />} 
                  label={t.primary_transport} 
                  value={getCompactTransportIndicator(recommendation.preferredTransport, language)} 
                />
                {recommendation.website && (
                  <DetailStatSmall 
                    icon={<Globe size={14} />} 
                    label={t.website} 
                    value={t.visit_website || 'Visit Website'} 
                    link={
                      /^https?:\/\//i.test(String(recommendation.website).trim())
                        ? String(recommendation.website).trim()
                        : `https://${String(recommendation.website).trim()}`
                    }
                  />
                )}
                {recommendation.phone && getConciergePhone(recommendation, activeCountryId) && (
                  <DetailStatSmall 
                    icon={<Phone size={14} />} 
                    label={`${t.phone || 'Phone'} (VIP)`} 
                    value={getConciergePhone(recommendation, activeCountryId)} 
                    link={`tel:${getConciergePhone(recommendation, activeCountryId).replace(/\s+/g, '').replace('+3810', '+381')}`}
                  />
                )}
              </div>

              {/* Walkability Info Box inside Transit Accordion */}
              {(() => {
                const walkInfo = getRecommendationWalkability(recommendation, language);
                return (
                  <div className="bg-white border border-[#E5E3DB] rounded-3xl p-4 flex gap-3.5 items-start shadow-[0_2px_8px_rgba(35,37,30,0.03)]">
                    <div className="w-9 h-9 rounded-xl bg-accent-teal/10 text-accent-teal flex items-center justify-center shrink-0 font-sans text-base">
                      🚶‍♂️
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[10px] uppercase tracking-wider text-[#8C8A7D] font-extrabold block">{language === 'sr' ? 'PODACI O PEŠAČENJU' : 'WALKABILITY & TERRAIN'}</span>
                      <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-brand-charcoal font-bold leading-none">
                        <span>{walkInfo.walkingTime}</span>
                        <span className="text-[#DDDCCF]">•</span>
                        <span className="italic">{walkInfo.terrain}</span>
                        <span className="text-[#DDDCCF]">•</span>
                        <span className="text-accent-red font-semibold">{walkInfo.elevation}</span>
                      </div>
                      <p className="text-[11.5px] text-[#5C5A4D] font-medium leading-tight pt-0.5">
                        {language === 'sr' ? 'Prohodnost pešaka:' : 'Pedestrian zone friendliness:'} <span className="font-bold text-[#155e5b]">{walkInfo.friendliness}</span>
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Driver Direct Flashcard button inside Transit Accordion */}
              <button
                onClick={() => {
                  triggerHaptic(60);
                  setShowDriverCard(true);
                }}
                className="w-full flex items-center justify-between p-4 bg-brand-charcoal hover:bg-brand-charcoal/90 text-white rounded-3xl transition-all shadow-xs active:scale-99 select-none group border border-brand-charcoal/30 min-h-[52px]"
                id="show-taxi-address-card-accordion"
              >
                <div className="flex items-center gap-3">
                  <span className="text-base">🚖</span>
                  <div className="text-left">
                    <span className="block text-[12px] font-black uppercase tracking-widest leading-none mb-0.5">
                      {language === 'sr' ? 'TAKSI KARTA VOZAČA' : language === 'zh' ? '出租车向导司机卡片' : 'CAB DRIVER CARD'}
                    </span>
                    <span className="text-[9px] text-white/50 block tracking-normal font-sans">
                      {language === 'sr' ? 'Prikažite direktno taksisti' : 'Hand screen directly to taxi driver'}
                    </span>
                  </div>
                </div>
                <span className="text-[9px] font-mono tracking-widest uppercase bg-white/10 group-hover:bg-white/20 py-1.5 px-3 rounded-xl border border-white/5">
                  {language === 'sr' ? 'OTVORI' : language === 'zh' ? '展示' : 'OPEN'}
                </span>
              </button>

              <React.Suspense fallback={<div className="h-24 bg-brand-charcoal/5 rounded-2xl animate-pulse" />}>
                <LocalTransitCard
                  recommendation={recommendation}
                  language={language}
                  countryId={activeCountryId}
                  journeyOrigin={
                    journeyOrigin && journeyOrigin.countryId === activeCountryId
                      ? journeyOrigin
                      : null
                  }
                />
              </React.Suspense>
            </div>
          </AccordionSection>

          {/* 2. PREPARATION & ETIQUETTE ACCORDION */}
          <AccordionSection
            id="preparation"
            icon="🍷"
            title={detailT.prep_title}
            preview={(() => {
              const cat = (recommendation.category || '').toLowerCase();
              if (cat.includes('gastronomy') || cat.includes('clubbing')) {
                return language === 'sr' 
                  ? "Bonton oblačenja (Smart Casual) • 10% napojnice" 
                  : language === 'zh'
                  ? "着装要求 (时尚休闲) • 标准10%小费"
                  : "Dress code (Smart Casual) • 10% standard gratuity";
              } else if (cat.includes('history') || cat.includes('culture')) {
                return language === 'sr' 
                  ? "Pristojna/manastirska odeća • Tišina se poštuje" 
                  : language === 'zh'
                  ? "庄重/修道院着装 • 保持安静与尊重"
                  : "Sanctuary modest attire • Quiet respect required";
              } else if (cat.includes('wellbeing') || cat.includes('nature')) {
                return language === 'sr' 
                  ? "Udobna sportska odeća • Kupaći kostim za spa" 
                  : language === 'zh'
                  ? "舒适运动衣物 • 准备室内泳装"
                  : "Comfort apparel • Prepare indoor swimwear";
              } else {
                return language === 'sr' 
                  ? "Zaokružite manji račun • Naučite Dobar dan i Hvala" 
                  : language === 'zh'
                  ? "小额账单四舍五入 • 学习简单塞语"
                  : "Round up small checks • Learn Dobar Dan & Hvala";
              }
            })()}
            isOpen={activeAccordion === 'preparation'}
            onToggle={() => setActiveAccordion(activeAccordion === 'preparation' ? null : 'preparation')}
          >
            <div className="space-y-4 py-1.5">
              <React.Suspense fallback={<div className="h-20 bg-brand-charcoal/5 rounded-xl animate-pulse" />}>
                <PrepEtiquetteGuide
                  recommendation={recommendation}
                  language={language}
                  countryId={activeCountryId}
                />
              </React.Suspense>
            </div>
          </AccordionSection>

          {/* 3. LOCAL INSIGHTS ACCORDION */}
          <AccordionSection
            id="anti_advice"
            icon="💡"
            title={detailT.anti_advice_title}
            preview={
              language === 'sr' 
                ? "Preispitajte uobičajene zablude i otkrijte kustoske savete" 
                : language === 'zh'
                ? "打破游客偏见与固化设想，看真实行家分析"
                : "Challenge common tourist assumptions with expert local insights"
            }
            isOpen={activeAccordion === 'anti_advice'}
            onToggle={() => setActiveAccordion(activeAccordion === 'anti_advice' ? null : 'anti_advice')}
          >
            <div className="py-1">
              <React.Suspense fallback={<div className="h-20 bg-brand-charcoal/5 rounded-xl animate-pulse" />}>
                <AntiAdviceSection
                  recommendation={recommendation}
                  language={language}
                />
              </React.Suspense>
            </div>
          </AccordionSection>

          {/* 4. NEARBY DISCOVERIES ACCORDION */}
          {nearbyCompanions.length > 0 && (
            <AccordionSection
              id="companions"
              icon="🧭"
              title={detailT.companions_title}
              preview={
                language === 'sr' 
                  ? `Preporučeni saputnici u krugu od ${(nearbyCompanions[0]?.distance || 0).toFixed(1)} km` 
                  : language === 'zh' 
                  ? `方圆 ${(nearbyCompanions[0]?.distance || 0).toFixed(1)} 公里内的文化探索伴侣` 
                  : `Curated companions within ${(nearbyCompanions[0]?.distance || 0).toFixed(1)} km`
              }
              isOpen={activeAccordion === 'companions'}
              onToggle={() => setActiveAccordion(activeAccordion === 'companions' ? null : 'companions')}
            >
              <div className="space-y-4 py-1.5">
                <div className="grid grid-cols-1 gap-3">
                  {nearbyCompanions.map((comp: any) => {
                    const compTitle = getLocalizedValue(comp, 'title', language);
                    const compDesc = getLocalizedValue(comp, 'shortDescription', language);
                    return (
                      <div 
                        key={comp.id}
                        onClick={() => {
                          triggerHaptic(15);
                          onSelectRec(comp);
                        }}
                        className="p-4 bg-white border border-[#E5E3DB] hover:border-[#800020]/30 rounded-3xl transition-all cursor-pointer flex justify-between items-center group shadow-[0_2px_8px_rgba(35,37,30,0.03)] active:scale-99"
                      >
                        <div className="space-y-1 pr-4">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono tracking-wider font-extrabold uppercase bg-accent-teal/10 text-accent-teal px-2 py-0.5 rounded-md leading-none">
                              {comp.transitMode === 'walking' ? '🚶‍♂️ Walk' : '🚗 Drive'} • {comp.transitMins}m
                            </span>
                          </div>
                          <h4 className="text-[13.5px] font-serif font-black text-brand-charcoal group-hover:text-accent-red transition-colors leading-tight">
                            {compTitle}
                          </h4>
                          <p className="text-[11px] text-[#6C6A5D] leading-relaxed font-medium line-clamp-2">
                            {compDesc}
                          </p>
                        </div>
                        <ChevronRight size={16} className="text-brand-charcoal/30 group-hover:text-accent-red transition-all" />
                      </div>
                    );
                  })}
                </div>
              </div>
            </AccordionSection>
          )}

          {/* Contextual Private Opening hairline notice (only when a live privilege links to this recommendation) */}
          {(() => {
            const matchedPriv = Array.isArray(publicPrivileges)
              ? publicPrivileges.find(
                  (p: PublicPartnerPrivilege) =>
                    (p.recommendation_id && recommendation?.dbId && p.recommendation_id === recommendation.dbId) ||
                    (p.recommendation_source_id && String(p.recommendation_source_id) === String(recommendation?.id))
                )
              : null;
            if (!matchedPriv || !onOpenPrivatePrivileges) return null;
            return (
              <button
                type="button"
                data-testid="details-private-opening-strip"
                onClick={onOpenPrivatePrivileges}
                className="w-full rounded-[14px] border border-[#800020]/30 bg-[#FAF9F5] hover:bg-[#F3EFE6] px-4 py-3 flex items-center justify-between gap-3 text-left min-h-[48px] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[11.5px] font-sans font-semibold text-[#800020]">
                    {language === 'sr' ? 'Privatna ponuda' : 'Private Opening'} · {matchedPriv.spots_remaining}{' '}
                    {language === 'sr' ? 'slobodno' : 'left'} · {formatPrivilegeTimeRemaining(matchedPriv.expires_at)}
                  </div>
                  <div className="text-[13.5px] font-serif font-bold text-[#1D1F19] truncate mt-0.5">
                    {matchedPriv.headline}
                    {matchedPriv.indicative_rate ? ` — ${matchedPriv.indicative_rate}` : ''}
                  </div>
                </div>
                <ChevronRight size={17} className="text-[#800020] shrink-0" aria-hidden="true" />
              </button>
            );
          })()}

          {/* 4A. BIDIRECTIONAL MADE IN SERBIA / MONTENEGRO / CROATIA / HUNGARY REGIONAL PRODUCERS LINK (TWO-TIER SAFE CROSS-REFERENCE) */}
          {(activeCountryId === 'serbia' || activeCountryId === 'montenegro' || activeCountryId === 'croatia' || activeCountryId === 'hungary') && (() => {
            const crosslinkProducers =
              activeCountryId === 'montenegro'
                ? (Array.isArray(madeInSerbiaProducers) && madeInSerbiaProducers.length > 0
                    ? madeInSerbiaProducers
                    : DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS)
                : activeCountryId === 'croatia'
                  ? (Array.isArray(madeInSerbiaProducers) && madeInSerbiaProducers.length > 0
                      ? madeInSerbiaProducers
                      : DEFAULT_MADE_IN_CROATIA_PRODUCERS)
                  : activeCountryId === 'hungary'
                    ? (Array.isArray(madeInSerbiaProducers) && madeInSerbiaProducers.length > 0
                        ? madeInSerbiaProducers
                        : DEFAULT_MADE_IN_HUNGARY_PRODUCERS)
                    : (Array.isArray(madeInSerbiaProducers)
                        ? madeInSerbiaProducers
                        : getMadeInSerbiaProducers());
            const crosslink = resolveRecommendationMadeInSerbiaLinks(
              recommendation,
              crosslinkProducers,
              { maxCurated: 2, maxRegional: 1, countryId: activeCountryId }
            );
            if (crosslink.producers.length === 0 || !onOpenMadeInSerbiaProducer) return null;
            const misCopy = getMadeInCountryCopy(language, activeCountryId);
            const headingText =
              crosslink.tier === 'curated'
                ? misCopy.relatedProducersHeading
                : misCopy.regionalTakeHomeHeading;
            const subtitleText =
              crosslink.tier === 'curated'
                ? misCopy.relatedProducersSubtitle
                : misCopy.regionalTakeHomeSubtitle;
            return (
              <div
                data-testid="details-linked-made-in-serbia"
                data-crosslink-tier={crosslink.tier}
                className="rounded-[18px] bg-[#FAF9F5] border border-[#E2DDD2] px-4 py-3.5 space-y-2.5"
              >
                <div className="space-y-0.5">
                  <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.08em] text-[#800020]">
                    {headingText}
                  </p>
                  <p className="font-sans text-[13px] text-[#5B584E]">
                    {subtitleText}
                  </p>
                </div>
                <div className="divide-y divide-[#EAE5DC]">
                  {crosslink.producers.map((producer) => {
                    const pLoc = getLocalizedProducerFields(producer, language);
                    return (
                      <button
                        key={producer.id}
                        type="button"
                        data-testid={`details-open-producer-${producer.id}`}
                        onClick={() => {
                          triggerHaptic(10);
                          onOpenMadeInSerbiaProducer(producer.id);
                        }}
                        className="w-full min-h-[48px] py-2 flex items-center justify-between gap-3 text-left group cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="font-serif text-[17px] font-bold text-[#2D3025] group-hover:text-[#800020] transition-colors truncate">
                            {pLoc.productName}
                          </p>
                          <p className="font-sans text-[13px] text-[#5B584E] truncate">
                            {misCopy.madeInLabel} {pLoc.originPlace} · {pLoc.originRegionLabel}
                          </p>
                        </div>
                        <ChevronRight size={16} className="shrink-0 text-[#800020]" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* 4B. EXPLORE NEARBY TRAILS (YETTEL GREEN TRAILS PILOT INTEGRATION) */}
          {nearbyTrailsForRec && nearbyTrailsForRec.length > 0 && (
            <AccordionSection
              id="nearby_trails"
              icon="🥾"
              title={
                language === 'sr'
                  ? 'OBILAZAK OKOLNIH STAZA'
                  : language === 'de'
                  ? 'WANDERWEGE IN DER NÄHE'
                  : language === 'es'
                  ? 'RUTAS Y SENDEROS CERCANOS'
                  : language === 'ru'
                  ? 'БЛИЖАЙШИЕ МАРШРУТЫ'
                  : language === 'zh'
                  ? '探索周边步道'
                  : 'EXPLORE NEARBY TRAILS'
              }
              preview={
                language === 'sr'
                  ? `${nearbyTrailsForRec.length} verifikovana staza sa mapom rute`
                  : language === 'de'
                  ? `${nearbyTrailsForRec.length} verifizierter Pfad mit Routenkarte`
                  : language === 'es'
                  ? `${nearbyTrailsForRec.length} sendero verificado con mapa`
                  : language === 'ru'
                  ? `${nearbyTrailsForRec.length} проверенный маршрут с картой`
                  : language === 'zh'
                  ? `${nearbyTrailsForRec.length} 条带路线图的官方认证步道`
                  : `${nearbyTrailsForRec.length} verified outdoor trail with live route map`
              }
              isOpen={activeAccordion === 'nearby_trails'}
              onToggle={() => setActiveAccordion(activeAccordion === 'nearby_trails' ? null : 'nearby_trails')}
            >
              <NearbyTrailsSection
                trails={nearbyTrailsForRec}
                language={language}
                recommendationTitle={getLocalizedValue(recommendation, 'title', language)}
                onInquireGuide={handleTrailGuideInquiry}
                triggerHaptic={triggerHaptic}
              />
            </AccordionSection>
          )}

          {/* 5. LOCAL PRONUNCIATION & CYRILLIC ACCORDION */}
          {CYRILLIC_DICTIONARY[recommendation.id] && (
            <AccordionSection
              id="pronunciation"
              icon="🗣️"
              title={detailT.pronunciation_title}
              preview={`${CYRILLIC_DICTIONARY[recommendation.id].cyrillic} • ${CYRILLIC_DICTIONARY[recommendation.id].phonetic}`}
              isOpen={activeAccordion === 'pronunciation'}
              onToggle={() => setActiveAccordion(activeAccordion === 'pronunciation' ? null : 'pronunciation')}
            >
              <div className="py-2.5 space-y-4">
                <div className="flex gap-4">
                  <div className="flex-1 bg-white border border-[#E5E3DB] rounded-3xl p-4 text-center shadow-[0_2px_8px_rgba(35,37,30,0.03)]">
                    <span className="block text-[10px] uppercase tracking-wider text-[#8C8A7D] font-extrabold mb-1">
                      {language === 'sr' ? 'LOKALNI NAZIV' : 'LOCAL NAME'}
                    </span>
                    <span className="text-xl font-serif font-black text-brand-charcoal">
                      {CYRILLIC_DICTIONARY[recommendation.id].cyrillic}
                    </span>
                  </div>
                  <div className="flex-1 bg-white border border-[#E5E3DB] rounded-3xl p-4 text-center shadow-[0_2px_8px_rgba(35,37,30,0.03)]">
                    <span className="block text-[10px] uppercase tracking-wider text-[#8C8A7D] font-extrabold mb-1">
                      {language === 'sr' ? 'IZGOVOR' : 'PRONUNCIATION'}
                    </span>
                    <span className="text-xl font-sans font-black text-accent-red">
                      {CYRILLIC_DICTIONARY[recommendation.id].phonetic}
                    </span>
                  </div>
                </div>
              </div>
            </AccordionSection>
          )}

          {/* 6. HISTORY / CULTURAL CONTEXT ACCORDION */}
          {(recommendation.category?.toLowerCase() === 'history' || 
            recommendation.category?.toLowerCase() === 'culture' || 
            recommendation.category?.toLowerCase().includes('history') ||
            recommendation.category?.toLowerCase().includes('culture') ||
            recommendation.id === '7' || recommendation.id === '29') && (
            <AccordionSection
              id="history"
              icon="🏛️"
              title={detailT.history_title}
              preview={
                isNonSerbiaDetail
                  ? activeCountryId === 'montenegro'
                    ? meDetailCopy.heritageCardSubtitle
                    : activeCountryId === 'croatia'
                      ? hrDetailCopy.heritageCardSubtitle
                      : activeCountryId === 'hungary'
                        ? huDetailCopy.heritageCardSubtitle
                        : activeCountryId === 'spain'
                          ? esDetailCopy.heritageCardSubtitle
                          : activeCountryId === 'greece'
                            ? grDetailCopy.heritageCardSubtitle
                            : activeCountryId === 'turkey'
                              ? trDetailCopy.heritageCardSubtitle
                              : activeCountryId === 'italy'
                                ? itDetailCopy.heritageCardSubtitle
                                : `Explore the heritage and culture of ${getCountryConfig(activeCountryId).brandTitle.replace(/^IDEMO\s+/i, '')}`
                  : language === 'sr'
                  ? "Saznajte više o istorijskom nasleđu ove beogradske lokacije"
                  : language === 'zh'
                  ? "深入了解此贝尔格莱德地标的丰富历史与人文底蕴"
                  : "Delve into the historic pedigree & Belgrade cultural footprint"
              }
              isOpen={activeAccordion === 'history'}
              onToggle={() => setActiveAccordion(activeAccordion === 'history' ? null : 'history')}
            >
              <div className="p-5 bg-white border border-[#E7E4DB] rounded-2xl shadow-sm space-y-3.5">
                <div className="flex items-center gap-2 pb-1.5 border-b border-[#E7E4DB]/50">
                  <span className="text-xl">📜</span>
                  <span className="text-[11px] uppercase tracking-wider text-[#8C8A7D] font-extrabold">
                    {language === 'sr' ? 'ISTORIJSKI ZAPIS' : language === 'zh' ? '历史档案' : 'HISTORICAL PEDIGREE'}
                  </span>
                </div>
                <div className="font-serif italic text-brand-charcoal text-[13.5px] leading-relaxed space-y-2.5">
                  {(() => {
                    if (isNonSerbiaDetail) {
                      return (
                        <p>
                          {activeCountryId === 'montenegro'
                            ? meDetailCopy.heritageFallbackBody
                            : activeCountryId === 'croatia'
                              ? hrDetailCopy.heritageFallbackBody
                              : activeCountryId === 'hungary'
                                ? huDetailCopy.heritageFallbackBody
                                : activeCountryId === 'spain'
                                  ? esDetailCopy.heritageFallbackBody
                                  : activeCountryId === 'greece'
                                    ? grDetailCopy.heritageFallbackBody
                                    : activeCountryId === 'turkey'
                                      ? trDetailCopy.heritageFallbackBody
                                      : activeCountryId === 'italy'
                                        ? itDetailCopy.heritageFallbackBody
                                        : `${getCountryConfig(activeCountryId).brandTitle.replace(/^IDEMO\s+/i, '')} blends centuries of architectural heritage, craft, and living culinary traditions.`}
                        </p>
                      );
                    }
                    const recId = recommendation.id;
                    if (recId === '7' || recommendation.title?.toLowerCase().includes('tesla')) {
                      return language === 'sr' ? (
                        <p>
                          Nikola Tesla, vizionar i genije srpskog porekla, zaveštao je svetu osnove moderne elektrotehnike. Njegov lični arhiv, koji se čuva u ovom beogradskom muzeju, uvršten je u UNESCO-ov registar „Pamćenje sveta” i svedoči o neizmernom doprinosu čovečanstvu.
                        </p>
                      ) : language === 'zh' ? (
                        <p>
                          尼古拉·特斯拉（Nikola Tesla）是塞尔维亚裔科学远见者和发明巨匠。他在该博物馆内保存的私人珍贵档案，已被列入联合国教科文组织（UNESCO）的《世界记忆名录》，见证了他对全人类做出的永恒贡献。
                        </p>
                      ) : (
                        <p>
                          Nikola Tesla, a scientific visionary of Serbian origin, bequeathed the foundations of modern electricity to the world. His personal archive, preserved in this Belgrade museum, is inscribed in UNESCO's Memory of the World Register, witnessing his immortal contribution to humanity.
                        </p>
                      );
                    } else if (recId === '29' || recommendation.title?.toLowerCase().includes('fortress') || recommendation.title?.toLowerCase().includes('kalemegdan')) {
                      return language === 'sr' ? (
                        <p>
                          Beogradska tvrđava (Kalemegdan) predstavlja istorijsko srce grada, svedočeći o preko dva milenijuma sukoba i ponovnog rađanja. Smeštena na ušću Save u Dunav, ova monumentalna vojna fortifikacija branila je granice carstava i služila kao kulturno čvorište Balkana.
                        </p>
                      ) : language === 'zh' ? (
                        <p>
                          贝尔格莱德城堡（卡莱梅格丹）是这座城市的历史中心，见证了两个多世纪的冲突与重生。坐落于萨瓦河与多瑙河的交汇处，这座宏伟的军事要塞曾捍卫了各大帝国的边境，也是巴尔干半岛极其重要的文化枢纽。
                        </p>
                      ) : (
                        <p>
                          The Belgrade Fortress (Kalemegdan) stands as the historical heart of the capital, bearing witness to over two millennia of clashes and rebirths. Situated at the confluence of the Sava and Danube, this monumental fortification guarded imperial borders and served as the cultural hub of the Balkans.
                        </p>
                      );
                    } else {
                      return language === 'sr' ? (
                        <p>
                          Beograd je jedan od najstarijih kontinuirano naseljenih gradova u Evropi. Njegovo istorijsko nasleđe predstavlja raskošnu mešavinu vizantijskih, habzburških, osmanskih i jugoslovenskih uticaja koji stvaraju jedinstven i neponovljiv duh savremenog Beograda.
                        </p>
                      ) : language === 'zh' ? (
                        <p>
                          贝尔格莱德是欧洲最古老的持续有人居住的城市之一。其历史遗产交织着拜占庭、哈布斯堡、奥斯曼以及南斯拉夫的丰富影响，塑造了现代贝城独特、不屈而迷人的性格魅力。
                        </p>
                      ) : (
                        <p>
                          Belgrade is one of the oldest continuously inhabited cities in Europe. Its historical legacy is a rich tapestry of Byzantine, Habsburg, Ottoman, and Yugoslav influences, shaping the unique, resilient, and charming character of modern Belgrade.
                        </p>
                      );
                    }
                  })()}
                </div>
              </div>
            </AccordionSection>
          )}
        </div>

        {/* IMPROVE THIS PLACE - CEMS ACCURACY FEEDBACK CONTAINER */}
        {onConfirmAccuracy && (
          <div 
            onClick={() => {
              triggerHaptic(5);
              onConfirmAccuracy();
            }}
            className="border border-accent-red/20 hover:border-accent-red/45 bg-accent-red/[0.02] hover:bg-accent-red/[0.04] p-4.5 rounded-[22px] transition-all duration-300 cursor-pointer text-left select-none group flex items-center justify-between gap-4 mt-2"
          >
            <div className="space-y-1">
              <h4 className="text-[12.5px] font-sans font-black uppercase tracking-wider text-accent-red group-hover:text-accent-red/90 transition-colors">
                {language === 'sr' ? 'Poboljšajte ovo mesto' : language === 'zh' ? '改进此地点' : 'Improve this place'}
              </h4>
              <p className="text-[10.5px] leading-relaxed text-brand-charcoal/65 font-medium">
                {language === 'sr' 
                  ? 'Zastarelo, nejasno, zatvoreno ili vredno dodavanja? Javi nam.' 
                  : language === 'zh' 
                    ? '信息陈旧、不清晰、已关闭或值得补充？请告诉我们。' 
                    : 'Outdated, unclear, closed, or worth adding? Tell us.'}
              </p>
            </div>
            <span className="text-accent-red/40 group-hover:text-accent-red/80 transition-colors shrink-0 text-[18px]">
              ✎
            </span>
          </div>
        )}

        {/* LIGHTWEIGHT FEATURED PARTNER MODAL/INFORMATION SHEET */}
        <AnimatePresence>
          {showPartnerModal && (
            <React.Fragment key="featured-partner-modal">
              {/* Backdrop */}
              <motion.div 
                className="fixed inset-0 bg-black/50 backdrop-blur-md z-[600]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowPartnerModal(false)}
              />
              {/* Content Card */}
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="fixed inset-x-6 top-1/3 max-w-[360px] mx-auto bg-brand-bg rounded-[32px] border border-border-main p-6 z-[610] shadow-2xl space-y-4 text-center"
              >
                <div className="w-12 h-12 rounded-full bg-accent-teal/10 flex items-center justify-center mx-auto text-accent-teal font-black text-lg">
                  ★
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-serif text-lg font-bold text-brand-charcoal">
                    {language === 'sr' ? 'Istaknuto partnersko iskustvo' : 'Featured Partner Experience'}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#3A3D32] text-left">
                    {language === 'sr' 
                      ? 'Ovo iskustvo je preporuka našeg istaknutog partnera. Status partnera utiče na vidljivost unutar aplikacije, ali ne garantuje uređivačko uključenje. Ova preporuka ostaje predmet IDEMO kustos-standarda.'
                      : 'This experience is a Featured Partner recommendation. Partner status influences visibility within the app but does not guarantee editorial inclusion. This recommendation remains subject to IDEMO’s curation standards.'}
                  </p>
                </div>
                <button
                  onClick={() => setShowPartnerModal(false)}
                  className="w-full h-10 rounded-xl bg-brand-charcoal text-white font-bold text-[10px] uppercase tracking-widest active:scale-95 transition-all cursor-pointer"
                >
                  {language === 'sr' ? 'U redu' : 'Acknowledged'}
                </button>
              </motion.div>
            </React.Fragment>
          )}
        </AnimatePresence>

        {/* Legacy simulated Concierge modal removed — all Details Concierge actions invoke the unified real server-backed PlanCard sheet. */}

        {/* FULL HD CONTRAST DRIVER COMMUNICATION OVERLAY CARD (Taxi Card Mode) */}
        <AnimatePresence>
          {showDriverCard && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/90 z-[300] flex items-center justify-center p-6 backdrop-blur-md"
            >
              <motion.div
                initial={{ scale: 0.92, y: 40 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.92, y: 40 }}
                className="bg-white border-4 border-brand-charcoal text-brand-charcoal w-full max-w-md rounded-[32px] p-6.5 space-y-6 shadow-2xl relative overflow-hidden"
              >
                {/* Close Button */}
                <button
                  onClick={() => {
                    triggerHaptic(6);
                    setShowDriverCard(false);
                  }}
                  className="absolute top-4 right-4 w-10 h-10 rounded-full bg-brand-pearl hover:bg-[#EDE9DE] text-brand-charcoal flex items-center justify-center border border-[#DDDCCF] active:scale-90 transition-all font-black cursor-pointer min-h-[40px]"
                  id="close-driver-card"
                >
                  <X size={20} />
                </button>

                {/* Taxi Icon Header */}
                <div className="flex items-center gap-3.5 border-b border-brand-charcoal/15 pb-4">
                  <span className="text-3.5xl">🚖</span>
                  <div>
                    <h4 className="text-[11.5px] uppercase tracking-[0.3em] font-black text-[#5C5A4D]">
                      {language === 'sr' ? 'TAKSI KARTICA VOZAČA' : language === 'zh' ? '出租车地址名片' : 'CAB DRIVER ADDRESS CARD'}
                    </h4>
                    <p className="text-[13px] text-brand-charcoal/60 font-mono">IDEMO Premium Digital Concierge</p>
                  </div>
                </div>

                {/* Local Command Phrase */}
                <div className="p-4 bg-brand-pearl border border-[#DDDCCF] rounded-2xl">
                  <p className="text-[11.5px] uppercase tracking-widest text-[#8C8A7D] font-mono leading-none mb-2">
                    {language === 'sr' ? 'Prikažite vozaču' : language === 'zh' ? '请直接出示给司机看' : 'Hand device to driver'}
                  </p>
                  <p className="text-xl font-serif leading-relaxed text-brand-charcoal font-bold italic">
                    “Molim Vas, odvezite me do ove lokacije:”
                  </p>
                </div>

                {/* Destination Details */}
                <div className="space-y-4 pt-1">
                  <div className="space-y-1">
                    <span className="text-[11px] uppercase tracking-wider text-[#8C8A7D] font-extrabold font-mono block">
                      {language === 'sr' ? 'LOKACIJA (NAZIV):' : language === 'zh' ? '目的地 (名称):' : 'DESTINATION (NAME):'}
                    </span>
                    <p className="text-[25px] font-serif font-black tracking-tight text-brand-charcoal leading-tight">
                      {getLocalizedValue(recommendation, 'title', 'sr') || recommendation.title}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] uppercase tracking-wider text-[#8C8A7D] font-extrabold font-mono block">
                      {language === 'sr' ? 'PRECIZNA ADRESA:' : language === 'zh' ? '精准地址:' : 'PRECISE ADDRESS:'}
                    </span>
                    <p className="text-[19px] font-semibold leading-relaxed text-[#1a1c13]">
                      {getLocalizedValue(recommendation, 'location', 'sr') || recommendation.location}
                    </p>
                  </div>

                  {(() => {
                    const isCalibrated = recommendation.coordinates && typeof recommendation.coordinates.lat === 'number' && typeof recommendation.coordinates.lng === 'number' && recommendation.coordinates.lat !== 0 && recommendation.coordinates.lng !== 0 && !(recommendation.id && recommendation.id.toString().startsWith('draft-'));
                    if (!isCalibrated) return null;
                    return (
                      <div className="space-y-1">
                        <span className="text-[11px] uppercase tracking-wider text-[#8C8A7D] font-extrabold font-mono block">
                          {language === 'sr' ? 'SATELITSKE KOORDINATE (GPS):' : language === 'zh' ? '卫星卫星导航坐标 (GPS):' : 'SATELLITE COORDINATES (GPS):'}
                        </span>
                        <p className="font-mono text-xs font-bold text-accent-red tracking-wide uppercase bg-accent-red/5 border border-accent-red/15 inline-block px-2.5 py-1 rounded-md">
                          {recommendation.coordinates.lat}° N, {recommendation.coordinates.lng}° E
                        </p>
                      </div>
                    );
                  })()}
                </div>

                {/* Copy Action Grid */}
                <div className="pt-2">
                  <button
                    onClick={() => {
                      const isCalibrated = recommendation.coordinates && typeof recommendation.coordinates.lat === 'number' && typeof recommendation.coordinates.lng === 'number' && recommendation.coordinates.lat !== 0 && recommendation.coordinates.lng !== 0 && !(recommendation.id && recommendation.id.toString().startsWith('draft-'));
                      const srTitle = getLocalizedValue(recommendation, 'title', 'sr') || recommendation.title;
                      const srAddr = getLocalizedValue(recommendation, 'location', 'sr') || recommendation.location;
                      const gps = (recommendation.coordinates && isCalibrated) ? `${recommendation.coordinates.lat}, ${recommendation.coordinates.lng}` : 'TBD';
                      const textToCopy = `Molim Vas, odvezite me do ove lokacije:\nNaziv: ${srTitle}\nAdresa: ${srAddr}\nGPS: ${gps}\nHvala!`;
                      navigator.clipboard.writeText(textToCopy);
                      setTaxiCopied(true);
                      triggerHaptic(50);
                      setTimeout(() => setTaxiCopied(false), 2000);
                    }}
                    className="w-full flex items-center justify-center gap-2 p-4 bg-brand-charcoal hover:bg-brand-charcoal/90 text-white rounded-2xl font-black text-xs uppercase tracking-widest min-h-[50px] transition-all shadow-md active:scale-98 cursor-pointer"
                  >
                    {taxiCopied ? (
                      <>
                        <Check size={14} className="text-emerald-400 animate-pulse" />
                        <span>{language === 'sr' ? 'KOPIRANO U PRIVREMENU MEMORIJU!' : language === 'zh' ? '名片内容已复制！' : 'COPIED TO CLIPBOARD!'}</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} />
                        <span>{language === 'sr' ? 'KOPIRAJ UPUTSTVA ZA TAKSI' : language === 'zh' ? '复制完整地址口令' : 'COPY CAB DIRECTIVE'}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="text-center text-[10.5px] text-[#8C8A7D] font-medium leading-snug">
                  {language === 'sr' ? 'Ova kartica je dizajnirana sa namerom da se telefon direktno preda vozaču u ruke, radi lakše koordinacije.' :
                   language === 'zh' ? '本名片专为解决语言障碍而设计，支持高对比度离线出示。' :
                   'This card is highly optimized for late-night illumination and direct delivery into a host taxi driver’s hands.'}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* PERSISTENT LIGHTWEIGHT STICKY BOTTOM ACTION BAR */}
        <AnimatePresence>
          {scrolledPast && (
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="fixed bottom-[88px] left-4 right-4 p-3 bg-[#FAF9F5]/95 backdrop-blur-md border border-border-main z-[50] max-w-[388px] mx-auto shadow-[0_8px_32px_rgba(35,37,30,0.08)] rounded-2xl flex items-center justify-center"
            >
              <DetailsCTA
                language={language}
                recommendation={recommendation}
                isAdding={isAdding}
                onAdd={handleAdd}
                onHelp={() => {
                  triggerHaptic(6);
                  setShowSavePlanHelp(true);
                }}
                helpAriaLabel={t.details_save_plan_help_aria || 'How Save to My Event Planner works'}
                detailT={detailT}
                idPrefix="sticky-bar"
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Step-by-Step Guide Modal for Save to My Event Planner */}
        {typeof document !== 'undefined' && createPortal(
          <AnimatePresence>
            {showSavePlanHelp && (
              <div
                className="fixed inset-0 bg-black/55 backdrop-blur-xs z-[230] flex items-end sm:items-center justify-center p-0 sm:p-4"
                role="dialog"
                aria-modal="true"
                aria-labelledby="details-save-plan-help-title"
                data-testid="details-save-plan-help-modal"
                onClick={() => setShowSavePlanHelp(false)}
              >
                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 24 }}
                  transition={{ duration: 0.18 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[420px] max-h-[85vh] overflow-y-auto bg-[#FAF9F5] border-t sm:border border-[#D8D3C7] rounded-t-[24px] sm:rounded-[24px] p-5 pb-7 shadow-2xl space-y-4 text-left"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-[#E3DED3] pb-3">
                    <div className="space-y-1">
                      <span className="block text-[11px] font-sans font-semibold uppercase tracking-[0.12em] text-[#800020]">
                        {t.planner_help_eyebrow || 'Step-by-step guide'}
                      </span>
                      <h3
                        id="details-save-plan-help-title"
                        className="font-serif text-[23px] leading-tight font-bold text-[#1D1F19]"
                      >
                        {t.details_save_plan_help_title || 'Save to My Event Planner'}
                      </h3>
                      <p className="text-[13.5px] font-sans text-[#5A584F] leading-snug">
                        {isNonSerbiaDetail
                          ? activeCountryId === 'montenegro'
                            ? meDetailCopy.savePlanHelpSubtitle
                            : activeCountryId === 'croatia'
                              ? hrDetailCopy.savePlanHelpSubtitle
                              : activeCountryId === 'hungary'
                                ? huDetailCopy.savePlanHelpSubtitle
                                : activeCountryId === 'spain'
                                  ? esDetailCopy.savePlanHelpSubtitle
                                  : activeCountryId === 'greece'
                                    ? grDetailCopy.savePlanHelpSubtitle
                                    : activeCountryId === 'turkey'
                                      ? trDetailCopy.savePlanHelpSubtitle
                                      : activeCountryId === 'italy'
                                        ? itDetailCopy.savePlanHelpSubtitle
                                        : `Collect places you love, schedule dates, and build your personal ${getCountryConfig(activeCountryId).brandTitle.replace(/^IDEMO\s+/i, '')} itinerary.`
                          : (t.details_save_plan_help_subtitle || 'Collect places you love, schedule dates, and build your personal Serbia itinerary.')}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="details-save-plan-help-close-x"
                      onClick={() => setShowSavePlanHelp(false)}
                      aria-label={t.done_label || 'Close'}
                      className="min-w-[44px] min-h-[44px] -mt-1.5 -mr-2 rounded-full flex items-center justify-center text-[#1D1F19] hover:bg-black/5 cursor-pointer shrink-0"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <ol className="space-y-2.5">
                    {[
                      {
                        title: t.details_save_plan_help_step_1_title || 'Tap Save to My Event Planner',
                        body: t.details_save_plan_help_step_1_body || 'Adds this place to your personal Planner immediately and shows a confirmation bar with quick links to View Planner or Undo.'
                      },
                      {
                        title: t.details_save_plan_help_step_2_title || 'Set or edit your visit date',
                        body: t.details_save_plan_help_step_2_body || 'Open the Planner tab below and tap Set date or Edit date on the card to choose the day you want to visit.'
                      },
                      {
                        title: t.details_save_plan_help_step_3_title || 'Add to calendar or request a guide',
                        body: t.details_save_plan_help_step_3_body || 'From the saved card in Planner, you can add that single stop to your phone calendar or request a local guide.'
                      },
                      {
                        title: t.details_save_plan_help_step_4_title || 'Review, approve & export',
                        body: t.details_save_plan_help_step_4_body || 'When your list is ready, tap Review itinerary and Approve itinerary to unlock full iOS/Android Calendar sync and PDF sharing.'
                      }
                    ].map((step, idx) => (
                      <li
                        key={idx}
                        className="p-3.5 rounded-[12px] bg-white border border-[#E3DED3] flex items-start gap-3"
                      >
                        <span
                          aria-hidden="true"
                          className="w-6 h-6 rounded-full bg-[#800020] text-white text-[12px] font-sans font-bold flex items-center justify-center shrink-0 mt-0.5"
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-[14px] font-sans font-semibold text-[#1D1F19] leading-snug">
                            {step.title}
                          </p>
                          <p className="text-[13px] font-sans text-[#4A4942] leading-relaxed">
                            {step.body}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>

                  <div className="rounded-[12px] bg-[#F2EFE7] border border-[#E3DED3] px-3.5 py-2.5">
                    <p className="text-[12.5px] font-sans text-[#4A4942] leading-relaxed">
                      {t.details_save_plan_help_tip || 'Tip: Everything is saved privately on your device—you can add, edit dates, or remove places anytime.'}
                    </p>
                  </div>

                  <div className="pt-0.5">
                    <button
                      type="button"
                      data-testid="details-save-plan-help-got-it"
                      onClick={() => {
                        triggerHaptic(6);
                        setShowSavePlanHelp(false);
                      }}
                      className="w-full min-h-[48px] px-4 rounded-[12px] bg-[#800020] hover:bg-[#660019] text-white font-sans font-semibold text-[15px] cursor-pointer transition-colors"
                    >
                      {t.planner_help_got_it || 'Got it'}
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}

        <AnimatePresence>
          {showSaveToast && (
            <motion.div 
              initial={{ opacity: 0, y: 50, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 50, scale: 0.95 }}
              className="fixed bottom-28 left-1/2 -translate-x-1/2 bg-[#2D3025] text-[#FAF9F5] px-5 py-3.5 rounded-2xl shadow-xl z-[200] flex flex-col xs:flex-row items-center gap-4 text-[12.5px] font-bold select-none border border-brand-charcoal/30 w-[90%] max-w-[380px] justify-between"
            >
              <span>{language === 'sr' ? 'Sačuvano u planer' : language === 'zh' ? '已保存到活动计划器' : 'Saved to My Event Planner'}</span>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => {
                    triggerHaptic(5);
                    onNavigate('plan');
                  }}
                  className="text-amber-400 hover:underline uppercase text-[10px] tracking-wider font-black cursor-pointer"
                >
                  {language === 'sr' ? 'Planer' : language === 'zh' ? '查看计划器' : 'View Planner'}
                </button>
                <span className="text-white/20">|</span>
                <button 
                  onClick={() => {
                    triggerHaptic(5);
                    onRemove();
                    setShowSaveToast(false);
                  }}
                  className="text-accent-red hover:underline uppercase text-[10px] tracking-wider font-black cursor-pointer"
                >
                  {language === 'sr' ? 'Poništi' : language === 'zh' ? '撤销' : 'Undo'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function PlanScreen({ selectedCountryId = 'serbia', scheduledItems, likedIds, onToggleLike, onSelectRec, onUpdateDate, onRemove, language, setLanguage, onEmblemTap, onExplore, currentArchetype, sortedMonths, onAddBundle, onAddBundleWithOrigin, lowSignalMode, allRecommendations, budget, time, days, timeOfDay, selectedCats = [], orbitX, orbitY, hasAppliedMoodOrbit = false, currentWeather = 'Sunny', openQuickPlansSignal = 0, recoveryAnchor = null, onClearRecoveryAnchor, onApplyMoodOrbit, onOpenMadeInSerbiaProducer, onOpenIntroCards, personalRequestsEnabled = false, onOpenPersonalRequest, personalRequestRevision = 0, visitorPrivateEscapeInquiries = [], onOpenPrivateEscapeInquiry, initialPlanTab = 'itinerary', initialPlanTabNonce = 0, triggerHaptic: propHaptic }: any) {
  const activeCountryId: CountryId =
    (selectedCountryId ? findCountryConfigStrict(selectedCountryId)?.id || selectedCountryId : 'serbia');
  const isNonSerbiaPlan = activeCountryId !== 'serbia';
  const mePlanCopy = MONTENEGRO_UI_COPY[language] || MONTENEGRO_UI_COPY.en;
  const hrPlanCopy = CROATIA_UI_COPY[language] || CROATIA_UI_COPY.en;
  const huPlanCopy = HUNGARY_UI_COPY[language] || HUNGARY_UI_COPY.en;
  const esPlanCopy = SPAIN_UI_COPY[language] || SPAIN_UI_COPY.en;
  const grPlanCopy = GREECE_UI_COPY[language] || GREECE_UI_COPY.en;
  const trPlanCopy = TURKEY_UI_COPY[language] || TURKEY_UI_COPY.en;
  const itPlanCopy = ITALY_UI_COPY[language] || ITALY_UI_COPY.en;
  const triggerHaptic = (pattern: number | number[] = 10) => {
    try {
      if (typeof propHaptic === 'function') propHaptic(pattern);
      else defaultHaptic(pattern);
    } catch (e) {}
  };
  const t = TRANSLATIONS[language] || TRANSLATIONS['en'];
  const dynamicStyle = React.useMemo(() => {
    return getDynamicStyle(language, selectedCats, days, budget, time);
  }, [language, selectedCats, days, budget, time]);
  const [plannerTab, setPlannerTab] = React.useState<'itinerary' | 'saved'>(initialPlanTab || 'itinerary');
  React.useEffect(() => {
    if (initialPlanTabNonce > 0 && (initialPlanTab === 'saved' || initialPlanTab === 'itinerary')) {
      setPlannerTab(initialPlanTab);
    }
  }, [initialPlanTab, initialPlanTabNonce]);
  const [showLivePreview, setShowLivePreview] = React.useState(false);
  const [showReviewModal, setShowReviewModal] = React.useState(false);
  const [exportHelpTopic, setExportHelpTopic] = React.useState<'sync' | 'pdf' | null>(null);
  const [moodOrbitModalOpen, setMoodOrbitModalOpen] = React.useState(false);
  const [copiedToast, setCopiedToast] = React.useState(false);
  const [calendarToast, setCalendarToast] = React.useState<{ type: 'success' | 'error' | 'warning', message: string } | null>(null);
  const [pendingTailorDraft, setPendingTailorDraft] = React.useState<{
    requestId: string;
    primaryRecId: string;
    pickupPlace: string;
    transportMode: 'partner_pickup' | 'own_car';
    notes: string;
  } | null>(null);

  const scheduledItemIds = React.useMemo(
    () => new Set<string>((scheduledItems || []).map((it: any) => String(it.id).trim())),
    [scheduledItems]
  );

  const resolvedLegsByItemId = React.useMemo(
    () => resolveConsecutiveJourneyLegs((scheduledItems || []) as ScheduledJourneyItem[], activeCountryId, language),
    [scheduledItems, activeCountryId, language]
  );

  // Country-scoped saved experiences reusing existing likedIds + userFacingRecommendations (zero duplicate storage)
  const savedCountryRecs = React.useMemo(() => {
    if (!likedIds || typeof likedIds.has !== 'function' || likedIds.size === 0) return [];
    return (allRecommendations || []).filter((r: any) =>
      likedIds.has(String(r.id).trim())
    );
  }, [allRecommendations, likedIds]);

  const plannerCountryIso = countryIdToIsoCode(activeCountryId);
  const hasStoredPersonalRequests = React.useMemo(
    () => getStoredVisitorPersonalRequestsForCountry(plannerCountryIso).length > 0,
    [plannerCountryIso, personalRequestRevision]
  );

  const handleSaveTimeBoxedPlan = React.useCallback((plan: CuratedTimeBoxedPlan): boolean => {
    triggerHaptic(12);
    const ids = plan.stops.map((s) => String(s.id).trim());
    if (typeof onAddBundle !== 'function') return false;
    try {
      const result =
        plan.persistedOriginMeta && typeof onAddBundleWithOrigin === 'function'
          ? onAddBundleWithOrigin(
              ids,
              getDestinationTodayIso(activeCountryId),
              plan.persistedOriginMeta
            )
          : onAddBundle(ids, getDestinationTodayIso(activeCountryId));
      return result !== false;
    } catch {
      return false;
    }
  }, [onAddBundle, onAddBundleWithOrigin, activeCountryId]);

  const handleViewInPlanner = React.useCallback((plan: CuratedTimeBoxedPlan) => {
    triggerHaptic(8);
    const primaryId = plan.stops[0] ? String(plan.stops[0].id).trim() : '';
    const targetEl =
      (primaryId && document.getElementById(`planner-item-${primaryId}`)) ||
      document.getElementById('planner-itinerary-section');
    targetEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleAskLocalToTailorPlan = React.useCallback((plan: CuratedTimeBoxedPlan) => {
    triggerHaptic(15);
    const ids = plan.stops.map((s) => String(s.id).trim());
    if (plan.persistedOriginMeta && typeof onAddBundleWithOrigin === 'function') {
      onAddBundleWithOrigin(
        ids,
        getDestinationTodayIso(activeCountryId),
        plan.persistedOriginMeta
      );
    } else if (typeof onAddBundle === 'function') {
      onAddBundle(ids, getDestinationTodayIso(activeCountryId));
    }
    setPendingTailorDraft({
      requestId: `tailor_${Date.now()}`,
      primaryRecId: String(plan.tailorDraft.primaryRecId).trim(),
      pickupPlace: plan.tailorDraft.pickupPlace,
      transportMode: plan.tailorDraft.transportMode,
      notes: plan.tailorDraft.notes,
    });
    setTimeout(() => {
      const targetEl = document.getElementById(`planner-item-${plan.tailorDraft.primaryRecId}`);
      targetEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 180);
  }, [onAddBundle, onAddBundleWithOrigin, activeCountryId]);

  React.useEffect(() => {
    if (!exportHelpTopic) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExportHelpTopic(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [exportHelpTopic]);
  const [approvedFingerprint, setApprovedFingerprint] = React.useState<string>(() =>
    readApprovedFingerprintForCountry(safeStorage, activeCountryId)
  );

  React.useEffect(() => {
    setApprovedFingerprint(readApprovedFingerprintForCountry(safeStorage, activeCountryId));
  }, [activeCountryId]);

  const currentItineraryFingerprint = React.useMemo(
    () => computeCountryItineraryFingerprint(activeCountryId, scheduledItems),
    [activeCountryId, scheduledItems]
  );

  const isItineraryApproved = Boolean(
    scheduledItems.length > 0 &&
    currentItineraryFingerprint &&
    approvedFingerprint === currentItineraryFingerprint
  );

  const handleApproveItinerary = () => {
    triggerHaptic(12);
    setApprovedFingerprint(currentItineraryFingerprint);
    writeApprovedFingerprintForCountry(safeStorage, activeCountryId, currentItineraryFingerprint);
    setShowReviewModal(false);
  };

  const handleReturnToDraft = () => {
    triggerHaptic(8);
    setApprovedFingerprint('');
    clearApprovedFingerprintForCountry(safeStorage, activeCountryId);
    setShowReviewModal(false);
  };

  const orbSummaryLine = React.useMemo(() => {
    const safeHours = Math.max(1, Math.round(typeof time === 'number' && Number.isFinite(time) ? time : 24));
    const safeBudget = Math.max(0, Math.round(typeof budget === 'number' && Number.isFinite(budget) ? budget : 100));
    const formattedBudget = formatMoodBudgetDisplay(safeBudget, language);
    if (safeHours >= 24 && safeHours % 24 === 0) {
      const dur = formatMoodDurationLabel(safeHours, language);
      switch (language) {
        case 'sr':
          return `${dur} dostupno · ${formattedBudget} budžet`;
        case 'es':
          return `${dur} disponibles · ${formattedBudget} presupuesto`;
        case 'de':
          return `${dur} verfügbar · ${formattedBudget} Budget`;
        case 'ru':
          return `${dur} доступно · ${formattedBudget} бюджет`;
        case 'hu':
          return `${dur} elérhető · ${formattedBudget} keret`;
        case 'zh':
          return `可用 ${dur} · 预算 ${formattedBudget}`;
        default:
          return `${dur} available · ${formattedBudget} budget`;
      }
    }
    const template = t.planner_orb_available_budget || '{time} h available · €{budget} budget';
    const budgetNumeric = safeBudget >= 1000 ? safeBudget.toLocaleString('en-US') : String(safeBudget);
    return template
      .replace('{time}', String(safeHours))
      .replace('{budget}', budgetNumeric);
  }, [time, budget, language, t.planner_orb_available_budget]);

  const shareBtnLabels: Record<string, string> = {
    en: 'SHARE EVENT PLANNER AS PDF',
    sr: 'PODELI PLANER DOGAĐAJA KAO PDF',
    de: 'EVENT-PLANER ALS PDF TEILEN',
    es: 'COMPARTIR PLANIFICADOR COMO PDF',
    ru: 'ПОДЕЛИТЬСЯ ПЛАНИРОВЩИКОМ КАК PDF',
    zh: '分享活动计划器为 PDF'
  };

  const modalCloseLabels: Record<string, string> = {
    en: 'CLOSE',
    sr: 'ZATVORI',
    de: 'SCHLIESSEN',
    es: 'CERRAR',
    ru: 'ЗАКРЫТЬ',
    zh: '关闭'
  };

  const modalPrintLabels: Record<string, string> = {
    en: 'PRINT / SHARE PDF',
    sr: 'ŠTAMPAJ / PODELI PDF',
    de: 'DRUCKEN / TEILEN',
    es: 'IMPRIMIR / COMPARTIR',
    ru: 'ПЕЧАТЬ / ПОДЕЛИТЬСЯ',
    zh: '打印 / 分享 PDF'
  };

  const modalDownloadLabels: Record<string, string> = {
    en: 'DOWNLOAD PDF',
    sr: 'PREUZMI PDF',
    de: 'PDF HERUNTERLADEN',
    es: 'DESCARGAR PDF',
    ru: 'СКАЧАТЬ PDF',
    zh: '下载 PDF'
  };

  const modalShareLabels: Record<string, string> = {
    en: 'SHARE PLANNER',
    sr: 'PODELI PLANER',
    de: 'PLANER TEILEN',
    es: 'COMPARTIR PLANIFICADOR',
    ru: 'ПОДЕЛИТЬСЯ',
    zh: '分享计划器'
  };

  const shareToastSuccess: Record<string, string> = {
    en: 'Link copied! Send it using your preferred app.',
    sr: 'Link je kopiran! Pošaljite ga koristeći željenu aplikaciju.',
    de: 'Link kopiert! Senden Sie ihn mit Ihrer bevorzugten App.',
    es: '¡Enlace copiado! Envíalo usando tu aplicación preferida.',
    ru: 'Ссылка скопирована! Отправьте её своим близким.',
    zh: '链接已复制！使用您喜爱的应用发送吧。'
  };

  const shareBtnLabel = shareBtnLabels[language] || shareBtnLabels['en'];
  const copyUi = getCopyItineraryUiLabels(language);
  const [copyItineraryFallbackText, setCopyItineraryFallbackText] = React.useState<string | null>(null);
  const copyItineraryTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  const handleCopyItinerary = async () => {
    if (!isItineraryApproved || scheduledItems.length === 0) return;
    triggerHaptic(10);
    const formattedText = formatCopyableItinerary(scheduledItems, language, activeCountryId);

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(formattedText);
        setCalendarToast({ type: 'success', message: copyUi.copiedToast });
        setTimeout(() => setCalendarToast(null), 3500);
        return;
      }
    } catch {
      // Clipboard blocked or unavailable; fall through to selectable text modal
    }

    setCopyItineraryFallbackText(formattedText);
  };

  const handleSyncCalendar = async () => {
    triggerHaptic(5);
    
    const activePlanCountryNameEn = getCountryConfig(activeCountryId).brandTitle.replace(/^IDEMO\s+/i, '');
    const activePlanCountryNameLocal = getCountryConfig(activeCountryId).nativeName;
    const calendarEmptyMsgs: Record<string, string> = isNonSerbiaPlan
      ? {
          en: activeCountryId === 'montenegro' ? mePlanCopy.emptyPlanMessage : activeCountryId === 'croatia' ? hrPlanCopy.emptyPlanMessage : activeCountryId === 'hungary' ? huPlanCopy.emptyPlanMessage : activeCountryId === 'spain' ? esPlanCopy.emptyPlanMessage : activeCountryId === 'greece' ? grPlanCopy.emptyPlanMessage : activeCountryId === 'turkey' ? trPlanCopy.emptyPlanMessage : activeCountryId === 'italy' ? itPlanCopy.emptyPlanMessage : `Your ${activePlanCountryNameEn} Planner is empty. Save your favorite places first.`,
          sr: activeCountryId === 'montenegro' ? MONTENEGRO_UI_COPY.sr.emptyPlanMessage : activeCountryId === 'croatia' ? CROATIA_UI_COPY.sr.emptyPlanMessage : activeCountryId === 'hungary' ? HUNGARY_UI_COPY.sr.emptyPlanMessage : activeCountryId === 'spain' ? SPAIN_UI_COPY.sr.emptyPlanMessage : activeCountryId === 'greece' ? GREECE_UI_COPY.sr.emptyPlanMessage : activeCountryId === 'turkey' ? TURKEY_UI_COPY.sr.emptyPlanMessage : activeCountryId === 'italy' ? ITALY_UI_COPY.sr.emptyPlanMessage : `Vaš planer za ${activePlanCountryNameLocal} je prazan. Sačuvajte omiljena mesta prvo.`,
          hu: activeCountryId === 'hungary' ? HUNGARY_UI_COPY.hu.emptyPlanMessage : activeCountryId === 'spain' ? SPAIN_UI_COPY.hu.emptyPlanMessage : activeCountryId === 'greece' ? GREECE_UI_COPY.hu.emptyPlanMessage : activeCountryId === 'turkey' ? TURKEY_UI_COPY.hu.emptyPlanMessage : activeCountryId === 'italy' ? ITALY_UI_COPY.hu.emptyPlanMessage : `Az Ön ${activePlanCountryNameLocal} útinaplója üres. Előbb mentsen el kedvenc helyeket.`,
          de: activeCountryId === 'montenegro' ? MONTENEGRO_UI_COPY.de.emptyPlanMessage : activeCountryId === 'croatia' ? CROATIA_UI_COPY.de.emptyPlanMessage : activeCountryId === 'hungary' ? HUNGARY_UI_COPY.de.emptyPlanMessage : activeCountryId === 'spain' ? SPAIN_UI_COPY.de.emptyPlanMessage : activeCountryId === 'greece' ? GREECE_UI_COPY.de.emptyPlanMessage : activeCountryId === 'turkey' ? TURKEY_UI_COPY.de.emptyPlanMessage : activeCountryId === 'italy' ? ITALY_UI_COPY.de.emptyPlanMessage : `Ihr ${activePlanCountryNameEn}-Planer ist leer.`,
          es: activeCountryId === 'montenegro' ? MONTENEGRO_UI_COPY.es.emptyPlanMessage : activeCountryId === 'croatia' ? CROATIA_UI_COPY.es.emptyPlanMessage : activeCountryId === 'hungary' ? HUNGARY_UI_COPY.es.emptyPlanMessage : activeCountryId === 'spain' ? SPAIN_UI_COPY.es.emptyPlanMessage : activeCountryId === 'greece' ? GREECE_UI_COPY.es.emptyPlanMessage : activeCountryId === 'turkey' ? TURKEY_UI_COPY.es.emptyPlanMessage : activeCountryId === 'italy' ? ITALY_UI_COPY.es.emptyPlanMessage : `Tu planificador de ${activePlanCountryNameEn} está vacío.`,
          ru: activeCountryId === 'montenegro' ? MONTENEGRO_UI_COPY.ru.emptyPlanMessage : activeCountryId === 'croatia' ? CROATIA_UI_COPY.ru.emptyPlanMessage : activeCountryId === 'hungary' ? HUNGARY_UI_COPY.ru.emptyPlanMessage : activeCountryId === 'spain' ? SPAIN_UI_COPY.ru.emptyPlanMessage : activeCountryId === 'greece' ? GREECE_UI_COPY.ru.emptyPlanMessage : activeCountryId === 'turkey' ? TURKEY_UI_COPY.ru.emptyPlanMessage : activeCountryId === 'italy' ? ITALY_UI_COPY.ru.emptyPlanMessage : `Ваш планировщик пуст.`,
          zh: activeCountryId === 'montenegro' ? MONTENEGRO_UI_COPY.zh.emptyPlanMessage : activeCountryId === 'croatia' ? CROATIA_UI_COPY.zh.emptyPlanMessage : activeCountryId === 'hungary' ? HUNGARY_UI_COPY.zh.emptyPlanMessage : activeCountryId === 'spain' ? SPAIN_UI_COPY.zh.emptyPlanMessage : activeCountryId === 'greece' ? GREECE_UI_COPY.zh.emptyPlanMessage : activeCountryId === 'turkey' ? TURKEY_UI_COPY.zh.emptyPlanMessage : activeCountryId === 'italy' ? ITALY_UI_COPY.zh.emptyPlanMessage : `您的行程计划为空，请先收藏喜欢的地点。`,
        }
      : {
          en: 'Your Event Planner is empty. Find and save some Serbian wonders first!',
          sr: 'Vaš planer događaja je prazan. Pronađite i sačuvajte srpska čuda prvo!',
          hu: 'Az útinaplója üres. Előbb fedezzen fel és mentsen el helyeket!',
          de: 'Ihr Event-Planer ist leer. Finden und speichern Sie zuerst serbische Wunder!',
          es: '¡Tu planificador está vacío. Encuentra y guarda maravillas serbias primero!',
          ru: 'Ваш планировщик пуст. Сначала найдите и сохраните сербские чудеса!',
          zh: '您的行程计划为空，请先发现并保存您心仪的塞尔维亚景点！'
        };

    const calendarErrorMsgs: Record<string, string> = {
      en: 'Failed to sync calendar. Please check browser permissions and try again.',
      sr: 'Greška pri sinhronizaciji kalendara. Proverite dozvole pretraživača i pokušajte ponovo.',
      hu: 'Nem sikerült szinkronizálni a naptárat. Kérjük, ellenőrizze a böngésző engedélyeit és próbálja újra.',
      de: 'Fehler beim Synchronisieren des Kalenders. Bitte Browser-Berechtigungen prüfen und erneut versuchen.',
      es: 'Error al sincronizar el calendario. Revisa los permisos de tu navegador e inténtalo de nuevo.',
      ru: 'Ошибка синхронизации календаря. Проверьте разрешения браузера и попробуйте снова.',
      zh: '同步日历失败，请检查浏览器权限并重试。'
    };

    const calendarSuccessMsgs: Record<string, string> = {
      en: 'Calendar sync (.ics) file generated successfully!',
      sr: 'Sinhronizacioni fajl (.ics) je uspešno generisan!',
      hu: 'A naptárszinkronizáló (.ics) fájl sikeresen elkészült!',
      de: 'Kalender-Synchronisationsdatei (.ics) erfolgreich erstellt!',
      es: '¡Archivo de sincronización (.ics) creado con éxito!',
      ru: 'Файл синхронизации календаря (.ics) успешно создан!',
      zh: '日历同步文件 (.ics) 生成成功！'
    };

    if (scheduledItems.length === 0) {
      setCalendarToast({
        type: 'warning',
        message: calendarEmptyMsgs[language] || calendarEmptyMsgs['en']
      });
      setTimeout(() => setCalendarToast(null), 4000);
      return;
    }

    try {
      let icsContent = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//IDEMO//Travel Concierge//EN',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'X-WR-CALNAME:IDEMO Travel Plan'
      ];

      scheduledItems.forEach((item: any) => {
        if (item.isAvailable === false) return;
        const { startDateStr, endDateStr } = buildIcsAllDayDateRange(item.scheduledDate, activeCountryId);

        const itemTitle = getLocalizedValue(item, 'title', language) || item.title || 'IDEMO Experience';
        const itemLocation = getLocalizedValue(item, 'location', language) || item.location || 'Serbia';
        const itemCategory = formatCategory(item.category, t);
        const itemDesc = getLocalizedValue(item, 'shortDescription', language) || getLocalizedValue(item, 'longDescription', language) || item.shortDescription || item.longDescription || '';
        const itemLeg = resolvedLegsByItemId.get(String(item.id).trim()) || null;
        const journeyIcsLines = buildPrivacySafeIcsJourneyLines(itemLeg, language, t);
        const itemTransit = item.preferredTransport ? `Transport: ${item.preferredTransport}` : '';
        const safeIcsStaticDuration = resolvePrivacySafeExportTravelTime(null, item.travelTime);
        const itemDuration =
          !itemLeg?.hasExplicitJourneyContext && safeIcsStaticDuration
            ? `Duration: ${safeIcsStaticDuration}`
            : '';

        const descriptionParts = [
          t.event_description ? t.event_description(itemCategory, itemLocation) : `IDEMO Experience: ${itemCategory} at ${itemLocation}`,
          itemDesc ? `Overview: ${itemDesc}` : '',
          itemTransit,
          ...journeyIcsLines,
          itemDuration,
          'IDEMO Curated Travel — Private & Offline-Ready'
        ].filter(Boolean);

        const fullDescription = descriptionParts.join('\n\n');

        icsContent.push('BEGIN:VEVENT');
        icsContent.push(`UID:idemo-rec-${item.id}-${startDateStr}@idemo.app`);
        icsContent.push(`DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`);
        icsContent.push(`DTSTART;VALUE=DATE:${startDateStr}`);
        icsContent.push(`DTEND;VALUE=DATE:${endDateStr}`);
        icsContent.push(`SUMMARY:${escapeIcsText(itemTitle)}`);
        icsContent.push(`DESCRIPTION:${escapeIcsText(fullDescription)}`);
        icsContent.push(`LOCATION:${escapeIcsText(itemLocation)}`);

        if (item.coordinates && typeof item.coordinates.lat === 'number' && typeof item.coordinates.lng === 'number') {
          icsContent.push(`GEO:${item.coordinates.lat.toFixed(6)};${item.coordinates.lng.toFixed(6)}`);
        }

        icsContent.push('STATUS:CONFIRMED');
        icsContent.push('TRANSP:TRANSPARENT');
        icsContent.push('END:VEVENT');

        // Learn quietly from calendar sync
        trackCalendarExportSignal(item);
      });

      icsContent.push('END:VCALENDAR');

      const icsString = icsContent.join('\r\n');
      const isIOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent || '');
      let sharedViaSheet = false;

      // On iOS / modern mobile browsers, sharing the .ics file opens the native Apple Calendar import prompt directly!
      if (typeof navigator !== 'undefined' && typeof navigator.canShare === 'function') {
        try {
          const file = new File([icsString], 'idemo-travel-plan.ics', { type: 'text/calendar;charset=utf-8' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: 'IDEMO Travel Plan',
              files: [file]
            });
            sharedViaSheet = true;
          }
        } catch (shareErr: any) {
          if (shareErr.name === 'AbortError') return;
        }
      }

      if (!sharedViaSheet) {
        const blob = new Blob([icsString], { type: 'text/calendar;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', 'idemo-travel-plan.ics');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }

      const iosHint = language === 'sr' 
        ? 'Kalendar pripremljen! Na iOS-u, otvorite preuzeti .ics fajl (iz Safari preuzimanja ↓ ili Files aplikacije) da ga dodate u Apple Kalendar.'
        : 'Calendar ready! On iOS, open the downloaded .ics file (from Safari Downloads ↓ or Files app) to add/update in Apple Calendar.';

      setCalendarToast({
        type: 'success',
        message: isIOS && !sharedViaSheet ? iosHint : (calendarSuccessMsgs[language] || calendarSuccessMsgs['en'])
      });
      setTimeout(() => setCalendarToast(null), 8000);
    } catch (err) {
      console.error('Calendar generation/sync failed', err);
      setCalendarToast({
        type: 'error',
        message: calendarErrorMsgs[language] || calendarErrorMsgs['en']
      });
      setTimeout(() => setCalendarToast(null), 4000);
    }
  };

  const transliterateCyrillicToLatin = (str: string): string => {
    const cyrillicToLatinMap: Record<string, string> = {
      // Serbian & Russian Uppercase
      'А': 'A', 'Б': 'B', 'В': 'V', 'Г': 'G', 'Д': 'D', 'Ђ': 'Dj', 'Е': 'E', 'Ё': 'Yo', 'Ж': 'Zh', 'З': 'Z', 'И': 'I',
      'Й': 'Y', 'Ј': 'J', 'К': 'K', 'Л': 'L', 'Љ': 'Lj', 'М': 'M', 'Н': 'N', 'Њ': 'Nj', 'О': 'O', 'П': 'P', 'Р': 'R',
      'С': 'S', 'Т': 'T', 'Ћ': 'C', 'У': 'U', 'Ф': 'F', 'Х': 'Kh', 'Ц': 'Ts', 'Ч': 'Ch', 'Џ': 'Dz', 'Ш': 'Sh', 'Щ': 'Shch',
      'Ъ': '', 'Ы': 'Y', 'Ь': '', 'Э': 'E', 'Ю': 'Yu', 'Я': 'Ya',
      
      // Serbian & Russian Lowercase
      'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'ђ': 'dj', 'е': 'e', 'ё': 'yo', 'ж': 'zh', 'з': 'z', 'и': 'i',
      'й': 'y', 'ј': 'j', 'к': 'k', 'л': 'l', 'љ': 'lj', 'м': 'm', 'н': 'n', 'њ': 'nj', 'о': 'o', 'п': 'p', 'р': 'r',
      'с': 's', 'т': 't', 'ћ': 'c', 'у': 'u', 'ф': 'f', 'х': 'kh', 'ц': 'ts', 'ч': 'ch', 'џ': 'dz', 'ш': 'sh', 'щ': 'shch',
      'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya'
    };
    return str.split('').map(char => cyrillicToLatinMap[char] || char).join('');
  };

  const sanitizePdfText = (text: string): string => {
    if (!text) return '';
    let temp = transliterateCyrillicToLatin(text);
    const accentMap: Record<string, string> = {
      'é': 'e', 'è': 'e', 'ê': 'e', 'á': 'a', 'à': 'a', 'ó': 'o', 'í': 'i', 'ú': 'u',
      'ñ': 'n', 'Ñ': 'N',
      // German Umlauts
      'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'ß': 'ss', 'Ä': 'Ae', 'Ö': 'Oe', 'Ü': 'Ue',
      // Serbian Latin Characters
      'š': 's', 'ć': 'c', 'č': 'c', 'đ': 'dj', 'ž': 'z',
      'Š': 'S', 'Ć': 'C', 'Č': 'C', 'Đ': 'Dj', 'Ž': 'Z'
    };
    return temp.split('').map(char => accentMap[char] || char).join('')
               .replace(/✔|✓/g, 'Y')
               .replace(/✘|✗/g, 'N')
               .replace(/⚡/g, 'Time:')
               .replace(/🚗/g, 'Transit:')
               .replace(/💶/g, 'Cost:')
               .replace(/🌐/g, 'Web:')
               .replace(/📞/g, 'Tel:')
               .replace(/🌸|🍽|🍷|🍸|🎨|🏛|🎪|🛍|🛎|🧭|📍/g, '-')
               .replace(/[^\x00-\x7F]/g, '');
  };

  const urlToBase64 = async (url: string): Promise<string | null> => {
    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      const blob = await response.blob();
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  };

  const drawContainedImageToDataUrl = (img: HTMLImageElement, targetW: number, targetH: number): string | null => {
    try {
      const nW = img.naturalWidth || img.width;
      const nH = img.naturalHeight || img.height;
      if (!nW || !nH) return null;

      const canvas = document.createElement('canvas');
      const scale = 10; // 10x scale for crisp magazine printing
      canvas.width = Math.round(targetW * scale);
      canvas.height = Math.round(targetH * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      // Warm museum editorial mat background (#F4F2EB) so contained aspect ratios look intentional
      ctx.fillStyle = '#F4F2EB';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle ambient backdrop fill so portrait/landscape margins feel rich
      ctx.save();
      ctx.globalAlpha = 0.14;
      const coverScale = Math.max(canvas.width / nW, canvas.height / nH);
      const bgW = nW * coverScale;
      const bgH = nH * coverScale;
      ctx.drawImage(img, (canvas.width - bgW) / 2, (canvas.height - bgH) / 2, bgW, bgH);
      ctx.restore();

      // Contain-fit calculation: preserve 100% of the recommendation image without cropping or stretching
      const pad = Math.round(scale * 1.2);
      const availW = canvas.width - pad * 2;
      const availH = canvas.height - pad * 2;
      const containScale = Math.min(availW / nW, availH / nH);
      const drawW = nW * containScale;
      const drawH = nH * containScale;
      const dx = (canvas.width - drawW) / 2;
      const dy = (canvas.height - drawH) / 2;

      // Crisp inner gallery frame around contained image
      ctx.fillStyle = '#FCFBF8';
      ctx.fillRect(dx - 2, dy - 2, drawW + 4, drawH + 4);
      ctx.drawImage(img, 0, 0, nW, nH, dx, dy, drawW, drawH);

      return canvas.toDataURL('image/png');
    } catch {
      return null;
    }
  };

  const loadSingleImageContained = (srcUrl: string, targetW: number, targetH: number): Promise<string | null> => {
    return new Promise((resolve) => {
      if (!srcUrl) {
        resolve(null);
        return;
      }

      const img = new Image();
      if (!srcUrl.startsWith('data:') && !srcUrl.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }

      img.onload = () => {
        const result = drawContainedImageToDataUrl(img, targetW, targetH);
        if (result) {
          resolve(result);
        } else {
          resolve(null);
        }
      };

      img.onerror = async () => {
        try {
          const res = await fetch(srcUrl);
          if (res.ok) {
            const blob = await res.blob();
            const reader = new FileReader();
            reader.onloadend = () => {
              const fallbackImg = new Image();
              fallbackImg.onload = () => {
                resolve(drawContainedImageToDataUrl(fallbackImg, targetW, targetH));
              };
              fallbackImg.onerror = () => resolve(null);
              fallbackImg.src = reader.result as string;
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
            return;
          }
        } catch {
          // ignore
        }
        resolve(null);
      };

      img.src = srcUrl;
    });
  };

  const urlToBase64Cover = async (url: string, targetW: number, targetH: number, fallbackUrl?: string): Promise<string | null> => {
    const candidates: string[] = [];
    const pushCandidate = (u?: string | null) => {
      if (u && typeof u === 'string' && u.trim() && !candidates.includes(u.trim())) {
        candidates.push(u.trim());
      }
    };

    try {
      if (url) {
        const resolvedPrimary = await resolveMediaDisplayUrl(url);
        pushCandidate(resolvedPrimary);
        pushCandidate(getOptimizedImageUrl(url));
        if (!url.startsWith('http') && !url.startsWith('data:') && !url.startsWith('blob:')) {
          const cleanRel = url.startsWith('/') ? url : '/' + url;
          pushCandidate(getOptimizedImageUrl(cleanRel));
        }
      }
      if (fallbackUrl && fallbackUrl !== url) {
        const resolvedFallback = await resolveMediaDisplayUrl(fallbackUrl);
        pushCandidate(resolvedFallback);
        pushCandidate(getOptimizedImageUrl(fallbackUrl));
      }
    } catch {
      if (url) pushCandidate(getOptimizedImageUrl(url));
      if (fallbackUrl) pushCandidate(getOptimizedImageUrl(fallbackUrl));
    }

    for (const candidate of candidates) {
      const dataUrl = await loadSingleImageContained(candidate, targetW, targetH);
      if (dataUrl) return dataUrl;
    }
    return null;
  };

  const drawIdemoWatermark = (pdfDoc: any, cx: number, cy: number, scale: number) => {
    const angle = -25 * Math.PI / 180;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    
    const letterStrokes: Record<string, number[][]> = {
      'I': [
        [2, 0, 8, 0],
        [5, 0, 5, 15],
        [2, 15, 8, 15]
      ],
      'D': [
        [1, 0, 1, 15],
        [1, 0, 6, 0],
        [1, 15, 6, 15],
        [6, 0, 9, 3.5],
        [9, 3.5, 9, 11.5],
        [9, 11.5, 6, 15]
      ],
      'E': [
        [1, 0, 1, 15],
        [1, 0, 10, 0],
        [1, 7.5, 8, 7.5],
        [1, 15, 10, 15]
      ],
      'M': [
        [1, 0, 1, 15],
        [9, 0, 9, 15],
        [1, 0, 5, 10],
        [5, 10, 9, 0]
      ],
      'O': [
        [3, 0, 7, 0],
        [3, 15, 7, 15],
        [1, 2, 1, 13],
        [9, 2, 9, 13],
        [1, 2, 3, 0],
        [9, 2, 7, 0],
        [1, 13, 3, 15],
        [9, 13, 7, 15]
      ]
    };
    
    const textChars = ['I', 'D', 'E', 'M', 'O'];
    const charWidth = 10;
    const padding = 3;
    const totalWidth = textChars.length * (charWidth + padding) - padding;
    
    const startX = -totalWidth / 2;
    const startY = -7.5;
    
    // Very faint color for premium, elegant aesthetic
    pdfDoc.setDrawColor(247, 245, 241);
    pdfDoc.setLineWidth(1.2 * scale);
    
    textChars.forEach((char, idx) => {
      const strokes = letterStrokes[char];
      if (!strokes) return;
      
      strokes.forEach(stroke => {
        const lx1 = startX + idx * (charWidth + padding) + stroke[0];
        const ly1 = startY + stroke[1];
        const lx2 = startX + idx * (charWidth + padding) + stroke[2];
        const ly2 = startY + stroke[3];
        
        const sx1 = lx1 * scale;
        const sy1 = ly1 * scale;
        const sx2 = lx2 * scale;
        const sy2 = ly2 * scale;
        
        const rx1 = cx + sx1 * cosA - sy1 * sinA;
        const ry1 = cy + sx1 * sinA + sy1 * cosA;
        const rx2 = cx + sx2 * cosA - sy2 * sinA;
        const ry2 = cy + sx2 * sinA + sy2 * cosA;
        
        pdfDoc.line(rx1, ry1, rx2, ry2);
      });
    });
  };

  const createHighQualityTeslaImage = (): string => {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    
    ctx.clearRect(0, 0, 160, 160);
    ctx.globalAlpha = 0.10;
    
    const cx = 80;
    const cy = 80;
    
    ctx.strokeStyle = '#5C5E54';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.arc(cx, cy, 70, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 55, 0, Math.PI * 2);
    ctx.stroke();
    
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 55, cy + Math.sin(a) * 55);
      ctx.lineTo(cx + Math.cos(a) * 70, cy + Math.sin(a) * 70);
      ctx.stroke();
    }
    
    ctx.fillStyle = '#1E2E20';
    ctx.beginPath();
    ctx.moveTo(cx - 25, cy + 50);
    ctx.bezierCurveTo(cx - 35, cy + 25, cx - 40, cy + 10, cx - 35, cy - 15);
    ctx.bezierCurveTo(cx - 30, cy - 35, cx - 15, cy - 45, cx + 5, cy - 45);
    ctx.bezierCurveTo(cx + 17, cy - 45, cx + 22, cy - 35, cx + 23, cy - 20);
    ctx.bezierCurveTo(cx + 21, cy - 15, cx + 18, cy - 12, cx + 20, cy - 8);
    ctx.lineTo(cx + 33, cy + 2);
    ctx.lineTo(cx + 20, cy + 6);
    ctx.bezierCurveTo(cx + 22, cy + 8, cx + 24, cy + 11, cx + 24, cy + 15);
    ctx.bezierCurveTo(cx + 22, cy + 17, cx + 18, cy + 16, cx + 15, cy + 16);
    ctx.bezierCurveTo(cx + 17, cy + 19, cx + 18, cy + 22, cx + 12, cy + 24);
    ctx.bezierCurveTo(cx + 11, cy + 26, cx + 13, cy + 32, cx + 5, cy + 34);
    ctx.bezierCurveTo(cx - 5, cy + 35, cx - 15, cy + 36, cx - 20, cy + 48);
    ctx.lineTo(cx - 18, cy + 55);
    ctx.closePath();
    ctx.fill();
    
    ctx.fillStyle = '#1E2E20';
    ctx.font = 'bold 12px "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.fillText('N. TESLA', cx, cy + 68);
    
    return canvas.toDataURL('image/png');
  };

  const createHighQualityRomanCoinImage = (): string => {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    
    ctx.clearRect(0, 0, 160, 160);
    ctx.globalAlpha = 0.10;
    
    const cx = 80;
    const cy = 80;
    
    ctx.strokeStyle = '#6E644B';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.1) {
      const r = 67 + Math.sin(a * 7) * 1.2;
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.stroke();
    
    ctx.strokeStyle = '#6E644B';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, 55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    
    ctx.fillStyle = '#6E644B';
    ctx.beginPath();
    ctx.moveTo(cx - 15, cy + 45);
    ctx.quadraticCurveTo(cx - 22, cy + 35, cx - 20, cy + 15);
    ctx.bezierCurveTo(cx - 28, cy + 5, cx - 25, cy - 15, cx - 12, cy - 30);
    ctx.bezierCurveTo(cx - 2, cy - 38, cx + 18, cy - 32, cx + 22, cy - 20);
    ctx.bezierCurveTo(cx + 24, cy - 13, cx + 21, cy - 8, cx + 20, cy - 3);
    ctx.bezierCurveTo(cx + 25, cy - 1, cx + 25, cy + 3, cx + 16, cy + 8);
    ctx.lineTo(cx + 23, cy + 13);
    ctx.lineTo(cx + 14, cy + 17);
    ctx.lineTo(cx + 17, cy + 20);
    ctx.bezierCurveTo(cx + 21, cy + 24, cx + 15, cy + 29, cx + 10, cy + 31);
    ctx.bezierCurveTo(cx + 2, cy + 33, cx - 8, cy + 35, cx - 10, cy + 45);
    ctx.closePath();
    ctx.fill();
    
    ctx.fillStyle = '#FCFBF8'; 
    for (let angle = -0.5; angle < 0.6; angle += 0.28) {
      const lx = cx + Math.cos(angle) * 16;
      const ly = cy - 20 + Math.sin(angle) * 16;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 4, 2, angle + 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    
    ctx.fillStyle = '#6E644B';
    ctx.font = 'bold 7.5px "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.fillText('IMP CONSTANTINVS AVG', cx, cy - 43);
    
    return canvas.toDataURL('image/png');
  };

  const createPhrasesCard = (lang: string): string => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    // Card white background to prevent transparent overlay
    ctx.fillStyle = '#FCFBF8';
    ctx.fillRect(0, 0, 600, 360);

    // Subtle premium border
    ctx.strokeStyle = '#DCDAD0';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(1, 1, 598, 358);

    // Header strip (Sage green)
    ctx.fillStyle = '#3E563F'; // Sage green accent
    ctx.fillRect(2, 2, 596, 42);

    ctx.fillStyle = '#FCFBF8';
    ctx.font = 'bold 13px "Times New Roman", Times, serif';
    ctx.fillStyle = '#FCFBF8';
    ctx.fillText(lang === 'sr' ? 'KORISNE LOKALNE FRAZE (SRBIJA)' : 'USEFUL LINGUISTIC PHRASES (SERBIA)', 20, 26);

    const phrases = [
      {
        latin: "Dobar dan",
        cyrillicReal: "Добар дан",
        english: "Good day"
      },
      {
        latin: "Hvala",
        cyrillicReal: "Хвала",
        english: "Thank you"
      },
      {
        latin: "Racun, molim",
        cyrillicReal: "Рачун, молим",
        english: "The bill, please"
      },
      {
        latin: "Da li govorite engleski?",
        cyrillicReal: "Да ли говорите енглески?",
        english: "Do you speak English?"
      },
      {
        latin: "Koliko kosta?",
        cyrillicReal: "Колико кошта?",
        english: "How much does it cost?"
      }
    ];

    let y = 78;
    phrases.forEach((p, idx) => {
      // Number index
      ctx.fillStyle = '#8C8A7D';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`${idx + 1}.`, 20, y);

      // Latin Latinic/Pronunciation
      ctx.fillStyle = '#2C2D27'; // charcoal text
      ctx.font = 'bold 12.5px sans-serif';
      ctx.fillText(`"${p.latin}"`, 45, y);

      // Serbian Cyrillic script
      ctx.fillStyle = '#1B2E20'; // dark forest sage
      ctx.font = 'bold 12.5px serif';
      ctx.fillText(p.cyrillicReal, 285, y);

      // English Meaning
      ctx.fillStyle = '#7E7C6F';
      ctx.font = 'italic 11px sans-serif';
      ctx.fillText(p.english, 45, y + 17);

      // Divider between phrases
      if (idx < phrases.length - 1) {
        ctx.strokeStyle = '#EAE8E0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(20, y + 27);
        ctx.lineTo(580, y + 27);
        ctx.stroke();
      }

      y += 56;
    });

    return canvas.toDataURL('image/png');
  };

  const drawCompassFallback = (pdfDoc: any, x: number, y: number, w: number, h: number) => {
    const cx = x + w / 2;
    const cy = y + h / 2 - 2;
    
    // Outer delicate ring
    pdfDoc.setDrawColor(220, 218, 208);
    pdfDoc.setLineWidth(0.35);
    pdfDoc.ellipse(cx, cy, 14, 14);
    
    // Inner gold hairline ring
    pdfDoc.setDrawColor(197, 160, 89);
    pdfDoc.setLineWidth(0.2);
    pdfDoc.ellipse(cx, cy, 12.5, 12.5);
    
    // Crosshair ticks
    pdfDoc.setDrawColor(200, 198, 188);
    pdfDoc.setLineWidth(0.25);
    pdfDoc.line(cx, cy - 11, cx, cy + 11);
    pdfDoc.line(cx - 11, cy, cx + 11, cy);
    
    // North needle (Oxblood luxury)
    pdfDoc.setFillColor(138, 31, 31);
    pdfDoc.triangle(cx, cy, cx - 1.8, cy, cx, cy - 9.5, 'F');
    
    // South needle (Deep forest green)
    pdfDoc.setFillColor(30, 46, 32);
    pdfDoc.triangle(cx, cy, cx + 1.8, cy, cx, cy + 9.5, 'F');
    
    // Center gold pin
    pdfDoc.setFillColor(197, 160, 89);
    pdfDoc.circle(cx, cy, 1, 'F');
    
    // Cardinal labels
    pdfDoc.setFont('helvetica', 'bold');
    pdfDoc.setFontSize(5);
    pdfDoc.setTextColor(138, 31, 31);
    pdfDoc.text('N', cx - 1.2, cy - 11.5);
    pdfDoc.setTextColor(30, 46, 32);
    pdfDoc.text('S', cx - 1.2, cy + 13.5);
    
    pdfDoc.setFont('times', 'bold');
    pdfDoc.setFontSize(13);
    pdfDoc.setTextColor(140, 138, 125);
    pdfDoc.text('IDEMO', cx - pdfDoc.getTextWidth('IDEMO') / 2, cy + 20);
    pdfDoc.setFont('helvetica', 'normal');
    pdfDoc.setFontSize(5.5);
    pdfDoc.setTextColor(160, 158, 146);
    pdfDoc.text('SERBIA CURATION', cx - pdfDoc.getTextWidth('SERBIA CURATION') / 2, cy + 23.5);
  };

  const drawCalendar = (pdfDoc: any, x: number, y: number, width: number, height: number, year: number, month: number, highlightedDay: number, lang: string) => {
    pdfDoc.setDrawColor(220, 218, 208);
    pdfDoc.setFillColor(252, 251, 248);
    pdfDoc.setLineWidth(0.25);
    pdfDoc.rect(x, y, width, height, 'FD');
    
    const monthsEN = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
    const monthsSR = ['JANUAR', 'FEBRUAR', 'MART', 'APRIL', 'MAJ', 'JUN', 'JUL', 'AVGUST', 'SEPTEMBAR', 'OKTOBAR', 'NOVEMBAR', 'DECEMBAR'];
    const monthLabel = lang === 'sr' ? monthsSR[month] : monthsEN[month];
    
    pdfDoc.setFont('helvetica', 'bold');
    pdfDoc.setFontSize(6.5);
    pdfDoc.setTextColor(30, 46, 32);
    pdfDoc.text(`${monthLabel} ${year}`, x + 4, y + 5);
    
    const daysHeader = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    const cellWidth = (width - 8) / 7;
    pdfDoc.setFontSize(5);
    pdfDoc.setTextColor(140, 138, 125);
    daysHeader.forEach((day, idx) => {
      pdfDoc.text(day, x + 4 + idx * cellWidth + cellWidth/2 - pdfDoc.getTextWidth(day)/2, y + 10);
    });
    
    pdfDoc.setDrawColor(229, 227, 219);
    pdfDoc.line(x + 3, y + 11.5, x + width - 3, y + 11.5);
    
    const getDaysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
    const getFirstDayOfWeek = (y: number, m: number) => {
      let day = new Date(y, m, 1).getDay();
      return day === 0 ? 6 : day - 1;
    };
    
    const numDays = getDaysInMonth(year, month);
    const startOffset = getFirstDayOfWeek(year, month);
    
    let currentDay = 1;
    pdfDoc.setFont('helvetica', 'normal');
    pdfDoc.setFontSize(5);
    const rowHeight = 4.2;
    
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 7; c++) {
        const dayCellIndex = r * 7 + c;
        if (dayCellIndex >= startOffset && currentDay <= numDays) {
          const cx = x + 4 + c * cellWidth + cellWidth/2;
          const cy = y + 15.5 + r * rowHeight;
          
          if (currentDay === highlightedDay) {
            pdfDoc.setFillColor(220, 38, 38);
            pdfDoc.ellipse(cx, cy - 0.7, 1.6, 1.6, 'F');
            pdfDoc.setFont('helvetica', 'bold');
            pdfDoc.setTextColor(255, 255, 255);
          } else {
            pdfDoc.setFont('helvetica', 'normal');
            pdfDoc.setTextColor(92, 94, 84);
          }
          
          const dayStr = String(currentDay);
          pdfDoc.text(dayStr, cx - pdfDoc.getTextWidth(dayStr)/2, cy);
          currentDay++;
        }
      }
    }
  };

  const getCategoryTips = (cat: string, lang: string): string[] => {
    const isSR = lang === 'sr';
    const norm = String(cat).toLowerCase();
    if (isNonSerbiaPlan) {
      return getLocalizedCategoryTips(cat, lang, activeCountryId);
    }
    if (norm.includes('gastro') || norm.includes('drink') || norm.includes('food')) {
      return [
        isSR 
          ? 'Dinarski kes je obavezan za male kafane. Kuver se naplacuje odvojeno u nekim tradicionalnim mestima.'
          : 'Cash in Dinars is highly recommended for traditional kafanas. Cover charge (kuver) is common.',
        isSR
          ? 'Prilikom nazdravljanja uvek gledajte sagovornika u oci. Ziveli je univerzalni pozdrav reka rakije.'
          : 'Always lock eyes when making a toast with Rakia. Say "Ziveli!" with confidence.'
      ];
    }
    if (norm.includes('nature') || norm.includes('adventure')) {
      return [
        isSR
          ? 'Nosite flasicu vode sa sobom i planirajte rane jutarnje obilaske pre nego sto sunce dostigne vrhunac.'
          : 'Carry a water bottle and schedule hiking trips on Mt. Tara early before peak midday sun.',
        isSR
          ? 'Skinite lokalne offline mape pre ulaska u planinske kanjone jer mreza zna da oslabi.'
          : 'Download offline regional maps prior to entering mountain gorges as reception drops out.'
      ];
    }
    if (norm.includes('history') || norm.includes('culture') || norm.includes('place')) {
      return [
        isSR
          ? 'Obucite se skromno prilikom posete manastirima (pokrijte ramena i kolena) iz postovanja prema tradiciji.'
          : 'Dress modestly (shoulders & knees covered) when exploring Serbian monasteries to honor legacy.',
        isSR
          ? 'Muzeji ponedeljkom obicno ne rade. Rezervisite karte za Teslin muzej unapred jer su grupe limitirane.'
          : 'Museums are typically closed on Mondays. Pre-book Nikola Tesla Museum tours online due to group sizes.'
      ];
    }
    return [
      isSR
        ? 'Koristite iskljucivo zvanicne TAXI stanice ili narucite voznju preko Cargo ili Pink aplikacije.'
        : 'Use official TAXI stands or request rides strictly via the CarGo or Pink Taxi apps to prevent scams.',
      isSR
        ? 'Zvanicna valuta je srpski dinar (RSD). Menjacnice u gradu imaju znatno povoljniji kurs od aerodroma.'
        : 'The legal tender is Serbian Dinar (RSD). Local exchange bureaus (Menjacnica) offer best market rates.'
    ];
  };

  const getWeatherForecast = (month: number, lang: string) => {
    if (isNonSerbiaPlan) {
      return getLocalizedWeatherForecast(month, lang, activeCountryId);
    }
    let tempRange = '';
    let advise = '';
    let day1 = '';
    let day2 = '';
    let day3 = '';
    
    if (month >= 5 && month <= 8) {
      tempRange = '26 - 32 C (Hot & Sunny)';
      day1 = 'Sunny / 28 C';
      day2 = 'Sunny / 31 C';
      day3 = 'Partly Cloudy / 29 C';
      advise = lang === 'sr' 
        ? 'Preporucuje se lagana lanena odeca, naocare za sunce i dobra hidratacija za vrele beogradske popodneve pored reka.'
        : 'Light linen clothing, sunglasses, and proper hydration are advised for warm Belgrade afternoons by the rivers.';
    } else if (month >= 2 && month <= 4) {
      tempRange = '14 - 22 C (Mild & Breezy)';
      day1 = 'Mild Rain / 16 C';
      day2 = 'Sunny / 19 C';
      day3 = 'Mild / 21 C';
      advise = lang === 'sr'
        ? 'Slojevito oblacenje i lagana jesenja jakna sa kisobranom za promenljivo balkansko prolecno vreme.'
        : 'Layered clothing, a light spring jacket, and a portable umbrella are ideal for changeable Balkan spring weather.';
    } else if (month >= 9 && month <= 10) {
      tempRange = '10 - 18 C (Crisp & Autumnal)';
      day1 = 'Overcast / 13 C';
      day2 = 'Sunny / 16 C';
      day3 = 'Rain / 12 C';
      advise = lang === 'sr'
        ? 'Topla slojevitija odeca, sal i vetrovka za prohladne vetrovite kosava ekspedicije setalistima.'
        : 'Warm layers, a cozy scarf, and a windbreaker are perfect for crisp windward Kosava breeze expeditions.';
    } else {
      tempRange = '0 - 6 C (Cold & Snowy)';
      day1 = 'Light Snow / 2 C';
      day2 = 'Freezing / -1 C';
      day3 = 'Overcast / 3 C';
      advise = lang === 'sr'
        ? 'Zimska odeca, kapa, rukavice i topli salovi za istrazivanje beogradskih kafana u zimskoj idili.'
        : 'Heavy winter coat, thermal gloves, and a wool beanie for discovering cozy Belgrade kafanas in winter.';
    }
  
    return { tempRange, advise, day1, day2, day3 };
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Earth radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // distance in km
  };

  const findCompanionRecommendation = (currentItem: any) => {
    if (!currentItem.coordinates || typeof currentItem.coordinates.lat !== 'number' || typeof currentItem.coordinates.lng !== 'number') {
      return null;
    }
    const all = allRecommendations || [];
    let bestMatch: any = null;
    let minDistance = Infinity;
    
    all.forEach((r: any) => {
      if (r.id === currentItem.id || !r.coordinates || typeof r.coordinates.lat !== 'number' || typeof r.coordinates.lng !== 'number') {
        return;
      }
      const check = isStrictlyNearbyDestination(currentItem, r);
      if (check.nearby && check.roadKm > 0 && check.roadKm < minDistance) {
        minDistance = check.roadKm;
        bestMatch = r;
      }
    });
    
    if (bestMatch) {
      return { item: bestMatch, distance: minDistance };
    }
    return null;
  };

  const pdfLabels: Record<string, Record<string, string>> = {
    en: {
      title: "IDEMO — BESPOKE TRAVEL BRIEF",
      mastheadEyebrow: "IDEMO BESPOKE TRAVEL BRIEF • PRIVATE CONCIERGE DOSSIER",
      subtitle: "Curated Single-Destination Itinerary",
      planItem: "Plan item",
      curatorBrief: "CURATOR'S STORY & AMBIANCE",
      insiderTipTitle: "INSIDER CONCIERGE TIP",
      bestTimeToVisitTitle: "OPTIMAL TIMING",
      nearbyTitle: "NEARBY CONSIDERATION • COMPANION STOP",
      nearbySubtitle: "Recommended complimentary visit within reach",
      noNearbyText: "Allow generous time to fully absorb this signature destination before onward travel.",
      timeBudget: "TIME BUDGET & VISIT FLOW",
      gettingThereLabel: "Getting there",
      enjoyingVisitLabel: "On-site exploration",
      gettingBackLabel: "Getting back",
      totalTimeLabel: "Total time envelope",
      approx: "Approx.",
      allowApprox: "Allow approx.",
      notSpecified: "Flexible",
      moodOrbContext: "MOOD ORB PERSONALIZATION",
      knowBeforeYouGo: "KNOW BEFORE YOU GO",
      culturalContext: "CLIMATE & CULTURAL CONTEXT",
      typicalConditions: "Typical conditions for this month",
      travelEssentials: "IDEMO CONCIERGE ESSENTIALS",
      emergencyAssistance: "EMERGENCY",
      moneyPayment: "CURRENCY & PAYMENT",
      usefulPhrases: "USEFUL SERBIAN",
      gettingThere: "TRANSIT & ACCESS",
      afterYourVisitTitle: "AFTER YOUR VISIT",
      afterYourVisitCopy: "Update your Mood Orb if your preferred pace or ambiance evolved during your visit."
    },
    sr: {
      title: "IDEMO — KUSTOSKI PLAN PUTA",
      mastheadEyebrow: "IDEMO PRIVATNI IZVESTAJ O PUTOVANJU • KUSTOSKI DOSIJE",
      subtitle: "Vas kustoski izvestaj o poseti",
      planItem: "Stavka plana",
      curatorBrief: "KUSTOSKA PRICA I AMBIJENT",
      insiderTipTitle: "SAVET LOKALNOG KUSTOSA",
      bestTimeToVisitTitle: "OPTIMALNO VREME",
      nearbyTitle: "OBLIZNJA PREPORUKA • DOPUNSKA POSETA",
      nearbySubtitle: "Preporucena dopunska poseta u blizini",
      noNearbyText: "Uzivajte u potpunosti u ovom izabranom odredistu pre nastavka rute.",
      timeBudget: "VREMENSKI BUDZET I TOK POSETE",
      gettingThereLabel: "Dolazak",
      enjoyingVisitLabel: "Boravak na lokaciji",
      gettingBackLabel: "Povratak",
      totalTimeLabel: "Ukupno vreme za plan",
      approx: "Oko",
      allowApprox: "Planirajte oko",
      notSpecified: "Fleksibilno",
      moodOrbContext: "MOOD ORB KALIBRACIJA",
      knowBeforeYouGo: "SRECAN PUT: VAZNE INFORMACIJE",
      culturalContext: "KLIMA I KULTURNI KONTEKST",
      typicalConditions: "Tipicni uslovi za ovaj mesec",
      travelEssentials: "KUSTOSKE INFORMACIJE ZA PUT",
      emergencyAssistance: "HITNE SLUZBE",
      moneyPayment: "NOVAC I PLACANJE",
      usefulPhrases: "KORISNE FRAZE",
      gettingThere: "PREVOZ I NAVIGACIJA",
      afterYourVisitTitle: "NAKON VASE POSETE",
      afterYourVisitCopy: "Azurirajte Mood Orb ako su se vas tempo ili zeljena atmosfera promenili tokom posete."
    },
    de: {
      title: "IDEMO — REISEBRIEFING",
      mastheadEyebrow: "IDEMO PRIVATES REISEBRIEFING • CONCIERGE-DOSSIER",
      subtitle: "Ihr kuratiertes Besuchs-Briefing",
      planItem: "Planpunkt",
      curatorBrief: "KURATOREN-STORY & AMBIENTE",
      insiderTipTitle: "INSIDER-CONCIERGE-TIPP",
      bestTimeToVisitTitle: "OPTIMALE BESUCHSZEIT",
      nearbyTitle: "NAHEGELEGENE EMPFEHLUNG • ERGAENZUNGSZIEL",
      nearbySubtitle: "Empfohlener Ergaenzungsbesuch in der Naehe",
      noNearbyText: "Geniessen Sie dieses Ziel in vollem Umfang vor der Weiterreise.",
      timeBudget: "ZEITBUDGET & ABLAUF",
      gettingThereLabel: "Anreise",
      enjoyingVisitLabel: "Aufenthalt vor Ort",
      gettingBackLabel: "Rueckreise",
      totalTimeLabel: "Gesamtzeit fuer den Plan",
      approx: "Ca.",
      allowApprox: "Planen Sie ca.",
      notSpecified: "Flexibel",
      moodOrbContext: "MOOD ORB PERSONALISIERUNG",
      knowBeforeYouGo: "WISSENSWERTES VORAB",
      culturalContext: "KLIMA & KULTURELLER KONTEXT",
      typicalConditions: "Typische Bedingungen fuer diesen Monat",
      travelEssentials: "CONCIERGE-GRUNDLAGEN",
      emergencyAssistance: "NOTFALL & HILFE",
      moneyPayment: "GELD & BEZAHLUNG",
      usefulPhrases: "SERBISCHE PHRASEN",
      gettingThere: "ANREISE & NAVIGATION",
      afterYourVisitTitle: "NACH IHREM BESUCH",
      afterYourVisitCopy: "Passen Sie das Mood Orb an, wenn sich Ihr Tempo oder bevorzugte Atmosphaere geandert hat."
    },
    ru: {
      title: "IDEMO — PLAN POEZDKI",
      mastheadEyebrow: "IDEMO PRIVATNYJ OBZOR POEZDKI • KONSIERZH-DOS`E",
      subtitle: "Vash kurirovannyj kratkij obzor",
      planItem: "Punkt plana",
      curatorBrief: "ISTORIYA KURATORA I AMBIENT",
      insiderTipTitle: "INSAYDERSKIJ SOVET KONSIERZHA",
      bestTimeToVisitTitle: "OPTIMAL`NOE VREMYA",
      nearbyTitle: "BLIZHAJSHAYA REKOMENDACIYA • DOPOLNITEL`NYJ VIZIT",
      nearbySubtitle: "Rekomendovannoe dopolnitel`noe mesto poblizosti",
      noNearbyText: "Nasladites` etim mestom pered prodolzheniem puteshestviya.",
      timeBudget: "VREMENSKIJ BYUDZHET I MARSHRUT",
      gettingThereLabel: "Doroga tuda",
      enjoyingVisitLabel: "Vremya na meste",
      gettingBackLabel: "Obratnyj put`",
      totalTimeLabel: "Obwee vremya",
      approx: "Pribl.",
      allowApprox: "Zaplanirujte pribl.",
      notSpecified: "Gibko",
      moodOrbContext: "PERSONALIZACIYA MOOD ORB",
      knowBeforeYouGo: "CHTO NUZHNO ZNAT` PERED POEZDKOJ",
      culturalContext: "KLIMAT I KUL`TURNYJ KONTEKST",
      typicalConditions: "Tipichnye usloviya dlya etogo mesyaca",
      travelEssentials: "OSNOVY KONSIERZHA",
      emergencyAssistance: "AVARIJNYE SLUZHBY",
      moneyPayment: "DEN`GI I OPLATA",
      usefulPhrases: "SERBSKIE FRAZY",
      gettingThere: "TRANSPORT I NAVIGACIYA",
      afterYourVisitTitle: "POSLE VASEJ POEZDKI",
      afterYourVisitCopy: "Skorrektirujte Mood Orb, esli vash zhelaemyj temp ili atmosfera izmenilis`."
    },
    es: {
      title: "IDEMO — INFORME DE VIAJE",
      mastheadEyebrow: "IDEMO INFORME PRIVADO DE VIAJE • DOSSIER CONCIERGE",
      subtitle: "Su informe de visita personalizado",
      planItem: "Elemento del plan",
      curatorBrief: "HISTORIA DEL CURADOR Y AMBIENTE",
      insiderTipTitle: "CONSEJO EXCLUSIVO DE CONCIERGE",
      bestTimeToVisitTitle: "MOMENTO OPTIMO",
      nearbyTitle: "CONSIDERACION CERCANA • VISITA COMPLEMENTARIA",
      nearbySubtitle: "Visita complementaria recomendada en las cercanias",
      noNearbyText: "Dedique tiempo completo a este destino exclusivo antes de continuar.",
      timeBudget: "PRESUPUESTO DE TIEMPO Y FLUJO",
      gettingThereLabel: "Llegada",
      enjoyingVisitLabel: "Tiempo en el lugar",
      gettingBackLabel: "Regreso",
      totalTimeLabel: "Tiempo total previsto",
      approx: "Aprox.",
      allowApprox: "Reserve aprox.",
      notSpecified: "Flexible",
      moodOrbContext: "PERSONALIZACION MOOD ORB",
      knowBeforeYouGo: "INFORMACION CLAVE",
      culturalContext: "CLIMA Y CONTEXTO CULTURAL",
      typicalConditions: "Condiciones tipicas para este mes",
      travelEssentials: "ESENCIALES DEL CONCIERGE",
      emergencyAssistance: "EMERGENCIA",
      moneyPayment: "DINERO Y PAGO",
      usefulPhrases: "FRASES UTILES EN SERBIO",
      gettingThere: "TRANSPORTE Y NAVEGACION",
      afterYourVisitTitle: "DESPUES DE SU VISITA",
      afterYourVisitCopy: "Actualice el Mood Orb si su ritmo o la atmosfera de su preferencia evolucionaron."
    },
    hu: {
      title: "IDEMO — EGYEDI UTAZASI TERV",
      mastheadEyebrow: "IDEMO EGYEDI UTAZASI TERV • PRIVAT CONCIERGE DOSSZIE",
      subtitle: "Kurator altal valogatott utiterv",
      planItem: "Tervpont",
      curatorBrief: "KURATORI TORTENET ES HANGULAT",
      insiderTipTitle: "HELYI CONCIERGE TIPP",
      bestTimeToVisitTitle: "OPTIMALIS IDOZITES",
      nearbyTitle: "KOZELI AJANLAS • KIEGESZITO MEGALLO",
      nearbySubtitle: "Ajanlott kozeli kiegeszito latogatas",
      noNearbyText: "Szanjon boseges idot erre a kivalasztott helyszinre a tovabbutazas elott.",
      timeBudget: "IDOKERET ES LATOGATASI MENET",
      gettingThereLabel: "Odajutas",
      enjoyingVisitLabel: "Helyszini felfedezes",
      gettingBackLabel: "Visszaut",
      totalTimeLabel: "Teljes idokeret",
      approx: "Kb.",
      allowApprox: "Szamoljon kb.",
      notSpecified: "Rugalmas",
      moodOrbContext: "MOOD ORB SZEMELYRE SZABAS",
      knowBeforeYouGo: "HASZNOS TUDNIVALOK INDULAS ELOTT",
      culturalContext: "EGOHAJLAT ES KULTURALIS HATTER",
      typicalConditions: "Jellemzo idojari viszonyok ebben a honapban",
      travelEssentials: "IDEMO CONCIERGE ALAPINFORMACIOK",
      emergencyAssistance: "SEGELYHIVO",
      moneyPayment: "PENZNEM ES FIZETES",
      usefulPhrases: "HASZNOS KIFEJEZESEK",
      gettingThere: "KOZLEKEDES ES MEGKÖZELITES",
      afterYourVisitTitle: "A LATOGATAS UTAN",
      afterYourVisitCopy: "Frissitse a Mood Orb beallitasait, ha utazasi tempoja vagy hangulata valtozott."
    }
  };

  const getKnowBeforeYouGoBullets = (recItem: any, lang: string) => {
    const isSR = lang === 'sr';
    const isHU = lang === 'hu';
    const isDE = lang === 'de';
    const isRU = lang === 'ru';
    const isES = lang === 'es';
    
    const bulletsList: string[] = [];
    const categoryTips = getCategoryTips(recItem.category, lang);
    if (categoryTips && categoryTips[0]) {
      bulletsList.push(categoryTips[0]);
    }
    
    if (recItem.preferredTransport) {
      if (isSR) {
        bulletsList.push(`Preporuceni nacin transporta: ${recItem.preferredTransport}.`);
      } else if (isHU) {
        bulletsList.push(`Ajanlott kozlekedesi mod: ${recItem.preferredTransport}.`);
      } else if (isDE) {
        bulletsList.push(`Empfohlenes Transportmittel: ${recItem.preferredTransport}.`);
      } else if (isRU) {
        bulletsList.push(`Rekomenduemyj transport: ${recItem.preferredTransport}.`);
      } else if (isES) {
        bulletsList.push(`Transporte recomendado: ${recItem.preferredTransport}.`);
      } else {
        bulletsList.push(`Recommended mode of transport: ${recItem.preferredTransport}.`);
      }
    } else if (categoryTips && categoryTips[1]) {
      bulletsList.push(categoryTips[1]);
    }
    
    const defaultRegionLabel = activeCountryId === 'montenegro'
      ? (isSR ? 'Crna Gora' : isHU ? 'Montenegro' : isRU ? 'Chernogoriya' : 'Montenegro')
      : activeCountryId === 'croatia'
        ? (isSR ? 'Hrvatska' : isHU ? 'Horvatorszag' : isDE ? 'Kroatien' : isRU ? 'Horvatiya' : isES ? 'Croacia' : 'Croatia')
        : activeCountryId === 'hungary'
          ? (isSR ? 'Mađarska' : isHU ? 'Magyarorszag' : isDE ? 'Ungarn' : isRU ? 'Vengriya' : isES ? 'Hungría' : 'Hungary')
          : activeCountryId === 'turkey'
            ? (isSR ? 'Turska' : isHU ? 'Törökország' : isDE ? 'Türkei' : isRU ? 'Турция' : isES ? 'Turquía' : 'Turkey')
            : activeCountryId === 'spain'
              ? (isSR ? 'Španija' : isHU ? 'Spanyolország' : isDE ? 'Spanien' : isRU ? 'Испания' : isES ? 'España' : 'Spain')
              : activeCountryId === 'greece'
                ? (isSR ? 'Grčka' : isHU ? 'Görögország' : isDE ? 'Griechenland' : isRU ? 'Греция' : isES ? 'Grecia' : 'Greece')
                : activeCountryId === 'italy'
                  ? (isSR ? 'Italija' : isHU ? 'Olaszország' : isDE ? 'Italien' : isRU ? 'Италия' : isES ? 'Italia' : 'Italy')
                  : (isSR ? 'Srbija' : isHU ? 'Szerbia' : isDE ? 'Serbien' : isRU ? 'Serbiya' : 'Serbia');
    const locLabel = getLocalizedValue(recItem, 'location', lang) || recItem.location || defaultRegionLabel;
    if (isSR) {
      bulletsList.push(`Ova lokacija se nalazi u regiji ${locLabel}. Planirajte u skladu sa tim.`);
    } else if (isHU) {
      bulletsList.push(`Ez a helyszin a(z) ${locLabel} regioban talalhato. Tervezzen ennek megfeleloen.`);
    } else if (isDE) {
      bulletsList.push(`Dieser Ort befindet sich in der Region ${locLabel}. Planen Sie entsprechend.`);
    } else if (isRU) {
      bulletsList.push(`Eto mesto nahoditsya v regione ${locLabel}. Zaplanirujte zaranee.`);
    } else if (isES) {
      bulletsList.push(`Este lugar se encuentra en la region de ${locLabel}. Planifique en consecuencia.`);
    } else {
      bulletsList.push(`This location is situated in ${locLabel}. Please plan accordingly.`);
    }
    
    return bulletsList;
  };

  const formatDuration = (mins: number, lang: string): string => {
    const hrs = Math.floor(mins / 60);
    const m = mins % 60;
    if (lang === 'sr') {
      return hrs > 0 ? `${hrs}h ${m}m` : `${m}m`;
    } else if (lang === 'hu') {
      return hrs > 0 ? `${hrs} óra ${m} perc` : `${m} perc`;
    } else if (lang === 'de') {
      return hrs > 0 ? `${hrs} Std. ${m} Min.` : `${m} Min.`;
    } else if (lang === 'ru') {
      return hrs > 0 ? `${hrs} ch. ${m} min.` : `${m} min.`;
    } else if (lang === 'es') {
      return hrs > 0 ? `${hrs}h ${m}min` : `${m}min.`;
    } else if (lang === 'zh') {
      return hrs > 0 ? `${hrs}h ${m}m` : `${m}m`;
    } else {
      return hrs > 0 ? `${hrs}h ${m}m` : `${m}m`;
    }
  };

  const resolveCanonicalItemMedia = (recItem: any): { primaryMediaUrl: string; fallbackMediaUrl: string } => {
    const canonicalRec = (allRecommendations || []).find(
      (r: any) => String(r.id) === String(recItem.id)
    );
    const fallbackMediaUrl = canonicalRec?.image || recItem.image || '';
    const effectiveMediaApproval = canonicalRec?.mediaApproval ?? recItem.mediaApproval ?? null;
    const effectiveCandidateUrl =
      effectiveMediaApproval?.status === 'approved' && effectiveMediaApproval.approvedImageUrl
        ? effectiveMediaApproval.approvedImageUrl
        : (recItem.image || fallbackMediaUrl);
    const primaryMediaUrl = getApprovedPrimaryMedia(
      String(recItem.id),
      effectiveCandidateUrl,
      effectiveMediaApproval
    );
    return {
      primaryMediaUrl: primaryMediaUrl || fallbackMediaUrl,
      fallbackMediaUrl: fallbackMediaUrl || primaryMediaUrl
    };
  };

  const generatePdfDocument = async () => {
    if (scheduledItems.length === 0) return null;

    // Use direct current Mood Orb coordinates passed from state
    const pdfOrbitX = orbitX !== undefined ? orbitX : 0.5;
    const pdfOrbitY = orbitY !== undefined ? orbitY : 0.5;

    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    }) as any;

    const pageHeight = 297;
    const pageWidth = 210;

    // Use English fallback for Chinese Mandarin and Russian Cyrillic since jsPDF Helvetica doesn't support Chinese or Cyrillic fonts.
    const pdfLang = (language === 'zh' || language === 'ru') ? 'en' : language;
    await ensureUiTranslationLoaded(pdfLang);
    const activeT = TRANSLATIONS[pdfLang] || TRANSLATIONS['en'];
    const pL = pdfLabels[pdfLang] || pdfLabels['en'];
    const pdfLegs = resolveConsecutiveJourneyLegs(
      (scheduledItems || []) as ScheduledJourneyItem[],
      activeCountryId,
      pdfLang
    );

    const drawMoodField = (x: number, y: number, w: number, plotX: number, plotY: number, dotColor: number[], caption: string, lang: string, isUserMoodField: boolean = false) => {
      // 1. Draw outer border
      doc.setDrawColor(220, 218, 208); // light beige border
      doc.setFillColor(252, 251, 247); // off-white fill
      doc.setLineWidth(0.15);
      doc.rect(x, y, w, w, 'FD');

      // 2. Draw crosshairs
      doc.setDrawColor(235, 233, 224); // even lighter lines for grid
      doc.setLineWidth(0.12);
      doc.line(x, y + w / 2, x + w, y + w / 2); // horizontal
      doc.line(x + w / 2, y, x + w / 2, y + w); // vertical

      // 3. Draw Axis Labels
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(4.5);
      doc.setTextColor(140, 138, 125);

      const labelCalm = lang === 'sr' ? "Mirno" : lang === 'de' ? "Ruhig" : lang === 'ru' ? "Spokoyno" : lang === 'es' ? "Calma" : "Calm";
      const labelEnergetic = lang === 'sr' ? "Aktivno" : lang === 'de' ? "Energisch" : lang === 'ru' ? "Aktivno" : lang === 'es' ? "Energia" : "Energetic";
      const labelUrban = lang === 'sr' ? "Urbano" : lang === 'de' ? "Urban" : lang === 'ru' ? "Urbano" : lang === 'es' ? "Urbano" : "Urban";
      const labelNature = lang === 'sr' ? "Priroda" : lang === 'de' ? "Natur" : lang === 'ru' ? "Priroda" : lang === 'es' ? "Naturaleza" : "Nature";

      doc.text(sanitizePdfText(labelUrban), x + w / 2, y - 1, { align: 'center' });
      doc.text(sanitizePdfText(labelNature), x + w / 2, y + w + 2.2, { align: 'center' });
      doc.text(sanitizePdfText(labelCalm), x - 0.8, y + w / 2 + 0.6, { align: 'right' });
      doc.text(sanitizePdfText(labelEnergetic), x + w + 0.8, y + w / 2 + 0.6, { align: 'left' });

      // 4. Draw Caption above Urban label
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(4.8);
      doc.setTextColor(30, 46, 32); // deep forest green
      const wrappedCaption = doc.splitTextToSize(sanitizePdfText(caption.toUpperCase()), w + 8);
      const captionY = y - 3.5 - (wrappedCaption.length - 1) * 2;
      doc.text(wrappedCaption, x + w / 2, captionY, { align: 'center' });

      if (isUserMoodField) {
        const r = 2.05;
        const dialR = r - 0.22;

        doc.setFillColor(255, 255, 255);
        doc.circle(plotX, plotY, r + 0.15, 'F');

        doc.setDrawColor(140, 138, 125);
        doc.setFillColor(15, 23, 30);
        doc.setLineWidth(0.24);
        doc.circle(plotX, plotY, r, 'FD');

        doc.setFillColor(15, 23, 42);
        doc.circle(plotX, plotY, dialR, 'F');

        const numSegments = 16;
        const baseAngle = -22 * Math.PI / 180;
        doc.setFillColor(225, 29, 72);
        for (let i = 0; i < numSegments; i++) {
          const angle1 = baseAngle + (i * Math.PI / numSegments);
          const angle2 = baseAngle + ((i + 1) * Math.PI / numSegments);
          doc.triangle(
            plotX, plotY,
            plotX + dialR * Math.cos(angle1), plotY + dialR * Math.sin(angle1),
            plotX + dialR * Math.cos(angle2), plotY + dialR * Math.sin(angle2),
            'F'
          );
        }

        doc.setDrawColor(241, 245, 249);
        doc.setLineWidth(0.06);
        doc.line(
          plotX + dialR * Math.cos(baseAngle),
          plotY + dialR * Math.sin(baseAngle),
          plotX - dialR * Math.cos(baseAngle),
          plotY - dialR * Math.sin(baseAngle)
        );

        doc.setFillColor(0, 240, 255);
        const triApexY = plotY - dialR + 0.12;
        doc.triangle(
          plotX, triApexY,
          plotX - 0.22, triApexY - 0.4,
          plotX + 0.22, triApexY - 0.4,
          'F'
        );

        const markerDist = dialR - 0.32;
        doc.circle(plotX + markerDist, plotY, 0.12, 'F');
        doc.circle(plotX, plotY + markerDist, 0.12, 'F');
        doc.circle(plotX - markerDist, plotY, 0.12, 'F');

        const hrAngle = -140 * Math.PI / 180;
        doc.setDrawColor(244, 244, 245);
        doc.setLineWidth(0.18);
        doc.line(plotX, plotY, plotX + (dialR * 0.48) * Math.cos(hrAngle), plotY + (dialR * 0.48) * Math.sin(hrAngle));
        doc.setFillColor(244, 244, 245);
        doc.circle(plotX + (dialR * 0.32) * Math.cos(hrAngle), plotY + (dialR * 0.32) * Math.sin(hrAngle), 0.18, 'F');

        const minAngle = 35 * Math.PI / 180;
        doc.setLineWidth(0.12);
        doc.line(plotX, plotY, plotX + (dialR * 0.72) * Math.cos(minAngle), plotY + (dialR * 0.72) * Math.sin(minAngle));

        const secAngle = 215 * Math.PI / 180;
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.04);
        doc.line(plotX, plotY, plotX + (dialR * 0.8) * Math.cos(secAngle), plotY + (dialR * 0.8) * Math.sin(secAngle));
        doc.setFillColor(0, 240, 255);
        doc.circle(plotX + (dialR * 0.58) * Math.cos(secAngle), plotY + (dialR * 0.58) * Math.sin(secAngle), 0.14, 'F');

        doc.setFillColor(255, 255, 255);
        doc.circle(plotX, plotY, 0.24, 'F');
      } else {
        doc.setFillColor(255, 255, 255);
        doc.circle(plotX, plotY, 1.1, 'F');

        doc.setFillColor(dotColor[0], dotColor[1], dotColor[2]);
        doc.circle(plotX, plotY, 0.75, 'F');
      }
    };

    for (let idx = 0; idx < scheduledItems.length; idx++) {
      if (idx > 0) {
        doc.addPage();
      }

      const item = scheduledItems[idx];
      
      const testDate = parseLocalCalendarDate(item.scheduledDate) ?? new Date(2027, 5, 15);
      const year = testDate.getFullYear();
      const month = testDate.getMonth();
      const day = testDate.getDate();

      const monthsEN = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
      const monthsSR = ['JANUAR', 'FEBRUAR', 'MART', 'APRIL', 'MAJ', 'JUN', 'JUL', 'AVGUST', 'SEPTEMBAR', 'OKTOBAR', 'NOVEMBAR', 'DECEMBAR'];
      const monthLabel = pdfLang === 'sr' ? monthsSR[month] : monthsEN[month];

      // 1. Draw elegant IDEMO background watermark
      drawIdemoWatermark(doc, pageWidth / 2, pageHeight / 2, 2.1);

      // --- 1. MASTHEAD & MAGAZINE HEADER (Y: 10 – 29 mm) ---
      doc.setFillColor(30, 46, 32); // Deep emerald forest (#1E2E20)
      doc.rect(15, 10, 180, 19, 'F');

      // Gold top accent stripe (Warm Gold #C5A059)
      doc.setFillColor(197, 160, 89);
      doc.rect(15, 10, 180, 1.2, 'F');
      
      // Eyebrow with decorative bullet
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.8);
      doc.setTextColor(197, 160, 89);
      doc.text(sanitizePdfText(pL.mastheadEyebrow || 'IDEMO BESPOKE TRAVEL BRIEF • PRIVATE CONCIERGE DOSSIER'), 20, 15);

      // Main Masthead Title in Serif luxury
      doc.setFont('times', 'bold');
      doc.setFontSize(12.5);
      doc.setTextColor(250, 249, 245);
      doc.text(sanitizePdfText(pL.title), 20, 21.2);
      
      // Subtitle
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(174, 187, 175);
      doc.text(sanitizePdfText(pL.subtitle.toUpperCase()), 20, 25.5);

      // Right Side Header Metadata (Date & Item number with gold frame)
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(250, 249, 245);
      doc.text(`${day} ${monthLabel} ${year}`, 190, 17.2, { align: 'right' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(197, 160, 89);
      doc.text(`${pL.planItem.toUpperCase()} ${idx + 1} / ${scheduledItems.length}`, 190, 24, { align: 'right' });

      // Oxblood Dividing Line under header
      doc.setDrawColor(138, 31, 31); // Oxblood (#8A1F1F)
      doc.setLineWidth(0.5);
      doc.line(15, 29, 195, 29);

      let titleVal = sanitizePdfText(getLocalizedValue(item, 'title', pdfLang) || item.title || '');
      if (item.isAvailable === false) {
        const unavailableTag = pdfLang === 'sr' ? '[Arhivirano]' : '[Archived]';
        titleVal = `${unavailableTag} ${titleVal}`;
      }
      const locationVal = sanitizePdfText(getLocalizedValue(item, 'location', pdfLang) || item.location || '');
      const categoryVal = sanitizePdfText(formatCategory(item.category, activeT) || item.category || '');

      // --- 2. HERO FEATURE ROW (Y: 31.5 – 83.5 mm, Height: 52mm) ---
      // LEFT: Hero Photo of Recommendation (X: 15, Y: 31.5, W: 88, H: 52)
      doc.setFillColor(252, 251, 248);
      doc.setDrawColor(220, 218, 208);
      doc.setLineWidth(0.3);
      doc.rect(15, 31.5, 88, 52, 'FD');

      const { primaryMediaUrl, fallbackMediaUrl } = resolveCanonicalItemMedia(item);
      let imgBase64: string | null = null;
      if (primaryMediaUrl || fallbackMediaUrl) {
        imgBase64 = await urlToBase64Cover(primaryMediaUrl || fallbackMediaUrl, 87, 51, fallbackMediaUrl);
      }

      if (imgBase64) {
        try {
          doc.addImage(imgBase64, 'PNG', 15.5, 32, 87, 51);
        } catch {
          drawCompassFallback(doc, 15, 31.5, 88, 52);
        }
      } else {
        drawCompassFallback(doc, 15, 31.5, 88, 52);
      }

      // Re-stroke double luxury border over photo
      doc.setDrawColor(220, 218, 208);
      doc.setLineWidth(0.35);
      doc.rect(15, 31.5, 88, 52, 'D');
      doc.setDrawColor(245, 243, 237);
      doc.setLineWidth(0.15);
      doc.rect(15.8, 32.3, 86.4, 50.4, 'D');

      // Category Pill on Photo bottom-left
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.8);
      const catW = doc.getTextWidth(categoryVal.toUpperCase()) + 6;
      doc.setFillColor(30, 46, 32);
      doc.rect(17, 76.5, catW, 5.2, 'F');
      doc.setDrawColor(197, 160, 89);
      doc.setLineWidth(0.2);
      doc.rect(17, 76.5, catW, 5.2, 'D');
      doc.setTextColor(250, 249, 245);
      doc.text(categoryVal.toUpperCase(), 20, 80.2);

      // Distinction Badge Pill on Photo top-right (Silver / Gold / Platinum reference)
      if (item.badge) {
        const badgeType = String(item.badge).toLowerCase();
        let badgeLabel = 'SILVER CURATION';
        let badgeFill = [241, 245, 249];
        let badgeBorder = [148, 163, 184];
        let badgeTextCol = [15, 23, 42];
        if (badgeType === 'gold') {
          badgeLabel = 'GOLD SELECTION';
          badgeFill = [254, 243, 199];
          badgeBorder = [217, 119, 6];
          badgeTextCol = [120, 53, 15];
        } else if (badgeType === 'platinum') {
          badgeLabel = 'PLATINUM EXCLUSIVE';
          badgeFill = [224, 231, 255];
          badgeBorder = [67, 56, 202];
          badgeTextCol = [30, 27, 75];
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.5);
        const badgeW = doc.getTextWidth(badgeLabel) + 6;
        doc.setFillColor(badgeFill[0], badgeFill[1], badgeFill[2]);
        doc.setDrawColor(badgeBorder[0], badgeBorder[1], badgeBorder[2]);
        doc.setLineWidth(0.35);
        doc.roundedRect(101 - badgeW, 33.5, badgeW, 5.2, 0.8, 0.8, 'FD');
        doc.setTextColor(badgeTextCol[0], badgeTextCol[1], badgeTextCol[2]);
        doc.text(badgeLabel, 101 - badgeW + 3, 37.2);
      }

      // RIGHT: Destination Briefing Card (X: 107, Y: 31.5, W: 88, H: 52)
      doc.setFillColor(252, 251, 248);
      doc.setDrawColor(220, 218, 208);
      doc.setLineWidth(0.3);
      doc.rect(107, 31.5, 88, 52, 'FD');

      // Left Gold accent bar
      doc.setFillColor(197, 160, 89);
      doc.rect(107, 31.5, 1.4, 52, 'F');

      // Eyebrow
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.6);
      doc.setTextColor(140, 138, 125);
      doc.text('IDEMO CURATED DESTINATION', 111, 36.5);

      // Title
      doc.setFont('times', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(30, 46, 32);
      const wrappedTitle = doc.splitTextToSize(titleVal, 80);
      doc.text(wrappedTitle, 111, 42);

      const titleHeightOffset = (wrappedTitle.length - 1) * 4.5;

      // Location
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(92, 94, 84);
      doc.text(sanitizePdfText(`📍 ${locationVal}`), 111, 48 + titleHeightOffset);

      // 4-item Key Metrics Grid (2 columns x 2 rows)
      const pdfItemLeg = pdfLegs.get(String(item.id).trim()) || null;
      const pdfLegSummary = pdfItemLeg?.hasExplicitJourneyContext
        ? formatLegTravelSummary(pdfItemLeg, pdfLang, activeT, true)
        : '';
      const pdfReturnSummary =
        pdfItemLeg?.hasExplicitJourneyContext && pdfItemLeg.returnLeg
          ? formatReturnLegSummary(pdfItemLeg, pdfLang, activeT, true)
          : '';
      const metricsStartY = 54 + titleHeightOffset;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(30, 46, 32);
      doc.text('Transit Mode:', 111, metricsStartY);
      doc.text('Journey Time:', 153, metricsStartY);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(92, 94, 84);
      doc.text(sanitizePdfText(item.preferredTransport || 'Car / Regional Transit'), 111, metricsStartY + 4);
      const safePdfTravelTime = resolvePrivacySafeExportTravelTime(pdfLegSummary, item.travelTime);
      doc.text(
        sanitizePdfText(safePdfTravelTime || 'Flexible'),
        153,
        metricsStartY + 4
      );

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 46, 32);
      doc.text('Investment:', 111, metricsStartY + 9.5);
      doc.text('GPS Location:', 153, metricsStartY + 9.5);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(92, 94, 84);
      doc.text(sanitizePdfText((item.estimatedCost ? getLocalizedValue(item, 'estimatedCost', pdfLang) : '') || 'Curated Experience'), 111, metricsStartY + 13.5);
      const gpsString = item.coordinates
        ? `${item.coordinates.lat.toFixed(2)}°N, ${item.coordinates.lng.toFixed(2)}°E`
        : 'Geolocated';
      doc.text(gpsString, 153, metricsStartY + 13.5);

      // Date Tag
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      doc.setTextColor(138, 31, 31);
      doc.text(`📅 ${day} ${monthLabel} ${year} • ${getInvariantBrandName(activeCountryId)} Concierge`, 111, 81.5);

      // --- EDITORIAL DIVIDING LINE (Y: 85.5 mm) ---
      doc.setDrawColor(220, 218, 208);
      doc.setLineWidth(0.3);
      doc.line(15, 85.5, 195, 85.5);

      // Retrieve Descriptions & Insider Tips
      const descVal = sanitizePdfText(
        getLocalizedValue(item, 'shortDescription', pdfLang) ||
        getLocalizedValue(item, 'longDescription', pdfLang) ||
        item.shortDescription ||
        item.longDescription ||
        ''
      );

      const insiderTipVal = sanitizePdfText(
        resolveLocalizedPlanField(item, 'insiderTip', pdfLang)
      );

      const bestTimeVal = sanitizePdfText(
        resolveLocalizedPlanField(item, 'bestTimeToVisit', pdfLang)
      );

      // Companion Recommendation (Nearby Consideration)
      const companionData = findCompanionRecommendation(item);
      const companionItem = companionData?.item;
      const companionDistance = companionData?.distance;

      // Durations
      const dynamicItemTravelTime = safePdfTravelTime;
      const hasTravelTime = !!dynamicItemTravelTime && dynamicItemTravelTime.trim().length > 0;
      const travelTimeText = hasTravelTime ? dynamicItemTravelTime : pL.notSpecified;
      const returnTravelTimeText = pdfReturnSummary || travelTimeText;
      const hasVisitDuration = (typeof item.recommendedVisitDuration === 'number' && item.recommendedVisitDuration > 0) || (!!item.duration && item.duration.trim().length > 0);
      const visitDurationText = (typeof item.recommendedVisitDuration === 'number' && item.recommendedVisitDuration > 0)
        ? formatDuration(item.recommendedVisitDuration, pdfLang)
        : (item.duration ? getLocalizedValue(item, 'duration', pdfLang) : localizeDurationExpression('2-3 hours', pdfLang));

      // --- 3. DUAL-COLUMN MAGAZINE SPREAD (Y: 87.5 – 226 mm) ---

      // LEFT COLUMN: X = 15, Width = 88mm
      // 1. Curator's Story
      doc.setFont('times', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 46, 32);
      doc.text(sanitizePdfText(pL.curatorBrief), 15, 91);
      doc.setDrawColor(220, 218, 208);
      doc.setLineWidth(0.2);
      doc.line(15, 92.5, 103, 92.5);

      doc.setFont('times', 'italic');
      doc.setFontSize(7.2);
      doc.setTextColor(60, 62, 54);
      const wrappedDesc = doc.splitTextToSize(descVal, 87);
      const slicedDesc = wrappedDesc.slice(0, 3);
      doc.text(slicedDesc, 15, 96.5);

      // 2. Useful Tips & Insider Guidance Card (Prominent Magazine Callout)
      const tipCardY = 111;
      const tipCardH = 34;
      doc.setFillColor(250, 248, 242);
      doc.setDrawColor(225, 220, 205);
      doc.setLineWidth(0.25);
      doc.rect(15, tipCardY, 88, tipCardH, 'FD');

      // Gold left border accent
      doc.setFillColor(197, 160, 89);
      doc.rect(15, tipCardY, 1.4, tipCardH, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(138, 31, 31); // Oxblood star & header
      doc.text(sanitizePdfText(`★ ${pL.insiderTipTitle}`), 19, tipCardY + 5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(35, 37, 30);
      const wrappedTip = doc.splitTextToSize(insiderTipVal, 81);
      doc.text(wrappedTip.slice(0, 3), 19, tipCardY + 9.5);

      // Divider inside tip card
      doc.setDrawColor(230, 225, 215);
      doc.setLineWidth(0.2);
      doc.line(19, tipCardY + 23, 99, tipCardY + 23);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      doc.setTextColor(92, 94, 84);
      doc.text(sanitizePdfText(`${pL.bestTimeToVisitTitle}: ${bestTimeVal}`), 19, tipCardY + 28);

      // 3. Time Budget & Visit Flow
      const budgetStartY = 149;
      doc.setFont('times', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 46, 32);
      doc.text(sanitizePdfText(pL.timeBudget), 15, budgetStartY);
      doc.setDrawColor(220, 218, 208);
      doc.setLineWidth(0.2);
      doc.line(15, budgetStartY + 1.5, 103, budgetStartY + 1.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(92, 94, 84);
      doc.text(sanitizePdfText(`${pL.gettingThereLabel}:`), 15, budgetStartY + 6);
      doc.setFont('helvetica', 'normal');
      doc.text(sanitizePdfText(`${pL.approx} ${travelTimeText}`), 45, budgetStartY + 6);

      doc.setFont('helvetica', 'bold');
      doc.text(sanitizePdfText(`${pL.enjoyingVisitLabel}:`), 15, budgetStartY + 11);
      doc.setFont('helvetica', 'normal');
      doc.text(sanitizePdfText(`${pL.approx} ${visitDurationText}`), 45, budgetStartY + 11);

      doc.setFont('helvetica', 'bold');
      doc.text(sanitizePdfText(`${pL.gettingBackLabel}:`), 15, budgetStartY + 16);
      doc.setFont('helvetica', 'normal');
      doc.text(
        sanitizePdfText(
          pdfReturnSummary ? returnTravelTimeText : `${pL.allowApprox} ${returnTravelTimeText}`
        ),
        45,
        budgetStartY + 16
      );

      const hasNumericDurations = typeof item.travelTimeMinutes === 'number' && typeof item.recommendedVisitDuration === 'number' && item.travelTimeMinutes > 0 && item.recommendedVisitDuration > 0;
      if (hasNumericDurations) {
        const totalMins = item.travelTimeMinutes * 2 + item.recommendedVisitDuration;
        const totalDurationText = formatDuration(totalMins, pdfLang);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 46, 32);
        doc.text(sanitizePdfText(`${pL.totalTimeLabel}:`), 15, budgetStartY + 21);
        doc.text(sanitizePdfText(`${pL.approx} ${totalDurationText}`), 45, budgetStartY + 21);
      }

      // 4. Mood Orbit Context & Spatial Calibration
      const moodSectionY = 176;
      doc.setFont('times', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 46, 32);
      doc.text(sanitizePdfText(pL.moodOrbContext), 15, moodSectionY);
      doc.setDrawColor(220, 218, 208);
      doc.setLineWidth(0.2);
      doc.line(15, moodSectionY + 1.5, 103, moodSectionY + 1.5);

      const hasRecCoords = 
        typeof item.coordinateX === 'number' && 
        typeof item.coordinateY === 'number' && 
        !isNaN(item.coordinateX) && 
        !isNaN(item.coordinateY) && 
        isFinite(item.coordinateX) && 
        isFinite(item.coordinateY);

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(6.2);
      doc.setTextColor(92, 94, 84);
      const moodSummaryText = pdfLang === 'sr'
        ? "Kalibrisano prema vasem profilu putovanja i koordinatama ambijenta."
        : "Personalized spatial resonance matching your travel pace and ambiance.";
      doc.text(sanitizePdfText(moodSummaryText), 15, moodSectionY + 6);

      const caption1 = pdfLang === 'sr' ? "Vas Mood Orb" : pdfLang === 'de' ? "Ihr Mood Orb" : pdfLang === 'ru' ? "Vash Mood Orb" : pdfLang === 'es' ? "Su Mood Orb" : "Your Mood Orb";
      const caption2 = pdfLang === 'sr' ? "Odrediste" : pdfLang === 'de' ? "Reiseziel" : pdfLang === 'ru' ? "Cel`" : pdfLang === 'es' ? "Destino" : "Destination";

      // Dual 2D Mood fields
      const plotX1 = 28 + pdfOrbitX * 14;
      const plotY1 = moodSectionY + 13 + pdfOrbitY * 14;
      drawMoodField(28, moodSectionY + 13, 14, plotX1, plotY1, [30, 46, 32], caption1, pdfLang, true);

      if (hasRecCoords) {
        const normX = (item.coordinateX + 5) / 10;
        const normY = (5 - item.coordinateY) / 10;
        const plotX2 = 68 + normX * 14;
        const plotY2 = moodSectionY + 13 + normY * 14;
        drawMoodField(68, moodSectionY + 13, 14, plotX2, plotY2, [138, 31, 31], caption2, pdfLang);
      }

      // RIGHT COLUMN: X = 107, Width = 88mm
      // 1. Nearby Consideration & Companion Stop
      const nearbyCardY = 88;
      const nearbyCardH = 43;
      doc.setFillColor(252, 251, 247);
      doc.setDrawColor(220, 218, 208);
      doc.setLineWidth(0.25);
      doc.rect(107, nearbyCardY, 88, nearbyCardH, 'FD');

      // Top Oxblood bar
      doc.setFillColor(138, 31, 31);
      doc.rect(107, nearbyCardY, 88, 0.8, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(138, 31, 31);
      doc.text(sanitizePdfText(pL.nearbyTitle), 110, nearbyCardY + 4.8);

      if (companionItem && typeof companionDistance === 'number') {
        const compTitle = sanitizePdfText(getLocalizedValue(companionItem, 'title', pdfLang) || companionItem.title || '');
        const compCat = sanitizePdfText(formatCategory(companionItem.category, activeT) || companionItem.category || '');
        const compDesc = sanitizePdfText(getLocalizedValue(companionItem, 'shortDescription', pdfLang) || companionItem.shortDescription || '');

        doc.setFont('times', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(30, 46, 32);
        doc.text(compTitle, 110, nearbyCardY + 10.5);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.2);
        doc.setTextColor(197, 160, 89);
        const compDistText = `${compCat.toUpperCase()} • ${companionDistance.toFixed(1)} KM ${pdfLang === 'sr' ? 'UDALJENO' : 'AWAY'} (~${Math.max(5, Math.round(companionDistance * 2))} MIN)`;
        doc.text(compDistText, 110, nearbyCardY + 15);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.6);
        doc.setTextColor(92, 94, 84);
        const wrappedCompDesc = doc.splitTextToSize(compDesc, 82);
        doc.text(wrappedCompDesc.slice(0, 3), 110, nearbyCardY + 19.5);

        doc.setFont('helvetica', 'italic');
        doc.setFontSize(5.8);
        doc.setTextColor(140, 138, 125);
        const compTip = pdfLang === 'sr'
          ? "Preporuceno za prosirenje rute ili opusteni predah u neposrednoj blizini."
          : "Recommended pairing for an extended day journey or authentic regional break.";
        doc.text(sanitizePdfText(compTip), 110, nearbyCardY + 38);
      } else {
        doc.setFont('times', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(30, 46, 32);
        doc.text(pdfLang === 'sr' ? 'Regionalni ambijent i priroda' : 'Regional Surroundings & Ambiance', 110, nearbyCardY + 11);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.8);
        doc.setTextColor(92, 94, 84);
        const wrappedNoNearby = doc.splitTextToSize(sanitizePdfText(pL.noNearbyText), 82);
        doc.text(wrappedNoNearby, 110, nearbyCardY + 17);
      }

      // 2. Know Before You Go
      const knowStartY = 135;
      doc.setFont('times', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 46, 32);
      doc.text(sanitizePdfText(pL.knowBeforeYouGo), 107, knowStartY);
      doc.setDrawColor(220, 218, 208);
      doc.setLineWidth(0.2);
      doc.line(107, knowStartY + 1.5, 195, knowStartY + 1.5);

      const knowBullets = getKnowBeforeYouGoBullets(item, pdfLang);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(92, 94, 84);
      let knowY = knowStartY + 6;
      knowBullets.slice(0, 3).forEach(bullet => {
        const wrappedBullet = doc.splitTextToSize(sanitizePdfText(`• ${bullet}`), 86);
        doc.text(wrappedBullet, 107, knowY);
        knowY += (wrappedBullet.length * 3.6) + 1.2;
      });

      // 3. Climate & Cultural Context
      const climateStartY = 166;
      doc.setFont('times', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 46, 32);
      doc.text(sanitizePdfText(pL.culturalContext), 107, climateStartY);
      doc.setDrawColor(220, 218, 208);
      doc.setLineWidth(0.2);
      doc.line(107, climateStartY + 1.5, 195, climateStartY + 1.5);

      const wx = getWeatherForecast(month, pdfLang);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(30, 46, 32);
      doc.text(sanitizePdfText(`Average monthly temperature: ${wx.tempRange}`), 107, climateStartY + 6);

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(6.5);
      doc.setTextColor(92, 94, 84);
      const wrappedAdvise = doc.splitTextToSize(sanitizePdfText(wx.advise), 86);
      doc.text(wrappedAdvise.slice(0, 2), 107, climateStartY + 10.5);

      // Verified Cultural Fact
      const hasVerifiedFact = !!(item.fact && typeof item.fact === 'string' && item.fact.trim() !== '' && !item.fact.includes('[fact]') && !item.fact.includes('[') && item.whyItMatters && typeof item.whyItMatters === 'string' && item.whyItMatters.trim() !== '');
      if (hasVerifiedFact) {
        const factBoxY = climateStartY + 19;
        doc.setDrawColor(220, 218, 208);
        doc.setFillColor(252, 251, 247);
        doc.setLineWidth(0.2);
        doc.rect(107, factBoxY, 88, 19, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.8);
        doc.setTextColor(138, 31, 31);
        doc.text('HERITAGE INSIGHT', 109, factBoxY + 3.8);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.2);
        doc.setTextColor(92, 94, 84);
        let factText = sanitizePdfText(getLocalizedValue(item, 'fact', pdfLang) || item.fact || '');
        const wrappedFact = doc.splitTextToSize(factText, 84);
        doc.text(wrappedFact.slice(0, 3), 109, factBoxY + 7.5);
      }

      // 4. After Your Visit
      const afterVisitY = 210;
      doc.setFont('times', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(30, 46, 32);
      doc.text(sanitizePdfText(pL.afterYourVisitTitle), 107, afterVisitY);
      doc.setDrawColor(220, 218, 208);
      doc.setLineWidth(0.2);
      doc.line(107, afterVisitY + 1.5, 195, afterVisitY + 1.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(92, 94, 84);
      const wrappedAfterVisit = doc.splitTextToSize(sanitizePdfText(pL.afterYourVisitCopy), 86);
      doc.text(wrappedAfterVisit.slice(0, 2), 107, afterVisitY + 5.5);

      // --- 4. CONCIERGE ESSENTIALS TRAY (Y: 228 – 267 mm, Height: 39mm) ---
      const essentialsY = 227;
      doc.setFont('times', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 46, 32);
      doc.text(sanitizePdfText(pL.travelEssentials), 15, essentialsY);
      doc.setDrawColor(220, 218, 208);
      doc.setLineWidth(0.2);
      doc.line(15, essentialsY + 1.5, 195, essentialsY + 1.5);

      const colY = essentialsY + 5;
      const colHeight = 31;
      const cardWidth = 42.5;
      const gap = 3.3;

      // Draw 4 cards
      for (let c = 0; c < 4; c++) {
        const colX = 15 + c * (cardWidth + gap);
        doc.setFillColor(252, 251, 248);
        doc.setDrawColor(220, 218, 208);
        doc.setLineWidth(0.25);
        doc.rect(colX, colY, cardWidth, colHeight, 'FD');
      }

      // Card 1: EMERGENCY
      const colX1 = 15;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(138, 31, 31);
      doc.text(sanitizePdfText(pL.emergencyAssistance), colX1 + 3, colY + 5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('112', colX1 + 3, colY + 12);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.setTextColor(92, 94, 84);
      const activePdfCountryConfig = getCountryConfig(activeCountryId);
      const emDesc = activeCountryId === 'croatia'
        ? (pdfLang === 'sr'
            ? 'Univerzalni broj za hitne slucajeve sirom Hrvatske (112; pomoc na moru 195).'
            : 'Universal emergency dispatch throughout Croatia (112; Sea Rescue 195).')
        : activeCountryId === 'hungary'
          ? (pdfLang === 'sr'
              ? 'Univerzalni broj za hitne slucajeve sirom Madjarske (112 / 107 / 105 / 104).'
              : 'Universal emergency dispatch throughout Hungary (112 / 107 / 105 / 104).')
          : activeCountryId === 'spain'
            ? (pdfLang === 'sr'
                ? 'Univerzalni broj za hitne slucajeve sirom Spanije (112 / 091 Policija / 061 Hitna pomoc).'
                : 'Universal emergency dispatch throughout Spain (112 / 091 Police / 061 Medical).')
            : activeCountryId === 'greece'
              ? (pdfLang === 'sr'
                  ? 'Univerzalni broj za hitne slucajeve sirom Grcke (112 / 100 Policija / 166 Hitna / 108 Obalska straza).'
                  : 'Universal emergency dispatch throughout Greece (112 / 100 Police / 166 Medical / 108 Coast Guard).')
              : activeCountryId === 'turkey'
                ? (pdfLang === 'sr'
                    ? 'Univerzalni broj za hitne slucajeve sirom Turske (112 objedinjeni broj za policiju, hitnu pomoc i vatrogasce).'
                    : 'Universal emergency dispatch throughout Turkey (112 unified police, medical, fire, and coast guard).')
                : activeCountryId === 'italy'
                  ? (pdfLang === 'sr'
                      ? 'Univerzalni broj za hitne slucajeve sirom Italije (112 / 118 Hitna pomoc / 113 Policija).'
                      : 'Universal emergency dispatch throughout Italy (112 unified / 118 Medical / 113 Police).')
                  : activeCountryId === 'montenegro'
                ? (pdfLang === 'sr'
                    ? 'Univerzalni broj za hitne slucajeve sirom Crne Gore (112 / 122).'
                    : 'Universal emergency dispatch throughout Montenegro (112 / 122).')
                : isNonSerbiaPlan
                  ? `Universal emergency dispatch throughout ${activePdfCountryConfig.brandTitle.replace(/^IDEMO\s+/i, '')} (112).`
                  : (pdfLang === 'sr'
                      ? 'Univerzalni broj za hitne slucajeve u celoj Srbiji.'
                      : 'Universal emergency dispatch throughout Serbia.');
      doc.text(doc.splitTextToSize(sanitizePdfText(emDesc), 36.5), colX1 + 3, colY + 17);

      // Card 2: MONEY
      const colX2 = 15 + (cardWidth + gap);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(30, 46, 32);
      doc.text(sanitizePdfText(pL.moneyPayment), colX2 + 3, colY + 5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(activePdfCountryConfig.currencyCode || (isNonSerbiaPlan ? 'EUR' : 'RSD'), colX2 + 3, colY + 12);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.setTextColor(92, 94, 84);
      const moneyDesc = activeCountryId === 'croatia'
        ? (pdfLang === 'sr'
            ? 'Euro (EUR). Kartice se prihvacaju; ponesite gotovinu za konobe i otoke.'
            : 'Euro (EUR). Cards widely accepted; carry small Euro notes for konobas and islands.')
        : activeCountryId === 'hungary'
          ? (pdfLang === 'sr'
              ? 'Madjarska forinta (HUF). Kartice se prihvataju; uvek birajte naplatu u HUF.'
              : 'Hungarian Forint (HUF). Cards widely accepted; always pay in HUF on terminals.')
          : activeCountryId === 'spain'
            ? (pdfLang === 'sr'
                ? 'Evro (EUR). Kartice se prihvataju skoro svuda; ponesite sitnije novcanice za pijace i tapas barove.'
                : 'Euro (EUR). Contactless cards accepted widely; carry small notes for markets and tapas bars.')
            : activeCountryId === 'greece'
              ? (pdfLang === 'sr'
                  ? 'Evro (EUR). Kartice se prihvataju sirom Grcke; ponesite sitnije novcanice za taverne, kioske i ostrva.'
                  : 'Euro (EUR). Contactless cards accepted widely; carry small notes for tavernas, kiosks, and islands.')
              : activeCountryId === 'turkey'
                ? (pdfLang === 'sr'
                    ? 'Turska lira (TRY). Kartice se prihvataju svuda u gradovima; uvek birajte naplatu u TRY i ponesite kes za bazare i cajdzinice.'
                    : 'Turkish Lira (TRY). Contactless cards widely accepted; always pay in TRY on terminals and carry cash for bazaars and tea houses.')
                : activeCountryId === 'italy'
                  ? (pdfLang === 'sr'
                      ? 'Evro (EUR). Kartice su obavezne svuda; coperto (2-5 EUR) je standardna naknada za sto u restoranima.'
                      : 'Euro (EUR). Contactless cards accepted nationwide; coperto (2-5 EUR) is a standard table charge at sit-down restaurants.')
                  : activeCountryId === 'montenegro'
                ? (pdfLang === 'sr'
                    ? 'Evro (EUR). Kartice se prihvataju; ponesite kes za konobe i camce.'
                    : 'Euro (EUR). Cards widely accepted; carry small Euro notes for konobas and boats.')
                : isNonSerbiaPlan
                  ? `${activePdfCountryConfig.currencyCode || 'EUR'}. Contactless cards widely accepted; carry small local notes for markets.`
                  : (pdfLang === 'sr'
                      ? 'Srpski dinar. Kartice se prihvataju, ponesite kes za pijace.'
                      : 'Serbian Dinar. Cards widely accepted; carry cash for artisan markets.');
      doc.text(doc.splitTextToSize(sanitizePdfText(moneyDesc), 36.5), colX2 + 3, colY + 17);

      // Card 3: USEFUL LOCAL PHRASES
      const colX3 = 15 + 2 * (cardWidth + gap);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(30, 46, 32);
      doc.text(sanitizePdfText(pL.usefulPhrases), colX3 + 3, colY + 5);

      const phrase1 = activeCountryId === 'hungary' ? 'Jo napot' : activeCountryId === 'spain' ? 'Buenos dias' : activeCountryId === 'greece' ? 'Kalimera' : activeCountryId === 'turkey' ? 'Merhaba' : activeCountryId === 'italy' ? 'Buongiorno' : (activeCountryId === 'serbia' || activeCountryId === 'montenegro' || activeCountryId === 'croatia') ? 'Dobar dan' : 'Good day';
      const phrase2 = activeCountryId === 'hungary' ? 'Koszonom' : activeCountryId === 'spain' ? 'Gracias' : activeCountryId === 'greece' ? 'Efharisto' : activeCountryId === 'turkey' ? 'Tesekkur ederim' : activeCountryId === 'italy' ? 'Grazie' : (activeCountryId === 'serbia' || activeCountryId === 'montenegro' || activeCountryId === 'croatia') ? 'Hvala' : 'Thank you';
      const phrase3 = activeCountryId === 'hungary' ? 'A szamlat kerem' : activeCountryId === 'spain' ? 'La cuenta, por favor' : activeCountryId === 'greece' ? 'Ton logariasmo, parakalo' : activeCountryId === 'turkey' ? 'Hesap, lutfen' : activeCountryId === 'italy' ? 'Il conto, per favore' : (activeCountryId === 'serbia' || activeCountryId === 'montenegro' || activeCountryId === 'croatia') ? 'Racun, molim' : 'The bill, please';

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.8);
      doc.text(phrase1, colX3 + 3, colY + 10);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.2);
      doc.text('— Good day', colX3 + 3, colY + 12.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.8);
      doc.text(phrase2, colX3 + 3, colY + 16.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.2);
      doc.text('— Thank you', colX3 + 3, colY + 19);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.8);
      doc.text(phrase3, colX3 + 3, colY + 23);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.2);
      doc.text('— Bill, please', colX3 + 3, colY + 25.5);

      // Card 4: TRANSIT & ACCESS
      const colX4 = 15 + 3 * (cardWidth + gap);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(30, 46, 32);
      doc.text(sanitizePdfText(pL.gettingThere), colX4 + 3, colY + 5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.8);
      doc.setTextColor(92, 94, 84);
      doc.text('Transport:', colX4 + 3, colY + 10);
      doc.setFont('helvetica', 'normal');
      doc.text(sanitizePdfText(item.preferredTransport || 'Car / Transit'), colX4 + 3, colY + 12.5);

      doc.setFont('helvetica', 'bold');
      doc.text('Travel Time:', colX4 + 3, colY + 16.5);
      doc.setFont('helvetica', 'normal');
      doc.text(sanitizePdfText(dynamicItemTravelTime || 'Flexible'), colX4 + 3, colY + 19);

      doc.setFont('helvetica', 'bold');
      doc.text('Coordinates:', colX4 + 3, colY + 23);
      doc.setFont('helvetica', 'normal');
      doc.text(sanitizePdfText(gpsString), colX4 + 3, colY + 25.5);

      // --- 5. RUNNING FOOTER & LEGAL DISCLAIMER (Y: 269 – 285 mm) ---
      const legalY = colY + colHeight + 3.5;
      doc.setDrawColor(220, 218, 208);
      doc.setLineWidth(0.25);
      doc.line(15, legalY, 195, legalY);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.2);
      doc.setTextColor(140, 138, 125);
      const effectiveDisclaimer1 = activeCountryId === 'croatia'
        ? (({
            en: 'INDEPENDENT CURATED GUIDE TO CROATIA. PRIVACY-FIRST TRAVEL COMPANION.',
            sr: 'NEOVISNI KURIRANI VODIČ ZA HRVATSKU. PUTNI SUPUTNIK BEZ PRAĆENJA.',
            es: 'GUÍA CURADA INDEPENDIENTE DE CROACIA. COMPAÑERO DE VIAJE PRIVADO.',
            de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR KROATIEN. DATENSCHUTZFREUNDLICHER BEGLEITER.',
            ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ХОРВАТИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
            zh: '独立精选克罗地亚旅行指南。注重隐私的专属旅伴。',
          } as Record<string, string>)[pdfLang] || 'INDEPENDENT CURATED GUIDE TO CROATIA. PRIVACY-FIRST TRAVEL COMPANION.')
        : activeCountryId === 'hungary'
          ? (({
              en: 'INDEPENDENT CURATED GUIDE TO HUNGARY. PRIVACY-FIRST TRAVEL COMPANION.',
              sr: 'NEZAVISNI KURIRANI VODIČ ZA MAĐARSKU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
              es: 'GUÍA CURADA INDEPENDIENTE DE HUNGRÍA. COMPAÑERO DE VIAJE PRIVADO.',
              de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR UNGARN. DATENSCHUTZFREUNDLICHER BEGLEITER.',
              ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ВЕНГРИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
              zh: '独立精选匈牙利旅行指南。注重隐私的专属旅伴。',
            } as Record<string, string>)[pdfLang] || 'INDEPENDENT CURATED GUIDE TO HUNGARY. PRIVACY-FIRST TRAVEL COMPANION.')
          : activeCountryId === 'spain'
            ? (({
                en: 'INDEPENDENT CURATED GUIDE TO SPAIN. PRIVACY-FIRST TRAVEL COMPANION.',
                sr: 'NEZAVISNI KURIRANI VODIČ ZA ŠPANIJU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                hu: 'FÜGGETLEN VÁLOGATOTT SPANYOLORSZÁGI ÚTIKALAUZ. ADATVÉDELEM-ELSŐDLEGES ÚTITÁRS.',
                es: 'GUÍA CURADA INDEPENDIENTE DE ESPAÑA. COMPAÑERO DE VIAJE PRIVADO.',
                de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR SPANIEN. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ИСПАНИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                zh: '独立精选西班牙旅行指南。注重隐私的专属旅伴。',
              } as Record<string, string>)[pdfLang] || 'INDEPENDENT CURATED GUIDE TO SPAIN. PRIVACY-FIRST TRAVEL COMPANION.')
            : activeCountryId === 'greece'
              ? (({
                  en: 'INDEPENDENT CURATED GUIDE TO GREECE. PRIVACY-FIRST TRAVEL COMPANION.',
                  sr: 'NEZAVISNI KURIRANI VODIČ ZA GRČKU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                  hu: 'FÜGGETLEN VÁLOGATOTT GÖRÖGORSZÁGI ÚTIKALAUZ. ADATVÉDELEM-ELSŐDLEGES ÚTITÁRS.',
                  es: 'GUÍA CURADA INDEPENDIENTE DE GRECIA. COMPAÑERO DE VIAJE PRIVADO.',
                  de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR GRIECHENLAND. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                  ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ГРЕЦИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                  zh: '独立精选希腊旅行指南。注重隐私的专属旅伴。',
                } as Record<string, string>)[pdfLang] || 'INDEPENDENT CURATED GUIDE TO GREECE. PRIVACY-FIRST TRAVEL COMPANION.')
              : activeCountryId === 'turkey'
                ? (({
                    en: 'INDEPENDENT CURATED GUIDE TO TURKEY. PRIVACY-FIRST TRAVEL COMPANION.',
                    sr: 'NEZAVISNI KURIRANI VODIČ ZA TURSKU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                    hu: 'FÜGGETLEN VÁLOGATOTT TÖRÖKORSZÁGI ÚTIKALAUZ. ADATVÉDELEM-ELSŐDLEGES ÚTITÁRS.',
                    es: 'GUÍA CURADA INDEPENDIENTE DE TURQUÍA. COMPAÑERO DE VIAJE PRIVADO.',
                    de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR DIE TÜRKEI. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                    ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ТУРЦИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                    zh: '独立精选土耳其旅行指南。注重隐私的专属旅伴。',
                  } as Record<string, string>)[pdfLang] || 'INDEPENDENT CURATED GUIDE TO TURKEY. PRIVACY-FIRST TRAVEL COMPANION.')
                : activeCountryId === 'italy'
                  ? (({
                      en: 'INDEPENDENT CURATED GUIDE TO ITALY. PRIVACY-FIRST TRAVEL COMPANION.',
                      sr: 'NEZAVISNI KURIRANI VODIČ ZA ITALIJU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                      hu: 'FÜGGETLEN VÁLOGATOTT OLASZORSZÁGI ÚTIKALAUZ. ADATVÉDELEM-ELSŐDLEGES ÚTITÁRS.',
                      es: 'GUÍA CURADA INDEPENDIENTE DE ITALIA. COMPAÑERO DE VIAJE PRIVADO.',
                      de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR ITALIEN. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                      ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ИТАЛИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                      zh: '独立精选意大利旅行指南。注重隐私的专属旅伴。',
                    } as Record<string, string>)[pdfLang] || 'INDEPENDENT CURATED GUIDE TO ITALY. PRIVACY-FIRST TRAVEL COMPANION.')
                  : activeCountryId === 'montenegro'
                  ? (({
                      en: 'INDEPENDENT CURATED GUIDE TO MONTENEGRO. PRIVACY-FIRST TRAVEL COMPANION.',
                      sr: 'NEZAVISNI KURIRANI VODIČ ZA CRNU GORU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                      es: 'GUÍA CURADA INDEPENDIENTE DE MONTENEGRO. COMPAÑERO DE VIAJE PRIVADO.',
                      de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR MONTENEGRO. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                      ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ЧЕРНОГОРИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                      zh: '独立精选黑山旅行指南。注重隐私的专属旅伴。',
                    } as Record<string, string>)[pdfLang] || 'INDEPENDENT CURATED GUIDE TO MONTENEGRO. PRIVACY-FIRST TRAVEL COMPANION.')
                  : activeT.disclaimer_1;
      const disclaimerText = `${activeT.legal_disclaimer}: ${effectiveDisclaimer1} ${activeT.disclaimer_2}`;
      const wrappedDisclaimer = doc.splitTextToSize(sanitizePdfText(disclaimerText), 180);
      doc.text(wrappedDisclaimer.slice(0, 2), 15, legalY + 3.5);

      // Base hairline & running footer
      doc.setDrawColor(220, 218, 208);
      doc.setLineWidth(0.3);
      doc.line(15, pageHeight - 15, pageWidth - 15, pageHeight - 15);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(140, 138, 125);
      const footerText1 = sanitizePdfText(
        activeCountryId === 'croatia'
          ? 'IDEMO BESPOKE TRAVEL DOSSIER • CROATIA PRIVATE CONCIERGE'
          : activeCountryId === 'hungary'
            ? 'IDEMO BESPOKE TRAVEL DOSSIER • HUNGARY PRIVATE CONCIERGE'
            : activeCountryId === 'spain'
              ? 'IDEMO BESPOKE TRAVEL DOSSIER • SPAIN CURATED GUIDE'
              : activeCountryId === 'greece'
                ? 'IDEMO BESPOKE TRAVEL DOSSIER • GREECE CURATED GUIDE'
                : activeCountryId === 'turkey'
                  ? 'IDEMO BESPOKE TRAVEL DOSSIER • TURKEY CURATED GUIDE'
                  : activeCountryId === 'italy'
                    ? 'IDEMO BESPOKE TRAVEL DOSSIER • ITALY CURATED GUIDE'
                    : activeCountryId === 'montenegro'
                    ? 'IDEMO BESPOKE TRAVEL DOSSIER • MONTENEGRO PRIVATE CONCIERGE'
                    : 'IDEMO BESPOKE TRAVEL DOSSIER • SERBIA PRIVATE CONCIERGE'
      );
      const footerText2 = sanitizePdfText(`${pL.planItem.toUpperCase()} ${idx + 1} OF ${scheduledItems.length}`);
      doc.text(footerText1, 15, pageHeight - 10.5);
      doc.text(footerText2, pageWidth - 15 - doc.getTextWidth(footerText2), pageHeight - 10.5);
    }

    return doc;
  };

  const pdfFileName =
    activeCountryId === 'croatia'
      ? 'idemo-croatia-travel-plan.pdf'
      : activeCountryId === 'hungary'
        ? 'idemo-hungary-travel-plan.pdf'
        : activeCountryId === 'spain'
          ? 'idemo-spain-travel-plan.pdf'
          : activeCountryId === 'greece'
            ? 'idemo-greece-travel-plan.pdf'
            : activeCountryId === 'turkey'
              ? 'idemo-turkey-travel-plan.pdf'
              : activeCountryId === 'italy'
                ? 'idemo-italy-travel-plan.pdf'
                : activeCountryId === 'montenegro'
                ? 'idemo-montenegro-travel-plan.pdf'
                : 'idemo-travel-plan.pdf';

  const handleDownloadPDF = async () => {
    const doc = await generatePdfDocument();
    if (doc) {
      doc.save(pdfFileName);
    }
  };

  const handlePrintPDF = async () => {
    if (scheduledItems.length === 0) return;

    // 1. On mobile devices with native share sheet supporting files, offer direct sharing
    try {
      if (typeof navigator !== 'undefined' && navigator.canShare) {
        const doc = await generatePdfDocument();
        if (doc) {
          const pdfBlob = doc.output('blob');
          const pdfFile = new File(
            [pdfBlob],
            pdfFileName,
            { type: 'application/pdf' }
          );
          if (navigator.canShare({ files: [pdfFile] })) {
            try {
              await navigator.share({
                files: [pdfFile],
                title: language === 'hu' ? 'IDEMO Utazástervező' : language === 'sr' ? 'IDEMO Planer Putovanja' : 'IDEMO Travel Planner',
                text: activeCountryId === 'croatia'
                  ? (language === 'sr' ? 'Pogledaj moj skrojeni plan za Hrvatsku!' : 'Check out my custom itinerary for Croatia!')
                  : activeCountryId === 'hungary'
                    ? (language === 'hu' ? 'Nézze meg az egyedi magyarországi útitervemet!' : language === 'sr' ? 'Pogledaj moj skrojeni plan za Mađarsku!' : 'Check out my custom itinerary for Hungary!')
                    : activeCountryId === 'spain'
                      ? (language === 'es' ? '¡Mira mi itinerario personalizado por España!' : language === 'sr' ? 'Pogledaj moj skrojeni plan za Španiju!' : 'Check out my custom itinerary for Spain!')
                      : activeCountryId === 'greece'
                        ? (language === 'sr' ? 'Pogledaj moj skrojeni plan za Grčku!' : 'Check out my custom itinerary for Greece!')
                        : activeCountryId === 'turkey'
                          ? (language === 'sr' ? 'Pogledaj moj skrojeni plan za Tursku!' : language === 'es' ? '¡Mira mi itinerario personalizado por Turquía!' : language === 'de' ? 'Schau dir meinen maßgeschneiderten Türkei-Reiseplan an!' : language === 'hu' ? 'Nézze meg az egyedi törökországi útitervemet!' : language === 'ru' ? 'Посмотрите мой авторский маршрут по Турции!' : language === 'zh' ? '快来看看我定制的土耳其专属行程！' : 'Check out my custom itinerary for Turkey!')
                          : activeCountryId === 'italy'
                            ? (language === 'sr' ? 'Pogledaj moj skrojeni plan za Italiju!' : language === 'es' ? '¡Mira mi itinerario personalizado por Italia!' : language === 'de' ? 'Schau dir meinen maßgeschneiderten Italien-Reiseplan an!' : language === 'hu' ? 'Nézze meg az egyedi olaszországi útitervemet!' : language === 'ru' ? 'Посмотрите мой авторский маршрут по Италии!' : language === 'zh' ? '快来看看我定制的意大利专属行程！' : 'Check out my custom itinerary for Italy!')
                            : activeCountryId === 'montenegro'
                            ? (language === 'sr' ? 'Pogledaj moj skrojeni plan za Crnu Goru!' : 'Check out my custom itinerary for Montenegro!')
                            : (language === 'sr' ? 'Pogledaj moj skrojeni plan za Srbiju!' : 'Check out my custom itinerary for Serbia!')
              });
              return;
            } catch (shareErr: any) {
              if (shareErr.name === 'AbortError') {
                return; // User intentionally dismissed share sheet
              }
              console.log('Native file sharing rejected', shareErr);
            }
          }
        }
      }
    } catch (blobErr) {
      console.warn('Share check fallback', blobErr);
    }

    // 2. Direct print of the styled itinerary document while keeping preview mounted
    try {
      window.print();
    } catch (pErr) {
      console.warn('Direct window.print blocked in iframe, downloading PDF instead', pErr);
      const doc = await generatePdfDocument();
      if (doc) {
        doc.save(pdfFileName);
      }
    }
  };

  return (
    <motion.div 
      data-testid="planner-screen"
      className="flex-1 px-5 pt-3 space-y-5 overflow-y-auto overflow-x-hidden pb-32 no-scrollbar relative bg-[#FAF9F5]"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }}
    >
      {/* Calendar Sync Status Toast Overlay */}
      <AnimatePresence>
        {calendarToast && (
          <motion.div 
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-6 left-1/2 -translate-x-1/2 border text-[#FAF9F5] px-5 py-3.5 bg-opacity-95 backdrop-blur-md rounded-2xl shadow-xl z-[150] flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-wider select-none max-w-[90%] md:max-w-md ${
              calendarToast.type === 'success' 
                ? 'bg-[#1E2E20] border-[#3E5037]' 
                : calendarToast.type === 'warning'
                  ? 'bg-[#5B461E] border-[#8C6D34]'
                  : 'bg-[#5B1E1E] border-[#8C3434]'
            }`}
          >
            {calendarToast.type === 'success' ? (
              <CheckCircle size={14} className="text-accent-teal flex-shrink-0" />
            ) : calendarToast.type === 'warning' ? (
              <Info size={14} className="text-[#FBC02D] flex-shrink-0" />
            ) : (
              <X size={14} className="text-[#FF5252] flex-shrink-0" />
            )}
            <span>{calendarToast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 1. Shared Approved Home Masthead (No seasonal greeting on Planner) */}
      <div>
        <IdemoScreenMasthead
          language={language}
          setLanguage={setLanguage}
          onEmblemTap={onEmblemTap}
          triggerHaptic={triggerHaptic}
          t={t}
          testIdPrefix="planner"
          selectedCountryId={selectedCountryId}
        />
      </div>

      {/* 1a. My Planner Editorial Heading — pr-[17px] aligns help orb center vertically with bordered card inset (1px border + 16px padding) */}
      <div className="flex items-center justify-between gap-2 pr-[17px] -mb-1">
        <h1
          data-testid="planner-heading"
          className="font-serif text-[32px] leading-[1.08] font-bold tracking-[-0.02em] text-[#1D1F19]"
        >
          {t.planner_heading || 'My Planner'}
        </h1>
        <CompanionHelpButton
          context={plannerTab === 'saved' ? 'saved_places' : 'my_planner'}
          className="shrink-0"
        />
      </div>

      {/* 1b. Personal Requests & Proposals — immediately below Planner header when visitor has existing requests (independent of Saved/Itinerary tabs & itinerary state) */}
      {hasStoredPersonalRequests && (
        <PersonalRequestPlannerSection
          key={`pr-planner-${activeCountryId}-${personalRequestRevision}`}
          language={language}
          countryCode={plannerCountryIso}
          showCreateButton={personalRequestsEnabled}
          onCreateNew={onOpenPersonalRequest}
          placement="top"
        />
      )}

      {/* 1b-ii. Preserved Private Escape Inquiries (renders 0 pixels when empty; persists even if live offers pause/close) */}
      {Array.isArray(visitorPrivateEscapeInquiries) &&
        visitorPrivateEscapeInquiries.length > 0 &&
        typeof onOpenPrivateEscapeInquiry === 'function' && (
          <PrivateEscapeVisitorInquiriesPanel
            language={language}
            inquiries={visitorPrivateEscapeInquiries}
            onOpenInquiry={onOpenPrivateEscapeInquiry}
          />
        )}

      {/* 1c. Two-Tab Planner Switcher: Saved | Itinerary (Itinerary default; no non-functional placeholder tabs) */}
      <div
        role="tablist"
        aria-label={t.planner_heading || 'My Planner'}
        data-testid="planner-view-tabs"
        className="flex items-center gap-6 border-b border-[#E2DFD6]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={plannerTab === 'saved'}
          data-testid="planner-tab-saved"
          onClick={() => {
            triggerHaptic(6);
            setPlannerTab('saved');
          }}
          className={`relative min-h-[44px] pb-2.5 pt-1 text-[15px] font-sans transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
            plannerTab === 'saved'
              ? 'text-[#800020] font-semibold'
              : 'text-[#5A584F] hover:text-[#1D1F19] font-medium'
          }`}
        >
          <span>{t.planner_tab_saved || 'Saved'}</span>
          {savedCountryRecs.length > 0 && (
            <span className="text-[11.5px] font-sans font-semibold tabular-nums px-1.5 py-0.2 rounded-full bg-[#800020]/10 text-[#800020]">
              {savedCountryRecs.length}
            </span>
          )}
          {plannerTab === 'saved' && (
            <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#800020] rounded-full" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={plannerTab === 'itinerary'}
          data-testid="planner-tab-itinerary"
          onClick={() => {
            triggerHaptic(6);
            setPlannerTab('itinerary');
          }}
          className={`relative min-h-[44px] pb-2.5 pt-1 text-[15px] font-sans transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
            plannerTab === 'itinerary'
              ? 'text-[#800020] font-semibold'
              : 'text-[#5A584F] hover:text-[#1D1F19] font-medium'
          }`}
        >
          <span>{t.planner_tab_itinerary || 'Itinerary'}</span>
          {scheduledItems.length > 0 && (
            <span className="text-[11.5px] font-sans font-semibold tabular-nums px-1.5 py-0.2 rounded-full bg-[#800020]/10 text-[#800020]">
              {scheduledItems.length}
            </span>
          )}
          {plannerTab === 'itinerary' && (
            <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#800020] rounded-full" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* SAVED EXPERIENCES TAB VIEW (strictly country-scoped bookmarks; removing a bookmark never affects scheduledItems) */}
      {plannerTab === 'saved' && (
        <section data-testid="planner-saved-section" className="space-y-5">
          {savedCountryRecs.length === 0 ? (
            <div
              data-testid="planner-saved-empty"
              className="rounded-[18px] bg-white border border-[#E5E3DB] p-5 text-left space-y-2.5"
            >
              <p className="font-serif text-[18px] font-bold text-[#1D1F19]">
                {t.planner_saved_empty_title || 'No saved experiences yet.'}
              </p>
              <p className="font-sans text-[14px] text-[#5A584F] leading-relaxed">
                {t.planner_saved_empty_desc || 'Tap the bookmark icon on any experience to collect it here.'}
              </p>
              {typeof onExplore === 'function' && (
                <button
                  type="button"
                  onClick={onExplore}
                  className="mt-1 min-h-[44px] px-4 rounded-[12px] border border-[#800020] text-[#800020] hover:bg-[#800020]/5 font-sans font-semibold text-[14px] transition-colors cursor-pointer"
                >
                  {t.explore || 'Explore'} →
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-6" data-testid="planner-saved-list">
              {savedCountryRecs.map((rec: any) => (
                <HomeRecommendationCard
                  key={rec.id}
                  item={rec}
                  isCenter={true}
                  interactiveCard={true}
                  testIdPrefix="planner-saved"
                  language={language}
                  t={t}
                  lowSignalMode={lowSignalMode}
                  isLiked={true}
                  onToggleLike={onToggleLike}
                  triggerHaptic={triggerHaptic}
                  onSelect={(id) => {
                    triggerHaptic(8);
                    onSelectRec(id);
                  }}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 2. Your Itinerary Section — default Planner view */}
      {plannerTab === 'itinerary' && (
      <>
      <div id="planner-itinerary-section" className="scroll-mt-4 space-y-3">
        <div className="flex items-center justify-between gap-3 pr-[17px]">
          <div className="flex items-center gap-3 flex-wrap min-w-0">
            <h2
              data-testid="planner-itinerary-heading"
              className="font-serif text-[23px] leading-[1.14] font-bold tracking-[-0.015em] text-[#2D3025]"
            >
              {t.your_itinerary || 'Your itinerary'}
            </h2>
            {scheduledItems.length > 0 && (
              <span
                data-testid="planner-status-badge"
                data-status={isItineraryApproved ? 'approved' : 'draft'}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[13px] font-sans font-medium leading-snug ${
                  isItineraryApproved
                    ? 'bg-[#E3EFE5] text-[#1E4620]'
                    : 'bg-[#E7E1D3] text-[#45433A]'
                }`}
              >
                {isItineraryApproved && <Check size={13} className="shrink-0 stroke-[2.2]" aria-hidden="true" />}
                <span>
                  {isItineraryApproved
                    ? (t.planner_status_approved || 'Approved')
                    : (t.planner_status_draft || 'Draft')}
                </span>
              </span>
            )}
          </div>
          <CompanionHelpButton context="my_planner" className="-my-1.5 shrink-0" />
        </div>

        {scheduledItems.length > 0 && (
          <button
            type="button"
            data-testid="planner-orb-summary"
            onClick={() => {
              triggerHaptic(8);
              setMoodOrbitModalOpen(true);
            }}
            className="w-full min-h-[44px] py-1 flex items-center gap-3 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] rounded-lg"
          >
            <span
              className="w-[20px] h-[20px] rounded-full shrink-0 overflow-hidden border border-[#1D1F19]/15 block"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className="w-full h-full block">
                <rect x="0" y="0" width="12" height="24" fill="#1D1F19" />
                <rect x="12" y="0" width="12" height="24" fill="#800020" />
              </svg>
            </span>
            <span className="text-[14.5px] font-sans font-normal text-[#45433A] group-hover:text-[#800020] transition-colors leading-snug break-words">
              {orbSummaryLine}
            </span>
          </button>
        )}
      </div>

      {scheduledItems.length === 0 ? (
        <div className="space-y-2">
          <p
            data-testid="planner-empty-state"
            className="-mt-2 font-sans text-[15px] text-[#5A584F] leading-relaxed"
          >
            {t.planner_itinerary_empty_quiet || 'Choose an outing below to start your day.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
           <AnimatePresence mode="popLayout">
             {scheduledItems.map((item: any) => (
               <div key={item.id} id={`planner-item-${String(item.id).trim()}`}>
                 <React.Suspense fallback={<div className="h-28 rounded-2xl bg-brand-charcoal/5 animate-pulse" />}>
                   <PlanCard 
                     item={item} 
                     language={language}
                     onRemove={onRemove} 
                     onUpdateDate={onUpdateDate}
                     onSelectRec={onSelectRec}
                     journeyLeg={resolvedLegsByItemId.get(String(item.id).trim()) || null}
                     orbTime={time}
                     orbBudget={budget}
                     lowSignalMode={lowSignalMode}
                     initialTailorDraft={
                       pendingTailorDraft && pendingTailorDraft.primaryRecId === String(item.id).trim()
                         ? pendingTailorDraft
                         : null
                     }
                     onConsumeTailorDraft={() => setPendingTailorDraft(null)}
                   />
                 </React.Suspense>
                 <PlannerWeatherBadge
                   item={item}
                   allRecommendations={allRecommendations || []}
                   language={language}
                   lowSignalMode={lowSignalMode}
                   onSelectRec={onSelectRec}
                 />
               </div>
             ))}
           </AnimatePresence>

            {/* HIGH-FIDELITY LIVE DOCUMENT PREVIEW MODAL OVERLAY */}
            <AnimatePresence>
              {showLivePreview && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 bg-black/70 backdrop-blur-xs z-[100] flex items-center justify-center p-3 sm:p-4"
                >
                  <motion.div 
                    initial={{ scale: 0.95, y: 15 }}
                    animate={{ scale: 1, y: 0 }}
                    exit={{ scale: 0.95, y: 15 }}
                    className="bg-[#FAF9F5] w-full max-w-[430px] sm:max-w-[680px] md:max-w-[780px] h-[88vh] max-h-[calc(100dvh-24px)] md:max-h-[88vh] rounded-3xl overflow-hidden shadow-2xl flex flex-col relative border border-[#E5E3DB]"
                  >
                    {/* Animated premium feedback alert */}
                    <AnimatePresence>
                      {copiedToast && (
                        <motion.div 
                          initial={{ opacity: 0, y: -20, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -20, scale: 0.95 }}
                          className="absolute top-16 left-1/2 -translate-x-1/2 bg-[#2E7D32] border border-[#1E2E20] text-[#FAF9F5] px-4 py-2 bg-opacity-95 backdrop-blur-md rounded-full shadow-xl z-50 flex items-center gap-2 text-[8px] font-black uppercase tracking-wider select-none"
                        >
                          <ShieldCheck size={12} className="text-white" />
                          {shareToastSuccess[language] || shareToastSuccess['en']}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Sticky preview header with control close */}
                    <div className="bg-white border-b border-[#E5E3DB] px-5 py-3.5 flex justify-between items-center z-10 no-print">
                      <div className="flex flex-col">
                        <span className="text-[7px] uppercase tracking-[0.3em] text-[#8F8B73] font-bold">
                          IDEMO • CONCIERGE BRIEF
                        </span>
                        <span className="text-[11px] font-black text-[#1E2E20] uppercase font-serif tracking-tight">
                          {language === 'sr' ? 'PREGLED MAGAZINSKOG DOSIJEA' : 'MAGAZINE DOSSIER PREVIEW'}
                        </span>
                      </div>
                      <button 
                        onClick={() => setShowLivePreview(false)}
                        className="w-8 h-8 rounded-full bg-brand-pearl border border-border-main/50 flex items-center justify-center text-brand-charcoal hover:bg-black/5 hover:scale-105 active:scale-95 transition-all"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    {/* Embedded custom CSS printing styles preserving full Magazine Premium Layout colors, borders, and contained images */}
                    <style>{`
                      @media print {
                        @page {
                          size: A4 portrait;
                          margin: 8mm;
                        }
                        * {
                          -webkit-print-color-adjust: exact !important;
                          print-color-adjust: exact !important;
                          color-adjust: exact !important;
                        }
                        body * {
                          visibility: hidden !important;
                        }
                        #print-preview-document, #print-preview-document * {
                          visibility: visible !important;
                        }
                        #print-preview-document {
                          position: absolute !important;
                          left: 0 !important;
                          top: 0 !important;
                          width: 100% !important;
                          max-width: 100% !important;
                          height: auto !important;
                          overflow: visible !important;
                          padding: 0 !important;
                          background: #FAF9F5 !important;
                        }
                        .magazine-dossier-sheet {
                          page-break-after: always !important;
                          break-after: page !important;
                          box-shadow: none !important;
                          margin-bottom: 0 !important;
                        }
                        .magazine-dossier-sheet:last-child {
                          page-break-after: auto !important;
                          break-after: auto !important;
                        }
                        .no-print {
                          display: none !important;
                        }
                      }
                    `}</style>

                    {/* Document Body scrollable — renders Magazine Premium Layout for each scheduled item */}
                    <div id="print-preview-document" className="flex-1 overflow-y-auto p-3 sm:p-5 pb-20 relative select-text no-scrollbar scroll-smooth space-y-6 bg-[#EFECE4]">
                      {(() => {
                        const previewLang = language;
                        const pL = getLocalizedPreviewCopy(previewLang, activeCountryId);
                        const activeT = TRANSLATIONS[previewLang] || TRANSLATIONS['en'];
                        const previewOrbitX = orbitX !== undefined ? orbitX : 0.5;
                        const previewOrbitY = orbitY !== undefined ? orbitY : 0.5;
                        const labelCalm = pL.labelCalm;
                        const labelEnergetic = pL.labelEnergetic;
                        const labelUrban = pL.labelUrban;
                        const labelNature = pL.labelNature;
                        const caption1 = pL.captionUserOrb;
                        const caption2 = pL.captionDestinationOrb;

                        const previewLegs = resolveConsecutiveJourneyLegs(
                          (scheduledItems || []) as ScheduledJourneyItem[],
                          activeCountryId,
                          previewLang
                        );

                        return scheduledItems.map((item: any, idx: number) => {
                          const testDate = parseLocalCalendarDate(item.scheduledDate) ?? new Date(2027, 5, 15);
                          const year = testDate.getFullYear();
                          const month = testDate.getMonth();
                          const day = testDate.getDate();
                          const monthLabel = pL.months[month] || pL.months[0];

                          let titleVal = getLocalizedValue(item, 'title', previewLang) || item.title || '';
                          if (item.isAvailable === false) {
                            titleVal = `${pL.archivedTag} ${titleVal}`;
                          }
                          const locationVal = getLocalizedValue(item, 'location', previewLang) || item.location || '';
                          const categoryVal = formatCategory(item.category, activeT) || item.category || '';
                          const { primaryMediaUrl, fallbackMediaUrl } = resolveCanonicalItemMedia(item);

                          const gpsString = item.coordinates
                            ? `${item.coordinates.lat.toFixed(2)}°N, ${item.coordinates.lng.toFixed(2)}°E`
                            : pL.geolocatedLabel;

                          const descVal =
                            getLocalizedValue(item, 'shortDescription', previewLang) ||
                            getLocalizedValue(item, 'longDescription', previewLang) ||
                            item.shortDescription ||
                            item.longDescription ||
                            '';

                          const insiderTipVal = resolveLocalizedPlanField(item, 'insiderTip', previewLang);
                          const bestTimeVal = resolveLocalizedPlanField(item, 'bestTimeToVisit', previewLang);

                          const companionData = findCompanionRecommendation(item);
                          const companionItem = companionData?.item;
                          const companionDistance = companionData?.distance;

                          const previewItemLeg = previewLegs.get(String(item.id).trim()) || null;
                          const previewLegSummary = previewItemLeg?.hasExplicitJourneyContext
                            ? formatLegTravelSummary(previewItemLeg, previewLang, activeT, true)
                            : '';
                          const previewReturnSummary =
                            previewItemLeg?.hasExplicitJourneyContext && previewItemLeg.returnLeg
                              ? formatReturnLegSummary(previewItemLeg, previewLang, activeT, true)
                              : '';
                          const dynamicPreviewTravelTime = resolvePrivacySafeExportTravelTime(
                            previewLegSummary,
                            item.travelTime
                          );
                          const hasTravelTime = !!dynamicPreviewTravelTime && dynamicPreviewTravelTime.trim().length > 0;
                          const travelTimeText = hasTravelTime ? dynamicPreviewTravelTime : pL.notSpecified;
                          const returnTravelTimeText = previewReturnSummary || travelTimeText;
                          const visitDurationText = (typeof item.recommendedVisitDuration === 'number' && item.recommendedVisitDuration > 0)
                            ? formatDuration(item.recommendedVisitDuration, previewLang)
                            : (getLocalizedValue(item, 'duration', previewLang) || item.duration || pL.notSpecified);
                          const hasNumericDurations = typeof item.travelTimeMinutes === 'number' && typeof item.recommendedVisitDuration === 'number' && item.travelTimeMinutes > 0 && item.recommendedVisitDuration > 0;
                          const totalDurationText = hasNumericDurations
                            ? formatDuration(item.travelTimeMinutes * 2 + item.recommendedVisitDuration, previewLang)
                            : null;

                          const hasRecCoords =
                            typeof item.coordinateX === 'number' &&
                            typeof item.coordinateY === 'number' &&
                            !isNaN(item.coordinateX) &&
                            !isNaN(item.coordinateY) &&
                            isFinite(item.coordinateX) &&
                            isFinite(item.coordinateY);
                          const normRecX = hasRecCoords ? Math.max(0.05, Math.min(0.95, (item.coordinateX + 5) / 10)) : 0.5;
                          const normRecY = hasRecCoords ? Math.max(0.05, Math.min(0.95, (5 - item.coordinateY) / 10)) : 0.5;

                          const knowBullets = getLocalizedKnowBeforeYouGoBullets(item, previewLang, activeCountryId);
                          const wx = getLocalizedWeatherForecast(month, previewLang, activeCountryId);
                          const hasVerifiedFact = !!(
                            item.fact &&
                            typeof item.fact === 'string' &&
                            item.fact.trim() !== '' &&
                            !item.fact.includes('[fact]') &&
                            !item.fact.includes('[') &&
                            item.whyItMatters &&
                            typeof item.whyItMatters === 'string' &&
                            item.whyItMatters.trim() !== ''
                          );
                          const factText = hasVerifiedFact ? (getLocalizedValue(item, 'fact', previewLang) || item.fact || '') : '';

                          const badgeType = item.badge ? String(item.badge).toLowerCase() : '';
                          const badgeLabel = badgeType === 'gold'
                            ? pL.badgeGold
                            : badgeType === 'platinum'
                              ? pL.badgePlatinum
                              : badgeType
                                ? pL.badgeSilver
                                : '';

                          return (
                            <div
                              key={`${item.id}-${idx}`}
                              className="magazine-dossier-sheet bg-[#FAF9F5] border border-[#DCDAD0] rounded-2xl p-3.5 sm:p-5 shadow-md space-y-3.5 relative overflow-hidden"
                            >
                              {/* 1. MASTHEAD & MAGAZINE HEADER */}
                              <div className="bg-[#1E2E20] rounded-lg overflow-hidden border-b-[3px] border-b-[#8A1F1F]">
                                <div className="h-1 bg-[#C5A059] w-full" />
                                <div className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                                  <div>
                                    <p className="text-[7px] font-bold uppercase tracking-[0.18em] text-[#C5A059]">
                                      {pL.mastheadEyebrow}
                                    </p>
                                    <h4 className="font-serif text-[14px] sm:text-[16px] font-bold text-[#FAF9F5] leading-tight mt-0.5">
                                      {pL.title}
                                    </h4>
                                    <p className="text-[7.5px] uppercase tracking-[0.14em] text-[#AEBBAF]">
                                      {pL.subtitle}
                                    </p>
                                  </div>
                                  <div className="sm:text-right flex sm:flex-col justify-between items-center sm:items-end border-t sm:border-t-0 border-white/10 pt-1.5 sm:pt-0">
                                    <span className="text-[8.5px] font-bold text-[#FAF9F5] tracking-wider">
                                      {day} {monthLabel} {year}
                                    </span>
                                    <span className="text-[7.5px] font-bold uppercase tracking-widest text-[#C5A059]">
                                      {pL.planItem.toUpperCase()} {idx + 1} / {scheduledItems.length}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* 2. HERO FEATURE ROW (Left: Contained Recommendation Image, Right: Destination Briefing Card) */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {/* LEFT: Hero Photo Frame with Contained Recommendation Image */}
                                <div className="bg-[#FCFBF8] border border-[#DCDAD0] p-1.5 rounded-lg relative">
                                  <div className="relative w-full aspect-[87/51] bg-[#F4F2EB] border border-[#F5F3ED] overflow-hidden flex items-center justify-center rounded-xs">
                                    <LazyImage
                                      src={primaryMediaUrl}
                                      fallbackSrc={fallbackMediaUrl}
                                      alt={titleVal}
                                      containerClassName="w-full h-full flex items-center justify-center bg-[#F4F2EB]"
                                      className="w-full h-full object-contain"
                                    />
                                    {/* Category Pill bottom-left */}
                                    <div className="absolute bottom-2 left-2 bg-[#1E2E20] border border-[#C5A059] text-[#FAF9F5] px-2 py-0.5 text-[7px] font-bold uppercase tracking-wider">
                                      {categoryVal}
                                    </div>
                                    {/* Distinction Badge top-right */}
                                    {badgeLabel && (
                                      <div
                                        className={`absolute top-2 right-2 px-2 py-0.5 rounded text-[6.5px] font-bold uppercase tracking-wider border ${
                                          badgeType === 'gold'
                                            ? 'bg-[#FEF3C7] border-[#D97706] text-[#78350F]'
                                            : badgeType === 'platinum'
                                              ? 'bg-[#E0E7FF] border-[#4338CA] text-[#1E1B4B]'
                                              : 'bg-[#F1F5F9] border-[#94A3B8] text-[#0F172A]'
                                        }`}
                                      >
                                        {badgeLabel}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* RIGHT: Destination Briefing Card */}
                                <div className="bg-[#FCFBF8] border border-[#DCDAD0] border-l-[4px] border-l-[#C5A059] rounded-lg p-3 flex flex-col justify-between">
                                  <div>
                                    <span className="text-[7px] font-bold uppercase tracking-[0.16em] text-[#8C8A7D] block">
                                      {pL.curatedDestination}
                                    </span>
                                    <h5 className="font-serif text-[13px] sm:text-[14px] font-bold text-[#1E2E20] leading-snug mt-0.5">
                                      {titleVal}
                                    </h5>
                                    <p className="text-[8.5px] text-[#5C5E54] mt-0.5">
                                      📍 {locationVal}
                                    </p>

                                    {/* 2x2 Key Metrics Grid */}
                                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mt-2.5 pt-2 border-t border-[#ECEAE2] text-[8px]">
                                      <div>
                                        <span className="font-bold text-[#1E2E20] block">{pL.transitModeLabel}</span>
                                        <span className="text-[#5C5E54]">{item.preferredTransport || pL.defaultTransport}</span>
                                      </div>
                                      <div>
                                        <span className="font-bold text-[#1E2E20] block">{pL.journeyTimeLabel}</span>
                                        <span className="text-[#5C5E54]">{travelTimeText}</span>
                                      </div>
                                      <div>
                                        <span className="font-bold text-[#1E2E20] block">{pL.investmentLabel}</span>
                                        <span className="text-[#5C5E54]">{(item.estimatedCost ? getLocalizedValue(item, 'estimatedCost', previewLang) : '') || pL.defaultInvestment}</span>
                                      </div>
                                      <div>
                                        <span className="font-bold text-[#1E2E20] block">{pL.gpsLocationLabel}</span>
                                        <span className="text-[#5C5E54]">{gpsString}</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="mt-2.5 pt-1.5 border-t border-[#ECEAE2] text-[7.5px] font-bold text-[#8A1F1F]">
                                    📅 {day} {monthLabel} {year} • {pL.serbiaConciergeLabel}
                                  </div>
                                </div>
                              </div>

                              {/* Editorial Dividing Line */}
                              <div className="border-t border-[#DCDAD0]" />

                              {/* 3. DUAL-COLUMN MAGAZINE SPREAD */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {/* LEFT COLUMN */}
                                <div className="space-y-3">
                                  {/* 1. Curator's Story & Ambiance */}
                                  <div>
                                    <h6 className="font-serif text-[9.5px] font-bold text-[#1E2E20] uppercase tracking-wider border-b border-[#DCDAD0] pb-1">
                                      {pL.curatorBrief}
                                    </h6>
                                    <p className="font-serif italic text-[8.5px] text-[#3C3E36] leading-relaxed mt-1.5">
                                      {descVal}
                                    </p>
                                  </div>

                                  {/* 2. Insider Concierge Tip Callout */}
                                  <div className="bg-[#FAF8F2] border border-[#E1DCCD] border-l-[4px] border-l-[#C5A059] rounded-md p-2.5 space-y-1.5">
                                    <div className="text-[7.5px] font-bold uppercase tracking-wider text-[#8A1F1F]">
                                      ★ {pL.insiderTipTitle}
                                    </div>
                                    <p className="text-[8px] text-[#23251E] leading-relaxed">
                                      {insiderTipVal}
                                    </p>
                                    <div className="border-t border-[#E6E1D7] pt-1 text-[7.5px] font-bold text-[#5C5E54]">
                                      {pL.bestTimeToVisitTitle}: {bestTimeVal}
                                    </div>
                                  </div>

                                  {/* 3. Time Budget & Visit Flow */}
                                  <div>
                                    <h6 className="font-serif text-[9.5px] font-bold text-[#1E2E20] uppercase tracking-wider border-b border-[#DCDAD0] pb-1">
                                      {pL.timeBudget}
                                    </h6>
                                    <div className="mt-1.5 space-y-1 text-[8px] text-[#5C5E54]">
                                      <div className="flex justify-between">
                                        <span className="font-bold">{pL.gettingThereLabel}:</span>
                                        <span>{pL.approx} {travelTimeText}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="font-bold">{pL.enjoyingVisitLabel}:</span>
                                        <span>{pL.approx} {visitDurationText}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="font-bold">{pL.gettingBackLabel}:</span>
                                        <span>
                                          {previewReturnSummary
                                            ? returnTravelTimeText
                                            : `${pL.allowApprox} ${returnTravelTimeText}`}
                                        </span>
                                      </div>
                                      {totalDurationText && (
                                        <div className="flex justify-between text-[#1E2E20] font-bold pt-0.5 border-t border-[#ECEAE2]">
                                          <span>{pL.totalTimeLabel}:</span>
                                          <span>{pL.approx} {totalDurationText}</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {/* 4. Mood Orb Personalization */}
                                  <div>
                                    <h6 className="font-serif text-[9.5px] font-bold text-[#1E2E20] uppercase tracking-wider border-b border-[#DCDAD0] pb-1">
                                      {pL.moodOrbContext}
                                    </h6>
                                    <p className="italic text-[7.5px] text-[#5C5E54] mt-1">
                                      {pL.moodOrbSubtitle}
                                    </p>
                                    <div className="grid grid-cols-2 gap-2 mt-2">
                                      {/* User Mood Orb Mini-Grid */}
                                      <div className="bg-[#FCFBF7] border border-[#DCDAD0] rounded p-2 flex flex-col items-center">
                                        <span className="text-[6.5px] font-bold uppercase text-[#1E2E20] mb-1">{caption1}</span>
                                        <div className="text-[6px] text-[#8C8A7D] mb-0.5">{labelUrban}</div>
                                        <div className="flex items-center gap-1">
                                          <span className="text-[6px] text-[#8C8A7D]">{labelCalm}</span>
                                          <div className="w-11 h-11 border border-[#DCDAD0] bg-[#FAF9F5] relative">
                                            <div className="absolute inset-x-0 top-1/2 border-t border-[#EBE9E0]" />
                                            <div className="absolute inset-y-0 left-1/2 border-l border-[#EBE9E0]" />
                                            <div
                                              className="w-2.5 h-2.5 rounded-full bg-[#1E2E20] border border-[#C5A059] absolute -translate-x-1/2 -translate-y-1/2"
                                              style={{ left: `${Math.round(previewOrbitX * 100)}%`, top: `${Math.round(previewOrbitY * 100)}%` }}
                                            />
                                          </div>
                                          <span className="text-[6px] text-[#8C8A7D]">{labelEnergetic}</span>
                                        </div>
                                        <div className="text-[6px] text-[#8C8A7D] mt-0.5">{labelNature}</div>
                                      </div>

                                      {/* Destination Mood Mini-Grid */}
                                      <div className="bg-[#FCFBF7] border border-[#DCDAD0] rounded p-2 flex flex-col items-center">
                                        <span className="text-[6.5px] font-bold uppercase text-[#1E2E20] mb-1">{caption2}</span>
                                        <div className="text-[6px] text-[#8C8A7D] mb-0.5">{labelUrban}</div>
                                        <div className="flex items-center gap-1">
                                          <span className="text-[6px] text-[#8C8A7D]">{labelCalm}</span>
                                          <div className="w-11 h-11 border border-[#DCDAD0] bg-[#FAF9F5] relative">
                                            <div className="absolute inset-x-0 top-1/2 border-t border-[#EBE9E0]" />
                                            <div className="absolute inset-y-0 left-1/2 border-l border-[#EBE9E0]" />
                                            <div
                                              className="w-2.5 h-2.5 rounded-full bg-[#8A1F1F] border border-white absolute -translate-x-1/2 -translate-y-1/2"
                                              style={{ left: `${Math.round(normRecX * 100)}%`, top: `${Math.round(normRecY * 100)}%` }}
                                            />
                                          </div>
                                          <span className="text-[6px] text-[#8C8A7D]">{labelEnergetic}</span>
                                        </div>
                                        <div className="text-[6px] text-[#8C8A7D] mt-0.5">{labelNature}</div>
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* RIGHT COLUMN */}
                                <div className="space-y-3">
                                  {/* 1. Nearby Consideration • Companion Stop */}
                                  <div className="bg-[#FCFBF7] border border-[#DCDAD0] border-t-[3px] border-t-[#8A1F1F] rounded-md p-2.5 space-y-1">
                                    <div className="text-[7px] font-bold uppercase tracking-wider text-[#8A1F1F]">
                                      {pL.nearbyTitle}
                                    </div>
                                    {companionItem && typeof companionDistance === 'number' ? (
                                      <>
                                        <div className="font-serif text-[10.5px] font-bold text-[#1E2E20]">
                                          {getLocalizedValue(companionItem, 'title', previewLang) || companionItem.title}
                                        </div>
                                        <div className="text-[7px] font-bold uppercase text-[#C5A059]">
                                          {(formatCategory(companionItem.category, activeT) || companionItem.category || '').toUpperCase()} • {companionDistance.toFixed(1)} KM {pL.nearbyAway} (~{Math.max(5, Math.round(companionDistance * 2))} {pL.minUnit})
                                        </div>
                                        <p className="text-[7.5px] text-[#5C5E54] leading-relaxed">
                                          {getLocalizedValue(companionItem, 'shortDescription', previewLang) || companionItem.shortDescription}
                                        </p>
                                      </>
                                    ) : (
                                      <>
                                        <div className="font-serif text-[10px] font-bold text-[#1E2E20]">
                                          {pL.nearbyFallbackHeading}
                                        </div>
                                        <p className="text-[7.5px] text-[#5C5E54] leading-relaxed">
                                          {pL.noNearbyText}
                                        </p>
                                      </>
                                    )}
                                  </div>

                                  {/* 2. Know Before You Go */}
                                  <div>
                                    <h6 className="font-serif text-[9.5px] font-bold text-[#1E2E20] uppercase tracking-wider border-b border-[#DCDAD0] pb-1">
                                      {pL.knowBeforeYouGo}
                                    </h6>
                                    <ul className="mt-1.5 space-y-1 text-[7.5px] text-[#5C5E54] leading-relaxed">
                                      {knowBullets.slice(0, 3).map((b, bIdx) => (
                                        <li key={bIdx}>• {b}</li>
                                      ))}
                                    </ul>
                                  </div>

                                  {/* 3. Climate & Cultural Context */}
                                  <div>
                                    <h6 className="font-serif text-[9.5px] font-bold text-[#1E2E20] uppercase tracking-wider border-b border-[#DCDAD0] pb-1">
                                      {pL.culturalContext}
                                    </h6>
                                    <p className="text-[8px] font-bold text-[#1E2E20] mt-1">
                                      {pL.avgMonthlyTempLabel} {wx.tempRange}
                                    </p>
                                    <p className="italic text-[7.5px] text-[#5C5E54] leading-relaxed mt-0.5">
                                      {wx.advise}
                                    </p>
                                    {hasVerifiedFact && (
                                      <div className="mt-2 bg-[#FCFBF7] border border-[#DCDAD0] rounded p-2">
                                        <span className="text-[6.5px] font-bold uppercase tracking-wider text-[#8A1F1F] block">
                                          {pL.heritageInsightLabel}
                                        </span>
                                        <p className="text-[7.5px] text-[#5C5E54] leading-relaxed mt-0.5">
                                          {factText}
                                        </p>
                                      </div>
                                    )}
                                  </div>

                                  {/* 4. After Your Visit */}
                                  <div>
                                    <h6 className="font-serif text-[9.5px] font-bold text-[#1E2E20] uppercase tracking-wider border-b border-[#DCDAD0] pb-1">
                                      {pL.afterYourVisitTitle}
                                    </h6>
                                    <p className="text-[7.5px] text-[#5C5E54] leading-relaxed mt-1">
                                      {pL.afterYourVisitCopy}
                                    </p>
                                  </div>
                                </div>
                              </div>

                              {/* 4. CONCIERGE ESSENTIALS TRAY (4-Card Grid) */}
                              <div className="pt-1">
                                <h6 className="font-serif text-[9.5px] font-bold text-[#1E2E20] uppercase tracking-wider border-b border-[#DCDAD0] pb-1 mb-2">
                                  {pL.travelEssentials}
                                </h6>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[7.5px]">
                                  <div className="bg-[#FCFBF8] border border-[#DCDAD0] rounded p-2">
                                    <span className="font-bold text-[#8A1F1F] uppercase block">{pL.emergencyAssistance}</span>
                                    <span className="text-[11px] font-black text-[#1E2E20] block my-0.5">112</span>
                                    <span className="text-[#5C5E54] leading-tight block">
                                      {pL.emergencyDesc}
                                    </span>
                                  </div>
                                  <div className="bg-[#FCFBF8] border border-[#DCDAD0] rounded p-2">
                                    <span className="font-bold text-[#1E2E20] uppercase block">{pL.moneyPayment}</span>
                                    <span className="text-[10px] font-black text-[#1E2E20] block my-0.5">
                                      {isNonSerbiaPlan ? 'EUR' : 'RSD'}
                                    </span>
                                    <span className="text-[#5C5E54] leading-tight block">
                                      {pL.moneyDesc}
                                    </span>
                                  </div>
                                  <div className="bg-[#FCFBF8] border border-[#DCDAD0] rounded p-2 space-y-0.5">
                                    <span className="font-bold text-[#1E2E20] uppercase block">{pL.usefulPhrases}</span>
                                    <div><span className="font-bold text-[#1E2E20]">Dobar dan</span> <span className="text-[#5C5E54]">— {pL.phraseGoodDay}</span></div>
                                    <div><span className="font-bold text-[#1E2E20]">Hvala</span> <span className="text-[#5C5E54]">— {pL.phraseThankYou}</span></div>
                                    <div><span className="font-bold text-[#1E2E20]">Račun, molim</span> <span className="text-[#5C5E54]">— {pL.phraseBillPlease}</span></div>
                                  </div>
                                  <div className="bg-[#FCFBF8] border border-[#DCDAD0] rounded p-2 space-y-0.5">
                                    <span className="font-bold text-[#1E2E20] uppercase block">{pL.gettingThere}</span>
                                    <div className="text-[#5C5E54]"><span className="font-bold text-[#1E2E20]">{pL.transportShortLabel}</span> {item.preferredTransport || pL.defaultTransport}</div>
                                    <div className="text-[#5C5E54]"><span className="font-bold text-[#1E2E20]">{pL.travelTimeShortLabel}</span> {travelTimeText}</div>
                                    <div className="text-[#5C5E54]"><span className="font-bold text-[#1E2E20]">GPS:</span> {gpsString}</div>
                                  </div>
                                </div>
                              </div>

                              {/* 5. RUNNING FOOTER & LEGAL DISCLAIMER */}
                              <div className="border-t border-[#DCDAD0] pt-2 space-y-1 text-[6.5px] text-[#8C8A7D]">
                                <p className="leading-snug">
                                  {activeT.legal_disclaimer}: {activeCountryId === 'croatia'
                                    ? (({
                                        en: 'INDEPENDENT CURATED GUIDE TO CROATIA. PRIVACY-FIRST TRAVEL COMPANION.',
                                        sr: 'NEOVISNI KURIRANI VODIČ ZA HRVATSKU. PUTNI SUPUTNIK BEZ PRAĆENJA.',
                                        es: 'GUÍA CURADA INDEPENDIENTE DE CROACIA. COMPAÑERO DE VIAJE PRIVADO.',
                                        de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR KROATIEN. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                                        ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ХОРВАТИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                                        zh: '独立精选克罗地亚旅行指南。注重隐私的专属旅伴。',
                                      } as Record<string, string>)[previewLang] || 'INDEPENDENT CURATED GUIDE TO CROATIA. PRIVACY-FIRST TRAVEL COMPANION.')
                                    : activeCountryId === 'hungary'
                                      ? (({
                                          en: 'INDEPENDENT CURATED GUIDE TO HUNGARY. PRIVACY-FIRST TRAVEL COMPANION.',
                                          sr: 'NEZAVISNI KURIRANI VODIČ ZA MAĐARSKU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                                          hu: 'FÜGGETLEN KURÁTORT ÚTIKALAUZ MAGYARORSZÁGHOZ. ADATVÉDELEM-ELSŐ ÚTITÁRS.',
                                          es: 'GUÍA CURADA INDEPENDIENTE DE HUNGRÍA. COMPAÑERO DE VIAJE PRIVADO.',
                                          de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR UNGARN. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                                          ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ВЕНГРИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                                          zh: '独立精选匈牙利旅行指南。注重隐私的专属旅伴。',
                                        } as Record<string, string>)[previewLang] || 'INDEPENDENT CURATED GUIDE TO HUNGARY. PRIVACY-FIRST TRAVEL COMPANION.')
                                      : activeCountryId === 'turkey'
                                        ? (({
                                            en: 'INDEPENDENT CURATED GUIDE TO TURKEY. PRIVACY-FIRST TRAVEL COMPANION.',
                                            sr: 'NEZAVISNI KURIRANI VODIČ ZA TURSKU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                                            hu: 'FÜGGETLEN KURÁTORT ÚTIKALAUZ TÖRÖKORSZÁGHOZ. ADATVÉDELEM-ELSŐ ÚTITÁRS.',
                                            es: 'GUÍA CURADA INDEPENDIENTE DE TURQUÍA. COMPAÑERO DE VIAJE PRIVADO.',
                                            de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR DIE TÜRKEI. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                                            ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ТУРЦИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                                            zh: '独立精选土耳其旅行指南。注重隐私的专属旅伴。',
                                          } as Record<string, string>)[previewLang] || 'INDEPENDENT CURATED GUIDE TO TURKEY. PRIVACY-FIRST TRAVEL COMPANION.')
                                        : activeCountryId === 'spain'
                                          ? (({
                                              en: 'INDEPENDENT CURATED GUIDE TO SPAIN. PRIVACY-FIRST TRAVEL COMPANION.',
                                              sr: 'NEZAVISNI KURIRANI VODIČ ZA ŠPANIJU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                                              hu: 'FÜGGETLEN KURÁTORT ÚTIKALAUZ SPANYOLORSZÁGHOZ. ADATVÉDELEM-ELSŐ ÚTITÁRS.',
                                              es: 'GUÍA CURADA INDEPENDIENTE DE ESPAÑA. COMPAÑERO DE VIAJE PRIVADO.',
                                              de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR SPANIEN. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                                              ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ИСПАНИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                                              zh: '独立精选西班牙旅行指南。注重隐私的专属旅伴。',
                                            } as Record<string, string>)[previewLang] || 'INDEPENDENT CURATED GUIDE TO SPAIN. PRIVACY-FIRST TRAVEL COMPANION.')
                                          : activeCountryId === 'greece'
                                            ? (({
                                                en: 'INDEPENDENT CURATED GUIDE TO GREECE. PRIVACY-FIRST TRAVEL COMPANION.',
                                                sr: 'NEZAVISNI KURIRANI VODIČ ZA GRČKU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                                                hu: 'FÜGGETLEN KURÁTORT ÚTIKALAUZ GÖRÖGORSZÁGHOZ. ADATVÉDELEM-ELSŐ ÚTITÁRS.',
                                                es: 'GUÍA CURADA INDEPENDIENTE DE GRECIA. COMPAÑERO DE VIAJE PRIVADO.',
                                                de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR GRIECHENLAND. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                                                ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ГРЕЦИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                                                zh: '独立精选希腊旅行指南。注重隐私的专属旅伴。',
                                              } as Record<string, string>)[previewLang] || 'INDEPENDENT CURATED GUIDE TO GREECE. PRIVACY-FIRST TRAVEL COMPANION.')
                                            : activeCountryId === 'italy'
                                              ? (({
                                                  en: 'INDEPENDENT CURATED GUIDE TO ITALY. PRIVACY-FIRST TRAVEL COMPANION.',
                                                  sr: 'NEZAVISNI KURIRANI VODIČ ZA ITALIJU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                                                  hu: 'FÜGGETLEN KURÁTORT ÚTIKALAUZ OLASZORSZÁGHOZ. ADATVÉDELEM-ELSŐ ÚTITÁRS.',
                                                  es: 'GUÍA CURADA INDEPENDIENTE DE ITALIA. COMPAÑERO DE VIAJE PRIVADO.',
                                                  de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR ITALIEN. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                                                  ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ИТАЛИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                                                  zh: '独立精选意大利旅行指南。注重隐私的专属旅伴。',
                                                } as Record<string, string>)[previewLang] || 'INDEPENDENT CURATED GUIDE TO ITALY. PRIVACY-FIRST TRAVEL COMPANION.')
                                              : isNonSerbiaPlan
                                                ? (({
                                                    en: 'INDEPENDENT CURATED GUIDE TO MONTENEGRO. PRIVACY-FIRST TRAVEL COMPANION.',
                                                    sr: 'NEZAVISNI KURIRANI VODIČ ZA CRNU GORU. PUTNI SAPUTNIK BEZ PRAĆENJA.',
                                                    hu: 'FÜGGETLEN KURÁTORT ÚTIKALAUZ MONTENEGRÓHOZ. ADATVÉDELEM-ELSŐ ÚTITÁRS.',
                                                    es: 'GUÍA CURADA INDEPENDIENTE DE MONTENEGRO. COMPAÑERO DE VIAJE PRIVADO.',
                                                    de: 'UNABHÄNGIGER KURATIERTER REISEFÜHRER FÜR MONTENEGRO. DATENSCHUTZFREUNDLICHER BEGLEITER.',
                                                    ru: 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ ПО ЧЕРНОГОРИИ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.',
                                                    zh: '独立精选黑山旅行指南。注重隐私的专属旅伴。',
                                                  } as Record<string, string>)[previewLang] || 'INDEPENDENT CURATED GUIDE TO MONTENEGRO. PRIVACY-FIRST TRAVEL COMPANION.')
                                                : activeT.disclaimer_1} {activeT.disclaimer_2}
                                </p>
                                <div className="border-t border-[#EBE9E0] pt-1.5 flex justify-between items-center font-bold uppercase tracking-wider">
                                  <span>{pL.footerBrandLine}</span>
                                  <span>{pL.planItem.toUpperCase()} {idx + 1} {pL.ofWord} {scheduledItems.length}</span>
                                </div>
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>

                    {/* Integrated sharing, printing, and jspdf download triggers inside preview */}
                    <div className="bg-white border-t border-[#E5E3DB] p-4 flex flex-col gap-2 z-10 shadow-lg">
                      {(() => {
                        const pdfDisclosure = getPdfEnglishFallbackDisclosure(language);
                        if (!pdfDisclosure) return null;
                        return (
                          <div
                            data-testid="planner-pdf-english-fallback-disclosure"
                            className="rounded-xl border border-[#C5A059] bg-[#FDF8EC] px-3 py-2.5 text-left space-y-1"
                          >
                            <p className="text-[11px] font-sans font-bold text-[#5B461E] leading-snug">
                              {pdfDisclosure.title}
                            </p>
                            <p className="text-[11px] font-sans text-[#4A3B1E] leading-relaxed">
                              {pdfDisclosure.body}
                            </p>
                          </div>
                        );
                      })()}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={handleDownloadPDF}
                          data-testid="planner-preview-download-pdf-btn"
                          className="h-11 bg-[#1E2E20] hover:bg-black text-[#FAF9F5] rounded-xl text-[8px] font-black uppercase tracking-wider active:scale-95 transition-all flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                        >
                          <Download size={11} className="text-accent-teal" />
                          {modalDownloadLabels[language] || modalDownloadLabels['en']}
                        </button>
                        <button
                          onClick={handlePrintPDF}
                          data-testid="planner-preview-print-share-pdf-btn"
                          className="h-11 border border-border-main bg-white hover:bg-[#FAF9F5] text-brand-charcoal rounded-xl text-[8px] font-black uppercase tracking-wider active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Printer size={11} className="text-[#8C8A7D]" />
                          {modalPrintLabels[language] || modalPrintLabels['en']}
                        </button>
                      </div>
                      {isItineraryApproved && (
                        <button
                          type="button"
                          onClick={handleCopyItinerary}
                          data-testid="planner-preview-copy-itinerary-btn"
                          className="h-10 border border-[#800020]/30 bg-[#FAF9F5] hover:bg-[#F2EFE7] text-[#800020] rounded-xl text-[11px] font-sans font-semibold active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Copy size={13} />
                          <span>{copyUi.buttonLabel}</span>
                        </button>
                      )}
                      <button
                        onClick={() => setShowLivePreview(false)}
                        className="h-10 border border-border-main/50 rounded-xl text-brand-charcoal/60 text-[8px] font-black uppercase tracking-wider active:scale-95 transition-all cursor-pointer bg-neutral-50 hover:bg-[#FAF9F5]"
                      >
                        {modalCloseLabels[language] || modalCloseLabels['en']}
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
            {/* Whole-Itinerary Actions Below Cards */}
            <div className="pt-2 space-y-3">
              <button
                type="button"
                data-testid="planner-add-place-btn"
                onClick={onExplore}
                className="w-full min-h-[50px] px-4 py-2.5 rounded-[12px] border border-[#800020] bg-[#FAF9F5] hover:bg-[#800020]/[0.05] text-[#800020] font-sans font-semibold text-[16px] flex items-center justify-center gap-2 active:scale-[0.99] transition-all cursor-pointer"
              >
                <Plus size={18} strokeWidth={1.9} aria-hidden="true" />
                <span>{t.planner_add_a_place || 'Add a place'}</span>
              </button>

              {!isItineraryApproved ? (
                <button
                  type="button"
                  data-testid="planner-review-itinerary-btn"
                  onClick={() => {
                    triggerHaptic(10);
                    setShowReviewModal(true);
                  }}
                  className="w-full min-h-[52px] px-4 py-2.5 rounded-[12px] bg-[#800020] hover:bg-[#660019] text-white font-sans font-semibold text-[16px] flex items-center justify-center shadow-xs active:scale-[0.99] transition-all cursor-pointer"
                >
                  <span>{t.planner_review_itinerary || 'Review itinerary'}</span>
                </button>
              ) : (
                <div className="space-y-2.5 pt-1" data-testid="planner-approved-export-actions">
                  <div className="relative flex items-stretch w-full rounded-[12px] bg-[#800020] shadow-xs overflow-hidden">
                    <button
                      type="button"
                      data-testid="planner-sync-calendar-btn"
                      onClick={handleSyncCalendar}
                      className="flex-1 min-w-0 min-h-[52px] pl-4 pr-2.5 py-2.5 bg-[#800020] hover:bg-[#660019] text-white flex items-center justify-center gap-2 font-sans font-semibold text-[14.5px] active:scale-[0.99] transition-all cursor-pointer text-center"
                    >
                      <ExternalLink size={16} className="shrink-0" aria-hidden="true" />
                      <span className="leading-snug">{t.sync_calendar}</span>
                    </button>
                    <div className="w-[1px] my-2.5 bg-white/20 shrink-0" aria-hidden="true" />
                    <button
                      type="button"
                      data-testid="planner-sync-help-btn"
                      onClick={() => {
                        triggerHaptic(6);
                        setExportHelpTopic('sync');
                      }}
                      aria-label={t.planner_sync_help_aria || 'How to sync with iOS and Android Calendar'}
                      title={t.planner_sync_help_aria || 'How to sync with iOS and Android Calendar'}
                      className="min-w-[46px] min-h-[52px] px-2.5 flex items-center justify-center bg-[#800020] hover:bg-[#660019] active:bg-[#4D0013] text-white transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80"
                    >
                      <span
                        aria-hidden="true"
                        className="w-[24px] h-[24px] rounded-full bg-[#65765F] ring-1 ring-[#FAF9F5]/45 shadow-xs flex items-center justify-center text-[13px] font-sans font-bold leading-none text-[#FAF9F5]"
                      >
                        ?
                      </span>
                    </button>
                  </div>
                  <div className="relative flex items-stretch w-full rounded-[12px] border border-[#23251E]/40 bg-[#FAF9F5] overflow-hidden">
                    <button
                      type="button"
                      data-testid="planner-share-pdf-btn"
                      onClick={() => setShowLivePreview(true)}
                      className="flex-1 min-w-0 min-h-[50px] pl-4 pr-2.5 py-2.5 bg-[#FAF9F5] hover:bg-[#F2EFE7] text-[#1D1F19] flex items-center justify-center gap-2 font-sans font-semibold text-[14px] active:scale-[0.99] transition-all cursor-pointer text-center"
                    >
                      <Printer size={16} className="text-[#5A584F] shrink-0" aria-hidden="true" />
                      <span className="leading-snug">{shareBtnLabel}</span>
                    </button>
                    <div className="w-[1px] my-2.5 bg-[#23251E]/20 shrink-0" aria-hidden="true" />
                    <button
                      type="button"
                      data-testid="planner-share-help-btn"
                      onClick={() => {
                        triggerHaptic(6);
                        setExportHelpTopic('pdf');
                      }}
                      aria-label={t.planner_pdf_help_aria || 'How to share Event Planner as PDF'}
                      title={t.planner_pdf_help_aria || 'How to share Event Planner as PDF'}
                      className="min-w-[46px] min-h-[50px] px-2.5 flex items-center justify-center bg-[#FAF9F5] hover:bg-[#F2EFE7] active:bg-[#E8E3D8] text-[#65765F] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#65765F]"
                    >
                      <span
                        aria-hidden="true"
                        className="w-[24px] h-[24px] rounded-full bg-[#65765F] shadow-xs flex items-center justify-center text-[13px] font-sans font-bold leading-none text-[#FAF9F5]"
                      >
                        ?
                      </span>
                    </button>
                  </div>
                  <button
                    type="button"
                    data-testid="planner-copy-itinerary-btn"
                    onClick={handleCopyItinerary}
                    className="w-full min-h-[50px] px-4 py-2.5 rounded-[12px] border border-[#23251E]/40 bg-[#FAF9F5] hover:bg-[#F2EFE7] text-[#1D1F19] flex items-center justify-center gap-2 font-sans font-semibold text-[14px] active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <Copy size={16} className="text-[#5A584F] shrink-0" aria-hidden="true" />
                    <span className="leading-snug">{copyUi.buttonLabel}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="planner-review-itinerary-btn"
                    onClick={() => {
                      triggerHaptic(8);
                      setShowReviewModal(true);
                    }}
                    className="w-full min-h-[44px] px-4 py-2 text-[13.5px] font-sans font-semibold text-[#800020] hover:underline cursor-pointer"
                  >
                    {t.planner_review_itinerary || 'Review itinerary'}
                  </button>
                </div>
              )}

              {/* Selectable-text fallback modal when clipboard API is unavailable */}
              <AnimatePresence>
                {copyItineraryFallbackText !== null && (
                  <div
                    data-testid="copy-itinerary-fallback-modal"
                    className="fixed inset-0 bg-black/55 backdrop-blur-xs z-[240] flex items-end sm:items-center justify-center p-0 sm:p-4"
                    role="dialog"
                    aria-modal="true"
                  >
                    <div className="w-full sm:max-w-lg bg-[#FAF9F5] rounded-t-3xl sm:rounded-3xl border border-[#E5E3DB] p-5 space-y-3 shadow-2xl">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-serif text-[18px] font-bold text-[#1E2E20]">
                          {copyUi.fallbackModalTitle}
                        </h4>
                        <button
                          type="button"
                          onClick={() => setCopyItineraryFallbackText(null)}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-[#EFECE4] text-[#5C5E54] cursor-pointer"
                          aria-label={copyUi.closeLabel}
                        >
                          <X size={18} />
                        </button>
                      </div>
                      <p className="text-[12.5px] font-sans text-[#5C5E54] leading-relaxed">
                        {copyUi.fallbackModalHint}
                      </p>
                      <textarea
                        ref={copyItineraryTextareaRef}
                        readOnly
                        rows={10}
                        value={copyItineraryFallbackText}
                        onFocus={(e) => e.currentTarget.select()}
                        data-testid="copy-itinerary-fallback-textarea"
                        className="w-full rounded-xl border border-[#D4D0C2] bg-white p-3 font-mono text-[12px] text-[#1D1F19] leading-relaxed select-text focus:outline-none focus:ring-2 focus:ring-[#800020]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (copyItineraryTextareaRef.current) {
                              copyItineraryTextareaRef.current.focus();
                              copyItineraryTextareaRef.current.select();
                              try {
                                document.execCommand('copy');
                              } catch {
                                // User can copy the selected text directly
                              }
                            }
                          }}
                          className="min-h-[44px] rounded-xl bg-[#800020] hover:bg-[#660019] text-white font-sans font-semibold text-[13px] cursor-pointer"
                        >
                          {copyUi.selectAllLabel}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCopyItineraryFallbackText(null)}
                          className="min-h-[44px] rounded-xl border border-[#23251E]/30 bg-white hover:bg-[#EFECE4] text-[#1D1F19] font-sans font-semibold text-[13px] cursor-pointer"
                        >
                          {copyUi.closeLabel}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </AnimatePresence>

              <div className="px-3 pt-1">
                <p className="text-[11px] text-center text-[#6B695E] leading-relaxed font-sans">
                  {t.privacy_commitment}
                </p>
              </div>
            </div>

            {/* Itinerary Review & Approval Modal */}
            <AnimatePresence>
              {showReviewModal && (
                <div
                  className="fixed inset-0 bg-black/55 backdrop-blur-xs z-[220] flex items-end sm:items-center justify-center p-0 sm:p-4"
                  role="dialog"
                  aria-modal="true"
                  data-testid="planner-review-modal"
                  onClick={() => setShowReviewModal(false)}
                >
                  <motion.div
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 24 }}
                    transition={{ duration: 0.18 }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-[420px] max-h-[85vh] overflow-y-auto bg-[#FAF9F5] border-t sm:border border-[#D8D3C7] rounded-t-[24px] sm:rounded-[24px] p-5 pb-7 shadow-2xl space-y-4 text-left"
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-[#E3DED3] pb-3">
                      <div className="space-y-0.5">
                        <h3 className="font-serif text-[24px] leading-tight font-bold text-[#1D1F19]">
                          {t.planner_review_title || 'Review your itinerary'}
                        </h3>
                        <p className="text-[13.5px] font-sans text-[#5A584F] leading-snug">
                          {t.planner_review_subtitle || 'Confirm your selected places and dates before syncing or sharing the full itinerary.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowReviewModal(false)}
                        aria-label={t.done_label || 'Close'}
                        className="min-w-[44px] min-h-[44px] -mt-1.5 -mr-2 rounded-full flex items-center justify-center text-[#1D1F19] hover:bg-black/5 cursor-pointer shrink-0"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    <div className="flex items-center gap-2.5 text-[14px] font-sans text-[#1D1F19] bg-[#F2EFE7] px-3.5 py-2.5 rounded-[12px] border border-[#E3DED3]">
                      <span className="w-[18px] h-[18px] rounded-full shrink-0 overflow-hidden block" aria-hidden="true">
                        <svg viewBox="0 0 24 24" className="w-full h-full block">
                          <rect x="0" y="0" width="12" height="24" fill="#1D1F19" />
                          <rect x="12" y="0" width="12" height="24" fill="#800020" />
                        </svg>
                      </span>
                      <span>{orbSummaryLine}</span>
                    </div>

                    <ul className="space-y-2.5">
                      {scheduledItems.map((it: any) => {
                        const dateDisplay = formatPlannerDisplayDate(it.scheduledDate, language);
                        return (
                          <li
                            key={it.id}
                            className="p-3 rounded-[12px] bg-white border border-[#E3DED3] flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-serif text-[16px] font-bold text-[#1D1F19] leading-snug break-words">
                                {getLocalizedValue(it, 'title', language) || it.title}
                              </p>
                              {getLocalizedValue(it, 'location', language) && (
                                <p className="text-[12.5px] font-sans text-[#5A584F] truncate mt-0.5">
                                  {getLocalizedValue(it, 'location', language)}
                                </p>
                              )}
                            </div>
                            <span
                              className={`text-[12.5px] font-sans font-semibold shrink-0 pt-0.5 ${
                                dateDisplay ? 'text-[#1D1F19]' : 'text-[#800020]'
                              }`}
                            >
                              {dateDisplay || (t.planner_no_date_set || 'No date set')}
                            </span>
                          </li>
                        );
                      })}
                    </ul>

                    <p className="text-[12.5px] font-sans text-[#5A584F] leading-relaxed">
                      {isItineraryApproved
                        ? (t.planner_approved_export_ready || 'Your itinerary is approved. Full calendar sync and PDF export are ready.')
                        : (t.planner_review_export_note || 'Approving your itinerary unlocks full-itinerary calendar sync (iOS & Android) and PDF sharing. Editing any place or date returns it to Draft.')}
                    </p>

                    <div className="flex flex-col gap-2.5 pt-1">
                      {!isItineraryApproved ? (
                        <button
                          type="button"
                          data-testid="planner-approve-itinerary-btn"
                          onClick={handleApproveItinerary}
                          className="w-full min-h-[48px] px-4 rounded-[12px] bg-[#800020] hover:bg-[#660019] text-white font-sans font-semibold text-[15.5px] cursor-pointer transition-colors"
                        >
                          {t.planner_approve_itinerary || 'Approve itinerary'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid="planner-return-draft-btn"
                          onClick={handleReturnToDraft}
                          className="w-full min-h-[46px] px-4 rounded-[12px] border border-[#800020] bg-[#FAF9F5] hover:bg-[#800020]/[0.05] text-[#800020] font-sans font-semibold text-[15px] cursor-pointer transition-colors"
                        >
                          {t.planner_return_to_draft || 'Return to draft'}
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid="planner-review-cancel-btn"
                        onClick={() => setShowReviewModal(false)}
                        className="w-full min-h-[44px] px-4 rounded-[12px] border border-[#D8D3C7] bg-white hover:bg-[#F4F1E8] text-[#1D1F19] font-sans font-medium text-[14.5px] cursor-pointer transition-colors"
                      >
                        {t.cancel_label || 'Cancel'}
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>

            {/* Step-by-Step Instructions Modal for Calendar Sync & PDF Sharing */}
            {typeof document !== 'undefined' && createPortal(
              <AnimatePresence>
                {exportHelpTopic && (() => {
                  const isSync = exportHelpTopic === 'sync';
                  const helpTitle = isSync
                    ? (t.planner_sync_help_title || 'Sync with iOS / Android Calendar')
                    : (t.planner_pdf_help_title || 'Share Event Planner as PDF');
                  const helpSubtitle = isSync
                    ? (t.planner_sync_help_subtitle || 'Add all approved itinerary stops to your phone calendar in a few taps.')
                    : (t.planner_pdf_help_subtitle || 'Preview, save offline, or send your complete travel dossier as a PDF.');
                  const helpSteps = isSync
                    ? [
                        {
                          title: t.planner_sync_help_step_1_title || 'Check your saved dates',
                          body: t.planner_sync_help_step_1_body || 'Confirm each place in your itinerary has the date you want. Tap "Edit date" on any card if you need to change it first.'
                        },
                        {
                          title: t.planner_sync_help_step_2_title || 'Tap Sync with iOS / Android Calendar',
                          body: t.planner_sync_help_step_2_body || 'IDEMO generates one calendar file (idemo-travel-plan.ics) with every approved stop, location, notes, and GPS coordinates.'
                        },
                        {
                          title: t.planner_sync_help_step_3_title || 'On iPhone / iPad (iOS)',
                          body: t.planner_sync_help_step_3_body || 'Choose Calendar in the Share Sheet and tap Add All. If Safari downloads the file instead, tap the Downloads arrow (↓) or open the Files app, tap idemo-travel-plan.ics, and choose Add All.'
                        },
                        {
                          title: t.planner_sync_help_step_4_title || 'On Android',
                          body: t.planner_sync_help_step_4_body || 'Pick your Calendar app (such as Google Calendar) from the Share Sheet, or open idemo-travel-plan.ics from Downloads and confirm Add or Save.'
                        }
                      ]
                    : [
                        {
                          title: t.planner_pdf_help_step_1_title || 'Tap Share Event Planner as PDF',
                          body: t.planner_pdf_help_step_1_body || 'Opens the Magazine Dossier Preview containing all selected places, dates, travel tips, emergency number (112), and useful Serbian phrases.'
                        },
                        {
                          title: t.planner_pdf_help_step_2_title || 'Review your dossier',
                          body: t.planner_pdf_help_step_2_body || 'Scroll through the preview to check each stop and scheduled date before saving or sending it.'
                        },
                        {
                          title: t.planner_pdf_help_step_3_title || 'Download or share',
                          body: t.planner_pdf_help_step_3_body || 'Tap DOWNLOAD PDF to save idemo-travel-plan.pdf directly to your device, or tap PRINT / SHARE PDF to send via WhatsApp, Email, Messages, AirDrop, or Save as PDF in the print dialog.'
                        },
                        {
                          title: t.planner_pdf_help_step_4_title || 'Return to edit anytime',
                          body: t.planner_pdf_help_step_4_body || 'Tap CLOSE at the bottom of the preview to return to your planner, adjust places or dates, and create a fresh PDF whenever needed.'
                        }
                      ];
                  const helpTip = isSync
                    ? (t.planner_sync_help_tip || 'Tip: You can re-sync anytime after updating your dates or adding new places.')
                    : (t.planner_pdf_help_tip || 'Tip: The saved PDF works completely offline while you travel across Serbia.');

                  return (
                    <div
                      className="fixed inset-0 bg-black/55 backdrop-blur-xs z-[230] flex items-end sm:items-center justify-center p-0 sm:p-4"
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="planner-export-help-title"
                      data-testid={`planner-${exportHelpTopic}-help-modal`}
                      onClick={() => setExportHelpTopic(null)}
                    >
                      <motion.div
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 24 }}
                        transition={{ duration: 0.18 }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-[420px] max-h-[85vh] overflow-y-auto bg-[#FAF9F5] border-t sm:border border-[#D8D3C7] rounded-t-[24px] sm:rounded-[24px] p-5 pb-7 shadow-2xl space-y-4 text-left"
                      >
                        <div className="flex items-start justify-between gap-3 border-b border-[#E3DED3] pb-3">
                          <div className="space-y-1">
                            <span className="block text-[11px] font-sans font-semibold uppercase tracking-[0.12em] text-[#800020]">
                              {t.planner_help_eyebrow || 'Step-by-step guide'}
                            </span>
                            <h3
                              id="planner-export-help-title"
                              className="font-serif text-[23px] leading-tight font-bold text-[#1D1F19]"
                            >
                              {helpTitle}
                            </h3>
                            <p className="text-[13.5px] font-sans text-[#5A584F] leading-snug">
                              {helpSubtitle}
                            </p>
                          </div>
                          <button
                            type="button"
                            data-testid="planner-help-close-x"
                            onClick={() => setExportHelpTopic(null)}
                            aria-label={t.done_label || 'Close'}
                            className="min-w-[44px] min-h-[44px] -mt-1.5 -mr-2 rounded-full flex items-center justify-center text-[#1D1F19] hover:bg-black/5 cursor-pointer shrink-0"
                          >
                            <X size={18} />
                          </button>
                        </div>

                        <ol className="space-y-2.5">
                          {helpSteps.map((step, idx) => (
                            <li
                              key={idx}
                              className="p-3.5 rounded-[12px] bg-white border border-[#E3DED3] flex items-start gap-3"
                            >
                              <span
                                aria-hidden="true"
                                className="w-6 h-6 rounded-full bg-[#800020] text-white text-[12px] font-sans font-bold flex items-center justify-center shrink-0 mt-0.5"
                              >
                                {idx + 1}
                              </span>
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <p className="text-[14px] font-sans font-semibold text-[#1D1F19] leading-snug">
                                  {step.title}
                                </p>
                                <p className="text-[13px] font-sans text-[#4A4942] leading-relaxed">
                                  {step.body}
                                </p>
                              </div>
                            </li>
                          ))}
                        </ol>

                        <div className="rounded-[12px] bg-[#F2EFE7] border border-[#E3DED3] px-3.5 py-2.5">
                          <p className="text-[12.5px] font-sans text-[#4A4942] leading-relaxed">
                            {helpTip}
                          </p>
                        </div>

                        <div className="pt-0.5">
                          <button
                            type="button"
                            data-testid="planner-help-got-it-btn"
                            onClick={() => {
                              triggerHaptic(6);
                              setExportHelpTopic(null);
                            }}
                            className="w-full min-h-[48px] px-4 rounded-[12px] bg-[#800020] hover:bg-[#660019] text-white font-sans font-semibold text-[15px] cursor-pointer transition-colors"
                          >
                            {t.planner_help_got_it || 'Got it'}
                          </button>
                        </div>
                      </motion.div>
                    </div>
                  );
                })()}
              </AnimatePresence>,
              document.body
            )}
        </div>
      )}
      </>
      )}

      {/* 2b. Discreet Personal Request creation option when visitor has no existing requests (independent of itinerary state, omitted when country disabled) */}
      {!hasStoredPersonalRequests && personalRequestsEnabled && (
        <PersonalRequestPlannerSection
          key={`pr-planner-${activeCountryId}-${personalRequestRevision}`}
          language={language}
          countryCode={plannerCountryIso}
          showCreateButton={personalRequestsEnabled}
          onCreateNew={onOpenPersonalRequest}
          placement="discreet"
        />
      )}

      {/* 3. "What can I do today?" — Calm Editorial Single-Card Outing Carousel below Your Itinerary */}
      {(selectedCountryId === 'serbia' || selectedCountryId === 'montenegro' || selectedCountryId === 'croatia' || selectedCountryId === 'hungary') && (
        <>
          {/* Fine Editorial Hairline Divider */}
          <div className="h-[1px] w-full bg-[#DFDAD0]" aria-hidden="true" />

          <TimeBoxedPlanComposer
            allRecommendations={allRecommendations || []}
            scheduledItemIds={scheduledItemIds}
            language={language}
            selectedCountryId={selectedCountryId}
            orbitX={orbitX}
            orbitY={orbitY}
            hasAppliedMoodOrbit={hasAppliedMoodOrbit}
            moodOrbitTime={typeof time === 'number' ? time : undefined}
            budget={budget}
            selectedCategories={selectedCats}
            currentWeather={currentWeather}
            lowSignalMode={lowSignalMode}
            recoveryAnchor={recoveryAnchor}
            onClearRecoveryAnchor={onClearRecoveryAnchor}
            onSavePlan={handleSaveTimeBoxedPlan}
            onViewInPlanner={handleViewInPlanner}
            onAskLocalToTailor={handleAskLocalToTailorPlan}
            onSelectRec={onSelectRec}
            onOpenProducer={
              activeCountryId === 'serbia' || activeCountryId === 'montenegro' || activeCountryId === 'croatia' || activeCountryId === 'hungary'
                ? onOpenMadeInSerbiaProducer
                : undefined
            }
            onOpenMoodOrbit={() => {
              triggerHaptic(8);
              setMoodOrbitModalOpen(true);
            }}
            personalRequestsEnabled={personalRequestsEnabled}
            onOpenPersonalRequest={onOpenPersonalRequest}
          />
        </>
      )}

      {(activeCountryId === 'serbia' || activeCountryId === 'montenegro' || activeCountryId === 'croatia' || activeCountryId === 'hungary') && onOpenMadeInSerbiaProducer && (
        <MadeInSerbiaPlannerSection
          countryId={activeCountryId}
          language={language}
          lowSignalMode={lowSignalMode}
          onOpenProducer={onOpenMadeInSerbiaProducer}
        />
      )}

      {/* Mood Orbit Control Modal for Planner (commits only on Apply) */}
      <ExploreMoodOrbitModal
        isOpen={moodOrbitModalOpen}
        onClose={() => setMoodOrbitModalOpen(false)}
        language={language}
        translations={t}
        orbitX={typeof orbitX === 'number' ? orbitX : 0.5}
        orbitY={typeof orbitY === 'number' ? orbitY : 0.5}
        budget={typeof budget === 'number' ? budget : 100}
        time={typeof time === 'number' ? time : 24}
        selectedCats={selectedCats}
        onApply={(x, y, b, tVal) => {
          onApplyMoodOrbit?.(x, y, b, tVal);
        }}
        onOpenIntroCards={onOpenIntroCards}
        triggerHaptic={triggerHaptic}
      />
    </motion.div>
  );
}

const BUSINESS_PAIRINGS = [
  {
    id: 'p1',
    badge: {
      en: 'Diplomatic Gala',
      sr: 'Diplomatska elegancija',
      zh: '外宾接待 / 商务宴请',
      es: 'Gala diplomática',
      de: 'Diplomatisches Fest',
      ru: 'Дипломатический прием'
    },
    title: {
      en: 'Executive Artistry & Dining',
      sr: 'Umetnički spektakl i otmena večera',
      zh: '前卫艺术大作与殿堂级晚宴',
      es: 'Arte y cena de etiqueta',
      de: 'Executive Kunst & Fine Dining',
      ru: 'Премиум искусство и ужин'
    },
    description: {
      en: 'Synchronize world-class contemporary choreography with Belgrade’s most opulent Belle Époque ballroom fine-dining.',
      sr: 'Spojite vrhunsku savremenu koreografiju sa svečanom večerom u najraskošnijem mermernom salonu Beograda.',
      zh: '将世界级的前卫现代舞演出与旧世界最奢华的挑高大理石金箔晚宴完美相融。',
      es: 'Combine coreografía contemporánea con una cena en el salón Belle Époque más opulento de Belgrado.',
      de: 'Verbinden Sie moderne Choreografie mit Belgrads opulentem Jugendstil-Feinschmecker-Dinner.',
      ru: 'Сочетайте шедевры современной хореографии с ужином в самом роскошном бальном зале Белграда.'
    },
    rec1Id: '96', // Belgrade Dance Festival
    rec2Id: '42'  // Salon 1905
  },
  {
    id: 'p2',
    badge: {
      en: 'Tech Connection',
      sr: 'Tehnološka sinergija',
      zh: '科技创始 / 新一代地标',
      es: 'Conexión tecnológica',
      de: 'Tech-Schnittstelle',
      ru: 'Технологический мост'
    },
    title: {
      en: 'Silos Innovation & Wireless Pioneer',
      sr: 'Inovacija u Silosima i svetski pionir',
      zh: '后工业创意中心与特斯拉传奇',
      es: 'Innovación en Silos y pionero inalámbrico',
      de: 'Silos Innovation & Wireless-Pionier',
      ru: 'Инновации Силосов и гений Теслы'
    },
    description: {
      en: 'Explore future-facing design exhibitions at the Silosi, paired with the brilliant legacy of physical wireless energy.',
      sr: 'Istražite vizionarski industrijski dizajn u startap čvorištu Silosi, uz obilazak legendarne laboratorije Nikole Tesle.',
      zh: '走进在旧水泥筒仓重塑而成的密克瑟创意展，随后朝圣无线电先驱尼古拉·特斯拉的物理奇迹。',
      es: 'Explore el diseño de vanguardia en Silosi con el brillante legado inalámbrico de Nikola Tesla.',
      de: 'Erkunden Sie zukunftsweisende Design-Ausstellungen am Silosi gepaart mit dem Vermächtnis von Nikola Tesla.',
      ru: 'Исследуйте выставки дизайна в Силосах вместе с гениальным наследием великого Николы Теслы.'
    },
    rec1Id: '97', // Mikser Festival
    rec2Id: '7'   // Nikola Tesla Museum
  },
  {
    id: 'p3',
    badge: {
      en: 'Mind & Body Reset',
      sr: 'Bitan spa oporavak',
      zh: '温矿泉复苏与深林电音',
      es: 'Restauración mental',
      de: 'Geist & Körper Reset',
      ru: 'Перезагрузка души и тела'
    },
    title: {
      en: 'Atmospheric Beats & Balneotherapy',
      sr: 'Letnji festivalski ritam i spa tretmani',
      zh: '深林电音派对与热矿泉理疗',
      es: 'Ritmos y balneoterapia',
      de: 'Atmosphärische Beats & Balneotherapie',
      ru: 'Атмосферный ритм и бальнеотерапия'
    },
    description: {
      en: 'Enjoy premium wellness treatments at Roman warm-spring baths, paired with high-energy electronic beats floating in park forests.',
      sr: 'Priuštite sebi dragoceni oporavak u rimskim mineralnim izvorima, uz prateće energične večeri u banjskoj šumi.',
      zh: '在古老罗马矿泉中享受舒缓修复，随后隐入森系湖畔的塞国最潮电音狂欢。',
      es: 'Disfrute de tratamientos de spa romano de aguas termales con ritmos de música electrónica en el bosque.',
      de: 'Genießen Sie erstklassige Wellnessanwendungen in römischen Thermalbädern gepaart mit elektronischen Beats im Kurpark.',
      ru: 'Насладитесь велнес-процедурами в римских лечебных источниках наряду с мощными ритмами в лесу.'
    },
    rec1Id: '100', // Lovefest
    rec2Id: 'PKG-024' // Vrnjačka Banja Mineral Springs & Thermal Wellness (canonical)
  },
  {
    id: 'p4',
    badge: {
      en: 'Corporate Retreat',
      sr: 'Korporativni merak',
      zh: '南方雄关与音乐盛会',
      es: 'Retiro corporativo',
      de: 'Firmen-Retreat',
      ru: 'Корпоративный уикенд'
    },
    title: {
      en: 'Gourmet Southern Jazz & Citadel Ramparts',
      sr: 'Južnjački merak, džez i Niška tvrđava',
      zh: '奥斯曼要塞壁、醇厚爵士与南部烤肉',
      es: 'Jazz sureño y murallas de la ciudadela',
      de: 'Gourmet-Südjazz & Zitadelle',
      ru: 'Южный джаз и древняя цитадель'
    },
    description: {
      en: 'Dine on rich local spice grilling and regional reserve wines during elite concerts inside the high stone walls of Niš Fortress.',
      sr: 'Spojite autentična pikantna jela juga i vrhunska vina sa vrhunskim džez koncertima unutar istorijske Niške tvrđave.',
      zh: '在奥斯曼古要塞的璀璨灯光和醇亮爵士乐中，深度品尝南部极具风味的红肉烧烤与精选地道红酒。',
      es: 'Cene ricas parrilladas locales y vinos de reserva regionales durante los conciertos de jazz en la fortaleza.',
      de: 'Genießen Sie lokales Barbecue und erlesene Weine der Region bei erstklassigen Konzerten in der Festung Niš.',
      ru: 'Попробуйте изысканные южные блюда и вина во время элитных концертов в Нишской крепости.'
    },
    rec1Id: '101', // Nišville Jazz
    rec2Id: '45'   // Niš Fortress
  }
];

const PAIRINGS_TRANSLATIONS: Record<string, any> = {
  en: {
    title: "Executive Curated Pairings",
    subtitle: "Bespoke professional partnerships combining active culture with elite recovery.",
    both_title: "Curated Duo",
    all_discoveries: "All Curated Discoveries",
    click_to_view: "Click either curation below to inspect its itinerary."
  },
  hu: {
    title: "Válogatott párosítások",
    subtitle: "Gondosan összeállított programpárok, amelyek ötvözik a kultúrát és a feltöltődést.",
    both_title: "Válogatott páros",
    all_discoveries: "Minden válogatott felfedezés",
    click_to_view: "Koppintson bármelyik ajánlásra a részletekért."
  },
  sr: {
    title: "Preporučeni poslovni parovi",
    subtitle: "Namenska i pažljivo usklađena iskustva koja spajaju aktivnu kulturu sa oporavkom.",
    both_title: "Usklađeni par",
    all_discoveries: "Sva odabrana otkrića",
    click_to_view: "Kliknite na bilo koje mesto ispod da pogledate detalje plana."
  },
  zh: {
    title: "高管定制尊享组合",
    subtitle: "为世博商务精英和高层代表度身定制的完美行程，合力倍增社交深度与身心静治。",
    both_title: "经典双生组合",
    all_discoveries: "全部精选目的地列表",
    click_to_view: "点击下方任意目的地微卡，即可直接查阅对应行程及预订方案。"
  },
  es: {
    title: "Combinaciones ejecutivas",
    subtitle: "Asociaciones profesionales a la medida que combinan cultura activa y recuperación.",
    both_title: "Dúo seleccionado",
    all_discoveries: "Todos los descubrimientos",
    click_to_view: "Haga clic en cualquiera de las opciones para ver sus detalles."
  },
  de: {
    title: "Executive Kuratierte Paare",
    subtitle: "Maßgeschneiderte professionelle Erlebnisse, die aktive Kultur mit Erholung verbinden.",
    both_title: "Kuriertes Duo",
    all_discoveries: "Alle Entdeckungen",
    click_to_view: "Klicken Sie auf ein Element, um die Reiseroute anzuzeigen."
  },
  ru: {
    title: "Премиум сочетания для бизнеса",
    subtitle: "Специально разработанные комбинации, сочетающие культуру высшего уровня со спа-восстановлением.",
    both_title: "Эксклюзивный дуэт",
    all_discoveries: "Все кураторские открытия",
    click_to_view: "Нажмите на любую карточку ниже, чтобы изучить подробности маршрута."
  }
};

const SORT_TRANSLATIONS: Record<string, any> = {
  en: {
    sort_by: "Sort Transit",
    featured: "Featured Curation",
    shortest: "Shortest Transit",
    longest: "Longest Exploration"
  },
  hu: {
    sort_by: "Rendezés",
    featured: "Kiemelt válogatás",
    shortest: "Legrövidebb út",
    longest: "Leghosszabb élmény"
  },
  sr: {
    sort_by: "Sortiraj prevoz",
    featured: "Istaknute rute",
    shortest: "Najkraći prevoz",
    longest: "Najduže putovanje"
  },
  zh: {
    sort_by: "交通用时排序",
    featured: "默认精选推荐",
    shortest: "极速直达 (耗时最短)",
    longest: "深度探索 (距离较远)"
  },
  es: {
    sort_by: "Ordenar tránsito",
    featured: "Curación recomendada",
    shortest: "Tránsito más corto",
    longest: "Exploración larga"
  },
  de: {
    sort_by: "Anreise sortieren",
    featured: "Empfohlene Kuration",
    shortest: "Kürzeste Anreise",
    longest: "Längste Erkundung"
  },
  ru: {
    sort_by: "Сортировка",
    featured: "Рекомендуемые",
    shortest: "Быстрый транзит",
    longest: "Дальнее исследование"
  }
};

function ExploreScreen({ 
  selectedCountryId = 'serbia',
  language, 
  setLanguage,
  onEmblemTap,
  persistedState,
  onPersistState,
  onSelectRec, 
  recommendations, 
  likedIds,
  onToggleLike,
  onNavigateToProfile, 
  currentArchetype,
  vibeSettings, 
  ratings, 
  lowSignalMode, 
  onToggleLowSignal,
  recordCategoryViewSignal,
  recordQRScanSignal,
  recordMapOpenSignal,
  lpeProfile,
  currentWeather,
  setCurrentWeather,
  currentDayOfWeek,
  setCurrentDayOfWeek,
  currentTimeMinutes,
  setCurrentTimeMinutes,
  proximityReference,
  setProximityReference,
  maxWalkingDistanceKm,
  setMaxWalkingDistanceKm,
  showEverything,
  setShowEverything,
  allRecommendationsLength,
  budget,
  time,
  days,
  selectedCats,
  orbitX,
  orbitY,
  hasAppliedMoodOrbit = false,
  onApplyMoodOrbit,
  madeInSerbiaProducers = [],
  onOpenIntroCards,
  allRecommendations = [],
  editorialCollections = [],
  editorialPillars = [],
  onSelectCollection,
  onSubmitMadeInSerbiaEnquiry,
  onOpenPlanner,
  personalRequestsEnabled = false,
  onOpenPersonalRequest,
  triggerHaptic: propHaptic
}: any) {
  const activeCountryId: CountryId =
    selectedCountryId
      ? findCountryConfigStrict(selectedCountryId)?.id || selectedCountryId
      : 'serbia';
  const activeRegions = useMemo(() => getRegionsForCountry(activeCountryId), [activeCountryId]);
  const triggerHaptic = (pattern: number | number[] = 10) => {
    try {
      if (typeof propHaptic === 'function') propHaptic(pattern);
      else defaultHaptic(pattern);
    } catch (e) {}
  };
  const t = TRANSLATIONS[language] || TRANSLATIONS['en'];
  const personalReqCopy = useMemo(() => getPersonalRequestsUiCopy(language), [language]);
  const supportsMadeInCountry =
    activeCountryId === 'serbia' || activeCountryId === 'montenegro' || activeCountryId === 'croatia' || activeCountryId === 'hungary';
  const madeInSerbiaCopy = useMemo(
    () => getMadeInCountryCopy(language, activeCountryId),
    [language, activeCountryId]
  );
  const useCategoryCarousel = isExploreCategoryCarouselEnabled();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const latestScrollTopRef = useRef<number>(persistedState?.scrollTop ?? 0);

  const [selectedCategory, setSelectedCategory] = useState<string | null>(() => {
    const initial = persistedState?.selectedCategory ?? null;
    if (!supportsMadeInCountry && initial === Category.MADE_IN_SERBIA) return null;
    return initial;
  });
  const [selectedProducerRegion, setSelectedProducerRegion] = useState<MadeInCountryRegionId>(
    persistedState?.selectedProducerRegion ?? 'all'
  );
  const [selectedProducerId, setSelectedProducerId] = useState<string | null>(
    persistedState?.selectedProducerId ?? null
  );
  const [selectedMedicalSubcategory, setSelectedMedicalSubcategory] = useState<MedicalSubcategoryId | 'all'>('all');
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(() => {
    const initial = persistedState?.selectedAreaId ?? null;
    return initial && activeRegions.some((r) => r.id === initial) ? initial : null;
  });
  const [scanOpen, setScanOpen] = useState(false);
  const [selectedVibes, setSelectedVibes] = useState<string[]>(Array.isArray(persistedState?.selectedVibes) ? persistedState.selectedVibes : []);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [moodOrbitModalOpen, setMoodOrbitModalOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'shortest' | 'longest'>(persistedState?.sortBy ?? 'featured');
  const [searchQuery, setSearchQuery] = useState<string>(persistedState?.searchQuery ?? '');
  const [leadingCarouselCategoryKey, setLeadingCarouselCategoryKey] = useState<string>(() => {
    const initial = persistedState?.selectedCategory ?? 'all';
    return !supportsMadeInCountry && initial === Category.MADE_IN_SERBIA ? 'all' : initial;
  });

  const prevExploreCountryRef = useRef<CountryId>(activeCountryId);

  useEffect(() => {
    const countryChanged = prevExploreCountryRef.current !== activeCountryId;
    prevExploreCountryRef.current = activeCountryId;

    if (!supportsMadeInCountry && selectedCategory === Category.MADE_IN_SERBIA) {
      setSelectedCategory(null);
      setLeadingCarouselCategoryKey('all');
    }
    if (selectedAreaId && !activeRegions.some((r) => r.id === selectedAreaId)) {
      setSelectedAreaId(null);
    }
    if (selectedProducerId) {
      const producerExistsInCountry = (Array.isArray(madeInSerbiaProducers) ? madeInSerbiaProducers : []).some(
        (p: MadeInSerbiaProducer) => p.id === selectedProducerId
      );
      if (!producerExistsInCountry) {
        setSelectedProducerId(null);
      }
    }
    if (countryChanged) {
      setSelectedProducerRegion('all');
    }
  }, [activeCountryId, activeRegions, supportsMadeInCountry, selectedCategory, selectedAreaId, selectedProducerId, madeInSerbiaProducers]);

  useEffect(() => {
    onPersistState?.({
      searchQuery,
      selectedCategory,
      selectedAreaId,
      selectedVibes,
      sortBy,
      scrollTop: latestScrollTopRef.current,
      selectedProducerRegion,
      selectedProducerId,
    });
  }, [
    searchQuery,
    selectedCategory,
    selectedAreaId,
    selectedVibes,
    sortBy,
    selectedProducerRegion,
    selectedProducerId,
    onPersistState,
  ]);

  useLayoutEffect(() => {
    const savedScrollTop = persistedState?.scrollTop ?? 0;
    if (savedScrollTop <= 0) return;
    const applyScroll = () => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = savedScrollTop;
      }
    };
    applyScroll();
    const rafId = window.requestAnimationFrame(applyScroll);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleExploreScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const nextScrollTop = event.currentTarget.scrollTop;
    latestScrollTopRef.current = nextScrollTop;
    onPersistState?.({
      searchQuery,
      selectedCategory,
      selectedAreaId,
      selectedVibes,
      sortBy,
      scrollTop: nextScrollTop,
      selectedProducerRegion,
      selectedProducerId,
    });
  };

  const activeFiltersCount =
    (selectedAreaId ? 1 : 0) +
    selectedVibes.length +
    (sortBy !== 'featured' ? 1 : 0);

  useEffect(() => {
    if (searchQuery.trim().length >= 2) {
      const handler = setTimeout(() => {
        trackSearchSignal(searchQuery, recommendations);
      }, 600);
      return () => clearTimeout(handler);
    }
  }, [searchQuery, recommendations]);


  const toggleVibeFilter = (vibe: string) => {
    setSelectedVibes(prev => 
      prev.includes(vibe) 
        ? prev.filter(v => v !== vibe) 
        : [...prev, vibe]
    );
  };

  const publishedMadeInSerbiaCount = useMemo(
    () =>
      (Array.isArray(madeInSerbiaProducers) ? madeInSerbiaProducers : []).filter(
        (p: MadeInSerbiaProducer) => p.publicationStatus === 'published'
      ).length,
    [madeInSerbiaProducers]
  );

  const categories = [
    { id: Category.GASTRONOMY, icon: <Utensils size={15} />, label: "Gastronomy" },
    { id: Category.HISTORY, icon: <Theater size={15} />, label: "History" },
    ...(supportsMadeInCountry
      ? [{ id: Category.MADE_IN_SERBIA, icon: <Sparkles size={15} />, label: madeInSerbiaCopy.categoryTitle }]
      : []),
    { id: Category.NATURE, icon: <MapPin size={15} />, label: "Nature" },
    { id: Category.WELLBEING, icon: <Heart size={15} />, label: "Wellbeing" },
    { id: Category.MEDICAL, icon: <ShieldCheck size={15} />, label: "Medical" },
    { id: Category.TRAVEL, icon: <MapIcon size={15} />, label: "Travel" },
    { id: Category.CLUBBING, icon: <Music size={15} />, label: "Clubbing" },
  ];

  const getCategoryCount = useCallback((catId: string | null) => {
    if (!catId) return recommendations.length;
    if (catId === Category.MADE_IN_SERBIA) return supportsMadeInCountry ? publishedMadeInSerbiaCount : 0;
    return recommendations.filter((r: any) => {
      if (!r.category) return false;
      const rCats = typeof r.category === "string"
        ? r.category.split(",").map((s: string) => s.trim())
        : [r.category];
      return rCats.includes(catId);
    }).length;
  }, [recommendations, publishedMadeInSerbiaCount, supportsMadeInCountry]);

  const getAreaCount = useCallback((regId: string | null) => {
    if (!regId) return recommendations.length;
    return recommendations.filter((r: any) => {
      return isLocationInCountryRegion(r.location || '', regId, activeCountryId, r.id);
    }).length;
  }, [recommendations, activeCountryId]);

  const filteredRecs = showEverything
    ? recommendations
    : recommendations.filter((r: any) => {
        if (selectedCategory && (supportsMadeInCountry || selectedCategory !== Category.MADE_IN_SERBIA)) {
          if (!r.category) return false;
          const rCats = typeof r.category === 'string'
            ? r.category.split(',').map((s: string) => s.trim())
            : [r.category];
          if (!rCats.includes(selectedCategory)) return false;
          if (selectedCategory === Category.MEDICAL && selectedMedicalSubcategory !== 'all') {
            if (resolveMedicalSubcategory(r) !== selectedMedicalSubcategory) return false;
          }
        }
        if (selectedAreaId) {
          if (!isLocationInCountryRegion(r.location || '', selectedAreaId, activeCountryId, r.id)) return false;
        }
        return true;
      });

  const finalFilteredRecs = showEverything
    ? filteredRecs
    : (selectedVibes.length > 0
        ? filteredRecs.filter((r: any) => {
            const itemRating = ratings && ratings[r.id];
            const itemVibe = itemRating?.vibe;
            // Map ratings vibe back to filters
            return selectedVibes.includes(itemVibe || '');
          })
        : filteredRecs);

  const indexedAllRecs = useMemo(
    () => buildExploreSearchIndex<any>(recommendations, language, t),
    [recommendations, language, t]
  );

  const indexedFilteredRecs = useMemo(() => {
    if (finalFilteredRecs.length === recommendations.length) return indexedAllRecs;
    const allowedIds = new Set(finalFilteredRecs.map((r: any) => r.id));
    return indexedAllRecs.filter((entry) => allowedIds.has(entry.item.id));
  }, [indexedAllRecs, finalFilteredRecs, recommendations.length]);

  const exploreSearchResult = useMemo(
    () => runExploreSearch(indexedFilteredRecs, searchQuery),
    [indexedFilteredRecs, searchQuery]
  );

  const searchFilteredRecs = exploreSearchResult.items;
  const isSearchActive = exploreSearchResult.isQueryActive;
  const searchSuggestion = exploreSearchResult.suggestion;

  const broaderSearchFeedback = useMemo(() => {
    if (!isSearchActive || searchFilteredRecs.length > 0) {
      return { hasAllCategoryMatches: false, hasUnfilteredMatches: false };
    }
    const hasActiveScopeFilter = Boolean(selectedCategory || selectedAreaId || selectedVibes.length > 0);
    if (!hasActiveScopeFilter) {
      return { hasAllCategoryMatches: false, hasUnfilteredMatches: false };
    }

    let hasAllCategoryMatches = false;
    if (selectedCategory) {
      const areaVibeScoped = indexedAllRecs.filter((entry) => {
        const r: any = entry.item;
        if (selectedAreaId && !isLocationInCountryRegion(r.location || '', selectedAreaId, activeCountryId, r.id)) {
          return false;
        }
        if (selectedVibes.length > 0) {
          const itemVibe = ratings && ratings[r.id] ? ratings[r.id].vibe : '';
          if (!selectedVibes.includes(itemVibe || '')) return false;
        }
        return true;
      });
      hasAllCategoryMatches = runExploreSearch(areaVibeScoped, searchQuery).items.length > 0;
    }

    const hasUnfilteredMatches = hasAllCategoryMatches
      ? true
      : runExploreSearch(indexedAllRecs, searchQuery).items.length > 0;

    return { hasAllCategoryMatches, hasUnfilteredMatches };
  }, [
    isSearchActive,
    searchFilteredRecs.length,
    selectedCategory,
    selectedAreaId,
    selectedVibes,
    indexedAllRecs,
    ratings,
    searchQuery,
  ]);

  const getTravelMinutes = (item: any): number => {
    if (typeof item.travelTimeMinutes === 'number') {
      return item.travelTimeMinutes;
    }
    const str = String(item.travelTime || '').toLowerCase();
    if (str.includes('minute') || str.includes('min')) {
      const match = str.match(/(\d+)/);
      return match ? parseInt(match[1], 10) : 15;
    }
    if (str.includes('hour') || str.includes('h') || str.includes('sat')) {
      const match = str.match(/([\d.]+)/);
      if (match) {
        return Math.round(parseFloat(match[1]) * 60);
      }
    }
    return 60; // fallback
  };

  const sortedFilteredRecs = useMemo(() => {
    const list = [...searchFilteredRecs];
    if (sortBy === 'shortest') {
      return list.sort((a, b) => getTravelMinutes(a) - getTravelMinutes(b));
    }
    if (sortBy === 'longest') {
      return list.sort((a, b) => getTravelMinutes(b) - getTravelMinutes(a));
    }
    return list;
  }, [searchFilteredRecs, sortBy]);

  if (scanOpen) {
    return (
      <motion.div 
        className="flex-1 p-6 pt-10 space-y-8 overflow-y-auto overflow-x-hidden pb-32 no-scrollbar"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      >
        <React.Suspense fallback={<div className="min-h-[300px] flex items-center justify-center font-mono text-xs text-brand-charcoal/40 animate-pulse">Loading Scanner...</div>}>
          <QRScanner
            language={language}
            translations={TRANSLATIONS}
            recommendations={recommendations}
            onMatch={(id: string) => {
              setScanOpen(false);
              const rec = recommendations.find((r: any) => r.id === id);
              if (rec) {
                if (recordQRScanSignal) {
                  recordQRScanSignal(rec);
                } else {
                  trackQRScanSignal(rec);
                }
              }
              onSelectRec(id);
            }}
            onClose={() => setScanOpen(false)}
            triggerHaptic={triggerHaptic}
          />
        </React.Suspense>
      </motion.div>
    );
  }

  const getConciseExcerpt = (rawText: string): string => {
    const text = String(rawText || '').trim();
    if (!text) return '';
    if (text.length <= 115) return text;
    const sentenceMatch = text.match(/^(.{24,130}?[.!?。])(?:\s|$)/);
    if (sentenceMatch && sentenceMatch[1]) {
      return sentenceMatch[1].trim();
    }
    return text;
  };

  const renderPairingsSection = (gutterClass: string) => (
    <section className="space-y-3 pt-2 pb-1" data-testid="explore-executive-pairings">
      <div className="space-y-1">
        <h3 className="text-[21px] leading-snug font-serif font-semibold text-[#2D3025] tracking-[-0.01em]">
          {(PAIRINGS_TRANSLATIONS[language] || PAIRINGS_TRANSLATIONS['en']).title}
        </h3>
        <p className="text-[12px] text-[#5C5E54] leading-snug font-sans">
          {(PAIRINGS_TRANSLATIONS[language] || PAIRINGS_TRANSLATIONS['en']).subtitle}
        </p>
      </div>

      <HorizontalScrollNav
        fadeBg="#FAF9F5"
        ariaLabel={(PAIRINGS_TRANSLATIONS[language] || PAIRINGS_TRANSLATIONS['en']).title}
        trackClassName={`flex gap-4 pb-3 ${gutterClass} touch-pan-x`}
      >
        {BUSINESS_PAIRINGS.map((p) => {
          const rec1 = recommendations.find((r: any) => r.id === p.rec1Id);
          const rec2 = recommendations.find((r: any) => r.id === p.rec2Id);
          const pairingsLocal = PAIRINGS_TRANSLATIONS[language] || PAIRINGS_TRANSLATIONS['en'];
          if (!rec1 || !rec2) return null;

          return (
            <div
              key={p.id}
              className="w-[286px] flex-shrink-0 bg-white border border-[#E2DFD6] p-4 rounded-[20px] flex flex-col justify-between"
            >
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-[9px] uppercase font-bold tracking-[0.12em] text-[#5C5E54]">
                    {(p.badge as Record<string, string>)[language] || p.badge['en']}
                  </span>
                  <span className="text-[9px] uppercase font-bold text-accent-teal flex items-center gap-1 leading-none">
                    <Zap size={10} />
                    {pairingsLocal.both_title}
                  </span>
                </div>
                <h4 className="text-[15px] font-serif font-bold text-[#2D3025] leading-tight">
                  {(p.title as Record<string, string>)[language] || p.title['en']}
                </h4>
                <p className="text-[11px] text-[#5C5E54] leading-relaxed font-sans mt-1.5 italic">
                  {(p.description as Record<string, string>)[language] || p.description['en']}
                </p>
              </div>

              <div className="mt-3.5 flex flex-col gap-2 bg-[#FAF9F5] p-2 rounded-xl relative border border-[#E7E4DB]">
                <button
                  type="button"
                  onClick={() => onSelectRec(rec1.id)}
                  className="w-full text-left flex gap-2 items-center bg-white hover:bg-[#FAF9F5] p-2 rounded-lg border border-[#E7E4DB] cursor-pointer active:scale-[0.98] transition-all"
                >
                  {lowSignalMode ? (
                    <div className="w-8 h-8 rounded-lg bg-[#FAF9F5] border border-[#E2DFD6] flex items-center justify-center select-none text-[8px] font-mono text-[#8C8A7D] shrink-0">
                      ✦
                    </div>
                  ) : (
                    <LazyImage src={rec1.image} containerClassName="w-8 h-8 rounded-lg flex-shrink-0" className="w-8 h-8 rounded-lg object-cover bg-neutral-100" alt="" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[8px] uppercase font-bold text-[#800020] tracking-wider leading-none">
                      {formatCategory(rec1.category, t)}
                    </p>
                    <h5 className="font-serif text-[12px] font-bold text-[#2D3025] leading-tight truncate mt-0.5">
                      {getLocalizedValue(rec1, 'title', language)}
                    </h5>
                    <p className="text-[9.5px] text-[#5C5A52] font-medium truncate mt-0.5 flex items-center gap-0.5">
                      <Clock size={8} /> {locationService.resolveDisplayTravelTime(rec1.coordinates, rec1.travelTime, language, activeCountryId)}
                    </p>
                  </div>
                  <ChevronRight size={14} className="text-[#800020]/70 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectRec(rec2.id)}
                  className="w-full text-left flex gap-2 items-center bg-white hover:bg-[#FAF9F5] p-2 rounded-lg border border-[#E7E4DB] cursor-pointer active:scale-[0.98] transition-all"
                >
                  {lowSignalMode ? (
                    <div className="w-8 h-8 rounded-lg bg-[#FAF9F5] border border-[#E2DFD6] flex items-center justify-center select-none text-[8px] font-mono text-[#8C8A7D] shrink-0">
                      ✦
                    </div>
                  ) : (
                    <LazyImage src={rec2.image} containerClassName="w-8 h-8 rounded-lg flex-shrink-0" className="w-8 h-8 rounded-lg object-cover bg-neutral-100" alt="" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[8px] uppercase font-bold text-[#800020] tracking-wider leading-none">
                      {formatCategory(rec2.category, t)}
                    </p>
                    <h5 className="font-serif text-[12px] font-bold text-[#2D3025] leading-tight truncate mt-0.5">
                      {getLocalizedValue(rec2, 'title', language)}
                    </h5>
                    <p className="text-[9.5px] text-[#5C5A52] font-medium truncate mt-0.5 flex items-center gap-0.5">
                      <Clock size={8} /> {locationService.resolveDisplayTravelTime(rec2.coordinates, rec2.travelTime, language, activeCountryId)}
                    </p>
                  </div>
                  <ChevronRight size={14} className="text-[#800020]/70 shrink-0" />
                </button>
              </div>
            </div>
          );
        })}
      </HorizontalScrollNav>
    </section>
  );

  const renderExploreEmptyState = () => {
    const trimmedQuery = searchQuery.trim();
    if (isSearchActive) {
      const noResultsHeading = (t.search_no_results_for || 'No results for "{query}"').replace('{query}', trimmedQuery);
      const didYouMeanTemplate = t.search_did_you_mean || 'Did you mean {suggestion}?';
      const [beforeSuggestion, afterSuggestion] = didYouMeanTemplate.split('{suggestion}');

      return (
        <div
          data-testid="explore-search-empty-state"
          className="bg-white border border-[#E2DFD6] p-6 rounded-[16px] text-center space-y-3"
        >
          <h4 className="font-serif text-[19px] font-bold text-[#2D3025] leading-snug break-words">
            {noResultsHeading}
          </h4>

          {searchSuggestion && (
            <div className="pt-0.5">
              <button
                type="button"
                data-testid="explore-search-suggestion-btn"
                onClick={() => {
                  triggerHaptic(8);
                  setSearchQuery(searchSuggestion);
                }}
                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl border border-[#800020]/35 bg-[#800020]/[0.05] hover:bg-[#800020]/[0.09] text-[14px] text-[#2D3025] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
              >
                <span>
                  {beforeSuggestion}
                  <span className="font-semibold text-[#800020] underline underline-offset-2">{searchSuggestion}</span>
                  {afterSuggestion}
                </span>
              </button>
            </div>
          )}

          <p className="text-[13.5px] text-[#5C5A52] leading-relaxed max-w-[280px] mx-auto">
            {broaderSearchFeedback.hasUnfilteredMatches
              ? (t.search_broader_matches_hint || 'Matches are available outside your current filters.')
              : (t.search_empty_hint || 'Try a place name, another spelling, or clear active filters.')}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              data-testid="explore-clear-search-btn"
              onClick={() => {
                setSearchQuery('');
                triggerHaptic(8);
              }}
              className={`inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl text-[13.5px] font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] ${
                personalRequestsEnabled
                  ? 'border border-[#D8D3C8] bg-[#FAF9F5] hover:bg-[#F1EEE5] text-[#2D3025]'
                  : 'bg-[#800020] hover:bg-[#660019] text-white'
              }`}
            >
              {t.clear_search || 'Clear search'}
            </button>

            {broaderSearchFeedback.hasAllCategoryMatches ? (
              <button
                type="button"
                data-testid="explore-search-all-categories-btn"
                onClick={() => {
                  setSelectedCategory(null);
                  triggerHaptic(8);
                }}
                className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl border border-[#D8D3C8] bg-[#FAF9F5] hover:bg-[#F1EEE5] text-[#2D3025] text-[13.5px] font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
              >
                {t.search_all_categories || 'Search all categories'}
              </button>
            ) : broaderSearchFeedback.hasUnfilteredMatches ? (
              <button
                type="button"
                data-testid="explore-reset-scope-filters-btn"
                onClick={() => {
                  setSelectedCategory(null);
                  setSelectedAreaId(null);
                  setSelectedVibes([]);
                  triggerHaptic(8);
                }}
                className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl border border-[#D8D3C8] bg-[#FAF9F5] hover:bg-[#F1EEE5] text-[#2D3025] text-[13.5px] font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
              >
                {t.reset_filters || 'Reset'}
              </button>
            ) : null}
          </div>

          {personalRequestsEnabled && typeof onOpenPersonalRequest === 'function' && (
            <div
              data-testid="explore-search-empty-personal-request-cta"
              className="pt-3.5 mt-1 border-t border-[#ECE9E0] space-y-2.5"
            >
              <p className="font-sans text-[14px] font-medium text-[#2D3025] leading-snug">
                {personalReqCopy.searchEmptyCtaHeading}
              </p>
              <button
                type="button"
                data-testid="explore-search-empty-personal-request-btn"
                onClick={() => {
                  triggerHaptic(8);
                  onOpenPersonalRequest();
                }}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-[14px] bg-[#800020] hover:bg-[#660019] active:scale-[0.99] text-white font-sans font-semibold text-[14.5px] leading-tight flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
              >
                <span>{personalReqCopy.ctaButton}</span>
                <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        data-testid="explore-filter-empty-state"
        className="bg-white border border-[#E2DFD6] p-6 rounded-[16px] text-center space-y-2.5"
      >
        <h4 className="font-serif text-[18px] font-bold text-[#2D3025]">
          {t.no_explore_matches || 'No experiences match these filters'}
        </h4>
        <p className="text-[13px] text-[#5C5A52] leading-relaxed max-w-[260px] mx-auto">
          {activeCountryId === 'montenegro'
            ? (language === 'sr'
                ? 'Pokušajte da uklonite neki filter ili proširite pretragu za više odabranih iskustava u Crnoj Gori.'
                : language === 'es'
                  ? 'Pruebe a quitar un filtro o ampliar la búsqueda para ver más experiencias en Montenegro.'
                  : language === 'de'
                    ? 'Entfernen Sie einen Filter oder erweitern Sie Ihre Suche für weitere Erlebnisse in Montenegro.'
                    : language === 'ru'
                      ? 'Снимите фильтр или расширьте поиск, чтобы увидеть больше впечатлений в Черногории.'
                      : language === 'zh'
                        ? '请尝试清除筛选条件或放宽搜索，以查看更多黑山精选体验。'
                        : 'Try clearing a filter or broadening your search to view more curated Montenegro experiences.')
            : activeCountryId === 'croatia'
              ? (language === 'sr'
                  ? 'Pokušajte ukloniti neki filter ili proširiti pretragu za više odabranih iskustava u Hrvatskoj.'
                  : language === 'es'
                    ? 'Pruebe a quitar un filtro o ampliar la búsqueda para ver más experiencias en Croacia.'
                    : language === 'de'
                      ? 'Entfernen Sie einen Filter oder erweitern Sie Ihre Suche für weitere Erlebnisse in Kroatien.'
                      : language === 'ru'
                        ? 'Снимите фильтр или расширьте поиск, чтобы увидеть больше впечатлений в Хорватии.'
                        : language === 'zh'
                          ? '请尝试清除筛选条件或放宽搜索，以查看更多克罗地亚精选体验。'
                          : 'Try clearing a filter or broadening your search to view more curated Croatia experiences.')
              : activeCountryId === 'hungary'
                ? (language === 'hu'
                    ? 'Próbáljon meg törölni egy szűrőt vagy bővíteni a keresést további válogatott magyarországi élményekért.'
                    : language === 'sr'
                      ? 'Pokušajte da uklonite neki filter ili proširite pretragu za više odabranih iskustava u Mađarskoj.'
                      : language === 'es'
                        ? 'Pruebe a quitar un filtro o ampliar la búsqueda para ver más experiencias en Hungría.'
                        : language === 'de'
                          ? 'Entfernen Sie einen Filter oder erweitern Sie Ihre Suche für weitere Erlebnisse in Ungarn.'
                          : language === 'ru'
                            ? 'Снимите фильтр или расширьте поиск, чтобы увидеть больше впечатлений в Венгрии.'
                            : language === 'zh'
                              ? '请尝试清除筛选条件或放宽搜索，以查看更多匈牙利精选体验。'
                              : 'Try clearing a filter or broadening your search to view more curated Hungary experiences.')
                : activeCountryId === 'spain'
                  ? (language === 'es'
                      ? 'Pruebe a quitar un filtro o ampliar la búsqueda para ver más experiencias curadas en España.'
                      : language === 'sr'
                        ? 'Pokušajte da uklonite neki filter ili proširite pretragu za više odabranih iskustava u Španiji.'
                        : language === 'hu'
                          ? 'Próbáljon meg törölni egy szűrőt vagy bővíteni a keresést további válogatott spanyolországi élményekért.'
                          : language === 'de'
                            ? 'Entfernen Sie einen Filter oder erweitern Sie Ihre Suche für weitere kuratierte Erlebnisse in Spanien.'
                            : language === 'ru'
                              ? 'Снимите фильтр или расширьте поиск, чтобы увидеть больше авторских впечатлений в Испании.'
                              : language === 'zh'
                                ? '请尝试清除筛选条件或放宽搜索，以查看更多西班牙精选体验。'
                                : 'Try clearing a filter or broadening your search to view more curated Spain experiences.')
                  : activeCountryId === 'greece'
                    ? (language === 'sr'
                        ? 'Pokušajte da uklonite neki filter ili proširite pretragu za više odabranih iskustava u Grčkoj.'
                        : language === 'es'
                          ? 'Pruebe a quitar un filtro o ampliar la búsqueda para ver más experiencias curadas en Grecia.'
                          : language === 'hu'
                            ? 'Próbáljon meg törölni egy szűrőt vagy bővíteni a keresést további válogatott görögországi élményekért.'
                            : language === 'de'
                              ? 'Entfernen Sie einen Filter oder erweitern Sie Ihre Suche für weitere kuratierte Erlebnisse in Griechenland.'
                              : language === 'ru'
                                ? 'Снимите фильтр или расширьте поиск, чтобы увидеть больше авторских впечатлений в Греции.'
                                : language === 'zh'
                                  ? '请尝试清除筛选条件或放宽搜索，以查看更多希腊精选体验。'
                                  : 'Try clearing a filter or broadening your search to view more curated Greece experiences.')
                    : activeCountryId === 'turkey'
                      ? (language === 'sr'
                          ? 'Pokušajte da uklonite neki filter ili proširite pretragu za više odabranih iskustava u Turskoj.'
                          : language === 'es'
                            ? 'Pruebe a quitar un filtro o ampliar la búsqueda para ver más experiencias curadas en Turquía.'
                            : language === 'hu'
                              ? 'Próbáljon meg törölni egy szűrőt vagy bővíteni a keresést további válogatott törökországi élményekért.'
                              : language === 'de'
                                ? 'Entfernen Sie einen Filter oder erweitern Sie Ihre Suche für weitere kuratierte Erlebnisse in der Türkei.'
                                : language === 'ru'
                                  ? 'Снимите фильтр или расширьте поиск, чтобы увидеть больше авторских впечатлений в Турции.'
                                  : language === 'zh'
                                    ? '请尝试清除筛选条件或放宽搜索，以查看更多土耳其精选体验。'
                                    : 'Try clearing a filter or broadening your search to view more curated Turkey experiences.')
                      : activeCountryId === 'italy'
                        ? (language === 'sr'
                            ? 'Pokušajte da uklonite neki filter ili proširite pretragu za više odabranih iskustava u Italiji.'
                            : language === 'es'
                              ? 'Pruebe a quitar un filtro o ampliar la búsqueda para ver más experiencias curadas en Italia.'
                              : language === 'hu'
                                ? 'Próbáljon meg törölni egy szűrőt vagy bővíteni a keresést további válogatott olaszországi élményekért.'
                                : language === 'de'
                                  ? 'Entfernen Sie einen Filter oder erweitern Sie Ihre Suche für weitere kuratierte Erlebnisse in Italien.'
                                  : language === 'ru'
                                    ? 'Снимите фильтр или расширьте поиск, чтобы увидеть больше авторских впечатлений в Италии.'
                                    : language === 'zh'
                                      ? '请尝试清除筛选条件或放宽搜索，以查看更多意大利精选体验。'
                                      : 'Try clearing a filter or broadening your search to view more curated Italy experiences.')
                        : (t.no_explore_matches_desc || 'Try clearing a filter or broadening your search to view more curated Serbia experiences.')}
        </p>
        <button
          type="button"
          onClick={() => {
            setSelectedCategory(null);
            setSelectedAreaId(null);
            setSelectedVibes([]);
            setSortBy('featured');
            setSearchQuery('');
            triggerHaptic(8);
          }}
          className="mt-1 inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-[#800020] text-white text-[13px] font-semibold cursor-pointer"
        >
          {t.reset_filters || 'Reset'}
        </button>
      </div>
    );
  };

  const handleSelectCategoryItem = (catId: string | null) => {
    setSelectedCategory(catId);
    if (catId !== Category.MEDICAL) {
      setSelectedMedicalSubcategory('all');
    }
    if (catId !== Category.MADE_IN_SERBIA) {
      setSelectedProducerId(null);
    }
    setLeadingCarouselCategoryKey(catId ?? 'all');
    triggerHaptic(10);
    if (catId) {
      if (recordCategoryViewSignal) {
        recordCategoryViewSignal(catId);
      } else {
        trackCategoryViewSignal(catId);
      }
    }
  };

  const activeProducer = useMemo(() => {
    if (!selectedProducerId) return null;
    return (
      (Array.isArray(madeInSerbiaProducers) ? madeInSerbiaProducers : []).find(
        (p: MadeInSerbiaProducer) => p.id === selectedProducerId
      ) || null
    );
  }, [madeInSerbiaProducers, selectedProducerId]);

  return (
    <div
      className="flex-1 flex flex-col min-h-0 relative overflow-hidden bg-[#FAF9F5]"
      id="explore-screen-wrapper"
      data-testid="explore-screen"
    >
      <motion.div
        ref={scrollContainerRef}
        onScroll={handleExploreScroll}
        className="flex-1 px-5 pt-3 pb-32 overflow-y-auto overflow-x-hidden no-scrollbar space-y-3.5"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
      >
        {/* 1. Shared Approved Home Masthead (No seasonal greeting on Explore) */}
        <IdemoScreenMasthead
          language={language}
          setLanguage={setLanguage}
          onEmblemTap={onEmblemTap}
          triggerHaptic={triggerHaptic}
          t={t}
          testIdPrefix="explore"
          selectedCountryId={activeCountryId}
        />

        {supportsMadeInCountry && selectedCategory === Category.MADE_IN_SERBIA ? (
          activeProducer ? (
            <MadeInSerbiaDetailView
              producer={activeProducer}
              allRecommendations={allRecommendations.length > 0 ? allRecommendations : recommendations}
              countryId={activeCountryId}
              language={language}
              lowSignalMode={lowSignalMode}
              onBack={() => {
                triggerHaptic(8);
                setSelectedProducerId(null);
                if (scrollContainerRef.current) {
                  scrollContainerRef.current.scrollTop = 0;
                }
              }}
              onOpenLinkedRecommendation={(recId) => {
                triggerHaptic(8);
                onSelectRec(recId);
              }}
              onSubmitProducerEnquiry={
                onSubmitMadeInSerbiaEnquiry ||
                (async () => ({ success: false, error: 'Concierge unavailable' }))
              }
              onOpenPlanner={onOpenPlanner}
            />
          ) : (
            <MadeInSerbiaCategoryView
              producers={madeInSerbiaProducers}
              countryId={activeCountryId}
              selectedRegion={selectedProducerRegion}
              onSelectRegion={(region) => {
                triggerHaptic(8);
                setSelectedProducerRegion(region);
              }}
              onSelectProducer={(producerId) => {
                triggerHaptic(10);
                setSelectedProducerId(producerId);
                if (scrollContainerRef.current) {
                  scrollContainerRef.current.scrollTop = 0;
                }
              }}
              onBackToExplore={() => {
                triggerHaptic(8);
                setSelectedProducerId(null);
                setSelectedCategory(null);
              }}
              language={language}
              lowSignalMode={lowSignalMode}
            />
          )
        ) : (
        <>
        {/* 2. Explore Serif Heading (Country-aware) */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <h1
            data-testid="explore-heading"
            className="font-serif text-[36px] font-normal leading-[1.06] tracking-[-0.02em] text-[#1D1F19]"
          >
            {activeCountryId === 'montenegro'
              ? (language === 'sr'
                  ? 'Istraži Crnu Goru'
                  : language === 'es'
                    ? 'Explorar Montenegro'
                    : language === 'de'
                      ? 'Montenegro entdecken'
                      : language === 'ru'
                        ? 'Открыть Черногорию'
                        : language === 'zh'
                          ? '探索黑山'
                          : 'Explore Montenegro')
              : activeCountryId === 'croatia'
                ? (language === 'sr'
                    ? 'Istraži Hrvatsku'
                    : language === 'es'
                      ? 'Explorar Croacia'
                      : language === 'de'
                        ? 'Kroatien entdecken'
                        : language === 'ru'
                          ? 'Открыть Хорватию'
                          : language === 'zh'
                            ? '探索克罗地亚'
                            : 'Explore Croatia')
                : activeCountryId === 'hungary'
                  ? (language === 'hu'
                      ? 'Fedezze fel Magyarországot'
                      : language === 'sr'
                        ? 'Istraži Mađarsku'
                        : language === 'es'
                          ? 'Explorar Hungría'
                          : language === 'de'
                            ? 'Ungarn entdecken'
                            : language === 'ru'
                              ? 'Открыть Венгрию'
                              : language === 'zh'
                                ? '探索匈牙利'
                                : 'Explore Hungary')
                  : activeCountryId === 'spain'
                    ? (language === 'es'
                        ? 'Explorar España'
                        : language === 'sr'
                          ? 'Istraži Španiju'
                          : language === 'hu'
                            ? 'Fedezze fel Spanyolországot'
                            : language === 'de'
                              ? 'Spanien entdecken'
                              : language === 'ru'
                                ? 'Открыть Испанию'
                                : language === 'zh'
                                  ? '探索西班牙'
                                  : 'Explore Spain')
                    : activeCountryId === 'greece'
                      ? (language === 'sr'
                          ? 'Istraži Grčku'
                          : language === 'es'
                            ? 'Explorar Grecia'
                            : language === 'hu'
                              ? 'Fedezze fel Görögországot'
                              : language === 'de'
                                ? 'Griechenland entdecken'
                                : language === 'ru'
                                  ? 'Открыть Грецию'
                                  : language === 'zh'
                                    ? '探索希腊'
                                    : 'Explore Greece')
                      : activeCountryId === 'turkey'
                        ? (language === 'sr'
                            ? 'Istraži Tursku'
                            : language === 'es'
                              ? 'Explorar Turquía'
                              : language === 'hu'
                                ? 'Fedezze fel Törökországot'
                                : language === 'de'
                                  ? 'Türkei entdecken'
                                  : language === 'ru'
                                    ? 'Открыть Турцию'
                                    : language === 'zh'
                                      ? '探索土耳其'
                                      : 'Explore Turkey')
                        : activeCountryId === 'italy'
                          ? (language === 'sr'
                              ? 'Istraži Italiju'
                              : language === 'es'
                                ? 'Explorar Italia'
                                : language === 'hu'
                                  ? 'Fedezze fel Olaszországot'
                                  : language === 'de'
                                    ? 'Italien entdecken'
                                    : language === 'ru'
                                      ? 'Открыть Италию'
                                      : language === 'zh'
                                        ? '探索意大利'
                                        : 'Explore Italy')
                          : (t.explore_serbia || 'Explore Serbia')}
          </h1>
          <CompanionHelpButton context="explore_filters" className="-mr-2 shrink-0" />
        </div>

        {/* 3. Search Field (matching reference, with unobtrusive Filters trigger preserving all filters) */}
        <div className="relative">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[#1D1F19]/80 pointer-events-none stroke-[1.8]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.search_places_and_experiences || t.search_experiences || 'Search places and experiences'}
            aria-label={t.search_places_and_experiences || t.search_experiences || 'Search places and experiences'}
            data-testid="explore-search-input"
            className={`w-full h-[46px] pl-10 ${searchQuery ? 'pr-[76px]' : 'pr-11'} bg-[#FAF9F5] border border-[#6E6C60]/65 rounded-[14px] text-[14.5px] font-sans font-normal placeholder-[#6E6C60] text-[#1D1F19] focus:outline-none focus:border-[#800020] transition-colors`}
          />
          <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center">
            {searchQuery && (
              <button
                type="button"
                data-testid="explore-search-clear-btn"
                onClick={() => setSearchQuery('')}
                aria-label={t.clear_all || 'Clear'}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#5C5A52] hover:text-[#1D1F19] text-xs font-bold cursor-pointer rounded-full"
              >
                ✕
              </button>
            )}
            <button
              type="button"
              data-testid="explore-filters-button"
              aria-label={t.filters_label || 'Filters'}
              onClick={() => {
                triggerHaptic(8);
                setFiltersOpen(true);
              }}
              className={`min-w-[40px] min-h-[40px] px-2 flex items-center justify-center gap-1 rounded-[10px] transition-colors cursor-pointer ${
                activeFiltersCount > 0
                  ? 'text-[#800020]'
                  : 'text-[#5C5A52] hover:text-[#1D1F19]'
              }`}
            >
              <SlidersHorizontal size={16} strokeWidth={1.8} />
              {activeFiltersCount > 0 && (
                <span className="text-[11px] font-sans font-bold tabular-nums leading-none">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* 3b. Compact Primary Personal Request CTA (Below search field, above category selector; suppressed during zero-result search to prevent duplicate CTA) */}
        {personalRequestsEnabled &&
          typeof onOpenPersonalRequest === 'function' &&
          !(isSearchActive && sortedFilteredRecs.length === 0) && (
            <section
              data-testid="explore-personal-request-cta"
              aria-label={personalReqCopy.ctaHeading}
              className="pt-0.5"
            >
              <button
                type="button"
                data-testid="explore-personal-request-btn"
                onClick={() => {
                  triggerHaptic(8);
                  onOpenPersonalRequest();
                }}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-[14px] bg-[#800020] hover:bg-[#660019] active:scale-[0.99] text-white font-sans font-semibold text-[15px] leading-tight flex items-center justify-center gap-2 shadow-[0_2px_10px_rgba(128,0,32,0.18)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F5]"
              >
                <span>{personalReqCopy.ctaButton}</span>
                <ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </section>
          )}

        {/* 4. Category Selector (Respects isExploreCategoryCarouselEnabled feature flag) */}
        {useCategoryCarousel ? (
          <div className="-mx-1">
            <ExploreCategoryCarousel
              categories={categories}
              selectedCategory={selectedCategory}
              onSelectCategory={handleSelectCategoryItem}
              getCategoryCount={getCategoryCount}
              translations={t}
              recommendations={recommendations}
              countryId={activeCountryId}
              lowSignalMode={lowSignalMode}
              onLeadingCategoryChange={setLeadingCarouselCategoryKey}
            />
          </div>
        ) : (
          <HorizontalScrollNav
            className="-mx-5"
            testId="explore-category-pills"
            role="listbox"
            ariaLabel={t.categories_label || 'Categories'}
            fadeBg="#FAF9F5"
            trackClassName="flex gap-2 pb-0.5 px-5 touch-pan-x items-center"
          >
            <button
              type="button"
              role="option"
              aria-selected={!selectedCategory}
              data-category-id="all"
              onClick={() => handleSelectCategoryItem(null)}
              className={`min-h-[40px] px-4 py-1.5 rounded-full text-[14.5px] font-sans font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] ${
                !selectedCategory
                  ? 'bg-[#800020] text-white border-[#800020]'
                  : 'bg-[#FAF9F5] text-[#1D1F19] border-[#737065]/65 hover:border-[#1D1F19]'
              }`}
            >
              {t.all || 'All'}
            </button>
            {categories.map((cat) => {
              const isActive = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  data-category-id={cat.id}
                  onClick={() => handleSelectCategoryItem(cat.id)}
                  className={`min-h-[40px] px-4 py-1.5 rounded-full text-[14.5px] font-sans font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] ${
                    isActive
                      ? 'bg-[#800020] text-white border-[#800020]'
                      : 'bg-[#FAF9F5] text-[#1D1F19] border-[#737065]/65 hover:border-[#1D1F19]'
                  }`}
                >
                  {t['category_' + cat.id.toLowerCase()] || cat.label}
                </button>
              );
            })}
          </HorizontalScrollNav>
        )}

        {/* 4b. Organic Signature Collections Discovery (Hidden during search/category filter or when country has 0 published collections) */}
        {!searchQuery.trim() && !selectedCategory && onSelectCollection && (
          <ExploreSignatureCollectionsSection
            collections={editorialCollections}
            knownPillars={editorialPillars}
            allRecommendations={allRecommendations.length > 0 ? allRecommendations : recommendations}
            language={language}
            lowSignalMode={lowSignalMode}
            onSelectCollection={onSelectCollection}
          />
        )}

        {/* Progressive-Disclosure Medical Subcategory Strip (Visible ONLY when Medical is selected) */}
        {selectedCategory === Category.MEDICAL && (
          <HorizontalScrollNav
            className="-mx-5"
            testId="explore-medical-subcategories"
            role="listbox"
            ariaLabel={language === 'sr' ? 'Medicinske podkategorije' : 'Medical specialties'}
            fadeBg="#FAF9F5"
            trackClassName="flex gap-2 pb-0.5 px-5 touch-pan-x items-center"
          >
            <button
              type="button"
              role="option"
              aria-selected={selectedMedicalSubcategory === 'all'}
              data-testid="medical-subcat-all"
              onClick={() => {
                setSelectedMedicalSubcategory('all');
                triggerHaptic(8);
              }}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[13px] font-sans font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedMedicalSubcategory === 'all'
                  ? 'bg-[#2D3025] text-[#FAF9F5] border-[#2D3025]'
                  : 'bg-white text-[#2D3025] border-[#D8D3C8] hover:border-[#2D3025]'
              }`}
            >
              {getMedicalSubcategoryLabel('all', language)}
            </button>
            {MEDICAL_SUBCATEGORIES.map((sub) => {
              const isSubActive = selectedMedicalSubcategory === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  role="option"
                  aria-selected={isSubActive}
                  data-testid={`medical-subcat-${sub.id}`}
                  onClick={() => {
                    setSelectedMedicalSubcategory(sub.id);
                    triggerHaptic(8);
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[13px] font-sans font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSubActive
                      ? 'bg-[#800020] text-[#FAF9F5] border-[#800020]'
                      : 'bg-white text-[#2D3025] border-[#D8D3C8] hover:border-[#800020]'
                  }`}
                >
                  {getMedicalSubcategoryLabel(sub.id, language)}
                </button>
              );
            })}
          </HorizontalScrollNav>
        )}

        {/* Active Secondary Filter Reset Bar (only shown when non-category filters are applied) */}
        {activeFiltersCount > 0 && (
          <div className="flex items-center justify-between gap-2 text-[13px] font-sans text-[#5A584F] -mt-1">
            <span>
              {t.filters_label || 'Filters'}: {activeFiltersCount}
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedAreaId(null);
                setSelectedVibes([]);
                setSortBy('featured');
                triggerHaptic(8);
              }}
              className="text-[13px] font-semibold text-[#800020] hover:underline cursor-pointer min-h-[36px] flex items-center"
            >
              {t.reset_filters || 'Reset'}
            </button>
          </div>
        )}

        {/* 5. Recommendation Results (Home Editorial Card Styling) */}
        <section className="space-y-6 pt-0.5" aria-label={t.explore_results_heading || 'Recommended experiences'}>
          {sortedFilteredRecs.length > 0 ? (
            <div className="space-y-6" data-testid="explore-results-list">
              {sortedFilteredRecs.map((item: any) => (
                <HomeRecommendationCard
                  key={item.id}
                  item={item}
                  isCenter={true}
                  interactiveCard={true}
                  testIdPrefix="explore"
                  language={language}
                  t={t}
                  lowSignalMode={lowSignalMode}
                  isLiked={Boolean(likedIds?.has(String(item.id).trim()))}
                  onToggleLike={onToggleLike}
                  triggerHaptic={triggerHaptic}
                  onSelect={(id) => {
                    triggerHaptic(8);
                    onSelectRec(id);
                  }}
                />
              ))}
            </div>
          ) : (
            renderExploreEmptyState()
          )}
        </section>
        </>
        )}
      </motion.div>

      {/* Filters Bottom Sheet (Belgrade Areas, Vibe, Sort, QR, Low Signal) */}
      <AnimatePresence>
        {filtersOpen && (
          <div
            className="fixed inset-0 z-[175] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label={t.filters_label || 'Filters'}
            data-testid="explore-filters-sheet"
            onClick={() => setFiltersOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 28 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[420px] max-h-[85vh] overflow-y-auto bg-[#FAF9F5] border-t sm:border border-[#E2DFD6] rounded-t-[24px] sm:rounded-[24px] px-4 pt-4 pb-6 shadow-[0_-12px_40px_rgba(0,0,0,0.16)] space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[#E2DFD6] pb-3">
                <h3 className="font-serif text-[22px] font-bold text-[#2D3025]">
                  {t.filters_label || 'Filters'}
                </h3>
                <button
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                  aria-label={t.done_label || 'Done'}
                  className="min-w-[44px] min-h-[44px] -mr-2 rounded-full flex items-center justify-center text-[#2D3025] hover:bg-black/5 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Country Regions */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[#2D3025]">
                    {activeCountryId === 'montenegro'
                      ? (language === 'sr'
                          ? 'Regije Crne Gore'
                          : language === 'es'
                            ? 'Regiones de Montenegro'
                            : language === 'de'
                              ? 'Regionen Montenegros'
                              : language === 'ru'
                                ? 'Регионы Черногории'
                                : language === 'zh'
                                  ? '黑山地区'
                                  : 'Montenegro Regions')
                      : activeCountryId === 'croatia'
                        ? (language === 'sr'
                            ? 'Regije Hrvatske'
                            : language === 'es'
                              ? 'Regiones de Croacia'
                              : language === 'de'
                                ? 'Regionen Kroatiens'
                                : language === 'ru'
                                  ? 'Регионы Хорватии'
                                  : language === 'zh'
                                    ? '克罗地亚地区'
                                    : 'Croatia Regions')
                        : activeCountryId === 'hungary'
                          ? (language === 'hu'
                              ? 'Magyarország régiói'
                              : language === 'sr'
                                ? 'Regije Mađarske'
                                : language === 'es'
                                  ? 'Regiones de Hungría'
                                  : language === 'de'
                                    ? 'Regionen Ungarns'
                                    : language === 'ru'
                                      ? 'Регионы Венгрии'
                                      : language === 'zh'
                                        ? '匈牙利地区'
                                        : 'Hungary Regions')
                          : activeCountryId === 'spain'
                            ? (language === 'es'
                                ? 'Regiones de España'
                                : language === 'sr'
                                  ? 'Regije Španije'
                                  : language === 'hu'
                                    ? 'Spanyolország régiói'
                                    : language === 'de'
                                      ? 'Regionen Spaniens'
                                      : language === 'ru'
                                        ? 'Регионы Испании'
                                        : language === 'zh'
                                          ? '西班牙地区'
                                          : 'Spain Regions')
                            : activeCountryId === 'greece'
                              ? (language === 'sr'
                                  ? 'Regije Grčke'
                                  : language === 'es'
                                    ? 'Regiones de Grecia'
                                    : language === 'hu'
                                      ? 'Görögország régiói'
                                      : language === 'de'
                                        ? 'Regionen Griechenlands'
                                        : language === 'ru'
                                          ? 'Регионы Греции'
                                          : language === 'zh'
                                            ? '希腊地区'
                                            : 'Greece Regions')
                              : activeCountryId === 'turkey'
                                ? (language === 'sr'
                                    ? 'Regije Turske'
                                    : language === 'es'
                                      ? 'Regiones de Turquía'
                                      : language === 'hu'
                                        ? 'Törökország régiói'
                                        : language === 'de'
                                          ? 'Regionen der Türkei'
                                          : language === 'ru'
                                            ? 'Регионы Турции'
                                            : language === 'zh'
                                              ? '土耳其地区'
                                              : 'Turkey Regions')
                                : activeCountryId === 'italy'
                                  ? (language === 'sr'
                                      ? 'Regije Italije'
                                      : language === 'es'
                                        ? 'Regiones de Italia'
                                        : language === 'hu'
                                          ? 'Olaszország régiói'
                                          : language === 'de'
                                            ? 'Regionen Italiens'
                                            : language === 'ru'
                                              ? 'Регионы Италии'
                                              : language === 'zh'
                                                ? '意大利地区'
                                                : 'Italy Regions')
                                  : (t.areas_label || 'Belgrade Areas')}
                  </span>
                  {selectedAreaId && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAreaId(null);
                        triggerHaptic(8);
                      }}
                      className="text-[12px] font-semibold text-[#800020] cursor-pointer"
                    >
                      {t.clear_all || 'Clear All'}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAreaId(null);
                      triggerHaptic(8);
                    }}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-[13px] font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      !selectedAreaId
                        ? 'bg-[#800020] border-[#800020] text-white'
                        : 'bg-white border-[#E2DFD6] text-[#2D3025] hover:border-[#C9C4B6]'
                    }`}
                  >
                    <span className="truncate">{t.all || 'All'}</span>
                    <span className={`text-[11px] tabular-nums shrink-0 ${!selectedAreaId ? 'text-white/85' : 'text-[#6E6C60]'}`}>
                      {getAreaCount(null)}
                    </span>
                  </button>
                  {activeRegions.map((reg) => {
                    const isActive = selectedAreaId === reg.id;
                    return (
                      <button
                        key={reg.id}
                        type="button"
                        data-area-id={reg.id}
                        onClick={() => {
                          setSelectedAreaId(isActive ? null : reg.id);
                          triggerHaptic(8);
                        }}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-[13px] font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-[#800020] border-[#800020] text-white'
                            : 'bg-white border-[#E2DFD6] text-[#2D3025] hover:border-[#C9C4B6]'
                        }`}
                      >
                        <span className="truncate">{reg.name[language as keyof typeof reg.name] || reg.name.en}</span>
                        <span className={`text-[11px] tabular-nums shrink-0 ${isActive ? 'text-white/85' : 'text-[#6E6C60]'}`}>
                          {getAreaCount(reg.id)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Vibe Filter */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[#2D3025]">
                    {t.vibe_label || 'Vibe'}
                  </span>
                  {selectedVibes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVibes([]);
                        triggerHaptic(8);
                      }}
                      className="text-[12px] font-semibold text-[#800020] cursor-pointer"
                    >
                      {t.clear_all || 'Clear All'}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'like', label: (FEEDBACK_TRANSLATIONS[language] || FEEDBACK_TRANSLATIONS['en']).perfect },
                    { id: 'intrigue', label: (FEEDBACK_TRANSLATIONS[language] || FEEDBACK_TRANSLATIONS['en']).intrigue },
                    { id: 'dislike', label: (FEEDBACK_TRANSLATIONS[language] || FEEDBACK_TRANSLATIONS['en']).skip },
                  ] as const).map((vibeOpt) => {
                    const active = selectedVibes.includes(vibeOpt.id);
                    return (
                      <button
                        key={vibeOpt.id}
                        type="button"
                        onClick={() => {
                          toggleVibeFilter(vibeOpt.id);
                          triggerHaptic(8);
                        }}
                        className={`min-h-[44px] px-2 py-2 rounded-xl border text-[12.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#800020] border-[#800020] text-white'
                            : 'bg-white border-[#E2DFD6] text-[#2D3025] hover:border-[#C9C4B6]'
                        }`}
                      >
                        <Heart size={13} fill={active ? '#FFFFFF' : 'none'} className={active ? 'text-white' : 'text-[#800020]'} />
                        <span className="truncate">{vibeOpt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sort */}
              <div className="space-y-2.5">
                <span className="text-[13px] font-semibold text-[#2D3025] block">
                  {(SORT_TRANSLATIONS[language] || SORT_TRANSLATIONS['en']).sort_by}
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {(['featured', 'shortest', 'longest'] as const).map((opt) => {
                    const active = sortBy === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        data-sort-option={opt}
                        onClick={() => {
                          setSortBy(opt);
                          triggerHaptic(8);
                        }}
                        className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-left text-[13.5px] font-medium flex items-center justify-between cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#800020]/[0.06] border-[#800020] text-[#800020] font-semibold'
                            : 'bg-white border-[#E2DFD6] text-[#2D3025] hover:border-[#C9C4B6]'
                        }`}
                      >
                        <span>{(SORT_TRANSLATIONS[language] || SORT_TRANSLATIONS['en'])[opt]}</span>
                        {active && <span className="text-xs font-bold">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Utilities: QR Scan & Low Signal Mode */}
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#E2DFD6]">
                <button
                  type="button"
                  data-testid="explore-filters-qr-btn"
                  onClick={() => {
                    triggerHaptic(10);
                    setFiltersOpen(false);
                    setScanOpen(true);
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-[#E2DFD6] bg-white text-[#2D3025] text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer hover:border-[#C9C4B6]"
                >
                  <QrCode size={16} className="text-[#800020] shrink-0" />
                  <span className="truncate">{t.scan_qr || 'Scan QR Code'}</span>
                </button>

                <button
                  type="button"
                  data-testid="explore-filters-low-signal-btn"
                  onClick={() => {
                    triggerHaptic(8);
                    onToggleLowSignal?.();
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    lowSignalMode
                      ? 'bg-[#800020]/[0.08] border-[#800020] text-[#800020]'
                      : 'bg-white border-[#E2DFD6] text-[#2D3025] hover:border-[#C9C4B6]'
                  }`}
                >
                  <span className="truncate">{t.low_signal_label || 'Low Signal Mode'}</span>
                </button>
              </div>

              {/* Sheet Footer Actions */}
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAreaId(null);
                    setSelectedVibes([]);
                    setSortBy('featured');
                    triggerHaptic(8);
                  }}
                  className="min-h-[46px] px-4 rounded-xl border border-[#D8D3C8] bg-white text-[#2D3025] text-[14px] font-semibold cursor-pointer hover:bg-[#F5F4EE]"
                >
                  {t.reset_filters || 'Reset'}
                </button>
                <button
                  type="button"
                  data-testid="explore-filters-done-btn"
                  onClick={() => setFiltersOpen(false)}
                  className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#800020] hover:bg-[#660019] text-white text-[14px] font-bold cursor-pointer"
                >
                  {t.done_label || 'Done'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mood Orbit Control Modal */}
      <ExploreMoodOrbitModal
        isOpen={moodOrbitModalOpen}
        onClose={() => setMoodOrbitModalOpen(false)}
        language={language}
        translations={t}
        orbitX={typeof orbitX === 'number' ? orbitX : 0.5}
        orbitY={typeof orbitY === 'number' ? orbitY : 0.5}
        budget={typeof budget === 'number' ? budget : 100}
        time={typeof time === 'number' ? time : 24}
        selectedCats={selectedCats}
        onApply={(x, y, b, tVal) => {
          onApplyMoodOrbit?.(x, y, b, tVal);
        }}
        onOpenIntroCards={onOpenIntroCards}
        triggerHaptic={triggerHaptic}
      />
    </div>
  );
};
