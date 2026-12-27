/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Universal Studio Country Onboarding & Step 5 Isolation Test Suite
 * Governance Version: 1.2 (Creator-Approved Single Test File for Priorities 1–4)
 *
 * Covers:
 *   Priority 1 — Scoped loadRecommendations fail-closed country isolation,
 *                registered-country enforcement, schema-retry predicate retention,
 *                returned-row country equality, public unscoped LIVE fallback preservation,
 *                and StudioAddCountryWizard / StudioLayout isolation wiring.
 *   Priority 2 — Universal package preflight summary & ready-only subset staging
 *                (0/30, 3/30, 26/30, 30/30; grouped reasons & exact keys; fatal package
 *                integrity rejection; full working file preservation; zero fabrication).
 *   Priority 3 — Country-agnostic custom metadata validation, permanent ZZ test-only lock,
 *                and authoritative DB + local resumable draft merging.
 *   Priority 4 — Step 6 media ZIP preflight guardrails (saved keys required, cross-country
 *                rejection, already-approved protection) & Step 6 drawer/blocker jump wiring.
 *
 * Strictly local, zero live DB/Edge probes, zero real uploads/approvals/notifications.
 */

import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { zipSync, strToU8 } from 'fflate';
import type { CountryOnboardingWizardDraft } from '../lib/countryOnboardingSelfService';
import type { PersistedRecMediaSnapshot } from '../lib/bulkCountryMediaImport';
import type { Recommendation } from '../types';

// Stub Vite static image asset imports (.jpg/.png/.webp/.svg) under Node/tsx runtime
registerHooks({
  load(url, context, nextLoad) {
    if (/\.(?:jpg|jpeg|png|webp|svg|gif)(?:\?.*)?$/i.test(url)) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export default ${JSON.stringify('/assets/test-stub-image.webp')};`,
      };
    }
    return nextLoad(url, context);
  },
});

let passed = 0;
let failed = 0;

function assert(condition: unknown, label: string, detail?: string): void {
  if (condition) {
    passed += 1;
    console.log(`  PASS: ${label}`);
  } else {
    failed += 1;
    console.error(`  FAIL: ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

// ============================================================================
// Minimal browser-like shims for Node/tsx execution
// ============================================================================
const memoryStore = new Map<string, string>();
if (typeof (globalThis as any).window === 'undefined') {
  (globalThis as any).window = globalThis;
}
if (typeof (globalThis as any).localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (k: string) => (memoryStore.has(k) ? memoryStore.get(k)! : null),
    setItem: (k: string, v: string) => {
      memoryStore.set(k, String(v));
    },
    removeItem: (k: string) => {
      memoryStore.delete(k);
    },
    clear: () => memoryStore.clear(),
    key: (i: number) => Array.from(memoryStore.keys())[i] ?? null,
    get length() {
      return memoryStore.size;
    },
  };
}
let simulatedOnline = true;
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: {
    get onLine() {
      return simulatedOnline;
    },
  },
});

const LIVE_CACHE_KEY = 'idemo_last_known_live_recs_v2';

function makeMinimalLiveRec(id: string, countryCode: string, title: string, location: string): Recommendation {
  return {
    id,
    countryCode,
    title,
    tagline: `${title} tagline`,
    shortDescription: `${title} short description`,
    longDescription: `${title} long description`,
    location,
    category: 'nature',
    tags: ['heritage'],
    image: `/assets/${countryCode.toLowerCase()}/${id}.webp`,
    isPublished: true,
    publicationStatus: 'PUBLISHED',
    coordinates: { lat: 42.5, lng: 19.2 },
    duration: '2h',
    bestTimeToVisit: 'Morning',
    insiderTip: 'Arrive early',
    moodX: 0,
    moodY: 0,
    energy: 'calm',
  } as unknown as Recommendation;
}

function makeDbRow(id: string, countryCode: string, title: string, location: string, lat = 41.0, lng = 28.9) {
  return {
    id,
    source_id: id,
    country_code: countryCode,
    title_en: title,
    title_sr: title,
    short_description_en: `${title} short description`,
    long_description_en: `${title} long description`,
    location_en: location,
    category: 'Culture',
    moods: ['editorial'],
    image_url: '',
    latitude: lat,
    longitude: lng,
    is_published: false,
    coordinate_x: 0,
    coordinate_y: 0,
    duration: '2h',
    metadata: {
      mandatory_roots: id.endsWith('-01'),
    },
  };
}

interface MockQueryRecord {
  table: string;
  selectCols: string;
  eqFilters: Array<[string, any]>;
}

function makeMockSupabase(
  handler: (query: MockQueryRecord) => Promise<{ data: any; error: any }>
) {
  const queries: MockQueryRecord[] = [];
  const client = {
    from(table: string) {
      const rec: MockQueryRecord = { table, selectCols: '', eqFilters: [] };
      const chain: any = {
        select(cols: string) {
          rec.selectCols = cols;
          return chain;
        },
        eq(col: string, val: any) {
          rec.eqFilters.push([col, val]);
          return chain;
        },
        order() {
          return chain;
        },
        then(resolve: any, reject: any) {
          queries.push({
            table: rec.table,
            selectCols: rec.selectCols,
            eqFilters: [...rec.eqFilters],
          });
          return handler(rec).then(resolve, reject);
        },
      };
      return chain;
    },
  };
  return { client, queries };
}

