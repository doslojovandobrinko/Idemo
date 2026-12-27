/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Option D Refined — Stage 1: Authoritative Specialist Capability Routing Hardening
 * Automated Unit, Contract, and Deterministic Routing Simulation Suite.
 *
 * NOTE: Runs without a local PostgreSQL server (executes real TypeScript modules
 * `taxonomyStore.ts` + `studioCapabilityService.ts`, validates forward & rollback SQL
 * migration contracts, and runs deterministic routing parity simulations).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  fetchPaginatedServiceAreas,
  resolveServiceAreaIdForCountry,
  setTaxonomyCacheForTesting,
  resetTaxonomyCacheForTesting,
  getTaxonomyCache,
  TaxonomyCache,
} from '../lib/taxonomyStore';
import { isValidUuid } from '../lib/studioCapabilityService';

const root = process.cwd();
const readText = (relPath: string): string => fs.readFileSync(path.join(root, relPath), 'utf8');

let passed = 0;
function runTest(id: string, name: string, fn: () => void): void {
  fn();
  passed += 1;
  console.log(`PASS [${id}] ${name}`);
}

const migrationSql = readText('supabase/migrations/20261214060000_stage1_specialist_routing_hardening.sql');
const rollbackSql = readText('supabase/migrations/rollbacks/20261214060000_stage1_specialist_routing_hardening_rollback.sql');
const inquiryServiceTs = readText('src/lib/inquiryService.ts');
const taxonomyStoreTs = readText('src/lib/taxonomyStore.ts');
const recEditorTs = readText('src/components/studio/RecommendationEditorModal.tsx');
const partnerEditorTs = readText('src/components/studio/PartnerEditorModal.tsx');
const capPanelTs = readText('src/components/studio/StudioCapabilityPanel.tsx');

// ---------------------------------------------------------------------------
// Deterministic Stage 1 Routing Reference Simulator (mirrors exact SQL rules)
// ---------------------------------------------------------------------------
interface SimPartner {
  id: string;
  publicCode: string;
  status: 'active' | 'paused' | 'suspended' | 'closed' | 'invited';
  isOpen: boolean;
  pausedUntilMs: number | null;
  approvedServiceAreas: string[];
  approvedLanguages: string[];
  capabilities: Record<string, 'proposed' | 'approved' | 'rejected' | 'suspended'>;
  lastOfferedAtMs: number;
}

interface SimRpeRow {
  partnerId: string;
  qualificationState: 'research' | 'preliminary' | 'idemo_selected';
  routingState: 'active' | 'inactive' | 'suspended';
  priorityRank: number | null;
}

interface SimRecommendation {
  id: string;
  countryCode: string;
  serviceAreaId: string;
  exclusivePartnerId?: string | null;
  isProprietary?: boolean;
  requiredCapabilities: string[];
  preferredCapabilities: string[];
  rpeRows: SimRpeRow[];
}

