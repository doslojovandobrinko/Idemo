/**
 * Wave 1 (Cluster A) Contract Test Suite
 * Verifies the authoritative `CountryCapabilities` contract and strict non-Serbia-fallback
 * helpers in `src/config/countries.ts`.
 *
 * Run: bun src/tests/countryCapabilitiesContract.test.ts
 */

import {
  DEFAULT_UNCONFIGURED_COUNTRY_CAPABILITIES,
  buildDynamicCountryConfigFromDbRow,
  clearDynamicCountryConfigs,
  getCountryCapabilities,
  getCountryPartnerMetaStrict,
  getCountryServiceAreasStrict,
  hydrateCachedLiveDynamicCountries,
  registerDynamicCountryConfig,
  type CountryCapabilities,
} from '../config/countries';
import { safeStorage } from '../lib/safeStorage';

let passed = 0;
let failed = 0;

function assert(condition: unknown, message: string): void {
  if (!condition) {
    failed += 1;
    console.error(`  FAIL: ${message}`);
    throw new Error(message);
  }
}

function test(name: string, fn: () => void): void {
  clearDynamicCountryConfigs();
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`ERROR in "${name}":`, err instanceof Error ? err.message : err);
  } finally {
    clearDynamicCountryConfigs();
  }
}

function assertAllFalse(caps: CountryCapabilities, label: string): void {
  for (const [key, val] of Object.entries(caps)) {
    assert(val === false, `${label}: expected capabilities.${key} === false, got ${String(val)}`);
  }
}

// 1. Built-in countries (RS, ME, HR, HU)
test('Built-in countries expose explicit capabilities and RS-only EXPO 2027', () => {
  const rs = getCountryCapabilities('serbia');
  assert(rs.partnerCarouselConfigured === true, 'RS partnerCarouselConfigured must be true');
  assert(rs.suggestedOutingsEnabled === true, 'RS suggestedOutingsEnabled must be true');
  assert(rs.privateEscapesEnabled === true, 'RS privateEscapesEnabled must be true');
  assert(rs.madeInCountryEnabled === true, 'RS madeInCountryEnabled must be true');
  assert(rs.personalRequestsConfigured === true, 'RS personalRequestsConfigured must be true');
  assert(rs.expo2027CampaignEnabled === true, 'RS expo2027CampaignEnabled must be true');
  assert(rs.partnerOnboardingRegionsConfigured === true, 'RS partnerOnboardingRegionsConfigured must be true');

  for (const id of ['montenegro', 'croatia', 'hungary', 'ME', 'HR', 'HU']) {
    const caps = getCountryCapabilities(id);
    assert(caps.partnerCarouselConfigured === true, `${id} partnerCarouselConfigured must be true`);
    assert(caps.suggestedOutingsEnabled === true, `${id} suggestedOutingsEnabled must be true`);
    assert(caps.privateEscapesEnabled === true, `${id} privateEscapesEnabled must be true`);
    assert(caps.madeInCountryEnabled === true, `${id} madeInCountryEnabled must be true`);
    assert(caps.personalRequestsConfigured === true, `${id} personalRequestsConfigured must be true`);
    assert(caps.partnerOnboardingRegionsConfigured === true, `${id} partnerOnboardingRegionsConfigured must be true`);
    assert(caps.expo2027CampaignEnabled === false, `${id} expo2027CampaignEnabled must be false`);
  }

  assert(getCountryPartnerMetaStrict('RS')?.taxIdLabel === 'PIB', 'RS taxIdLabel must be PIB');
  assert(getCountryPartnerMetaStrict('ME')?.taxIdDigits === '8', 'ME taxIdDigits must be 8');
  assert(getCountryPartnerMetaStrict('HR')?.taxIdLabel === 'OIB', 'HR taxIdLabel must be OIB');
  assert(getCountryPartnerMetaStrict('HU')?.taxIdLabel === 'Adószám', 'HU taxIdLabel must be Adószám');

  assert(
    getCountryServiceAreasStrict('RS').some((a) => a.slug === 'belgrade'),
    'RS serviceAreas must include belgrade'
  );
  assert(
    getCountryServiceAreasStrict('HR').some((a) => a.slug === 'dubrovnik_south'),
    'HR serviceAreas must include dubrovnik_south'
  );
});