function buildValidPackage(
  countryCode: string,
  count: number,
  options?: {
    serviceAreaId?: string;
    missingCoordsKeys?: Set<string>;
    missingRegionKeys?: Set<string>;
    missingEnTitleKeys?: Set<string>;
    rootsCount?: number;
    mutateRaw?: (pkg: any) => void;
  }
) {
  const cc = countryCode.toUpperCase();
  const area = options?.serviceAreaId ?? `${cc.toLowerCase()}_capital_region`;
  const rootsCount = options?.rootsCount ?? Math.min(5, count);
  const recommendations = Array.from({ length: count }, (_, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const key = `${cc}-${num}`;
    const missingCoords = options?.missingCoordsKeys?.has(key) ?? false;
    const missingRegion = options?.missingRegionKeys?.has(key) ?? false;
    const missingTitle = options?.missingEnTitleKeys?.has(key) ?? false;
    return {
      key,
      serviceAreaId: missingRegion ? null : area,
      mandatoryRoots: idx < rootsCount,
      category: 'Cultural & Heritage',
      tags: ['editorial', 'heritage'],
      coordinates: missingCoords
        ? { lat: null, lng: null }
        : { lat: 38.5 + idx * 0.05, lng: 27.1 + idx * 0.05 },
      translations: {
        en: {
          title: missingTitle ? '' : `${cc} Editorial Place ${num}`,
          tagline: `Authentic highlight ${num}`,
          shortDescription: `Verified editorial summary for ${key}.`,
          longDescription: `Extended visitor context for ${key}.`,
          location: `${cc} Region ${num}`,
        },
      },
      sources: ['https://official.example.org/place'],
    };
  });

  const pkg: any = {
    format: 'IDEMO-country-draft-v1',
    countryCode: cc,
    mode: 'draft',
    recommendations,
  };
  if (options?.mutateRaw) {
    options.mutateRaw(pkg);
  }
  return pkg;
}

/** Minimal valid RIFF....WEBP binary header for ZIP media inspection tests */
function makeValidWebpBytes(seedByte = 1): Uint8Array {
  const bytes = new Uint8Array(64);
  bytes[0] = 0x52;
  bytes[1] = 0x49;
  bytes[2] = 0x46;
  bytes[3] = 0x46;
  bytes[4] = 56;
  bytes[8] = 0x57;
  bytes[9] = 0x45;
  bytes[10] = 0x42;
  bytes[11] = 0x50;
  bytes[12] = 0x56;
  bytes[13] = 0x50;
  bytes[14] = 0x38;
  bytes[15] = 0x20;
  bytes[20] = seedByte & 0xff;
  bytes[21] = (seedByte * 7) & 0xff;
  return bytes;
}