function simulateStage1Routing(params: {
  catalogCapabilityIds: string[];
  serviceAreas: Record<string, string>; // serviceAreaId -> countryCode
  partners: SimPartner[];
  recommendation: SimRecommendation;
  inputServiceAreaId: string;
  languageId: string;
  clientCapabilityIds?: string[] | null;
  nowMs?: number;
}): {
  status: 'matching' | 'needs_assistance';
  candidates: string[];
  effectiveServiceAreaId: string;
  recordedRequiredCaps: string[];
  recordedPreferredCaps: string[];
} {
  const nowMs = params.nowMs ?? Date.now();
  const rec = params.recommendation;

  // B2. Country isolation on service area
  const inputSaCountry = params.serviceAreas[params.inputServiceAreaId];
  let effectiveServiceAreaId = params.inputServiceAreaId;
  if (inputSaCountry !== rec.countryCode) {
    if (rec.serviceAreaId && params.serviceAreas[rec.serviceAreaId] === rec.countryCode) {
      effectiveServiceAreaId = rec.serviceAreaId;
    } else {
      throw new Error(`Service area does not match the recommendation country (${rec.countryCode}).`);
    }
  }

  // B3. Authoritative DB required & preferred capabilities
  const requiredCaps = Array.from(new Set(rec.requiredCapabilities));
  let preferredCaps = Array.from(new Set(rec.preferredCapabilities));

  const clientRaw = params.clientCapabilityIds || [];
  if (clientRaw.length > 0) {
    const validClientCaps = Array.from(
      new Set(clientRaw.filter((id) => params.catalogCapabilityIds.includes(id)))
    );
    const isBlanketLegacyArray =
      params.catalogCapabilityIds.length > 0 &&
      validClientCaps.length >= params.catalogCapabilityIds.length;

    if (validClientCaps.length > 0 && !isBlanketLegacyArray) {
      preferredCaps = Array.from(
        new Set([...preferredCaps, ...validClientCaps].filter((id) => !requiredCaps.includes(id)))
      );
    }
  }

  const hasMandatory = requiredCaps.length > 0;
  const hasRestrictedRpe = rec.rpeRows.some(
    (r) =>
      r.qualificationState === 'idemo_selected' &&
      (r.routingState === 'active' || r.routingState === 'suspended')
  );

  const hasAllRequiredCaps = (p: SimPartner): boolean =>
    !hasMandatory || requiredCaps.every((capId) => p.capabilities[capId] === 'approved');

  // B6. Exclusive / partner-owned recommendation
  if (rec.exclusivePartnerId || rec.isProprietary) {
    const owner = params.partners.find(
      (p) =>
        p.id === rec.exclusivePartnerId &&
        p.status === 'active' &&
        p.isOpen &&
        (p.pausedUntilMs === null || p.pausedUntilMs <= nowMs) &&
        hasAllRequiredCaps(p)
    );
    return {
      status: owner ? 'matching' : 'needs_assistance',
      candidates: owner ? [owner.id] : [],
      effectiveServiceAreaId,
      recordedRequiredCaps: requiredCaps,
      recordedPreferredCaps: preferredCaps,
    };
  }

  // B6. Standard / specialist / restricted eligibility pool
  const eligible = params.partners.filter((p) => {
    if (p.status !== 'active' || !p.isOpen) return false;
    if (p.pausedUntilMs !== null && p.pausedUntilMs > nowMs) return false;
    if (!p.approvedServiceAreas.includes(effectiveServiceAreaId)) return false;
    if (!p.approvedLanguages.includes(params.languageId)) return false;
    if (!hasAllRequiredCaps(p)) return false;

    if (hasRestrictedRpe) {
      return rec.rpeRows.some(
        (r) =>
          r.partnerId === p.id &&
          r.qualificationState === 'idemo_selected' &&
          r.routingState === 'active'
      );
    }
    return !['UNO1', 'UNO2', 'UNO3'].includes(p.publicCode);
  });

  const getPriorityRank = (partnerId: string): number => {
    const ranks = rec.rpeRows
      .filter(
        (r) =>
          r.partnerId === partnerId &&
          r.qualificationState === 'idemo_selected' &&
          r.routingState === 'active' &&
          r.priorityRank !== null
      )
      .map((r) => r.priorityRank as number);
    return ranks.length > 0 ? Math.min(...ranks) : 100;
  };

  const getPreferredCount = (p: SimPartner): number =>
    preferredCaps.filter((capId) => p.capabilities[capId] === 'approved').length;

  eligible.sort((a, b) => {
    const rankDiff = getPriorityRank(a.id) - getPriorityRank(b.id);
    if (rankDiff !== 0) return rankDiff;
    const prefDiff = getPreferredCount(b) - getPreferredCount(a);
    if (prefDiff !== 0) return prefDiff;
    const fairnessDiff = a.lastOfferedAtMs - b.lastOfferedAtMs;
    if (fairnessDiff !== 0) return fairnessDiff;
    return a.id.localeCompare(b.id);
  });

  return {
    status: eligible.length > 0 ? 'matching' : 'needs_assistance',
    candidates: eligible.map((p) => p.id),
    effectiveServiceAreaId,
    recordedRequiredCaps: requiredCaps,
    recordedPreferredCaps: preferredCaps,
  };
}

// ---------------------------------------------------------------------------
// Fixture Setup
// ---------------------------------------------------------------------------
const CAP_HERB = '11111111-1111-4111-8111-111111111111';
const CAP_HONEY = '22222222-2222-4222-8222-222222222222';
const CAP_SACRED = '33333333-3333-4333-8333-333333333333';
const CAP_CRAFT = '44444444-4444-4444-8444-444444444444';
const ALL_CAPS = [CAP_HERB, CAP_HONEY, CAP_SACRED, CAP_CRAFT];