// 2. Expansion countries (ES, GR, IT, TR) fail closed by default and return exact local partner metadata
test('Expansion countries (ES, GR, IT, TR) fail closed by default without Serbia fallback', () => {
  const expectedTax: Record<string, { slug: string; label: string; digits: string; sampleArea: string }> = {
    ES: { slug: 'spain', label: 'NIF / CIF', digits: '9', sampleArea: 'madrid' },
    GR: { slug: 'greece', label: 'AFM', digits: '9', sampleArea: 'athens_attica' },
    IT: { slug: 'italy', label: 'Partita IVA', digits: '11', sampleArea: 'rome_lazio' },
    TR: { slug: 'turkey', label: 'VKN', digits: '10', sampleArea: 'istanbul_bosphorus' },
  };

  for (const [code, spec] of Object.entries(expectedTax)) {
    const built = buildDynamicCountryConfigFromDbRow({
      code,
      public_launch_status: 'LIVE',
      is_test_country: false,
    });
    assert(built !== null, `${code} must build from DB row`);
    registerDynamicCountryConfig(built!);

    assertAllFalse(getCountryCapabilities(spec.slug), `${spec.slug} by slug`);
    assertAllFalse(getCountryCapabilities(code), `${code} by ISO code`);
    assertAllFalse(getCountryCapabilities(code.toLowerCase()), `${code} by lowercase ISO code`);

    const meta = getCountryPartnerMetaStrict(spec.slug);
    assert(meta !== null, `${code} partnerMeta must be present when registered`);
    assert(meta!.taxIdLabel === spec.label, `${code} taxIdLabel expected ${spec.label}, got ${meta!.taxIdLabel}`);
    assert(meta!.taxIdDigits === spec.digits, `${code} taxIdDigits expected ${spec.digits}, got ${meta!.taxIdDigits}`);

    const areas = getCountryServiceAreasStrict(code);
    assert(areas.length > 0, `${code} serviceAreas must be non-empty`);
    assert(
      areas.some((a) => a.slug === spec.sampleArea),
      `${code} serviceAreas must include ${spec.sampleArea}`
    );
    assert(
      !areas.some((a) => a.slug === 'belgrade'),
      `${code} serviceAreas must never contain Serbian region belgrade`
    );
  }
});

// 3. Unknown, empty, unregistered, and ZZ test countries fail closed with zero Serbia fallback
test('Unknown, unregistered, and ZZ test countries strictly fail closed without Serbia fallback', () => {
  // Unregistered expansion country before bootstrap
  assertAllFalse(getCountryCapabilities('italy'), 'unregistered italy');
  assert(getCountryPartnerMetaStrict('italy') === null, 'unregistered italy partnerMeta must be null');
  assert(getCountryServiceAreasStrict('italy').length === 0, 'unregistered italy serviceAreas must be []');

  // Invalid / unknown inputs
  for (const invalid of [null, undefined, '', '   ', 'atlantis', 'XX']) {
    assertAllFalse(getCountryCapabilities(invalid), `invalid(${String(invalid)})`);
    assert(getCountryPartnerMetaStrict(invalid) === null, `invalid(${String(invalid)}) partnerMeta must be null`);
    assert(getCountryServiceAreasStrict(invalid).length === 0, `invalid(${String(invalid)}) serviceAreas must be []`);
  }

  // Test country ZZ / zedland with hostile DB override trying to enable all capabilities & LIVE status
  const zz = buildDynamicCountryConfigFromDbRow({
    code: 'ZZ',
    slug: 'zedland',
    name_en: 'Zedland',
    public_launch_status: 'LIVE',
    is_test_country: true,
    config: {
      capabilities: {
        partnerCarouselConfigured: true,
        suggestedOutingsEnabled: true,
        privateEscapesEnabled: true,
        madeInCountryEnabled: true,
        personalRequestsConfigured: true,
        expo2027CampaignEnabled: true,
        partnerOnboardingRegionsConfigured: true,
      },
    },
  });
  assert(zz !== null, 'ZZ builds for internal test handling');
  assertAllFalse(zz!.capabilities!, 'ZZ built capabilities must all be false');
  registerDynamicCountryConfig(zz!);
  assertAllFalse(getCountryCapabilities('ZZ'), 'ZZ registered capabilities must all be false');
  assertAllFalse(getCountryCapabilities('zedland'), 'zedland registered capabilities must all be false');
  assert(getCountryPartnerMetaStrict('ZZ') === null, 'ZZ partnerMetaStrict must be null');
  assert(getCountryServiceAreasStrict('ZZ').length === 0, 'ZZ serviceAreasStrict must be []');
});

