/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Serbia Geographical Service Area Backfill, Controlled Exceptions,
 * Inactive-Partner Lifecycle Exclusion, and Duplicate Eligibility Verification Suite.
 *
 * NOTE: Pure repository/unit/contract/simulation verification. Live PostgreSQL
 * execution remains pending Gate 5 deployment authorization.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia/index';

const ROOT = process.cwd();
const readRepoFile = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const backfillSql = readRepoFile('supabase/migrations/20261214050000_serbia_geographical_service_area_backfill.sql');
const backfillRollbackSql = readRepoFile('supabase/migrations/rollbacks/20261214050000_serbia_geographical_service_area_backfill_rollback.sql');
const stage1ASql = readRepoFile('supabase/migrations/20261214060000_stage1_specialist_routing_hardening.sql');
const stage1ARollbackSql = readRepoFile('supabase/migrations/rollbacks/20261214060000_stage1_specialist_routing_hardening_rollback.sql');
const stage1BSql = readRepoFile('supabase/migrations/20261214070000_stage1b_language_matching.sql');
const stage1BRollbackSql = readRepoFile('supabase/migrations/rollbacks/20261214070000_stage1b_language_matching_rollback.sql');
const studioCoverageTsx = readRepoFile('src/components/studio/StudioPartnerCoverage.tsx');

const SA_BG = '43ce68cc-5f50-42ba-b3ed-0116adf47b98';
const SA_NS = 'a1000000-0000-0000-0000-000000000002';
const SA_WEST = 'a1000000-0000-0000-0000-000000000003';
const SA_SUM = 'a1000000-0000-0000-0000-000000000004';
const SA_EAST = 'a1000000-0000-0000-0000-000000000005';
const SA_SOUTH = 'a1000000-0000-0000-0000-000000000006';

const SA_BY_CODE: Record<string, string> = {
  'sa-belgrade-001': SA_BG,
  'sa-novisad-002': SA_NS,
  'sa-west-003': SA_WEST,
  'sa-sumadija-004': SA_SUM,
  'sa-east-005': SA_EAST,
  'sa-south-006': SA_SOUTH,
};