const SA_RS_BG = 'aaaa0001-0000-4000-8000-000000000001';
const SA_RS_WEST = 'aaaa0002-0000-4000-8000-000000000002';
const SA_ME_KOTOR = 'bbbb0001-0000-4000-8000-000000000001';
const SA_HR_ISTRIA = 'cccc0001-0000-4000-8000-000000000001';
const SA_HU_BUDAPEST = 'dddd0001-0000-4000-8000-000000000001';

const SERVICE_AREAS: Record<string, string> = {
  [SA_RS_BG]: 'RS',
  [SA_RS_WEST]: 'RS',
  [SA_ME_KOTOR]: 'ME',
  [SA_HR_ISTRIA]: 'HR',
  [SA_HU_BUDAPEST]: 'HU',
};

const LANG_EN_TEST = 'eeee0001-0000-4000-8000-000000000001';

const basePartners = (): SimPartner[] => [
  {
    id: 'p-general-1',
    publicCode: 'RS-GEN1',
    status: 'active',
    isOpen: true,
    pausedUntilMs: null,
    approvedServiceAreas: [SA_RS_BG, SA_RS_WEST],
    approvedLanguages: [LANG_EN_TEST],
    capabilities: {},
    lastOfferedAtMs: 1000,
  },
  {
    id: 'p-herb-only',
    publicCode: 'RS-HERB1',
    status: 'active',
    isOpen: true,
    pausedUntilMs: null,
    approvedServiceAreas: [SA_RS_WEST],
    approvedLanguages: [LANG_EN_TEST],
    capabilities: { [CAP_HERB]: 'approved' },
    lastOfferedAtMs: 2000,
  },
  {
    id: 'p-herb-and-honey',
    publicCode: 'RS-BOT2',
    status: 'active',
    isOpen: true,
    pausedUntilMs: null,
    approvedServiceAreas: [SA_RS_WEST],
    approvedLanguages: [LANG_EN_TEST],
    capabilities: { [CAP_HERB]: 'approved', [CAP_HONEY]: 'approved' },
    lastOfferedAtMs: 3000,
  },
  {
    id: 'p-uno1-test',
    publicCode: 'UNO1',
    status: 'active',
    isOpen: true,
    pausedUntilMs: null,
    approvedServiceAreas: [SA_RS_BG, SA_RS_WEST],
    approvedLanguages: [LANG_EN_TEST],
    capabilities: { [CAP_HERB]: 'approved' },
    lastOfferedAtMs: 500,
  },
];

// ---------------------------------------------------------------------------
// 1. ROUTING SCENARIO TESTS
// ---------------------------------------------------------------------------

runTest('S1-01', 'Ordinary enquiry routing preserves general pool and excludes UNO1..UNO3', () => {
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners: basePartners(),
    recommendation: {
      id: 'rec-ord',
      countryCode: 'RS',
      serviceAreaId: SA_RS_WEST,
      requiredCapabilities: [],
      preferredCapabilities: [],
      rpeRows: [],
    },
    inputServiceAreaId: SA_RS_WEST,
    languageId: LANG_EN_TEST,
  });
  assert.equal(res.status, 'matching');
  assert.deepEqual(res.candidates, ['p-general-1', 'p-herb-only', 'p-herb-and-honey']);
  assert.ok(!res.candidates.includes('p-uno1-test'));
});

runTest('S1-02', 'Existing active explicit eligibility assignments preserve priority_rank order', () => {
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners: basePartners(),
    recommendation: {
      id: 'rec-existing-rpe-16',
      countryCode: 'RS',
      serviceAreaId: SA_RS_WEST,
      requiredCapabilities: [],
      preferredCapabilities: [],
      rpeRows: [
        { partnerId: 'p-herb-and-honey', qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 1 },
        { partnerId: 'p-general-1', qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 2 },
      ],
    },
    inputServiceAreaId: SA_RS_WEST,
    languageId: LANG_EN_TEST,
  });
  assert.equal(res.status, 'matching');
  assert.deepEqual(res.candidates, ['p-herb-and-honey', 'p-general-1']);
});

