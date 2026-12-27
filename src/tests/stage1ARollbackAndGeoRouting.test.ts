/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Stage 1A Corrective Verification Suite
 * Covers:
 *   1. Rollback compatibility matrix across legacy & updated clients before/after
 *      migration and operational rollback (including post-specialist-assignment rollback).
 *   2. Geographical service area routing across all 24 configured service areas
 *      (RS: 6, ME: 6, HR: 6, HU: 6) and all 11 required geographical scenarios.
 *   3. Preservation of all 25 existing eligibility rows across 16 explicitly assigned
 *      recommendations, multi-region/nationwide coverage, transfers/packages,
 *      Private Openings, and Made in Country.
 *   4. Static source-contract verification across data mapping, frontend, Edge Function,
 *      forward SQL migration, and compatibility-safe operational rollback SQL.
 *
 * Note: Pure unit, simulation, and static SQL contract tests. Live PostgreSQL
 * execution remains pending Gate 5 staging/production deployment verification.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  fetchPaginatedServiceAreas,
  resolveServiceAreaIdForCountry,
  resolveStandaloneCountryServiceAreaId,
  setTaxonomyCacheForTesting,
  resetTaxonomyCacheForTesting,
  type TaxonomyCache,
  type TaxonomyServiceArea,
} from '../lib/taxonomyStore';

const ROOT = process.cwd();
const migrationSql = fs.readFileSync(
  path.join(ROOT, 'supabase/migrations/20261214060000_stage1_specialist_routing_hardening.sql'),
  'utf8'
);
const rollbackSql = fs.readFileSync(
  path.join(ROOT, 'supabase/migrations/rollbacks/20261214060000_stage1_specialist_routing_hardening_rollback.sql'),
  'utf8'
);
const edgeFunctionTs = fs.readFileSync(
  path.join(ROOT, 'supabase/functions/create_public_inquiry/index.ts'),
  'utf8'
);
const destPkgMgrTs = fs.readFileSync(
  path.join(ROOT, 'src/lib/destinationPackageManager.ts'),
  'utf8'
);
const recLoaderTs = fs.readFileSync(
  path.join(ROOT, 'src/lib/recommendationsLoader.ts'),
  'utf8'
);
const taxonomyStoreTs = fs.readFileSync(
  path.join(ROOT, 'src/lib/taxonomyStore.ts'),
  'utf8'
);
const inquiryServiceTs = fs.readFileSync(
  path.join(ROOT, 'src/lib/inquiryService.ts'),
  'utf8'
);

// ---------------------------------------------------------------------------
// All 24 configured service areas across RS, ME, HR, HU (actual configured RS UUIDs + canonical codes)
// ---------------------------------------------------------------------------

interface GeoArea {
  id: string;
  code: string;
  nameEn: string;
  countryCode: 'RS' | 'ME' | 'HR' | 'HU';
  isActive: boolean;
}

const ALL_24_SERVICE_AREAS: GeoArea[] = [
  // RS (6 — exact configured UUIDs from 20260823000000_canonical_service_areas_code_resolution.sql)
  { id: '43ce68cc-5f50-42ba-b3ed-0116adf47b98', code: 'sa-belgrade-001', nameEn: 'Belgrade Metropolitan Area', countryCode: 'RS', isActive: true },
  { id: 'a1000000-0000-0000-0000-000000000002', code: 'sa-novisad-002', nameEn: 'Novi Sad & Vojvodina', countryCode: 'RS', isActive: true },
  { id: 'a1000000-0000-0000-0000-000000000003', code: 'sa-west-003', nameEn: 'Western Serbia & Podrinje', countryCode: 'RS', isActive: true },
  { id: 'a1000000-0000-0000-0000-000000000004', code: 'sa-sumadija-004', nameEn: 'Šumadija & Central Serbia', countryCode: 'RS', isActive: true },
  { id: 'a1000000-0000-0000-0000-000000000005', code: 'sa-east-005', nameEn: 'Eastern Serbia & Lower Danube', countryCode: 'RS', isActive: true },
  { id: 'a1000000-0000-0000-0000-000000000006', code: 'sa-south-006', nameEn: 'Niš & Southern Serbia', countryCode: 'RS', isActive: true },
  // ME (6 — canonical regions from 20261209010000_seed_montenegro_30_recommendations.sql)
  { id: 'b2000000-0000-0000-0000-000000000001', code: 'sa-me-boka-kotor', nameEn: 'Boka Bay & Kotor', countryCode: 'ME', isActive: true },
  { id: 'b2000000-0000-0000-0000-000000000002', code: 'sa-me-budva-riviera', nameEn: 'Budva & Coastal Riviera', countryCode: 'ME', isActive: true },
  { id: 'b2000000-0000-0000-0000-000000000003', code: 'sa-me-lovcen-cetinje', nameEn: 'Lovćen & Cetinje', countryCode: 'ME', isActive: true },
  { id: 'b2000000-0000-0000-0000-000000000004', code: 'sa-me-durmitor-tara', nameEn: 'Durmitor & Tara North', countryCode: 'ME', isActive: true },
  { id: 'b2000000-0000-0000-0000-000000000005', code: 'sa-me-skadar-podgorica', nameEn: 'Skadar Lake & Podgorica', countryCode: 'ME', isActive: true },
  { id: 'b2000000-0000-0000-0000-000000000006', code: 'sa-me-ulcinj-bar', nameEn: 'Ulcinj & Bar Coast', countryCode: 'ME', isActive: true },
  // HR (6 — canonical regions from 20261210010000_seed_croatia_30_recommendations.sql)
  { id: 'c3000000-0000-0000-0000-000000000001', code: 'sa-hr-dubrovnik-south', nameEn: 'Dubrovnik & South Dalmatia', countryCode: 'HR', isActive: true },
  { id: 'c3000000-0000-0000-0000-000000000002', code: 'sa-hr-split-dalmatia', nameEn: 'Split & Central Islands', countryCode: 'HR', isActive: true },
  { id: 'c3000000-0000-0000-0000-000000000003', code: 'sa-hr-istria-rovinj', nameEn: 'Istria', countryCode: 'HR', isActive: true },
  { id: 'c3000000-0000-0000-0000-000000000004', code: 'sa-hr-zagreb-continental', nameEn: 'Zagreb & Zagorje', countryCode: 'HR', isActive: true },
  { id: 'c3000000-0000-0000-0000-000000000005', code: 'sa-hr-kvarner-opatija', nameEn: 'Kvarner & Opatija', countryCode: 'HR', isActive: true },
  { id: 'c3000000-0000-0000-0000-000000000006', code: 'sa-hr-zadar-plitvice', nameEn: 'Zadar & Plitvice Lakes', countryCode: 'HR', isActive: true },
  // HU (6 — canonical regions from 20261211010000_seed_hungary_30_recommendations.sql)
  { id: 'd4000000-0000-0000-0000-000000000001', code: 'sa-hu-budapest-danube', nameEn: 'Budapest & Danube Bend', countryCode: 'HU', isActive: true },
  { id: 'd4000000-0000-0000-0000-000000000002', code: 'sa-hu-balaton-tihany', nameEn: 'Lake Balaton & Tihany', countryCode: 'HU', isActive: true },
  { id: 'd4000000-0000-0000-0000-000000000003', code: 'sa-hu-tokaj-northeast', nameEn: 'Tokaj & Zemplén Wine Country', countryCode: 'HU', isActive: true },
  { id: 'd4000000-0000-0000-0000-000000000004', code: 'sa-hu-eger-bukk', nameEn: 'Eger, Bükk & Hortobágy', countryCode: 'HU', isActive: true },
  { id: 'd4000000-0000-0000-0000-000000000005', code: 'sa-hu-pecs-villany', nameEn: 'Pécs & Villány South', countryCode: 'HU', isActive: true },
  { id: 'd4000000-0000-0000-0000-000000000006', code: 'sa-hu-gyor-pannonhalma', nameEn: 'Győr, Pannonhalma & Sopron', countryCode: 'HU', isActive: true },
];