async function run(): Promise<void> {
  // Dynamically import after registerHooks so Vite image asset imports resolve cleanly under Node
  const { loadRecommendations } = await import('../lib/recommendationsLoader');
  const {
    buildReadyOnlyPatchPayload,
    mergeResumableCountryDrafts,
    summarizeCountryPackagePreflight,
    validateCustomCountryMetadata,
  } = await import('../lib/countryOnboardingSelfService');
  const { validateCountryDraftV1Locally } = await import('../lib/countryDraftImporter');
  const { inspectCountryMediaZip } = await import('../lib/bulkCountryMediaImport');
  const {
    buildDynamicCountryConfigFromDbRow,
    findCountryConfigStrict,
    getLivePublicCountries,
    registerDynamicCountryConfig,
  } = await import('../config/countries');
  const { safeStorage } = await import('../lib/safeStorage');

  console.log('\n=== IDEMO Universal Studio Country Onboarding & Step 5 Isolation Tests ===\n');

  // Register authorized STUDIO_DRAFT countries (ES, IT, GR, TR, future PT) and synthetic 9th ZZ (Zedland)
  const draftRegistrations = [
    { code: 'ES', slug: 'spain', name_en: 'Spain', currency_code: 'EUR', phone_prefix: '+34', default_locale: 'es', public_launch_status: 'STUDIO_DRAFT', is_test_country: false, config: { timeZone: 'Europe/Madrid' } },
    { code: 'IT', slug: 'italy', name_en: 'Italy', currency_code: 'EUR', phone_prefix: '+39', default_locale: 'it', public_launch_status: 'STUDIO_DRAFT', is_test_country: false, config: { timeZone: 'Europe/Rome' } },
    { code: 'GR', slug: 'greece', name_en: 'Greece', currency_code: 'EUR', phone_prefix: '+30', default_locale: 'el', public_launch_status: 'STUDIO_DRAFT', is_test_country: false, config: { timeZone: 'Europe/Athens' } },
    { code: 'TR', slug: 'turkey', name_en: 'Turkey', currency_code: 'TRY', phone_prefix: '+90', default_locale: 'tr', public_launch_status: 'STUDIO_DRAFT', is_test_country: false, config: { timeZone: 'Europe/Istanbul' } },
    { code: 'PT', slug: 'portugal', name_en: 'Portugal', currency_code: 'EUR', phone_prefix: '+351', default_locale: 'pt', public_launch_status: 'STUDIO_DRAFT', is_test_country: false, config: { timeZone: 'Europe/Lisbon' } },
    { code: 'ZZ', slug: 'zedland', name_en: 'Zedland', currency_code: 'EUR', phone_prefix: '+999', default_locale: 'en', public_launch_status: 'STUDIO_DRAFT', is_test_country: true, config: { timeZone: 'UTC' } },
  ];
  for (const row of draftRegistrations) {
    const built = buildDynamicCountryConfigFromDbRow(row);
    if (built) registerDynamicCountryConfig(built);
  }

  // Verify 4 LIVE countries remain intact & ZZ/drafts remain strictly non-public
  const livePublicCodes = getLivePublicCountries().map((c) => c.countryCode).sort();
  assert(
    JSON.stringify(livePublicCodes) === JSON.stringify(['HR', 'HU', 'ME', 'RS']),
    'P1-00: Public LIVE countries stay strictly RS/ME/HR/HU (ES/IT/GR/TR/PT/ZZ excluded from public selector)',
    `got ${JSON.stringify(livePublicCodes)}`
  );

  // Seed LIVE visitor cache with the exact leaked items observed in the Turkey bug (5 ME + 1 RS) + HR/HU
  const seededLiveCache: Recommendation[] = [
    makeMinimalLiveRec('me-pavlova-strana', 'ME', 'Pavlova Strana / Rijeka Crnojevica', 'Rijeka Crnojevica, Montenegro'),
    makeMinimalLiveRec('me-perast', 'ME', 'Perast', 'Boka Bay, Montenegro'),
    makeMinimalLiveRec('me-tara-canyon', 'ME', 'Tara Canyon', 'Durmitor, Montenegro'),
    makeMinimalLiveRec('me-meandri-cehotine', 'ME', 'Meandri Cehotine', 'Pljevlja, Montenegro'),
    makeMinimalLiveRec('me-grebaje-valley', 'ME', 'Grebaje Valley', 'Prokletije, Montenegro'),
    makeMinimalLiveRec('lovefest-vrnjacka-banja', 'RS', 'Lovefest, Vrnjacka Banja', 'Vrnjacka Banja, Serbia'),
    makeMinimalLiveRec('hr-rovinj', 'HR', 'Rovinj Old Town', 'Istria, Croatia'),
    makeMinimalLiveRec('hu-tokaj', 'HU', 'Tokaj Wine Cellars', 'Tokaj, Hungary'),
  ];
  safeStorage.setItem(LIVE_CACHE_KEY, JSON.stringify(seededLiveCache));
  const initialCacheSnapshot = safeStorage.getItem(LIVE_CACHE_KEY);

  // --------------------------------------------------------------------------
  // PRIORITY 1: Scoped loadRecommendations fail-closed isolation & public LIVE preservation
  // --------------------------------------------------------------------------
  console.log('Priority 1 — Scoped loadRecommendations Isolation & Public LIVE Fallback:');

  // 1.1 Turkey (TR) with 0 DB rows returns honest empty [] and NEVER leaks cached ME/RS rows
  {
    const { client, queries } = makeMockSupabase(async () => ({ data: [], error: null }));
    const res = await loadRecommendations({
      includeDraftsForCountryCode: 'TR',
      supabaseClientOverride: client,
    });
    const rows = res.data ?? [];
    assert(
      Array.isArray(res.data) && rows.length === 0 && res.error === null && res.isLive === true,
      'P1-01: TR with 0 DB rows returns honest empty [] with zero ME/RS cache leakage',
      `got len=${rows.length}, err=${res.error}, isLive=${res.isLive}`
    );
    assert(
      queries.length === 1 &&
        queries[0].eqFilters.some(([col, val]) => col === 'country_code' && val === 'TR'),
      'P1-02: TR scoped query explicitly filters .eq("country_code", "TR")'
    );
  }

  // 1.2 All 4 DRAFT (ES, IT, GR, TR), dynamic future (PT), and 9th synthetic (ZZ) return [] on 0 DB rows
  for (const cc of ['ES', 'IT', 'GR', 'TR', 'PT', 'ZZ']) {
    const { client } = makeMockSupabase(async () => ({ data: [], error: null }));
    const res = await loadRecommendations({
      includeDraftsForCountryCode: cc,
      supabaseClientOverride: client,
    });
    assert(
      Array.isArray(res.data) && res.data.length === 0 && res.error === null && res.isLive === true,
      `P1-03 (${cc}): 0 DB rows stays honestly empty with zero foreign leakage`
    );
  }

  // 1.3 Offline scoped draft load fails closed with honest offline error and zero LIVE fallback
  {
    simulatedOnline = false;
    const { client, queries } = makeMockSupabase(async () => ({ data: [], error: null }));
    const res = await loadRecommendations({
      includeDraftsForCountryCode: 'TR',
      supabaseClientOverride: client,
    });
    simulatedOnline = true;
    const rows = res.data ?? [];
    assert(
      Array.isArray(res.data) && rows.length === 0 && res.isLive === false && Boolean(res.error) && queries.length === 0,
      'P1-04: Offline scoped TR preview returns data=[] + honest error without querying or leaking LIVE cache',
      `got len=${rows.length}, err=${res.error}, queries=${queries.length}`
    );
  }

  // 1.4 DB query error & thrown exception on scoped draft fail closed with zero LIVE fallback
  {
    const { client: errClient } = makeMockSupabase(async () => ({
      data: null,
      error: { code: '42501', message: 'permission denied for table recommendations' },
    }));
    const resErr = await loadRecommendations({
      includeDraftsForCountryCode: 'ES',
      supabaseClientOverride: errClient,
    });
    assert(
      Array.isArray(resErr.data) && resErr.data.length === 0 && resErr.isLive === false && Boolean(resErr.error),
      'P1-05: Scoped DB error fails closed with data=[] and zero foreign fallback'
    );

    const { client: throwClient } = makeMockSupabase(async () => {
      throw new Error('ECONNRESET');
    });
    const resThrow = await loadRecommendations({
      includeDraftsForCountryCode: 'ZZ',
      supabaseClientOverride: throwClient,
    });
    assert(
      Array.isArray(resThrow.data) && resThrow.data.length === 0 && resThrow.isLive === false && Boolean(resThrow.error),
      'P1-06: Scoped network exception for ZZ fails closed with data=[] and zero fallback'
    );
  }

  // 1.5 Unregistered / unknown ISO codes (XX, ZQ, ZZZ) rejected immediately without DB query
  for (const unknownCc of ['XX', 'ZQ', 'ZZZ']) {
    const { client, queries } = makeMockSupabase(async () => ({
      data: [makeDbRow('me-1', 'ME', 'Leaked', 'Montenegro')],
      error: null,
    }));
    const res = await loadRecommendations({
      includeDraftsForCountryCode: unknownCc,
      supabaseClientOverride: client,
    });
    assert(
      Array.isArray(res.data) &&
        res.data.length === 0 &&
        res.isLive === false &&
        String(res.error || '').includes('UNREGISTERED_OR_UNAUTHORIZED_COUNTRY') &&
        queries.length === 0,
      `P1-07 (${unknownCc}): Arbitrary unregistered ISO syntax never authorizes access or queries DB`
    );
  }

  // 1.6 Schema-retry (42703) preserves .eq('country_code', cc) when retrying missing non-country column
  {
    let attempt = 0;
    const { client, queries } = makeMockSupabase(async () => {
      attempt += 1;
      if (attempt === 1) {
        return {
          data: null,
          error: { code: '42703', message: 'column recommendations.metadata does not exist' },
        };
      }
      return {
        data: [makeDbRow('TR-01', 'TR', 'Cappadocia Valley', 'Nevsehir, Turkey')],
        error: null,
      };
    });
    const res = await loadRecommendations({
      includeDraftsForCountryCode: 'TR',
      supabaseClientOverride: client,
    });
    const rows = res.data ?? [];
    assert(
      rows.length === 1 &&
        rows[0].countryCode === 'TR' &&
        queries.length === 2 &&
        queries.every((q) => q.eqFilters.some(([c, v]) => c === 'country_code' && v === 'TR')),
      'P1-08: Scoped 42703 schema retry preserves .eq("country_code", "TR") on every retry',
      `queries=${JSON.stringify(queries.map((q) => q.eqFilters))}, len=${rows.length}`
    );
  }

  // 1.7 Schema-retry (42703) fails closed if country_code column itself is missing
  {
    const { client, queries } = makeMockSupabase(async () => ({
      data: null,
      error: { code: '42703', message: 'column recommendations.country_code does not exist' },
    }));
    const res = await loadRecommendations({
      includeDraftsForCountryCode: 'TR',
      supabaseClientOverride: client,
    });
    assert(
      Array.isArray(res.data) && res.data.length === 0 && res.isLive === false && Boolean(res.error) && queries.length === 1,
      'P1-09: Missing country_code column on scoped load fails closed without unscoped retry'
    );
  }

  // 1.8 Misbehaving DB returning foreign ME/RS rows during scoped TR load is strictly rejected
  {
    const { client } = makeMockSupabase(async () => ({
      data: [
        makeDbRow('me-perast', 'ME', 'Perast', 'Boka Bay, Montenegro'),
        makeDbRow('lovefest-vrnjacka-banja', 'RS', 'Lovefest', 'Vrnjacka Banja, Serbia'),
      ],
      error: null,
    }));
    const res = await loadRecommendations({
      includeDraftsForCountryCode: 'TR',
      supabaseClientOverride: client,
    });
    assert(
      Array.isArray(res.data) && res.data.length === 0 && res.isLive === false && Boolean(res.error),
      'P1-10: Returned foreign ME/RS rows during TR query are rejected by explicit country equality guard (data=[], no fallback)'
    );
  }

  // 1.9 Valid matching TR draft rows are returned cleanly AND never overwrite public LIVE cache
  {
    const { client } = makeMockSupabase(async () => ({
      data: [
        makeDbRow('TR-01', 'TR', 'Sumela Monastery', 'Trabzon, Turkey'),
        makeDbRow('me-perast', 'ME', 'Foreign Leak Row', 'Montenegro'),
      ],
      error: null,
    }));
    const res = await loadRecommendations({
      includeDraftsForCountryCode: 'TR',
      supabaseClientOverride: client,
    });
    const rows = res.data ?? [];
    assert(
      rows.length === 1 &&
        rows[0].id === 'TR-01' &&
        rows[0].countryCode === 'TR' &&
        safeStorage.getItem(LIVE_CACHE_KEY) === initialCacheSnapshot,
      'P1-11: Scoped TR query returns only TR-01, drops foreign ME row, and leaves public LIVE cache untouched'
    );
  }

  // 1.10 Scoped load for LIVE countries (RS, ME, HR, HU) stays strictly isolated to requested country
  for (const liveCc of ['RS', 'ME', 'HR', 'HU']) {
    const { client } = makeMockSupabase(async () => ({
      data: [makeDbRow(`${liveCc}-01`, liveCc, `${liveCc} Place`, `${liveCc} City`)],
      error: null,
    }));
    const res = await loadRecommendations({
      includeDraftsForCountryCode: liveCc,
      supabaseClientOverride: client,
    });
    const rows = res.data ?? [];
    assert(
      rows.length === 1 && rows[0].countryCode === liveCc,
      `P1-12 (${liveCc}): Scoped load preserves LIVE country isolation`
    );
  }

  // 1.11 Unscoped public LIVE traveler offline fallback is preserved unchanged
  {
    simulatedOnline = false;
    const resPublicOffline = await loadRecommendations();
    simulatedOnline = true;
    const rows = resPublicOffline.data ?? [];
    const cachedCodes = new Set(rows.map((r) => r.countryCode));
    assert(
      resPublicOffline.isLive === false &&
        rows.length === seededLiveCache.length &&
        cachedCodes.has('RS') &&
        cachedCodes.has('ME') &&
        cachedCodes.has('HR') &&
        cachedCodes.has('HU'),
      'P1-13: Unscoped public LIVE traveler load offline fallback remains completely preserved',
      `got len=${rows.length}, codes=${Array.from(cachedCodes).join(',')}`
    );
  }

  // --------------------------------------------------------------------------
  // PRIORITY 2: Universal Package Preflight & Ready-Only Subset Staging
  // --------------------------------------------------------------------------
  console.log('\nPriority 2 — Universal Preflight & Ready-Only Subset Staging:');

  // 2.1 0/30 ready (Turkey scenario: 30 missing pins)
  {
    const allMissing = new Set(Array.from({ length: 30 }, (_, i) => `TR-${String(i + 1).padStart(2, '0')}`));
    const trJson = JSON.stringify(buildValidPackage('TR', 30, { missingCoordsKeys: allMissing }));
    const summary = summarizeCountryPackagePreflight(trJson, 'TR', ['tr_capital_region']);
    const subset = buildReadyOnlyPatchPayload(trJson, 'TR', ['tr_capital_region']);
    assert(
      summary.parseable &&
        summary.totalCount === 30 &&
        summary.readyKeys.length === 0 &&
        summary.heldItems.length === 30 &&
        summary.canStageReadySubset === false &&
        summary.groupedReasons.length === 1 &&
        summary.groupedReasons[0].id === 'missing_coordinates' &&
        summary.groupedReasons[0].count === 30 &&
        subset.ok === false,
      'P2-01 (0/30 TR): All 30 missing GPS grouped under missing_coordinates; ready-only staging cleanly blocked (zero fabrication)',
      `ready=${summary.readyKeys.length}, held=${summary.heldItems.length}, fatal=${JSON.stringify(summary.packageFatalErrors)}`
    );
  }

  // 2.2 3/30 ready (Italy scenario: 3 pinned, 27 missing pins + unsaved region check)
  {
    const missingCoords = new Set(Array.from({ length: 27 }, (_, i) => `IT-${String(i + 4).padStart(2, '0')}`));
    const itJson = JSON.stringify(buildValidPackage('IT', 30, { missingCoordsKeys: missingCoords }));
    const sumWithRegions = summarizeCountryPackagePreflight(itJson, 'IT', ['it_capital_region']);
    const subWithRegions = buildReadyOnlyPatchPayload(itJson, 'IT', ['it_capital_region']);
    assert(
      sumWithRegions.readyKeys.length === 3 &&
        sumWithRegions.heldItems.length === 27 &&
        sumWithRegions.canStageReadySubset === true &&
        subWithRegions.ok === true &&
        subWithRegions.stagedKeys.length === 3 &&
        subWithRegions.skippedKeys.length === 27 &&
        JSON.stringify(subWithRegions.stagedKeys) === JSON.stringify(['IT-01', 'IT-02', 'IT-03']),
      'P2-02 (3/30 IT): Correctly stages 3 ready places via patch_draft and holds 27 unpinned keys'
    );

    const sumNoRegions = summarizeCountryPackagePreflight(itJson, 'IT', ['it_other_region']);
    assert(
      sumNoRegions.readyKeys.length === 0 &&
        sumNoRegions.canStageReadySubset === false &&
        sumNoRegions.groupedReasons.some((g) => g.id === 'missing_region' && g.count === 30),
      'P2-03 (IT unsaved regions): Unregistered serviceAreaId grouped under missing_region without fabricating regions'
    );
  }

  // 2.3 26/30 ready (Spain scenario: 26 ready, 4 held with exact keys ES-05, ES-21, ES-29, ES-30)
  {
    const heldSet = new Set(['ES-05', 'ES-21', 'ES-29', 'ES-30']);
    const esJson = JSON.stringify(
      buildValidPackage('ES', 30, {
        missingCoordsKeys: new Set(['ES-05', 'ES-29', 'ES-30']),
        missingEnTitleKeys: new Set(['ES-21']),
      })
    );
    const originalBytes = esJson;
    const summary = summarizeCountryPackagePreflight(esJson, 'ES', ['es_capital_region']);
    const subset = buildReadyOnlyPatchPayload(esJson, 'ES', ['es_capital_region']);
    const localPatchCheck = subset.payload
      ? validateCountryDraftV1Locally('ES', subset.payload, 'patch_draft')
      : null;

    assert(
      summary.readyKeys.length === 26 &&
        summary.heldItems.length === 4 &&
        summary.canStageReadySubset === true &&
        summary.groupedReasons.some((g) => g.id === 'missing_coordinates' && g.keys.join(',') === 'ES-05,ES-29,ES-30') &&
        summary.groupedReasons.some((g) => g.id === 'missing_english_content' && g.keys.join(',') === 'ES-21'),
      'P2-04 (26/30 ES): Separates 26 ready from 4 held with exact grouped reasons and keys'
    );
    assert(
      subset.ok === true &&
        subset.stagedKeys.length === 26 &&
        subset.skippedKeys.every((k) => heldSet.has(k)) &&
        localPatchCheck?.valid === true &&
        esJson === originalBytes,
      'P2-05 (26/30 ES): Ready-only payload passes authoritative patch_draft validator and preserves original full file byte-for-byte'
    );
    const subsetTryingHeld = buildReadyOnlyPatchPayload(esJson, 'ES', ['es_capital_region'], ['ES-01', 'ES-30']);
    assert(
      subsetTryingHeld.ok === true &&
        JSON.stringify(subsetTryingHeld.stagedKeys) === JSON.stringify(['ES-01']),
      'P2-06 (26/30 ES): Held key ES-30 cannot be smuggled in via selectedKeys'
    );
  }

  // 2.4 30/30 ready -> uses Full 30 import (not partial subset)
  {
    const full30Json = JSON.stringify(buildValidPackage('PT', 30));
    const summary = summarizeCountryPackagePreflight(full30Json, 'PT', ['pt_capital_region']);
    const subset = buildReadyOnlyPatchPayload(full30Json, 'PT', ['pt_capital_region']);
    assert(
      summary.readyKeys.length === 30 &&
        summary.heldItems.length === 0 &&
        summary.readyMandatoryRoots === 5 &&
        summary.canStageReadySubset === false &&
        subset.ok === false,
      'P2-07 (30/30 PT): Complete 30/30 package directs to full_30 mode instead of partial subset'
    );
  }

  // 2.5 Package-wide integrity rejections MUST NOT be silently filtered into ready-only subset
  {
    const badJson = '{ "format": "IDEMO-country-draft-v1", broken ';
    assert(
      !summarizeCountryPackagePreflight(badJson, 'PT').canStageReadySubset &&
        !buildReadyOnlyPatchPayload(badJson, 'PT').ok,
      'P2-08a: Malformed JSON rejected as fatal error'
    );

    const wrongCountry = JSON.stringify(buildValidPackage('ES', 10));
    const wrongCountrySum = summarizeCountryPackagePreflight(wrongCountry, 'TR', ['es_capital_region']);
    assert(
      wrongCountrySum.packageFatalErrors.some((e) => e.code === 'COUNTRY_CODE_MISMATCH') &&
        !wrongCountrySum.canStageReadySubset &&
        !buildReadyOnlyPatchPayload(wrongCountry, 'TR', ['es_capital_region']).ok,
      'P2-08b: Wrong countryCode rejected as package-fatal (never silently filtered)'
    );

    const dupKeyPkg = buildValidPackage('PT', 5, {
      mutateRaw: (pkg) => {
        pkg.recommendations[1].key = pkg.recommendations[0].key;
      },
    });
    const dupKeySum = summarizeCountryPackagePreflight(JSON.stringify(dupKeyPkg), 'PT', ['pt_capital_region']);
    assert(
      dupKeySum.packageFatalErrors.some((e) => e.code === 'DUPLICATE_KEY_IN_PAYLOAD') &&
        !dupKeySum.canStageReadySubset &&
        !buildReadyOnlyPatchPayload(JSON.stringify(dupKeyPkg), 'PT', ['pt_capital_region']).ok,
      'P2-08c: Duplicate place key rejected as package-fatal (never silently filtered)'
    );

    const dupTitlePkg = buildValidPackage('PT', 5, {
      mutateRaw: (pkg) => {
        pkg.recommendations[2].translations.en.title = pkg.recommendations[0].translations.en.title;
      },
    });
    const dupTitleSum = summarizeCountryPackagePreflight(JSON.stringify(dupTitlePkg), 'PT', ['pt_capital_region']);
    assert(
      dupTitleSum.packageFatalErrors.some((e) => e.code === 'DUPLICATE_PLACE_NAME') &&
        !dupTitleSum.canStageReadySubset &&
        !buildReadyOnlyPatchPayload(JSON.stringify(dupTitlePkg), 'PT', ['pt_capital_region']).ok,
      'P2-08d: Duplicate English title rejected as package-fatal (never silently filtered)'
    );

    const forbiddenPublishPkg = buildValidPackage('PT', 5, {
      mutateRaw: (pkg) => {
        pkg.recommendations[0].is_published = true;
      },
    });
    const forbiddenPublishSum = summarizeCountryPackagePreflight(
      JSON.stringify(forbiddenPublishPkg),
      'PT',
      ['pt_capital_region']
    );
    assert(
      forbiddenPublishSum.packageFatalErrors.some((e) => e.code === 'FORBIDDEN_PUBLICATION_OR_MEDIA_OVERRIDE') &&
        !forbiddenPublishSum.canStageReadySubset &&
        !buildReadyOnlyPatchPayload(JSON.stringify(forbiddenPublishPkg), 'PT', ['pt_capital_region']).ok,
      'P2-08e: Forbidden publish override rejected as package-fatal'
    );

    const forbiddenMediaPkg = buildValidPackage('PT', 5, {
      mutateRaw: (pkg) => {
        pkg.recommendations[0].image_url = 'https://evil.example/photo.webp';
      },
    });
    const forbiddenMediaSum = summarizeCountryPackagePreflight(
      JSON.stringify(forbiddenMediaPkg),
      'PT',
      ['pt_capital_region']
    );
    assert(
      forbiddenMediaSum.packageFatalErrors.some((e) => e.code === 'FORBIDDEN_PUBLICATION_OR_MEDIA_OVERRIDE') &&
        !forbiddenMediaSum.canStageReadySubset &&
        !buildReadyOnlyPatchPayload(JSON.stringify(forbiddenMediaPkg), 'PT', ['pt_capital_region']).ok,
      'P2-08f: Forbidden image_url / media override rejected as package-fatal'
    );
  }

  // --------------------------------------------------------------------------
  // PRIORITY 3: Custom Metadata Validation, Permanent ZZ Lock & DB+Local Resume
  // --------------------------------------------------------------------------
  console.log('\nPriority 3 — Universal Custom Metadata, Permanent ZZ Lock & Resumable Drafts:');

  {
    const jpOk = validateCustomCountryMetadata({
      code: 'jp',
      nameEn: 'Japan',
      currencyCode: 'jpy',
      defaultLocale: 'JA',
      timeZone: 'Asia/Tokyo',
      phonePrefix: '+81',
      isTestCountry: false,
    });
    assert(
      jpOk.valid === true &&
        jpOk.normalized?.code === 'JP' &&
        jpOk.normalized?.currencyCode === 'JPY' &&
        jpOk.normalized?.defaultLocale === 'ja' &&
        jpOk.normalized?.timeZone === 'Asia/Tokyo' &&
        jpOk.normalized?.phonePrefix === '+81' &&
        jpOk.normalized?.isTestCountry === false,
      'P3-01: Country-agnostic future country metadata (JP/JPY/ja/Asia/Tokyo/+81) validates & normalizes cleanly'
    );

    const badCurrency = validateCustomCountryMetadata({
      code: 'TR',
      nameEn: 'Turkey',
      currencyCode: 'TL',
      defaultLocale: 'tr',
      timeZone: 'Europe/Istanbul',
      phonePrefix: '+90',
      isTestCountry: false,
    });
    assert(!badCurrency.valid, 'P3-02: Invalid 2-letter currency code rejected');

    const badTz = validateCustomCountryMetadata({
      code: 'TR',
      nameEn: 'Turkey',
      currencyCode: 'TRY',
      defaultLocale: 'tr',
      timeZone: 'Istanbul Time',
      phonePrefix: '+90',
      isTestCountry: false,
    });
    assert(!badTz.valid, 'P3-03: Non-IANA timezone string rejected');

    const badPrefix = validateCustomCountryMetadata({
      code: 'TR',
      nameEn: 'Turkey',
      currencyCode: 'TRY',
      defaultLocale: 'tr',
      timeZone: 'Europe/Istanbul',
      phonePrefix: '90',
      isTestCountry: false,
    });
    assert(!badPrefix.valid, 'P3-04: Calling code without leading "+" rejected');

    const zzRealAttempt = validateCustomCountryMetadata({
      code: 'zz',
      nameEn: 'Zedland',
      currencyCode: 'EUR',
      defaultLocale: 'en',
      timeZone: 'UTC',
      phonePrefix: '+999',
      isTestCountry: false,
    });
    assert(
      !zzRealAttempt.valid,
      'P3-05: ZZ (Zedland) cannot be saved as a real non-test country draft'
    );

    const zzSandboxOk = validateCustomCountryMetadata({
      code: 'ZZ',
      nameEn: 'Zedland',
      currencyCode: 'EUR',
      defaultLocale: 'en',
      timeZone: 'UTC',
      phonePrefix: '+999',
      isTestCountry: true,
    });
    assert(
      zzSandboxOk.valid === true && zzSandboxOk.normalized?.isTestCountry === true,
      'P3-06: ZZ (Zedland) validates only as permanent synthetic test sandbox'
    );
  }

  // Merge authoritative DB drafts + local drafts across browsers
  {
    const localDrafts: Record<string, CountryOnboardingWizardDraft> = {
      ES: {
        countryCode: 'ES',
        countryNameEn: 'Spain',
        countryNameLocal: 'España',
        currencyCode: 'EUR',
        defaultLocale: 'es',
        timeZone: 'Europe/Madrid',
        phonePrefix: '+34',
        isTestCountry: false,
        currentStep: 3,
        serviceAreas: [{ code: 'es_catalonia', name_en: 'Catalonia', name_sr: 'Catalonia' }],
        pendingInvites: [],
        savedAt: '2026-12-26T10:00:00.000Z',
      },
      MA: {
        countryCode: 'MA',
        countryNameEn: 'Morocco',
        countryNameLocal: 'المغرب',
        currencyCode: 'MAD',
        defaultLocale: 'ar',
        timeZone: 'Africa/Casablanca',
        phonePrefix: '+212',
        isTestCountry: false,
        currentStep: 1,
        serviceAreas: [],
        pendingInvites: [],
        savedAt: '2026-12-25T10:00:00.000Z',
      },
    };
    const dbCountries = [
      { countryCode: 'RS', nameEn: 'Serbia', publicLaunchStatus: 'LIVE', isTestCountry: false },
      { countryCode: 'ES', nameEn: 'Spain', publicLaunchStatus: 'STUDIO_DRAFT', isTestCountry: false },
      { countryCode: 'TR', nameEn: 'Turkey', publicLaunchStatus: 'STUDIO_DRAFT', isTestCountry: false, config: { timeZone: 'Europe/Istanbul', wizardDraftStep: 2 } },
      { countryCode: 'ZZ', nameEn: 'Zedland', publicLaunchStatus: 'STUDIO_DRAFT', isTestCountry: true, config: { timeZone: 'UTC' } },
    ];
    const merged = mergeResumableCountryDrafts(localDrafts, dbCountries);
    const byCode = new Map(merged.map((m) => [m.countryCode, m]));

    assert(
      !byCode.has('RS') &&
        byCode.get('ES')?.source === 'database_and_local' &&
        byCode.get('TR')?.source === 'database' &&
        byCode.get('TR')?.timeZone === 'Europe/Istanbul' &&
        byCode.get('MA')?.source === 'local_only' &&
        byCode.get('ZZ')?.isTestCountry === true,
      'P3-07: mergeResumableCountryDrafts merges DB STUDIO_DRAFT + local drafts, excludes LIVE RS, preserves ZZ sandbox flag'
    );
  }

  // --------------------------------------------------------------------------
  // PRIORITY 4: Step 6 Media ZIP Guardrails & Wizard/Layout Wiring Checks
  // --------------------------------------------------------------------------
  console.log('\nPriority 4 — Media ZIP Guardrails & Structural Wiring Verification:');

  {
    const snapshots = new Map<string, PersistedRecMediaSnapshot>([
      [
        'TR-01',
        {
          sourceId: 'TR-01',
          title: 'Sumela Monastery',
          location: 'Trabzon',
          mandatoryRoots: true,
          imageUrl: '',
          alreadyApproved: false,
          galleryCount: 0,
        },
      ],
      [
        'TR-02',
        {
          sourceId: 'TR-02',
          title: 'Cappadocia',
          location: 'Nevsehir',
          mandatoryRoots: true,
          imageUrl: 'https://cdn.example/tr02.webp',
          alreadyApproved: true,
          existingApprover: 'Creator',
          existingApprovedAt: '2026-12-20T00:00:00Z',
          galleryCount: 0,
        },
      ],
    ]);

    // 4.1 Cross-country manifest rejected
    const wrongCcZip = zipSync({
      'media_manifest.json': strToU8(
        JSON.stringify({
          schemaVersion: 'IDEMO-media-manifest-v1',
          countryCode: 'ES',
          items: [],
        })
      ),
    });
    const wrongCcRes = await inspectCountryMediaZip({
      archiveBytes: wrongCcZip,
      archiveName: 'es_media.zip',
      targetCountryCode: 'TR',
      countrySnapshots: snapshots,
    });
    assert(
      wrongCcRes.ok === false && String(wrongCcRes.fatalError || '').includes('Cross-country mismatch'),
      'P4-01: Bulk media ZIP rejects cross-country manifest (ES archive against active TR country)'
    );

    // 4.2 Saved draft keys required (unsaved TR-99 rejected), valid TR-01 ready_for_review, already-approved TR-02 protected
    const mixedZip = zipSync({
      'media_manifest.json': strToU8(
        JSON.stringify({
          schemaVersion: 'IDEMO-media-manifest-v1',
          countryCode: 'TR',
          items: [
            {
              recommendationId: 'TR-01',
              role: 'hero',
              file: 'TR-01.webp',
              attributionText: 'Photo by Studio Photographer / Editorial Archive',
              creatorName: 'Studio Photographer',
              licenseType: 'editorial_licensed',
              provenanceSource: 'Commissioned shoot',
              acquisitionMethod: 'direct_license',
              sourceUrl: 'https://archive.example.org/tr-01',
              altTextEn: 'Sumela Monastery cliffside view',
            },
            {
              recommendationId: 'TR-02',
              role: 'hero',
              file: 'TR-02.webp',
              attributionText: 'Photo by Studio Photographer',
              creatorName: 'Studio Photographer',
              licenseType: 'editorial_licensed',
              provenanceSource: 'Commissioned shoot',
              acquisitionMethod: 'direct_license',
              sourceUrl: 'https://archive.example.org/tr-02',
              altTextEn: 'Cappadocia valleys at sunrise',
            },
            {
              recommendationId: 'TR-99',
              role: 'hero',
              file: 'TR-99.webp',
              attributionText: 'Photo by Studio Photographer',
              creatorName: 'Studio Photographer',
              licenseType: 'editorial_licensed',
              provenanceSource: 'Commissioned shoot',
              acquisitionMethod: 'direct_license',
              sourceUrl: 'https://archive.example.org/tr-99',
              altTextEn: 'Unsaved place',
            },
          ],
        })
      ),
      'TR-01.webp': makeValidWebpBytes(11),
      'TR-02.webp': makeValidWebpBytes(22),
      'TR-99.webp': makeValidWebpBytes(33),
    });

    const mixedRes = await inspectCountryMediaZip({
      archiveBytes: mixedZip,
      archiveName: 'tr_media.zip',
      targetCountryCode: 'TR',
      countrySnapshots: snapshots,
    });
    const b1 = mixedRes.bundles.find((b) => b.recommendationId === 'TR-01');
    const b2 = mixedRes.bundles.find((b) => b.recommendationId === 'TR-02');
    assert(
      mixedRes.ok === true &&
        b1?.status === 'ready_for_review' &&
        b2?.status === 'already_approved_protected' &&
        mixedRes.issues.some((i) => i.code === 'UNKNOWN_RECOMMENDATION_ID' && i.recommendationId === 'TR-99'),
      'P4-02: Media ZIP requires saved draft keys (flags TR-99), stages valid TR-01 for human review, protects approved TR-02'
    );
  }

  // 4.3 Source-level wiring verification for StudioAddCountryWizard.tsx & StudioLayout.tsx
  // (Static inspection of React component source; explicitly NOT a mounted DOM render test)
  {
    const wizardSrc = fs.readFileSync(
      path.resolve('src/components/studio/StudioAddCountryWizard.tsx'),
      'utf8'
    );
    const layoutSrc = fs.readFileSync(
      path.resolve('src/components/studio/StudioLayout.tsx'),
      'utf8'
    );

    assert(
      wizardSrc.includes('setDraftPreviewRecs([])') &&
        wizardSrc.includes('setPersistedReadiness(null)') &&
        wizardSrc.includes('previewSeqRef.current += 1') &&
        wizardSrc.includes('readinessSeqRef.current += 1') &&
        wizardSrc.includes('areasSeqRef.current += 1'),
      'P4-03: StudioAddCountryWizard resets draftPreviewRecs/persistedReadiness and invalidates async sequence refs on country switch'
    );
    assert(
      wizardSrc.includes('data-testid="wizard-preflight-summary"') &&
        wizardSrc.includes('data-testid="wizard-stage-ready-only-btn"') &&
        wizardSrc.includes('data-testid="wizard-step5-empty-state"') &&
        wizardSrc.includes('data-testid="wizard-step5-error-state"') &&
        wizardSrc.includes('data-testid="wizard-step6-open-media-drawer-btn"') &&
        wizardSrc.includes('<StudioBulkMediaImportDrawer'),
      'P4-04: StudioAddCountryWizard renders preflight summary, ready-only staging trigger, honest Step 5 empty/error states, and Step 6 media drawer'
    );
    assert(
      wizardSrc.includes('recsTotal === 0') &&
        wizardSrc.includes('countryRecommendations={draftPreviewRecs.filter(') &&
        wizardSrc.includes('isCreator={isCreator}'),
      'P4-05: Step 6 media drawer is disabled at 0 saved drafts, filtered to active countryCode, and preserves Creator-only approval gate'
    );
    assert(
      layoutSrc.includes('r?.countryCode || \'\').trim().toUpperCase() === targetCc') &&
        layoutSrc.includes('countryScope={countryScope}') &&
        layoutSrc.includes('isCreator={Boolean(countryScope.isCreator)}'),
      'P4-06: StudioLayout enforces countryCode filter in handleDraftCatalogLoaded and passes countryScope + isCreator to wizard'
    );
  }

  // Verify findCountryConfigStrict still knows ZZ as synthetic test country
  const zzCfg = findCountryConfigStrict('ZZ');
  assert(
    Boolean(zzCfg) && zzCfg?.isTestCountry === true && zzCfg?.publicLaunchStatus !== 'LIVE',
    'P4-07: Synthetic 9th country ZZ (Zedland) remains registered as non-public test sandbox'
  );

  console.log(`\nSummary: ${passed} passed, ${failed} failed (total ${passed + failed})\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('UNHANDLED TEST ERROR:', err);
  process.exit(1);
});