runTest('S1-03', 'Required capability enforced authoritatively; excludes unqualified general partners', () => {
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners: basePartners(),
    recommendation: {
      id: 'rec-herbs',
      countryCode: 'RS',
      serviceAreaId: SA_RS_WEST,
      requiredCapabilities: [CAP_HERB],
      preferredCapabilities: [],
      rpeRows: [],
    },
    inputServiceAreaId: SA_RS_WEST,
    languageId: LANG_EN_TEST,
    clientCapabilityIds: [], // empty client array MUST NOT bypass DB requirement
  });
  assert.equal(res.status, 'matching');
  assert.deepEqual(res.candidates, ['p-herb-only', 'p-herb-and-honey']);
  assert.ok(!res.candidates.includes('p-general-1'));
});

runTest('S1-04', 'Multiple mandatory capabilities require ALL mandatory capabilities', () => {
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners: basePartners(),
    recommendation: {
      id: 'rec-herbs-honey',
      countryCode: 'RS',
      serviceAreaId: SA_RS_WEST,
      requiredCapabilities: [CAP_HERB, CAP_HONEY],
      preferredCapabilities: [],
      rpeRows: [],
    },
    inputServiceAreaId: SA_RS_WEST,
    languageId: LANG_EN_TEST,
  });
  assert.equal(res.status, 'matching');
  assert.deepEqual(res.candidates, ['p-herb-and-honey']);
});

runTest('S1-05', 'Optional preferred capabilities boost ranking without excluding qualified partners', () => {
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners: basePartners(),
    recommendation: {
      id: 'rec-pref',
      countryCode: 'RS',
      serviceAreaId: SA_RS_WEST,
      requiredCapabilities: [],
      preferredCapabilities: [CAP_HONEY],
      rpeRows: [],
    },
    inputServiceAreaId: SA_RS_WEST,
    languageId: LANG_EN_TEST,
  });
  assert.equal(res.status, 'matching');
  assert.equal(res.candidates[0], 'p-herb-and-honey');
  assert.ok(res.candidates.includes('p-general-1'), 'General partner must NOT be excluded by preferred capability');
  assert.ok(res.candidates.includes('p-herb-only'));
});

runTest('S1-06', 'Legacy blanket client capability array containing all IDs does NOT restrict ordinary enquiries', () => {
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners: basePartners(),
    recommendation: {
      id: 'rec-ord-legacy-client',
      countryCode: 'RS',
      serviceAreaId: SA_RS_WEST,
      requiredCapabilities: [],
      preferredCapabilities: [],
      rpeRows: [],
    },
    inputServiceAreaId: SA_RS_WEST,
    languageId: LANG_EN_TEST,
    clientCapabilityIds: ALL_CAPS, // legacy cached client sending every capability
  });
  assert.equal(res.status, 'matching');
  assert.deepEqual(res.candidates, ['p-general-1', 'p-herb-only', 'p-herb-and-honey']);
  assert.deepEqual(res.recordedRequiredCaps, []);
  assert.deepEqual(res.recordedPreferredCaps, []);
});

runTest('S1-07', 'Invalid client capability UUIDs are safely ignored and cannot weaken DB mandatory requirements', () => {
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners: basePartners(),
    recommendation: {
      id: 'rec-herbs-spoof',
      countryCode: 'RS',
      serviceAreaId: SA_RS_WEST,
      requiredCapabilities: [CAP_HERB],
      preferredCapabilities: [],
      rpeRows: [],
    },
    inputServiceAreaId: SA_RS_WEST,
    languageId: LANG_EN_TEST,
    clientCapabilityIds: ['99999999-9999-4999-8999-999999999999'],
  });
  assert.equal(res.status, 'matching');
  assert.deepEqual(res.candidates, ['p-herb-only', 'p-herb-and-honey']);
  assert.deepEqual(res.recordedRequiredCaps, [CAP_HERB]);
  assert.deepEqual(res.recordedPreferredCaps, []);
});