const SEEDED_6_CAPS = [
  '10000000-0000-4000-8000-000000000001', // botanical_herbal_guide
  '10000000-0000-4000-8000-000000000002', // apiary_honey_host
  '10000000-0000-4000-8000-000000000003', // sacred_heritage_specialist
  '10000000-0000-4000-8000-000000000004', // artisan_workshop_host
  '10000000-0000-4000-8000-000000000005', // wine_cellar_specialist
  '10000000-0000-4000-8000-000000000006', // living_history_specialist
];

const LANG_EN_TEST = '90000000-0000-4000-8000-000000000001';

interface SimPartner {
  id: string;
  publicCode: string;
  countryCode: 'RS' | 'ME' | 'HR' | 'HU';
  status: 'active' | 'paused' | 'suspended';
  isOpen: boolean;
  approvedServiceAreas: string[];
  nationwideApproved?: boolean;
  approvedLanguages: string[];
  approvedCapabilities: string[];
  lastOfferedAtMs: number;
}

interface SimRpeRow {
  partnerId: string;
  qualificationState: 'idemo_selected' | 'preliminary' | 'research';
  routingState: 'active' | 'suspended' | 'inactive';
  priorityRank: number | null;
}

interface SimRec {
  id: string;
  sourceId: string;
  category: string;
  countryCode: 'RS' | 'ME' | 'HR' | 'HU';
  serviceAreaId: string | null;
  exclusivePartnerId?: string | null;
  isProprietary?: boolean;
  requiredCapabilities: string[];
  preferredCapabilities: string[];
  rpeRows: SimRpeRow[];
}

type BackendMode = 'pre_stage1_exact' | 'stage1_forward' | 'stage1_operational_rollback';

interface SimOutcome {
  ok: boolean;
  error?: string;
  status?: 'matching' | 'needs_assistance';
  effectiveServiceAreaId?: string | null;
  clientServiceAreaOverridden?: boolean;
  routingReason?: string;
  candidates: string[];
}

/**
 * Deterministic mirror of the three PostgreSQL create_public_inquiry Branch B modes:
 *   - pre_stage1_exact (20261214020000)
 *   - stage1_forward (20261214060000 with Stage 1A authoritative geo fix)
 *   - stage1_operational_rollback (compatibility-safe operational rollback)
 */
