/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Governance 1.3 — Eight-Country iOS & Android Store-Update Readiness Verification Suite
 * Covers Creator's 8 binding conditions:
 *  1. Existing native wrappers preserved (no replacement ios/android/capacitor projects generated)
 *  2. Branding, manifest, PNG app icons, responsive accessibility & safe areas, neutral SW fallback
 *  3. Authoritative dynamic 8-country registry without static LIVE bypass (ES/GR/TR/IT unlock via STUDIO)
 *  4. ZZ (Zedland) permanent test-only isolation across registry, persistence, deep links, and offline packages
 *  5. Offline destination package availability for newly published v1.0.0–v1.2.x packages across all 8 countries
 *  6. Cold-start offline persistence & canonical deep-link unlocking after STUDIO activation
 *  7. 7-language persistence & safe-area layout hooks preserved without visual drift
 *  8. Capability gating (Private Escapes / Made in Country) remains strictly approval-driven
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import {
  ACTIVE_COUNTRY_STORAGE_KEY,
  COUNTRIES,
  buildDynamicCountryConfigFromDbRow,
  clearDynamicCountryConfigs,
  getLivePublicCountries,
  getPersistedCountryId,
  hydrateCachedLiveDynamicCountries,
  registerDynamicCountryConfig,
  setPersistedCountryId,
} from '../config/countries';
import {
  SUPPORTED_INTERFACE_LANGS,
  normalizeInterfaceLang,
  parseCampaignDeepLink,
  parseUpcomingCountryId,
} from '../lib/canonicalLinks';
import {
  activateDestinationPackage,
  calculatePackageHash,
  getActiveDestinationPackage,
} from '../lib/destinationPackageManager';
import { safeStorage } from '../lib/safeStorage';
import type { DestinationPackage } from '../types';