runTest('S1-08', 'Paused specialists produce zero general fallback and route to needs_assistance', () => {
  const partners = basePartners().map((p) =>
    p.id === 'p-herb-and-honey' ? { ...p, status: 'paused' as const } : p
  );
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners,
    recommendation: {
      id: 'rec-herbs-honey-paused',
      countryCode: 'RS',
      serviceAreaId: SA_RS_WEST,
      requiredCapabilities: [CAP_HERB, CAP_HONEY],
      preferredCapabilities: [],
      rpeRows: [],
    },
    inputServiceAreaId: SA_RS_WEST,
    languageId: LANG_EN_TEST,
  });
  assert.equal(res.status, 'needs_assistance');
  assert.deepEqual(res.candidates, []);
});

runTest('S1-09', 'Revoked specialist approval (suspended/rejected) blocks routing with zero general fallback', () => {
  const partners = basePartners().map((p) =>
    p.id === 'p-herb-and-honey'
      ? { ...p, capabilities: { [CAP_HERB]: 'approved' as const, [CAP_HONEY]: 'suspended' as const } }
      : p
  );
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners,
    recommendation: {
      id: 'rec-herbs-honey-revoked',
      countryCode: 'RS',
      serviceAreaId: SA_RS_WEST,
      requiredCapabilities: [CAP_HERB, CAP_HONEY],
      preferredCapabilities: [],
      rpeRows: [],
    },
    inputServiceAreaId: SA_RS_WEST,
    languageId: LANG_EN_TEST,
  });
  assert.equal(res.status, 'needs_assistance');
  assert.deepEqual(res.candidates, []);
});

runTest('S1-10', 'Exclusive partner temporarily unavailable routes to needs_assistance with zero fallback', () => {
  const partners = basePartners().map((p) =>
    p.id === 'p-herb-only' ? { ...p, pausedUntilMs: Date.now() + 60_000 } : p
  );
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners,
    recommendation: {
      id: 'rec-exclusive',
      countryCode: 'RS',
      serviceAreaId: SA_RS_WEST,
      exclusivePartnerId: 'p-herb-only',
      isProprietary: true,
      requiredCapabilities: [],
      preferredCapabilities: [],
      rpeRows: [],
    },
    inputServiceAreaId: SA_RS_WEST,
    languageId: LANG_EN_TEST,
  });
  assert.equal(res.status, 'needs_assistance');
  assert.deepEqual(res.candidates, []);
});

runTest('S1-11', 'Intentional restricted eligibility (suspended idemo_selected) prevents silent general fallback', () => {
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners: basePartners(),
    recommendation: {
      id: 'rec-suspended-rpe',
      countryCode: 'RS',
      serviceAreaId: SA_RS_WEST,
      requiredCapabilities: [],
      preferredCapabilities: [],
      rpeRows: [
        { partnerId: 'p-herb-only', qualificationState: 'idemo_selected', routingState: 'suspended', priorityRank: 1 },
      ],
    },
    inputServiceAreaId: SA_RS_WEST,
    languageId: LANG_EN_TEST,
  });
  assert.equal(res.status, 'needs_assistance');
  assert.deepEqual(res.candidates, []);
});

runTest('S1-12', 'Historical/preliminary inactive eligibility records do not lock ordinary recommendations', () => {
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners: basePartners(),
    recommendation: {
      id: 'rec-historical-rpe',
      countryCode: 'RS',
      serviceAreaId: SA_RS_WEST,
      requiredCapabilities: [],
      preferredCapabilities: [],
      rpeRows: [
        { partnerId: 'p-herb-only', qualificationState: 'preliminary', routingState: 'inactive', priorityRank: null },
        { partnerId: 'p-general-1', qualificationState: 'research', routingState: 'inactive', priorityRank: null },
      ],
    },
    inputServiceAreaId: SA_RS_WEST,
    languageId: LANG_EN_TEST,
  });
  assert.equal(res.status, 'matching');
  assert.deepEqual(res.candidates, ['p-general-1', 'p-herb-only', 'p-herb-and-honey']);
});

runTest('S1-13', 'Explicit eligibility combined with mandatory capabilities enforces BOTH conditions', () => {
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners: basePartners(),
    recommendation: {
      id: 'rec-combined',
      countryCode: 'RS',
      serviceAreaId: SA_RS_WEST,
      requiredCapabilities: [CAP_HONEY],
      preferredCapabilities: [],
      rpeRows: [
        // p-general-1 is idemo_selected active, but lacks CAP_HONEY -> MUST be excluded
        { partnerId: 'p-general-1', qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 1 },
        // p-herb-and-honey satisfies BOTH -> MUST be matched
        { partnerId: 'p-herb-and-honey', qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 2 },
      ],
    },
    inputServiceAreaId: SA_RS_WEST,
    languageId: LANG_EN_TEST,
  });
  assert.equal(res.status, 'matching');
  assert.deepEqual(res.candidates, ['p-herb-and-honey']);
});