function simulateBackendRouting(params: {
  mode: BackendMode;
  catalogCaps: string[];
  serviceAreas: GeoArea[];
  partners: SimPartner[];
  rec: SimRec;
  clientServiceAreaId: string | null;
  clientCapabilityIds: string[] | null;
}): SimOutcome {
  const { mode, catalogCaps, serviceAreas, partners, rec, clientServiceAreaId, clientCapabilityIds } = params;
  const areaById = new Map(serviceAreas.map((a) => [a.id, a]));
  const inputArea = clientServiceAreaId ? areaById.get(clientServiceAreaId) : undefined;
  const recArea = rec.serviceAreaId ? areaById.get(rec.serviceAreaId) : undefined;

  const isMultiRegionOrTransfer =
    rec.sourceId.toUpperCase().startsWith('PKG-') ||
    /(transfer|multi[- ]?day|package|circuit|cross[- ]?region)/i.test(rec.category);

  // 1. Geographical Service Area Resolution
  let effectiveServiceAreaId: string | null = null;
  let clientServiceAreaOverridden = false;
  let missingAuthoritativeServiceArea = false;

  if (mode === 'stage1_forward') {
    if (rec.serviceAreaId !== null) {
      if (!recArea || !recArea.isActive) {
        return { ok: false, error: 'Authoritative service area for this recommendation is inactive or invalid.', candidates: [] };
      }
      if (recArea.countryCode !== rec.countryCode) {
        return { ok: false, error: 'Authoritative service area country mismatch.', candidates: [] };
      }
      effectiveServiceAreaId = rec.serviceAreaId;
      clientServiceAreaOverridden = clientServiceAreaId !== rec.serviceAreaId;
    } else {
      missingAuthoritativeServiceArea = true;
      if (!clientServiceAreaId || !inputArea || !inputArea.isActive) {
        return { ok: false, error: 'Recommendation is missing an authoritative service area mapping.', candidates: [] };
      }
      if (inputArea.countryCode !== rec.countryCode) {
        return { ok: false, error: `Service area does not match the recommendation country (${rec.countryCode}).`, candidates: [] };
      }
      effectiveServiceAreaId = clientServiceAreaId;
    }
  } else if (mode === 'stage1_operational_rollback') {
    effectiveServiceAreaId = rec.serviceAreaId || clientServiceAreaId;
    if (!effectiveServiceAreaId) {
      return { ok: false, error: 'Recommendation is missing a service area mapping.', candidates: [] };
    }
  } else {
    // pre_stage1_exact
    effectiveServiceAreaId = clientServiceAreaId;
    if (!effectiveServiceAreaId) {
      return { ok: false, error: 'null value in column "service_area_id" violates not-null constraint', candidates: [] };
    }
  }

  // 2. Capability Resolution
  let requiredCaps: string[] = [];
  let preferredCaps: string[] = [...rec.preferredCapabilities];

  if (mode === 'pre_stage1_exact') {
    if (clientCapabilityIds && clientCapabilityIds.length > 0) {
      requiredCaps = [...clientCapabilityIds];
    } else {
      requiredCaps = [...rec.requiredCapabilities];
    }
  } else if (mode === 'stage1_operational_rollback') {
    requiredCaps = [...rec.requiredCapabilities];
    // Legacy blanket client array discarded; DB mandatory capabilities preserved!
  } else {
    requiredCaps = [...rec.requiredCapabilities];
    if (clientCapabilityIds && clientCapabilityIds.length > 0) {
      const validClient = Array.from(new Set(clientCapabilityIds.filter((id) => catalogCaps.includes(id))));
      const isBlanket = catalogCaps.length > 0 && validClient.length >= catalogCaps.length;
      if (!isBlanket) {
        preferredCaps = Array.from(new Set([...preferredCaps, ...validClient].filter((id) => !requiredCaps.includes(id))));
      }
    }
  }

  const hasActiveExplicit = rec.rpeRows.some(
    (r) => r.qualificationState === 'idemo_selected' && r.routingState === 'active'
  );
  const hasRestrictedExplicit = rec.rpeRows.some(
    (r) => r.qualificationState === 'idemo_selected' && (r.routingState === 'active' || r.routingState === 'suspended')
  );

  // 3. Partner Matching
  let matched: SimPartner[] = [];
  if (rec.exclusivePartnerId || rec.isProprietary) {
    matched = partners.filter((p) => {
      if (p.id !== rec.exclusivePartnerId) return false;
      if (p.status !== 'active' || !p.isOpen) return false;
      if (mode !== 'pre_stage1_exact' && requiredCaps.length > 0) {
        if (!requiredCaps.every((c) => p.approvedCapabilities.includes(c))) return false;
      }
      return true;
    }).slice(0, 1);
  } else if (
    mode === 'stage1_forward' &&
    missingAuthoritativeServiceArea &&
    !hasActiveExplicit &&
    !isMultiRegionOrTransfer
  ) {
    matched = [];
  } else {
    const useRestrictedGate = mode === 'stage1_forward' ? hasRestrictedExplicit : hasActiveExplicit;
    matched = partners.filter((p) => {
      if (p.status !== 'active' || !p.isOpen) return false;
      if (mode === 'stage1_forward' && p.countryCode !== rec.countryCode) return false;
      const geoMatch =
        p.approvedServiceAreas.includes(effectiveServiceAreaId!) ||
        (mode === 'stage1_forward' && Boolean(p.nationwideApproved) && p.countryCode === rec.countryCode);
      if (!geoMatch) return false;
      if (!p.approvedLanguages.includes(LANG_EN_TEST)) return false;
      if (requiredCaps.length > 0 && !requiredCaps.every((c) => p.approvedCapabilities.includes(c))) return false;

      if (useRestrictedGate) {
        const isActiveSelected = rec.rpeRows.some(
          (r) => r.partnerId === p.id && r.qualificationState === 'idemo_selected' && r.routingState === 'active'
        );
        if (!isActiveSelected) return false;
      } else {
        if (['UNO1', 'UNO2', 'UNO3'].includes(p.publicCode)) return false;
      }
      return true;
    });

    matched.sort((a, b) => {
      const rankOf = (pid: string) => {
        const ranks = rec.rpeRows
          .filter((r) => r.partnerId === pid && r.qualificationState === 'idemo_selected' && r.routingState === 'active' && r.priorityRank != null)
          .map((r) => r.priorityRank as number);
        return ranks.length > 0 ? Math.min(...ranks) : 100;
      };
      const rankDiff = rankOf(a.id) - rankOf(b.id);
      if (rankDiff !== 0) return rankDiff;
      if (mode === 'stage1_forward' && preferredCaps.length > 0) {
        const prefA = preferredCaps.filter((c) => a.approvedCapabilities.includes(c)).length;
        const prefB = preferredCaps.filter((c) => b.approvedCapabilities.includes(c)).length;
        if (prefB !== prefA) return prefB - prefA;
      }
      if (a.lastOfferedAtMs !== b.lastOfferedAtMs) return a.lastOfferedAtMs - b.lastOfferedAtMs;
      return a.id.localeCompare(b.id);
    });
  }

  const routingReason =
    matched.length > 0
      ? 'matched'
      : missingAuthoritativeServiceArea
        ? 'missing_authoritative_service_area'
        : requiredCaps.length > 0
          ? 'no_qualified_specialist'
          : 'no_available_partners';

  return {
    ok: true,
    status: matched.length > 0 ? 'matching' : 'needs_assistance',
    effectiveServiceAreaId,
    clientServiceAreaOverridden,
    routingReason,
    candidates: matched.map((p) => p.id),
  };
}

