/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CANONICAL_REGION_IDS,
  resolveEffectiveTransportCapacities,
  shouldShowTransportCapacityField,
  validateAndNormalizePassportTransportAndCoverage,
  evaluateServiceCoverageMatch,
  sanitizeTransportArrangement,
  sanitizeTransportCapacities,
  sanitizeServiceCoverageScope,
  sanitizeServiceCoverageRegions,
} from '../lib/partnerPassportConfig';
import {
  CANONICAL_REGIONS,
  getPartnerFitAnalysis,
  resolveDeterministicPartnerPriorityRanks,
  savePartnerProfileDraft,
} from '../lib/partnerService';
import { partnerSessionStorage } from '../lib/partnerSessionStorage';
import { safeStorage } from '../lib/safeStorage';
import { TRANSLATIONS } from '../data/translations';

let passed = 0;
let failed = 0;

function assert(condition: unknown, label: string, detail?: unknown) {
  if (condition) {
    passed++;
    console.log(`  PASS: ${label}`);
  } else {
    failed++;
    console.error(`  FAIL: ${label}`, detail !== undefined ? detail : '');
  }
}

function assertDeepEqual(actual: unknown, expected: unknown, label: string) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  assert(ok, label, ok ? undefined : { actual, expected });
}

async function runTests() {
  console.log('\n=== Partner Passport Transport & Service Coverage Tests ===\n');

  // Setup in-memory localStorage mock if running under Node
  const memStore = new Map<string, string>();
  if (typeof globalThis.localStorage === 'undefined') {
    (globalThis as any).localStorage = {
      getItem: (k: string) => (memStore.has(k) ? memStore.get(k)! : null),
      setItem: (k: string, v: string) => memStore.set(k, String(v)),
      removeItem: (k: string) => memStore.delete(k),
      clear: () => memStore.clear(),
      key: (i: number) => Array.from(memStore.keys())[i] ?? null,
      get length() {
        return memStore.size;
      },
    };
  }

  // ── 1. Explore Serbia: 1 base, nationwide coverage, licensed carriers, multiple group sizes ──
  console.log('[1] Explore Serbia save -> reopen round-trip');
  const exploreValidation = validateAndNormalizePassportTransportAndCoverage({
    canonicalRegion: 'sa-belgrade-001',
    transportArrangement: 'licensed_carriers',
    transportCapacities: ['20+', '1-4', '5-8', '9-19'],
    legacyTransportCapacity: 'none',
    serviceCoverageScope: 'nationwide',
    serviceCoverageRegions: ['sa-west-003'], // must be cleared because nationwide is exclusive
  });

  assert(exploreValidation.valid === true, 'Explore Serbia input validates cleanly');
  assertDeepEqual(
    exploreValidation.normalized,
    {
      canonical_region: 'sa-belgrade-001',
      transport_arrangement: 'licensed_carriers',
      transport_capacities: ['1-4', '5-8', '9-19', '20+'],
      transport_capacity: '20+',
      service_coverage_scope: 'nationwide',
      service_coverage_regions: [],
    },
    'Explore Serbia normalizes sorted capacities, exclusive nationwide scope, and legacy sync'
  );

  // Simulate saving via savePartnerProfileDraft and reopening from SafeStorage
  const explorePartnerId = 'EXPLORE-SERBIA-TEST';
  partnerSessionStorage.savePartnerSession({
    sessionToken: 'mock_session_explore_serbia',
    partnerId: explorePartnerId,
    publicCode: 'EXPLORE-SRB',
    name: 'Explore Serbia',
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    createdAt: new Date().toISOString(),
  });

  await savePartnerProfileDraft(
    'Explore Serbia organizes curated journeys nationwide.',
    null,
    null,
    false,
    '+381601234567',
    'info@exploreserbia.rs',
    undefined,
    ['1', '2'],
    null,
    exploreValidation.normalized.canonical_region,
    {
      partnerType: 'Organisation',
      transportCapacity: exploreValidation.normalized.transport_capacity,
      transportArrangement: exploreValidation.normalized.transport_arrangement,
      transportCapacities: exploreValidation.normalized.transport_capacities,
      serviceCoverageScope: exploreValidation.normalized.service_coverage_scope,
      serviceCoverageRegions: exploreValidation.normalized.service_coverage_regions,
      noticeWindow: '24h',
    }
  );

  const reopenedRaw = safeStorage.getItem(`idemo_partner_passport_${explorePartnerId}`);
  const reopened = reopenedRaw ? JSON.parse(reopenedRaw) : null;
  assert(reopened !== null, 'Explore Serbia saved snapshot found in SafeStorage');
  assert(reopened?.canonical_region === 'sa-belgrade-001', 'Reopened base matches Belgrade');
  assert(reopened?.service_coverage_scope === 'nationwide', 'Reopened coverage scope is nationwide');
  assertDeepEqual(reopened?.service_coverage_regions, [], 'Reopened nationwide regions array is empty');
  assert(reopened?.transport_arrangement === 'licensed_carriers', 'Reopened transport arrangement is licensed_carriers');
  assertDeepEqual(
    reopened?.transport_capacities,
    ['1-4', '5-8', '9-19', '20+'],
    'Reopened transport capacities preserve all 4 selected group sizes'
  );
  partnerSessionStorage.clearPartnerSession();

  // ── 2. Local guide with single service region ──
  console.log('\n[2] Local guide with single service region');
  const localGuide = validateAndNormalizePassportTransportAndCoverage({
    canonicalRegion: 'sa-west-003',
    transportArrangement: 'own_fleet',
    transportCapacities: ['1-4'],
    legacyTransportCapacity: 'none',
    serviceCoverageScope: 'regional',
    serviceCoverageRegions: ['sa-west-003'],
  });
  assert(localGuide.valid === true, 'Local guide input validates cleanly');
  assertDeepEqual(
    localGuide.normalized,
    {
      canonical_region: 'sa-west-003',
      transport_arrangement: 'own_fleet',
      transport_capacities: ['1-4'],
      transport_capacity: '1-4',
      service_coverage_scope: 'regional',
      service_coverage_regions: ['sa-west-003'],
    },
    'Local guide preserves single region, own fleet, and single capacity category'
  );

  // ── 3. Partner offering no transport ──
  console.log('\n[3] Partner offering no transport');
  const noTransport = validateAndNormalizePassportTransportAndCoverage({
    canonicalRegion: 'sa-novisad-002',
    transportArrangement: 'none',
    transportCapacities: ['5-8'], // must be cleared when 'none'
    legacyTransportCapacity: '5-8',
    serviceCoverageScope: 'regional',
    serviceCoverageRegions: ['sa-novisad-002'],
  });
  assert(noTransport.valid === true, 'No-transport profile validates cleanly');
  assertDeepEqual(noTransport.normalized.transport_capacities, [], 'No-transport clears capacities');
  assert(noTransport.normalized.transport_capacity === 'none', 'No-transport sets legacy transport_capacity to none');
  assert(
    shouldShowTransportCapacityField(
      'none',
      resolveEffectiveTransportCapacities(noTransport.normalized.transport_capacities, noTransport.normalized.transport_capacity, 'none')
    ) === false,
    'Group-size selector is hidden when partner selects Ne nudimo prevoz'
  );

  // ── 4. Legacy profile opened and saved without editing new fields ──
  console.log('\n[4] Legacy profile preserved when opened and saved untouched');
  const legacyEffectiveCaps = resolveEffectiveTransportCapacities(null, '5-8', null);
  assertDeepEqual(legacyEffectiveCaps, ['5-8'], 'Legacy single transport_capacity appears as one selected category');
  assert(
    shouldShowTransportCapacityField(null, legacyEffectiveCaps) === true,
    'Legacy profile with existing capacity keeps group-size selector visible'
  );
  const legacySaved = validateAndNormalizePassportTransportAndCoverage({
    canonicalRegion: 'sa-west-003',
    transportArrangement: sanitizeTransportArrangement(null),
    transportCapacities: null,
    legacyTransportCapacity: '5-8',
    serviceCoverageScope: sanitizeServiceCoverageScope(null),
    serviceCoverageRegions: null,
  });
  assert(legacySaved.valid === true, 'Untouched legacy profile validates cleanly');
  assertDeepEqual(
    legacySaved.normalized,
    {
      canonical_region: 'sa-west-003',
      transport_arrangement: null,
      transport_capacities: null,
      transport_capacity: '5-8',
      service_coverage_scope: null,
      service_coverage_regions: null,
    },
    'Untouched legacy profile keeps arrangement null, capacities null, legacy 5-8 intact, and coverage unconfirmed'
  );

  // ── 5. Validation guards ──
  console.log('\n[5] Validation guards for transport capacities and regional coverage');
  const missingCap = validateAndNormalizePassportTransportAndCoverage({
    canonicalRegion: 'sa-belgrade-001',
    transportArrangement: 'licensed_carriers',
    transportCapacities: [],
    legacyTransportCapacity: 'none',
    serviceCoverageScope: 'nationwide',
    serviceCoverageRegions: [],
  });
  assert(
    missingCap.valid === false && missingCap.errorCode === 'TRANSPORT_CAPACITY_REQUIRED',
    'Offering transport with 0 group sizes is rejected with TRANSPORT_CAPACITY_REQUIRED'
  );

  const missingRegions = validateAndNormalizePassportTransportAndCoverage({
    canonicalRegion: 'sa-belgrade-001',
    transportArrangement: 'none',
    transportCapacities: [],
    legacyTransportCapacity: 'none',
    serviceCoverageScope: 'regional',
    serviceCoverageRegions: [],
  });
  assert(
    missingRegions.valid === false && missingRegions.errorCode === 'SERVICE_COVERAGE_REGIONS_REQUIRED',
    'Regional coverage with 0 selected regions is rejected with SERVICE_COVERAGE_REGIONS_REQUIRED'
  );

  // ── 6. Matching / Fit evaluation (nationwide vs multi-region vs legacy unconfirmed) ──
  console.log('\n[6] Service coverage matching & Curator fit analysis');
  const uvacRec = { id: '1', title: 'Uvac Meanders', location: 'Zlatibor & Uvac, Western Serbia', category: 'Nature' };
  const nisRec = { id: '16', title: 'Niš Fortress & Mediana', location: 'Niš, Southern Serbia', category: 'History' };
  const belgradeRec = { id: '7', title: 'Nikola Tesla Museum', location: 'Belgrade', category: 'History' };
  const djerdapRec = { id: '20', title: 'Golubac Fortress & Đerdap Gorge', location: 'Eastern Serbia, Danube', category: 'History' };

  // 6a. Nationwide partner based in Belgrade qualifies OUTSIDE its base (Uvac, Niš, Đerdap)
  const nationwideUvacFit = getPartnerFitAnalysis(explorePartnerId, '1', uvacRec);
  assert(nationwideUvacFit.regionMatch === true, 'Nationwide Belgrade-based partner qualifies for Uvac (Western Serbia)');
  assert(nationwideUvacFit.coverageMode === 'nationwide', 'Fit mode reported as nationwide');
  assert(nationwideUvacFit.fitScore >= 80, 'Nationwide partner achieves HIGH fit score outside base');

  const nationwideNisFit = getPartnerFitAnalysis(explorePartnerId, '16', nisRec);
  assert(nationwideNisFit.regionMatch === true, 'Nationwide Belgrade-based partner qualifies for Niš (Southern Serbia)');

  // 6b. Regional partner based in Belgrade with coverage in West & East Serbia is evaluated against SELECTED regions (not base!)
  const regionalFitWest = getPartnerFitAnalysis(
    'REGIONAL-PARTNER-TEST',
    '1',
    uvacRec,
    'sa-belgrade-001',
    { scope: 'regional', regions: ['sa-west-003', 'sa-east-005'] }
  );
  const regionalFitEast = getPartnerFitAnalysis(
    'REGIONAL-PARTNER-TEST',
    '20',
    djerdapRec,
    'sa-belgrade-001',
    { scope: 'regional', regions: ['sa-west-003', 'sa-east-005'] }
  );
  const regionalFitBaseExcluded = getPartnerFitAnalysis(
    'REGIONAL-PARTNER-TEST',
    '7',
    belgradeRec,
    'sa-belgrade-001',
    { scope: 'regional', regions: ['sa-west-003', 'sa-east-005'] }
  );
  const regionalFitSouth = getPartnerFitAnalysis(
    'REGIONAL-PARTNER-TEST',
    '16',
    nisRec,
    'sa-belgrade-001',
    { scope: 'regional', regions: ['sa-west-003', 'sa-east-005'] }
  );
  assert(regionalFitWest.regionMatch === true && regionalFitWest.coverageMode === 'regional', 'Regional partner matches selected West Serbia');
  assert(regionalFitEast.regionMatch === true, 'Regional partner matches selected East Serbia');
  assert(regionalFitBaseExcluded.regionMatch === false, 'Regional partner does NOT match unselected base Belgrade');
  assert(regionalFitSouth.regionMatch === false, 'Regional partner does NOT match unselected South Serbia');

  // 6c. Legacy unconfirmed coverage retains exact prior canonical_region behavior
  const legacyFitMatch = getPartnerFitAnalysis(
    'LEGACY-PARTNER-TEST',
    '1',
    uvacRec,
    'sa-west-003',
    { scope: null, regions: null }
  );
  const legacyFitOutside = getPartnerFitAnalysis(
    'LEGACY-PARTNER-TEST',
    '16',
    nisRec,
    'sa-west-003',
    { scope: null, regions: null }
  );
  assert(legacyFitMatch.regionMatch === true && legacyFitMatch.coverageMode === 'legacy_base', 'Unconfirmed legacy partner still matches base Western Serbia');
  assert(legacyFitOutside.regionMatch === false && legacyFitOutside.coverageMode === 'legacy_base', 'Unconfirmed legacy partner does NOT match outside base');

  // 6d. Deterministic priority ranks respect confirmed coverage
  const regionalRanks = resolveDeterministicPartnerPriorityRanks(
    'REGIONAL-RANK-TEST',
    ['7', '16', '1', '20', '99'],
    [belgradeRec, nisRec, uvacRec, djerdapRec, { id: '99', title: 'Other Spot', location: 'Vojvodina', category: 'General' }],
    'sa-belgrade-001',
    { scope: 'regional', regions: ['sa-west-003', 'sa-east-005'] }
  );
  assert(regionalRanks['1'] === 1 && regionalRanks['20'] === 1, 'Priority ranking puts selected coverage matches in 1st tier');

  // 6e. Sanitizers strip invalid values safely
  assertDeepEqual(sanitizeTransportCapacities(['20+', 'invalid', '1-4', '1-4']), ['1-4', '20+'], 'Capacity sanitizer deduplicates, orders, and drops unknown values');
  assertDeepEqual(sanitizeServiceCoverageRegions(['sa-south-006', 'bad-id', 'sa-belgrade-001']), ['sa-belgrade-001', 'sa-south-006'], 'Region sanitizer orders and drops unknown region IDs');
  assert(CANONICAL_REGION_IDS.length === Object.keys(CANONICAL_REGIONS).length, 'All 6 canonical regions are synchronized between config and service');
  assert(
    evaluateServiceCoverageMatch(nisRec, { canonicalRegion: 'sa-belgrade-001', serviceCoverageScope: 'nationwide', serviceCoverageRegions: [] }, CANONICAL_REGIONS).matched === true,
    'evaluateServiceCoverageMatch accepts any Serbian region when nationwide'
  );

  // ── 7. All 6 supported languages verified ──
  console.log('\n[7] Six-language localization coverage');
  const requiredKeys = [
    'partner_passport_transport_title',
    'partner_passport_transport_arrangement_label',
    'partner_passport_transport_unspecified',
    'partner_passport_transport_legacy_note',
    'partner_passport_transport_own_fleet',
    'partner_passport_transport_licensed_carriers',
    'partner_passport_transport_own_and_licensed',
    'partner_passport_transport_none',
    'partner_passport_group_sizes_label',
    'partner_passport_capacity_1_4',
    'partner_passport_capacity_5_8',
    'partner_passport_capacity_9_19',
    'partner_passport_capacity_20_plus',
    'partner_passport_transport_capacity_required',
    'partner_passport_base_label',
    'partner_passport_base_help',
    'partner_passport_coverage_label',
    'partner_passport_coverage_nationwide',
    'partner_passport_coverage_help',
    'partner_passport_coverage_legacy_note',
    'partner_passport_coverage_regions_required',
    'partner_passport_filter_coverage_on',
    'partner_passport_filter_coverage_off',
    'partner_passport_filter_nationwide_note',
    'partner_passport_region_sa_belgrade_001',
    'partner_passport_region_sa_novisad_002',
    'partner_passport_region_sa_west_003',
    'partner_passport_region_sa_sumadija_004',
    'partner_passport_region_sa_east_005',
    'partner_passport_region_sa_south_006',
  ];
  const languages = ['en', 'sr', 'es', 'de', 'ru', 'zh'];
  for (const lang of languages) {
    const missing = requiredKeys.filter((k) => typeof TRANSLATIONS[lang]?.[k] !== 'string' || !TRANSLATIONS[lang][k].trim());
    assert(missing.length === 0, `All ${requiredKeys.length} Partner Passport keys present in "${lang}"`, missing);
  }
  assert(TRANSLATIONS.sr.partner_passport_transport_own_fleet === 'Obavljamo prevoz', 'Exact SR label: Obavljamo prevoz');
  assert(
    TRANSLATIONS.sr.partner_passport_transport_licensed_carriers === 'Organizujemo prevoz preko licenciranih prevoznika',
    'Exact SR label: Organizujemo prevoz preko licenciranih prevoznika'
  );
  assert(
    TRANSLATIONS.sr.partner_passport_transport_own_and_licensed === 'Obavljamo i organizujemo prevoz',
    'Exact SR label: Obavljamo i organizujemo prevoz'
  );
  assert(TRANSLATIONS.sr.partner_passport_transport_none === 'Ne nudimo prevoz', 'Exact SR label: Ne nudimo prevoz');
  assert(TRANSLATIONS.sr.partner_passport_base_label === 'Sedište partnera', 'Exact SR label: Sedište partnera');
  assert(TRANSLATIONS.sr.partner_passport_coverage_label === 'Gde pružate usluge?', 'Exact SR label: Gde pružate usluge?');
  assert(TRANSLATIONS.sr.partner_passport_coverage_nationwide === 'Cela Srbija', 'Exact SR label: Cela Srbija');

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test runner error:', err);
  process.exit(1);
});