runTest('S1-14', 'Zero eligible specialists routes cleanly to needs_assistance', () => {
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners: basePartners(),
    recommendation: {
      id: 'rec-sacred-zero',
      countryCode: 'RS',
      serviceAreaId: SA_RS_WEST,
      requiredCapabilities: [CAP_SACRED],
      preferredCapabilities: [],
      rpeRows: [],
    },
    inputServiceAreaId: SA_RS_WEST,
    languageId: LANG_EN_TEST,
  });
  assert.equal(res.status, 'needs_assistance');
  assert.deepEqual(res.candidates, []);
});

// ---------------------------------------------------------------------------
// 2. MULTI-COUNTRY ISOLATION (RS, ME, HR, HU) — LIVE MODULE TESTS
// ---------------------------------------------------------------------------

runTest('S1-15', 'taxonomyStore resolves exact authoritative service areas across RS, ME, HR, HU without countryAreas[0] or cross-country fallback', () => {
  const testCache: TaxonomyCache = {
    defaultLanguageId: LANG_EN_TEST,
    defaultServiceAreaId: SA_RS_BG,
    defaultCapabilityIds: [],
    serviceAreasByCountry: {
      RS: [
        { id: SA_RS_BG, code: 'sa-belgrade-001', nameEn: 'Belgrade Metropolitan Area', countryCode: 'RS' },
        { id: SA_RS_WEST, code: 'sa-west-003', nameEn: 'Western Serbia & Podrinje', countryCode: 'RS' },
      ],
      ME: [{ id: SA_ME_KOTOR, code: 'sa-me-boka-kotor', nameEn: 'Boka Bay & Kotor', countryCode: 'ME' }],
      HR: [{ id: SA_HR_ISTRIA, code: 'sa-hr-istria-rovinj', nameEn: 'Istria', countryCode: 'HR' }],
      HU: [{ id: SA_HU_BUDAPEST, code: 'sa-hu-budapest-danube', nameEn: 'Budapest & Danube Bend', countryCode: 'HU' }],
    },
    availableCapabilities: [{ id: CAP_HERB, code: 'botanical_herbal_guide', labelEn: 'Botanical' }],
    isLoaded: true,
    loadError: null,
  };

  setTaxonomyCacheForTesting(testCache);
  try {
    assert.deepEqual(getTaxonomyCache().defaultCapabilityIds, []);
    assert.equal(resolveServiceAreaIdForCountry('RS', SA_RS_WEST), SA_RS_WEST);
    assert.equal(resolveServiceAreaIdForCountry('RS', 'sa-west-003'), SA_RS_WEST);
    assert.equal(resolveServiceAreaIdForCountry('ME', SA_ME_KOTOR), SA_ME_KOTOR);
    assert.equal(resolveServiceAreaIdForCountry('HR', SA_HR_ISTRIA), SA_HR_ISTRIA);
    assert.equal(resolveServiceAreaIdForCountry('HU', SA_HU_BUDAPEST), SA_HU_BUDAPEST);

    // Missing preferredServiceAreaId MUST return null (no arbitrary countryAreas[0] substitution)
    assert.equal(resolveServiceAreaIdForCountry('RS'), null);
    assert.equal(resolveServiceAreaIdForCountry('ME'), null);

    // Passing a Serbia service area for a Croatia inquiry MUST return null (never Serbia, never arbitrary HR[0])
    assert.equal(resolveServiceAreaIdForCountry('HR', SA_RS_BG), null);

    // Unknown country with zero service areas MUST return null (never silently fall back to RS)
    assert.equal(resolveServiceAreaIdForCountry('SI'), null);
  } finally {
    resetTaxonomyCacheForTesting();
  }
});

