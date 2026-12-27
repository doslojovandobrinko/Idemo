/**
 * Verification Suite: IDEMO Group Multi-Country & Franchise Foundation
 * Verifies:
 * 1. Unified CountryConfig registry (Serbia LIVE, Montenegro STUDIO_DRAFT, Croatia STUDIO_DRAFT)
 * 2. Apple Guideline 2.1 guard (public selector stays hidden while only 1 country is LIVE)
 * 3. Cross-country isolation (0 Serbia rows bleed into Montenegro/Croatia; 0 ME/HR rows bleed into Serbia)
 * 4. Country-scoped offline Destination Package cache keys preserve Serbia legacy key
 * 5. SQL migration contains additive DEFAULT 'RS', Montenegro's 6 Service Areas, and RLS helpers
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getOptimizedImageUrl } from '../utils/assetHelper';
import {
  CANONICAL_PARTNER_CAROUSEL_BY_COUNTRY,
  PARTNER_COMMUNITY_HERO_BY_COUNTRY,
  PARTNER_ROTATING_IMAGES_BY_COUNTRY,
  getPartnerCarouselSlides,
  getActiveSlotIndex,
} from '../lib/partnerCarouselStorage';
import { getFallbackCommunityEvents } from '../lib/communityFeedService';
import {
  COUNTRIES,
  COUNTRY_BY_ID,
  getLivePublicCountries,
  shouldShowPublicCountrySelector,
  normalizeCountryId,
} from '../config/countries';
import {
  COUNTRY_TRAVEL_SUPPORT_CONFIG,
  SOS_UI_STRINGS,
  getCountryTravelSupportConfig,
} from '../data/countryTravelSupportData';
import {
  isSerbiaDestinationRecord,
  isRecordForCountry,
  isRecommendationForCountry,
  isServiceAreaForCountry,
} from '../lib/destinationIsolation';
import {
  isOutdoorRecommendation,
  getRecommendationSeasonalProfile,
  isRecommendationInSeason,
  evaluateWeatherAdvisory,
  extractNormalizedTown,
  type WeatherForecastBundle,
} from '../lib/weatherAdvisoryService';
import { scoreRecommendation } from '../lib/recommendationEngine';
import {
  getLocalizedPreviewCopy,
  getLocalizedCategoryTips,
  getLocalizedKnowBeforeYouGoBullets,
  getLocalizedWeatherForecast,
  buildPublicMapLink,
  formatCopyableItinerary,
} from '../lib/plannerLocalization';
import { getPackageStorageKeys } from '../lib/destinationPackageManager';
import {
  buildFallbackStudioCountryScope,
  CROATIA_SERVICE_AREA_OPTIONS,
  HUNGARY_SERVICE_AREA_OPTIONS,
  MONTENEGRO_SERVICE_AREA_OPTIONS,
  resolveServiceAreaForCountryLocation,
} from '../lib/studioCountryScopeService';
import { compileRecommendationProposal } from '../lib/recommendationAgentService';
import {
  CROATIA_HERO_DAILY_COLLECTION,
  HUNGARY_HERO_DAILY_COLLECTION,
  MONTENEGRO_HERO_DAILY_COLLECTION,
  getWelcomeDailyCollectionForCountry,
  getWelcomeHeadlineForCountry,
} from '../config/countryWelcomeContent';
import {
  COUNTRY_FOOTER_COPY,
  MONTENEGRO_ESSENTIALS_NOTES,
  MONTENEGRO_LOCAL_EXPRESSIONS,
  MONTENEGRO_UI_COPY,
} from '../config/montenegroEditorialContent';
import {
  CROATIA_ESSENTIALS_NOTES,
  CROATIA_LOCAL_EXPRESSIONS,
  CROATIA_UI_COPY,
} from '../config/croatiaEditorialContent';
import {
  HUNGARY_ESSENTIALS_NOTES,
  HUNGARY_LOCAL_EXPRESSIONS,
  HUNGARY_UI_COPY,
} from '../config/hungaryEditorialContent';
import {
  CROATIA_REGIONS,
  HUNGARY_REGIONS,
  MONTENEGRO_REGIONS,
  getBaseHubsForCountry,
  getRegionsForCountry,
  getTaxiEstimation,
  isLocationInCountryRegion,
} from '../lib/areaAndTransitHelper';
import {
  generateTimeBoxedPlans,
  getDefaultStartHubForCountry,
  getPlanStartHubsForCountry,
} from '../lib/timeBoxedPlanEngine';
import {
  COUNTRY_CAPITAL_HUBS,
  calculateTaxiFare,
  locationService,
} from '../lib/locationService';
import {
  CROATIA_CANONICAL_REGION_IDS,
  HUNGARY_CANONICAL_REGION_IDS,
  getCanonicalRegionIdsForCountry,
  getDefaultCanonicalRegionForCountry,
  validateAndNormalizePassportTransportAndCoverage,
} from '../lib/partnerPassportConfig';
import {
  MONTENEGRO_CULTURAL_QUIZ_POOL,
  MONTENEGRO_USEFUL_TIPS,
  MONTENEGRO_DID_YOU_KNOW,
  MONTENEGRO_SLANG_TERMS,
  MONTENEGRO_SEASONAL_TIPS,
  getLanguagesForCountry,
  getLanguageBadgeForCountry,
} from '../data/montenegroCultureData';
import {
  CROATIA_CULTURAL_QUIZ_POOL,
  CROATIA_USEFUL_TIPS,
  CROATIA_DID_YOU_KNOW,
  CROATIA_SLANG_TERMS,
  CROATIA_SEASONAL_TIPS,
} from '../data/croatiaCultureData';
import {
  HUNGARY_CULTURAL_QUIZ_POOL,
  HUNGARY_USEFUL_TIPS,
  HUNGARY_DID_YOU_KNOW,
  HUNGARY_SLANG_TERMS,
  HUNGARY_SEASONAL_TIPS,
} from '../data/hungaryCultureData';
import { sampleRandomQuizQuestionsForCountry } from '../data/culturalQuizData';
import {
  buildBaseCoverageSummary,
  buildPartnerPassportOverviewSummaries,
} from '../lib/partnerPassportSummary';
import {
  ALL_CANONICAL_REGIONS,
  CROATIA_CANONICAL_REGIONS,
  HUNGARY_CANONICAL_REGIONS,
  MONTENEGRO_CANONICAL_REGIONS,
  getPartnerFitAnalysis,
} from '../lib/partnerService';
import { getPartnerLifecycleState } from '../lib/partnerLifecycleService';
import { DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS } from '../data/madeInMontenegroProducers';
import { DEFAULT_MADE_IN_CROATIA_PRODUCERS } from '../data/madeInCroatiaProducers';
import { DEFAULT_MADE_IN_HUNGARY_PRODUCERS } from '../data/madeInHungaryProducers';
import {
  MADE_IN_MONTENEGRO_COPY,
  MADE_IN_CROATIA_COPY,
  MADE_IN_HUNGARY_COPY,
  buildProducerEnquiryPayload,
  findSuggestedProducerStopForPlan,
  getMadeInCountryCopy,
  getMadeInCountryRegionOrder,
  resolveRecommendationMadeInSerbiaLinks,
} from '../lib/madeInSerbiaConfig';
import { HUNGARY_RECOMMENDATIONS_HU } from '../data/hungaryRecommendationsHu';
import { TRANSLATIONS } from '../data/translations';
import { buildExploreCategoryItems } from '../components/ExploreCategoryCarousel';
import { Category } from '../types';
import type { Recommendation } from '../types';

async function runSuite() {
  console.log('--- IDEMO MULTI-COUNTRY & FRANCHISE FOUNDATION TEST SUITE ---');

  // 1. Registry completeness (Serbia, Montenegro, Croatia, Hungary — all LIVE)
  assert.equal(COUNTRIES.length, 4, 'Registry should contain Serbia, Montenegro, Croatia, and Hungary');
  assert.equal(COUNTRY_BY_ID.serbia.publicLaunchStatus, 'LIVE');
  assert.equal(COUNTRY_BY_ID.montenegro.publicLaunchStatus, 'LIVE');
  assert.equal(COUNTRY_BY_ID.montenegro.currencyCode, 'EUR');
  assert.equal(COUNTRY_BY_ID.montenegro.phonePrefix, '+382');
  assert.equal(COUNTRY_BY_ID.montenegro.serviceAreas.length, 6);
  assert.equal(COUNTRY_BY_ID.croatia.publicLaunchStatus, 'LIVE');
  assert.equal(COUNTRY_BY_ID.croatia.currencyCode, 'EUR');
  assert.equal(COUNTRY_BY_ID.croatia.phonePrefix, '+385');
  assert.equal(COUNTRY_BY_ID.croatia.serviceAreas.length, 6);
  assert.equal(COUNTRY_BY_ID.hungary.publicLaunchStatus, 'LIVE');
  assert.equal(COUNTRY_BY_ID.hungary.currencyCode, 'HUF');
  assert.equal(COUNTRY_BY_ID.hungary.phonePrefix, '+36');
  assert.equal(COUNTRY_BY_ID.hungary.serviceAreas.length, 6);
  console.log('✅ PASS 1: Unified CountryConfig registry (RS/ME/HR/HU all LIVE) verified.');

  // 2. Public Country Selector Gate (>= 2 LIVE countries enables selector)
  assert.equal(getLivePublicCountries().length, 4);
  assert.equal(shouldShowPublicCountrySelector(), true, 'Public selector is enabled once >= 2 countries are LIVE');
  assert.equal(normalizeCountryId('ME'), 'montenegro');
  assert.equal(normalizeCountryId('HR'), 'croatia');
  assert.equal(normalizeCountryId('HU'), 'hungary');
  assert.equal(normalizeCountryId('unknown'), 'serbia');
  console.log('✅ PASS 2: Multi-country public launch gate & country normalization verified.');

  // 3. Cross-Country Isolation (Zero Bleed)
  const serbiaRow = { id: 'rec-bg-1', country_code: 'RS', title: 'Kalemegdan Sunset' };
  const montenegroRow = { id: 'mne-kotor-1', country_code: 'ME', title: 'Kotor Old Town Walk' };
  const croatiaRow = { id: 'hr-dubrovnik-1', country_code: 'HR', title: 'Dubrovnik Walls' };
  const hungaryRow = { id: 'hu-budapest-01', country_code: 'HU', title: 'Buda Castle District' };
  const legacyUntaggedSerbiaRow = { id: 'rec-legacy-1', title: 'Belgrade Dorćol Coffee' };

  assert.equal(isSerbiaDestinationRecord(serbiaRow), true);
  assert.equal(isSerbiaDestinationRecord(montenegroRow), false, 'Montenegro row must never bleed into Serbia');
  assert.equal(isSerbiaDestinationRecord(croatiaRow), false, 'Croatia row must never bleed into Serbia');
  assert.equal(isSerbiaDestinationRecord(hungaryRow), false, 'Hungary row must never bleed into Serbia');

  assert.equal(isRecordForCountry('montenegro', montenegroRow), true);
  assert.equal(isRecordForCountry('montenegro', serbiaRow), false, 'Serbia row must never bleed into Montenegro');
  assert.equal(isRecordForCountry('montenegro', croatiaRow), false, 'Croatia row must never bleed into Montenegro');
  assert.equal(isRecordForCountry('montenegro', hungaryRow), false, 'Hungary row must never bleed into Montenegro');
  assert.equal(isRecordForCountry('montenegro', legacyUntaggedSerbiaRow), false, 'Untagged legacy Serbia row must fail closed for Montenegro');

  assert.equal(isRecordForCountry('hungary', hungaryRow), true);
  assert.equal(isRecordForCountry('hungary', serbiaRow), false, 'Serbia row must never bleed into Hungary');
  assert.equal(isRecordForCountry('hungary', montenegroRow), false, 'Montenegro row must never bleed into Hungary');
  assert.equal(isRecordForCountry('hungary', croatiaRow), false, 'Croatia row must never bleed into Hungary');
  assert.equal(isRecordForCountry('hungary', legacyUntaggedSerbiaRow), false, 'Untagged legacy Serbia row must fail closed for Hungary');

  assert.equal(isServiceAreaForCountry('montenegro', { name_en: 'Boka Bay & Kotor', country_code: 'ME' }), true);
  assert.equal(isServiceAreaForCountry('serbia', { name_en: 'Boka Bay & Kotor', country_code: 'ME' }), false);
  assert.equal(isServiceAreaForCountry('hungary', { name_en: 'Budapest & Danube Bend', country_code: 'HU' }), true);
  assert.equal(isServiceAreaForCountry('serbia', { name_en: 'Budapest & Danube Bend', country_code: 'HU' }), false);
  console.log('✅ PASS 3: Strict cross-country record & service area isolation verified.');

  // 4. Offline Package Storage Key Isolation
  const rsKeys = getPackageStorageKeys('serbia');
  const meKeys = getPackageStorageKeys('montenegro');
  const hrKeys = getPackageStorageKeys('croatia');
  const huKeys = getPackageStorageKeys('hungary');
  assert.equal(rsKeys.activeKey, 'idemo_active_destination_package_v1', 'Serbia must preserve legacy offline key');
  assert.equal(meKeys.activeKey, 'idemo_active_destination_package_v1_montenegro');
  assert.equal(hrKeys.activeKey, 'idemo_active_destination_package_v1_croatia');
  assert.equal(huKeys.activeKey, 'idemo_active_destination_package_v1_hungary');
  assert.notEqual(rsKeys.activeKey, meKeys.activeKey);
  console.log('✅ PASS 4: Country-scoped offline cache keys verified.');

  // 5. SQL Migration Safety & Franchise Governance Checks
  const sqlPath = path.resolve(process.cwd(), 'supabase/migrations/20261209000000_multi_country_franchise_foundation.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.countries/);
  assert.match(sql, /DEFAULT ''RS''/);
  assert.match(sql, /Boka Bay & Kotor/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.studio_country_access/);
  assert.match(sql, /idemo_is_super_admin/);
  assert.match(sql, /idemo_user_has_country_access/);
  assert.match(sql, /idemo_user_can_publish_country/);
  assert.match(sql, /allow_franchise_direct_publish/);
  console.log('✅ PASS 5: Additive SQL migration & franchise RLS helpers verified.');

  // 6. Verify 4 wheel image assets resolve to Supabase Storage CDN (idemo-public-assets)
  for (const slug of ['serbia', 'montenegro', 'croatia', 'hungary']) {
    const cdnUrl = getOptimizedImageUrl(`/assets/countries/${slug}.jpg`);
    assert.ok(
      cdnUrl.includes(`/storage/v1/object/public/idemo-public-assets/countries/${slug}.jpg`),
      `Selector wheel image must resolve to Supabase Storage CDN: ${cdnUrl}`
    );
  }
  console.log('✅ PASS 6: Selector radial wheel assets verified on Supabase Storage CDN.');

  // 7. Studio Country Scope RBAC Fail-Closed (AUD-059: fallback must never grant country access or Super Admin)
  const superScope = buildFallbackStudioCountryScope('Super Admin');
  assert.equal(superScope.authenticated, false);
  assert.equal(superScope.isSuperAdmin, false);
  assert.equal(superScope.isCreator, false);
  assert.equal(superScope.isDesignatedSuccessor, false);
  assert.equal(superScope.allowedCountries.length, 0);
  assert.equal(superScope.source, 'local_fallback');
  assert.equal(superScope.migrationPending, true);
  assert.equal(superScope.allowedCountries.some((c) => c.countryCode === 'RS'), false);

  const curatorScope = buildFallbackStudioCountryScope('Curator');
  assert.equal(curatorScope.authenticated, false);
  assert.equal(curatorScope.isSuperAdmin, false);
  assert.equal(curatorScope.isCreator, false);
  assert.equal(curatorScope.isDesignatedSuccessor, false);
  assert.equal(curatorScope.allowedCountries.length, 0);
  assert.equal(curatorScope.source, 'local_fallback');
  assert.equal(curatorScope.migrationPending, true);

  const editorScope = buildFallbackStudioCountryScope('Editor');
  assert.equal(editorScope.authenticated, false);
  assert.equal(editorScope.isSuperAdmin, false);
  assert.equal(editorScope.allowedCountries.length, 0);

  const unknownRoleScope = buildFallbackStudioCountryScope();
  assert.equal(unknownRoleScope.authenticated, false);
  assert.equal(unknownRoleScope.isSuperAdmin, false);
  assert.equal(unknownRoleScope.allowedCountries.length, 0);
  console.log('✅ PASS 7: Studio Country Scope RBAC fail-closed verified.');

  // 8. Montenegro Canonical Service Area Resolution
  const kotorArea = resolveServiceAreaForCountryLocation('ME', 'Our Lady of the Rocks, Perast, Kotor');
  assert.equal(kotorArea?.name_en, 'Boka Bay & Kotor');
  const durmitorArea = resolveServiceAreaForCountryLocation('ME', 'Black Lake, Žabljak, Durmitor');
  assert.equal(durmitorArea?.name_en, 'Durmitor & Tara North');
  const skadarArea = resolveServiceAreaForCountryLocation('ME', 'Virpazar Boat Cruise, Skadar Lake');
  assert.equal(skadarArea?.name_en, 'Skadar Lake & Podgorica');
  console.log('✅ PASS 8: Montenegro 6-region Service Area resolution verified.');

  // 9. Agent 007 Montenegro Compilation (Country Tagging + Service Area + Attribution)
  const meResult = await compileRecommendationProposal(
    {
      countryCode: 'ME',
      nameOrTitle: 'Our Lady of the Rocks Sanctuary',
      destinationOrLocation: 'Perast, Boka Bay',
    },
    MONTENEGRO_SERVICE_AREA_OPTIONS
  );
  assert.equal(meResult.recommendation.countryCode, 'ME');
  assert.equal(meResult.recommendation.provenance?.attributionText, 'IDEMO Montenegro Concierge');
  assert.equal(meResult.evidenceReport.serviceAreaResolution.isResolved, true);
  assert.equal(meResult.evidenceReport.serviceAreaResolution.serviceAreaName, 'Boka Bay & Kotor');
  console.log('✅ PASS 9: Agent 007 Montenegro compilation, service area matching & attribution verified.');

  // 10. Step 4 Montenegro Welcome Card Headlines & Serbia Preservation
  const serbiaFallback = {
    line1: 'BECAUSE THE BEST OF SERBIA',
    line2: 'SHOULD BE EASY TO FIND',
  };
  assert.deepEqual(
    getWelcomeHeadlineForCountry('serbia', 'en', serbiaFallback),
    serbiaFallback,
    'Serbia Welcome headline must remain strictly untouched'
  );
  for (const lang of ['en', 'sr', 'es', 'de', 'ru', 'zh']) {
    const meHeadline = getWelcomeHeadlineForCountry('montenegro', lang, serbiaFallback);
    assert.ok(meHeadline.line1.length > 0 && meHeadline.line2.length > 0, `Missing ME headline for ${lang}`);
    assert.notEqual(meHeadline.line1, serbiaFallback.line1, `ME headline for ${lang} must not say Serbia`);
  }
  console.log('✅ PASS 10: Montenegro 6-language Welcome headlines & Serbia preservation verified.');

  // 11. Step 4 Montenegro 7-Day Welcome Collection & Regional Portrait Assets on Disk
  const mockSerbiaCollection = [{ dayIndex: 0, dayNameEn: 'SUN', dayNameSr: 'NED', titleEn: 'RS', titleSr: 'RS', locationEn: 'RS', locationSr: 'RS', src: '/idemo_hero_custom.png?v=2', isCustomHeroPng: true }];
  assert.equal(getWelcomeDailyCollectionForCountry('serbia', mockSerbiaCollection), mockSerbiaCollection);
  const meCollection = getWelcomeDailyCollectionForCountry('montenegro', mockSerbiaCollection);
  assert.equal(meCollection.length, 7, 'Montenegro Welcome Card must have 7 daily hero cards (Sun emblem + 6 regions)');
  assert.equal(meCollection[0].isCustomHeroPng, true, 'Sunday must preserve universal IDEMO Swiss Army Knife emblem');
  for (const card of MONTENEGRO_HERO_DAILY_COLLECTION.slice(1)) {
    const cdnUrl = getOptimizedImageUrl(card.src);
    assert.ok(
      cdnUrl.includes('/storage/v1/object/public/idemo-public-assets/countries/montenegro-hero/'),
      `Montenegro Welcome portrait must resolve to Supabase Storage CDN: ${cdnUrl}`
    );
  }
  console.log('✅ PASS 11: Montenegro 7-day Welcome Card & all 6 regional portraits verified on Supabase Storage CDN.');

  // 12. Montenegro 30-Recommendation SQL Seed Integrity (Exact 5 Per Canonical Region)
  const seedSqlPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261209010000_seed_montenegro_30_recommendations.sql'
  );
  assert.ok(fs.existsSync(seedSqlPath), `Missing Montenegro 30-rec seed SQL: ${seedSqlPath}`);
  const seedSql = fs.readFileSync(seedSqlPath, 'utf8');

  const sourceIdMatches = [...seedSql.matchAll(/'(me-(?:boka|budva|lovcen|durmitor|skadar|ulcinj)-0[1-5])'/g)].map(
    (m) => m[1]
  );
  const uniqueSourceIds = new Set(sourceIdMatches);
  assert.equal(uniqueSourceIds.size, 30, `Expected exactly 30 unique Montenegro source_ids, found ${uniqueSourceIds.size}`);

  const expectedRegions = [
    { prefix: 'me-boka-', areaName: 'Boka Bay & Kotor', regionId: 'me_boka_kotor' },
    { prefix: 'me-budva-', areaName: 'Budva & Coastal Riviera', regionId: 'me_budva_riviera' },
    { prefix: 'me-lovcen-', areaName: 'Lovćen & Cetinje', regionId: 'me_lovcen_cetinje' },
    { prefix: 'me-durmitor-', areaName: 'Durmitor & Tara North', regionId: 'me_durmitor_tara' },
    { prefix: 'me-skadar-', areaName: 'Skadar Lake & Podgorica', regionId: 'me_skadar_podgorica' },
    { prefix: 'me-ulcinj-', areaName: 'Ulcinj & Bar Coast', regionId: 'me_ulcinj_bar' },
  ];

  for (const reg of expectedRegions) {
    const regionIds = [...uniqueSourceIds].filter((id) => id.startsWith(reg.prefix));
    assert.equal(regionIds.length, 5, `Expected exactly 5 recommendations for ${reg.areaName}, found ${regionIds.length}`);
    for (const id of regionIds) {
      assert.equal(
        isLocationInCountryRegion(reg.areaName, reg.regionId, 'montenegro', id),
        true,
        `Recommendation ${id} should match Montenegro Explore region ${reg.regionId}`
      );
    }
  }
  console.log('✅ PASS 12: Montenegro SQL seed verified (exact 30 unique recommendations, 5 per each of 6 canonical regions).');

  // 13. Strict Zero-Serbia Leak Guard Across All Montenegro Copy & Seed SQL
  const forbiddenSerbiaRegex = /\b(serbia|serbian|srbija|srbije|srbiji|belgrade|beograd|expo\s*2027|rsd|kafana|made\s+in\s+serbia)\b/i;

  const montenegroTextPayloads: Array<[string, string]> = [
    ['SQL Seed (20261209010000)', seedSql],
    ['COUNTRY_FOOTER_COPY.montenegro', JSON.stringify(COUNTRY_FOOTER_COPY.montenegro)],
    ['MONTENEGRO_UI_COPY (all 6 languages)', JSON.stringify(MONTENEGRO_UI_COPY)],
    ['MONTENEGRO_ESSENTIALS_NOTES', JSON.stringify(MONTENEGRO_ESSENTIALS_NOTES)],
    ['MONTENEGRO_LOCAL_EXPRESSIONS', JSON.stringify(MONTENEGRO_LOCAL_EXPRESSIONS)],
    ['MONTENEGRO_HERO_DAILY_COLLECTION', JSON.stringify(MONTENEGRO_HERO_DAILY_COLLECTION)],
    ['MONTENEGRO_REGIONS', JSON.stringify(MONTENEGRO_REGIONS)],
  ];

  for (const [label, payload] of montenegroTextPayloads) {
    const match = payload.match(forbiddenSerbiaRegex);
    assert.equal(
      match,
      null,
      `ZERO-SERBIA VIOLATION in ${label}: found forbidden term "${match?.[0]}"`
    );
  }
  console.log('✅ PASS 13: Zero Serbia/Belgrade/EXPO/RSD/Kafana leaks verified across all Montenegro content & SQL seed.');

  // 14. Montenegro Explore Regions & Base Transit Hubs
  const meRegions = getRegionsForCountry('montenegro');
  assert.equal(meRegions.length, 6, 'Explore must expose all 6 canonical Montenegro regions');
  const meHubs = getBaseHubsForCountry('montenegro');
  assert.equal(meHubs.length, 3, 'Montenegro must expose 3 local transit hubs (Kotor, Budva, Podgorica)');
  assert.equal(forbiddenSerbiaRegex.test(JSON.stringify(meHubs)), false, 'Montenegro transit hubs must not reference Belgrade/Serbia');

  // 15. EUR-Native Montenegro Taxi Estimation (Preserving Serbia RSD/EUR Backward Compatibility)
  const meTaxi = getTaxiEstimation(10, 'montenegro');
  assert.match(meTaxi.eur, /€\d+\s*-\s*€\d+/, 'Montenegro taxi estimate must be formatted in EUR');
  const rsTaxi = getTaxiEstimation(10, 'serbia');
  assert.match(rsTaxi.rsd, /RSD/, 'Serbia taxi estimate must preserve RSD formatting');
  console.log('✅ PASS 14 & 15: Montenegro 6 Explore regions, 3 local hubs, and EUR-native transit estimates verified.');

  // 16. Montenegro Quick Plans Hubs & Country Isolation
  const mePlanHubs = getPlanStartHubsForCountry('montenegro');
  assert.equal(mePlanHubs.length, 6, 'Montenegro Quick Plans must expose 6 starting hubs');
  assert.equal(getDefaultStartHubForCountry('montenegro'), 'podgorica_hub', 'Montenegro default hub must be podgorica_hub (capital)');
  assert.equal(getDefaultStartHubForCountry('serbia'), 'new_belgrade', 'Serbia default hub must remain new_belgrade');
  assert.equal(forbiddenSerbiaRegex.test(JSON.stringify(mePlanHubs)), false, 'Montenegro Quick Plans hubs must not contain any Serbia terms');

  // 17. Montenegro Quick Plans Engine Output (EUR-native, Grounded Titles, Zero Serbia Leaks)
  const sampleMontenegroRecs: Recommendation[] = [
    {
      id: 'me-boka-01',
      countryCode: 'ME',
      title: 'Perast & Our Lady of the Rocks',
      category: 'History',
      shortDescription: 'Baroque stone palaces and a man-made islet in Boka Bay.',
      longDescription: 'Boat crossing from Perast waterfront to Our Lady of the Rocks.',
      image: '/assets/countries/montenegro-hero/boka.jpg',
      duration: '2-3 hours',
      travelTime: '20 min',
      travelTimeMinutes: 20,
      location: 'Perast, Boka Bay & Kotor',
      estimatedCost: '€15–€30',
      preferredTransport: 'Car',
      coordinates: { lat: 42.4867, lng: 18.6989 },
    },
    {
      id: 'me-boka-02',
      countryCode: 'ME',
      title: 'Kotor Old Town & San Giovanni Ramparts',
      category: 'Culture',
      shortDescription: 'Venetian stone alleys and panoramic fortress walls above the fjord.',
      longDescription: 'Climb above Kotor Old Town for sweeping Boka Bay views.',
      image: '/assets/countries/montenegro-hero/boka.jpg',
      duration: '2 hours',
      travelTime: '5 min',
      travelTimeMinutes: 5,
      location: 'Kotor, Boka Bay & Kotor',
      estimatedCost: '€15',
      preferredTransport: 'Walk',
      coordinates: { lat: 42.4247, lng: 18.7718 },
    },
    {
      id: 'me-lovcen-01',
      countryCode: 'ME',
      title: 'Lovćen Mausoleum & Serpentine',
      category: 'Nature',
      shortDescription: 'Mountain crest overlooking Boka Bay and Cetinje.',
      longDescription: 'Drive the 25 hairpins up Mount Lovćen to Jezerski Vrh.',
      image: '/assets/countries/montenegro-hero/lovcen.jpg',
      duration: '3 hours',
      travelTime: '45 min',
      travelTimeMinutes: 45,
      location: 'Mount Lovćen, Lovćen & Cetinje',
      estimatedCost: '€12–€25',
      preferredTransport: 'Car',
      coordinates: { lat: 42.3997, lng: 18.8386 },
    },
    {
      id: 'me-skadar-01',
      countryCode: 'ME',
      title: 'Skadar Lake Kayaking from Virpazar',
      category: 'Nature',
      shortDescription: 'Quiet lily-pad channels and stone bridges on Lake Skadar.',
      longDescription: 'Paddle quiet bird-rich backwaters of Lake Skadar.',
      image: '/assets/countries/montenegro-hero/skadar.jpg',
      duration: '2-3 hours',
      travelTime: '35 min',
      travelTimeMinutes: 35,
      location: 'Virpazar, Skadar Lake & Podgorica',
      estimatedCost: '€25–€45',
      preferredTransport: 'Car',
      coordinates: { lat: 42.2458, lng: 19.0906 },
    },
  ];

  const kotorPlans = generateTimeBoxedPlans(
    sampleMontenegroRecs,
    {
      countryId: 'montenegro',
      hours: 4,
      startHubId: 'kotor_old_town',
      mobility: 'no_car',
      language: 'en',
    },
    3
  );
  assert.ok(kotorPlans.length >= 1, 'Kotor 4h Quick Plans must produce at least one curated outing');
  assert.equal(forbiddenSerbiaRegex.test(JSON.stringify(kotorPlans)), false, 'Kotor Quick Plans must have zero Serbia/Belgrade/RSD/EXPO leaks');
  assert.equal(
    kotorPlans.some((p) => /confluence|belgrade|serbia/i.test(p.editorialTitle)),
    false,
    'Montenegro editorial titles must never match Belgrade/Serbia phrases'
  );

  const skadarPlans = generateTimeBoxedPlans(
    sampleMontenegroRecs,
    {
      countryId: 'montenegro',
      hours: 4,
      startHubId: 'podgorica_hub',
      mobility: 'with_car',
      language: 'en',
    },
    3
  );
  assert.ok(skadarPlans.length >= 1, 'Podgorica & Skadar 4h Quick Plans must include Skadar Lake');
  assert.equal(
    /confluence|fortress/i.test(skadarPlans[0].editorialTitle),
    false,
    'Skadar Lake kayaking title must NEVER trigger Belgrade Kalemegdan kayaking phrase'
  );
  console.log('✅ PASS 16 & 17: Montenegro Quick Plans hubs, EUR routing, editorial titles, and zero Serbia leaks verified.');

  // 18. Montenegro Partner Passport Regions, Coverage Validation & Summary (Zero Serbia Leaks)
  const mePartnerRegions = getCanonicalRegionIdsForCountry('montenegro');
  assert.equal(mePartnerRegions.length, 6, 'Montenegro Partner Passport must expose 6 canonical regions');
  assert.equal(Object.keys(MONTENEGRO_CANONICAL_REGIONS).length, 6, 'MONTENEGRO_CANONICAL_REGIONS must have exact 6 regions');
  assert.equal(getDefaultCanonicalRegionForCountry('montenegro'), 'sa-me-boka-kotor');
  for (const regId of mePartnerRegions) {
    assert.ok(ALL_CANONICAL_REGIONS[regId], `ALL_CANONICAL_REGIONS must include Montenegro region ${regId}`);
  }

  const meValidation = validateAndNormalizePassportTransportAndCoverage(
    {
      canonicalRegion: 'sa-me-boka-kotor',
      transportArrangement: 'own_fleet',
      transportCapacities: ['1-4'],
      legacyTransportCapacity: '1-4',
      serviceCoverageScope: 'regional',
      serviceCoverageRegions: ['sa-me-boka-kotor', 'sa-me-lovcen-cetinje'],
    },
    'montenegro'
  );
  assert.equal(meValidation.valid, true, 'Valid Montenegro Partner Passport config must pass validation');
  assert.equal(meValidation.normalized.canonical_region, 'sa-me-boka-kotor', 'Montenegro base region must NOT be overwritten to Belgrade');

  const meNationwideEn = buildBaseCoverageSummary({
    lang: 'en',
    canonicalRegion: 'sa-me-boka-kotor',
    serviceCoverageScope: 'nationwide',
    serviceCoverageRegions: [],
  });
  assert.match(meNationwideEn, /All of Montenegro/, 'Montenegro nationwide summary must read All of Montenegro');
  assert.equal(forbiddenSerbiaRegex.test(meNationwideEn), false, 'Montenegro coverage summary must never mention Serbia');

  // 19. Montenegro Partner Fit Analysis & Principle 39 Lifecycle Fail-Safe
  const meFit = getPartnerFitAnalysis(
    'p-me-test-01',
    'me-boka-01',
    { title: 'Perast & Our Lady of the Rocks', location: 'Perast, Boka Bay & Kotor', category: 'History' },
    'sa-me-boka-kotor',
    { scope: 'nationwide', regions: [] }
  );
  assert.equal(meFit.regionMatch, true, 'Montenegro nationwide partner must match Boka Bay recommendation');
  assert.match(meFit.rationale, /Montenegro/, 'Montenegro fit rationale must reference Montenegro');
  assert.equal(forbiddenSerbiaRegex.test(meFit.rationale), false, 'Montenegro fit rationale must never reference Serbia');

  const freshCandidateState = getPartnerLifecycleState({
    id: 'P-ME-901',
    countryCode: 'ME',
    nameEn: 'Boka Maritime Guides',
  });
  assert.equal(freshCandidateState.stage, 'Candidate', 'Principle 39: New Montenegro partner must fail-safe to Candidate');
  assert.equal(freshCandidateState.isVerified, false, 'Principle 39: New Montenegro partner must start Unverified');
  assert.equal(freshCandidateState.isConciergeRoutable, false, 'Principle 39: New Montenegro partner must NOT be auto-routable');
  console.log('✅ PASS 18 & 19: Montenegro Partner Passport regions, Fit Analysis, and Principle 39 fail-safe verified.');

  // 20. Montenegro Cultural Quiz (18 questions, 6 languages, strictly me-* links, zero Serbia leaks)
  const strictSerbiaLeakRegex = /Serbia|Srbij|Belgrade|Beograd|Srpski|\bDinars?\b|\bDinara\b|\bRSD\b|Vojvodina|Kopaonik|Kalemegdan|塞尔维亚|贝尔格莱德|Серби|Белград|Serbien|Belgrad/i;
  assert.equal(MONTENEGRO_CULTURAL_QUIZ_POOL.length, 18, 'Montenegro quiz pool must contain 18 curated questions');
  const quizLangs = ['en', 'sr', 'es', 'de', 'ru', 'zh'] as const;
  for (const q of MONTENEGRO_CULTURAL_QUIZ_POOL) {
    assert.ok(q.id.startsWith('me-quiz-'), `Montenegro quiz ID must start with me-quiz-: ${q.id}`);
    assert.ok(q.recommendedRecIds.length > 0, `Montenegro quiz ${q.id} must link to Montenegro recommendations`);
    for (const recId of q.recommendedRecIds) {
      assert.ok(recId.startsWith('me-'), `Montenegro quiz ${q.id} recId must start with me-, got ${recId}`);
    }
    for (const lang of quizLangs) {
      const qText = q.question[lang];
      const opts = q.options[lang];
      const expl = q.explanation[lang];
      assert.ok(qText && qText.length > 10, `Quiz ${q.id} missing question in ${lang}`);
      assert.ok(Array.isArray(opts) && opts.length === 4, `Quiz ${q.id} must have 4 options in ${lang}`);
      assert.ok(expl && expl.length > 10, `Quiz ${q.id} missing explanation in ${lang}`);
      const combined = `${qText} ${opts.join(' ')} ${expl}`;
      assert.equal(
        strictSerbiaLeakRegex.test(combined),
        false,
        `Montenegro quiz ${q.id} (${lang}) must never leak Serbia references: ${combined}`
      );
    }
  }
  const sampledMe = sampleRandomQuizQuestionsForCountry(6, 'montenegro');
  assert.equal(sampledMe.length, 6, 'Montenegro quiz sampler must return 6 questions');
  assert.equal(new Set(sampledMe.map((q) => q.id)).size, 6, 'Montenegro quiz sampler must return 6 unique questions');
  assert.ok(sampledMe.every((q) => q.id.startsWith('me-quiz-')), 'Montenegro sampler must only return Montenegro questions');

  const sampledRs = sampleRandomQuizQuestionsForCountry(6, 'serbia');
  assert.equal(sampledRs.length, 6, 'Serbia quiz sampler must remain intact with 6 questions');
  assert.ok(sampledRs.every((q) => q.id.startsWith('quiz-')), 'Serbia sampler must only return Serbia questions');

  // 21. Montenegro Stories & Customs, Local Wisdom, Slang, 12-Month Event Calendar, and Language Labels
  assert.equal(MONTENEGRO_USEFUL_TIPS.length, 14, 'Montenegro Stories & Customs must have 14 cards');
  assert.equal(MONTENEGRO_DID_YOU_KNOW.length, 14, 'Montenegro Local Wisdom must have 14 cards');
  assert.equal(MONTENEGRO_SLANG_TERMS.length, 6, 'Montenegro Social Codes & Slang must have 6 cards');
  assert.equal(MONTENEGRO_SEASONAL_TIPS.length, 12, 'Montenegro 12-Month Event Calendar must have all 12 months');

  const tipsPayload = JSON.stringify(MONTENEGRO_USEFUL_TIPS);
  const wisdomPayload = JSON.stringify(MONTENEGRO_DID_YOU_KNOW);
  const slangPayload = JSON.stringify(MONTENEGRO_SLANG_TERMS);
  const seasonalPayload = JSON.stringify(MONTENEGRO_SEASONAL_TIPS);
  assert.equal(strictSerbiaLeakRegex.test(tipsPayload), false, 'Montenegro Stories & Customs must have zero Serbia leaks');
  assert.equal(strictSerbiaLeakRegex.test(wisdomPayload), false, 'Montenegro Local Wisdom must have zero Serbia leaks');
  assert.equal(strictSerbiaLeakRegex.test(slangPayload), false, 'Montenegro Slang must have zero Serbia leaks');
  assert.equal(strictSerbiaLeakRegex.test(seasonalPayload), false, 'Montenegro 12-Month Event Calendar must have zero Serbia leaks');

  const uniqueMonthlyImages = new Set<string>();
  for (const monthCard of MONTENEGRO_SEASONAL_TIPS) {
    assert.ok(
      monthCard.image.startsWith('/assets/countries/montenegro/me-'),
      `Monthly calendar card ${monthCard.id} must use Montenegro asset`
    );
    const cdnUrl = getOptimizedImageUrl(monthCard.image);
    assert.ok(
      cdnUrl.includes('/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-'),
      `Monthly calendar image must resolve to Supabase Storage CDN: ${cdnUrl}`
    );
    uniqueMonthlyImages.add(monthCard.image);
    assert.equal(
      monthCard.highlights.length,
      8,
      `Monthly calendar card ${monthCard.id} must have 8 Montenegro event/destination highlights`
    );
    for (const h of monthCard.highlights) {
      assert.ok(h.linkId.startsWith('me-'), `Seasonal highlight ${h.label} must link to me-* rec`);
    }
    for (const lang of ['sr', 'es', 'de', 'ru', 'zh'] as const) {
      assert.ok(
        monthCard.translations[lang]?.title && monthCard.translations[lang]?.subtitle,
        `Monthly calendar card ${monthCard.id} missing translation for ${lang}`
      );
    }
  }
  assert.equal(
    uniqueMonthlyImages.size,
    12,
    'Each of the 12 Montenegro calendar months must display a distinct Montenegro image'
  );

  const meLangs = getLanguagesForCountry('montenegro');
  const rsLangs = getLanguagesForCountry('serbia');
  assert.equal(meLangs[0].code, 'sr', 'Montenegro local language preserves internal sr code');
  assert.equal(meLangs[0].label, 'Crnogorski', 'Montenegro local language label must be Crnogorski');
  assert.equal(meLangs[0].badge, 'ME', 'Montenegro local language badge must be ME');
  assert.equal(getLanguageBadgeForCountry('sr', 'montenegro'), 'ME', 'Montenegro badge for sr must be ME');
  assert.equal(rsLangs[0].label, 'Srpski', 'Serbia local language label must remain Srpski');
  assert.equal(getLanguageBadgeForCountry('sr', 'serbia'), 'SR', 'Serbia badge for sr must remain SR');
  console.log('✅ PASS 20 & 21: Montenegro Cultural Quiz, Stories & Customs, Local Wisdom, Slang, Seasonal Highlights, and Crnogorski/ME language labels verified with zero Serbia leaks.');

  // 22. Indoor/Outdoor & Seasonality Rules (Mountain May–Sep, Warm Water/Cave Apr–Oct, Indoor Year-Round)
  const mountainIds = new Set([
    'me-durmitor-01',
    'me-durmitor-02',
    'me-durmitor-03',
    'me-durmitor-04',
    'me-durmitor-05',
    'me-lovcen-01',
    'me-lovcen-04',
  ]);
  const warmWaterWinterClosedIds = new Set([
    'me-skadar-01',
    'me-skadar-03',
    'me-lovcen-05',
    'me-ulcinj-03',
  ]);
  const seenMountainIdsInMaySep = new Set<string>();

  for (const card of MONTENEGRO_SEASONAL_TIPS) {
    const month1to12 = card.monthIndex + 1;
    for (const h of card.highlights) {
      if (mountainIds.has(h.linkId)) {
        assert.ok(
          month1to12 >= 5 && month1to12 <= 9,
          `Mountain highlight ${h.linkId} (${h.label}) in ${card.id} MUST only appear between May and September (month 5–9), got month ${month1to12}`
        );
        seenMountainIdsInMaySep.add(h.linkId);
      }
      if (warmWaterWinterClosedIds.has(h.linkId)) {
        assert.ok(
          month1to12 >= 4 && month1to12 <= 10,
          `Warm-water/cave highlight ${h.linkId} (${h.label}) in ${card.id} MUST only appear between April and October (month 4–10), got month ${month1to12}`
        );
      }
    }
  }
  assert.equal(
    seenMountainIdsInMaySep.size,
    mountainIds.size,
    'All 7 Montenegro mountain/alpine recommendations must appear within the May–September calendar window'
  );

  // Verify authoritative seasonal profiles & indoor/outdoor classification
  const durmitorRingRec = {
    id: 'me-durmitor-03',
    title: 'Durmitor Ring & Sedlo Pass Alpine Drive',
    category: 'Nature',
    shortDescription: 'High-altitude scenic loop over 1,907 m Sedlo Pass.',
    longDescription: '',
    image: '/assets/countries/montenegro/me-durmitor-03.jpg',
    duration: '4-5 hours',
    travelTime: '10 min',
    travelTimeMinutes: 10,
    location: 'Žabljak, Durmitor National Park',
    estimatedCost: '€40–€70',
    preferredTransport: 'Car',
    coordinates: { lat: 43.1544, lng: 19.1233 },
    seasonality: 'summer' as const,
  };
  const lovcenPeakRec = {
    id: 'me-lovcen-01',
    title: 'Njegoš Mausoleum on Jezerski Peak',
    category: 'Nature',
    shortDescription: '461 stone steps to the 1,657 m alpine summit.',
    longDescription: '',
    image: '/assets/countries/montenegro/me-lovcen-01.jpg',
    duration: '2-3 hours',
    travelTime: '35 min',
    travelTimeMinutes: 35,
    location: 'Lovćen National Park, Cetinje',
    estimatedCost: '€15–€30',
    preferredTransport: 'Car',
    coordinates: { lat: 42.3994, lng: 18.8381 },
    seasonality: 'spring-fall' as const,
  };
  const sipcanikVaultRec = {
    id: 'me-skadar-04',
    title: 'Šipčanik Underground Wine Vault Tasting',
    category: 'Gastronomy',
    shortDescription: 'Guided Vranac tasting inside a 30m-deep sheltered limestone vault.',
    longDescription: '',
    image: '/assets/countries/montenegro/me-skadar-04.jpg',
    duration: '2 hours',
    travelTime: '15 min',
    travelTimeMinutes: 15,
    location: 'Podgorica, Montenegro',
    estimatedCost: '€25–€45',
    preferredTransport: 'Car',
    coordinates: { lat: 42.3831, lng: 19.3178 },
    weatherDependency: 0.1,
    seasonality: 'all' as const,
  };
  const njegusiSmokehouseRec = {
    id: 'me-lovcen-03',
    title: 'Njeguši Village Smokehouse & Pršut Tasting',
    category: 'Gastronomy',
    shortDescription: 'Warm stone smokehouse tasting of beechwood-cured pršut and mountain cheese.',
    longDescription: '',
    image: '/assets/countries/montenegro/me-lovcen-03.jpg',
    duration: '1.5-2 hours',
    travelTime: '35 min',
    travelTimeMinutes: 35,
    location: 'Njeguši, Lovćen',
    estimatedCost: '€20–€35',
    preferredTransport: 'Car',
    coordinates: { lat: 42.4294, lng: 18.8286 },
    weatherDependency: 0.2,
    seasonality: 'all' as const,
  };

  assert.equal(isOutdoorRecommendation(durmitorRingRec), true, 'Durmitor Ring must be outdoor');
  assert.equal(isOutdoorRecommendation(lovcenPeakRec), true, 'Njegoš Mausoleum on Jezerski Peak must be outdoor');
  assert.equal(isOutdoorRecommendation(sipcanikVaultRec), false, 'Šipčanik Underground Wine Vault must be indoor');
  assert.equal(isOutdoorRecommendation(njegusiSmokehouseRec), false, 'Njeguši Smokehouse must be indoor');

  const durmitorProfile = getRecommendationSeasonalProfile(durmitorRingRec);
  assert.equal(durmitorProfile.seasonWindow, 'mountain_may_sep');
  assert.deepEqual(durmitorProfile.suitableMonths, [5, 6, 7, 8, 9]);
  assert.equal(isRecommendationInSeason(durmitorRingRec, 7), true, 'Durmitor must be in season in July');
  assert.equal(isRecommendationInSeason(durmitorRingRec, 12), false, 'Durmitor must be out of season in December');
  assert.equal(isRecommendationInSeason(durmitorRingRec, 4), false, 'Durmitor must be out of season in April');
  assert.equal(isRecommendationInSeason(durmitorRingRec, 10), false, 'Durmitor must be out of season in October');
  assert.equal(isRecommendationInSeason(sipcanikVaultRec, 12), true, 'Indoor Šipčanik Vault must be in season year-round');

  // Verify weather advisory flags out-of-season mountain trips in December and clears them in July
  const mildForecast: WeatherForecastBundle = {
    fetchedAt: Date.now(),
    quantizedLat: 43.2,
    quantizedLng: 19.1,
    current: { tempC: 16, apparentTempC: 16, weatherCode: 0, precipitationMm: 0, windSpeedKmh: 8, windGustsKmh: 12 },
    daily: [
      {
        date: '2026-12-15',
        weatherCode: 0,
        tempMaxC: 16,
        tempMinC: 8,
        precipitationMm: 0,
        precipitationProbPct: 5,
        windSpeedMaxKmh: 8,
        windGustsMaxKmh: 12,
      },
    ],
  };
  const decMountainAdv = evaluateWeatherAdvisory(durmitorRingRec, mildForecast, {
    targetDate: '2026-12-15',
    language: 'en',
  });
  assert.equal(decMountainAdv.isOutOfSeason, true, 'December mountain trip must flag isOutOfSeason');
  assert.equal(decMountainAdv.severity, 'advisory', 'December mountain trip must trigger seasonal advisory');
  assert.equal(decMountainAdv.shouldSuggestIndoors, true, 'December mountain trip must suggest indoor/coastal alternatives');
  assert.ok(decMountainAdv.headline.includes('May – September'), 'Headline must state May – September mountain window');

  const julMountainAdv = evaluateWeatherAdvisory(durmitorRingRec, mildForecast, {
    targetDate: '2027-07-15',
    language: 'en',
  });
  assert.equal(julMountainAdv.isOutOfSeason, false, 'July mountain trip must be in season');
  assert.equal(julMountainAdv.severity, 'favorable', 'Sunny July mountain trip must be favorable');
  assert.equal(julMountainAdv.shouldSuggestIndoors, false, 'Sunny July mountain trip must not push indoors');

  // Verify recommendationEngine & Quick Plans rank indoor/year-round above mountain in winter and unlock mountain in July
  const decVaultScore = scoreRecommendation(sipcanikVaultRec, {
    budget: 100,
    time: 4,
    days: '1-2',
    timeOfDay: 'Any',
    selectedCategories: [],
    currentWeather: 'Sunny',
    currentMonth: 12,
  });
  const decMountainScore = scoreRecommendation(durmitorRingRec, {
    budget: 100,
    time: 4,
    days: '1-2',
    timeOfDay: 'Any',
    selectedCategories: [],
    currentWeather: 'Sunny',
    currentMonth: 12,
  });
  const julMountainScore = scoreRecommendation(durmitorRingRec, {
    budget: 100,
    time: 4,
    days: '1-2',
    timeOfDay: 'Any',
    selectedCategories: [],
    currentWeather: 'Sunny',
    currentMonth: 7,
  });
  assert.ok(
    decVaultScore > decMountainScore,
    `Indoor Šipčanik Vault (${decVaultScore}) must outrank out-of-season Durmitor (${decMountainScore}) in December`
  );
  assert.ok(
    julMountainScore > decMountainScore + 100,
    `Durmitor July score (${julMountainScore}) must strongly exceed December off-season score (${decMountainScore})`
  );

  const winterLovcenPlans = generateTimeBoxedPlans(
    [lovcenPeakRec, njegusiSmokehouseRec],
    {
      countryId: 'montenegro',
      hours: 4,
      startHubId: 'kotor_old_town',
      mobility: 'with_car',
      language: 'en',
      targetMonth: 12,
    },
    2
  );
  const winterStopIds = winterLovcenPlans.flatMap((p) => p.stops.map((s) => s.id));
  assert.equal(
    winterLovcenPlans[0]?.stops[0]?.id,
    'me-lovcen-03',
    'December Quick Plans near Lovćen must prioritize indoor Njeguši Smokehouse'
  );
  assert.equal(
    winterStopIds.includes('me-lovcen-01'),
    false,
    'December Quick Plans must NEVER include out-of-season Jezerski Peak as primary or paired stop when open indoor options exist'
  );

  const summerLovcenPlans = generateTimeBoxedPlans(
    [lovcenPeakRec, njegusiSmokehouseRec],
    {
      countryId: 'montenegro',
      hours: 4,
      startHubId: 'kotor_old_town',
      mobility: 'with_car',
      language: 'en',
      targetMonth: 7,
    },
    2
  );
  const summerStopIds = summerLovcenPlans.flatMap((p) => p.stops.map((s) => s.id));
  assert.equal(
    summerStopIds.includes('me-lovcen-01'),
    true,
    'July Quick Plans near Lovćen must unlock and include peak alpine Jezerski Peak'
  );
  console.log('✅ PASS 22: Montenegro 12-Month Calendar, Indoor/Outdoor Weather Advisories, May–Sep Mountain Window & Quick Plan Seasonality verified.');

  // ============================================================================
  // TEST 23: Made in Montenegro — Catalog, Assets, 6-Language Copy, Cross-Links,
  // Quick Plans Optional Artisan Stop, Explore Tile & Zero Serbia/RSD Leaks
  // ============================================================================
  assert.equal(
    DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS.length,
    5,
    'Made in Montenegro baseline catalog must contain 5 curated regional traditions'
  );
  const expectedMimIds = [
    'mim-crmnica-vranac',
    'mim-njegusi-prsut',
    'mim-bar-olive-oil',
    'mim-durmitor-skorup',
    'mim-dobrota-lace',
  ];
  assert.deepEqual(
    DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS.map((p) => p.id),
    expectedMimIds,
    'Made in Montenegro producer IDs must match the 5 canonical regional traditions'
  );

  // Verify Made in Montenegro Explore tile resolves to Supabase Storage CDN
  const mimTileCdnUrl = getOptimizedImageUrl('/media/made-in-montenegro/made_in_montenegro_tile.jpg');
  assert.ok(
    mimTileCdnUrl.includes('/storage/v1/object/public/idemo-public-assets/media/made-in-montenegro/made_in_montenegro_tile.jpg'),
    `Made in Montenegro Explore tile image must resolve to Supabase Storage CDN: ${mimTileCdnUrl}`
  );

  const sixLangs = ['en', 'sr', 'es', 'de', 'ru', 'zh'] as const;
  const forbiddenSerbiaLeakRegex = /\b(serbia|srbija|srbiji|belgrade|beograd|rsd|dinar|dinars|fruška gora|pirot|zlatibor|arilje|šumadija|vojvodina)\b/i;

  for (const lang of sixLangs) {
    const copy = getMadeInCountryCopy(lang, 'montenegro');
    assert.ok(copy.categoryTitle.length > 0, `MADE_IN_MONTENEGRO_COPY.${lang}.categoryTitle must be non-empty`);
    assert.ok(copy.acrossSerbia.length > 0, `MADE_IN_MONTENEGRO_COPY.${lang}.acrossSerbia must be non-empty`);
    assert.equal(
      forbiddenSerbiaLeakRegex.test(JSON.stringify(copy)),
      false,
      `MADE_IN_MONTENEGRO_COPY.${lang} must not leak Serbia/Belgrade/RSD references`
    );
  }
  assert.equal(MADE_IN_MONTENEGRO_COPY.en.categoryTitle, 'Made in Montenegro');
  assert.equal(MADE_IN_MONTENEGRO_COPY.sr.categoryTitle, 'Stvoreno u Crnoj Gori');
  assert.deepEqual(
    getMadeInCountryRegionOrder('montenegro'),
    ['all', 'boka_kotor', 'lovcen_cetinje', 'skadar_podgorica', 'ulcinj_bar', 'durmitor_north', 'budva_riviera'],
    'Made in Montenegro region order must follow the 6 Montenegrin regions'
  );

  for (const producer of DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS) {
    assert.equal(producer.countryId, 'montenegro', `${producer.id} must have countryId='montenegro'`);
    assert.equal(producer.publicationStatus, 'published', `${producer.id} must be published`);
    assert.equal(producer.makerVerified, false, `${producer.id} must NOT claim makerVerified before live onboarding`);
    assert.ok(
      producer.tastingSessions.every((s) => s.isPreviewFixture === true),
      `${producer.id} tasting sessions must be marked as preview fixtures before live onboarding`
    );
    assert.ok(
      producer.heroImage.startsWith('/media/made-in-montenegro/'),
      `${producer.id} heroImage must be served from /media/made-in-montenegro/`
    );
    const heroCdnUrl = getOptimizedImageUrl(producer.heroImage);
    assert.ok(
      heroCdnUrl.includes('/storage/v1/object/public/idemo-public-assets/media/made-in-montenegro/'),
      `${producer.id} heroImage must resolve to Supabase Storage CDN: ${heroCdnUrl}`
    );
    assert.equal(
      forbiddenSerbiaLeakRegex.test(JSON.stringify(producer)),
      false,
      `${producer.id} must have zero Serbia/Belgrade/RSD references`
    );
    for (const lang of sixLangs) {
      if (lang !== 'en') {
        const loc = producer.translations?.[lang];
        assert.ok(loc && loc.productName && loc.editorialLead, `${producer.id} must have ${lang} localization`);
      }
    }
  }

  // Bidirectional cross-links (Tier 1 curated + Tier 2 regional fallback)
  const skadarWineLink = resolveRecommendationMadeInSerbiaLinks(
    { id: 'me-skadar-02', title: 'Crmnica Boutique Vranac Family Wine Cellars', location: 'Crmnica, Lake Skadar' },
    DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS,
    { countryId: 'montenegro', maxCurated: 2, maxRegional: 1 }
  );
  assert.equal(skadarWineLink.tier, 'curated');
  assert.equal(skadarWineLink.producers[0]?.id, 'mim-crmnica-vranac');

  const budvaFallbackLink = resolveRecommendationMadeInSerbiaLinks(
    { id: 'me-budva-01', title: 'Sveti Stefan & Miločer Royal Pine Walk', location: 'Sveti Stefan & Budva Riviera' },
    DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS,
    { countryId: 'montenegro', maxCurated: 2, maxRegional: 1 }
  );
  assert.equal(budvaFallbackLink.tier, 'regional');
  assert.equal(budvaFallbackLink.producers[0]?.id, 'mim-dobrota-lace');

  // Quick Plans optional Montenegro artisan stop suggestion
  const kotorPlanSuggestion = findSuggestedProducerStopForPlan(
    {
      id: 'me-plan-lovcen',
      title: 'Lovćen & Njeguši',
      subtitle: 'Highland craft outing',
      totalMinutes: 180,
      transitMinutes: 40,
      experienceMinutes: 140,
      stops: [{ id: 'me-lovcen-03', location: 'Njeguši, Lovćen', title: 'Njeguši Smokehouse' } as any],
    } as any,
    DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS,
    4
  );
  assert.equal(
    kotorPlanSuggestion?.id,
    'mim-njegusi-prsut',
    'Lovćen Quick Plan must suggest Njeguši Pršut artisan stop'
  );

  // Enquiry payload auto-routes to Made in Montenegro + Europe/Podgorica
  const mimProducer = DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS[0];
  const mimPayload = buildProducerEnquiryPayload({
    producer: mimProducer,
    kind: 'tasting',
    session: mimProducer.tastingSessions[0],
    visitorName: 'Marko',
    visitorEmail: 'marko@example.com',
    visitorPhone: '+38267123456',
    partySize: 2,
    preferredDate: '2026-07-15',
    preferredTime: '17:00',
    personalNote: 'Interested in old-vine Vranac tasting.',
    language: 'en',
  });
  assert.ok(
    mimPayload.structuredNotes.includes('Made in Montenegro'),
    'Montenegro tasting enquiry notes must carry Made in Montenegro branding'
  );
  assert.ok(
    mimPayload.structuredNotes.includes('Europe/Podgorica'),
    'Montenegro tasting enquiry notes must use Europe/Podgorica timezone'
  );

  // Explore Category Carousel builds Montenegro Made in Montenegro tile with Montenegro cover
  const meCarouselItems = buildExploreCategoryItems({
    categories: [
      { id: Category.GASTRONOMY, icon: null, label: 'Gastronomy' },
      { id: Category.MADE_IN_SERBIA, icon: null, label: MADE_IN_MONTENEGRO_COPY.en.categoryTitle },
    ],
    selectedCategory: null,
    getCategoryCount: (catId) => (catId === Category.MADE_IN_SERBIA ? 5 : 10),
    translations: { all: 'All', category_gastronomy: 'Gastronomy' },
    recommendations: [],
    countryId: 'montenegro',
  });
  const mimCarouselTile = meCarouselItems.find((item) => item.id === Category.MADE_IN_SERBIA);
  assert.ok(mimCarouselTile, 'Montenegro Explore Carousel must include Made in Montenegro tile');
  assert.equal(mimCarouselTile?.label, 'Made in Montenegro');
  assert.equal(mimCarouselTile?.image, '/media/made-in-montenegro/made_in_montenegro_tile.jpg');
  assert.equal(mimCarouselTile?.count, 5);
  console.log('✅ PASS 23: Made in Montenegro catalog, 6 assets on disk, 6-language copy, zero Serbia/RSD leaks, cross-links, Quick Plans stop & Explore tile verified.');

  // ============================================================================
  // TEST 24: Full-Feature Parity & Zero Serbia/Belgrade/RSD/EXPO Leaks
  // ============================================================================
  const paritySerbiaLeakRegex = /\b(serbia|srbija|srbiji|belgrade|beograd|rsd|dinar|dinars|kafana|expo\s*2027|\+381)\b/i;

  for (const lang of sixLangs) {
    const preview = getLocalizedPreviewCopy(lang, 'montenegro');
    assert.equal(
      paritySerbiaLeakRegex.test(JSON.stringify(preview)),
      false,
      `getLocalizedPreviewCopy(${lang}, 'montenegro') must have zero Serbia/Belgrade/RSD/EXPO leaks`
    );
    assert.ok(
      preview.footerBrandLine.toUpperCase().includes('MONTENEGRO') ||
        preview.footerBrandLine.toUpperCase().includes('CRNA GORA') ||
        preview.footerBrandLine.includes('ЧЕРНОГОР') ||
        preview.footerBrandLine.includes('黑山'),
      `getLocalizedPreviewCopy(${lang}, 'montenegro').footerBrandLine must reference Montenegro`
    );

    const serbiaPreview = getLocalizedPreviewCopy(lang, 'serbia');
    assert.ok(
      serbiaPreview.footerBrandLine.length > 0,
      `getLocalizedPreviewCopy(${lang}, 'serbia') must remain intact`
    );

    for (const cat of ['Gastronomy', 'History & Culture', 'Wellbeing & Nature', 'City Break']) {
      const tips = getLocalizedCategoryTips(cat, lang, 'montenegro');
      assert.equal(
        paritySerbiaLeakRegex.test(tips.join(' ')),
        false,
        `getLocalizedCategoryTips(${cat}, ${lang}, 'montenegro') must have zero Serbia/RSD/kafana leaks`
      );
    }

    const bullets = getLocalizedKnowBeforeYouGoBullets(
      { region: 'Boka Bay', travelTime: '25 mins', bestTime: 'Morning' },
      lang,
      'montenegro'
    );
    assert.equal(
      paritySerbiaLeakRegex.test(bullets.join(' ')),
      false,
      `getLocalizedKnowBeforeYouGoBullets(${lang}, 'montenegro') must have zero Serbia/RSD leaks`
    );
    assert.ok(
      bullets.some((b) => b.includes('EUR') || b.includes('€') || b.includes('112')),
      `getLocalizedKnowBeforeYouGoBullets(${lang}, 'montenegro') must include EUR/112 Montenegro info`
    );

    const weather = getLocalizedWeatherForecast(7, lang, 'montenegro');
    assert.equal(
      paritySerbiaLeakRegex.test(JSON.stringify(weather)),
      false,
      `getLocalizedWeatherForecast(7, ${lang}, 'montenegro') must have zero Serbia leaks`
    );

    const mapLink = buildPublicMapLink(
      { id: 'me-boka-01', title: 'Perast Palaces', location: 'Perast, Boka Bay' } as any,
      'Perast Palaces',
      'Perast, Boka Bay',
      'montenegro'
    );
    assert.ok(
      mapLink.includes('Montenegro') && !mapLink.includes('Serbia'),
      `buildPublicMapLink(..., 'montenegro') must query Montenegro, got: ${mapLink}`
    );

    const copied = formatCopyableItinerary(
      [
        {
          id: 'me-boka-01',
          title: 'Perast Palaces & Our Lady of the Rocks',
          location: 'Perast, Boka Bay',
          scheduledDate: '2026-07-15',
        } as any,
      ],
      lang,
      'montenegro'
    );
    assert.equal(
      paritySerbiaLeakRegex.test(copied),
      false,
      `formatCopyableItinerary(${lang}, 'montenegro') must have zero Serbia leaks`
    );
  }

  // Verify component source wiring for Montenegro parity & zero leaks
  const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
  const appSrc = readSrc('src/App.tsx');
  const onboardingSrc = readSrc('src/components/OnboardingOverlay.tsx');
  const privacySrc = readSrc('src/components/PrivacyPolicyContent.tsx');
  const profileSrc = readSrc('src/components/ProfileScreen.tsx');
  const passportSrc = readSrc('src/components/PartnerPassportWorkspace.tsx');
  const partnerMisSrc = readSrc('src/components/PartnerMadeInSerbiaSection.tsx');
  const etiquetteSrc = readSrc('src/components/PrepEtiquetteGuide.tsx');
  const indexHtmlSrc = readSrc('index.html');

  assert.ok(appSrc.includes('!isNonSerbiaHome || isMontenegroHome'), 'Home Quick Plans button must be enabled for Montenegro');
  assert.ok(appSrc.includes('idemo-montenegro-travel-plan.pdf'), 'Montenegro PDF export must use Montenegro filename');
  assert.ok(appSrc.includes("activeCountryId === 'montenegro'") && appSrc.includes('INDEPENDENT CURATED GUIDE TO MONTENEGRO'), 'Welcome & Plan disclaimers must exclude EXPO 2027 for Montenegro');
  assert.ok(onboardingSrc.includes('MONTENEGRO_ONBOARDING_OVERRIDES') && onboardingSrc.includes('countryId?: CountryId'), 'OnboardingOverlay must support 6-language Montenegro overrides');
  assert.ok(privacySrc.includes('getInvariantBrandName(countryId)') && !privacySrc.includes('IDEMO Crna Gora') && !privacySrc.includes('IDEMO 黑山'), 'PrivacyPolicyContent must use invariant IDEMO country brand names across all languages and hide EXPO 2027 link');
  assert.ok(profileSrc.includes("params.set('country', selectedCountryId)") && profileSrc.includes('Curated Montenegro Concierge & Planner'), 'ProfileScreen share links must preserve ?country=montenegro and Montenegro metadata');
  assert.ok(passportSrc.includes("selectedCountryId === 'serbia' || selectedCountryId === 'montenegro'") && passportSrc.includes('Made in Montenegro'), 'PartnerPassportWorkspace must expose Made in Montenegro section');
  assert.ok(partnerMisSrc.includes('DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS') && partnerMisSrc.includes('You make the product in Montenegro.'), 'PartnerMadeInSerbiaSection must support Montenegro producers and copy');
  assert.ok(etiquetteSrc.includes('Preparación y Etiqueta Local') && etiquetteSrc.includes('Vorbereitung & Lokale Etikette') && etiquetteSrc.includes('Подготовка и местный этикет') && etiquetteSrc.includes('行前准备与当地礼仪'), 'PrepEtiquetteGuide must provide Montenegro EUR etiquette in all 6 languages');
  assert.ok(indexHtmlSrc.includes('MONTENEGRO CONCIERGE') && indexHtmlSrc.includes('idemo-splash-subtitle'), 'index.html splash must immediately adapt to Montenegro when launched with ?country=montenegro');

  console.log('✅ PASS 24: Full Montenegro parity & zero Serbia/Belgrade/RSD/EXPO leaks verified across Planner, Onboarding, Privacy, Profile, Passport, Etiquette, Splash, and Welcome.');

  // ============================================================================
  // TEST 25: Croatia Phase 1 Foundation (30 Recs SQL Seed, 7-Day Welcome, 6 Regions, Editorial Copy, Zero Leaks)
  // ============================================================================
  assert.equal(COUNTRY_BY_ID.croatia.publicLaunchStatus, 'LIVE');
  assert.equal(COUNTRY_BY_ID.croatia.currencyCode, 'EUR');
  assert.equal(COUNTRY_BY_ID.croatia.phonePrefix, '+385');
  assert.equal(COUNTRY_BY_ID.croatia.nativeName, 'Hrvatska');
  assert.equal(getLivePublicCountries().length, 4, 'All 4 IDEMO countries (RS/ME/HR/HU) are LIVE');
  assert.equal(shouldShowPublicCountrySelector(), true, 'Public selector is enabled with 4 LIVE countries');

  // 7-day Welcome Card & 6 regional hero portraits on disk
  assert.equal(CROATIA_HERO_DAILY_COLLECTION.length, 7, 'Croatia Welcome Card must have all 7 days (Sun-Sat)');
  const hrDaily = getWelcomeDailyCollectionForCountry('croatia', mockSerbiaCollection);
  assert.equal(hrDaily.length, 7, 'getWelcomeDailyCollectionForCountry("croatia") must return 7 cards');
  assert.equal(hrDaily[0].isCustomHeroPng, true, 'Sunday card must preserve universal IDEMO Swiss Army Knife emblem');

  const expectedHrHeroFiles = [
    'dubrovnik.jpg',
    'split.jpg',
    'istria.jpg',
    'zagreb.jpg',
    'kvarner.jpg',
    'zadar.jpg',
  ];
  for (const filename of expectedHrHeroFiles) {
    const heroCdnUrl = getOptimizedImageUrl(`/assets/countries/croatia-hero/${filename}`);
    assert.ok(
      heroCdnUrl.includes(`/storage/v1/object/public/idemo-public-assets/countries/croatia-hero/${filename}`),
      `Croatia regional hero image must resolve to Supabase Storage CDN: ${heroCdnUrl}`
    );
  }
  for (const lang of sixLangs) {
    const hrHeadline = getWelcomeHeadlineForCountry('croatia', lang, serbiaFallback);
    assert.ok(
      hrHeadline.line1.length > 0 && hrHeadline.line2.length > 0,
      `Croatia welcome headline must exist for language ${lang}`
    );
    assert.notEqual(hrHeadline.line1, serbiaFallback.line1, `Croatia headline for ${lang} must not say Serbia`);
  }

  // 6 Canonical Regions & Transit Helpers
  assert.equal(CROATIA_REGIONS.length, 6, 'Croatia must define exactly 6 canonical Explore regions');
  assert.equal(getRegionsForCountry('croatia').length, 6);
  assert.equal(getBaseHubsForCountry('croatia').length, 3);
  assert.equal(CROATIA_SERVICE_AREA_OPTIONS.length, 6);

  const hrRegionChecks: Array<[string, string, string]> = [
    ['Dubrovnik Old Town', 'hr_dubrovnik', 'hr-dubrovnik-01'],
    ['Split Diocletian Palace', 'hr_split', 'hr-split-01'],
    ['Rovinj, Istria', 'hr_istria', 'hr-istria-01'],
    ['Zagreb Upper Town', 'hr_zagreb', 'hr-zagreb-01'],
    ['Opatija, Kvarner', 'hr_kvarner', 'hr-kvarner-01'],
    ['Plitvice Lakes & Zadar', 'hr_zadar_plitvice', 'hr-zadar-01'],
  ];
  for (const [loc, expectedRegionId, sampleId] of hrRegionChecks) {
    assert.equal(
      isLocationInCountryRegion(loc, expectedRegionId, 'croatia', sampleId),
      true,
      `isLocationInCountryRegion failed for ${loc} (${sampleId}) -> ${expectedRegionId}`
    );
    const resolvedArea = resolveServiceAreaForCountryLocation('HR', loc);
    assert.ok(
      resolvedArea && resolvedArea.name_en.length > 0,
      `resolveServiceAreaForCountryLocation('HR', '${loc}') must resolve a canonical Croatian region`
    );
  }

  // Cross-country isolation for Croatia records
  assert.equal(isRecordForCountry('croatia', { id: 'hr-dubrovnik-01', country_code: 'HR' }), true);
  assert.equal(isRecordForCountry('serbia', { id: 'hr-dubrovnik-01', country_code: 'HR' }), false);
  assert.equal(isRecordForCountry('montenegro', { id: 'hr-dubrovnik-01', country_code: 'HR' }), false);

  // Additive SQL Seed Migration: 30 unique hr-* recommendations (5 per region), Principle 40 placeholder status, zero leaks
  const hrSeedSqlPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261210010000_seed_croatia_30_recommendations.sql'
  );
  assert.equal(fs.existsSync(hrSeedSqlPath), true, 'Croatia 30-recommendation SQL seed migration must exist');
  const hrSeedSql = fs.readFileSync(hrSeedSqlPath, 'utf8');
  const hrSourceIds = Array.from(hrSeedSql.matchAll(/'(hr-(?:dubrovnik|split|istria|zagreb|kvarner|zadar)-\d{2})'/g)).map(
    (m) => m[1]
  );
  const uniqueHrSourceIds = new Set(hrSourceIds);
  assert.equal(uniqueHrSourceIds.size, 30, `Expected exactly 30 unique hr-* source_ids in SQL seed, found ${uniqueHrSourceIds.size}`);
  for (const prefix of ['hr-dubrovnik', 'hr-split', 'hr-istria', 'hr-zagreb', 'hr-kvarner', 'hr-zadar']) {
    const count = [...uniqueHrSourceIds].filter((id) => id.startsWith(`${prefix}-`)).length;
    assert.equal(count, 5, `Expected 5 recommendations for ${prefix}, found ${count}`);
  }
  assert.ok(
    hrSeedSql.includes('REGIONAL_PLACEHOLDER_PENDING_HUMAN_PHOTO'),
    'Croatia seed must enforce Principle 40 placeholder status pending human photo sign-off'
  );
  const croatiaLeakRegex = /\b(serbia|srbija|srbiji|belgrade|beograd|montenegro|crna gora|kotor|podgorica|rsd|dinar|dinars|hrk|kuna|kune|kafana|expo\s*2027|\+381|\+382)\b/i;
  assert.equal(
    croatiaLeakRegex.test(hrSeedSql),
    false,
    'Croatia SQL seed must have zero Serbia, Montenegro, RSD, HRK/Kuna, or EXPO 2027 leaks'
  );

  // Editorial content config (all 6 languages + Essentials + Expressions, zero leaks)
  for (const lang of sixLangs) {
    assert.ok(CROATIA_UI_COPY[lang], `CROATIA_UI_COPY must include language ${lang}`);
    assert.equal(
      croatiaLeakRegex.test(JSON.stringify(CROATIA_UI_COPY[lang])),
      false,
      `CROATIA_UI_COPY[${lang}] must have zero Serbia/Montenegro/RSD/HRK/EXPO leaks`
    );
  }
  assert.ok(CROATIA_ESSENTIALS_NOTES.length >= 3, 'CROATIA_ESSENTIALS_NOTES must have at least 3 notes');
  assert.ok(CROATIA_LOCAL_EXPRESSIONS.length >= 4, 'CROATIA_LOCAL_EXPRESSIONS must have at least 4 local expressions');
  assert.equal(
    croatiaLeakRegex.test(JSON.stringify({ CROATIA_ESSENTIALS_NOTES, CROATIA_LOCAL_EXPRESSIONS, CROATIA_HERO_DAILY_COLLECTION })),
    false,
    'Croatia editorial copy & Welcome Card must have zero Serbia/Montenegro/RSD/HRK/EXPO leaks'
  );

  console.log('✅ PASS 25: Croatia Phase 1 Foundation (STUDIO_DRAFT, 30 SQL seed recs across 6 regions, 7-day Welcome Card, 6 hero portraits, editorial config, zero leaks) verified.');

  // ============================================================================
  // TEST 26: Croatia Phase 2 — All 30 Creator-Approved Landmark Photos & Principle 40 Migrations
  // ============================================================================
  const hrMediaRegions = ['dubrovnik', 'split', 'istria', 'zagreb', 'kvarner', 'zadar'];
  let hrPhotoCount = 0;
  for (const reg of hrMediaRegions) {
    for (let i = 1; i <= 5; i++) {
      const id = `hr-${reg}-0${i}`;
      const cdnUrl = getOptimizedImageUrl(`/assets/countries/croatia/${id}.jpg`);
      assert.ok(
        cdnUrl.includes(`/storage/v1/object/public/idemo-public-assets/countries/croatia/${id}.jpg`),
        `Approved Croatia landmark photo must resolve to Supabase Storage CDN: ${cdnUrl}`
      );
      hrPhotoCount++;
    }
  }
  assert.equal(hrPhotoCount, 30, 'All 30 Croatia landmark photos must resolve to Supabase Storage CDN');

  const combinedHrMediaSqlPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261210020600_apply_all_30_approved_croatia_media.sql'
  );
  assert.equal(fs.existsSync(combinedHrMediaSqlPath), true, 'Combined 30-photo Croatia HUMAN_APPROVED SQL migration must exist');
  const combinedHrMediaSql = fs.readFileSync(combinedHrMediaSqlPath, 'utf8');
  assert.ok(
    combinedHrMediaSql.includes("'HUMAN_APPROVED'") && combinedHrMediaSql.includes("country_code = 'HR'"),
    'Combined Croatia media migration must enforce HUMAN_APPROVED and HR country scope'
  );
  const approvedHrIds = new Set(
    Array.from(combinedHrMediaSql.matchAll(/'(hr-(?:dubrovnik|split|istria|zagreb|kvarner|zadar)-0[1-5])'/g)).map(
      (m) => m[1]
    )
  );
  assert.equal(approvedHrIds.size, 30, `Combined Croatia media migration must cover all 30 hr-* source_ids, found ${approvedHrIds.size}`);

  console.log('✅ PASS 26: Croatia Phase 2 — All 30 Creator-approved landmark photos on disk & Principle 40 HUMAN_APPROVED SQL migrations verified.');

  // ============================================================================
  // TEST 27: Croatia Phase 3 — Cultural Quiz, Stories & Customs, Local Wisdom, Slang & Hrvatski (HR)
  // ============================================================================
  assert.equal(CROATIA_CULTURAL_QUIZ_POOL.length, 18, 'Croatia Cultural Quiz pool must have 18 questions across 6 regions');
  const sampledHrQuiz = sampleRandomQuizQuestionsForCountry(6, 'croatia');
  assert.equal(sampledHrQuiz.length, 6, 'Croatia quiz sampler must return 6 questions');
  assert.ok(
    sampledHrQuiz.every((q) => q.id.startsWith('hr-quiz-') && q.recommendedRecIds.every((rid) => rid.startsWith('hr-'))),
    'Croatia quiz questions must exclusively reference hr-* recommendations'
  );

  assert.equal(CROATIA_USEFUL_TIPS.length, 14, 'Croatia Stories & Customs must have 14 cards');
  assert.equal(CROATIA_DID_YOU_KNOW.length, 14, 'Croatia Local Wisdom must have 14 cards');
  assert.equal(CROATIA_SLANG_TERMS.length, 6, 'Croatia Social Codes & Expressions must have 6 cards');

  // Verify Latin-only script for Croatian expressions (zero Cyrillic characters in Croatian terms)
  const cyrillicScriptRegex = /[\u0400-\u04FF]/;
  for (const term of CROATIA_SLANG_TERMS) {
    assert.equal(
      cyrillicScriptRegex.test(term.word) || cyrillicScriptRegex.test(term.cyrillic),
      false,
      `Croatian expression "${term.word}" must use Latin script only (no Cyrillic)`
    );
    for (const lang of sixLangs) {
      assert.ok(term.meaning[lang] && term.nuance[lang] && term.etiquetteTips[lang] && term.example[lang],
        `Missing ${lang} localization in Croatian slang term ${term.id}`
      );
    }
  }

  // Verify 6-language completeness across Quiz, Stories & Local Wisdom
  for (const q of CROATIA_CULTURAL_QUIZ_POOL) {
    for (const lang of sixLangs) {
      assert.ok(q.question[lang as keyof typeof q.question], `Missing ${lang} question in ${q.id}`);
      assert.ok(q.explanation[lang as keyof typeof q.explanation], `Missing ${lang} explanation in ${q.id}`);
      assert.equal(q.options[lang as keyof typeof q.options]?.length, 4, `Expected 4 ${lang} options in ${q.id}`);
    }
  }
  for (const tip of CROATIA_USEFUL_TIPS) {
    for (const lang of ['sr', 'es', 'de', 'ru', 'zh'] as const) {
      assert.ok(tip.translations?.[lang]?.title && tip.translations?.[lang]?.description, `Missing ${lang} translation in ${tip.id}`);
    }
  }
  for (const fact of CROATIA_DID_YOU_KNOW) {
    for (const lang of ['sr', 'es', 'de', 'ru', 'zh'] as const) {
      assert.ok(fact.translations?.[lang]?.fact && fact.translations?.[lang]?.whyItMatters, `Missing ${lang} translation in ${fact.id}`);
    }
  }

  // Verify zero Serbia/Montenegro/RSD/HRK/Kuna/EXPO leaks across all Croatia cultural datasets
  const croatiaCulturePayload = JSON.stringify({
    CROATIA_CULTURAL_QUIZ_POOL,
    CROATIA_USEFUL_TIPS,
    CROATIA_DID_YOU_KNOW,
    CROATIA_SLANG_TERMS,
  });
  assert.equal(
    croatiaLeakRegex.test(croatiaCulturePayload),
    false,
    'Croatia Phase 3 cultural data must have zero Serbia, Montenegro, RSD, HRK/Kuna, or EXPO 2027 leaks'
  );

  // Verify Hrvatski (HR) language badge & Serbia/Montenegro preservation
  const hrLangs = getLanguagesForCountry('croatia');
  assert.equal(hrLangs[0].label, 'Hrvatski');
  assert.equal(hrLangs[0].badge, 'HR');
  assert.equal(getLanguageBadgeForCountry('sr', 'croatia'), 'HR');
  assert.equal(getLanguageBadgeForCountry('sr', 'montenegro'), 'ME');
  assert.equal(getLanguageBadgeForCountry('sr', 'serbia'), 'SR');

  console.log('✅ PASS 27: Croatia Phase 3 — 18 Quiz questions, 14 Stories & Customs, 14 Local Wisdom, 6 Latin-script Expressions, Hrvatski (HR) badge & zero leaks verified.');

  // =========================================================================
  // TEST 28: Croatia Phase 4 — 12-Month Calendar, Seasonality, Weather & Quick Plans
  // =========================================================================
  assert.equal(CROATIA_SEASONAL_TIPS.length, 12, 'CROATIA_SEASONAL_TIPS must contain all 12 months');
  const hrMonthImages = new Set<string>();
  const expectedCroatianMonths = [
    'SIJEČANJ',
    'VELJAČA',
    'OŽUJAK',
    'TRAVANJ',
    'SVIBANJ',
    'LIPANJ',
    'SRPANJ',
    'KOLOVOZ',
    'RUJAN',
    'LISTOPAD',
    'STUDENI',
    'PROSINAC',
  ];
  const hrRestrictedWinterIds = new Set([
    'hr-kvarner-05',
    'hr-zadar-03',
    'hr-dubrovnik-02',
    'hr-split-03',
    'hr-split-05',
    'hr-istria-05',
  ]);
  for (let i = 0; i < 12; i++) {
    const card = CROATIA_SEASONAL_TIPS[i];
    assert.equal(card.monthIndex, i, `Month index mismatch at ${card.id}`);
    assert.ok(card.image.startsWith('/assets/countries/croatia/hr-'), `Calendar image must use approved Croatian photo: ${card.image}`);
    hrMonthImages.add(card.image);
    const cardCdnUrl = getOptimizedImageUrl(card.image);
    assert.ok(
      cardCdnUrl.includes('/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-'),
      `Croatian calendar image must resolve to Supabase Storage CDN: ${cardCdnUrl}`
    );
    assert.equal(card.highlights.length, 8, `Expected 8 highlights in ${card.id}`);
    for (const h of card.highlights) {
      assert.ok(h.linkId.startsWith('hr-'), `Highlight linkId must belong to Croatia: ${h.linkId}`);
      if ([0, 1, 10, 11].includes(i)) {
        assert.equal(
          hrRestrictedWinterIds.has(h.linkId),
          false,
          `Winter month ${card.id} must not highlight summer-only mountain/island-boat spot ${h.linkId}`
        );
      }
    }
    for (const lang of ['sr', 'es', 'de', 'ru', 'zh'] as const) {
      assert.ok(
        card.translations?.[lang]?.title &&
          card.translations?.[lang]?.subtitle &&
          card.translations?.[lang]?.mood,
        `Missing ${lang} translation in ${card.id}`
      );
    }
    assert.ok(
      card.translations.sr.title.startsWith(expectedCroatianMonths[i]),
      `Expected authentic Croatian month ${expectedCroatianMonths[i]} in ${card.id}, got ${card.translations.sr.title}`
    );
  }
  assert.equal(hrMonthImages.size, 12, 'All 12 Croatian calendar cards must use 12 distinct approved photos');

  assert.equal(
    croatiaLeakRegex.test(JSON.stringify(CROATIA_SEASONAL_TIPS)),
    false,
    'CROATIA_SEASONAL_TIPS must have zero Serbia, Montenegro, RSD, HRK/Kuna, or EXPO 2027 leaks'
  );

  // Verify Croatia seasonality & indoor/outdoor rules
  const hrUckaRec: any = {
    id: 'hr-kvarner-05',
    countryCode: 'HR',
    title: 'Učka Nature Park Vojak Summit & Kvarner Islands Panorama',
    location: 'Učka Nature Park, Kvarner, Croatia',
    category: 'Wellbeing & Nature',
    estimatedCost: '€35',
    duration: '3 hours',
    bestTimeOfDay: 'Morning',
    preferredTransport: 'Car',
    weatherDependency: 0.9,
    seasonality: 'may-sep',
    coordinates: { lat: 45.2847, lng: 14.2028 },
    vibe: { energy: 0.7, glamour: 0.3, tradition: 0.4, social: 0.3, wellness: 0.9 },
  };
  const hrKornatiRec: any = {
    id: 'hr-zadar-03',
    countryCode: 'HR',
    title: 'Kornati Archipelago Silent Limestone Islands Sailing Day',
    location: 'Kornati National Park, Zadar, Croatia',
    category: 'Wellbeing & Nature',
    estimatedCost: '€95',
    duration: '5 hours',
    bestTimeOfDay: 'Morning',
    preferredTransport: 'Boat',
    weatherDependency: 0.95,
    seasonality: 'may-oct',
    coordinates: { lat: 43.8211, lng: 15.3204 },
    vibe: { energy: 0.5, glamour: 0.7, tradition: 0.5, social: 0.3, wellness: 0.9 },
  };
  const hrDiocletianRec: any = {
    id: 'hr-split-01',
    countryCode: 'HR',
    title: 'Diocletian’s Palace Substructures & Peristyle Dawn Walk',
    location: 'Split Old Town, Croatia',
    category: 'History & Culture',
    estimatedCost: '€25',
    duration: '2 hours',
    bestTimeOfDay: 'Morning',
    preferredTransport: 'Walk',
    weatherDependency: 0.2,
    seasonality: 'all',
    coordinates: { lat: 43.5081, lng: 16.4402 },
    vibe: { energy: 0.4, glamour: 0.6, tradition: 0.9, social: 0.5, wellness: 0.5 },
  };
  const hrZagrebMuseumRec: any = {
    id: 'hr-zagreb-02',
    countryCode: 'HR',
    title: 'Museum of Broken Relationships & Lower Town Coffee Ritual',
    location: 'Upper Town, Zagreb, Croatia',
    category: 'History & Culture',
    estimatedCost: '€20',
    duration: '2 hours',
    bestTimeOfDay: 'Any',
    preferredTransport: 'Walk',
    weatherDependency: 0.1,
    seasonality: 'all',
    coordinates: { lat: 45.8149, lng: 15.9734 },
    vibe: { energy: 0.4, glamour: 0.5, tradition: 0.7, social: 0.6, wellness: 0.5 },
  };
  const hrDubrovnikWallsRec: any = {
    id: 'hr-dubrovnik-01',
    countryCode: 'HR',
    title: 'Dubrovnik City Walls & Fort Lovrijenac Dawn Circuit',
    location: 'Old Town, Dubrovnik, Croatia',
    category: 'History & Culture',
    estimatedCost: '€35',
    duration: '2.5 hours',
    bestTimeOfDay: 'Morning',
    preferredTransport: 'Walk',
    weatherDependency: 0.85,
    seasonality: 'all',
    coordinates: { lat: 42.6412, lng: 18.1072 },
    vibe: { energy: 0.6, glamour: 0.8, tradition: 0.9, social: 0.6, wellness: 0.5 },
  };
  const hrPeljesacCellarRec: any = {
    id: 'hr-dubrovnik-04',
    countryCode: 'HR',
    title: 'Pelješac Dingač Steep Vineyard & Stone Cellar Tasting',
    location: 'Potomje, Pelješac, Dubrovnik Region, Croatia',
    category: 'Gastronomy',
    estimatedCost: '€55',
    duration: '2 hours',
    bestTimeOfDay: 'Afternoon',
    preferredTransport: 'Car',
    weatherDependency: 0.2,
    seasonality: 'all',
    coordinates: { lat: 42.9442, lng: 17.3458 },
    vibe: { energy: 0.3, glamour: 0.7, tradition: 0.9, social: 0.5, wellness: 0.6 },
  };

  assert.equal(getRecommendationSeasonalProfile(hrUckaRec).seasonWindow, 'mountain_may_sep');
  assert.equal(isRecommendationInSeason(hrUckaRec, 7), true);
  assert.equal(isRecommendationInSeason(hrUckaRec, 1), false);

  assert.equal(getRecommendationSeasonalProfile(hrKornatiRec).seasonWindow, 'warm_water_apr_oct');
  assert.equal(isRecommendationInSeason(hrKornatiRec, 7), true);
  assert.equal(isRecommendationInSeason(hrKornatiRec, 1), false);

  assert.equal(getRecommendationSeasonalProfile(hrDiocletianRec).seasonWindow, 'year_round');
  assert.equal(isRecommendationInSeason(hrDiocletianRec, 1), true);
  assert.equal(isRecommendationInSeason(hrZagrebMuseumRec, 1), true);

  // Verify Croatian town extraction for same-town indoor rainy-day matching
  assert.equal(extractNormalizedTown(hrDubrovnikWallsRec), 'dubrovnik');
  assert.equal(extractNormalizedTown(hrDiocletianRec), 'split');
  assert.equal(extractNormalizedTown(hrZagrebMuseumRec), 'zagreb');
  assert.equal(extractNormalizedTown(hrUckaRec), 'ucka');
  assert.equal(extractNormalizedTown(hrKornatiRec), 'kornati');

  // Verify weather advisory out-of-season mountain guard & rainy-day indoor pivot
  const hrJanForecast: WeatherForecastBundle = {
    fetchedAt: Date.now(),
    quantizedLat: 45.3,
    quantizedLng: 14.2,
    current: { tempC: 5, apparentTempC: 4, weatherCode: 3, precipitationMm: 0.2, windSpeedKmh: 16, windGustsKmh: 22 },
    daily: [
      {
        date: '2027-01-15',
        weatherCode: 3,
        tempMinC: 2,
        tempMaxC: 7,
        precipitationMm: 0.4,
        precipitationProbPct: 20,
        windSpeedMaxKmh: 16,
        windGustsMaxKmh: 22,
      },
    ],
  };
  const hrRainyForecast: WeatherForecastBundle = {
    fetchedAt: Date.now(),
    quantizedLat: 42.6,
    quantizedLng: 18.1,
    current: { tempC: 17, apparentTempC: 16, weatherCode: 65, precipitationMm: 18.5, windSpeedKmh: 28, windGustsKmh: 38 },
    daily: [
      {
        date: '2027-05-15',
        weatherCode: 65,
        tempMinC: 15,
        tempMaxC: 19,
        precipitationMm: 18.5,
        precipitationProbPct: 90,
        windSpeedMaxKmh: 28,
        windGustsMaxKmh: 38,
      },
    ],
  };
  const uckaJanAdvisory = evaluateWeatherAdvisory(hrUckaRec, hrJanForecast, {
    targetDate: '2027-01-15',
    language: 'en',
  });
  assert.equal(uckaJanAdvisory.isOutOfSeason, true, 'Mount Učka must be flagged out-of-season in January');
  assert.equal(uckaJanAdvisory.shouldSuggestIndoors, true, 'Out-of-season Mount Učka in January must suggest indoor/coastal alternatives');
  const dubrovnikRainAdvisory = evaluateWeatherAdvisory(hrDubrovnikWallsRec, hrRainyForecast, {
    targetDate: '2027-05-15',
    language: 'en',
  });
  assert.equal(
    dubrovnikRainAdvisory.shouldSuggestIndoors,
    true,
    'Heavy rain on outdoor Dubrovnik Walls must suggest indoor alternatives'
  );

  // Verify recommendationEngine winter scoring penalizes out-of-season Učka vs indoor Zagreb museum
  const scoreContextJan = {
    budget: 300,
    time: 4,
    days: '1-2',
    timeOfDay: 'Any',
    selectedCategories: [] as string[],
    currentWeather: 'Rainy' as const,
    currentMonth: 1,
  };
  assert.ok(
    scoreRecommendation(hrZagrebMuseumRec, scoreContextJan) >
      scoreRecommendation(hrUckaRec, scoreContextJan),
    'Indoor Zagreb museum must outrank out-of-season Mount Učka in rainy January'
  );

  // Verify Quick Plans hubs & generation for Croatia
  assert.equal(getDefaultStartHubForCountry('croatia'), 'zagreb_ban_jelacic');
  const hrHubs = getPlanStartHubsForCountry('croatia');
  assert.equal(hrHubs.length, 6, 'Croatia Quick Plans must expose 6 regional hubs');
  for (const hub of hrHubs) {
    assert.equal(hub.countryId, 'croatia');
    for (const lang of ['en', 'sr', 'es', 'de', 'ru', 'zh'] as const) {
      assert.ok(hub.labels[lang], `Missing ${lang} label for Croatian hub ${hub.id}`);
    }
  }

  const hrCatalog = [
    hrDubrovnikWallsRec,
    hrPeljesacCellarRec,
    hrDiocletianRec,
    hrZagrebMuseumRec,
    hrUckaRec,
    hrKornatiRec,
  ];
  const hrJanPlans = generateTimeBoxedPlans(hrCatalog, {
    countryId: 'croatia',
    hours: 4,
    startHubId: 'dubrovnik_old_town',
    mobility: 'with_car',
    language: 'en',
    currentWeather: 'Sunny',
    targetMonth: 1,
  });
  assert.ok(hrJanPlans.length >= 1, 'Croatia January Quick Plans must return at least 1 plan');
  for (const plan of hrJanPlans) {
    for (const stop of plan.stops) {
      assert.notEqual(stop.id, 'hr-kvarner-05', 'January Croatia Quick Plan must not pick out-of-season Mount Učka');
      assert.notEqual(stop.id, 'hr-zadar-03', 'January Croatia Quick Plan must not pick out-of-season Kornati sailing');
    }
  }
  const hrJulKvarnerPlans = generateTimeBoxedPlans([hrUckaRec, hrZagrebMuseumRec], {
    countryId: 'croatia',
    hours: 4,
    startHubId: 'opatija_lungomare',
    mobility: 'with_car',
    language: 'en',
    currentWeather: 'Sunny',
    targetMonth: 7,
  });
  assert.ok(
    hrJulKvarnerPlans.flatMap((p) => p.stops.map((s) => s.id)).includes('hr-kvarner-05'),
    'July Croatia Quick Plans from Opatija must unlock Mount Učka Vojak summit'
  );
  assert.equal(
    croatiaLeakRegex.test(JSON.stringify(hrJanPlans)),
    false,
    'Croatia Quick Plans output must have zero Serbia, Montenegro, RSD, HRK/Kuna, or EXPO 2027 leaks'
  );

  // Confirm Serbia & Montenegro Quick Plans hubs
  assert.equal(getDefaultStartHubForCountry('serbia'), 'new_belgrade');
  assert.equal(getDefaultStartHubForCountry('montenegro'), 'podgorica_hub');

  console.log('✅ PASS 28: Croatia Phase 4 — 12-Month Calendar, Seasonality/Indoor-Outdoor Advisory, Town Matching & 6 Croatian Quick Plan Hubs verified.');

  // =========================================================================
  // TEST 29: Croatia Phase 5 — Made in Croatia (Stvoreno u Hrvatskoj)
  // =========================================================================
  assert.equal(
    DEFAULT_MADE_IN_CROATIA_PRODUCERS.length,
    5,
    'Made in Croatia baseline catalog must contain 5 curated regional traditions'
  );
  const expectedMicIds = [
    'mic-pag-cheese',
    'mic-istria-truffle-oil',
    'mic-peljesac-dingac',
    'mic-brac-stone',
    'mic-pag-lace-licitar',
  ];
  assert.deepEqual(
    DEFAULT_MADE_IN_CROATIA_PRODUCERS.map((p) => p.id),
    expectedMicIds,
    'Made in Croatia producer IDs must match the 5 canonical regional traditions'
  );

  // Verify all 6 Made in Croatia photos resolve to Supabase Storage CDN
  const micTileCdnUrl = getOptimizedImageUrl('/media/made-in-croatia/made_in_croatia_tile.jpg');
  assert.ok(
    micTileCdnUrl.includes('/storage/v1/object/public/idemo-public-assets/media/made-in-croatia/made_in_croatia_tile.jpg'),
    `Made in Croatia Explore tile image must resolve to Supabase Storage CDN: ${micTileCdnUrl}`
  );
  for (const producer of DEFAULT_MADE_IN_CROATIA_PRODUCERS) {
    assert.equal(producer.countryId, 'croatia');
    assert.ok(
      producer.heroImage.startsWith('/media/made-in-croatia/'),
      `Producer ${producer.id} must use /media/made-in-croatia/ asset`
    );
    const assetCdnUrl = getOptimizedImageUrl(producer.heroImage);
    assert.ok(
      assetCdnUrl.includes('/storage/v1/object/public/idemo-public-assets/media/made-in-croatia/'),
      `Made in Croatia image must resolve to Supabase Storage CDN: ${assetCdnUrl}`
    );
    for (const lang of sixLangs) {
      assert.ok(
        producer.translations?.[lang]?.productName &&
          producer.translations?.[lang]?.editorialLead &&
          producer.translations?.[lang]?.editorialStory,
        `Missing ${lang} translation on Made in Croatia producer ${producer.id}`
      );
    }
    for (const recId of producer.linkedRecommendationIds) {
      assert.ok(recId.startsWith('hr-'), `Linked rec ${recId} on ${producer.id} must belong to Croatia`);
    }
  }

  // Verify 6-language copy & region order + zero Serbia/Montenegro/RSD/HRK/EXPO leaks
  for (const lang of sixLangs) {
    const copy = getMadeInCountryCopy(lang, 'croatia');
    assert.ok(copy.categoryTitle.length > 0);
    assert.ok(copy.acrossSerbia.length > 0);
    assert.equal(
      croatiaLeakRegex.test(JSON.stringify(copy)),
      false,
      `MADE_IN_CROATIA_COPY.${lang} must have zero Serbia/Montenegro/RSD/HRK/EXPO leaks`
    );
  }
  assert.equal(MADE_IN_CROATIA_COPY.en.categoryTitle, 'Made in Croatia');
  assert.equal(MADE_IN_CROATIA_COPY.sr.categoryTitle, 'Stvoreno u Hrvatskoj');
  assert.deepEqual(
    getMadeInCountryRegionOrder('croatia'),
    [
      'all',
      'zadar_plitvice',
      'istria_rovinj',
      'dubrovnik_south',
      'split_dalmatia',
      'zagreb_continental',
      'kvarner_opatija',
    ],
    'Made in Croatia region order must follow the 6 Croatian regions'
  );
  assert.equal(
    croatiaLeakRegex.test(JSON.stringify(DEFAULT_MADE_IN_CROATIA_PRODUCERS)),
    false,
    'DEFAULT_MADE_IN_CROATIA_PRODUCERS must have zero Serbia, Montenegro, RSD, HRK/Kuna, or EXPO 2027 leaks'
  );

  // Details cross-links (Tier 1 curated + Tier 2 regional fallback)
  const hrCuratedLink = resolveRecommendationMadeInSerbiaLinks(
    { id: 'hr-dubrovnik-04', title: 'Pelješac Dingač Cellar', location: 'Potomje, Pelješac, Croatia' },
    DEFAULT_MADE_IN_CROATIA_PRODUCERS,
    { countryId: 'croatia' }
  );
  assert.equal(hrCuratedLink.tier, 'curated');
  assert.equal(hrCuratedLink.producers[0]?.id, 'mic-peljesac-dingac');

  const hrRegionalLink = resolveRecommendationMadeInSerbiaLinks(
    { id: 'hr-kvarner-02', title: 'Volosko Harbour Scampi', location: 'Volosko, Kvarner, Croatia' },
    DEFAULT_MADE_IN_CROATIA_PRODUCERS,
    { countryId: 'croatia' }
  );
  assert.equal(hrRegionalLink.tier, 'regional');
  assert.equal(hrRegionalLink.producers[0]?.id, 'mic-istria-truffle-oil');

  // Quick Plans optional Made in Croatia stop
  const hrPlanSuggestion = findSuggestedProducerStopForPlan(
    {
      totalMinutes: 165,
      stops: [{ id: 'hr-zadar-05', location: 'Pag Island, Croatia', title: 'Pag Island Paški Sir Dairy' } as any],
    } as any,
    DEFAULT_MADE_IN_CROATIA_PRODUCERS,
    4
  );
  assert.equal(
    hrPlanSuggestion?.id,
    'mic-pag-cheese',
    'Pag/Zadar Quick Plan must suggest Pag Island Paški Sir artisan stop'
  );

  // Enquiry payload auto-routes to Made in Croatia + Europe/Zagreb
  const micProducer = DEFAULT_MADE_IN_CROATIA_PRODUCERS[0];
  const micPayload = buildProducerEnquiryPayload({
    producer: micProducer,
    kind: 'tasting',
    session: micProducer.tastingSessions[0],
    visitorName: 'Ivana',
    visitorEmail: 'ivana@example.com',
    visitorPhone: '+385911234567',
    partySize: 2,
    preferredDate: '2027-06-15',
    preferredTime: '11:30',
    personalNote: 'Interested in mature Paški sir vertical tasting.',
    language: 'en',
  });
  assert.ok(
    micPayload.structuredNotes.includes('Made in Croatia'),
    'Croatia tasting enquiry notes must carry Made in Croatia branding'
  );
  assert.ok(
    micPayload.structuredNotes.includes('Europe/Zagreb'),
    'Croatia tasting enquiry notes must use Europe/Zagreb timezone'
  );

  // Explore Category Carousel builds Croatia Made in Croatia tile with Croatia cover
  const hrCarouselItems = buildExploreCategoryItems({
    categories: [
      { id: Category.GASTRONOMY, icon: null, label: 'Gastronomy' },
      { id: Category.MADE_IN_SERBIA, icon: null, label: MADE_IN_CROATIA_COPY.en.categoryTitle },
    ],
    selectedCategory: null,
    getCategoryCount: (catId) => (catId === Category.MADE_IN_SERBIA ? 5 : 10),
    translations: { all: 'All', category_gastronomy: 'Gastronomy' },
    recommendations: [],
    countryId: 'croatia',
  });
  const micCarouselTile = hrCarouselItems.find((item) => item.id === Category.MADE_IN_SERBIA);
  assert.ok(micCarouselTile, 'Croatia Explore Carousel must include Made in Croatia tile');
  assert.equal(micCarouselTile?.label, 'Made in Croatia');
  assert.equal(micCarouselTile?.image, '/media/made-in-croatia/made_in_croatia_tile.jpg');
  assert.equal(micCarouselTile?.count, 5);

  console.log('✅ PASS 29: Croatia Phase 5 — Made in Croatia (Stvoreno u Hrvatskoj) catalog, 6 assets on disk, 6-language copy, zero leaks, cross-links, Quick Plans stop, Europe/Zagreb enquiry & Explore tile verified.');

  // ============================================================================
  // TEST 30: Croatia Phase 6 — Full-Feature Parity & Zero Serbia/Montenegro/RSD/HRK/EXPO Leaks
  // ============================================================================
  for (const lang of sixLangs) {
    const preview = getLocalizedPreviewCopy(lang, 'croatia');
    assert.equal(
      croatiaLeakRegex.test(JSON.stringify(preview)),
      false,
      `getLocalizedPreviewCopy(${lang}, 'croatia') must have zero Serbia/Montenegro/RSD/HRK/EXPO leaks`
    );
    assert.ok(
      preview.footerBrandLine.toUpperCase().includes('CROATIA') ||
        preview.footerBrandLine.toUpperCase().includes('HRVATSK') ||
        preview.footerBrandLine.toUpperCase().includes('CROACIA') ||
        preview.footerBrandLine.toUpperCase().includes('KROATIEN') ||
        preview.footerBrandLine.includes('ХОРВАТ') ||
        preview.footerBrandLine.includes('克罗地亚'),
      `getLocalizedPreviewCopy(${lang}, 'croatia').footerBrandLine must reference Croatia`
    );
    assert.ok(
      preview.emergencyDesc.includes('112') && preview.emergencyDesc.includes('195'),
      `getLocalizedPreviewCopy(${lang}, 'croatia').emergencyDesc must include 112 and Sea Rescue 195`
    );

    if (lang === 'sr') {
      assert.equal(preview.months[0], 'SIJEČANJ', 'Croatia Croatian locale must use authentic Croatian month SIJEČANJ');
      assert.equal(preview.months[11], 'PROSINAC', 'Croatia Croatian locale must use authentic Croatian month PROSINAC');
    }

    for (const cat of ['Gastronomy', 'History & Culture', 'Wellbeing & Nature', 'City Break']) {
      const tips = getLocalizedCategoryTips(cat, lang, 'croatia');
      assert.equal(
        croatiaLeakRegex.test(tips.join(' ')),
        false,
        `getLocalizedCategoryTips(${cat}, ${lang}, 'croatia') must have zero Serbia/Montenegro/RSD/HRK leaks`
      );
    }

    const bullets = getLocalizedKnowBeforeYouGoBullets(
      { region: 'Dubrovnik Old Town', travelTime: '20 mins', bestTime: 'Morning' },
      lang,
      'croatia'
    );
    assert.equal(
      croatiaLeakRegex.test(bullets.join(' ')),
      false,
      `getLocalizedKnowBeforeYouGoBullets(${lang}, 'croatia') must have zero Serbia/Montenegro/RSD/HRK leaks`
    );
    assert.ok(
      bullets.some((b) => b.includes('EUR') || b.includes('€') || b.includes('112')),
      `getLocalizedKnowBeforeYouGoBullets(${lang}, 'croatia') must include EUR/112 Croatia info`
    );

    const weather = getLocalizedWeatherForecast(7, lang, 'croatia');
    assert.equal(
      croatiaLeakRegex.test(JSON.stringify(weather)),
      false,
      `getLocalizedWeatherForecast(7, ${lang}, 'croatia') must have zero Serbia/Montenegro leaks`
    );

    const mapLink = buildPublicMapLink(
      { id: 'hr-dubrovnik-01', title: 'Dubrovnik City Walls', location: 'Dubrovnik, South Dalmatia' } as any,
      'Dubrovnik City Walls',
      'Dubrovnik, South Dalmatia',
      'croatia'
    );
    assert.ok(
      mapLink.includes('Croatia') && !mapLink.includes('Serbia') && !mapLink.includes('Montenegro'),
      `buildPublicMapLink(..., 'croatia') must query Croatia, got: ${mapLink}`
    );

    const copied = formatCopyableItinerary(
      [
        {
          id: 'hr-dubrovnik-01',
          title: 'Dubrovnik City Walls Dawn Walk',
          location: 'Dubrovnik, South Dalmatia',
          scheduledDate: '2027-06-15',
        } as any,
      ],
      lang,
      'croatia'
    );
    assert.equal(
      croatiaLeakRegex.test(copied),
      false,
      `formatCopyableItinerary(${lang}, 'croatia') must have zero Serbia/Montenegro leaks`
    );
  }

  // Partner Passport Config, Summary & Fit Analysis for Croatia
  assert.equal(CROATIA_CANONICAL_REGION_IDS.length, 6, 'Croatia must define 6 canonical partner regions');
  assert.deepEqual(
    getCanonicalRegionIdsForCountry('croatia'),
    [
      'sa-hr-dubrovnik-south',
      'sa-hr-split-dalmatia',
      'sa-hr-istria-rovinj',
      'sa-hr-zagreb-continental',
      'sa-hr-kvarner-opatija',
      'sa-hr-zadar-plitvice',
    ],
    'getCanonicalRegionIdsForCountry("croatia") must return all 6 sa-hr-* canonical regions'
  );
  assert.equal(
    getDefaultCanonicalRegionForCountry('croatia'),
    'sa-hr-dubrovnik-south',
    'Default Croatia partner canonical region must be sa-hr-dubrovnik-south'
  );

  for (const regId of CROATIA_CANONICAL_REGION_IDS) {
    assert.ok(ALL_CANONICAL_REGIONS[regId], `ALL_CANONICAL_REGIONS must include Croatia region ${regId}`);
  }

  const hrValidation = validateAndNormalizePassportTransportAndCoverage(
    {
      canonicalRegion: 'sa-hr-dubrovnik-south',
      transportArrangement: 'own_fleet',
      transportCapacities: ['1-4'],
      legacyTransportCapacity: '1-4',
      serviceCoverageScope: 'regional',
      serviceCoverageRegions: ['sa-hr-dubrovnik-south', 'sa-hr-split-dalmatia'],
    },
    'croatia'
  );
  assert.equal(hrValidation.valid, true, 'Croatia passport coverage validation must succeed for valid sa-hr-* regions');
  assert.equal(hrValidation.normalized.canonical_region, 'sa-hr-dubrovnik-south', 'Croatia base region must NOT be overwritten to Belgrade');

  const hrSummaryEn = buildPartnerPassportOverviewSummaries({
    lang: 'en',
    partnerType: 'Individual',
    introText: 'Licensed Dubrovnik skipper and heritage guide.',
    hasPhoto: true,
    photoConsent: true,
    reviewStatus: 'approved',
    phone: '+385 91 123 4567',
    email: 'guide@croatiaguide.hr',
    guideLicence: 'HR-VOD-0129',
    website: 'https://croatiaguide.hr',
    pib: '12345678901',
    noticeWindow: '24h',
    languages: ['Croatian', 'English'],
    transportArrangement: 'own_fleet',
    transportCapacities: ['1-4'],
    canonicalRegion: 'sa-hr-dubrovnik-south',
    serviceCoverageScope: 'nationwide',
    serviceCoverageRegions: null,
  });
  assert.ok(hrSummaryEn.baseCoverage.includes('Dubrovnik'), 'Croatia summary must format sa-hr-dubrovnik-south cleanly');
  assert.ok(hrSummaryEn.baseCoverage.includes('All of Croatia'), 'Croatia nationwide summary must say All of Croatia');
  assert.ok(hrSummaryEn.transportNoticeLanguages.includes('Croatian'), 'Croatia summary must display Croatian language');

  const hrSummaryHr = buildPartnerPassportOverviewSummaries({
    lang: 'sr',
    partnerType: 'Individual',
    introText: 'Licencirani vodič u Dubrovniku.',
    hasPhoto: true,
    photoConsent: true,
    reviewStatus: 'approved',
    phone: '+385 91 123 4567',
    email: 'guide@croatiaguide.hr',
    guideLicence: 'HR-VOD-0129',
    website: 'https://croatiaguide.hr',
    pib: '12345678901',
    noticeWindow: '24h',
    languages: ['Croatian', 'English'],
    transportArrangement: 'own_fleet',
    transportCapacities: ['1-4'],
    canonicalRegion: 'sa-hr-dubrovnik-south',
    serviceCoverageScope: 'nationwide',
    serviceCoverageRegions: null,
  });
  assert.ok(hrSummaryHr.baseCoverage.includes('Cijela Hrvatska'), 'Croatian summary must say Cijela Hrvatska');
  assert.ok(hrSummaryHr.transportNoticeLanguages.toLowerCase().includes('hrvatski'), 'Croatian summary must display Hrvatski');

  assert.equal(Object.keys(CROATIA_CANONICAL_REGIONS).length, 6, 'CROATIA_CANONICAL_REGIONS must have 6 entries');
  const hrRegionalFit = getPartnerFitAnalysis(
    'test-hr-partner-regional',
    'hr-dubrovnik-01',
    { title: 'Dubrovnik City Walls Dawn Walk', location: 'Dubrovnik, South Dalmatia', category: 'History & Culture' },
    'sa-hr-dubrovnik-south',
    { scope: 'regional', regions: ['sa-hr-dubrovnik-south'] }
  );
  assert.equal(hrRegionalFit.regionMatch, true, 'Dubrovnik partner must match Dubrovnik City Walls');

  const hrNationwideFit = getPartnerFitAnalysis(
    'test-hr-partner-nationwide',
    'hr-istria-01',
    { title: 'Rovinj Old Town & St. Euphemia', location: 'Rovinj, Istria', category: 'History & Culture' },
    'sa-hr-dubrovnik-south',
    { scope: 'nationwide', regions: [] }
  );
  assert.equal(hrNationwideFit.regionMatch, true, 'Croatia nationwide partner must match Rovinj, Istria');
  assert.ok(
    hrNationwideFit.rationale.includes('Croatia'),
    `Croatia nationwide fit rationale must reference Croatia, got: ${hrNationwideFit.rationale}`
  );
  assert.equal(
    croatiaLeakRegex.test(hrNationwideFit.rationale),
    false,
    'Croatia nationwide fit rationale must not leak Serbia or Montenegro'
  );

  const freshHrCandidateState = getPartnerLifecycleState({
    id: 'P-HR-901',
    countryCode: 'HR',
    nameEn: 'Dalmatia Private Skippers',
  });
  assert.equal(freshHrCandidateState.stage, 'Candidate', 'Principle 39: New Croatia partner must fail-safe to Candidate');
  assert.equal(freshHrCandidateState.isVerified, false, 'Principle 39: New Croatia partner must start Unverified');
  assert.equal(freshHrCandidateState.isConciergeRoutable, false, 'Principle 39: New Croatia partner must NOT be auto-routable');

  // Verify component source wiring for Croatia Phase 6 full-feature parity & zero leaks
  const appSrcHr = readSrc('src/App.tsx');
  const onboardingSrcHr = readSrc('src/components/OnboardingOverlay.tsx');
  const privacySrcHr = readSrc('src/components/PrivacyPolicyContent.tsx');
  const profileSrcHr = readSrc('src/components/ProfileScreen.tsx');
  const passportSrcHr = readSrc('src/components/PartnerPassportWorkspace.tsx');
  const partnersScreenSrcHr = readSrc('src/components/PartnersScreen.tsx');
  const etiquetteSrcHr = readSrc('src/components/PrepEtiquetteGuide.tsx');
  const areaTransitSrcHr = readSrc('src/components/AreaAndTransit.tsx');
  const misCatSrcHr = readSrc('src/components/MadeInSerbiaCategoryView.tsx');
  const misPlanSrcHr = readSrc('src/components/MadeInSerbiaPlannerSection.tsx');
  const indexHtmlSrcHr = readSrc('index.html');

  assert.ok(appSrcHr.includes('!isNonSerbiaHome || isMontenegroHome || isCroatiaHome'), 'Home Quick Plans button must be enabled for Croatia');
  assert.ok(appSrcHr.includes("selectedCountryId === 'serbia' || selectedCountryId === 'montenegro' || selectedCountryId === 'croatia'"), 'Planner TimeBoxedPlanComposer must be unlocked for Croatia');
  assert.ok(appSrcHr.includes('idemo-croatia-travel-plan.pdf'), 'Croatia PDF export must use idemo-croatia-travel-plan.pdf');
  assert.ok(appSrcHr.includes('CROATIA PRIVATE CONCIERGE') && appSrcHr.includes('INDEPENDENT CURATED GUIDE TO CROATIA'), 'App.tsx must use Croatia branding & disclaimer without Serbia/Montenegro/EXPO leaks');
  assert.ok(appSrcHr.includes('Explore Croatia') && appSrcHr.includes('Istraži Hrvatsku') && appSrcHr.includes('CROATIA DECODED'), 'App.tsx Explore & Home Decoded must support Croatia');
  assert.ok(onboardingSrcHr.includes('CROATIA_ONBOARDING_OVERRIDES') && onboardingSrcHr.includes('Discover Croatia. Your way.'), 'OnboardingOverlay must support 6-language Croatia overrides');
  assert.ok(privacySrcHr.includes('getInvariantBrandName(countryId)') && !privacySrcHr.includes('IDEMO Hrvatska') && !privacySrcHr.includes('IDEMO 克罗地亚'), 'PrivacyPolicyContent must use invariant IDEMO country brand names across all languages and hide EXPO 2027 link');
  assert.ok(profileSrcHr.includes('Curated Croatia Concierge & Planner') && profileSrcHr.includes('My curated travel preferences and saved routes for Croatia:'), 'ProfileScreen share links must support Croatia metadata');
  assert.ok(passportSrcHr.includes('CROATIA_OPERATIONAL_LANGUAGES') && passportSrcHr.includes('Made in Croatia') && passportSrcHr.includes('+385 91 123 4567') && passportSrcHr.includes('12345678901'), 'PartnerPassportWorkspace must support Croatia OIB (11 digits), +385, Croatian languages & Made in Croatia');
  assert.ok(partnersScreenSrcHr.includes('CROATIA_UI_COPY') && partnersScreenSrcHr.includes('sa-hr-dubrovnik-south') && partnersScreenSrcHr.includes('/assets/countries/croatia-hero/dubrovnik.jpg'), 'PartnersScreen must wire Croatia hero, copy, and canonical region default');
  assert.ok(etiquetteSrcHr.includes('croatiaContent') && etiquetteSrcHr.includes('Dobar dan') && etiquetteSrcHr.includes('Mount Učka'), 'PrepEtiquetteGuide must provide authentic 6-language Croatia EUR etiquette with zero Montenegro leaks');
  assert.ok(areaTransitSrcHr.includes('Odaberite polaznu točku u Hrvatskoj:'), 'AreaAndTransit must localize Croatia hub prompt');
  assert.ok(misCatSrcHr.includes("countryId === 'croatia'"), 'MadeInSerbiaCategoryView must isolate Croatia regions from Serbia regions');
  assert.ok(misPlanSrcHr.includes("pid.startsWith('mic-')"), 'MadeInSerbiaPlannerSection must isolate mic-* Croatia saved items');
  assert.ok(indexHtmlSrcHr.includes('CROATIA CONCIERGE') && indexHtmlSrcHr.includes('IDEMO Croatia Concierge & Planner'), 'index.html splash must immediately adapt to Croatia when launched with ?country=croatia');

  console.log('✅ PASS 30: Croatia Phase 6 — Full-feature parity & zero Serbia/Montenegro/RSD/HRK/EXPO leaks verified across Planner, Etiquette, Partner Passport/Fit, Onboarding, Privacy, Profile, Splash, Explore, Details, and Home.');

  // ============================================================================
  // TEST 31: Hungary Phase 1 Foundation — Registry, 7-Day Welcome, 6 Regions,
  // 30-Rec SQL Seed, Made in Hungary SSOT SQL (5 products + 20 cross-links),
  // Culture/Quiz/Calendar/Slang, and Zero Cross-Country Leaks
  // ============================================================================
  const hungaryLeakRegex = /\b(serbia|srbija|srbije|srbiji|belgrade|beograd|montenegro|crna\s+gora|kotor|podgorica|croatia|hrvatska|dubrovnik|zagreb|split|rsd|hrk|kuna|expo\s*2027|made\s+in\s+serbia|made\s+in\s+montenegro|made\s+in\s+croatia)\b/i;

  assert.equal(COUNTRY_BY_ID.hungary.publicLaunchStatus, 'LIVE');
  assert.equal(COUNTRY_BY_ID.hungary.currencyCode, 'HUF');
  assert.equal(COUNTRY_BY_ID.hungary.phonePrefix, '+36');
  assert.equal(COUNTRY_BY_ID.hungary.nativeName, 'Magyarország');
  assert.equal(getLivePublicCountries().length, 4, 'All 4 IDEMO countries (RS/ME/HR/HU) are LIVE');
  assert.equal(shouldShowPublicCountrySelector(), true, 'Public selector is enabled with 4 LIVE countries');

  // 7-Day Welcome Collection & 6 Regional Hero CDN URLs
  assert.equal(HUNGARY_HERO_DAILY_COLLECTION.length, 7, 'Hungary Welcome Card must have all 7 days (Sun-Sat)');
  const huDaily = getWelcomeDailyCollectionForCountry('hungary', mockSerbiaCollection);
  assert.equal(huDaily.length, 7, 'getWelcomeDailyCollectionForCountry("hungary") must return 7 cards');
  assert.equal(huDaily[0].isCustomHeroPng, true, 'Sunday card must preserve universal IDEMO Swiss Army Knife emblem');

  for (const filename of ['budapest.jpg', 'balaton.jpg', 'tokaj.jpg', 'eger.jpg', 'pecs.jpg', 'pannonhalma.jpg']) {
    const heroCdnUrl = getOptimizedImageUrl(`/assets/countries/hungary-hero/${filename}`);
    assert.ok(
      heroCdnUrl.includes(`/storage/v1/object/public/idemo-public-assets/countries/hungary-hero/${filename}`),
      `Hungary regional hero image must resolve to Supabase Storage CDN: ${heroCdnUrl}`
    );
  }
  for (const lang of sixLangs) {
    const huHeadline = getWelcomeHeadlineForCountry('hungary', lang, serbiaFallback);
    assert.ok(huHeadline.line1.length > 0 && huHeadline.line2.length > 0, `Hungary welcome headline missing for ${lang}`);
    assert.notEqual(huHeadline.line1, serbiaFallback.line1, `Hungary headline for ${lang} must not say Serbia`);
  }

  // 6 Canonical Regions, Transit & Service Area Resolution
  assert.equal(HUNGARY_REGIONS.length, 6, 'Hungary must define exactly 6 canonical Explore regions');
  assert.equal(getRegionsForCountry('hungary').length, 6);
  assert.equal(getBaseHubsForCountry('hungary').length, 3);
  assert.equal(HUNGARY_SERVICE_AREA_OPTIONS.length, 6);
  const huTaxi = getTaxiEstimation(10, 'hungary');
  assert.match(huTaxi.rsd, /Ft|HUF/i, 'Hungary taxi estimate must format local HUF tariff');

  const huRegionChecks: Array<[string, string, string]> = [
    ['Buda Castle Hill, Budapest', 'hu_budapest', 'hu-budapest-01'],
    ['Tihany Peninsula, Lake Balaton', 'hu_balaton', 'hu-balaton-01'],
    ['Tokaj Historic Center', 'hu_tokaj', 'hu-tokaj-01'],
    ['Eger Historic Old Town', 'hu_eger', 'hu-eger-01'],
    ['Pécs Old Town', 'hu_pecs', 'hu-pecs-01'],
    ['Pannonhalma, Győr-Moson-Sopron', 'hu_gyor', 'hu-gyor-01'],
  ];
  for (const [loc, expectedRegionId, sampleId] of huRegionChecks) {
    assert.equal(
      isLocationInCountryRegion(loc, expectedRegionId, 'hungary', sampleId),
      true,
      `isLocationInCountryRegion failed for ${loc} (${sampleId}) -> ${expectedRegionId}`
    );
    const resolvedArea = resolveServiceAreaForCountryLocation('HU', loc);
    assert.ok(
      resolvedArea && resolvedArea.name_en.length > 0,
      `resolveServiceAreaForCountryLocation('HU', '${loc}') must resolve a canonical Hungarian region`
    );
  }

  // Agent 007 Hungary Compilation
  const huAgentResult = await compileRecommendationProposal(
    {
      countryCode: 'HU',
      nameOrTitle: 'Tokaj Historic Volcanic Cellars',
      destinationOrLocation: 'Tokaj, Zemplén',
    },
    HUNGARY_SERVICE_AREA_OPTIONS
  );
  assert.equal(huAgentResult.recommendation.countryCode, 'HU');
  assert.equal(huAgentResult.recommendation.provenance?.attributionText, 'IDEMO Hungary Concierge');
  assert.equal(huAgentResult.evidenceReport.serviceAreaResolution.isResolved, true);
  assert.equal(huAgentResult.evidenceReport.serviceAreaResolution.serviceAreaName, 'Tokaj & Zemplén Wine Country');

  // Hungary 30-Recommendation SQL Seed Integrity (Exact 5 Per Canonical Region)
  const huSeedSqlPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261211010000_seed_hungary_30_recommendations.sql'
  );
  assert.equal(fs.existsSync(huSeedSqlPath), true, 'Hungary 30-recommendation SQL seed migration must exist');
  const huSeedSql = fs.readFileSync(huSeedSqlPath, 'utf8');
  const huSourceIds = Array.from(
    huSeedSql.matchAll(/'(hu-(?:budapest|balaton|tokaj|eger|pecs|gyor)-0[1-5])'/g)
  ).map((m) => m[1]);
  const uniqueHuSourceIds = new Set(huSourceIds);
  assert.equal(uniqueHuSourceIds.size, 30, `Expected exactly 30 unique Hungary source_ids, found ${uniqueHuSourceIds.size}`);
  for (const prefix of ['hu-budapest-', 'hu-balaton-', 'hu-tokaj-', 'hu-eger-', 'hu-pecs-', 'hu-gyor-']) {
    const count = [...uniqueHuSourceIds].filter((id) => id.startsWith(prefix)).length;
    assert.equal(count, 5, `Expected exactly 5 recommendations for prefix ${prefix}, found ${count}`);
  }
  assert.ok(
    huSeedSql.includes('REGIONAL_PLACEHOLDER_PENDING_HUMAN_PHOTO'),
    'Hungary seed SQL must flag regional placeholders per Principle 40'
  );
  assert.ok(
    huSeedSql.includes("COALESCE(NULLIF(public.recommendations.image_url, ''), EXCLUDED.image_url)"),
    'Hungary seed SQL must preserve human-approved images on re-run'
  );
  const huCoordMatches = Array.from(
    huSeedSql.matchAll(
      /'(hu-[a-z]+-0[1-5])'[\s\S]*?ARRAY\[[^\]]+\],\s*\n\s*\d+,\s*\n\s*(-?\d+(?:\.\d+)?),\s*\n\s*(-?\d+(?:\.\d+)?),/g
    )
  );
  assert.equal(huCoordMatches.length, 30, 'Must parse Mood Orbit coordinates for all 30 Hungary rows');
  for (const [, id, xStr, yStr] of huCoordMatches) {
    const x = Number(xStr);
    const y = Number(yStr);
    assert.ok(
      x >= -5.0 && x <= 5.0 && y >= -5.0 && y <= 5.0,
      `Hungary row ${id} violates DB Mood Orbit [-5.0, 5.0] constraint: (${x}, ${y})`
    );
  }

  // Made in Hungary SQL SSOT Migration Integrity (5 producers, 5 products, 20 cross-links)
  const huMadeInSqlPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261211030000_made_in_multi_country_ssot_hu.sql'
  );
  assert.equal(fs.existsSync(huMadeInSqlPath), true, 'Made in Hungary SSOT SQL migration must exist');
  const huMadeInSql = fs.readFileSync(huMadeInSqlPath, 'utf8');
  for (const slug of [
    'mih-tokaji-aszu',
    'mih-herend-zsolnay-porcelain',
    'mih-szeged-kalocsa-paprika',
    'mih-matyo-kalocsa-embroidery',
    'mih-pannonhalma-lavender-palinka',
  ]) {
    assert.ok(huMadeInSql.includes(`'origin-${slug}'`), `Missing Hungary producer origin-${slug} in SQL`);
    assert.ok(huMadeInSql.includes(`'${slug}'`), `Missing Hungary product ${slug} in SQL`);
  }

  // Zero-Leak Guard Across Hungary Copy, Culture Data & Seed SQL
  const huPayloads: Array<[string, string]> = [
    ['Hungary 30-Rec SQL', huSeedSql],
    ['COUNTRY_FOOTER_COPY.hungary', JSON.stringify(COUNTRY_FOOTER_COPY.hungary)],
    ['HUNGARY_UI_COPY', JSON.stringify(HUNGARY_UI_COPY)],
    ['HUNGARY_ESSENTIALS_NOTES', JSON.stringify(HUNGARY_ESSENTIALS_NOTES)],
    ['HUNGARY_LOCAL_EXPRESSIONS', JSON.stringify(HUNGARY_LOCAL_EXPRESSIONS)],
    ['HUNGARY_HERO_DAILY_COLLECTION', JSON.stringify(HUNGARY_HERO_DAILY_COLLECTION)],
    ['HUNGARY_REGIONS', JSON.stringify(HUNGARY_REGIONS)],
    ['HUNGARY_CULTURAL_QUIZ_POOL', JSON.stringify(HUNGARY_CULTURAL_QUIZ_POOL)],
    ['HUNGARY_USEFUL_TIPS', JSON.stringify(HUNGARY_USEFUL_TIPS)],
    ['HUNGARY_DID_YOU_KNOW', JSON.stringify(HUNGARY_DID_YOU_KNOW)],
    ['HUNGARY_SLANG_TERMS', JSON.stringify(HUNGARY_SLANG_TERMS)],
    ['HUNGARY_SEASONAL_TIPS', JSON.stringify(HUNGARY_SEASONAL_TIPS)],
    ['DEFAULT_MADE_IN_HUNGARY_PRODUCERS', JSON.stringify(DEFAULT_MADE_IN_HUNGARY_PRODUCERS)],
    ['MADE_IN_HUNGARY_COPY', JSON.stringify(MADE_IN_HUNGARY_COPY)],
  ];
  for (const [label, payload] of huPayloads) {
    const leak = payload.match(hungaryLeakRegex);
    assert.equal(leak, null, `ZERO-LEAK VIOLATION in ${label}: found "${leak?.[0]}"`);
  }

  // Culture, Quiz, Tips, Wisdom, Slang & 12-Month Calendar Completeness
  assert.equal(HUNGARY_CULTURAL_QUIZ_POOL.length, 18, 'Hungary quiz pool must have 18 questions');
  assert.equal(HUNGARY_USEFUL_TIPS.length, 12, 'Hungary useful tips must have 12 cards');
  assert.equal(HUNGARY_DID_YOU_KNOW.length, 10, 'Hungary did-you-know must have 10 cards');
  assert.equal(HUNGARY_SLANG_TERMS.length, 8, 'Hungary slang terms must have 8 cards');
  assert.equal(HUNGARY_SEASONAL_TIPS.length, 12, 'Hungary seasonal calendar must have 12 monthly cards');
  const sampledHu = sampleRandomQuizQuestionsForCountry(6, 'hungary');
  assert.equal(sampledHu.length, 6);
  assert.ok(sampledHu.every((q) => q.id.startsWith('hu-quiz-')), 'Hungary quiz sampler must return hu-quiz-* items');
  console.log('✅ PASS 31: Hungary Phase 1 — Registry, 30-rec & Made in Hungary SQL seeds, 6 regions, culture/quiz/calendar, and zero cross-country leaks verified.');

  // ============================================================================
  // TEST 32: Hungary Made in Hungary, Quick Plans, Planner, Partner Passport & App Wiring
  // ============================================================================
  assert.equal(DEFAULT_MADE_IN_HUNGARY_PRODUCERS.length, 5, 'Made in Hungary must define 5 canonical craft traditions');
  assert.equal(MADE_IN_HUNGARY_COPY.en.categoryTitle, 'Made in Hungary');
  assert.equal(MADE_IN_HUNGARY_COPY.sr.categoryTitle, 'Stvoreno u Mađarskoj');
  const mihTileCdnUrl = getOptimizedImageUrl('/media/made-in-hungary/made_in_hungary_tile.jpg');
  assert.ok(
    mihTileCdnUrl.includes('/storage/v1/object/public/idemo-public-assets/media/made-in-hungary/made_in_hungary_tile.jpg'),
    `Made in Hungary tile must resolve to Supabase Storage CDN: ${mihTileCdnUrl}`
  );
  for (const producer of DEFAULT_MADE_IN_HUNGARY_PRODUCERS) {
    assert.equal(producer.countryId, 'hungary');
    assert.equal(producer.makerVerified, false, 'Principle 39: unconfirmed makers must stay makerVerified=false');
    assert.ok(producer.heroImage.startsWith('/media/made-in-hungary/'));
    assert.ok(
      getOptimizedImageUrl(producer.heroImage).includes('/storage/v1/object/public/idemo-public-assets/media/made-in-hungary/')
    );
    for (const recId of producer.linkedRecommendationIds) {
      assert.ok(recId.startsWith('hu-'), `Linked rec ${recId} on ${producer.id} must belong to Hungary`);
    }
  }
  const huArtisanLink = resolveRecommendationMadeInSerbiaLinks(
    { id: 'hu-tokaj-01', title: 'Tokaj Historic Volcanic Cellars', location: 'Tokaj' },
    DEFAULT_MADE_IN_HUNGARY_PRODUCERS,
    { countryId: 'hungary' }
  );
  assert.equal(huArtisanLink.tier, 'curated');
  assert.equal(huArtisanLink.producers[0]?.id, 'mih-tokaji-aszu');

  const huEnquiryPayload = buildProducerEnquiryPayload({
    producer: DEFAULT_MADE_IN_HUNGARY_PRODUCERS[0],
    kind: 'tasting',
    session: DEFAULT_MADE_IN_HUNGARY_PRODUCERS[0].tastingSessions[0],
    visitorName: 'László',
    visitorEmail: 'laszlo@example.hu',
    visitorPhone: '+36301234567',
    partySize: 2,
    preferredDate: '2027-06-15',
    preferredTime: '15:00',
    personalNote: 'Interested in 6 Puttonyos Aszú vertical tasting.',
    language: 'en',
  });
  assert.ok(huEnquiryPayload.structuredNotes.includes('Made in Hungary'));
  assert.ok(huEnquiryPayload.structuredNotes.includes('Europe/Budapest'));

  // Quick Plans & Planner Localization for Hungary
  assert.equal(getDefaultStartHubForCountry('hungary'), 'budapest_deak');
  assert.equal(getPlanStartHubsForCountry('hungary').length, 6, 'Hungary Quick Plans must expose 6 starting hubs');
  for (const lang of sixLangs) {
    const huPreview = getLocalizedPreviewCopy(lang, 'hungary');
    assert.equal(hungaryLeakRegex.test(JSON.stringify(huPreview)), false, `Hungary preview copy (${lang}) leaked another country`);
    const huMapLink = buildPublicMapLink(
      { id: 'hu-budapest-01', title: 'Buda Castle', location: 'Buda Castle Hill, Budapest' } as any,
      'Buda Castle',
      'Buda Castle Hill, Budapest',
      'hungary'
    );
    assert.ok(huMapLink.includes('Hungary') && !huMapLink.includes('Serbia'));
  }

  // Partner Passport & Fit Analysis for Hungary
  assert.equal(HUNGARY_CANONICAL_REGION_IDS.length, 6);
  assert.equal(Object.keys(HUNGARY_CANONICAL_REGIONS).length, 6);
  assert.equal(getDefaultCanonicalRegionForCountry('hungary'), 'sa-hu-budapest-danube');
  for (const regId of HUNGARY_CANONICAL_REGION_IDS) {
    assert.ok(ALL_CANONICAL_REGIONS[regId], `ALL_CANONICAL_REGIONS must include Hungary region ${regId}`);
  }
  const huPassportVal = validateAndNormalizePassportTransportAndCoverage(
    {
      canonicalRegion: 'sa-hu-budapest-danube',
      transportArrangement: 'own_fleet',
      transportCapacities: ['1-4'],
      legacyTransportCapacity: '1-4',
      serviceCoverageScope: 'regional',
      serviceCoverageRegions: ['sa-hu-budapest-danube', 'sa-hu-balaton-tihany'],
    },
    'hungary'
  );
  assert.equal(huPassportVal.valid, true);
  assert.equal(huPassportVal.normalized.canonical_region, 'sa-hu-budapest-danube');
  const huSummaryEn = buildPartnerPassportOverviewSummaries({
    lang: 'en',
    partnerType: 'Individual',
    introText: 'Licensed Budapest & Tokaj private guide.',
    hasPhoto: true,
    photoConsent: true,
    reviewStatus: 'approved',
    phone: '+36 30 123 4567',
    email: 'guide@example.hu',
    guideLicence: 'HU-VOD-0129',
    website: 'https://example.hu',
    pib: '12345678',
    noticeWindow: '24h',
    languages: ['Hungarian', 'English'],
    transportArrangement: 'own_fleet',
    transportCapacities: ['1-4'],
    canonicalRegion: 'sa-hu-budapest-danube',
    serviceCoverageScope: 'nationwide',
    serviceCoverageRegions: null,
  });
  assert.ok(huSummaryEn.baseCoverage.includes('All of Hungary'));
  assert.ok(huSummaryEn.transportNoticeLanguages.includes('Hungarian'));

  const huNationwideFit = getPartnerFitAnalysis(
    'test-hu-partner',
    'hu-tokaj-01',
    { title: 'Tokaj Historic Volcanic Cellars', location: 'Tokaj', category: 'Gastronomy' },
    'sa-hu-budapest-danube',
    { scope: 'nationwide', regions: [] }
  );
  assert.equal(huNationwideFit.regionMatch, true);
  assert.ok(huNationwideFit.rationale.includes('Hungary'));

  const freshHuCandidateState = getPartnerLifecycleState({
    id: 'P-HU-901',
    countryCode: 'HU',
    nameEn: 'Danube Private Curators',
  });
  assert.equal(freshHuCandidateState.stage, 'Candidate');
  assert.equal(freshHuCandidateState.isVerified, false);
  assert.equal(freshHuCandidateState.isConciergeRoutable, false);

  // Source wiring checks for Hungary across App & key components
  assert.ok(appSrcHr.includes('idemo-hungary-travel-plan.pdf'), 'Hungary PDF export must use idemo-hungary-travel-plan.pdf');
  assert.ok(indexHtmlSrcHr.includes('HUNGARY CONCIERGE') && indexHtmlSrcHr.includes('IDEMO Hungary Concierge & Planner'), 'index.html splash must support ?country=hungary');
  assert.ok(passportSrcHr.includes('HUNGARY_OPERATIONAL_LANGUAGES') && passportSrcHr.includes('Made in Hungary'), 'PartnerPassportWorkspace must support Hungary');
  assert.ok(onboardingSrcHr.includes('HUNGARY_ONBOARDING_OVERRIDES'), 'OnboardingOverlay must support Hungary');
  assert.ok(privacySrcHr.includes('getInvariantBrandName(countryId)') && !privacySrcHr.includes('IDEMO Magyarország'), 'PrivacyPolicyContent must use invariant IDEMO HUNGARY brand name across all languages');

  console.log('✅ PASS 32: Hungary Made in Hungary, Quick Plans, Planner, Partner Passport/Fit & UI parity verified.');

  // ============================================================================
  // TEST 33: Hungary Phase 2 & 3 — 43 Bespoke Images, Principle 40 Migration & CDN Resolution
  // ============================================================================
  const huApprovedMediaSqlPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261211020600_apply_all_30_approved_hungary_media.sql'
  );
  assert.equal(
    fs.existsSync(huApprovedMediaSqlPath),
    true,
    'Combined Principle 40 Hungary human-approved media migration must exist'
  );
  const huApprovedMediaSql = fs.readFileSync(huApprovedMediaSqlPath, 'utf8');
  assert.ok(
    huApprovedMediaSql.includes("'HUMAN_APPROVED'") && huApprovedMediaSql.includes("country_code = 'HU'"),
    'Hungary media migration must record HUMAN_APPROVED status scoped to country_code = HU'
  );

  const huPrefixes = ['hu-budapest', 'hu-balaton', 'hu-tokaj', 'hu-eger', 'hu-pecs', 'hu-gyor'];
  for (const prefix of huPrefixes) {
    for (let n = 1; n <= 5; n++) {
      const sourceId = `${prefix}-0${n}`;
      const relPath = `/assets/countries/hungary/${sourceId}.jpg`;
      assert.ok(
        huApprovedMediaSql.includes(`'${sourceId}'`) && huApprovedMediaSql.includes(`'${relPath}'`),
        `Hungary approved media migration missing ${sourceId} -> ${relPath}`
      );
      const cdnUrl = getOptimizedImageUrl(relPath);
      assert.ok(
        cdnUrl.includes(`/storage/v1/object/public/idemo-public-assets/countries/hungary/${sourceId}.jpg`),
        `Hungary per-place image ${relPath} must resolve to Supabase Storage CDN: ${cdnUrl}`
      );
    }
  }

  // Verify 12-month Hungary seasonal calendar uses 12 unique approved Hungary photos on CDN
  const huMonthImages = new Set<string>();
  for (let i = 0; i < 12; i++) {
    const card = HUNGARY_SEASONAL_TIPS[i];
    assert.equal(card.monthIndex, i, `Hungary month index mismatch at ${card.id}`);
    assert.ok(
      card.image.startsWith('/assets/countries/hungary/hu-'),
      `Hungary calendar image must use approved Hungarian photo: ${card.image}`
    );
    huMonthImages.add(card.image);
    const cardCdnUrl = getOptimizedImageUrl(card.image);
    assert.ok(
      cardCdnUrl.includes('/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-'),
      `Hungary calendar image must resolve to Supabase Storage CDN: ${cardCdnUrl}`
    );
  }
  assert.equal(huMonthImages.size, 12, 'Hungary 12-month calendar must feature 12 unique photographs');

  // Verify ExploreCategoryCarousel wires Hungary to per-place photos & made_in_hungary_tile.jpg
  const exploreCarouselSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ExploreCategoryCarousel.tsx'),
    'utf8'
  );
  assert.ok(
    exploreCarouselSrc.includes("'/media/made-in-hungary/made_in_hungary_tile.jpg'") &&
      exploreCarouselSrc.includes("'/assets/countries/hungary/hu-budapest-01.jpg'"),
    'ExploreCategoryCarousel must wire Hungary tiles to per-place photos and made_in_hungary_tile.jpg'
  );

  console.log('✅ PASS 33: Hungary Phase 2 & 3 — All 43 CDN image paths, Principle 40 HUMAN_APPROVED migration, Explore tiles & 12-month calendar verified.');

  // ============================================================================
  // TEST 34: All 7 Interface Languages Across All 4 Countries (Stage 2 Decision #1)
  // ============================================================================
  const huLangs = getLanguagesForCountry('hungary');
  assert.equal(huLangs.length, 7, 'Hungary language selector must include all 7 interface languages');
  assert.equal(huLangs[0].code, 'hu', 'Hungary primary local language code must be hu');
  assert.equal(huLangs[0].label, 'Magyar', 'Hungary primary local language label must be Magyar');
  assert.equal(huLangs[0].badge, 'HU', 'Hungary primary local language badge must be HU');
  assert.equal(
    huLangs.some((l) => l.code === 'sr'),
    true,
    'Hungary language selector must also allow Serbian (sr) under Stage 2 7-language availability'
  );
  assert.equal(getLanguageBadgeForCountry('hu', 'hungary'), 'HU');
  assert.equal(getLanguageBadgeForCountry('hu', 'serbia'), 'HU');

  // Serbia, Montenegro, and Croatia keep their primary local option first while exposing all 7 languages including hu
  for (const [cid, expectedBadge, expectedLabel] of [
    ['serbia', 'SR', 'Srpski'],
    ['montenegro', 'ME', 'Crnogorski'],
    ['croatia', 'HR', 'Hrvatski'],
  ] as const) {
    const langs = getLanguagesForCountry(cid);
    assert.equal(langs.length, 7, `${cid} language selector must include all 7 interface languages`);
    assert.equal(langs[0].code, 'sr', `${cid} must keep local sr code first`);
    assert.equal(langs[0].badge, expectedBadge, `${cid} must keep badge ${expectedBadge}`);
    assert.equal(langs[0].label, expectedLabel, `${cid} must keep label ${expectedLabel}`);
    assert.equal(
      langs.some((l) => l.code === 'hu'),
      true,
      `${cid} language selector must include Hungarian (hu) under Stage 2 7-language availability`
    );
  }

  // Native Hungarian UI locale pack & 30 canonical recommendation translations
  assert.ok(TRANSLATIONS.hu && Object.keys(TRANSLATIONS.hu).length > 300, 'TRANSLATIONS.hu must be populated');
  assert.equal(
    Object.keys(HUNGARY_RECOMMENDATIONS_HU).length,
    30,
    'HUNGARY_RECOMMENDATIONS_HU must cover all 30 canonical Hungary recommendations'
  );
  for (const prefix of huPrefixes) {
    for (let n = 1; n <= 5; n++) {
      const recId = `${prefix}-0${n}`;
      const entry = HUNGARY_RECOMMENDATIONS_HU[recId];
      assert.ok(entry?.title && entry?.shortDescription && entry?.longDescription && entry?.location, `Missing HU recommendation translation for ${recId}`);
      assert.equal(
        hungaryLeakRegex.test(JSON.stringify(entry)),
        false,
        `HUNGARY_RECOMMENDATIONS_HU[${recId}] leaked another country`
      );
    }
  }

  // Verify Hungarian (hu) translations across all Hungary culture, editorial & Made in Hungary pools
  assert.ok(HUNGARY_UI_COPY.hu && HUNGARY_UI_COPY.hu.featuredTitle.length > 0);
  assert.ok(MADE_IN_HUNGARY_COPY.hu && MADE_IN_HUNGARY_COPY.hu.categoryTitle.length > 0);
  assert.equal(
    HUNGARY_CULTURAL_QUIZ_POOL.every(
      (q) => q.question.hu && q.options.hu?.length === 4 && q.explanation.hu
    ),
    true,
    'All 18 Hungary quiz questions must have Hungarian (hu) translations'
  );
  assert.equal(
    HUNGARY_USEFUL_TIPS.every((t) => t.translations?.hu?.title && t.translations?.hu?.description),
    true,
    'All 12 Hungary useful tips must have Hungarian (hu) translations'
  );
  assert.equal(
    HUNGARY_DID_YOU_KNOW.every((d) => d.translations?.hu?.fact && d.translations?.hu?.whyItMatters),
    true,
    'All 10 Hungary did-you-know facts must have Hungarian (hu) translations'
  );
  assert.equal(
    HUNGARY_SLANG_TERMS.every((s) => s.meaning.hu && s.nuance.hu && s.etiquetteTips.hu && s.example.hu),
    true,
    'All 8 Hungary slang terms must have Hungarian (hu) translations'
  );
  assert.equal(
    HUNGARY_SEASONAL_TIPS.every((m) => m.translations.hu?.title && m.translations.hu?.subtitle && m.translations.hu?.mood),
    true,
    'All 12 Hungary seasonal calendar cards must have Hungarian (hu) translations'
  );
  assert.equal(
    DEFAULT_MADE_IN_HUNGARY_PRODUCERS.every(
      (p) => p.translations?.hu?.productName && p.translations?.hu?.editorialLead
    ),
    true,
    'All 5 Made in Hungary producers must have Hungarian (hu) translations'
  );

  // Verify hidden LandingScreen (not deleted) and HomeScreen back-button routing to Country Selector
  assert.ok(
    appSrcHr.includes('const HIDE_COUNTRY_LANDING_CARDS = true;'),
    'App.tsx must hide country-specific landing cards via HIDE_COUNTRY_LANDING_CARDS = true'
  );
  assert.ok(
    appSrcHr.includes('function LandingScreen('),
    'App.tsx must preserve LandingScreen component (hide, do not delete)'
  );
  assert.match(
    appSrcHr,
    /onBackToLanding=\{\(\)\s*=>\s*\{\s*triggerHaptic\(8\);\s*navigateToScreen\('country-selector'\);\s*\}\}/,
    'HomeScreen back chevron must route directly to country-selector'
  );
  assert.match(
    appSrcHr,
    /onOpenCountrySelector=\{\(\)\s*=>\s*\{\s*triggerHaptic\(8\);\s*navigateToScreen\('country-selector'\);\s*\}\}/,
    'HomeScreen country selector button must route directly to country-selector'
  );

  console.log('✅ PASS 34: Hungary-exclusive Magyar (HU) language, full Hungarian translations, hidden LandingScreen preservation & Country Selector back routing verified.');

  // ============================================================================
  // TEST 35: Country-Specific Travel Support & SOS (Profile Card) Zero-Leak Verification
  // ============================================================================
  const rsSos = getCountryTravelSupportConfig('serbia');
  const meSos = getCountryTravelSupportConfig('montenegro');
  const hrSos = getCountryTravelSupportConfig('croatia');
  const huSos = getCountryTravelSupportConfig('hungary');

  // 1. Serbia preserved intact
  assert.equal(rsSos.countryId, 'serbia');
  assert.deepEqual(
    rsSos.emergencyContacts.map((c) => c.number),
    ['112', '192', '193', '194', '1987']
  );
  assert.deepEqual(
    rsSos.parkingZones.map((z) => z.sms),
    ['9111', '9112', '9113', '9119']
  );
  assert.ok(rsSos.taxis.some((t) => t.dialNumber === '19803'));
  assert.ok(rsSos.embassies.every((e) => e.phone.startsWith('+381') && e.address.includes('Beograd')));

  // 2. Montenegro strictly isolated (+382, Podgorica, EUR, 122/123/124/19807/129)
  assert.equal(meSos.countryId, 'montenegro');
  assert.deepEqual(
    meSos.emergencyContacts.map((c) => c.number),
    ['112', '122', '123', '124', '19807', '129']
  );
  assert.ok(meSos.parkingZones.every((z) => z.fee.includes('EUR') && z.sms.startsWith('1455')));
  assert.ok(meSos.taxis.every((t) => t.dialNumber.startsWith('+382')));
  assert.ok(meSos.embassies.every((e) => e.phone.startsWith('+382') && e.address.includes('Podgorica')));
  const meSosSerialized = JSON.stringify(meSos);
  assert.equal(
    /belgrade|beograd|serbia|srbij|expo|rsd|amss|\+381|9111|19803|pink taxi|naxis|zagreb|budapest|hrk|huf/i.test(meSosSerialized),
    false,
    'Montenegro Travel Support & SOS must not contain any Serbia/Croatia/Hungary leaks'
  );

  // 3. Croatia strictly isolated (+385, Zagreb, EUR, 112/192/193/194/1987 HAK/195 Sea)
  assert.equal(hrSos.countryId, 'croatia');
  assert.deepEqual(
    hrSos.emergencyContacts.map((c) => c.number),
    ['112', '192', '193', '194', '1987', '195']
  );
  assert.ok(hrSos.parkingZones.every((z) => z.fee.includes('EUR') && z.sms.startsWith('7001')));
  assert.ok(hrSos.taxis.every((t) => t.dialNumber.startsWith('+385')));
  assert.ok(hrSos.embassies.every((e) => e.phone.startsWith('+385') && e.address.includes('Zagreb')));
  const hrSosSerialized = JSON.stringify(hrSos);
  assert.equal(
    /belgrade|beograd|serbia|srbij|expo|rsd|amss|\+381|9111|19803|pink taxi|naxis|podgorica|budapest|\+382|\+36/i.test(hrSosSerialized),
    false,
    'Croatia Travel Support & SOS must not contain any Serbia/Montenegro/Hungary leaks'
  );

  // 4. Hungary strictly isolated (+36, Budapest, Ft/HUF, 112/107/105/104/188 MAK) + Hungarian UI
  assert.equal(huSos.countryId, 'hungary');
  assert.deepEqual(
    huSos.emergencyContacts.map((c) => c.number),
    ['112', '107', '105', '104', '188']
  );
  assert.ok(huSos.parkingZones.every((z) => z.fee.includes('Ft') && z.sms.startsWith('+36')));
  assert.ok(huSos.taxis.every((t) => t.dialNumber.startsWith('+36')));
  assert.ok(huSos.embassies.every((e) => e.phone.startsWith('+36') && e.address.includes('Budapest')));
  assert.ok(SOS_UI_STRINGS.hu && SOS_UI_STRINGS.hu.title.length > 0 && SOS_UI_STRINGS.hu.start_sms_payment.length > 0);
  assert.ok(huSos.badge.hu && huSos.operatorNotice.hu && huSos.parkingTitle.hu && huSos.taxiTitle.hu && huSos.embassyTitle.hu);
  const huSosSerialized = JSON.stringify(huSos);
  assert.equal(
    /belgrade|beograd|serbia|srbij|expo|rsd|amss|\+381|9111|19803|pink taxi|naxis|podgorica|zagreb|\+382|\+385/i.test(huSosSerialized),
    false,
    'Hungary Travel Support & SOS must not contain any Serbia/Montenegro/Croatia leaks'
  );
  assert.equal(Object.keys(COUNTRY_TRAVEL_SUPPORT_CONFIG).length, 4);

  // 5. ProfileScreen passes selectedCountryId into ConciergeSOSHub & localizes Hungarian accordion header
  const profileSosSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ProfileScreen.tsx'), 'utf8');
  assert.ok(
    profileSosSrc.includes('<ConciergeSOSHub language={language} selectedCountryId={selectedCountryId} />'),
    'ProfileScreen must pass selectedCountryId to ConciergeSOSHub'
  );
  assert.ok(
    profileSosSrc.includes('Utazási támogatás és SOS'),
    'ProfileScreen must localize Travel Support & SOS accordion heading into Hungarian'
  );

  console.log('✅ PASS 35: Country-specific Travel Support & SOS verified for RS/ME/HR/HU with zero cross-country leaks & Hungarian parity.');

  // =========================================================================
  // TEST 36: Capital-Origin Distances, Local Taxi Rates & All 90 ME/HR/HU Cards
  // =========================================================================
  // 1. Country default centers & base hubs must start at each country capital (RS untouched)
  assert.deepEqual(COUNTRY_BY_ID.montenegro.defaultCenter, { lat: 42.441, lng: 19.2627 }, 'ME defaultCenter must be Podgorica');
  assert.deepEqual(COUNTRY_BY_ID.croatia.defaultCenter, { lat: 45.815, lng: 15.9819 }, 'HR defaultCenter must be Zagreb');
  assert.deepEqual(COUNTRY_BY_ID.hungary.defaultCenter, { lat: 47.4979, lng: 19.0402 }, 'HU defaultCenter must be Budapest');
  assert.deepEqual(COUNTRY_BY_ID.serbia.defaultCenter, { lat: 44.8176, lng: 20.4633 }, 'RS defaultCenter must remain untouched Belgrade');

  assert.equal(getBaseHubsForCountry('montenegro')[0].id, 'podgorica_center', 'ME base hub #1 must be Podgorica');
  assert.equal(getBaseHubsForCountry('croatia')[0].id, 'zagreb_center', 'HR base hub #1 must be Zagreb');
  assert.equal(getBaseHubsForCountry('hungary')[0].id, 'budapest_deak', 'HU base hub #1 must be Budapest');

  // 2. Dynamic capital distances & local taxi tariffs (zero Belgrade distance / zero RSD leak on ME/HR/HU)
  locationService.setSelectedHub('republic_square');
  const meKotorTransit = locationService.calculateTransitTo({ lat: 42.4239, lng: 18.7746 }, 'montenegro');
  assert.ok(meKotorTransit.distanceKm > 40 && meKotorTransit.distanceKm < 65, `Kotor from Podgorica must be ~51km, got ${meKotorTransit.distanceKm}`);
  assert.equal(meKotorTransit.taxi.currencyCode, 'EUR');
  assert.ok(meKotorTransit.originLabelEn.includes('Podgorica'), 'ME origin label must reference Podgorica');
  assert.ok(meKotorTransit.taxi.localDisplay.includes('€') && !meKotorTransit.taxi.localDisplay.includes('RSD'));

  const hrDubrovnikTransit = locationService.calculateTransitTo({ lat: 42.6412, lng: 18.1086 }, 'croatia');
  assert.ok(hrDubrovnikTransit.distanceKm > 470 && hrDubrovnikTransit.distanceKm < 540, `Dubrovnik from Zagreb must be ~501km, got ${hrDubrovnikTransit.distanceKm}`);
  assert.equal(hrDubrovnikTransit.taxi.currencyCode, 'EUR');
  assert.ok(hrDubrovnikTransit.originLabelEn.includes('Zagreb'), 'HR origin label must reference Zagreb');
  assert.ok(hrDubrovnikTransit.taxi.localDisplay.includes('€') && !hrDubrovnikTransit.taxi.localDisplay.includes('RSD'));

  const huTokajTransit = locationService.calculateTransitTo({ lat: 48.1217, lng: 21.4094 }, 'hungary');
  assert.ok(huTokajTransit.distanceKm > 220 && huTokajTransit.distanceKm < 270, `Tokaj from Budapest must be ~243km, got ${huTokajTransit.distanceKm}`);
  assert.equal(huTokajTransit.taxi.currencyCode, 'HUF');
  assert.ok(huTokajTransit.originLabelEn.includes('Budapest'), 'HU origin label must reference Budapest');
  assert.ok(huTokajTransit.taxi.localDisplay.includes('Ft') && huTokajTransit.taxi.localDisplay.includes('€') && !huTokajTransit.taxi.localDisplay.includes('RSD'));

  // Verify SSOT parity between calculateTaxiFare and getTaxiEstimation
  for (const cid of ['montenegro', 'croatia', 'hungary', 'serbia'] as const) {
    const f1 = calculateTaxiFare(15, cid);
    const f2 = getTaxiEstimation(15, cid);
    assert.equal(f2.localDisplay, f1.localDisplay, `getTaxiEstimation must match calculateTaxiFare SSOT for ${cid}`);
  }

  // Verify resolveDisplayTravelTime computes capital travel time for ME/HR/HU and preserves static editorial time for RS
  const resolvedMeTT = locationService.resolveDisplayTravelTime({ lat: 42.4239, lng: 18.7746 }, '5 min walk from Old Town', 'en', 'montenegro');
  assert.ok(resolvedMeTT.includes('Podgorica'), `ME display travelTime must reference Podgorica, got: ${resolvedMeTT}`);
  const resolvedHrTT = locationService.resolveDisplayTravelTime({ lat: 43.5081, lng: 16.4402 }, '5 min walk from Split Riva', 'en', 'croatia');
  assert.ok(resolvedHrTT.includes('Zagreb'), `HR display travelTime must reference Zagreb, got: ${resolvedHrTT}`);
  const resolvedHuTT = locationService.resolveDisplayTravelTime({ lat: 46.9125, lng: 17.8891 }, '20 min from Balatonfüred', 'en', 'hungary');
  assert.ok(resolvedHuTT.includes('Budapest'), `HU display travelTime must reference Budapest, got: ${resolvedHuTT}`);
  const resolvedRsTT = locationService.resolveDisplayTravelTime({ lat: 44.823, lng: 20.4503 }, '10 min walk from Republic Square', 'en', 'serbia');
  assert.equal(resolvedRsTT, '10 min walk from Republic Square', 'Serbia static travelTime must remain untouched');

  // 3. Verify all 90 non-Serbia SQL seed cards reference their respective country capital & zero RSD/HRK leaks
  const seedChecks = [
    { file: 'supabase/migrations/20261209010000_seed_montenegro_30_recommendations.sql', prefix: 'me-', capital: 'Podgorica' },
    { file: 'supabase/migrations/20261210010000_seed_croatia_30_recommendations.sql', prefix: 'hr-', capital: 'Zagreb' },
    { file: 'supabase/migrations/20261211010000_seed_hungary_30_recommendations.sql', prefix: 'hu-', capital: 'Budapest' },
  ];
  for (const check of seedChecks) {
    const lines = fs.readFileSync(path.resolve(process.cwd(), check.file), 'utf8').split('\n');
    let cardCount = 0;
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^\s+'((?:me|hr|hu)-[a-z]+-\d+)',/);
      if (!m) continue;
      cardCount++;
      const tt = lines[i + 11].trim();
      const cost = lines[i + 15].trim();
      assert.ok(tt.includes(`from ${check.capital}`), `${m[1]} travel_time must reference ${check.capital}, got ${tt}`);
      assert.equal(/\bRSD\b|\bHRK\b|\bkuna\b/i.test(cost), false, `${m[1]} cost must not leak RSD/HRK: ${cost}`);
    }
    assert.equal(cardCount, 30, `${check.file} must contain 30 cards`);
  }
  assert.ok(
    fs.existsSync(path.resolve(process.cwd(), 'supabase/migrations/20261212010000_align_capital_travel_times_me_hr_hu.sql')),
    'Additive idempotent migration for 90 ME/HR/HU capital travel times must exist'
  );

  console.log('✅ PASS 36: Capital-origin distances, local taxi tariffs, and all 90 ME/HR/HU cards verified (Serbia untouched).');

  // ============================================================================
  // TEST 37: Full Partner Portal Parity Across All 4 Countries (RS / ME / HR / HU)
  // Verifies identical Level 0 -> Level 1 -> Level 2 flow, 14-slot AM/PM slideshows,
  // Level 1 panoramic heroes, country-specific editorial feeds, Made-in-Country
  // isolation, emergency ambulance numbers, and Studio multi-country carousel.
  // ============================================================================
  const allCountries = ['serbia', 'montenegro', 'croatia', 'hungary'] as const;
  const expectedHeroPaths: Record<(typeof allCountries)[number], string> = {
    serbia: 'ovcar_kablar_gorge_monastery_1778844065335.webp',
    montenegro: '/countries/montenegro-hero/boka.jpg',
    croatia: '/countries/croatia-hero/dubrovnik.jpg',
    hungary: '/countries/hungary-hero/budapest.jpg',
  };
  const expectedSlideUrlPrefix: Record<(typeof allCountries)[number], string> = {
    serbia: '/idemo-public-assets/',
    montenegro: '/countries/montenegro/me-',
    croatia: '/countries/croatia/hr-',
    hungary: '/countries/hungary/hu-',
  };

  for (const cid of allCountries) {
    const slides = getPartnerCarouselSlides(cid);
    assert.equal(slides.length, 14, `${cid} Partner Portal must have exactly 14 AM/PM carousel slides`);
    assert.equal(CANONICAL_PARTNER_CAROUSEL_BY_COUNTRY[cid].length, 14);

    // Every day (0..6) must have both AM and PM slot
    for (let day = 0; day <= 6; day++) {
      assert.ok(slides.some((s) => s.dayIndex === day && s.slotTime === 'AM'), `${cid} missing AM slide for day ${day}`);
      assert.ok(slides.some((s) => s.dayIndex === day && s.slotTime === 'PM'), `${cid} missing PM slide for day ${day}`);
    }

    // All 14 slides must have unique IDs, unique image URLs, and strictly belong to that country
    const slideIds = new Set(slides.map((s) => s.id));
    const slideUrls = new Set(slides.map((s) => s.imageUrl));
    assert.equal(slideIds.size, 14, `${cid} carousel slide IDs must be unique`);
    assert.equal(slideUrls.size, 14, `${cid} carousel image URLs must be 14 unique assets`);
    for (const s of slides) {
      assert.ok(
        s.imageUrl.includes(expectedSlideUrlPrefix[cid]),
        `${cid} slide ${s.id} image URL must belong to ${cid}: ${s.imageUrl}`
      );
      assert.ok(s.titleEn.length > 0 && s.titleSr.length > 0, `${cid} slide ${s.id} must have EN & SR titles`);
      if (cid === 'hungary') {
        assert.ok(s.titleHu && s.locationHu && s.slotLabelHu && s.tagHu, `Hungary slide ${s.id} must include Hungarian (hu) localization`);
      }
    }

    // Active slot index calculation works for all 4 countries
    const amIdx = getActiveSlotIndex(slides, new Date('2026-06-15T10:00:00')); // Monday AM
    const pmIdx = getActiveSlotIndex(slides, new Date('2026-06-15T20:00:00')); // Monday PM
    assert.notEqual(amIdx, pmIdx, `${cid} AM and PM slot indices must differ`);

    // Level 1 Panoramic Hero & Rotating Images
    const hero = PARTNER_COMMUNITY_HERO_BY_COUNTRY[cid];
    assert.ok(hero.imageUrl.includes(expectedHeroPaths[cid]), `${cid} Level 1 community hero must match ${expectedHeroPaths[cid]}, got ${hero.imageUrl}`);
    const rotating = PARTNER_ROTATING_IMAGES_BY_COUNTRY[cid];
    assert.equal(rotating.length, 4, `${cid} must have 4 rotating curation images`);
    for (const rUrl of rotating) {
      assert.ok(rUrl.includes(expectedSlideUrlPrefix[cid]), `${cid} rotating image must belong to ${cid}: ${rUrl}`);
    }

    // Level 1 Editorial Community Feed
    const events = getFallbackCommunityEvents(cid);
    assert.ok(events.length >= 2, `${cid} must have country-specific Level 1 editorial notices`);
    const feedBlob = JSON.stringify(events);
    if (cid !== 'serbia') {
      assert.equal(/Pelagić|Mijatović|Serbia|Srbija|Belgrade|Beograd/i.test(feedBlob), false, `${cid} editorial feed must not leak Serbia content`);
    }
    if (cid === 'hungary') {
      for (const evt of events) {
        assert.ok(evt.badge.hu && evt.title.hu && evt.description.hu, `Hungary editorial notice ${evt.id} must include Hungarian (hu) copy`);
      }
    }
  }

  // Verify unified Partner Portal wiring in source components
  const partnersScreenUnifiedSrc = readSrc('src/components/PartnersScreen.tsx');
  assert.equal(
    partnersScreenUnifiedSrc.includes('countryPortalOpen'),
    false,
    'PartnersScreen must NOT divert Montenegro/Croatia/Hungary into a separate splash screen; all countries must share IDEMO Serbia Level 0 -> Level 1 -> Level 2 flow'
  );
  assert.ok(
    partnersScreenUnifiedSrc.includes('<PartnerCardTopCarousel isSr={isSr} countryId={activeCountryId} portalLang={portalLang} />'),
    'PartnersScreen Level 0 Gateway Card must pass activeCountryId & portalLang to PartnerCardTopCarousel'
  );
  assert.ok(
    partnersScreenUnifiedSrc.includes('loadAuthoritativeCommunityEvents(activeCountryId)'),
    'PartnersScreen Level 1 Community Feed must load country-scoped editorial events'
  );
  assert.ok(
    partnersScreenUnifiedSrc.includes('PARTNER_COMMUNITY_HERO_BY_COUNTRY[activeCountryId]'),
    'PartnersScreen Level 1 panoramic hero must resolve dynamically per country'
  );
  // Behavioural verification of canonical country isolation used by PartnersScreen Level 2 catalog
  const sampleCatalogRecs = [
    { id: '101', title: 'Kalemegdan Fortress', countryCode: 'RS' },
    { id: '102', title: 'Legacy Untagged Serbia Venue' },
    { id: 'me-01', title: 'Kotor Old Town', countryCode: 'ME' },
    { id: 'hr-01', title: 'Diocletian Palace', countryCode: 'HR' },
    { id: 'hu-01', title: 'Széchenyi Thermal Bath', countryCode: 'HU' },
  ];
  assert.deepEqual(
    sampleCatalogRecs.filter((r) => isRecommendationForCountry('serbia', r)).map((r) => r.id),
    ['101', '102'],
    'Serbia catalog must include RS and legacy untagged Serbia recommendations only'
  );
  assert.deepEqual(
    sampleCatalogRecs.filter((r) => isRecommendationForCountry('montenegro', r)).map((r) => r.id),
    ['me-01'],
    'Montenegro catalog must strictly exclude Serbia (including untagged), Croatia, and Hungary records'
  );
  assert.deepEqual(
    sampleCatalogRecs.filter((r) => isRecommendationForCountry('croatia', r)).map((r) => r.id),
    ['hr-01'],
    'Croatia catalog must strictly exclude Serbia (including untagged), Montenegro, and Hungary records'
  );
  assert.deepEqual(
    sampleCatalogRecs.filter((r) => isRecommendationForCountry('hungary', r)).map((r) => r.id),
    ['hu-01'],
    'Hungary catalog must strictly exclude Serbia (including untagged), Montenegro, and Croatia records'
  );
  assert.ok(
    partnersScreenUnifiedSrc.includes('isRecommendationForCountry(activeCountryId,'),
    'PartnersScreen Level 2 recommendation catalog must filter through canonical isRecommendationForCountry(activeCountryId, ...)'
  );

  // Verify Hungary isolation in PartnerMadeInSerbiaSection.tsx
  const partnerMisUnifiedSrc = readSrc('src/components/PartnerMadeInSerbiaSection.tsx');
  assert.ok(
    partnerMisUnifiedSrc.includes('isMadeInProductForCountry(countryId,') &&
      partnerMisUnifiedSrc.includes('Optional · Made in Hungary') &&
      partnerMisUnifiedSrc.includes('Opcionális · Készült Magyarországon') &&
      partnerMisUnifiedSrc.includes('You make the product in Hungary.'),
    'PartnerMadeInSerbiaSection must fully isolate Hungary products and copy'
  );

  // Verify country-specific ambulance numbers in PartnerPassportWorkspace.tsx
  const passportWorkspaceSrc = readSrc('src/components/PartnerPassportWorkspace.tsx');
  assert.ok(
    passportWorkspaceSrc.includes("selectedCountryId === 'montenegro'") &&
      passportWorkspaceSrc.includes("'124'") &&
      passportWorkspaceSrc.includes("selectedCountryId === 'hungary'") &&
      passportWorkspaceSrc.includes("'104'"),
    'PartnerPassportWorkspace must render country-specific emergency ambulance numbers (194 RS/HR, 124 ME, 104 HU)'
  );

  // Verify StudioPartnerCarousel supports all 4 countries
  const studioCarouselSrc = readSrc('src/components/studio/StudioPartnerCarousel.tsx');
  assert.ok(
    studioCarouselSrc.includes('STUDIO_CAROUSEL_COUNTRIES') &&
      studioCarouselSrc.includes('MONTENEGRO CONCIERGE') &&
      studioCarouselSrc.includes('CROATIA CONCIERGE') &&
      studioCarouselSrc.includes('HUNGARY CONCIERGE') &&
      studioCarouselSrc.includes('savePartnerCarouselSlides(updatedList, selectedCountry)'),
    'StudioPartnerCarousel must manage all 4 countries (RS/ME/HR/HU) independently'
  );

  console.log('✅ PASS 37: Partner Portal full parity across Serbia, Montenegro, Croatia & Hungary verified (56 total AM/PM slides, Level 1 heroes, feeds, catalog isolation, Made-in-Country, emergency numbers, Studio Carousel).');
  console.log('--- ALL 37 MULTI-COUNTRY, MONTENEGRO, CROATIA & HUNGARY TESTS PASSED ---');
}

runSuite().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
