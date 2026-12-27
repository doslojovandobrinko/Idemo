/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Package 2 (AUD-032, AUD-057, AUD-059) — Country Isolation, Taxonomy Pagination,
 * Dynamic Registry Routing, Fail-Closed Studio Scope & Synthetic Franchise Verification.
 *
 * Clearly distinguishes genuine [RUNTIME] behavioral checks from [STATIC-SUPPLEMENT] checks.
 * Zero live network, zero live DB, zero production side effects.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  COUNTRIES,
  buildDynamicCountryConfigFromDbRow,
  findCountryConfigStrict,
  getLivePublicCountries,
  getPersistedCountryId,
  registerDynamicCountryConfig,
  setPersistedCountryId,
  type CountryConfig,
} from '../config/countries';
import {
  CANONICAL_SERBIA_SERVICE_AREA_CODES,
  inferCountryFromCanonicalRegion,
  inferCountryFromInquiry,
  isForeignServiceAreaRow,
  isInquiryForCountry,
  isMadeInProductForCountry,
  isRecommendationForCountry,
  isSerbiaServiceAreaRow,
  isServiceAreaForCountry,
  normalizeCanonicalServiceAreaCodeForCountry,
  resolveRegisteredCountryIdentity,
} from '../lib/destinationIsolation';
import {
  bootstrapTaxonomy,
  fetchPaginatedServiceAreas,
  groupServiceAreaRowsByCountry,
  resetTaxonomyCacheForTesting,
  resolveServiceAreaIdForCountry,
  resolveStandaloneCountryServiceAreaId,
  type TaxonomyCache,
} from '../lib/taxonomyStore';
import {
  buildFallbackStudioCountryScope,
  fetchMyStudioCountryScope,
  getCountryServiceAreaSeeds,
} from '../lib/studioCountryScopeService';
import {
  submitInquiry,
  validateInquiryCountryRouting,
} from '../lib/inquiryService';
import {
  checkAnyPartnerUnseenBadge,
} from '../lib/partnerBadgeStorage';
import { partnerSessionStorage } from '../lib/partnerSessionStorage';
import { safeStorage } from '../lib/safeStorage';
import {
  getAllInquiriesV2,
  saveInquiryRecordV2,
  updateInquiryCachedProposalV2,
  getCachedProposalByServerId,
  removeInquiryById,
} from '../lib/inquiryStorage';

// Minimal in-memory localStorage polyfill for Node/tsx runtime checks
const memStore = new Map<string, string>();
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (k: string) => (memStore.has(k) ? memStore.get(k)! : null),
    setItem: (k: string, v: string) => {
      memStore.set(k, String(v));
    },
    removeItem: (k: string) => {
      memStore.delete(k);
    },
    clear: () => {
      memStore.clear();
    },
    key: (i: number) => Array.from(memStore.keys())[i] ?? null,
    get length() {
      return memStore.size;
    },
  };
}

let passed = 0;
let failed = 0;
let runtimeChecks = 0;
let staticSupplementChecks = 0;

function assert(condition: boolean, label: string, kind: 'RUNTIME' | 'STATIC-SUPPLEMENT' = 'RUNTIME'): void {
  if (kind === 'RUNTIME') runtimeChecks++;
  else staticSupplementChecks++;

  if (condition) {
    passed++;
    console.log(`  [PASS][${kind}] ${label}`);
  } else {
    failed++;
    console.error(`  [FAIL][${kind}] ${label}`);
  }
}

function makeDynamicCountry(opts: {
  code: string;
  slug: string;
  nameEn: string;
  status: 'LIVE' | 'STUDIO_DRAFT' | 'PLANNED' | 'SUSPENDED';
  isTestCountry?: boolean;
  serviceAreas?: Array<{ slug: string; nameEn: string; nameLocal: string }>;
}): CountryConfig {
  const built = buildDynamicCountryConfigFromDbRow({
    country_code: opts.code,
    slug: opts.slug,
    name_en: opts.nameEn,
    public_launch_status: opts.status,
    is_test_country: opts.isTestCountry === true,
    allow_franchise_direct_publish: false,
    config: {
      serviceAreas: opts.serviceAreas || [
        { slug: `sa-${opts.code.toLowerCase()}-central`, nameEn: `${opts.nameEn} Central`, nameLocal: `${opts.nameEn} Central` },
      ],
    },
  });
  if (!built) {
    throw new Error(`Failed to build dynamic country config for ${opts.code}`);
  }
  return {
    ...built,
    publicLaunchStatus: opts.status,
    isTestCountry: opts.isTestCountry === true,
    serviceAreas: opts.serviceAreas || [
      { slug: `sa-${opts.code.toLowerCase()}-central`, nameEn: `${opts.nameEn} Central`, nameLocal: `${opts.nameEn} Central` },
    ],
  };
}

