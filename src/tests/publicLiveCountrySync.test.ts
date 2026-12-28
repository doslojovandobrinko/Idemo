import assert from 'node:assert/strict';
import {
  bootstrapLiveCountriesFromSupabase,
  clearDynamicCountryConfigs,
  findCountryConfigStrict,
  getLivePublicCountries,
  hydrateCachedLiveDynamicCountries,
} from '../config/countries';
import { parseCampaignDeepLink } from '../lib/canonicalLinks';
import { loadRecommendations } from '../lib/recommendationsLoader';
import { safeStorage } from '../lib/safeStorage';

const LIVE_COUNTRIES_CACHE_KEY = 'idemo_live_dynamic_countries_v1';
const BOOKMARKS_STORAGE_KEY = 'idemo_saved_v1';
const APPROVED_ITINERARY_STORAGE_KEY = 'idemo_approved_itinerary_v1';

function assertValidServiceAreasSelect(columns: string): void {
  const normalized = String(columns || '').replace(/\s+/g, '');
  if (normalized.includes('name_local')) {
    throw Object.assign(new Error('column service_areas.name_local does not exist'), {
      code: '42703',
    });
  }
  assert.equal(
    normalized,
    'country_code,code,name_en,name_sr',
    `Expected exact service_areas select columns, got: ${columns}`
  );
}