// 4. Dynamic DB capability overrides respect boolean opt-ins while blocking non-RS EXPO 2027 and non-booleans
test('Dynamic capability overrides sanitize types and block non-RS expo2027CampaignEnabled', () => {
  const it = buildDynamicCountryConfigFromDbRow({
    code: 'IT',
    public_launch_status: 'LIVE',
    is_test_country: false,
    config: {
      capabilities: {
        partnerCarouselConfigured: true,
        expo2027CampaignEnabled: true,
        suggestedOutingsEnabled: 'true',
        privateEscapesEnabled: 1,
      },
    },
  });
  assert(it !== null, 'IT builds cleanly');
  registerDynamicCountryConfig(it!);

  const caps = getCountryCapabilities('IT');
  assert(caps.partnerCarouselConfigured === true, 'IT valid boolean opt-in must be respected');
  assert(caps.expo2027CampaignEnabled === false, 'IT must NEVER allow expo2027CampaignEnabled');
  assert(caps.suggestedOutingsEnabled === false, 'Non-boolean string must fail closed');
  assert(caps.privateEscapesEnabled === false, 'Non-boolean number must fail closed');
  assert(caps.madeInCountryEnabled === false, 'Omitted flag must remain false');
  assert(caps.personalRequestsConfigured === false, 'Omitted flag must remain false');
  assert(caps.partnerOnboardingRegionsConfigured === false, 'Omitted flag must remain false');

  // Immutability check: mutating returned copy does not corrupt singleton or subsequent calls
  caps.partnerOnboardingRegionsConfigured = true;
  assert(
    getCountryCapabilities('IT').partnerOnboardingRegionsConfigured === false,
    'Mutating returned capabilities copy must not affect subsequent calls'
  );
  assert(
    Object.isFrozen(DEFAULT_UNCONFIGURED_COUNTRY_CAPABILITIES),
    'DEFAULT_UNCONFIGURED_COUNTRY_CAPABILITIES must be frozen'
  );
});

// 5. Offline cache hydration sanitizes tampered capabilities and spotlights
test('hydrateCachedLiveDynamicCountries sanitizes tampered cached capabilities', () => {
  const key = 'idemo_live_dynamic_countries_v1';
  const previous = safeStorage.getItem(key);
  try {
    const it = buildDynamicCountryConfigFromDbRow({
      code: 'IT',
      public_launch_status: 'LIVE',
      is_test_country: false,
    })!;
    const tampered = {
      ...it,
      spotlight: { title: 'Injected' },
      capabilities: {
        ...DEFAULT_UNCONFIGURED_COUNTRY_CAPABILITIES,
        expo2027CampaignEnabled: true,
        partnerCarouselConfigured: true,
      },
    };
    safeStorage.setItem(key, JSON.stringify([tampered]));
    const loaded = hydrateCachedLiveDynamicCountries();
    assert(loaded.length === 1, 'Expected 1 hydrated country');
    assert(loaded[0].spotlight === null, 'Cached spotlight must be stripped');
    const caps = getCountryCapabilities('IT');
    assert(caps.expo2027CampaignEnabled === false, 'Cached non-RS expo2027CampaignEnabled must be forced false');
    assert(caps.partnerCarouselConfigured === true, 'Valid cached boolean capability preserved');
  } finally {
    if (previous === null) {
      safeStorage.removeItem(key);
    } else {
      safeStorage.setItem(key, previous);
    }
  }
});

console.log(`\nWave 1 CountryCapabilities contract summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  process.exit(1);
}