function buildCanonicalOperationalTaxonomy(): TaxonomyCache {
  const all24: Array<{ id: string; code: string; nameEn: string; countryCode: string }> = [
    // Serbia — exact 6 canonical regions (zero 7th region)
    { id: '43ce68cc-5f50-42ba-b3ed-0116adf47b98', code: 'sa-belgrade-001', nameEn: 'Belgrade', countryCode: 'RS' },
    { id: 'a1000000-0000-0000-0000-000000000002', code: 'sa-novisad-002', nameEn: 'Novi Sad & Vojvodina', countryCode: 'RS' },
    { id: 'a1000000-0000-0000-0000-000000000003', code: 'sa-west-003', nameEn: 'Western Serbia', countryCode: 'RS' },
    { id: 'a1000000-0000-0000-0000-000000000004', code: 'sa-sumadija-004', nameEn: 'Šumadija & Central Serbia', countryCode: 'RS' },
    { id: 'a1000000-0000-0000-0000-000000000005', code: 'sa-east-005', nameEn: 'Eastern Serbia', countryCode: 'RS' },
    { id: 'a1000000-0000-0000-0000-000000000006', code: 'sa-south-006', nameEn: 'Southern Serbia', countryCode: 'RS' },
    // Montenegro — exact 6
    { id: 'b2000000-0000-0000-0000-000000000001', code: 'sa-me-boka-kotor', nameEn: 'Boka Bay & Kotor', countryCode: 'ME' },
    { id: 'b2000000-0000-0000-0000-000000000002', code: 'sa-me-budva-riviera', nameEn: 'Budva & Coastal Riviera', countryCode: 'ME' },
    { id: 'b2000000-0000-0000-0000-000000000003', code: 'sa-me-lovcen-cetinje', nameEn: 'Lovćen & Cetinje', countryCode: 'ME' },
    { id: 'b2000000-0000-0000-0000-000000000004', code: 'sa-me-durmitor-tara', nameEn: 'Durmitor & Tara North', countryCode: 'ME' },
    { id: 'b2000000-0000-0000-0000-000000000005', code: 'sa-me-skadar-podgorica', nameEn: 'Skadar Lake & Podgorica', countryCode: 'ME' },
    { id: 'b2000000-0000-0000-0000-000000000006', code: 'sa-me-ulcinj-bar', nameEn: 'Ulcinj & Bar Coast', countryCode: 'ME' },
    // Croatia — exact 6
    { id: 'c3000000-0000-0000-0000-000000000001', code: 'sa-hr-dubrovnik-south', nameEn: 'Dubrovnik & South Dalmatia', countryCode: 'HR' },
    { id: 'c3000000-0000-0000-0000-000000000002', code: 'sa-hr-split-islands', nameEn: 'Split & Central Islands', countryCode: 'HR' },
    { id: 'c3000000-0000-0000-0000-000000000003', code: 'sa-hr-istria', nameEn: 'Istria', countryCode: 'HR' },
    { id: 'c3000000-0000-0000-0000-000000000004', code: 'sa-hr-zagreb-continental', nameEn: 'Zagreb & Zagorje', countryCode: 'HR' },
    { id: 'c3000000-0000-0000-0000-000000000005', code: 'sa-hr-kvarner', nameEn: 'Kvarner & Opatija', countryCode: 'HR' },
    { id: 'c3000000-0000-0000-0000-000000000006', code: 'sa-hr-zadar-plitvice', nameEn: 'Zadar & Plitvice Lakes', countryCode: 'HR' },
    // Hungary — exact 6
    { id: 'd4000000-0000-0000-0000-000000000001', code: 'sa-hu-budapest-danube', nameEn: 'Budapest & Danube Bend', countryCode: 'HU' },
    { id: 'd4000000-0000-0000-0000-000000000002', code: 'sa-hu-balaton-tihany', nameEn: 'Lake Balaton & Tihany', countryCode: 'HU' },
    { id: 'd4000000-0000-0000-0000-000000000003', code: 'sa-hu-tokaj-northeast', nameEn: 'Tokaj & Zemplén Wine Country', countryCode: 'HU' },
    { id: 'd4000000-0000-0000-0000-000000000004', code: 'sa-hu-eger-bukk', nameEn: 'Eger, Bükk & Hortobágy', countryCode: 'HU' },
    { id: 'd4000000-0000-0000-0000-000000000005', code: 'sa-hu-pecs-villany', nameEn: 'Pécs & Villány South', countryCode: 'HU' },
    { id: 'd4000000-0000-0000-0000-000000000006', code: 'sa-hu-gyor-pannonhalma', nameEn: 'Győr, Pannonhalma & Sopron', countryCode: 'HU' },
  ];

  const grouped = groupServiceAreaRowsByCountry(
    all24.map((a) => ({
      id: a.id,
      code: a.code,
      name_en: a.nameEn,
      country_code: a.countryCode,
    }))
  );

  return {
    defaultLanguageId: 'lang-en-uuid',
    defaultServiceAreaId: all24[0].id,
    defaultCapabilityIds: [],
    serviceAreasByCountry: grouped,
    availableCapabilities: [],
    availableLanguages: [{ id: 'lang-en-uuid', code: 'en', name: 'English' }],
    isLoaded: true,
    isIncomplete: false,
    loadError: null,
  };
}