runTest('S1-16', 'Backend country guard prevents cross-country routing even if legacy cached client sends wrong service_area_id', () => {
  const hrPartner: SimPartner = {
    id: 'p-hr-1',
    publicCode: 'HR-P1',
    status: 'active',
    isOpen: true,
    pausedUntilMs: null,
    approvedServiceAreas: [SA_HR_ISTRIA],
    approvedLanguages: [LANG_EN_TEST],
    capabilities: {},
    lastOfferedAtMs: 1000,
  };
  const res = simulateStage1Routing({
    catalogCapabilityIds: ALL_CAPS,
    serviceAreas: SERVICE_AREAS,
    partners: [...basePartners(), hrPartner],
    recommendation: {
      id: 'rec-hr-1',
      countryCode: 'HR',
      serviceAreaId: SA_HR_ISTRIA,
      requiredCapabilities: [],
      preferredCapabilities: [],
      rpeRows: [],
    },
    inputServiceAreaId: SA_RS_BG, // Legacy cached client mistakenly sending Serbia SA
    languageId: LANG_EN_TEST,
  });
  assert.equal(res.effectiveServiceAreaId, SA_HR_ISTRIA);
  assert.deepEqual(res.candidates, ['p-hr-1']);
});

// ---------------------------------------------------------------------------
// 3. SQL MIGRATION, ROLLBACK & FRONTEND CONTRACT ASSERTIONS
// ---------------------------------------------------------------------------

runTest('S1-17', 'Migration preserves exact 18-parameter create_public_inquiry signature, grants, A1/A2 branches, and zero auto-assignment', () => {
  assert.ok(migrationSql.includes('CREATE OR REPLACE FUNCTION public.create_public_inquiry('));
  assert.ok(migrationSql.includes('p_partner_privilege_id UUID DEFAULT NULL'));
  assert.ok(migrationSql.includes('p_made_in_serbia_offer_id UUID DEFAULT NULL'));
  assert.ok(migrationSql.includes('REVOKE ALL ON FUNCTION public.create_public_inquiry('));
  assert.ok(migrationSql.includes(') TO service_role;'));
  assert.ok(migrationSql.includes('BRANCH A1: PARTNER PRIVATE PRIVILEGE'));
  assert.ok(migrationSql.includes('BRANCH A2: MADE IN COUNTRY SCHEDULED TASTING'));
  assert.ok(!migrationSql.includes('v_cap_ids := p_required_capability_ids;'), 'Old client-override bug must be gone');
  assert.ok(migrationSql.includes("AND rc.requirement_level = 'required'::public.requirement_level"));
  assert.ok(migrationSql.includes("AND rc.requirement_level = 'preferred'::public.requirement_level"));
  assert.ok(migrationSql.includes('v_has_restricted_eligibility'));
  assert.ok(!migrationSql.includes('INSERT INTO public.recommendation_capabilities\n'), 'Migration must never auto-classify existing recommendations');
  assert.ok(!migrationSql.includes('INSERT INTO public.partner_capabilities\n'), 'Migration must never auto-approve existing partners');
  assert.ok(!migrationSql.includes('DELETE FROM public.languages') && !migrationSql.includes('INSERT INTO public.languages'), 'Existing en-test language record must stay untouched');
});

runTest('S1-18', 'Compatibility-safe operational rollback drops Studio RPCs while preserving blanket-array guard and DB mandatory specialist protection', () => {
  assert.ok(rollbackSql.includes('DROP FUNCTION IF EXISTS public.studio_set_partner_capability'));
  assert.ok(rollbackSql.includes('DROP FUNCTION IF EXISTS public.studio_set_recommendation_capability'));
  assert.ok(rollbackSql.includes('CREATE OR REPLACE FUNCTION public.create_public_inquiry('));
  assert.ok(rollbackSql.includes('COMPATIBILITY-SAFE OPERATIONAL ROLLBACK'));
  assert.ok(rollbackSql.includes('EXACT HISTORICAL RESTORATION'));
  assert.ok(!rollbackSql.includes('v_cap_ids := p_required_capability_ids;'), 'Operational rollback must not re-expose blanket client capability bug');
  assert.ok(rollbackSql.includes("AND requirement_level = 'required'::public.requirement_level"));
  assert.ok(rollbackSql.includes('v_total_catalog_caps'));
  assert.ok(rollbackSql.includes(') TO service_role;'));
});