let passed = 0;
function runTest(id: string, name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS [${id}] ${name}`);
}

// ---------------------------------------------------------------------------
// Parse Backfill SQL Manifests Directly From Migration File
// ---------------------------------------------------------------------------

interface MappedManifestEntry {
  sourceId: string;
  targetCode: string;
  expectedPrevCode: string | null;
}

interface ExceptionManifestEntry {
  sourceId: string;
  exceptionType: string;
}

function parseMappedManifest(sql: string): MappedManifestEntry[] {
  const start = sql.indexOf('WITH approved_rs_mapping');
  const end = sql.indexOf('UPDATE public.recommendations r\nSET\n  service_area_id = m.target_sa_id');
  assert.ok(start > 0 && end > start, 'Mapped manifest CTE must exist');
  const block = sql.slice(start, end);
  const regex = /\('([^']+)',\s*'([^']+)',\s*'([^']+)'::uuid,\s*(NULL::uuid|'[^']+'::uuid)\)/g;
  const rows: MappedManifestEntry[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(block)) !== null) {
    const prevRaw = match[4];
    const prevUuid = prevRaw === 'NULL::uuid' ? null : prevRaw.slice(1, prevRaw.indexOf("'::uuid"));
    const prevCode = prevUuid
      ? Object.entries(SA_BY_CODE).find(([, uuid]) => uuid === prevUuid)?.[0] || prevUuid
      : null;
    rows.push({
      sourceId: match[1],
      targetCode: match[2],
      expectedPrevCode: prevCode,
    });
  }
  return rows;
}

function parseExceptionManifest(sql: string): ExceptionManifestEntry[] {
  const start = sql.indexOf('WITH controlled_exceptions');
  const end = sql.indexOf('UPDATE public.recommendations r\nSET metadata = COALESCE(r.metadata', start);
  assert.ok(start > 0 && end > start, 'Exception manifest CTE must exist');
  const block = sql.slice(start, end);
  const regex = /\('([^']+)',\s*jsonb_build_object\(\s*'type',\s*'([^']+)'/g;
  const rows: ExceptionManifestEntry[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(block)) !== null) {
    rows.push({
      sourceId: match[1],
      exceptionType: match[2],
    });
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Deterministic Mirror of Updated Stage 1A + Stage 1B Routing Logic
// ---------------------------------------------------------------------------

interface SimPartner {
  id: string;
  publicCode: string;
  countryCode: string;
  status: 'active' | 'paused' | 'suspended' | 'closed';
  isOpen: boolean;
  approvedServiceAreas: string[];
  nationwideApproved?: boolean;
  approvedLanguageCodes: string[];
  lastOfferedAtMs: number;
}

interface SimRpeRow {
  recommendationKey: string;
  partnerId: string;
  qualificationState: 'idemo_selected' | 'preliminary';
  routingState: 'active' | 'suspended' | 'inactive';
  priorityRank: number | null;
}

interface SimRec {
  id: string;
  sourceId: string;
  countryCode: string;
  serviceAreaId: string | null;
  exclusivePartnerId?: string | null;
  geoExceptionType?: 'multi_region_alternative' | 'multi_region_journey' | 'cross_border' | null;
  requiredItinerarySaCodes?: string[];
  rpeRows: SimRpeRow[];
}

function isPartnerActiveAndOpen(p: SimPartner | undefined): boolean {
  return Boolean(p && p.status === 'active' && p.isOpen);
}

function simulateRouting(params: {
  partners: SimPartner[];
  rec: SimRec;
  clientServiceAreaId: string | null;
  preferredLanguageCode: string;
}): {
  ok: boolean;
  error?: string;
  status?: 'matching' | 'needs_assistance';
  effectiveServiceAreaId?: string | null;
  routingReason?: string;
  candidates: string[];
  availableServiceLanguages: string[];
} {
  const { partners, rec, clientServiceAreaId, preferredLanguageCode } = params;
  const partnerById = new Map(partners.map((p) => [p.id, p]));
  const requiredItinerarySaIds = (rec.requiredItinerarySaCodes || [])
    .map((code) => SA_BY_CODE[code])
    .filter(Boolean);

  let effectiveServiceAreaId: string | null = null;
  let missingAuthSa = false;

  if (rec.serviceAreaId) {
    effectiveServiceAreaId = rec.serviceAreaId;
  } else if (rec.geoExceptionType === 'multi_region_alternative') {
    effectiveServiceAreaId = clientServiceAreaId;
  } else if (rec.geoExceptionType === 'multi_region_journey' || rec.geoExceptionType === 'cross_border') {
    effectiveServiceAreaId = null;
  } else {
    missingAuthSa = true;
    if (!clientServiceAreaId) {
      return {
        ok: false,
        error: 'Recommendation is missing an authoritative service area mapping.',
        candidates: [],
        availableServiceLanguages: [],
      };
    }
    effectiveServiceAreaId = clientServiceAreaId;
  }

  const matchingRpeRows = rec.rpeRows.filter(
    (r) => r.recommendationKey === rec.id || r.recommendationKey === rec.sourceId
  );

  // Deactivated partners (status <> 'active' or !isOpen) are excluded from explicit eligibility detection
  const hasActiveExplicit = matchingRpeRows.some((r) => {
    const p = partnerById.get(r.partnerId);
    return (
      isPartnerActiveAndOpen(p) &&
      r.qualificationState === 'idemo_selected' &&
      r.routingState === 'active'
    );
  });

  const hasRestrictedExplicit = matchingRpeRows.some((r) => {
    const p = partnerById.get(r.partnerId);
    return (
      isPartnerActiveAndOpen(p) &&
      r.qualificationState === 'idemo_selected' &&
      (r.routingState === 'active' || r.routingState === 'suspended')
    );
  });

  const passesGeoAndEligibility = (p: SimPartner): boolean => {
    if (!isPartnerActiveAndOpen(p)) return false;
    if (p.countryCode !== rec.countryCode) return false;

    const geoOk =
      (rec.geoExceptionType === 'cross_border' && hasActiveExplicit) ||
      Boolean(p.nationwideApproved) ||
      (requiredItinerarySaIds.length > 0 &&
        requiredItinerarySaIds.every((id) => p.approvedServiceAreas.includes(id))) ||
      (requiredItinerarySaIds.length === 0 &&
        effectiveServiceAreaId !== null &&
        p.approvedServiceAreas.includes(effectiveServiceAreaId));

    if (!geoOk) return false;

    if (hasRestrictedExplicit) {
      return matchingRpeRows.some(
        (r) =>
          r.partnerId === p.id &&
          r.qualificationState === 'idemo_selected' &&
          r.routingState === 'active'
      );
    }
    return rec.geoExceptionType !== 'cross_border';
  };

  let matched: SimPartner[] = [];
  if (rec.exclusivePartnerId) {
    matched = partners
      .filter(
        (p) =>
          p.id === rec.exclusivePartnerId &&
          isPartnerActiveAndOpen(p) &&
          p.approvedLanguageCodes.includes(preferredLanguageCode)
      )
      .slice(0, 1);
  } else if (rec.geoExceptionType === 'cross_border' && !hasActiveExplicit) {
    matched = [];
  } else if (missingAuthSa && !hasActiveExplicit) {
    matched = [];
  } else {
    matched = partners.filter(
      (p) => passesGeoAndEligibility(p) && p.approvedLanguageCodes.includes(preferredLanguageCode)
    );
    matched.sort((a, b) => {
      const rankOf = (pid: string) => {
        const ranks = matchingRpeRows
          .filter(
            (r) =>
              r.partnerId === pid &&
              r.qualificationState === 'idemo_selected' &&
              r.routingState === 'active' &&
              r.priorityRank !== null
          )
          .map((r) => r.priorityRank as number);
        return ranks.length > 0 ? Math.min(...ranks) : 100;
      };
      const rd = rankOf(a.id) - rankOf(b.id);
      if (rd !== 0) return rd;
      if (a.lastOfferedAtMs !== b.lastOfferedAtMs) return a.lastOfferedAtMs - b.lastOfferedAtMs;
      return a.id.localeCompare(b.id);
    });
  }

  let availableServiceLanguages: string[] = [];
  if (matched.length === 0 && !(rec.geoExceptionType === 'cross_border' && !hasActiveExplicit)) {
    availableServiceLanguages = Array.from(
      new Set(
        partners
          .filter((p) => (rec.exclusivePartnerId ? p.id === rec.exclusivePartnerId && isPartnerActiveAndOpen(p) : passesGeoAndEligibility(p)))
          .flatMap((p) => p.approvedLanguageCodes)
          .filter((c) => c !== 'en-test' && c !== preferredLanguageCode)
      )
    ).sort();
  }

  const routingReason =
    matched.length > 0
      ? 'matched'
      : rec.geoExceptionType === 'cross_border'
        ? 'cross_border_manual_review'
        : availableServiceLanguages.length > 0
          ? 'no_language_match'
          : rec.geoExceptionType === 'multi_region_alternative' || rec.geoExceptionType === 'multi_region_journey'
            ? 'multi_region_needs_assistance'
            : 'no_available_partners';

  return {
    ok: true,
    status: matched.length > 0 ? 'matching' : 'needs_assistance',
    effectiveServiceAreaId,
    routingReason,
    candidates: matched.map((p) => p.id),
    availableServiceLanguages,
  };
}

// ===========================================================================
// TESTS: MANIFEST & BACKFILL INTEGRITY (SB-01 .. SB-05)
// ===========================================================================

const mappedRows = parseMappedManifest(backfillSql);
const exceptionRows = parseExceptionManifest(backfillSql);

runTest('SB-01', 'Backfill SQL contains exact 185 mapped rows + 7 controlled exceptions = 192 unique RS recommendations', () => {
  assert.equal(mappedRows.length, 185);
  assert.equal(exceptionRows.length, 7);

  const mappedIds = new Set(mappedRows.map((r) => r.sourceId));
  const exceptionIds = new Set(exceptionRows.map((r) => r.sourceId));
  assert.equal(mappedIds.size, 185, 'Zero duplicate mapped source_ids');
  assert.equal(exceptionIds.size, 7, 'Zero duplicate exception source_ids');

  for (const exId of exceptionIds) {
    assert.ok(!mappedIds.has(exId), `Exception ${exId} must not overlap mapped rows`);
  }

  const expected192 = new Set<string>(
    INITIAL_RECOMMENDATIONS.map((r) => String(r.id)).filter(
      (id) => !id.startsWith('med-clinic-') && id !== 'rec-draft-zestival-uzice'
    )
  );
  expected192.add('G-09');
  assert.equal(expected192.size, 192);

  const actual192 = new Set<string>([...mappedIds, ...exceptionIds]);
  assert.equal(actual192.size, 192);
  for (const id of expected192) {
    assert.ok(actual192.has(id), `Missing published RS recommendation ${id}`);
  }
});

runTest('SB-02', 'Final distribution across 6 canonical Serbian service areas matches exact approved counts (40/32/36/18/30/29)', () => {
  const counts: Record<string, number> = {};
  for (const row of mappedRows) {
    assert.ok(SA_BY_CODE[row.targetCode], `Unknown service area code ${row.targetCode}`);
    counts[row.targetCode] = (counts[row.targetCode] || 0) + 1;
  }
  assert.deepEqual(counts, {
    'sa-belgrade-001': 40,
    'sa-novisad-002': 32,
    'sa-west-003': 36,
    'sa-sumadija-004': 18,
    'sa-east-005': 30,
    'sa-south-006': 29,
  });
});

runTest('SB-03', 'All Creator refinements are accurately encoded (Rec 5, Rec 26, Rec 74, Rec 91, and all 7 controlled exceptions)', () => {
  const byId = new Map(mappedRows.map((r) => [r.sourceId, r]));
  const exById = new Map(exceptionRows.map((r) => [r.sourceId, r]));

  // Rec 5: Zasavica reassigned sa-belgrade-001 -> sa-novisad-002 with exact expected_prev
  assert.deepEqual(byId.get('5'), {
    sourceId: '5',
    targetCode: 'sa-novisad-002',
    expectedPrevCode: 'sa-belgrade-001',
  });
  // Exactly 184 rows expect NULL previous service_area_id and 1 row expects sa-belgrade-001
  assert.equal(mappedRows.filter((r) => r.expectedPrevCode === null).length, 184);
  assert.equal(mappedRows.filter((r) => r.expectedPrevCode !== null).length, 1);

  // Rec 26: Stara Planina -> sa-south-006
  assert.equal(byId.get('26')?.targetCode, 'sa-south-006');
  // Rec 74: Pancevo Silk Thread Craft -> sa-novisad-002
  assert.equal(byId.get('74')?.targetCode, 'sa-novisad-002');
  // Rec 91: Belgrade primary base + full itinerary metadata
  assert.equal(byId.get('91')?.targetCode, 'sa-belgrade-001');
  assert.ok(backfillSql.includes("jsonb_build_array('sa-belgrade-001', 'sa-west-003')"));

  // All 7 controlled exceptions
  for (const id of ['43', '53', '63', '93']) {
    assert.equal(exById.get(id)?.exceptionType, 'multi_region_alternative');
  }
  assert.equal(exById.get('94')?.exceptionType, 'multi_region_journey');
  assert.ok(backfillSql.includes("jsonb_build_array('sa-sumadija-004', 'sa-east-005')"));
  assert.equal(exById.get('77')?.exceptionType, 'cross_border');
  assert.equal(exById.get('85')?.exceptionType, 'cross_border');
});

runTest('SB-04', 'Forward backfill migration enforces safety preconditions using active partner lifecycle (no hardcoded mock lists) and non-overwrite protection', () => {
  assert.ok(backfillSql.includes('BEGIN;') && backfillSql.includes('COMMIT;'));
  assert.ok(backfillSql.includes("p.status::text = 'active'"));
  assert.ok(backfillSql.includes('COALESCE(p.is_open_for_inquiries, FALSE) = TRUE'));
  assert.ok(!backfillSql.includes("'UNO1'") && !backfillSql.includes("'UNO2'"), 'Backfill SQL must not hardcode mock partner codes');
  assert.ok(backfillSql.includes('PRECONDITION FAILED: Rec 5 reassignment to sa-novisad-002'));
  assert.ok(backfillSql.includes('PRECONDITION FAILED: Rec 26 assignment to sa-south-006'));
  assert.ok(backfillSql.includes('r.service_area_id IS NULL'));
  assert.ok(backfillSql.includes('m.expected_prev_sa_id IS NOT NULL AND r.service_area_id = m.expected_prev_sa_id'));
  assert.ok(backfillSql.includes("'geo_backfill_20261214050000'"));
  assert.ok(!backfillSql.includes('DELETE FROM public.partners'));
  assert.ok(!backfillSql.includes('DELETE FROM public.recommendation_partner_eligibility'));
});

runTest('SB-05', 'Backfill rollback SQL restores Rec 5 to sa-belgrade-001, reverts 184 rows to NULL, and skips subsequent manual edits', () => {
  assert.ok(backfillRollbackSql.includes('BEGIN;') && backfillRollbackSql.includes('COMMIT;'));
  assert.ok(backfillRollbackSql.includes("r.metadata ? 'geo_backfill_20261214050000'"));
  assert.ok(backfillRollbackSql.includes("r.metadata->'geo_backfill_20261214050000'->>'previous_service_area_id'"));
  assert.ok(backfillRollbackSql.includes("r.service_area_id IS NOT DISTINCT FROM"));
  assert.ok(backfillRollbackSql.includes("r.metadata->'geo_backfill_20261214050000'->>'applied_service_area_id'"));
  assert.ok(backfillRollbackSql.includes("- 'geo_backfill_20261214050000'"));
  assert.ok(backfillRollbackSql.includes("- 'geographical_routing_exception'"));
  assert.ok(backfillRollbackSql.includes("- 'itinerary_required_service_area_codes'"));
  assert.ok(backfillRollbackSql.includes("'preserved_subsequent_editorial_edits', TRUE"));
  assert.ok(!backfillRollbackSql.includes('DELETE FROM public.recommendations'));
});

// ===========================================================================
// TESTS: CONTROLLED EXCEPTIONS & ITINERARY COVERAGE (SB-06 .. SB-10)
// ===========================================================================

const samplePartners: SimPartner[] = [
  {
    id: 'p-bg-only',
    publicCode: 'BG1',
    countryCode: 'RS',
    status: 'active',
    isOpen: true,
    approvedServiceAreas: [SA_BG],
    approvedLanguageCodes: ['en', 'sr'],
    lastOfferedAtMs: 1000,
  },
  {
    id: 'p-west-only',
    publicCode: 'W1',
    countryCode: 'RS',
    status: 'active',
    isOpen: true,
    approvedServiceAreas: [SA_WEST],
    approvedLanguageCodes: ['en', 'de'],
    lastOfferedAtMs: 1100,
  },
  {
    id: 'p-bg-and-west',
    publicCode: 'BGW1',
    countryCode: 'RS',
    status: 'active',
    isOpen: true,
    approvedServiceAreas: [SA_BG, SA_WEST],
    approvedLanguageCodes: ['en'],
    lastOfferedAtMs: 1200,
  },
  {
    id: 'p-sum-and-east',
    publicCode: 'SE1',
    countryCode: 'RS',
    status: 'active',
    isOpen: true,
    approvedServiceAreas: [SA_SUM, SA_EAST],
    approvedLanguageCodes: ['en'],
    lastOfferedAtMs: 1300,
  },
  {
    id: 'p-nationwide',
    publicCode: 'NW1',
    countryCode: 'RS',
    status: 'active',
    isOpen: true,
    approvedServiceAreas: [],
    nationwideApproved: true,
    approvedLanguageCodes: ['en', 'sr'],
    lastOfferedAtMs: 1400,
  },
];

runTest('SB-06', 'Rec 91 (Belgrade clinics + Tara recovery) requires full itinerary coverage (sa-belgrade-001 + sa-west-003 or nationwide)', () => {
  const rec91: SimRec = {
    id: 'rec-91-uuid',
    sourceId: '91',
    countryCode: 'RS',
    serviceAreaId: SA_BG,
    requiredItinerarySaCodes: ['sa-belgrade-001', 'sa-west-003'],
    rpeRows: [],
  };
  const res = simulateRouting({
    partners: samplePartners,
    rec: rec91,
    clientServiceAreaId: SA_BG,
    preferredLanguageCode: 'en',
  });
  assert.equal(res.status, 'matching');
  assert.equal(res.effectiveServiceAreaId, SA_BG);
  assert.deepEqual(res.candidates, ['p-bg-and-west', 'p-nationwide']);
  assert.ok(!res.candidates.includes('p-bg-only'), 'Belgrade-only partner cannot fulfill Tara recovery leg');
  assert.ok(!res.candidates.includes('p-west-only'), 'West-only partner cannot fulfill Belgrade clinic leg');
});

runTest('SB-07', 'Multi-region alternative recs (43, 53, 63, 93) resolve selected destination when provided, else nationwide or needs_assistance', () => {
  const rec43: SimRec = {
    id: 'rec-43-uuid',
    sourceId: '43',
    countryCode: 'RS',
    serviceAreaId: null,
    geoExceptionType: 'multi_region_alternative',
    rpeRows: [],
  };

  // With explicit visitor destination (Western Serbia)
  const withDest = simulateRouting({
    partners: samplePartners,
    rec: rec43,
    clientServiceAreaId: SA_WEST,
    preferredLanguageCode: 'en',
  });
  assert.equal(withDest.status, 'matching');
  assert.equal(withDest.effectiveServiceAreaId, SA_WEST);
  assert.deepEqual(withDest.candidates, ['p-west-only', 'p-bg-and-west', 'p-nationwide']);

  // Without visitor destination -> matches nationwide only (never invents Belgrade!)
  const noDest = simulateRouting({
    partners: samplePartners,
    rec: rec43,
    clientServiceAreaId: null,
    preferredLanguageCode: 'en',
  });
  assert.equal(noDest.status, 'matching');
  assert.equal(noDest.effectiveServiceAreaId, null);
  assert.deepEqual(noDest.candidates, ['p-nationwide']);

  // Without visitor destination and no nationwide partner -> clean needs_assistance
  const noNationwide = simulateRouting({
    partners: samplePartners.filter((p) => !p.nationwideApproved),
    rec: rec43,
    clientServiceAreaId: null,
    preferredLanguageCode: 'en',
  });
  assert.equal(noNationwide.status, 'needs_assistance');
  assert.equal(noNationwide.routingReason, 'multi_region_needs_assistance');
});

runTest('SB-08', 'Multi-region journey Rec 94 requires BOTH sa-sumadija-004 + sa-east-005 (or nationwide) and ignores arbitrary single client region', () => {
  const rec94: SimRec = {
    id: 'rec-94-uuid',
    sourceId: '94',
    countryCode: 'RS',
    serviceAreaId: null,
    geoExceptionType: 'multi_region_journey',
    requiredItinerarySaCodes: ['sa-sumadija-004', 'sa-east-005'],
    rpeRows: [],
  };
  const res = simulateRouting({
    partners: samplePartners,
    rec: rec94,
    clientServiceAreaId: SA_BG, // must be ignored
    preferredLanguageCode: 'en',
  });
  assert.equal(res.status, 'matching');
  assert.equal(res.effectiveServiceAreaId, null);
  assert.deepEqual(res.candidates, ['p-sum-and-east', 'p-nationwide']);
});

runTest('SB-09', 'Cross-border exceptions (Recs 77, 85) are strictly excluded from automatic domestic routing unless explicit verified eligibility exists', () => {
  const rec77: SimRec = {
    id: 'rec-77-uuid',
    sourceId: '77',
    countryCode: 'RS',
    serviceAreaId: null,
    geoExceptionType: 'cross_border',
    rpeRows: [],
  };
  const noElig = simulateRouting({
    partners: samplePartners,
    rec: rec77,
    clientServiceAreaId: SA_BG,
    preferredLanguageCode: 'en',
  });
  assert.equal(noElig.status, 'needs_assistance');
  assert.equal(noElig.routingReason, 'cross_border_manual_review');
  assert.deepEqual(noElig.candidates, []);
  assert.deepEqual(noElig.availableServiceLanguages, []);

  // With explicit verified commercial arrangement -> routed ONLY to that verified partner
  const withElig = simulateRouting({
    partners: samplePartners,
    rec: {
      ...rec77,
      rpeRows: [
        {
          recommendationKey: 'rec-77-uuid',
          partnerId: 'p-bg-only',
          qualificationState: 'idemo_selected',
          routingState: 'active',
          priorityRank: 1,
        },
      ],
    },
    clientServiceAreaId: null,
    preferredLanguageCode: 'en',
  });
  assert.equal(withElig.status, 'matching');
  assert.deepEqual(withElig.candidates, ['p-bg-only']);
});

runTest('SB-10', 'Unintentionally unmapped ordinary recommendation still fails closed with explicit mapping error', () => {
  const unmappedOrd: SimRec = {
    id: 'rec-unmapped-ord',
    sourceId: '999',
    countryCode: 'RS',
    serviceAreaId: null,
    geoExceptionType: null,
    rpeRows: [],
  };
  const res = simulateRouting({
    partners: samplePartners,
    rec: unmappedOrd,
    clientServiceAreaId: null,
    preferredLanguageCode: 'en',
  });
  assert.equal(res.ok, false);
  assert.equal(res.error, 'Recommendation is missing an authoritative service area mapping.');
});

// ===========================================================================
// TESTS: INACTIVE PARTNER LIFECYCLE EXCLUSION & DUPLICATE RPE (SB-11 .. SB-14)
// ===========================================================================

runTest('SB-11', 'Deactivated partners (e.g. UNO1/UNO2 suspended in Studio) are excluded from live routing, explicit RPE, exclusive ownership, and language discovery while active UNO3/IDEMO remain commercial', () => {
  const poolAfterDeactivation: SimPartner[] = [
    { id: 'p-uno1', publicCode: 'UNO1', countryCode: 'RS', status: 'suspended', isOpen: false, approvedServiceAreas: [SA_WEST], approvedLanguageCodes: ['en', 'de'], lastOfferedAtMs: 100 },
    { id: 'p-uno2', publicCode: 'UNO2', countryCode: 'RS', status: 'closed', isOpen: false, approvedServiceAreas: [SA_WEST], approvedLanguageCodes: ['en'], lastOfferedAtMs: 200 },
    { id: 'p-uno3', publicCode: 'UNO3', countryCode: 'RS', status: 'active', isOpen: true, approvedServiceAreas: [SA_WEST], approvedLanguageCodes: ['en'], lastOfferedAtMs: 300 },
    { id: 'p-idemo', publicCode: 'IDEMO', countryCode: 'RS', status: 'active', isOpen: true, approvedServiceAreas: [SA_WEST], approvedLanguageCodes: ['en', 'sr'], lastOfferedAtMs: 400 },
  ];

  // 1. Explicit RPE on Rec 1 (Uvac) with IDEMO, UNO1, UNO2 -> deactivated UNO1/UNO2 are excluded; ONLY active IDEMO matches
  const rec1Live = simulateRouting({
    partners: poolAfterDeactivation,
    rec: {
      id: 'rec-1-uuid',
      sourceId: '1',
      countryCode: 'RS',
      serviceAreaId: SA_WEST,
      rpeRows: [
        { recommendationKey: '1', partnerId: 'p-uno1', qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 1 },
        { recommendationKey: '1', partnerId: 'p-uno2', qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 2 },
        { recommendationKey: '1', partnerId: 'p-idemo', qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 3 },
      ],
    },
    clientServiceAreaId: SA_WEST,
    preferredLanguageCode: 'en',
  });
  assert.deepEqual(rec1Live.candidates, ['p-idemo']);

  // 2. If the ONLY explicit RPE row belongs to a deactivated partner, it MUST NOT lock the recommendation away from active regional partners
  const onlyDeactivatedRpe = simulateRouting({
    partners: poolAfterDeactivation,
    rec: {
      id: 'rec-only-deact',
      sourceId: '99',
      countryCode: 'RS',
      serviceAreaId: SA_WEST,
      rpeRows: [
        { recommendationKey: '99', partnerId: 'p-uno1', qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 1 },
      ],
    },
    clientServiceAreaId: SA_WEST,
    preferredLanguageCode: 'en',
  });
  assert.deepEqual(onlyDeactivatedRpe.candidates, ['p-uno3', 'p-idemo']);

  // 3. Conversely, an ACTIVE partner with per-rec rpe.routing_state = 'suspended' STILL enforces restricted eligibility (Stage 1 S1-11 preserved)
  const activePartnerRecSuspended = simulateRouting({
    partners: poolAfterDeactivation,
    rec: {
      id: 'rec-restr',
      sourceId: '98',
      countryCode: 'RS',
      serviceAreaId: SA_WEST,
      rpeRows: [
        { recommendationKey: '98', partnerId: 'p-idemo', qualificationState: 'idemo_selected', routingState: 'suspended', priorityRank: 1 },
      ],
    },
    clientServiceAreaId: SA_WEST,
    preferredLanguageCode: 'en',
  });
  assert.equal(activePartnerRecSuspended.status, 'needs_assistance');
  assert.deepEqual(activePartnerRecSuspended.candidates, []);

  // 4. General pool routing includes active UNO3 & IDEMO and excludes deactivated UNO1/UNO2
  const generalLive = simulateRouting({
    partners: poolAfterDeactivation,
    rec: {
      id: 'rec-gen-uuid',
      sourceId: '2',
      countryCode: 'RS',
      serviceAreaId: SA_WEST,
      rpeRows: [],
    },
    clientServiceAreaId: SA_WEST,
    preferredLanguageCode: 'en',
  });
  assert.deepEqual(generalLive.candidates, ['p-uno3', 'p-idemo']);

  // 5. Exclusive ownership held by a deactivated partner produces zero offers and zero leaked languages
  const deactivatedExclusive = simulateRouting({
    partners: poolAfterDeactivation,
    rec: {
      id: 'rec-excl',
      sourceId: '97',
      countryCode: 'RS',
      serviceAreaId: SA_WEST,
      exclusivePartnerId: 'p-uno1',
      rpeRows: [],
    },
    clientServiceAreaId: SA_WEST,
    preferredLanguageCode: 'fr',
  });
  assert.equal(deactivatedExclusive.status, 'needs_assistance');
  assert.deepEqual(deactivatedExclusive.candidates, []);
  assert.deepEqual(deactivatedExclusive.availableServiceLanguages, []);

  // 6. Language-mismatch alternative discovery MUST NOT advertise deactivated UNO1's German ('de')
  const langMismatch = simulateRouting({
    partners: poolAfterDeactivation,
    rec: {
      id: 'rec-gen-uuid',
      sourceId: '2',
      countryCode: 'RS',
      serviceAreaId: SA_WEST,
      rpeRows: [],
    },
    clientServiceAreaId: SA_WEST,
    preferredLanguageCode: 'fr',
  });
  assert.equal(langMismatch.routingReason, 'no_language_match');
  assert.deepEqual(langMismatch.availableServiceLanguages, ['en', 'sr']);
});

runTest('SB-12', 'Preserved partner records regain routing cleanly upon normal Studio reactivation (no controlled_test channel needed)', () => {
  const reactivatedPool: SimPartner[] = [
    { id: 'p-uno1', publicCode: 'UNO1', countryCode: 'RS', status: 'active', isOpen: true, approvedServiceAreas: [SA_WEST], approvedLanguageCodes: ['en'], lastOfferedAtMs: 100 },
    { id: 'p-idemo', publicCode: 'IDEMO', countryCode: 'RS', status: 'active', isOpen: true, approvedServiceAreas: [SA_WEST], approvedLanguageCodes: ['en'], lastOfferedAtMs: 200 },
  ];
  const res = simulateRouting({
    partners: reactivatedPool,
    rec: {
      id: 'rec-1-uuid',
      sourceId: '1',
      countryCode: 'RS',
      serviceAreaId: SA_WEST,
      rpeRows: [
        { recommendationKey: '1', partnerId: 'p-uno1', qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 1 },
        { recommendationKey: '1', partnerId: 'p-idemo', qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 2 },
      ],
    },
    clientServiceAreaId: SA_WEST,
    preferredLanguageCode: 'en',
  });
  assert.deepEqual(res.candidates, ['p-uno1', 'p-idemo']);
});

runTest('SB-13', 'Duplicate recommendation_partner_eligibility rows (UUID + source_id) yield single candidate with MIN(priority_rank)', () => {
  const partners: SimPartner[] = [
    { id: 'p-idemo', publicCode: 'IDEMO', countryCode: 'RS', status: 'active', isOpen: true, approvedServiceAreas: [SA_WEST], approvedLanguageCodes: ['en'], lastOfferedAtMs: 500 },
    { id: 'p-other', publicCode: 'OTHER1', countryCode: 'RS', status: 'active', isOpen: true, approvedServiceAreas: [SA_WEST], approvedLanguageCodes: ['en'], lastOfferedAtMs: 100 },
  ];
  const res = simulateRouting({
    partners,
    rec: {
      id: 'rec-1-uuid',
      sourceId: '1',
      countryCode: 'RS',
      serviceAreaId: SA_WEST,
      rpeRows: [
        // Twin duplicate rows for IDEMO (both UUID and source_id '1')
        { recommendationKey: 'rec-1-uuid', partnerId: 'p-idemo', qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 1 },
        { recommendationKey: '1', partnerId: 'p-idemo', qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 4 },
        { recommendationKey: 'rec-1-uuid', partnerId: 'p-other', qualificationState: 'idemo_selected', routingState: 'active', priorityRank: 2 },
      ],
    },
    clientServiceAreaId: SA_WEST,
    preferredLanguageCode: 'en',
  });
  assert.deepEqual(res.candidates, ['p-idemo', 'p-other'], 'Each partner appears exactly once; MIN(priority_rank)=1 wins');
});

runTest('SB-14', 'Static SQL + Studio contracts confirm zero mock-specific infrastructure and lifecycle-based inactive exclusion across routing, readiness, and coverage', () => {
  const allSqlFiles = [
    ['20261214050000', backfillSql],
    ['20261214050000_rollback', backfillRollbackSql],
    ['20261214060000', stage1ASql],
    ['20261214060000_rollback', stage1ARollbackSql],
    ['20261214070000', stage1BSql],
    ['20261214070000_rollback', stage1BRollbackSql],
  ] as const;

  for (const [label, sql] of allSqlFiles) {
    assert.ok(!sql.includes('is_excluded_test_partner'), `${label} must not contain mock-specific is_excluded_test_partner helper`);
    assert.ok(!sql.includes('controlled_test'), `${label} must not contain special controlled_test routing channel`);
    assert.ok(!sql.includes("'UNO1'") && !sql.includes("'UNO2'") && !sql.includes("'UNO3'"), `${label} must not hardcode UNO1/UNO2/UNO3 SQL filters`);
  }

  // Nullable inquiries.service_area_id for controlled multi-region / cross-border exceptions
  assert.ok(stage1ASql.includes('ALTER TABLE public.inquiries'));
  assert.ok(stage1ASql.includes('ALTER COLUMN service_area_id DROP NOT NULL'));

  // Explicit RPE checks join partners and require active + open lifecycle state
  for (const sql of [stage1ASql, stage1ARollbackSql, stage1BSql, stage1BRollbackSql]) {
    assert.ok(sql.includes('JOIN public.partners p_check ON p_check.id::text = rpe_check.partner_id'));
    assert.ok(sql.includes("p_check.status = 'active'::public.partner_status"));
    assert.ok(sql.includes('p_check.is_open_for_inquiries = TRUE'));
  }

  // Stage 1B commercial readiness audit excludes inactive partners via lifecycle state
  assert.ok(stage1BSql.includes('CREATE OR REPLACE FUNCTION public.studio_audit_partner_language_readiness('));
  assert.ok(stage1BSql.includes("WHERE p.status = 'active'::public.partner_status\n      AND p.is_open_for_inquiries = TRUE"));

  // Active coverage RPC + StudioPartnerCoverage exclude inactive partners
  assert.ok(stage1ASql.includes("'partner_status', p.status::text"));
  assert.ok(stage1ASql.includes("'partner_is_open_for_inquiries', COALESCE(p.is_open_for_inquiries, FALSE)"));
  assert.ok(studioCoverageTsx.includes("r.partner_status && r.partner_status.toLowerCase() !== 'active'"));
  assert.ok(studioCoverageTsx.includes('r.partner_is_open_for_inquiries === false'));
  assert.ok(studioCoverageTsx.includes('const inactivePartnerIds = useMemo'));

  // Stage 1B rollback preserves Stage 1A multi-region exception logic
  assert.ok(stage1BRollbackSql.includes('v_geo_exception_type'));
  assert.ok(stage1BRollbackSql.includes('v_required_itinerary_sa_ids'));
});

console.log(`\nALL SERBIA GEO BACKFILL & CONTROLLED EXCEPTIONS TESTS PASSED (${passed}/${passed})`);
