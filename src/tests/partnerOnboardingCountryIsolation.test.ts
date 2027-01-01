/**
 * Wave 2 (Cluster B — F02, F03, F04) Contract Test Suite
 * Verifies:
 *   - F02: Country-scoped canonical regions for all 8 LIVE countries (RS, ME, HR, HU, ES, GR, IT, TR)
 *          and strict fail-closed empty regions for unknown / unconfigured / ZZ countries (zero Serbia fallback).
 *   - F03: Removal of hardcoded client-side 9999 / 8888 admin/concierge PIN role-escalation bypasses
 *          in PartnersScreen.tsx and removal of Serbia onboarding defaults.
 *   - F04: Country-aware Tax ID qualification, sanitization, validation, and contact placeholders
 *          (RS PIB, ME PIB, HR OIB, HU Adószám, TR VKN, ES alphanumeric NIF/CIF, GR AFM, IT 11-digit Partita IVA,
 *          and neutral fail-closed Tax ID for unconfigured/unknown/ZZ countries).
 *
 * Run: bun src/tests/partnerOnboardingCountryIsolation.test.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  buildDynamicCountryConfigFromDbRow,
  clearDynamicCountryConfigs,
  registerDynamicCountryConfig,
} from '../config/countries';
import {
  CANONICAL_REGION_IDS,
  GREECE_CANONICAL_REGION_IDS,
  ITALY_CANONICAL_REGION_IDS,
  SPAIN_CANONICAL_REGION_IDS,
  TURKEY_CANONICAL_REGION_IDS,
  getCanonicalRegionIdsForCountry,
  getCanonicalRegionLabel,
  getDefaultCanonicalRegionForCountry,
  getPartnerTaxSpec,
  sanitizePartnerTaxInput,
  sanitizeServiceCoverageRegions,
  validateAndNormalizePassportTransportAndCoverage,
  validatePartnerTaxId,
} from '../lib/partnerPassportConfig';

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

function registerExpansionCountries(): void {
  for (const code of ['ES', 'GR', 'IT', 'TR']) {
    const built = buildDynamicCountryConfigFromDbRow({
      code,
      public_launch_status: 'LIVE',
      is_test_country: false,
    });
    if (built) registerDynamicCountryConfig(built);
  }
}

// 1. F02 — All 8 LIVE countries have distinct country-scoped canonical regions (zero Serbia leakage)
test('F02: ES, GR, IT, TR expose own canonical regions and never leak Serbian sa-belgrade-001', () => {
  registerExpansionCountries();

  const matrix: Array<{
    country: string;
    iso: string;
    expectedRegions: readonly string[];
    expectedDefault: string;
  }> = [
    { country: 'spain', iso: 'ES', expectedRegions: SPAIN_CANONICAL_REGION_IDS, expectedDefault: 'sa-es-madrid' },
    { country: 'greece', iso: 'GR', expectedRegions: GREECE_CANONICAL_REGION_IDS, expectedDefault: 'sa-gr-athens-attica' },
    { country: 'italy', iso: 'IT', expectedRegions: ITALY_CANONICAL_REGION_IDS, expectedDefault: 'sa-it-rome-lazio' },
    { country: 'turkey', iso: 'TR', expectedRegions: TURKEY_CANONICAL_REGION_IDS, expectedDefault: 'sa-tr-istanbul-bosphorus' },
  ];

  for (const row of matrix) {
    const bySlug = getCanonicalRegionIdsForCountry(row.country);
    const byIso = getCanonicalRegionIdsForCountry(row.iso);
    assert(bySlug.length === row.expectedRegions.length, `${row.country} region count mismatch`);
    assert(byIso.length === row.expectedRegions.length, `${row.iso} region count mismatch`);
    assert(getDefaultCanonicalRegionForCountry(row.country) === row.expectedDefault, `${row.country} default mismatch`);
    assert(getDefaultCanonicalRegionForCountry(row.iso) === row.expectedDefault, `${row.iso} default mismatch`);
    for (const srId of CANONICAL_REGION_IDS) {
      assert(!bySlug.includes(srId), `${row.country} must NEVER contain Serbian region ${srId}`);
    }
    for (const regionId of bySlug) {
      assert(Boolean(getCanonicalRegionLabel(regionId)), `${regionId} must have human-readable label`);
    }
  }

  // Passing a stale Serbian region into Italy validation must normalize to Italy default, NOT keep sa-belgrade-001
  const normalizedIt = validateAndNormalizePassportTransportAndCoverage(
    {
      canonicalRegion: 'sa-belgrade-001',
      transportArrangement: 'none',
      transportCapacities: [],
      legacyTransportCapacity: 'none',
      serviceCoverageScope: 'regional',
      serviceCoverageRegions: ['sa-belgrade-001', 'sa-it-florence-tuscany'],
    },
    'italy'
  );
  assert(normalizedIt.valid === true, 'Italy validation with valid Italian regional coverage should pass');
  assert(
    normalizedIt.normalized.canonical_region === 'sa-it-rome-lazio',
    `Expected sa-it-rome-lazio, got ${normalizedIt.normalized.canonical_region}`
  );
  assert(
    normalizedIt.normalized.service_coverage_regions?.length === 1 &&
      normalizedIt.normalized.service_coverage_regions[0] === 'sa-it-florence-tuscany',
    'Cross-country Serbian region must be stripped from Italy service_coverage_regions'
  );
});

// 2. F02 — Unknown, unconfigured, and ZZ test countries strictly fail closed (zero Serbia regions)
test('F02: Unknown, unconfigured, and ZZ countries return empty canonical regions (zero Serbia fallback)', () => {
  for (const unknown of ['ZZ', 'zedland', 'atlantis', 'PT', 'portugal', '']) {
    const regions = getCanonicalRegionIdsForCountry(unknown);
    const def = getDefaultCanonicalRegionForCountry(unknown);
    assert(regions.length === 0, `${unknown || '(empty)'} must return 0 regions, got ${regions.length}`);
    assert(def === '', `${unknown || '(empty)'} default region must be empty string, got ${def}`);
    assert(
      sanitizeServiceCoverageRegions(['sa-belgrade-001'], unknown).length === 0,
      `${unknown || '(empty)'} must reject Serbian coverage regions`
    );
  }

  const normalizedUnknown = validateAndNormalizePassportTransportAndCoverage(
    {
      canonicalRegion: 'sa-belgrade-001',
      transportArrangement: 'none',
      transportCapacities: [],
      legacyTransportCapacity: 'none',
      serviceCoverageScope: 'regional',
      serviceCoverageRegions: ['sa-belgrade-001'],
    },
    'portugal'
  );
  assert(normalizedUnknown.valid === false, 'Unconfigured country regional coverage must fail closed');
  assert(
    normalizedUnknown.errorCode === 'SERVICE_COVERAGE_REGIONS_REQUIRED',
    'Unconfigured country must require valid regions'
  );
  assert(
    normalizedUnknown.normalized.canonical_region === '',
    `Unconfigured country must not default to Serbia, got ${normalizedUnknown.normalized.canonical_region}`
  );
});

// 3. F04 — Country-aware Tax ID qualification, sanitization & validation across all 8 countries + unknown/ZZ
test('F04: All 8 countries enforce local Tax ID conventions and zero Serbia PIB/example.rs leakage', () => {
  registerExpansionCountries();

  // Spain: alphanumeric NIF / CIF (9 chars)
  const esSpec = getPartnerTaxSpec('spain');
  assert(esSpec.taxCode === 'NIF / CIF', `ES taxCode expected NIF / CIF, got ${esSpec.taxCode}`);
  assert(esSpec.alphanumeric === true, 'ES must allow alphanumeric input');
  assert(esSpec.maxLength === 9, 'ES maxLength must be 9');
  assert(esSpec.sampleWebsite === 'https://espana-curated.es', `ES website mismatch: ${esSpec.sampleWebsite}`);
  assert(sanitizePartnerTaxInput('b1234-5678', 'spain') === 'B1234-567', 'ES sanitizer keeps uppercase alphanumeric');
  assert(sanitizePartnerTaxInput('b12345678', 'spain') === 'B12345678', 'ES sanitizer keeps CIF letter prefix');
  assert(validatePartnerTaxId('B12345678', 'spain') === true, 'Valid Spanish CIF B12345678 must pass');
  assert(validatePartnerTaxId('12345678A', 'spain') === true, 'Valid Spanish NIF 12345678A must pass');
  assert(validatePartnerTaxId('X1234567L', 'spain') === true, 'Valid Spanish NIE X1234567L must pass');
  assert(validatePartnerTaxId('123456789', 'spain') === false, 'Pure 9-digit Serbian PIB must fail Spanish NIF/CIF validation');

  // Italy: 11-digit Partita IVA
  const itSpec = getPartnerTaxSpec('italy');
  assert(itSpec.taxCode === 'Partita IVA', `IT taxCode expected Partita IVA, got ${itSpec.taxCode}`);
  assert(itSpec.maxLength === 11, 'IT maxLength must be 11');
  assert(itSpec.alphanumeric === false, 'IT Partita IVA is numeric');
  assert(itSpec.sampleWebsite === 'https://italia-curated.it', `IT website mismatch: ${itSpec.sampleWebsite}`);
  assert(sanitizePartnerTaxInput('01234567890', 'italy') === '01234567890', 'IT sanitizer must preserve 11 digits');
  assert(validatePartnerTaxId('01234567890', 'italy') === true, 'Valid 11-digit Partita IVA must pass');
  assert(validatePartnerTaxId('101234567', 'italy') === false, '9-digit Serbian PIB must fail Italian Partita IVA');

  // Greece: 9-digit AFM
  const grSpec = getPartnerTaxSpec('greece');
  assert(grSpec.taxCode === 'AFM', `GR taxCode expected AFM, got ${grSpec.taxCode}`);
  assert(grSpec.maxLength === 9, 'GR maxLength must be 9');
  assert(grSpec.sampleWebsite === 'https://hellas-curated.gr', `GR website mismatch: ${grSpec.sampleWebsite}`);
  assert(validatePartnerTaxId('094014201', 'greece') === true, 'Valid 9-digit AFM must pass');
  assert(validatePartnerTaxId('09401420', 'greece') === false, '8-digit AFM must fail');

  // Turkey: 10-digit VKN
  const trSpec = getPartnerTaxSpec('turkey');
  assert(trSpec.taxCode === 'VKN', `TR taxCode expected VKN, got ${trSpec.taxCode}`);
  assert(trSpec.maxLength === 10, 'TR maxLength must be 10');
  assert(validatePartnerTaxId('1234567890', 'turkey') === true, 'Valid 10-digit VKN must pass');

  // Legacy 4 countries preserved verbatim
  assert(validatePartnerTaxId('101234567', 'serbia') === true, 'RS 9-digit PIB passes');
  assert(validatePartnerTaxId('02123456', 'montenegro') === true, 'ME 8-digit PIB passes');
  assert(validatePartnerTaxId('12345678901', 'croatia') === true, 'HR 11-digit OIB passes');
  assert(validatePartnerTaxId('12345678', 'hungary') === true, 'HU 8-digit Adószám passes');
  assert(validatePartnerTaxId('12345678241', 'hungary') === true, 'HU 11-digit Adószám passes');

  // Unknown / ZZ fails safe to neutral Tax ID (NEVER Serbia PIB / example.rs / +381)
  for (const unknown of ['ZZ', 'zedland', 'atlantis', '']) {
    const spec = getPartnerTaxSpec(unknown);
    assert(spec.taxCode === 'Tax ID', `${unknown || '(empty)'} must use neutral Tax ID, got ${spec.taxCode}`);
    assert(!spec.sampleWebsite.includes('.rs'), `${unknown || '(empty)'} must never leak .rs domain`);
    assert(!spec.samplePhone.includes('+381'), `${unknown || '(empty)'} must never leak +381 phone`);
    assert(!spec.sampleLicence.startsWith('RS-'), `${unknown || '(empty)'} must never leak RS- licence`);
  }
  assert(validatePartnerTaxId('101234567', 'ZZ') === false, 'ZZ test country must reject tax validation');
});

// 4. F03 & F04 Source Integrity — No hardcoded client-side 9999/8888 role bypasses or Serbia fallbacks
test('F03/F04 source guard: PartnersScreen removes client-side 9999/8888 backdoors & PartnerPassportWorkspace uses SSOT', () => {
  const partnersSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/PartnersScreen.tsx'),
    'utf8'
  );
  const workspaceSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/PartnerPassportWorkspace.tsx'),
    'utf8'
  );

  // F03: No hardcoded client PIN backdoors for admin/concierge role escalation
  assert(!partnersSrc.includes('pin9999'), 'PartnersScreen must not define or check pin9999');
  assert(!partnersSrc.includes('pin8888'), 'PartnersScreen must not define or check pin8888');
  assert(
    !partnersSrc.includes("setPortalRole('admin')") && !partnersSrc.includes("setPortalRole('concierge')"),
    'PartnersScreen must not grant admin/concierge portal roles via client-side PIN check'
  );
  assert(
    !partnersSrc.includes("'+381630000000'"),
    'PartnersScreen onboarding must not hardcode Serbian phone fallback'
  );
  assert(
    !partnersSrc.includes("'Belgrade Metro'"),
    'PartnersScreen onboarding must not hardcode Belgrade Metro fallback'
  );

  // F04: PartnerPassportWorkspace uses Wave 2 SSOT helpers and never hardcodes example.rs / +381 / 194 fallback
  assert(workspaceSrc.includes('getPartnerTaxSpec(selectedCountryId)'), 'Workspace must use getPartnerTaxSpec');
  assert(workspaceSrc.includes('validatePartnerTaxId(pibTrimmed, selectedCountryId)'), 'Workspace must use validatePartnerTaxId');
  assert(workspaceSrc.includes('sanitizePartnerTaxInput(e.target.value, selectedCountryId)'), 'Workspace must use sanitizePartnerTaxInput');
  assert(!workspaceSrc.includes("https://example.rs"), 'Workspace must not hardcode https://example.rs fallback');
  assert(!workspaceSrc.includes("'+381 64 1234567'"), 'Workspace must not hardcode +381 phone fallback');
  assert(!workspaceSrc.includes("? '112'\n                          : '194'"), 'Workspace must not default emergency number to Serbian 194');
  assert(
    workspaceSrc.includes('partner-regions-unconfigured-notice'),
    'Workspace must render fail-closed unconfigured region notice'
  );
});

console.log(`\nWave 2 Partner Onboarding & Tax Isolation summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  process.exit(1);
}