async function runTests(): Promise<void> {
  let passed = 0;

  // TEST 1: Anonymous first visit with empty storage — NEVER queries public.countries or Studio scope RPC,
  // queries service_areas with name_sr (never name_local), unlocks all 8 LIVE countries, isolates ZZ.
  {
    clearDynamicCountryConfigs();
    safeStorage.removeItem(LIVE_COUNTRIES_CACHE_KEY);

    let countriesTableCalls = 0;
    let studioScopeRpcCalls = 0;
    let serviceAreasSelectArg = '';
    const probedCodes: string[] = [];

    const mockAnonClient = {
      auth: {
        async getSession() {
          return { data: { session: null }, error: null };
        },
      },
      from(table: string) {
        if (table === 'countries') {
          countriesTableCalls++;
          throw new Error('Anonymous visitor must never directly query public.countries');
        }
        if (table === 'service_areas') {
          return {
            async select(columns: string) {
              serviceAreasSelectArg = columns;
              assertValidServiceAreasSelect(columns);
              return {
                data: [
                  { country_code: 'ES', code: 'sa-es-andalusia', name_en: 'Andalusia', name_sr: 'Andalucía' },
                  { country_code: 'GR', code: 'sa-gr-attica', name_en: 'Athens & Attica', name_sr: 'Αθήνα' },
                  { country_code: 'IT', code: 'sa-it-rome', name_en: 'Rome & Lazio', name_sr: 'Roma e Lazio' },
                  { country_code: 'TR', code: 'sa-tr-istanbul', name_en: 'Istanbul & Bosphorus', name_sr: 'İstanbul' },
                  { country_code: 'ZZ', code: 'sa-zz-test', name_en: 'Zedland', name_sr: 'Zedland' },
                ],
                error: null,
              };
            },
          };
        }
        return { select: async () => ({ data: [], error: null }) };
      },
      async rpc(fnName: string, params?: Record<string, any>) {
        if (fnName === 'idemo_get_my_studio_country_scope') {
          studioScopeRpcCalls++;
          throw new Error('Anonymous visitor must never invoke idemo_get_my_studio_country_scope');
        }
        assert.equal(fnName, 'idemo_is_country_publicly_live');
        const cc = String(params?.p_country_code || '').toUpperCase();
        probedCodes.push(cc);
        return { data: ['ES', 'GR', 'IT', 'TR'].includes(cc), error: null };
      },
    };

    const result = await bootstrapLiveCountriesFromSupabase(mockAnonClient);
    const liveCodes = getLivePublicCountries().map((c) => c.countryCode).sort();

    assert.equal(countriesTableCalls, 0, 'Anonymous visit must make 0 calls to public.countries');
    assert.equal(studioScopeRpcCalls, 0, 'Anonymous visit must make 0 calls to Studio scope RPC');
    assert.equal(serviceAreasSelectArg, 'country_code, code, name_en, name_sr');
    assert.deepEqual(liveCodes, ['ES', 'GR', 'HR', 'HU', 'IT', 'ME', 'RS', 'TR']);
    assert.equal(result.length, 4);
    assert.equal(probedCodes.includes('ZZ'), false, 'ZZ must never be probed');
    assert.equal(findCountryConfigStrict('ZZ'), null, 'ZZ must never be registered');
    assert.equal(findCountryConfigStrict('spain')?.ianaTimeZone, 'Europe/Madrid');
    assert.equal(findCountryConfigStrict('greece')?.currencyCode, 'EUR');
    assert.equal(findCountryConfigStrict('italy')?.phonePrefix, '+39');
    assert.equal(findCountryConfigStrict('turkey')?.currencyCode, 'TRY');
    assert.equal(findCountryConfigStrict('italy')?.serviceAreas[0]?.slug, 'sa-it-rome');
    assert.equal(findCountryConfigStrict('italy')?.serviceAreas[0]?.nameLocal, 'Roma e Lazio');
    assert.equal(parseCampaignDeepLink('?country=es&lang=en').countryId, 'spain');
    assert.equal(parseCampaignDeepLink('?country=es&lang=en').upcomingCountryId, null);
    assert.equal(parseCampaignDeepLink('?country=gr').countryId, 'greece');
    assert.equal(parseCampaignDeepLink('?country=it').countryId, 'italy');
    assert.equal(parseCampaignDeepLink('?country=tr').countryId, 'turkey');

    console.log('PASS [1]: Anonymous first visit never queries public.countries, uses name_sr, unlocks all 8 LIVE countries, isolates ZZ');
    passed++;
  }

  // TEST 2: Synthetic ninth LIVE country discovered dynamically via service_areas + authoritative LIVE RPC,
  // while unpublished/draft and test countries are strictly excluded.
  {
    clearDynamicCountryConfigs();
    safeStorage.removeItem(LIVE_COUNTRIES_CACHE_KEY);

    const mockNinthCountryClient = {
      auth: {
        async getSession() {
          return { data: { session: null }, error: null };
        },
      },
      from(table: string) {
        assert.notEqual(table, 'countries', 'Anon must never query public.countries');
        if (table === 'service_areas') {
          return {
            async select(columns: string) {
              assertValidServiceAreasSelect(columns);
              return {
                data: [
                  { country_code: 'ES', code: 'sa-es-madrid', name_en: 'Madrid', name_sr: 'Madrid' },
                  { country_code: 'AT', code: 'sa-at-vienna', name_en: 'Vienna', name_sr: 'Wien' },
                  { country_code: 'FR', code: 'sa-fr-paris', name_en: 'Paris', name_sr: 'Paris' },
                  { country_code: 'ZZ', code: 'sa-zz-test', name_en: 'Zedland', name_sr: 'Zedland' },
                ],
                error: null,
              };
            },
          };
        }
        return { select: async () => ({ data: [], error: null }) };
      },
      async rpc(fnName: string, params?: Record<string, any>) {
        assert.equal(fnName, 'idemo_is_country_publicly_live');
        const cc = String(params?.p_country_code || '').toUpperCase();
        // AT is a synthetic 9th LIVE country; FR is unpublished/draft (RPC returns false)
        return { data: cc === 'ES' || cc === 'AT', error: null };
      },
    };

    await bootstrapLiveCountriesFromSupabase(mockNinthCountryClient);
    const liveCodes = getLivePublicCountries().map((c) => c.countryCode).sort();

    assert.deepEqual(liveCodes, ['AT', 'ES', 'HR', 'HU', 'ME', 'RS']);
    const austria = findCountryConfigStrict('AT');
    assert.ok(austria, 'Synthetic 9th LIVE country AT must be registered dynamically');
    assert.equal(austria?.publicLaunchStatus, 'LIVE');
    assert.equal(austria?.serviceAreas[0]?.slug, 'sa-at-vienna');
    assert.equal(austria?.serviceAreas[0]?.nameEn, 'Vienna');
    assert.equal(austria?.serviceAreas[0]?.nameLocal, 'Wien');
    assert.equal(findCountryConfigStrict('FR'), null, 'Unpublished country FR must remain excluded');
    assert.equal(findCountryConfigStrict('greece'), null, 'Non-LIVE GR must stay Coming Soon');
    assert.equal(parseCampaignDeepLink('?country=gr').upcomingCountryId, 'greece');
    assert.equal(findCountryConfigStrict('ZZ'), null, 'Test country ZZ must remain excluded');

    console.log('PASS [2]: Synthetic 9th LIVE country unlocks via service_areas + RPC while unpublished/test countries stay excluded');
    passed++;
  }

  // TEST 3: Service-area localisation fallback chain: nonblank local (name_sr) -> nonblank English (name_en) -> area code,
  // plus genuine diagnostic warning when service_areas query fails (no silent error suppression).
  {
    clearDynamicCountryConfigs();
    safeStorage.removeItem(LIVE_COUNTRIES_CACHE_KEY);

    const mockFallbackClient = {
      auth: { async getSession() { return { data: { session: null }, error: null }; } },
      from(table: string) {
        if (table === 'service_areas') {
          return {
            async select(columns: string) {
              assertValidServiceAreasSelect(columns);
              return {
                data: [
                  { country_code: 'IT', code: 'sa-it-local', name_en: 'Rome & Lazio', name_sr: 'Roma e Lazio' },
                  { country_code: 'IT', code: 'sa-it-blank-local', name_en: 'Florence & Tuscany', name_sr: '   ' },
                  { country_code: 'IT', code: 'sa-it-null-local', name_en: 'Venice & Veneto', name_sr: null },
                  { country_code: 'IT', code: 'SA-IT-CODE-ONLY', name_en: '   ', name_sr: '' },
                ],
                error: null,
              };
            },
          };
        }
        return { select: async () => ({ data: [], error: null }) };
      },
      async rpc(_fn: string, params?: Record<string, any>) {
        return { data: params?.p_country_code === 'IT', error: null };
      },
    };

    await bootstrapLiveCountriesFromSupabase(mockFallbackClient);
    const italyAreas = findCountryConfigStrict('IT')?.serviceAreas || [];
    assert.equal(italyAreas.length, 4);
    assert.deepEqual(italyAreas[0], { slug: 'sa-it-local', nameEn: 'Rome & Lazio', nameLocal: 'Roma e Lazio' });
    assert.deepEqual(italyAreas[1], { slug: 'sa-it-blank-local', nameEn: 'Florence & Tuscany', nameLocal: 'Florence & Tuscany' });
    assert.deepEqual(italyAreas[2], { slug: 'sa-it-null-local', nameEn: 'Venice & Veneto', nameLocal: 'Venice & Veneto' });
    assert.deepEqual(italyAreas[3], { slug: 'sa-it-code-only', nameEn: 'SA-IT-CODE-ONLY', nameLocal: 'SA-IT-CODE-ONLY' });

    // Verify genuine warning is emitted when service_areas returns a DB error (never silently suppressed)
    const warnings: string[] = [];
    const origWarn = console.warn;
    console.warn = (...args: any[]) => {
      warnings.push(args.map(String).join(' '));
    };
    try {
      const mockSaErrorClient = {
        auth: { async getSession() { return { data: { session: null }, error: null }; } },
        from(table: string) {
          if (table === 'service_areas') {
            return {
              select: async () => ({
                data: null,
                error: { code: '42703', message: 'simulated schema error' },
              }),
            };
          }
          return { select: async () => ({ data: [], error: null }) };
        },
        async rpc(_fn: string, params?: Record<string, any>) {
          return { data: params?.p_country_code === 'IT', error: null };
        },
      };
      await bootstrapLiveCountriesFromSupabase(mockSaErrorClient);
    } finally {
      console.warn = origWarn;
    }
    assert.ok(
      warnings.some((w) => w.includes('service_areas') && w.includes('simulated schema error')),
      'Genuine service_areas error diagnostic must be logged'
    );

    console.log('PASS [3]: Service-area localisation fallback (name_sr -> name_en -> code) and genuine error diagnostics verified');
    passed++;
  }

  // TEST 4: Authenticated NON-ADMIN visitor — valid session alone is NEVER treated as Studio authority,
  // never queries public.countries, never unlocks unpublished countries.
  {
    clearDynamicCountryConfigs();
    safeStorage.removeItem(LIVE_COUNTRIES_CACHE_KEY);

    let countriesCalls = 0;
    let scopeCalls = 0;

    const mockAuthNonAdminClient = {
      auth: {
        async getSession() {
          return {
            data: {
              session: {
                access_token: 'valid-non-admin-jwt',
                expires_at: Math.floor(Date.now() / 1000) + 3600,
              },
            },
            error: null,
          };
        },
      },
      from(table: string) {
        if (table === 'countries') {
          countriesCalls++;
          throw new Error('Authenticated non-admin visitor must not query public.countries');
        }
        if (table === 'service_areas') {
          return {
            async select(columns: string) {
              assertValidServiceAreasSelect(columns);
              return {
                data: [
                  { country_code: 'IT', code: 'sa-it-rome', name_en: 'Rome', name_sr: 'Roma' },
                ],
                error: null,
              };
            },
          };
        }
        return { select: async () => ({ data: [], error: null }) };
      },
      async rpc(fnName: string, params?: Record<string, any>) {
        if (fnName === 'idemo_get_my_studio_country_scope') {
          scopeCalls++;
          return {
            data: {
              authenticated: true,
              is_super_admin: false,
              is_creator: false,
              is_designated_successor: false,
              allowed_countries: [],
            },
            error: null,
          };
        }
        assert.equal(fnName, 'idemo_is_country_publicly_live');
        return { data: params?.p_country_code === 'IT', error: null };
      },
    };

    const result = await bootstrapLiveCountriesFromSupabase(mockAuthNonAdminClient);
    assert.equal(countriesCalls, 0, 'Authenticated non-admin must not query public.countries');
    assert.equal(scopeCalls, 1, 'Authenticated session must verify Studio authority via server RPC');
    assert.deepEqual(result.map((c) => c.countryCode), ['IT']);
    assert.equal(findCountryConfigStrict('PT'), null);

    console.log('PASS [4]: Authenticated non-admin visitor is not treated as Studio authority and uses public LIVE discovery');
    passed++;
  }

  // TEST 5: Authorised Studio session — enriches LIVE metadata via SECURITY DEFINER Studio scope RPC,
  // never queries public.countries directly, and strictly excludes STUDIO_DRAFT / SUSPENDED / ZZ from public registry & cache.
  {
    clearDynamicCountryConfigs();
    safeStorage.removeItem(LIVE_COUNTRIES_CACHE_KEY);

    let countriesCalls = 0;

    const mockStudioClient = {
      auth: {
        async getSession() {
          return {
            data: {
              session: {
                access_token: 'valid-studio-creator-jwt',
                expires_at: Math.floor(Date.now() / 1000) + 3600,
              },
            },
            error: null,
          };
        },
      },
      from(table: string) {
        if (table === 'countries') {
          countriesCalls++;
          throw new Error('Studio bootstrap should use idemo_get_my_studio_country_scope instead of direct countries SELECT');
        }
        if (table === 'service_areas') {
          return {
            async select(columns: string) {
              assertValidServiceAreasSelect(columns);
              return {
                data: [
                  { country_code: 'ES', code: 'sa-es-andalusia', name_en: 'Andalusia', name_sr: 'Andalucía' },
                ],
                error: null,
              };
            },
          };
        }
        return { select: async () => ({ data: [], error: null }) };
      },
      async rpc(fnName: string, params?: Record<string, any>) {
        if (fnName === 'idemo_get_my_studio_country_scope') {
          return {
            data: {
              authenticated: true,
              is_super_admin: false,
              is_creator: true,
              is_designated_successor: false,
              allowed_countries: [
                {
                  country_code: 'ES',
                  slug: 'spain',
                  name_en: 'Spain',
                  name_local: 'España',
                  currency_code: 'EUR',
                  phone_prefix: '+34',
                  public_launch_status: 'LIVE',
                  allow_franchise_direct_publish: true,
                  is_test_country: false,
                  config: {},
                },
                {
                  country_code: 'PT',
                  slug: 'portugal',
                  name_en: 'Portugal',
                  name_local: 'Portugal',
                  currency_code: 'EUR',
                  phone_prefix: '+351',
                  public_launch_status: 'STUDIO_DRAFT',
                  is_test_country: false,
                  config: {},
                },
                {
                  country_code: 'SI',
                  slug: 'slovenia',
                  name_en: 'Slovenia',
                  name_local: 'Slovenija',
                  currency_code: 'EUR',
                  phone_prefix: '+386',
                  public_launch_status: 'SUSPENDED',
                  is_test_country: false,
                  config: {},
                },
                {
                  country_code: 'ZZ',
                  slug: 'zedland',
                  name_en: 'Zedland',
                  name_local: 'Zedland',
                  public_launch_status: 'LIVE',
                  is_test_country: true,
                  config: {},
                },
              ],
            },
            error: null,
          };
        }
        assert.equal(fnName, 'idemo_is_country_publicly_live');
        return { data: params?.p_country_code === 'ES', error: null };
      },
    };

    const res = await bootstrapLiveCountriesFromSupabase(mockStudioClient);
    assert.equal(countriesCalls, 0);
    assert.deepEqual(res.map((c) => c.countryCode), ['ES']);
    assert.equal(findCountryConfigStrict('spain')?.allowFranchiseDirectPublishByDefault, true);
    assert.equal(findCountryConfigStrict('spain')?.heroHeadline.es, 'PORQUE LO MEJOR DE ESPAÑA DEBERÍA SER FÁCIL DE ENCONTRAR');
    assert.equal(findCountryConfigStrict('PT'), null, 'STUDIO_DRAFT PT must never leak into public LIVE registry');
    assert.equal(findCountryConfigStrict('SI'), null, 'SUSPENDED SI must never leak into public LIVE registry');
    assert.equal(findCountryConfigStrict('ZZ'), null, 'Test country ZZ must never leak into public LIVE registry');

    const cachedAfterStudio = hydrateCachedLiveDynamicCountries();
    assert.deepEqual(cachedAfterStudio.map((c) => c.countryCode), ['ES']);

    console.log('PASS [5]: Authorised Studio session enriches LIVE metadata while isolating STUDIO_DRAFT, SUSPENDED, and ZZ');
    passed++;
  }

  // TEST 6: Missing .auth, expired session, failed getSession() error, and thrown getSession() exception
  // all fail closed to public LIVE discovery without invoking Studio scope RPC or public.countries.
  {
    const sessionFailureCases = [
      {
        label: 'missing auth property',
        auth: undefined,
        expectWarning: false,
      },
      {
        label: 'expired session',
        auth: {
          async getSession() {
            return {
              data: {
                session: {
                  access_token: 'expired-jwt',
                  expires_at: Math.floor(Date.now() / 1000) - 60,
                },
              },
              error: null,
            };
          },
        },
        expectWarning: false,
      },
      {
        label: 'getSession returns error',
        auth: {
          async getSession() {
            return { data: { session: null }, error: { message: 'session store corrupted' } };
          },
        },
        expectWarning: true,
      },
      {
        label: 'getSession throws',
        auth: {
          async getSession() {
            throw new Error('storage unavailable');
          },
        },
        expectWarning: true,
      },
    ];

    for (const tc of sessionFailureCases) {
      clearDynamicCountryConfigs();
      safeStorage.removeItem(LIVE_COUNTRIES_CACHE_KEY);
      let studioCalls = 0;
      const warnings: string[] = [];
      const origWarn = console.warn;
      console.warn = (...args: any[]) => warnings.push(args.map(String).join(' '));
      try {
        const client = {
          ...(tc.auth ? { auth: tc.auth } : {}),
          from(table: string) {
            assert.notEqual(table, 'countries');
            return { select: async () => ({ data: [], error: null }) };
          },
          async rpc(fnName: string, params?: Record<string, any>) {
            if (fnName === 'idemo_get_my_studio_country_scope') {
              studioCalls++;
              throw new Error(`Must not invoke Studio RPC on ${tc.label}`);
            }
            return { data: params?.p_country_code === 'IT', error: null };
          },
        };
        const out = await bootstrapLiveCountriesFromSupabase(client);
        assert.equal(studioCalls, 0, `Studio RPC must not run for ${tc.label}`);
        assert.deepEqual(out.map((c) => c.countryCode), ['IT']);
      } finally {
        console.warn = origWarn;
      }
      if (tc.expectWarning) {
        assert.ok(warnings.length > 0, `Expected genuine diagnostic warning for ${tc.label}`);
      }
    }

    console.log('PASS [6]: Missing, expired, errored, and thrown session retrievals fail closed with diagnostics');
    passed++;
  }

  // TEST 7: Returning visitor with existing storage, poisoned unpublished cache rejection,
  // network interruption, reconnection pruning, and bookmark + approved itinerary preservation.
  {
    clearDynamicCountryConfigs();
    safeStorage.removeItem(LIVE_COUNTRIES_CACHE_KEY);

    // Seed synthetic user bookmarks and approved itinerary to prove preservation across all transitions
    const seedBookmarks = JSON.stringify(['IT:colosseum', 'RS:kalemegdan']);
    const seedItinerary = JSON.stringify({
      countryCode: 'IT',
      approved: true,
      items: [{ id: 'IT-01', title: 'Colosseum' }],
    });
    safeStorage.setItem(BOOKMARKS_STORAGE_KEY, seedBookmarks);
    safeStorage.setItem(APPROVED_ITINERARY_STORAGE_KEY, seedItinerary);

    // Inject poisoned unpublished/suspended/test entries into localStorage cache — must NEVER expose
    safeStorage.setItem(
      LIVE_COUNTRIES_CACHE_KEY,
      JSON.stringify([
        { id: 'portugal', countryCode: 'PT', publicLaunchStatus: 'STUDIO_DRAFT', isTestCountry: false, name: { en: 'PORTUGAL' } },
        { id: 'slovenia', countryCode: 'SI', publicLaunchStatus: 'SUSPENDED', isTestCountry: false, name: { en: 'SLOVENIA' } },
        { id: 'zedland', countryCode: 'ZZ', publicLaunchStatus: 'LIVE', isTestCountry: true, name: { en: 'ZEDLAND' } },
      ])
    );
    assert.deepEqual(hydrateCachedLiveDynamicCountries(), [], 'Unpublished/suspended/test cached rows must be rejected');

    // Online seed: Spain & Greece LIVE
    const mockOnlineClient = {
      auth: { async getSession() { return { data: { session: null }, error: null }; } },
      from(table: string) {
        assert.notEqual(table, 'countries');
        return { select: async () => ({ data: [], error: null }) };
      },
      async rpc(_fn: string, params?: Record<string, any>) {
        return { data: params?.p_country_code === 'ES' || params?.p_country_code === 'GR', error: null };
      },
    };
    await bootstrapLiveCountriesFromSupabase(mockOnlineClient);
    assert.equal(findCountryConfigStrict('spain')?.publicLaunchStatus, 'LIVE');
    assert.equal(findCountryConfigStrict('greece')?.publicLaunchStatus, 'LIVE');

    // Simulate returning visitor cold offline restart (network interruption)
    clearDynamicCountryConfigs();
    const offlineWarnings: string[] = [];
    const origWarn = console.warn;
    console.warn = (...args: any[]) => offlineWarnings.push(args.map(String).join(' '));
    let offlineRestored: any[] = [];
    try {
      const mockOfflineClient = {
        auth: { async getSession() { return { data: { session: null }, error: null }; } },
        from() {
          return { select: async () => ({ data: null, error: { message: 'Failed to fetch' } }) };
        },
        async rpc() {
          return { data: null, error: { message: 'Failed to fetch' } };
        },
      };
      offlineRestored = await bootstrapLiveCountriesFromSupabase(mockOfflineClient);
    } finally {
      console.warn = origWarn;
    }
    assert.equal(offlineRestored.length, 2);
    assert.equal(findCountryConfigStrict('spain')?.publicLaunchStatus, 'LIVE');
    assert.equal(findCountryConfigStrict('greece')?.publicLaunchStatus, 'LIVE');
    assert.ok(offlineWarnings.length > 0, 'Offline network failure must emit genuine diagnostics');

    // Simulate reconnection where GR is suspended (RPC returns false)
    const mockReconnectClient = {
      auth: { async getSession() { return { data: { session: null }, error: null }; } },
      from(table: string) {
        assert.notEqual(table, 'countries');
        return { select: async () => ({ data: [], error: null }) };
      },
      async rpc(_fn: string, params?: Record<string, any>) {
        return { data: params?.p_country_code === 'ES', error: null };
      },
    };
    await bootstrapLiveCountriesFromSupabase(mockReconnectClient);
    assert.equal(findCountryConfigStrict('spain')?.publicLaunchStatus, 'LIVE');
    assert.equal(findCountryConfigStrict('greece'), null, 'Suspended country must be pruned on reconnection');

    clearDynamicCountryConfigs();
    const rehydrated = hydrateCachedLiveDynamicCountries();
    assert.deepEqual(rehydrated.map((c) => c.countryCode), ['ES']);

    // Verify bookmarks and approved itinerary survived completely untouched
    assert.equal(safeStorage.getItem(BOOKMARKS_STORAGE_KEY), seedBookmarks);
    assert.equal(safeStorage.getItem(APPROVED_ITINERARY_STORAGE_KEY), seedItinerary);

    safeStorage.removeItem(BOOKMARKS_STORAGE_KEY);
    safeStorage.removeItem(APPROVED_ITINERARY_STORAGE_KEY);

    console.log('PASS [7]: Returning visitor cache, poisoned-cache rejection, offline outage, reconnection pruning, and bookmark/itinerary preservation verified');
    passed++;
  }

  // TEST 8: loadRecommendations accepts ES/GR/IT/TR published rows once unlocked via public RPC and rejects ZZ
  {
    clearDynamicCountryConfigs();
    safeStorage.removeItem(LIVE_COUNTRIES_CACHE_KEY);

    const mockAnonBootstrap = {
      auth: { async getSession() { return { data: { session: null }, error: null }; } },
      from(table: string) {
        assert.notEqual(table, 'countries');
        return { select: async () => ({ data: [], error: null }) };
      },
      async rpc(_fn: string, params?: Record<string, any>) {
        return { data: ['ES', 'GR', 'IT', 'TR'].includes(params?.p_country_code), error: null };
      },
    };
    await bootstrapLiveCountriesFromSupabase(mockAnonBootstrap);

    const mockRecsClient = {
      from(table: string) {
        assert.equal(table, 'recommendations');
        return {
          select() {
            return {
              eq: async () => ({
                data: [
                  { id: '1', source_id: 'ES-01', country_code: 'ES', title_en: 'Alhambra', category: 'History', short_description_en: 'Granada palace', is_published: true },
                  { id: '2', source_id: 'GR-01', country_code: 'GR', title_en: 'Acropolis', category: 'History', short_description_en: 'Athens citadel', is_published: true },
                  { id: '3', source_id: 'IT-01', country_code: 'IT', title_en: 'Colosseum', category: 'History', short_description_en: 'Rome amphitheatre', is_published: true },
                  { id: '4', source_id: 'TR-01', country_code: 'TR', title_en: 'Hagia Sophia', category: 'History', short_description_en: 'Istanbul monument', is_published: true },
                  { id: '5', source_id: 'ZZ-01', country_code: 'ZZ', title_en: 'Test Place', category: 'History', short_description_en: 'Must be dropped', is_published: true },
                ],
                error: null,
              }),
            };
          },
        };
      },
    };

    const loaded = await loadRecommendations({ supabaseClientOverride: mockRecsClient });
    assert.equal(loaded.isLive, true);
    const loadedCodes = (loaded.data || []).map((r) => r.countryCode).sort();
    assert.deepEqual(loadedCodes, ['ES', 'GR', 'IT', 'TR']);

    console.log('PASS [8]: loadRecommendations loads ES/GR/IT/TR published recommendations cleanly and rejects ZZ');
    passed++;
  }

  clearDynamicCountryConfigs();
  safeStorage.removeItem(LIVE_COUNTRIES_CACHE_KEY);
  console.log(`\nALL ${passed}/8 PUBLIC LIVE COUNTRY SYNC TESTS PASSED`);
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