async function runTests(): Promise<void> {
  console.log('\n=== PACKAGE 2: COUNTRY ISOLATION, TAXONOMY PAGINATION & FAIL-CLOSED STUDIO SCOPE ===\n');

  // Register dynamic future drafts, synthetic 9th test country ZZ Zedland, and arbitrary test/franchise configs
  registerDynamicCountryConfig(makeDynamicCountry({ code: 'ES', slug: 'spain', nameEn: 'Spain', status: 'STUDIO_DRAFT' }));
  registerDynamicCountryConfig(makeDynamicCountry({ code: 'IT', slug: 'italy', nameEn: 'Italy', status: 'STUDIO_DRAFT' }));
  registerDynamicCountryConfig(makeDynamicCountry({ code: 'GR', slug: 'greece', nameEn: 'Greece', status: 'PLANNED' }));
  registerDynamicCountryConfig(makeDynamicCountry({ code: 'TR', slug: 'turkey', nameEn: 'Turkey', status: 'PLANNED' }));
  registerDynamicCountryConfig(
    makeDynamicCountry({
      code: 'ZZ',
      slug: 'zedland',
      nameEn: 'Zedland',
      status: 'STUDIO_DRAFT',
      isTestCountry: true,
      serviceAreas: [{ slug: 'sa-zz-central', nameEn: 'Zedland Central', nameLocal: 'Zedland Central' }],
    })
  );
  registerDynamicCountryConfig(
    makeDynamicCountry({
      code: 'ZQ',
      slug: 'suspendedland',
      nameEn: 'Suspendedland',
      status: 'SUSPENDED',
      serviceAreas: [{ slug: 'sa-zq-north', nameEn: 'Suspended North', nameLocal: 'Suspended North' }],
    })
  );
  registerDynamicCountryConfig(
    makeDynamicCountry({
      code: 'PT',
      slug: 'portugal',
      nameEn: 'Portugal',
      status: 'LIVE',
      isTestCountry: false,
      serviceAreas: [
        { slug: 'sa-pt-lisbon', nameEn: 'Lisbon & Sintra', nameLocal: 'Lisboa e Sintra' },
        { slug: 'sa-pt-douro', nameEn: 'Porto & Douro Valley', nameLocal: 'Porto e Douro' },
      ],
    })
  );
  registerDynamicCountryConfig(
    makeDynamicCountry({
      code: 'XA',
      slug: 'xalonia',
      nameEn: 'Xalonia',
      status: 'STUDIO_DRAFT',
      isTestCountry: true,
      serviceAreas: [{ slug: 'sa-xa-harbor', nameEn: 'Xalonia Harbor', nameLocal: 'Xalonia Harbor' }],
    })
  );

  // ── 1. Exact 24 operational service areas & country-scoped aliases ───────────
  console.log('1. Canonical 24 Operational Service Areas & Country-Scoped Legacy Aliases');
  const canonicalTax = buildCanonicalOperationalTaxonomy();

  assert(
    CANONICAL_SERBIA_SERVICE_AREA_CODES.length === 6 &&
      canonicalTax.serviceAreasByCountry.RS?.length === 6 &&
      canonicalTax.serviceAreasByCountry.ME?.length === 6 &&
      canonicalTax.serviceAreasByCountry.HR?.length === 6 &&
      canonicalTax.serviceAreasByCountry.HU?.length === 6,
    'Exactly 24 canonical operational service areas (6 RS, 6 ME, 6 HR, 6 HU; zero 7th RS region)'
  );

  // Every single one of the 24 operational codes resolves to its exact UUID
  let all24Resolved = true;
  for (const cc of ['RS', 'ME', 'HR', 'HU']) {
    for (const area of canonicalTax.serviceAreasByCountry[cc]) {
      const resolved = resolveServiceAreaIdForCountry(cc, area.code, canonicalTax);
      if (resolved !== area.id) {
        all24Resolved = false;
      }
    }
  }
  assert(all24Resolved, 'All 24 canonical operational service areas resolve deterministically to exact UUIDs');

  // Exact Serbia legacy aliases
  assert(
    normalizeCanonicalServiceAreaCodeForCountry('RS', 'sa-vojvodina') === 'sa-novisad-002' &&
      resolveServiceAreaIdForCountry('RS', 'sa-vojvodina', canonicalTax) === 'a1000000-0000-0000-0000-000000000002',
    'RS alias sa-vojvodina resolves deterministically to sa-novisad-002'
  );
  assert(
    normalizeCanonicalServiceAreaCodeForCountry('RS', 'sa-macva') === 'sa-west-003' &&
      resolveServiceAreaIdForCountry('RS', 'sa-macva', canonicalTax) === 'a1000000-0000-0000-0000-000000000003',
    'RS alias sa-macva resolves deterministically to sa-west-003'
  );

  // Exact Croatia legacy aliases
  assert(
    normalizeCanonicalServiceAreaCodeForCountry('HR', 'sa-hr-split-dalmatia') === 'sa-hr-split-islands' &&
      resolveServiceAreaIdForCountry('HR', 'sa-hr-split-dalmatia', canonicalTax) === 'c3000000-0000-0000-0000-000000000002' &&
      normalizeCanonicalServiceAreaCodeForCountry('HR', 'sa-hr-istria-rovinj') === 'sa-hr-istria' &&
      resolveServiceAreaIdForCountry('HR', 'sa-hr-istria-rovinj', canonicalTax) === 'c3000000-0000-0000-0000-000000000003' &&
      normalizeCanonicalServiceAreaCodeForCountry('HR', 'sa-hr-kvarner-opatija') === 'sa-hr-kvarner' &&
      resolveServiceAreaIdForCountry('HR', 'sa-hr-kvarner-opatija', canonicalTax) === 'c3000000-0000-0000-0000-000000000005',
    'HR aliases sa-hr-split-dalmatia, sa-hr-istria-rovinj, sa-hr-kvarner-opatija resolve to canonical HR UUIDs'
  );

  // Zero cross-country alias leakage
  assert(
    normalizeCanonicalServiceAreaCodeForCountry('HR', 'sa-vojvodina') === null &&
      normalizeCanonicalServiceAreaCodeForCountry('ME', 'sa-macva') === null &&
      normalizeCanonicalServiceAreaCodeForCountry('RS', 'sa-hr-istria-rovinj') === null &&
      normalizeCanonicalServiceAreaCodeForCountry('HU', 'sa-me-boka-kotor') === null &&
      resolveServiceAreaIdForCountry('HR', 'sa-vojvodina', canonicalTax) === null &&
      resolveServiceAreaIdForCountry('RS', 'sa-hr-split-dalmatia', canonicalTax) === null,
    'Cross-country service-area aliases and prefixes strictly rejected with zero leakage'
  );

  // All 6 Serbia rows pass isSerbiaServiceAreaRow and reject foreign dynamic sa-<cc>-*
  assert(
    CANONICAL_SERBIA_SERVICE_AREA_CODES.every((code) =>
      isSerbiaServiceAreaRow({ code, country_code: 'RS' })
    ) &&
      isSerbiaServiceAreaRow({ code: 'sa-macva', name_en: 'Mačva' }) &&
      isForeignServiceAreaRow({ code: 'sa-es-madrid', name_en: 'Madrid' }) &&
      isForeignServiceAreaRow({ code: 'sa-zz-central', name_en: 'Zedland Central' }) &&
      isForeignServiceAreaRow({ code: 'sa-pt-lisbon', name_en: 'Lisbon' }) &&
      isForeignServiceAreaRow({ code: 'sa-xa-harbor', name_en: 'Xalonia Harbor' }) &&
      !isSerbiaServiceAreaRow({ code: 'sa-pt-lisbon', country_code: 'PT' }),
    'isSerbiaServiceAreaRow recognizes all 6 RS regions + aliases; isForeignServiceAreaRow rejects ES/ZZ/PT/XA dynamically'
  );

  // ── 2. Dynamic Country Identity Resolution & Fail-Closed Public Eligibility ──
  console.log('\n2. Dynamic Country Registry Resolution & Fail-Closed Isolation');

  assert(
    resolveRegisteredCountryIdentity({ countryCode: 'RS', requirePublicLive: true }).ok &&
      resolveRegisteredCountryIdentity({ countryCode: 'ME', requirePublicLive: true }).ok &&
      resolveRegisteredCountryIdentity({ countryCode: 'HR', requirePublicLive: true }).ok &&
      resolveRegisteredCountryIdentity({ countryCode: 'HU', requirePublicLive: true }).ok &&
      resolveRegisteredCountryIdentity({ countryCode: 'PT', requirePublicLive: true }).ok,
    'Operational countries (RS, ME, HR, HU) and dynamically registered LIVE franchise (PT) resolve for public routing'
  );

  const missingRes = resolveRegisteredCountryIdentity({ requirePublicLive: true });
  const unknownRes = resolveRegisteredCountryIdentity({ countryCode: 'XX', requirePublicLive: true });
  const conflictRes = resolveRegisteredCountryIdentity({ countryCode: 'HR', countryId: 'hungary', requirePublicLive: true });
  const draftEsRes = resolveRegisteredCountryIdentity({ countryCode: 'ES', requirePublicLive: true });
  const plannedGrRes = resolveRegisteredCountryIdentity({ countryCode: 'GR', requirePublicLive: true });
  const suspendedZqRes = resolveRegisteredCountryIdentity({ countryCode: 'ZQ', requirePublicLive: true });
  const testZzPublicRes = resolveRegisteredCountryIdentity({ countryCode: 'ZZ', requirePublicLive: true });
  const testXaPublicRes = resolveRegisteredCountryIdentity({ countryCode: 'XA', requirePublicLive: true });

  assert(
    !missingRes.ok &&
      missingRes.reason === 'MISSING_COUNTRY' &&
      !unknownRes.ok &&
      unknownRes.reason === 'UNKNOWN_COUNTRY' &&
      !conflictRes.ok &&
      conflictRes.reason === 'CONFLICTING_COUNTRY' &&
      !draftEsRes.ok &&
      draftEsRes.reason === 'INACTIVE_OR_NON_PUBLIC_COUNTRY' &&
      !plannedGrRes.ok &&
      plannedGrRes.reason === 'INACTIVE_OR_NON_PUBLIC_COUNTRY' &&
      !suspendedZqRes.ok &&
      suspendedZqRes.reason === 'INACTIVE_OR_NON_PUBLIC_COUNTRY' &&
      !testZzPublicRes.ok &&
      testZzPublicRes.reason === 'TEST_COUNTRY_BLOCKED_PUBLIC' &&
      !testXaPublicRes.ok &&
      testXaPublicRes.reason === 'TEST_COUNTRY_BLOCKED_PUBLIC',
    'Missing, unknown, conflicting, draft (ES), planned (GR), suspended (ZQ), and test (ZZ/XA) fail closed for public routing'
  );

  // Legitimate authorized non-public access works for draft/test (ES, IT, GR, TR, ZZ, XA), while SUSPENDED still fails closed
  const authEs = resolveRegisteredCountryIdentity({ countryCode: 'ES', allowAuthorizedNonPublic: true });
  const authZz = resolveRegisteredCountryIdentity({ countryCode: 'ZZ', allowAuthorizedNonPublic: true });
  const authXa = resolveRegisteredCountryIdentity({ countryCode: 'XA', allowAuthorizedNonPublic: true });
  const authZq = resolveRegisteredCountryIdentity({ countryCode: 'ZQ', allowAuthorizedNonPublic: true });
  assert(
    authEs.ok &&
      authEs.countryCode === 'ES' &&
      authZz.ok &&
      authZz.countryCode === 'ZZ' &&
      authXa.ok &&
      authXa.countryCode === 'XA' &&
      !authZq.ok &&
      authZq.reason === 'INACTIVE_OR_NON_PUBLIC_COUNTRY',
    'Authorized non-public mode allows draft/test (ES/ZZ/XA) while keeping SUSPENDED (ZQ) blocked'
  );

  // Dynamic country isolation guards work for dynamically registered PT & ZZ without hardcoded exceptions
  assert(
    isServiceAreaForCountry('portugal', { code: 'sa-pt-lisbon', country_code: 'PT' }) &&
      !isServiceAreaForCountry('portugal', { code: 'sa-belgrade-001', country_code: 'RS' }) &&
      isRecommendationForCountry('portugal', { id: 'pt-01', country_code: 'PT', title: 'Sintra Palace' }) &&
      !isRecommendationForCountry('portugal', { id: 'rs-01', country_code: 'RS', title: 'Belgrade Fortress' }) &&
      isMadeInProductForCountry('zedland', { id: 'mis-zz-honey', country_code: 'ZZ' }) &&
      !isMadeInProductForCountry('serbia', { id: 'mis-zz-honey', country_code: 'ZZ' }) &&
      !isRecommendationForCountry('unknown-country', { id: 'rs-01', country_code: 'RS' }),
    'Dynamic isolation guards isolate PT and ZZ cleanly and fail closed on unregistered targets'
  );

  // Conflict detection in inferCountryFromInquiry
  assert(
    inferCountryFromInquiry({ country_code: 'HR', country_id: 'montenegro' }) === null &&
      inferCountryFromInquiry({ country_code: 'RS', service_area_id: 'sa-hr-dubrovnik-south' }) === null &&
      inferCountryFromInquiry({ country_code: 'PT', recommendation_id: 'pt-01' }) === 'portugal' &&
      inferCountryFromCanonicalRegion('sa-zz-central') === 'zedland' &&
      inferCountryFromCanonicalRegion('sa-pt-douro') === 'portugal',
    'inferCountryFromInquiry fails closed (null) on cross-field conflicts and dynamically resolves PT/ZZ'
  );

  // ── 3. Taxonomy Store: Schema-Safe Bounded Pagination & Ownership ────────────
  console.log('\n3. Taxonomy Store: Verified Columns, Deterministic Pagination (>200 rows) & Fail-Closed Errors');

  // Build 245 synthetic service_areas rows across multiple countries (exceeds old limit(200))
  const totalSyntheticRows = 245;
  const syntheticDbRows: Array<Record<string, any>> = [];
  for (let i = 1; i <= totalSyntheticRows; i++) {
    const padded = String(i).padStart(4, '0');
    const cc = i <= 60 ? 'RS' : i <= 120 ? 'ME' : i <= 180 ? 'HR' : i <= 230 ? 'HU' : 'PT';
    syntheticDbRows.push({
      id: `00000000-0000-0000-0000-00000000${padded}`,
      code: cc === 'RS' && i === 1 ? 'sa-belgrade-001' : `sa-${cc.toLowerCase()}-region-${padded}`,
      name_en: `${cc} Region ${padded}`,
      country_code: cc,
    });
  }

  const recordedSelects: string[] = [];
  const recordedOrders: Array<{ col: string; ascending: boolean }> = [];
  const recordedRanges: Array<[number, number]> = [];
  const recordedEqs: Array<[string, string]> = [];

  function makeMockSupabase(rows: Array<Record<string, any>>, opts?: { failOnPage?: number; dropCountryCodeOnRow?: number; duplicateBoundary?: boolean }) {
    let callIdx = 0;
    return {
      from: (table: string) => {
        let filterCountry: string | null = null;
        const builder: any = {
          select: (cols: string) => {
            if (table === 'service_areas') recordedSelects.push(cols);
            return builder;
          },
          order: (col: string, cfg?: { ascending?: boolean }) => {
            if (table === 'service_areas') recordedOrders.push({ col, ascending: cfg?.ascending !== false });
            return builder;
          },
          eq: (col: string, val: string) => {
            if (table === 'service_areas') {
              recordedEqs.push([col, val]);
              if (col === 'country_code') filterCountry = val;
            }
            return builder;
          },
          range: async (from: number, to: number) => {
            callIdx++;
            if (table === 'service_areas') recordedRanges.push([from, to]);
            if (opts?.failOnPage && callIdx === opts.failOnPage) {
              return { data: null, error: { message: 'simulated page error' } };
            }
            let filtered = filterCountry
              ? rows.filter((r) => String(r.country_code || '').toUpperCase() === filterCountry)
              : [...rows];
            filtered.sort((a, b) => String(a.id).localeCompare(String(b.id)));
            let slice = filtered.slice(from, to + 1).map((r) => ({ ...r }));
            if (opts?.duplicateBoundary && from > 0 && filtered[from - 1]) {
              slice = [{ ...filtered[from - 1] }, ...slice.slice(0, slice.length - 1)];
            }
            if (opts?.dropCountryCodeOnRow !== undefined) {
              const target = slice.find((_, idx) => from + idx === opts.dropCountryCodeOnRow);
              if (target) delete target.country_code;
            }
            return { data: slice, error: null };
          },
          limit: async (_n: number) => {
            if (table === 'languages') {
              return { data: [{ id: 'lang-en-1', code: 'en', name: 'English' }], error: null };
            }
            if (table === 'capabilities') {
              return { data: [], error: null };
            }
            return { data: rows.slice(0, _n), error: null };
          },
        };
        return builder;
      },
    };
  }

  const pageRes = await fetchPaginatedServiceAreas(makeMockSupabase(syntheticDbRows), { pageSize: 100, maxPages: 10 });
  assert(
    pageRes.ok &&
      !pageRes.incomplete &&
      pageRes.pagesFetched === 3 &&
      pageRes.rows.length === 245 &&
      recordedSelects.every((s) => !s.includes('is_active') && s.includes('id') && s.includes('country_code')) &&
      recordedOrders.every((o) => o.col === 'id' && o.ascending === true) &&
      recordedRanges.length === 3 &&
      recordedRanges[0][0] === 0 &&
      recordedRanges[0][1] === 99 &&
      recordedRanges[2][0] === 200 &&
      recordedRanges[2][1] === 299,
    'fetchPaginatedServiceAreas paginates 245 rows across 3 pages ordered by id, NEVER selecting is_active'
  );

  // Country-scoped pagination filter
  const ptScopedRes = await fetchPaginatedServiceAreas(makeMockSupabase(syntheticDbRows), {
    countryCode: 'PT',
    pageSize: 10,
    maxPages: 10,
  });
  assert(
    ptScopedRes.ok &&
      ptScopedRes.rows.length === 15 &&
      ptScopedRes.rows.every((r) => r.country_code === 'PT') &&
      recordedEqs.some(([c, v]) => c === 'country_code' && v === 'PT'),
    'fetchPaginatedServiceAreas supports country-scoped .eq(country_code, PT) query across pages'
  );

  // Fail closed on query error, missing required column, and maxPages truncation
  const errPageRes = await fetchPaginatedServiceAreas(makeMockSupabase(syntheticDbRows, { failOnPage: 2 }), {
    pageSize: 100,
    maxPages: 10,
  });
  const missingColRes = await fetchPaginatedServiceAreas(makeMockSupabase(syntheticDbRows, { dropCountryCodeOnRow: 3 }), {
    pageSize: 100,
    maxPages: 10,
  });
  const truncatedRes = await fetchPaginatedServiceAreas(makeMockSupabase(syntheticDbRows), {
    pageSize: 100,
    maxPages: 2,
  });
  assert(
    !errPageRes.ok &&
      errPageRes.incomplete &&
      !missingColRes.ok &&
      missingColRes.incomplete &&
      !truncatedRes.ok &&
      truncatedRes.incomplete,
    'fetchPaginatedServiceAreas fails closed with incomplete=true on query error, missing column, or pagination bound truncation'
  );

  // Ownership mismatch rejection + injected is_active=false honored without SQL querying is_active
  const groupedMixed = groupServiceAreaRowsByCountry([
    { id: 'pt-valid-1', code: 'sa-pt-lisbon', name_en: 'Lisbon', country_code: 'PT' },
    { id: 'pt-inactive-2', code: 'sa-pt-douro', name_en: 'Douro', country_code: 'PT', is_active: false },
    { id: 'spoofed-cross-1', code: 'sa-hr-dubrovnik-south', name_en: 'Dubrovnik', country_code: 'RS' },
    { id: 'missing-cc-1', code: 'sa-belgrade-001', name_en: 'Belgrade', country_code: null },
  ]);
  const ptTax: TaxonomyCache = {
    defaultLanguageId: 'lang-en-1',
    defaultServiceAreaId: 'pt-valid-1',
    defaultCapabilityIds: [],
    serviceAreasByCountry: groupedMixed,
    availableCapabilities: [],
    availableLanguages: [{ id: 'lang-en-1', code: 'en', name: 'English' }],
    isLoaded: true,
    isIncomplete: false,
    loadError: null,
  };
  assert(
    groupedMixed.RS === undefined &&
      groupedMixed.PT?.length === 2 &&
      resolveServiceAreaIdForCountry('PT', 'sa-pt-lisbon', ptTax) === 'pt-valid-1' &&
      resolveServiceAreaIdForCountry('PT', 'sa-pt-douro', ptTax) === null,
    'groupServiceAreaRowsByCountry rejects cross-country ownership mismatch and honors injected is_active=false'
  );

  // bootstrapTaxonomy end-to-end with stubbed Supabase (>200 rows) + fail-closed on incomplete
  resetTaxonomyCacheForTesting();
  const bootOk = await bootstrapTaxonomy({
    pageSize: 100,
    maxPages: 10,
    supabaseClientOverride: makeMockSupabase(syntheticDbRows),
  });
  assert(
    bootOk.isLoaded &&
      !bootOk.isIncomplete &&
      bootOk.serviceAreasByCountry.PT?.length === 15 &&
      bootOk.serviceAreasByCountry.RS?.length === 60,
    'bootstrapTaxonomy loads all 245 rows cleanly without truncation'
  );

  resetTaxonomyCacheForTesting();
  const bootTrunc = await bootstrapTaxonomy({
    pageSize: 100,
    maxPages: 2,
    supabaseClientOverride: makeMockSupabase(syntheticDbRows),
  });
  assert(
    !bootTrunc.isLoaded && bootTrunc.isIncomplete === true && Boolean(bootTrunc.loadError),
    'bootstrapTaxonomy refuses truncated dataset (isLoaded=false, isIncomplete=true)'
  );
  resetTaxonomyCacheForTesting();

  // Authorized non-public standalone/direct resolution for ZZ Zedland vs public denial
  const zzTax: TaxonomyCache = {
    defaultLanguageId: 'lang-en-1',
    defaultServiceAreaId: 'zz-area-1',
    defaultCapabilityIds: [],
    serviceAreasByCountry: {
      ZZ: [{ id: 'zz-area-1', code: 'sa-zz-central', nameEn: 'Zedland Central', countryCode: 'ZZ', isActive: true }],
    },
    availableCapabilities: [],
    availableLanguages: [{ id: 'lang-en-1', code: 'en', name: 'English' }],
    isLoaded: true,
    isIncomplete: false,
    loadError: null,
  };
  assert(
    resolveServiceAreaIdForCountry('ZZ', 'sa-zz-central', zzTax) === null &&
      resolveStandaloneCountryServiceAreaId('ZZ', 'sa-zz-central', zzTax) === null &&
      resolveServiceAreaIdForCountry('ZZ', 'sa-zz-central', zzTax, { allowNonPublic: true }) === 'zz-area-1' &&
      resolveStandaloneCountryServiceAreaId('ZZ', undefined, zzTax, { allowNonPublic: true }) === 'zz-area-1',
    'ZZ Zedland service area blocked for public routing and allowed only when allowNonPublic=true'
  );

  // ── 4. Studio Country Scope Service: Strict Fail-Closed Authority (AUD-059) ──
  console.log('\n4. Studio Country Scope Service: Strict Fail-Closed Authority & Dynamic Seeds (AUD-059)');

  const fbSuper = buildFallbackStudioCountryScope('Super Admin');
  const fbCurator = buildFallbackStudioCountryScope('Curator');
  assert(
    fbSuper.authenticated === false &&
      fbSuper.isSuperAdmin === false &&
      fbSuper.isCreator === false &&
      fbSuper.isDesignatedSuccessor === false &&
      fbSuper.allowedCountries.length === 0 &&
      fbSuper.source === 'local_fallback' &&
      fbSuper.migrationPending === true &&
      fbCurator.authenticated === false &&
      fbCurator.isSuperAdmin === false &&
      fbCurator.allowedCountries.length === 0,
    'buildFallbackStudioCountryScope strictly fails closed for both Super Admin and Curator (zero fabricated RS or Super Admin)'
  );

  const scopeRpcError = await fetchMyStudioCountryScope('Super Admin', {
    supabaseClientOverride: {
      rpc: async () => ({ data: null, error: { message: 'RPC unavailable' } }),
    },
  });
  const scopeMalformed = await fetchMyStudioCountryScope('Super Admin', {
    supabaseClientOverride: {
      rpc: async () => ({ data: { not_valid: true }, error: null }),
    },
  });
  const scopeContradictory = await fetchMyStudioCountryScope('Super Admin', {
    supabaseClientOverride: {
      rpc: async () => ({
        data: { authenticated: false, is_super_admin: true, allowed_countries: [{ country_code: 'RS' }] },
        error: null,
      }),
    },
  });
  const scopeUnauthClean = await fetchMyStudioCountryScope('Super Admin', {
    supabaseClientOverride: {
      rpc: async () => ({
        data: { authenticated: false, is_super_admin: false, allowed_countries: [] },
        error: null,
      }),
    },
  });
  assert(
    !scopeRpcError.authenticated &&
      !scopeRpcError.isSuperAdmin &&
      scopeRpcError.allowedCountries.length === 0 &&
      !scopeMalformed.authenticated &&
      !scopeMalformed.isSuperAdmin &&
      scopeMalformed.allowedCountries.length === 0 &&
      !scopeContradictory.authenticated &&
      !scopeContradictory.isSuperAdmin &&
      scopeContradictory.allowedCountries.length === 0 &&
      !scopeUnauthClean.authenticated &&
      !scopeUnauthClean.isSuperAdmin &&
      scopeUnauthClean.allowedCountries.length === 0,
    'fetchMyStudioCountryScope fails closed on RPC error, malformed payload, contradictory unauth payload, and unauth session'
  );

  // Authentication != authorization: authenticated user with empty allowed_countries & client role='Super Admin' CANNOT elevate!
  const scopeAuthNoPerms = await fetchMyStudioCountryScope('Super Admin', {
    supabaseClientOverride: {
      rpc: async () => ({
        data: {
          authenticated: true,
          is_super_admin: false,
          is_creator: false,
          is_designated_successor: false,
          allowed_countries: [],
        },
        error: null,
      }),
    },
  });
  assert(
    scopeAuthNoPerms.authenticated === true &&
      scopeAuthNoPerms.isSuperAdmin === false &&
      scopeAuthNoPerms.allowedCountries.length === 0 &&
      scopeAuthNoPerms.source === 'supabase',
    'Authentication != authorization: client role="Super Admin" CANNOT elevate server is_super_admin=false or empty allowed_countries'
  );

  // Legitimate server-granted scope preserves exact country grants & separate canPublishPublic flag
  const scopeServerGranted = await fetchMyStudioCountryScope('Curator', {
    supabaseClientOverride: {
      rpc: async () => ({
        data: {
          authenticated: true,
          is_super_admin: false,
          is_creator: false,
          allowed_countries: [
            {
              country_code: 'PT',
              slug: 'portugal',
              name_en: 'Portugal',
              public_launch_status: 'LIVE',
              allow_franchise_direct_publish: false,
              can_publish_public: false,
              assigned_role: 'country_editor',
            },
            {
              country_code: 'ZZ',
              slug: 'zedland',
              name_en: 'Zedland',
              public_launch_status: 'STUDIO_DRAFT',
              is_test_country: true,
              allow_franchise_direct_publish: false,
              can_publish_public: true,
              assigned_role: 'country_lead',
            },
          ],
        },
        error: null,
      }),
    },
  });
  assert(
    scopeServerGranted.authenticated === true &&
      scopeServerGranted.isSuperAdmin === false &&
      scopeServerGranted.allowedCountries.length === 2 &&
      scopeServerGranted.allowedCountries[0].countryCode === 'PT' &&
      scopeServerGranted.allowedCountries[0].canPublishPublic === false &&
      scopeServerGranted.allowedCountries[1].countryCode === 'ZZ' &&
      scopeServerGranted.allowedCountries[1].isTestCountry === true &&
      scopeServerGranted.allowedCountries[1].canPublishPublic === true,
    'fetchMyStudioCountryScope honors authoritative server-granted countries and separate canPublishPublic flags'
  );

  // Dynamic registry service area seeds (no hardcoded country exceptions for ZZ, PT, XA)
  const zzSeeds = getCountryServiceAreaSeeds('ZZ');
  const ptSeeds = getCountryServiceAreaSeeds('PT');
  const xaSeeds = getCountryServiceAreaSeeds('XA');
  const unknownSeeds = getCountryServiceAreaSeeds('XX');
  assert(
    zzSeeds.length === 1 &&
      zzSeeds[0].code === 'sa-zz-central' &&
      ptSeeds.length === 2 &&
      ptSeeds[0].code === 'sa-pt-lisbon' &&
      xaSeeds.length === 1 &&
      xaSeeds[0].code === 'sa-xa-harbor' &&
      unknownSeeds.length === 0,
    'getCountryServiceAreaSeeds dynamically loads registered service areas for ZZ, PT, XA and returns [] for unknown'
  );

  // ── 5. Inquiry Country Routing Validation & submitInquiry Fail-Closed ────────
  console.log('\n5. Inquiry Country Routing Validation & submitInquiry Fail-Closed Behavior');

  const routePtOk = validateInquiryCountryRouting({
    providedCountryCode: 'PT',
    recommendation: { id: 'pt-01', title: 'Sintra', countryCode: 'PT', serviceAreaId: 'sa-pt-lisbon' },
  });
  const routeRsAliasOk = validateInquiryCountryRouting({
    providedCountryCode: 'RS',
    recommendation: { id: 'rs-02', title: 'Novi Sad', countryCode: 'RS', serviceAreaId: 'sa-vojvodina' },
  });
  const routeHrAliasOk = validateInquiryCountryRouting({
    providedCountryCode: 'HR',
    recommendation: { id: 'hr-03', title: 'Rovinj', countryCode: 'HR', serviceAreaId: 'sa-hr-istria-rovinj' },
  });
  assert(
    routePtOk.ok &&
      routePtOk.countryCode === 'PT' &&
      routePtOk.normalizedServiceAreaCode === 'sa-pt-lisbon' &&
      routeRsAliasOk.ok &&
      routeRsAliasOk.normalizedServiceAreaCode === 'sa-novisad-002' &&
      routeHrAliasOk.ok &&
      routeHrAliasOk.normalizedServiceAreaCode === 'sa-hr-istria',
    'validateInquiryCountryRouting accepts LIVE dynamic PT, RS alias sa-vojvodina, and HR alias sa-hr-istria-rovinj'
  );

  const routeMissing = validateInquiryCountryRouting({ recommendation: { id: 'opaque-xyz', title: 'Mystery' } });
  const routeUnknown = validateInquiryCountryRouting({ providedCountryCode: 'XX', recommendation: { id: 'xx-1' } });
  const routeConflict = validateInquiryCountryRouting({
    providedCountryCode: 'HR',
    recommendation: { id: 'me-1', countryCode: 'ME', title: 'Kotor' },
  });
  const routeSaConflict = validateInquiryCountryRouting({
    providedCountryCode: 'HR',
    recommendation: { id: 'hr-1', countryCode: 'HR', serviceAreaId: 'sa-vojvodina' },
  });
  const routeDraftEs = validateInquiryCountryRouting({
    providedCountryCode: 'ES',
    recommendation: { id: 'es-1', countryCode: 'ES', title: 'Madrid' },
  });
  const routeTestZz = validateInquiryCountryRouting({
    providedCountryCode: 'ZZ',
    recommendation: { id: 'zz-1', countryCode: 'ZZ', serviceAreaId: 'sa-zz-central' },
  });
  const routeSuspended = validateInquiryCountryRouting({
    providedCountryCode: 'ZQ',
    recommendation: { id: 'zq-1', countryCode: 'ZQ' },
  });

  assert(
    !routeMissing.ok &&
      !routeUnknown.ok &&
      !routeConflict.ok &&
      routeConflict.reason === 'CONFLICTING_COUNTRY' &&
      !routeSaConflict.ok &&
      routeSaConflict.reason === 'SERVICE_AREA_COUNTRY_CONFLICT' &&
      !routeDraftEs.ok &&
      routeDraftEs.reason === 'INACTIVE_OR_NON_PUBLIC_COUNTRY' &&
      !routeTestZz.ok &&
      routeTestZz.reason === 'TEST_COUNTRY_BLOCKED_PUBLIC' &&
      !routeSuspended.ok &&
      routeSuspended.reason === 'INACTIVE_OR_NON_PUBLIC_COUNTRY',
    'validateInquiryCountryRouting rejects missing, unknown, conflicting, cross-country service-area, draft ES, test ZZ, and suspended ZQ'
  );

  // Runtime submitInquiry test: blocked country MUST fail closed BEFORE writing local inquiry storage!
  const beforeCount = getAllInquiriesV2().length;
  const blockedZzSubmit = await submitInquiry({
    countryCode: 'ZZ',
    recommendation: {
      id: 'zz-rec-01',
      dbId: '11111111-1111-1111-1111-111111111111',
      title: 'Zedland Palace',
      countryCode: 'ZZ',
      serviceAreaId: 'sa-zz-central',
    } as any,
    visitorName: 'Test Visitor',
    visitorNotes: 'Test inquiry',
    preferredDate: '2026-08-15',
    preferredTime: '10:00',
  });
  const blockedConflictSubmit = await submitInquiry({
    countryCode: 'HR',
    recommendation: {
      id: 'rs-rec-01',
      dbId: '22222222-2222-2222-2222-222222222222',
      title: 'Belgrade Walk',
      countryCode: 'RS',
      serviceAreaId: 'sa-belgrade-001',
    } as any,
    visitorName: 'Test Visitor',
    visitorNotes: 'Conflict inquiry',
    preferredDate: '2026-08-15',
    preferredTime: '10:00',
  });
  const afterCount = getAllInquiriesV2().length;
  assert(
    blockedZzSubmit.success === false &&
      Boolean(blockedZzSubmit.error?.startsWith('COUNTRY_ROUTING_BLOCKED:')) &&
      blockedConflictSubmit.success === false &&
      Boolean(blockedConflictSubmit.error?.startsWith('COUNTRY_ROUTING_BLOCKED:')) &&
      afterCount === beforeCount,
    'submitInquiry fails closed BEFORE local storage write or network dispatch on public ZZ test country and country conflict'
  );

  // ── 6. Ninth Synthetic Country ZZ Zedland Isolation & Package 1 Inheritance ──
  console.log('\n6. ZZ Zedland Public Isolation & Package 1 Handshake Inheritance');

  const publicLiveCodes = getLivePublicCountries().map((c) => c.countryCode);
  setPersistedCountryId('zedland');
  const persistedAfterZz = getPersistedCountryId();
  assert(
    !publicLiveCodes.includes('ZZ') &&
      !publicLiveCodes.includes('ES') &&
      !publicLiveCodes.includes('ZQ') &&
      !publicLiveCodes.includes('XA') &&
      persistedAfterZz !== 'zedland',
    'ZZ Zedland (and ES/ZQ/XA) are excluded from public live selector and cannot be persisted as public country'
  );

  // Verify ZZ Zedland inherits Package 1 explicit-null cache clearing & strict proposal identity matching
  const zzInqId = 'zz-pkg1-inherit-inq-001';
  saveInquiryRecordV2({
    local_queue_id: 'local_zz_1',
    server_inquiry_id: zzInqId,
    recommendation_id: 'zz-rec-01',
    recommendation_title: 'Zedland Central Walk',
    visitor_name: 'Zed Visitor',
    visitor_notes: 'Inherited handshake test',
    requested_start_at: '2026-09-01T10:00:00.000Z',
    requested_end_at: '2026-09-01T12:00:00.000Z',
    preferred_date: '2026-09-01',
    preferred_time: '10:00',
    status: 'submitted',
    is_server_authoritative: true,
    created_at: new Date().toISOString(),
    client_request_id: 'req-zz-1',
    country_id: 'zedland',
    country_code: 'ZZ' as any,
  });
  // Malformed proposal missing response_id is rejected on ZZ (Package 1 Safeguard 4 inheritance)
  const malformedRejected =
    updateInquiryCachedProposalV2(zzInqId, {
      match_id: 'match-zz-1',
      response_id: '',
      partner_name: 'Zedland Guide',
    } as any) === false;

  const storedOk = updateInquiryCachedProposalV2(zzInqId, {
    schema_version: 1,
    response_id: 'resp-zz-1',
    match_id: 'match-zz-1',
    partner_id: 'partner-zz-1',
    partner_name: 'Zedland Guide',
    message: 'Zedland partner proposal ready.',
    partner_intro: 'Authentic Zedland partner intro',
    contact_phone: '+999 123 456',
    contact_email: 'guide@zedland.test',
    proposed_start_at: '2026-09-01T10:00:00.000Z',
    proposed_end_at: '2026-09-01T12:00:00.000Z',
    price_amount: 120,
    price_currency: 'EUR',
  } as any);
  // Explicit server null clears cached sensitive partner fields on ZZ too
  const nullClearedOk = updateInquiryCachedProposalV2(zzInqId, {
    schema_version: 1,
    response_id: 'resp-zz-1',
    match_id: 'match-zz-1',
    partner_id: 'partner-zz-1',
    partner_name: 'Zedland Guide',
    message: 'Zedland partner proposal updated.',
    partner_intro: null,
    contact_phone: null,
    contact_email: null,
    proposed_start_at: '2026-09-01T10:00:00.000Z',
    proposed_end_at: '2026-09-01T12:00:00.000Z',
    price_amount: 120,
    price_currency: 'EUR',
  } as any);
  const zzCachedAfterNull = getCachedProposalByServerId(zzInqId);
  const zzIsolationCheck =
    isInquiryForCountry('zedland', { country_code: 'ZZ', recommendation_id: 'zz-rec-01' }) &&
    !isInquiryForCountry('serbia', { country_code: 'ZZ', recommendation_id: 'zz-rec-01' });
  removeInquiryById(zzInqId);
  assert(
    malformedRejected &&
      storedOk &&
      nullClearedOk &&
      zzIsolationCheck &&
      zzCachedAfterNull !== null &&
      !zzCachedAfterNull.partner_intro &&
      !zzCachedAfterNull.contact_phone &&
      !zzCachedAfterNull.contact_email,
    'ZZ Zedland inherits Package 1 Safeguard 4 (empty-id rejection), explicit-null sensitive field clearing, and strict country isolation'
  );

  // ── 7. partnerBadgeStorage Dynamic Country Resolution & Node/tsx Guard ─────
  console.log('\n7. partnerBadgeStorage Dynamic Country Resolution & Node/tsx Harness Compatibility');

  safeStorage.clear();
  partnerSessionStorage.savePartnerSession({
    sessionToken: 'tok-pt-1',
    partnerId: 'pt-partner-001',
    publicCode: 'PT01',
    name: 'Lisbon Heritage',
    countryCode: 'PT',
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    createdAt: new Date().toISOString(),
  });
  safeStorage.setItem(
    'idemo_pe_partner_attention_v1',
    JSON.stringify([
      {
        inquiry_id: 'pe-pt-1',
        country_code: 'PT',
        partner_key: 'pt-partner-001',
        status: 'submitted',
      },
      {
        inquiry_id: 'pe-rs-1',
        country_code: 'RS',
        partner_key: 'pt-partner-001',
        status: 'submitted',
      },
    ])
  );

  let badgeThrew = false;
  let ptHasBadge = false;
  let hrHasBadge = false;
  let unknownHasBadge = false;
  try {
    ptHasBadge = checkAnyPartnerUnseenBadge('portugal');
    hrHasBadge = checkAnyPartnerUnseenBadge('croatia');
    unknownHasBadge = checkAnyPartnerUnseenBadge('nonexistent_country');
  } catch {
    badgeThrew = true;
  }
  partnerSessionStorage.clearPartnerSession();
  safeStorage.clear();

  assert(
    !badgeThrew && ptHasBadge === true && hrHasBadge === false && unknownHasBadge === false,
    'checkAnyPartnerUnseenBadge dynamically resolves PT, isolates HR, fails closed on unknown (no RS default), and runs safely under Node/tsx'
  );

  // ── 8. Supplemental Static Verification of Scope Contracts ──────────────────
  console.log('\n8. Supplemental Static Verification (No Hardcoded 4-Country Maps or SQL is_active)');

  const planCardSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/PlanCard.tsx'), 'utf8');
  const badgeSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/partnerBadgeStorage.ts'), 'utf8');
  const inquirySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/inquiryService.ts'), 'utf8');
  const taxonomySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/taxonomyStore.ts'), 'utf8');

  assert(
    !planCardSrc.includes("const codeMap = { serbia: 'RS', montenegro: 'ME', croatia: 'HR', hungary: 'HU' }") &&
      !badgeSrc.includes("countryCodeMap[activeCountry] || 'RS'") &&
      !inquirySrc.includes("countryCodeMap[inferredCountryId] ||\n    'RS'"),
    'Removed hardcoded 4-country maps and silent RS defaults from PlanCard.tsx, partnerBadgeStorage.ts, and inquiryService.ts',
    'STATIC-SUPPLEMENT'
  );

  assert(
    !/\.select\([^)]*is_active/i.test(taxonomySrc) && !/\.eq\(\s*['"]is_active['"]/i.test(taxonomySrc),
    'taxonomyStore.ts never selects or filters non-existent SQL column is_active on public.service_areas',
    'STATIC-SUPPLEMENT'
  );

  // Confirm built-in COUNTRIES baseline remains intact
  assert(
    COUNTRIES.map((c) => c.countryCode).join(',') === 'RS,ME,HR,HU' && findCountryConfigStrict('RS')?.countryCode === 'RS',
    'Operational built-in COUNTRIES baseline (RS, ME, HR, HU) preserved unchanged'
  );

  console.log(
    `\n=== PACKAGE 2 TEST SUMMARY: ${passed} PASSED, ${failed} FAILED (Runtime: ${runtimeChecks}, Static-Supplement: ${staticSupplementChecks}) ===\n`
  );
  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Package 2 test suite crashed:', err);
  process.exit(1);
});