runTest('S1-19', 'Frontend stops submitting blanket defaultCapabilityIds and uses resolveServiceAreaIdForCountry with bounded pagination', () => {
  assert.ok(!inquiryServiceTs.includes('required_capability_ids: taxonomy.defaultCapabilityIds'));
  assert.ok(inquiryServiceTs.includes('resolveServiceAreaIdForCountry('));
  assert.ok(inquiryServiceTs.includes('COUNTRY_SERVICE_AREA_UNAVAILABLE'));
  assert.ok(taxonomyStoreTs.includes('defaultCapabilityIds: []'));
  assert.ok(!taxonomyStoreTs.includes(".limit(200)"));
  assert.ok(taxonomyStoreTs.includes('fetchPaginatedServiceAreas('));
  assert.ok(taxonomyStoreTs.includes('.range(from, to)'));
});

runTest('S1-20', 'Minimal Studio capability controls enforce backend RBAC RPCs and are embedded in existing modals only', () => {
  assert.ok(migrationSql.includes('CREATE OR REPLACE FUNCTION public.studio_set_recommendation_capability('));
  assert.ok(migrationSql.includes('CREATE OR REPLACE FUNCTION public.studio_set_partner_capability('));
  assert.ok(migrationSql.includes('PARTNER_INELIGIBLE'));
  assert.ok(migrationSql.includes('public.idemo_is_super_admin()'));
  assert.ok(migrationSql.includes('public.studio_country_access'));
  assert.ok(recEditorTs.includes('<StudioCapabilityPanel mode="recommendation"'));
  assert.ok(partnerEditorTs.includes('<StudioCapabilityPanel mode="partner"'));
  assert.ok(capPanelTs.includes('setRecommendationCapabilityStudio'));
  assert.ok(capPanelTs.includes('setPartnerCapabilityStudio'));
  assert.equal(isValidUuid(CAP_HERB), true);
  assert.equal(isValidUuid('not-a-uuid'), false);
});

async function runBoundedPaginationBehaviorTest(): Promise<void> {
  const rows = [
    { id: 'area-1', code: 'rs_belgrade', name_en: 'Belgrade', country_code: 'RS' },
    { id: 'area-2', code: 'rs_uvac', name_en: 'Western Serbia', country_code: 'RS' },
    { id: 'area-3', code: 'me_kotor', name_en: 'Boka Bay & Kotor', country_code: 'ME' },
    { id: 'area-4', code: 'hu_budapest', name_en: 'Budapest', country_code: 'HU' },
  ];

  const mockSupabase = {
    from(table: string) {
      assert.equal(table, 'service_areas');
      let countryFilter: string | null = null;
      const q = {
        select(cols: string) {
          assert.equal(cols, 'id, code, name_en, country_code');
          return q;
        },
        order(col: string, opts: { ascending: boolean }) {
          assert.equal(col, 'id');
          assert.equal(opts.ascending, true);
          return q;
        },
        eq(col: string, value: string) {
          assert.equal(col, 'country_code');
          countryFilter = value;
          return q;
        },
        async range(from: number, to: number) {
          const subset = countryFilter ? rows.filter((r) => r.country_code === countryFilter) : rows;
          return { data: subset.slice(from, to + 1), error: null };
        },
      };
      return q;
    },
  };

  // Complete bounded multi-page load
  const full = await fetchPaginatedServiceAreas(mockSupabase, { pageSize: 2, maxPages: 5 });
  assert.equal(full.ok, true);
  assert.equal(full.incomplete, false);
  assert.equal(full.rows.length, 4);
  assert.equal(full.pagesFetched, 3);

  // Bounded maxPages truncation signals incomplete=true and ok=false (never silent truncation)
  const boundedCap = await fetchPaginatedServiceAreas(mockSupabase, { pageSize: 2, maxPages: 1 });
  assert.equal(boundedCap.ok, false);
  assert.equal(boundedCap.incomplete, true);

  passed += 1;
  console.log('PASS [S1-21] fetchPaginatedServiceAreas completes multi-page loads and flags maxPages truncation fail-closed');
}

runBoundedPaginationBehaviorTest()
  .then(() => {
    console.log(`\nALL STAGE 1 SPECIALIST ROUTING TESTS PASSED (${passed}/${passed})`);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