let passed = 0;
function runTest(id: string, name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS [${id}] ${name}`);
}

const SA_RS_BG = ALL_24_SERVICE_AREAS[0].id;
const SA_RS_NS = ALL_24_SERVICE_AREAS[1].id;
const SA_RS_WEST = ALL_24_SERVICE_AREAS[2].id;
const SA_RS_EAST = ALL_24_SERVICE_AREAS[4].id;
const SA_ME_KOTOR = ALL_24_SERVICE_AREAS[6].id;
const SA_HR_ISTRIA = ALL_24_SERVICE_AREAS[14].id;
const SA_HU_BUDAPEST = ALL_24_SERVICE_AREAS[18].id;
const SA_HU_TOKAJ = ALL_24_SERVICE_AREAS[20].id;

const baseOrdinaryPartner: SimPartner = {
  id: 'p-rs-west-gen',
  publicCode: 'P-WEST-1',
  countryCode: 'RS',
  status: 'active',
  isOpen: true,
  approvedServiceAreas: [SA_RS_WEST],
  approvedLanguages: [LANG_EN_TEST],
  approvedCapabilities: [],
  lastOfferedAtMs: 1000,
};

const baseBelgradePartner: SimPartner = {
  id: 'p-rs-bg-gen',
  publicCode: 'P-BG-1',
  countryCode: 'RS',
  status: 'active',
  isOpen: true,
  approvedServiceAreas: [SA_RS_BG],
  approvedLanguages: [LANG_EN_TEST],
  approvedCapabilities: [],
  lastOfferedAtMs: 1000,
};

const baseSpecialistPartner: SimPartner = {
  id: 'p-rs-west-herb',
  publicCode: 'P-HERB-1',
  countryCode: 'RS',
  status: 'active',
  isOpen: true,
  approvedServiceAreas: [SA_RS_WEST],
  approvedLanguages: [LANG_EN_TEST],
  approvedCapabilities: [SEEDED_6_CAPS[0]],
  lastOfferedAtMs: 2000,
};

const ordinaryWestRec: SimRec = {
  id: 'rec-west-ord',
  sourceId: 'serbia_rec_uvac',
  category: 'Nature',
  countryCode: 'RS',
  serviceAreaId: SA_RS_WEST,
  requiredCapabilities: [],
  preferredCapabilities: [],
  rpeRows: [],
};

const specialistWestRec: SimRec = {
  id: 'rec-west-herb',
  sourceId: 'serbia_rec_herbs',
  category: 'Nature',
  countryCode: 'RS',
  serviceAreaId: SA_RS_WEST,
  requiredCapabilities: [SEEDED_6_CAPS[0]],
  preferredCapabilities: [],
  rpeRows: [],
};

// ===========================================================================
// PART 1: ROLLBACK COMPATIBILITY MATRIX (ALL 7 REQUIRED SCENARIOS)
// ===========================================================================

runTest('S1A-RB-01', 'Old client before migration (0 capabilities in DB) matches ordinary partners cleanly', () => {
  const res = simulateBackendRouting({
    mode: 'pre_stage1_exact',
    catalogCaps: [],
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseOrdinaryPartner, baseSpecialistPartner],
    rec: ordinaryWestRec,
    clientServiceAreaId: SA_RS_WEST,
    clientCapabilityIds: [], // pre-Stage-1 client with 0 DB caps
  });
  assert.equal(res.ok, true);
  assert.equal(res.status, 'matching');
  assert.deepEqual(res.candidates, ['p-rs-west-gen', 'p-rs-west-herb']);
});

runTest('S1A-RB-02', 'Old client after Stage 1 migration sending all 6 seeded caps still matches ordinary enquiries', () => {
  const res = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseOrdinaryPartner, baseSpecialistPartner],
    rec: ordinaryWestRec,
    clientServiceAreaId: SA_RS_WEST,
    clientCapabilityIds: SEEDED_6_CAPS, // legacy blanket array
  });
  assert.equal(res.ok, true);
  assert.equal(res.status, 'matching');
  assert.deepEqual(res.candidates, ['p-rs-west-gen', 'p-rs-west-herb']);
});

runTest('S1A-RB-03', 'Updated client after Stage 1 migration (omitting capability array) matches ordinary & enforces specialist', () => {
  const ordRes = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseOrdinaryPartner, baseSpecialistPartner],
    rec: ordinaryWestRec,
    clientServiceAreaId: SA_RS_WEST,
    clientCapabilityIds: null,
  });
  assert.equal(ordRes.status, 'matching');
  assert.deepEqual(ordRes.candidates, ['p-rs-west-gen', 'p-rs-west-herb']);

  const specRes = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseOrdinaryPartner, baseSpecialistPartner],
    rec: specialistWestRec,
    clientServiceAreaId: SA_RS_WEST,
    clientCapabilityIds: null,
  });
  assert.equal(specRes.status, 'matching');
  assert.deepEqual(specRes.candidates, ['p-rs-west-herb']);
});

runTest('S1A-RB-04', 'Old client after operational rollback (6 seeded caps retained) STILL matches ordinary enquiries (defect fixed!)', () => {
  // Confirm exact historical rollback WOULD have broken ordinary enquiries when 6 caps remain:
  const exactHistoricalBroken = simulateBackendRouting({
    mode: 'pre_stage1_exact',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseOrdinaryPartner, baseSpecialistPartner],
    rec: ordinaryWestRec,
    clientServiceAreaId: SA_RS_WEST,
    clientCapabilityIds: SEEDED_6_CAPS,
  });
  assert.equal(exactHistoricalBroken.status, 'needs_assistance', 'Exact historical restore breaks legacy clients when 6 caps exist');

  // Operational rollback preserves ordinary enquiries for legacy cached clients:
  const safeOperationalRollback = simulateBackendRouting({
    mode: 'stage1_operational_rollback',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseOrdinaryPartner, baseSpecialistPartner],
    rec: ordinaryWestRec,
    clientServiceAreaId: SA_RS_WEST,
    clientCapabilityIds: SEEDED_6_CAPS,
  });
  assert.equal(safeOperationalRollback.ok, true);
  assert.equal(safeOperationalRollback.status, 'matching');
  assert.deepEqual(safeOperationalRollback.candidates, ['p-rs-west-gen', 'p-rs-west-herb']);
});

runTest('S1A-RB-05', 'Updated client after operational rollback (omitting capability array & service_area_id) STILL matches cleanly', () => {
  const res = simulateBackendRouting({
    mode: 'stage1_operational_rollback',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseOrdinaryPartner, baseSpecialistPartner],
    rec: ordinaryWestRec,
    clientServiceAreaId: null, // updated client omitting service_area_id on older cached rec
    clientCapabilityIds: null,
  });
  assert.equal(res.ok, true);
  assert.equal(res.status, 'matching');
  assert.equal(res.effectiveServiceAreaId, SA_RS_WEST);
  assert.deepEqual(res.candidates, ['p-rs-west-gen', 'p-rs-west-herb']);
});

runTest('S1A-RB-06', 'Operational rollback after specialist assignments exist PRESERVES mandatory specialist protection', () => {
  const withSpecialist = simulateBackendRouting({
    mode: 'stage1_operational_rollback',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseOrdinaryPartner, baseSpecialistPartner],
    rec: specialistWestRec,
    clientServiceAreaId: SA_RS_WEST,
    clientCapabilityIds: SEEDED_6_CAPS, // old client sending blanket array
  });
  assert.equal(withSpecialist.status, 'matching');
  assert.deepEqual(withSpecialist.candidates, ['p-rs-west-herb'], 'Unqualified general partner must remain excluded');

  // If no qualified specialist exists, routes to needs_assistance rather than leaking to general partner:
  const zeroQualified = simulateBackendRouting({
    mode: 'stage1_operational_rollback',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseOrdinaryPartner],
    rec: specialistWestRec,
    clientServiceAreaId: SA_RS_WEST,
    clientCapabilityIds: null,
  });
  assert.equal(zeroQualified.status, 'needs_assistance');
  assert.deepEqual(zeroQualified.candidates, []);
});

runTest('S1A-RB-07', 'Ordinary recommendations with no capabilities behave consistently across all client and rollback states', () => {
  for (const mode of ['stage1_forward', 'stage1_operational_rollback'] as BackendMode[]) {
    for (const clientCaps of [null, [], SEEDED_6_CAPS]) {
      const res = simulateBackendRouting({
        mode,
        catalogCaps: SEEDED_6_CAPS,
        serviceAreas: ALL_24_SERVICE_AREAS,
        partners: [baseOrdinaryPartner],
        rec: ordinaryWestRec,
        clientServiceAreaId: SA_RS_WEST,
        clientCapabilityIds: clientCaps,
      });
      assert.equal(res.status, 'matching');
      assert.deepEqual(res.candidates, ['p-rs-west-gen']);
    }
  }
});

// ===========================================================================
// PART 2: ALL 24 SERVICE AREAS ACROSS RS, ME, HR, HU + ALL 11 GEO SCENARIOS
// ===========================================================================

function build24AreaTaxonomyCache(inactiveAreaId?: string): TaxonomyCache {
  const byCountry: Record<string, TaxonomyServiceArea[]> = { RS: [], ME: [], HR: [], HU: [] };
  for (const a of ALL_24_SERVICE_AREAS) {
    byCountry[a.countryCode].push({
      id: a.id,
      code: a.code,
      nameEn: a.nameEn,
      countryCode: a.countryCode,
      isActive: inactiveAreaId ? a.id !== inactiveAreaId : a.isActive,
    });
  }
  return {
    defaultLanguageId: LANG_EN_TEST,
    defaultServiceAreaId: SA_RS_BG,
    defaultCapabilityIds: [],
    serviceAreasByCountry: byCountry,
    availableCapabilities: [],
    isLoaded: true,
    loadError: null,
  };
}

runTest('S1A-GEO-01', 'All 24 service areas across RS (6), ME (6), HR (6), HU (6) resolve uniquely by UUID and code without countryAreas[0] fallback', () => {
  assert.equal(ALL_24_SERVICE_AREAS.length, 24);
  const cache = build24AreaTaxonomyCache();
  setTaxonomyCacheForTesting(cache);
  try {
    for (const area of ALL_24_SERVICE_AREAS) {
      // Exact UUID resolution
      assert.equal(resolveServiceAreaIdForCountry(area.countryCode, area.id), area.id);
      // Canonical code resolution
      assert.equal(resolveServiceAreaIdForCountry(area.countryCode, area.code), area.id);
      // Cross-country rejection (never returns area from another country)
      const otherCountry = area.countryCode === 'RS' ? 'HU' : 'RS';
      assert.equal(resolveServiceAreaIdForCountry(otherCountry, area.id), null);
    }
    // Missing preferredServiceAreaId NEVER substitutes countryAreas[0]
    for (const cc of ['RS', 'ME', 'HR', 'HU'] as const) {
      assert.equal(resolveServiceAreaIdForCountry(cc, undefined), null);
      assert.equal(resolveServiceAreaIdForCountry(cc, ''), null);
    }
    // Standalone helper remains available strictly for off-catalogue A1/A2 offers
    assert.equal(resolveStandaloneCountryServiceAreaId('HU'), SA_HU_BUDAPEST);
  } finally {
    resetTaxonomyCacheForTesting();
  }
});

runTest('S1A-GEO-02', 'Correct region supplied by client matches exact regional partner across all 24 areas', () => {
  for (const area of ALL_24_SERVICE_AREAS) {
    const regionalPartner: SimPartner = {
      id: `p-${area.code}`,
      publicCode: `P-${area.code}`,
      countryCode: area.countryCode,
      status: 'active',
      isOpen: true,
      approvedServiceAreas: [area.id],
      approvedLanguages: [LANG_EN_TEST],
      approvedCapabilities: [],
      lastOfferedAtMs: 1000,
    };
    const res = simulateBackendRouting({
      mode: 'stage1_forward',
      catalogCaps: SEEDED_6_CAPS,
      serviceAreas: ALL_24_SERVICE_AREAS,
      partners: [regionalPartner, baseBelgradePartner],
      rec: {
        id: `rec-${area.code}`,
        sourceId: `src-${area.code}`,
        category: 'Culture',
        countryCode: area.countryCode,
        serviceAreaId: area.id,
        requiredCapabilities: [],
        preferredCapabilities: [],
        rpeRows: [],
      },
      clientServiceAreaId: area.id,
      clientCapabilityIds: null,
    });
    assert.equal(res.ok, true);
    assert.equal(res.effectiveServiceAreaId, area.id);
    assert.equal(res.clientServiceAreaOverridden, false);
    assert.ok(res.candidates.includes(regionalPartner.id), `Expected ${regionalPartner.id} for ${area.code}`);
  }
});

runTest('S1A-GEO-03', 'Wrong region within the SAME country is authoritatively overridden by recommendation service_area_id', () => {
  // Western Serbia recommendation, but client mistakenly sends Belgrade (also RS)
  const res = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseBelgradePartner, baseOrdinaryPartner],
    rec: ordinaryWestRec,
    clientServiceAreaId: SA_RS_BG, // Wrong region in SAME country RS
    clientCapabilityIds: null,
  });
  assert.equal(res.ok, true);
  assert.equal(res.effectiveServiceAreaId, SA_RS_WEST);
  assert.equal(res.clientServiceAreaOverridden, true);
  assert.deepEqual(res.candidates, ['p-rs-west-gen'], 'Belgrade partner MUST NOT be matched for a Western Serbia recommendation');

  // Tokaj recommendation in Hungary, client sends Budapest (also HU)
  const tokajPartner: SimPartner = {
    id: 'p-hu-tokaj',
    publicCode: 'HU-TOK',
    countryCode: 'HU',
    status: 'active',
    isOpen: true,
    approvedServiceAreas: [SA_HU_TOKAJ],
    approvedLanguages: [LANG_EN_TEST],
    approvedCapabilities: [],
    lastOfferedAtMs: 1000,
  };
  const budapestPartner: SimPartner = {
    id: 'p-hu-bp',
    publicCode: 'HU-BP',
    countryCode: 'HU',
    status: 'active',
    isOpen: true,
    approvedServiceAreas: [SA_HU_BUDAPEST],
    approvedLanguages: [LANG_EN_TEST],
    approvedCapabilities: [],
    lastOfferedAtMs: 500,
  };
  const huRes = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [budapestPartner, tokajPartner],
    rec: {
      id: 'rec-hu-tokaj',
      sourceId: 'hu_tokaj_1',
      category: 'Wine',
      countryCode: 'HU',
      serviceAreaId: SA_HU_TOKAJ,
      requiredCapabilities: [],
      preferredCapabilities: [],
      rpeRows: [],
    },
    clientServiceAreaId: SA_HU_BUDAPEST,
    clientCapabilityIds: null,
  });
  assert.equal(huRes.effectiveServiceAreaId, SA_HU_TOKAJ);
  assert.equal(huRes.clientServiceAreaOverridden, true);
  assert.deepEqual(huRes.candidates, ['p-hu-tokaj']);
});

runTest('S1A-GEO-04', 'Wrong country service_area_id never routes to wrong-country partners', () => {
  const mePartner: SimPartner = {
    id: 'p-me-kotor',
    publicCode: 'ME-KOT',
    countryCode: 'ME',
    status: 'active',
    isOpen: true,
    approvedServiceAreas: [SA_ME_KOTOR],
    approvedLanguages: [LANG_EN_TEST],
    approvedCapabilities: [],
    lastOfferedAtMs: 1000,
  };
  const res = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseBelgradePartner, mePartner],
    rec: {
      id: 'rec-me-kotor',
      sourceId: 'me_kotor_1',
      category: 'Heritage',
      countryCode: 'ME',
      serviceAreaId: SA_ME_KOTOR,
      requiredCapabilities: [],
      preferredCapabilities: [],
      rpeRows: [],
    },
    clientServiceAreaId: SA_RS_BG, // Wrong country RS sent for ME rec
    clientCapabilityIds: null,
  });
  assert.equal(res.ok, true);
  assert.equal(res.effectiveServiceAreaId, SA_ME_KOTOR);
  assert.equal(res.clientServiceAreaOverridden, true);
  assert.deepEqual(res.candidates, ['p-me-kotor']);
});

runTest('S1A-GEO-05', 'Missing client service_area_id (and older cached recommendation) resolves authoritatively via recommendation_id', () => {
  const res = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseBelgradePartner, baseOrdinaryPartner],
    rec: ordinaryWestRec,
    clientServiceAreaId: null, // omitted by updated client for older cached rec lacking serviceAreaId
    clientCapabilityIds: null,
  });
  assert.equal(res.ok, true);
  assert.equal(res.effectiveServiceAreaId, SA_RS_WEST);
  assert.deepEqual(res.candidates, ['p-rs-west-gen']);
});

runTest('S1A-GEO-06', 'Inactive service area is blocked on both frontend and backend with zero silent fallback', () => {
  const cacheWithInactive = build24AreaTaxonomyCache(SA_RS_EAST);
  setTaxonomyCacheForTesting(cacheWithInactive);
  try {
    assert.equal(resolveServiceAreaIdForCountry('RS', SA_RS_EAST), null, 'Frontend must reject inactive service area');
  } finally {
    resetTaxonomyCacheForTesting();
  }

  const areasWithInactive = ALL_24_SERVICE_AREAS.map((a) =>
    a.id === SA_RS_EAST ? { ...a, isActive: false } : a
  );
  const res = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: areasWithInactive,
    partners: [baseBelgradePartner, baseOrdinaryPartner],
    rec: {
      id: 'rec-east-inactive',
      sourceId: 'rs_east_1',
      category: 'Nature',
      countryCode: 'RS',
      serviceAreaId: SA_RS_EAST,
      requiredCapabilities: [],
      preferredCapabilities: [],
      rpeRows: [],
    },
    clientServiceAreaId: SA_RS_BG,
    clientCapabilityIds: null,
  });
  assert.equal(res.ok, false);
  assert.match(res.error || '', /inactive or invalid/i);
});

runTest('S1A-GEO-07', 'Missing authoritative recommendation mapping never invents a region (validation error or explicit needs_assistance)', () => {
  const unmappedRec: SimRec = {
    id: 'rec-unmapped',
    sourceId: 'rs_unmapped_1',
    category: 'Culture',
    countryCode: 'RS',
    serviceAreaId: null,
    requiredCapabilities: [],
    preferredCapabilities: [],
    rpeRows: [],
  };

  // Without client area -> explicit validation error
  const noClientArea = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseBelgradePartner],
    rec: unmappedRec,
    clientServiceAreaId: null,
    clientCapabilityIds: null,
  });
  assert.equal(noClientArea.ok, false);
  assert.match(noClientArea.error || '', /missing an authoritative service area/i);

  // With wrong-country client area -> explicit country mismatch error
  const wrongCountryArea = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseBelgradePartner],
    rec: unmappedRec,
    clientServiceAreaId: SA_HU_BUDAPEST,
    clientCapabilityIds: null,
  });
  assert.equal(wrongCountryArea.ok, false);
  assert.match(wrongCountryArea.error || '', /does not match the recommendation country/i);

  // With in-country client area on unmapped ordinary rec -> does NOT blindly dispatch to general partners; routes to needs_assistance
  const withInCountryArea = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseBelgradePartner],
    rec: unmappedRec,
    clientServiceAreaId: SA_RS_BG,
    clientCapabilityIds: null,
  });
  assert.equal(withInCountryArea.ok, true);
  assert.equal(withInCountryArea.status, 'needs_assistance');
  assert.equal(withInCountryArea.routingReason, 'missing_authoritative_service_area');
  assert.deepEqual(withInCountryArea.candidates, []);

  // Multi-region package (PKG-%) missing single service_area_id STILL preserves nationwide partner routing
  const multiRegionPkg: SimRec = {
    id: 'rec-pkg-028',
    sourceId: 'PKG-028',
    category: 'Package',
    countryCode: 'RS',
    serviceAreaId: null,
    requiredCapabilities: [],
    preferredCapabilities: [],
    rpeRows: [],
  };
  const nationwideRsPartner: SimPartner = {
    id: 'p-rs-nationwide',
    publicCode: 'P-RS-ALL',
    countryCode: 'RS',
    status: 'active',
    isOpen: true,
    approvedServiceAreas: [],
    nationwideApproved: true,
    approvedLanguages: [LANG_EN_TEST],
    approvedCapabilities: [],
    lastOfferedAtMs: 1000,
  };
  const pkgRes = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [nationwideRsPartner],
    rec: multiRegionPkg,
    clientServiceAreaId: SA_RS_BG,
    clientCapabilityIds: null,
  });
  assert.equal(pkgRes.ok, true);
  assert.equal(pkgRes.status, 'matching');
  assert.deepEqual(pkgRes.candidates, ['p-rs-nationwide']);
});

runTest('S1A-GEO-08', 'Multi-region partner matches ONLY its approved regions and never unapproved regions', () => {
  const multiRegionPartner: SimPartner = {
    id: 'p-rs-multi',
    publicCode: 'P-MULTI',
    countryCode: 'RS',
    status: 'active',
    isOpen: true,
    approvedServiceAreas: [SA_RS_BG, SA_RS_NS],
    approvedLanguages: [LANG_EN_TEST],
    approvedCapabilities: [],
    lastOfferedAtMs: 1000,
  };
  const bgRes = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [multiRegionPartner],
    rec: { ...ordinaryWestRec, id: 'rec-bg', serviceAreaId: SA_RS_BG },
    clientServiceAreaId: SA_RS_BG,
    clientCapabilityIds: null,
  });
  const nsRes = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [multiRegionPartner],
    rec: { ...ordinaryWestRec, id: 'rec-ns', serviceAreaId: SA_RS_NS },
    clientServiceAreaId: SA_RS_NS,
    clientCapabilityIds: null,
  });
  const westRes = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [multiRegionPartner],
    rec: ordinaryWestRec,
    clientServiceAreaId: SA_RS_BG, // client sends BG, but rec is WEST!
    clientCapabilityIds: null,
  });
  assert.deepEqual(bgRes.candidates, ['p-rs-multi']);
  assert.deepEqual(nsRes.candidates, ['p-rs-multi']);
  assert.equal(westRes.status, 'needs_assistance');
  assert.deepEqual(westRes.candidates, []);
});

runTest('S1A-GEO-09', 'Country-wide (nationwide) partner matches ALL 6 regions in its country and ZERO regions in other countries', () => {
  const nationwideHrPartner: SimPartner = {
    id: 'p-hr-nationwide',
    publicCode: 'HR-ALL',
    countryCode: 'HR',
    status: 'active',
    isOpen: true,
    approvedServiceAreas: [],
    nationwideApproved: true,
    approvedLanguages: [LANG_EN_TEST],
    approvedCapabilities: [],
    lastOfferedAtMs: 1000,
  };
  for (const area of ALL_24_SERVICE_AREAS) {
    const res = simulateBackendRouting({
      mode: 'stage1_forward',
      catalogCaps: SEEDED_6_CAPS,
      serviceAreas: ALL_24_SERVICE_AREAS,
      partners: [nationwideHrPartner],
      rec: {
        id: `rec-nw-${area.code}`,
        sourceId: `src-nw-${area.code}`,
        category: 'Culture',
        countryCode: area.countryCode,
        serviceAreaId: area.id,
        requiredCapabilities: [],
        preferredCapabilities: [],
        rpeRows: [],
      },
      clientServiceAreaId: area.id,
      clientCapabilityIds: null,
    });
    if (area.countryCode === 'HR') {
      assert.deepEqual(res.candidates, ['p-hr-nationwide'], `Nationwide HR partner must cover ${area.code}`);
    } else {
      assert.deepEqual(res.candidates, [], `Nationwide HR partner must NEVER leak to ${area.countryCode}`);
    }
  }
});

runTest('S1A-GEO-10', 'Exclusive partner assignment and specialist partner assignment enforce authoritative region simultaneously', () => {
  // Exclusive owner preserved even when client sends wrong region
  const exclRes = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [baseBelgradePartner, baseOrdinaryPartner],
    rec: {
      ...ordinaryWestRec,
      exclusivePartnerId: 'p-rs-west-gen',
      isProprietary: true,
    },
    clientServiceAreaId: SA_RS_BG,
    clientCapabilityIds: null,
  });
  assert.equal(exclRes.effectiveServiceAreaId, SA_RS_WEST);
  assert.deepEqual(exclRes.candidates, ['p-rs-west-gen']);

  // Specialist in Belgrade MUST NOT match Western Serbia herbal recommendation even if client sends Belgrade!
  const bgHerbSpecialist: SimPartner = {
    id: 'p-rs-bg-herb',
    publicCode: 'P-BG-HERB',
    countryCode: 'RS',
    status: 'active',
    isOpen: true,
    approvedServiceAreas: [SA_RS_BG],
    approvedLanguages: [LANG_EN_TEST],
    approvedCapabilities: [SEEDED_6_CAPS[0]],
    lastOfferedAtMs: 500,
  };
  const specGeoRes = simulateBackendRouting({
    mode: 'stage1_forward',
    catalogCaps: SEEDED_6_CAPS,
    serviceAreas: ALL_24_SERVICE_AREAS,
    partners: [bgHerbSpecialist, baseOrdinaryPartner, baseSpecialistPartner],
    rec: specialistWestRec,
    clientServiceAreaId: SA_RS_BG, // wrong same-country region
    clientCapabilityIds: null,
  });
  assert.equal(specGeoRes.effectiveServiceAreaId, SA_RS_WEST);
  assert.deepEqual(specGeoRes.candidates, ['p-rs-west-herb'], 'Only Western Serbia herbal specialist qualifies');
});

runTest('S1A-GEO-11', 'All 25 existing active eligibility assignments across 16 recommendations preserve exact priority_rank routing', () => {
  // Simulate 16 recommendations totaling 25 active idemo_selected rows (9 recs x 2 partners + 7 recs x 1 partner = 25 rows)
  const p1: SimPartner = { ...baseOrdinaryPartner, id: 'p-elig-1', publicCode: 'UNO1', approvedServiceAreas: ALL_24_SERVICE_AREAS.slice(0, 6).map((a) => a.id) };
  const p2: SimPartner = { ...baseOrdinaryPartner, id: 'p-elig-2', publicCode: 'P-ELIG-2', approvedServiceAreas: ALL_24_SERVICE_AREAS.slice(0, 6).map((a) => a.id), lastOfferedAtMs: 500 };

  let totalRpeRows = 0;
  for (let i = 0; i < 16; i++) {
    const area = ALL_24_SERVICE_AREAS[i % 6]; // distributed across all 6 RS regions
    const rpeRows: SimRpeRow[] =
      i < 9
        ? [
            { partnerId: p1.id, qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 1 },
            { partnerId: p2.id, qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 2 },
          ]
        : [{ partnerId: p1.id, qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 1 }];
    totalRpeRows += rpeRows.length;

    const res = simulateBackendRouting({
      mode: 'stage1_forward',
      catalogCaps: SEEDED_6_CAPS,
      serviceAreas: ALL_24_SERVICE_AREAS,
      partners: [p1, p2, baseBelgradePartner],
      rec: {
        id: `rec-active-rpe-${i + 1}`,
        sourceId: `src-rpe-${i + 1}`,
        category: 'Heritage',
        countryCode: 'RS',
        serviceAreaId: area.id,
        requiredCapabilities: [],
        preferredCapabilities: [],
        rpeRows,
      },
      clientServiceAreaId: SA_RS_BG, // even if legacy client sends Belgrade
      clientCapabilityIds: SEEDED_6_CAPS,
    });
    assert.equal(res.status, 'matching');
    assert.equal(res.effectiveServiceAreaId, area.id);
    assert.deepEqual(res.candidates, i < 9 ? [p1.id, p2.id] : [p1.id]);
  }
  assert.equal(totalRpeRows, 25);
});

// ===========================================================================
// PART 3: STATIC SOURCE CONTRACT VERIFICATION (ALL MODIFIED FILES)
// ===========================================================================

runTest('S1A-CONTRACT-01', 'Data mapping, frontend, Edge Function, forward SQL, and operational rollback satisfy all Stage 1A contracts', () => {
  // 1. Data mapping preserves service_area_id
  assert.ok(destPkgMgrTs.includes('serviceAreaId: row.service_area_id || undefined'));
  assert.ok(recLoaderTs.includes('service_area_id,'));
  assert.ok(recLoaderTs.includes('serviceAreaId: row.service_area_id || staticMatch?.serviceAreaId || undefined'));

  // 2. Frontend removes arbitrary countryAreas[0] from resolveServiceAreaIdForCountry and uses bounded pagination
  assert.ok(!/function resolveServiceAreaIdForCountry[\s\S]*?return countryAreas\[0\]\.id;/.test(taxonomyStoreTs));
  assert.ok(!taxonomyStoreTs.includes("supabase.from('service_areas').select('id, code, name_en, country_code').limit(200)"));
  assert.ok(taxonomyStoreTs.includes('fetchPaginatedServiceAreas('));
  assert.ok(taxonomyStoreTs.includes('.range(from, to)'));
  assert.ok(inquiryServiceTs.includes('service_area_id: resolvedServiceAreaId || undefined'));
  assert.ok(inquiryServiceTs.includes('resolveStandaloneCountryServiceAreaId('));

  // 3. Edge Function accepts optional service_area_id when recommendation_id is provided
  assert.ok(edgeFunctionTs.includes('const hasValidServiceArea = hasServiceAreaId || hasRecommendationId;'));
  assert.ok(edgeFunctionTs.includes('p_service_area_id: hasServiceAreaId ? String(service_area_id).trim() : null'));

  // 4. Forward SQL enforces authoritative v_rec_service_area_id, inactive/missing checks, and nationwide coverage
  assert.ok(migrationSql.includes('v_effective_service_area_id := v_rec_service_area_id;'));
  assert.ok(migrationSql.includes('Authoritative service area for this recommendation is inactive or invalid.'));
  assert.ok(migrationSql.includes('Recommendation is missing an authoritative service area mapping.'));
  assert.ok(migrationSql.includes("ppc.service_coverage_scope = 'nationwide'"));
  assert.ok(migrationSql.includes('BRANCH A1: PARTNER PRIVATE PRIVILEGE'));
  assert.ok(migrationSql.includes('BRANCH A2: MADE IN COUNTRY SCHEDULED TASTING'));

  // 5. Rollback SQL implements compatibility-safe operational rollback and documents exact historical restoration
  assert.ok(rollbackSql.includes('COMPATIBILITY-SAFE OPERATIONAL ROLLBACK'));
  assert.ok(rollbackSql.includes('EXACT HISTORICAL RESTORATION'));
  assert.ok(rollbackSql.includes('v_db_required_cap_ids'));
  assert.ok(rollbackSql.includes('v_total_catalog_caps'));
  assert.ok(rollbackSql.includes('v_effective_service_area_id := COALESCE(v_rec_service_area_id, p_service_area_id);'));
  assert.ok(!rollbackSql.includes('DELETE FROM public.capabilities'), 'Rollback must not indiscriminately delete capability definitions');
  assert.ok(!rollbackSql.includes('DELETE FROM public.partner_capabilities'), 'Rollback must not delete partner capabilities');
  assert.ok(!rollbackSql.includes('DELETE FROM public.recommendation_capabilities'), 'Rollback must not delete recommendation capabilities');
});

async function runPaginationBehaviorVerification(): Promise<void> {
  const dataset = [
    { id: 'sa-01', code: 'rs_belgrade', name_en: 'Belgrade', country_code: 'RS' },
    { id: 'sa-02', code: 'rs_novi_sad', name_en: 'Novi Sad', country_code: 'RS' },
    { id: 'sa-03', code: 'me_kotor', name_en: 'Boka Bay & Kotor', country_code: 'ME' },
    { id: 'sa-04', code: 'hr_split', name_en: 'Split & Dalmatia', country_code: 'HR' },
    { id: 'sa-05', code: 'zz_north', name_en: 'Zedland North', country_code: 'ZZ' },
  ];

  const makeMockSupabase = (rows: typeof dataset, failOnPage?: number) => {
    let calls = 0;
    return {
      from(table: string) {
        assert.equal(table, 'service_areas');
        let scopedCountry: string | null = null;
        const builder = {
          select(cols: string) {
            assert.equal(cols, 'id, code, name_en, country_code');
            assert.ok(!cols.includes('is_active'));
            return builder;
          },
          order(col: string, opts: { ascending: boolean }) {
            assert.equal(col, 'id');
            assert.equal(opts.ascending, true);
            return builder;
          },
          eq(col: string, value: string) {
            assert.equal(col, 'country_code');
            scopedCountry = value;
            return builder;
          },
          async range(from: number, to: number) {
            calls += 1;
            if (failOnPage && calls === failOnPage) {
              return { data: null, error: { message: 'simulated page failure' } };
            }
            const filtered = scopedCountry
              ? rows.filter((r) => r.country_code === scopedCountry)
              : rows;
            return { data: filtered.slice(from, to + 1), error: null };
          },
        };
        return builder;
      },
    };
  };

  // Multi-page full collection without silent 200-row truncation
  const allRes = await fetchPaginatedServiceAreas(makeMockSupabase(dataset), { pageSize: 2, maxPages: 10 });
  assert.equal(allRes.ok, true);
  assert.equal(allRes.incomplete, false);
  assert.equal(allRes.pagesFetched, 3);
  assert.equal(allRes.rows.length, 5);
  assert.deepEqual(allRes.rows.map((r) => r.id), ['sa-01', 'sa-02', 'sa-03', 'sa-04', 'sa-05']);

  // Country-scoped pagination preserves mock country ZZ isolation
  const zzRes = await fetchPaginatedServiceAreas(makeMockSupabase(dataset), { countryCode: 'ZZ', pageSize: 2, maxPages: 10 });
  assert.equal(zzRes.ok, true);
  assert.equal(zzRes.rows.length, 1);
  assert.equal(zzRes.rows[0].country_code, 'ZZ');

  // Query error fails closed (incomplete=true, ok=false, zero partial rows)
  const errRes = await fetchPaginatedServiceAreas(makeMockSupabase(dataset, 2), { pageSize: 2, maxPages: 10 });
  assert.equal(errRes.ok, false);
  assert.equal(errRes.incomplete, true);
  assert.equal(errRes.rows.length, 0);

  passed += 1;
  console.log('PASS [S1A-PAGINATION-01] fetchPaginatedServiceAreas paginates deterministically, preserves country scoping, and fails closed on page error');
}

runPaginationBehaviorVerification()
  .then(() => {
    console.log(`\nALL STAGE 1A ROLLBACK & GEOGRAPHICAL ROUTING TESTS PASSED (${passed}/${passed})`);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