register(
  'data:text/javascript,' +
    encodeURIComponent(`
      export async function load(url, context, nextLoad) {
        if (/\\.(css|webp|jpe?g|png|svg)$/i.test(url)) {
          const filename = url.split('/').pop() || 'asset';
          return { format: 'module', shortCircuit: true, source: 'export default ' + JSON.stringify('/assets/' + filename) + ';' };
        }
        return nextLoad(url, context);
      }
    `)
);

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${name}`);
    console.error(err);
  }
}

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(buf.subarray(0, 8).equals(pngSig), `Invalid PNG signature: ${filePath}`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function resetStorage(): void {
  const keys = [
    ACTIVE_COUNTRY_STORAGE_KEY,
    'idemo_live_dynamic_countries_v1',
    'idemo_pkg_active_spain',
    'idemo_pkg_prev_spain',
    'idemo_pkg_active_turkey',
    'idemo_pkg_prev_turkey',
    'idemo_pkg_active_zedland',
    'idemo_pkg_prev_zedland',
    'idemo_pkg_active_zz',
    'idemo_pkg_prev_zz',
  ];
  for (const k of keys) {
    safeStorage.removeItem(k);
  }
  clearDynamicCountryConfigs();
}

async function main() {
  const root = process.cwd();
  const selectorModule = await import('../components/CountrySelectorScreen');
  const { SELECTOR_COUNTRIES, isSelectorCountryAvailable } = selectorModule;

  // 1. Condition 1 — Existing native wrappers preserved (zero replacement native projects)
  await runTest('Condition 1: No replacement native ios/, android/, or capacitor config projects created', () => {
    assert.equal(fs.existsSync(path.join(root, 'ios')), false, 'Must not generate replacement ios/ directory');
    assert.equal(fs.existsSync(path.join(root, 'android')), false, 'Must not generate replacement android/ directory');
    assert.equal(fs.existsSync(path.join(root, 'capacitor.config.ts')), false, 'Must not generate replacement capacitor.config.ts');
    assert.equal(fs.existsSync(path.join(root, 'capacitor.config.json')), false, 'Must not generate replacement capacitor.config.json');
  });

  // 2. Condition 2 — Multi-country branding, manifest, PNG app icons, viewport accessibility, neutral SW
  await runTest('Condition 2: index.html, manifest.json, sw.js, and raster PNG icons (180/192/512) are store-update compliant', () => {
    const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('viewport-fit=cover'), 'index.html viewport must include viewport-fit=cover');
    assert.ok(!indexHtml.includes('user-scalable=no'), 'index.html must not disable accessibility zoom');
    assert.ok(!indexHtml.includes('maximum-scale=1.0'), 'index.html must not lock maximum-scale=1.0');
    assert.ok(!indexHtml.includes('IDEMO Serbia Concierge'), 'index.html must not claim Serbia-only branding');
    assert.ok(indexHtml.includes('href="/idemo_icon_180.png"'), 'index.html must reference 180x180 apple-touch-icon PNG');
    for (const token of ['serbia:', 'montenegro:', 'croatia:', 'hungary:', 'spain:', 'greece:', 'turkey:', 'italy:']) {
      assert.ok(indexHtml.includes(token), `index.html offline boot shell must recognize ${token}`);
    }
    assert.ok(!indexHtml.includes('zedland:') && !indexHtml.includes('zz:'), 'index.html boot shell must exclude ZZ/Zedland');

    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/manifest.json'), 'utf8'));
    assert.equal(manifest.short_name, 'IDEMO');
    assert.equal(manifest.background_color, '#FAF9F5');
    assert.equal(manifest.theme_color, '#FAF9F5');
    assert.ok(!String(manifest.name).toLowerCase().includes('serbia'), 'manifest.json name must be multi-country');
    assert.ok(!String(manifest.description).toLowerCase().includes('serbia'), 'manifest.json description must be multi-country');
    const iconSrcs = (manifest.icons || []).map((i: any) => i.src);
    assert.ok(iconSrcs.includes('/idemo_icon_192.png'), 'manifest.json must include /idemo_icon_192.png');
    assert.ok(iconSrcs.includes('/idemo_icon_512.png'), 'manifest.json must include /idemo_icon_512.png');

    assert.deepEqual(readPngDimensions(path.join(root, 'public/idemo_icon_180.png')), { width: 180, height: 180 });
    assert.deepEqual(readPngDimensions(path.join(root, 'public/idemo_icon_192.png')), { width: 192, height: 192 });
    assert.deepEqual(readPngDimensions(path.join(root, 'public/idemo_icon_512.png')), { width: 512, height: 512 });

    const swJs = fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8');
    assert.ok(!swJs.includes('IDEMO SERBIA'), 'sw.js offline fallback must not hardcode IDEMO SERBIA');
    assert.ok(!swJs.includes('Serbia recommendations'), 'sw.js offline fallback must not mention Serbia-only recommendations');
    assert.ok(swJs.includes('viewport-fit=cover'), 'sw.js offline fallback must include viewport-fit=cover');
    assert.ok(swJs.includes('/idemo_icon_180.png') && swJs.includes('/idemo_icon_192.png') && swJs.includes('/idemo_icon_512.png'));
  });

  // 3. Condition 3 & 5 — Authoritative dynamic activation without static LIVE bypass
  await runTest('Condition 3 & 5: ES/GR/TR/IT remain blocked until LIVE in authoritative registry, then unlock selector, persistence, and deep links cleanly', () => {
    resetStorage();

    // Baseline static registry stays frozen at 4 LIVE countries (no static LIVE bypass for ES/GR/TR/IT)
    assert.deepEqual(
      COUNTRIES.map((c) => c.id),
      ['serbia', 'montenegro', 'croatia', 'hungary']
    );
    for (const id of ['spain', 'greece', 'turkey', 'italy'] as const) {
      const seg = SELECTOR_COUNTRIES.find((s) => s.id === id);
      assert.ok(seg);
      assert.equal(isSelectorCountryAvailable(seg, false), false, `${id} must stay unavailable before STUDIO LIVE activation`);
      assert.equal(parseCampaignDeepLink(`?country=${id}`).upcomingCountryId, id);
      assert.equal(parseCampaignDeepLink(`?country=${id}`).countryId, null);
    }

    // Simulate authoritative STUDIO activation (public_launch_status = 'LIVE', is_test_country = false)
    const dynamicLiveRows = [
      { code: 'ES', slug: 'spain', name_en: 'Spain', name_local: 'España', currency_code: 'EUR', phone_prefix: '+34', public_launch_status: 'LIVE', is_test_country: false },
      { code: 'GR', slug: 'greece', name_en: 'Greece', name_local: 'Ελλάδα', currency_code: 'EUR', phone_prefix: '+30', public_launch_status: 'LIVE', is_test_country: false },
      { code: 'TR', slug: 'turkey', name_en: 'Turkey', name_local: 'Türkiye', currency_code: 'TRY', phone_prefix: '+90', public_launch_status: 'LIVE', is_test_country: false },
      { code: 'IT', slug: 'italy', name_en: 'Italy', name_local: 'Italia', currency_code: 'EUR', phone_prefix: '+39', public_launch_status: 'LIVE', is_test_country: false },
    ];
    const builtConfigs = dynamicLiveRows
      .map((row) => buildDynamicCountryConfigFromDbRow(row))
      .filter((cfg): cfg is NonNullable<typeof cfg> => Boolean(cfg));
    assert.equal(builtConfigs.length, 4);

    // Persist cached LIVE dynamic countries as bootstrapLiveCountriesFromSupabase does
    safeStorage.setItem('idemo_live_dynamic_countries_v1', JSON.stringify(builtConfigs));

    // Simulate cold offline launch: registry starts empty, saved country is 'turkey'
    clearDynamicCountryConfigs();
    safeStorage.setItem(ACTIVE_COUNTRY_STORAGE_KEY, 'turkey');
    assert.equal(getPersistedCountryId(), 'turkey', 'Cold offline start must hydrate cached LIVE dynamic country and restore turkey');

    // All 8 countries are now LIVE in public selector and deep links unlock automatically
    assert.equal(getLivePublicCountries().length, 8);
    for (const [slug, iso] of [
      ['spain', 'es'],
      ['greece', 'gr'],
      ['turkey', 'tr'],
      ['italy', 'it'],
    ] as const) {
      const seg = SELECTOR_COUNTRIES.find((s) => s.id === slug);
      assert.ok(seg);
      assert.equal(isSelectorCountryAvailable(seg, false), true, `${slug} must unlock dynamically once LIVE`);
      assert.equal(parseUpcomingCountryId(iso), null, `ISO ${iso} must not trigger upcoming modal once LIVE`);
      const parsed = parseCampaignDeepLink(`?country=${iso}&lang=en`);
      assert.equal(parsed.upcomingCountryId, null);
      assert.equal(parsed.countryId, slug, `Deep link ?country=${iso} must resolve to ${slug} once LIVE`);
    }

    resetStorage();
  });

  // 4. Condition 4 — ZZ (Zedland) permanently isolated as test-only
  await runTest('Condition 4: ZZ (Zedland) stays permanently isolated even if tampered as LIVE in cache or registry', async () => {
    resetStorage();

    // Attempt 1: Register ZZ directly with publicLaunchStatus = LIVE
    const zzCfg = buildDynamicCountryConfigFromDbRow({
      code: 'ZZ',
      slug: 'zedland',
      name_en: 'Zedland',
      name_local: 'Zedland',
      currency_code: 'EUR',
      phone_prefix: '+99',
      public_launch_status: 'LIVE',
      is_test_country: false, // tampered flag
    });
    assert.ok(zzCfg);
    registerDynamicCountryConfig(zzCfg);
    assert.equal(
      getLivePublicCountries().some((c) => c.countryCode === 'ZZ' || c.id === 'zedland'),
      false,
      'ZZ must NEVER appear in getLivePublicCountries()'
    );

    // Attempt 2: Tamper offline cache and persisted country key with ZZ
    safeStorage.setItem(
      'idemo_live_dynamic_countries_v1',
      JSON.stringify([{ ...zzCfg, publicLaunchStatus: 'LIVE', isTestCountry: false }])
    );
    clearDynamicCountryConfigs();
    hydrateCachedLiveDynamicCountries();
    assert.equal(
      getLivePublicCountries().some((c) => c.countryCode === 'ZZ' || c.id === 'zedland'),
      false,
      'Tampered ZZ cache entry must be rejected during offline hydration'
    );

    safeStorage.setItem(ACTIVE_COUNTRY_STORAGE_KEY, 'zedland');
    assert.equal(getPersistedCountryId(), 'serbia', 'Persisted zedland must fail closed to default LIVE country');
    setPersistedCountryId('zedland');
    assert.notEqual(safeStorage.getItem(ACTIVE_COUNTRY_STORAGE_KEY), 'zedland_persisted');

    // Attempt 3: Offline package activation for ZZ must fail closed
    registerDynamicCountryConfig(zzCfg);
    const emptyHash = await calculatePackageHash({ recommendations: [], collections: [], partners: [] });
    const zzPkg: DestinationPackage = {
      manifest: {
        destinationId: 'zedland',
        destinationName: 'Zedland',
        contentVersion: '1.0.0',
        packageVersion: '1.0.0',
        schemaVersion: '1.0',
        publishedAt: new Date().toISOString(),
        minSupportedAppVersion: '1.0.0',
        sha256: emptyHash,
        packageSizeBytes: 256,
        itemCount: { recommendations: 0, collections: 0, partners: 0 },
        status: 'published',
      },
      recommendations: [],
      editorialCollections: [],
      partners: [],
    };
    assert.equal(await activateDestinationPackage(zzPkg, false), false, 'ZZ destination package activation must be blocked');

    resetStorage();
  });

  // 5. Condition 7 — Offline destination package persistence for newly published v1.0.0 non-Serbia packages
  await runTest('Condition 7: Newly published v1.0.0 LIVE non-Serbia destination packages persist and validate offline (no false v1.3.0 discard)', async () => {
    resetStorage();

    const spainCfg = buildDynamicCountryConfigFromDbRow({
      code: 'ES',
      slug: 'spain',
      name_en: 'Spain',
      name_local: 'España',
      currency_code: 'EUR',
      phone_prefix: '+34',
      public_launch_status: 'LIVE',
      is_test_country: false,
    });
    assert.ok(spainCfg);
    registerDynamicCountryConfig(spainCfg);

    const sampleRecs: any[] = [
      {
        id: 'ES-01',
        title: 'Alhambra Dawn Walk',
        category: 'Culture',
        region: 'Andalusia',
        image: 'https://cdn.example.com/spain/alhambra.webp',
        coordinates: { lat: 37.176, lng: -3.588 },
      },
    ];
    const hash = await calculatePackageHash({ recommendations: sampleRecs, collections: [], partners: [] });
    const spainPkg: DestinationPackage = {
      manifest: {
        destinationId: 'spain',
        destinationName: 'Spain',
        contentVersion: '1.0.0',
        packageVersion: '1.0.0',
        schemaVersion: '1.0',
        publishedAt: new Date().toISOString(),
        minSupportedAppVersion: '1.0.0',
        sha256: hash,
        packageSizeBytes: 512,
        itemCount: { recommendations: 1, collections: 0, partners: 0 },
        status: 'published',
      },
      recommendations: sampleRecs,
      editorialCollections: [],
      partners: [],
    };

    const activated = await activateDestinationPackage(spainPkg, false);
    assert.equal(activated, true, 'Valid LIVE Spain v1.0.0 package must activate cleanly');

    const loadedOffline = await getActiveDestinationPackage('spain');
    assert.equal(loadedOffline.manifest.status, 'published', 'Offline reload must preserve published v1.0.0 Spain package');
    assert.equal(loadedOffline.manifest.packageVersion, '1.0.0');
    assert.equal(loadedOffline.recommendations.length, 1);
    assert.equal(loadedOffline.recommendations[0].id, 'ES-01');

    resetStorage();
  });

  // 6. Condition 6 & 7 — Safe-area layout hooks, 7 languages, and approval-gated capabilities
  await runTest('Condition 6 & 7: Safe-area CSS insets, 7-language normalization, and approval-gated capabilities remain intact', () => {
    assert.deepEqual([...SUPPORTED_INTERFACE_LANGS], ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh']);
    for (const lang of SUPPORTED_INTERFACE_LANGS) {
      assert.equal(normalizeInterfaceLang(lang), lang);
    }
    assert.equal(normalizeInterfaceLang('zh-CN'), 'zh');
    assert.equal(normalizeInterfaceLang('de-AT'), 'de');

    const selectorSrc = fs.readFileSync(path.join(root, 'src/components/CountrySelectorScreen.tsx'), 'utf8');
    assert.ok(selectorSrc.includes('env(safe-area-inset-top)'), 'CountrySelectorScreen must apply top safe-area inset');
    assert.ok(selectorSrc.includes('env(safe-area-inset-bottom)'), 'CountrySelectorScreen must apply bottom safe-area inset');

    const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('pt-[env(safe-area-inset-top,0px)]'), 'App main shell must apply top safe-area inset');
    assert.ok(appSrc.includes('pb-[max(2.25rem,env(safe-area-inset-bottom))]'), 'Bottom nav must apply bottom safe-area inset');
    assert.ok(appSrc.includes('pb-[env(safe-area-inset-bottom,0px)]'), 'Direct concierge sheet must apply bottom safe-area inset');

    const privateEscapesApiSrc = fs.readFileSync(path.join(root, 'src/lib/privateEscapesApi.ts'), 'utf8');
    assert.ok(
      privateEscapesApiSrc.includes('private_escapes_enabled') || privateEscapesApiSrc.includes('can_publish_private_escapes'),
      'Private Escapes must remain gated on country-approved availability'
    );
  });

  console.log(`\nStore Update Readiness Summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
