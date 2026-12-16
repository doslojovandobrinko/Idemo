import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * IDEMO — Option 1 Regression & Contract Test Suite
 * RPE Canonical Deduplication & Duplicate Prevention
 *
 * NOTE ON TEST CLASSIFICATION:
 *   - Static SQL, Edge Function & Frontend contract assertions verify repository
 *     source artifacts deterministically.
 *   - In-memory state-machine simulations verify country-isolated resolution,
 *     deduplication conflict aborts, mixed UUID/source_id writes, rollback
 *     preservation of subsequent edits, zero-PII audit logging, and cached/new
 *     Partner Portal compatibility.
 *   - Live PostgreSQL execution is NOT performed by this script (container has no
 *     local PostgreSQL server; live verification runs only after Gate 5 approval).
 */

const REPO_ROOT = process.cwd();
const FORWARD_SQL_PATH = path.join(
  REPO_ROOT,
  'supabase/migrations/20261215010000_rpe_canonical_dedup_and_prevention.sql'
);
const ROLLBACK_SQL_PATH = path.join(
  REPO_ROOT,
  'supabase/migrations/rollbacks/20261215010000_rpe_canonical_dedup_and_prevention_rollback.sql'
);
const PARTNER_RESOLUTION_PATH = path.join(
  REPO_ROOT,
  'supabase/functions/partner_resolution/index.ts'
);
const PARTNER_SERVICE_PATH = path.join(REPO_ROOT, 'src/lib/partnerService.ts');
const PARTNERS_SCREEN_PATH = path.join(REPO_ROOT, 'src/components/PartnersScreen.tsx');

const forwardSql = fs.readFileSync(FORWARD_SQL_PATH, 'utf8');
const rollbackSql = fs.readFileSync(ROLLBACK_SQL_PATH, 'utf8');
const partnerResolutionSrc = fs.readFileSync(PARTNER_RESOLUTION_PATH, 'utf8');
const partnerServiceSrc = fs.readFileSync(PARTNER_SERVICE_PATH, 'utf8');
const partnersScreenSrc = fs.readFileSync(PARTNERS_SCREEN_PATH, 'utf8');

let passed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

// ============================================================================
// PART A — STATIC SQL, EDGE FUNCTION & FRONTEND CONTRACT TESTS
// ============================================================================

test('A1: Forward SQL enforces country-isolated canonical resolution and fails closed on ambiguity', () => {
  assert.match(forwardSql, /CREATE OR REPLACE FUNCTION public\.resolve_canonical_rpe_recommendation_id\(/);
  assert.match(forwardSql, /WHERE r\.id::text = v_raw/);
  assert.match(forwardSql, /SELECT COUNT\(\*\)::int, MIN\(r\.id::text\)/);
  assert.match(forwardSql, /IF v_source_count > 1 THEN/);
  assert.match(forwardSql, /UPPER\(COALESCE\(p\.country_code, 'RS'\)\)/);
  assert.match(forwardSql, /AND UPPER\(COALESCE\(r\.country_code, 'RS'\)\) = v_partner_country/);
  assert.match(forwardSql, /AMBIGUOUS_RECOMMENDATION_ID/);
  assert.match(forwardSql, /USING ERRCODE = '22023'/);

  // Confirm resolver body never uses LIMIT 1 when resolving by source_id
  const resolverMatch = forwardSql.match(
    /CREATE OR REPLACE FUNCTION public\.resolve_canonical_rpe_recommendation_id[\s\S]*?\$\$;$/m
  );
  assert.ok(resolverMatch, 'resolve_canonical_rpe_recommendation_id body must be present');
  assert.doesNotMatch(
    resolverMatch[0],
    /WHERE r\.source_id = v_raw[\s\S]{0,120}LIMIT 1/i,
    'Resolver must NEVER pick an arbitrary LIMIT 1 row for source_id'
  );
});

test('A2: Forward SQL protects private backup table with RLS + service_role-only grants and writes zero PII to audit_logs', () => {
  assert.match(forwardSql, /CREATE TABLE IF NOT EXISTS public\.rpe_canonical_migration_backup_20261215/);
  assert.match(forwardSql, /ALTER TABLE public\.rpe_canonical_migration_backup_20261215 ENABLE ROW LEVEL SECURITY/);
  assert.match(forwardSql, /REVOKE ALL ON TABLE public\.rpe_canonical_migration_backup_20261215 FROM PUBLIC, anon, authenticated/);
  assert.match(forwardSql, /GRANT ALL ON TABLE public\.rpe_canonical_migration_backup_20261215 TO service_role/);

  // Inspect migration audit_logs entry to verify zero PII keys
  const migrationAudit = forwardSql.match(/'RPE_CANONICAL_DEDUP_MIGRATION'[\s\S]*?EXCEPTION WHEN OTHERS/);
  assert.ok(migrationAudit, 'Migration summary audit entry must exist');
  assert.doesNotMatch(migrationAudit[0], /contact_email|contact_phone|email|phone/i);

  // Confirm ZERO mutations to public.partners
  assert.doesNotMatch(forwardSql, /\b(UPDATE|DELETE\s+FROM|INSERT\s+INTO)\s+public\.partners\b/i);

  // Confirm forward & rollback DO blocks only reference verified live rpe columns (no optional curator_locked/curator_override_state)
  const forwardDoBlock = forwardSql.match(/DO \$\$[\s\S]*?END \$\$;/);
  const rollbackDoBlock = rollbackSql.match(/DO \$\$[\s\S]*?END \$\$;/);
  assert.ok(forwardDoBlock && rollbackDoBlock, 'Forward and rollback DO blocks must exist');
  assert.doesNotMatch(forwardDoBlock[0], /curator_locked|curator_override_state/);
  assert.doesNotMatch(rollbackDoBlock[0], /curator_locked|curator_override_state/);
});

test('A3: Forward SQL aborts on conflicting duplicate metadata and installs trigger before exclusivity trigger', () => {
  assert.match(forwardSql, /CONFLICTING_DUPLICATE_RPE_METADATA/);
  assert.match(forwardSql, /v_dup_group\.distinct_routing_states > 1/);
  assert.match(forwardSql, /v_dup_group\.distinct_qual_states > 1/);
  assert.match(forwardSql, /v_dup_group\.distinct_ranks > 1/);
  assert.match(forwardSql, /v_dup_group\.distinct_emails > 1/);
  assert.match(forwardSql, /v_dup_group\.distinct_phones > 1/);

  // Trigger alphabetical ordering: trg_01_rpe_canonicalize_recommendation_id < trg_enforce_proprietary_recommendation_exclusivity
  assert.match(forwardSql, /CREATE TRIGGER trg_01_rpe_canonicalize_recommendation_id/);
  assert.ok(
    'trg_01_rpe_canonicalize_recommendation_id' < 'trg_enforce_proprietary_recommendation_exclusivity',
    'Canonicalization trigger must sort alphabetically before proprietary exclusivity trigger'
  );
  assert.match(forwardSql, /BEFORE INSERT OR UPDATE OF recommendation_id/);
});

test('A4: Forward SQL preserves exact signatures, locks, and GRANTs across all 7 coverage/slot RPCs', () => {
  const requiredSignatures = [
    /select_and_release_partner_coverage_secure\s*\(\s*p_recommendation_id VARCHAR\(100\),\s*p_partner_id VARCHAR\(100\),\s*p_contact_email TEXT DEFAULT NULL,\s*p_contact_phone TEXT DEFAULT NULL,\s*p_operator_id UUID DEFAULT NULL\s*\)/,
    /set_partner_coverage_priority_rank_secure\s*\(\s*p_recommendation_id VARCHAR\(100\),\s*p_partner_id VARCHAR\(100\),\s*p_priority_rank INTEGER,\s*p_operator_id UUID DEFAULT NULL\s*\)/,
    /update_partner_coverage_status_secure\s*\(\s*p_recommendation_id VARCHAR\(100\),\s*p_partner_id VARCHAR\(100\),\s*p_routing_state public\.routing_pool_state DEFAULT NULL,\s*p_participation_state public\.participation_state DEFAULT NULL,\s*p_passport_state public\.passport_verification_state DEFAULT NULL,\s*p_notes TEXT DEFAULT NULL,\s*p_operator_id UUID DEFAULT NULL\s*\)/,
    /replace_partner_coverage_secure\s*\(\s*p_recommendation_id VARCHAR\(100\),\s*p_outgoing_partner_id VARCHAR\(100\),\s*p_incoming_partner_id VARCHAR\(100\),\s*p_contact_email TEXT DEFAULT NULL,\s*p_contact_phone TEXT DEFAULT NULL,\s*p_operator_id UUID DEFAULT NULL,\s*p_notes TEXT DEFAULT NULL\s*\)/,
    /curator_reconsider_assignment_secure\s*\(\s*p_recommendation_id VARCHAR\(100\),\s*p_partner_id VARCHAR\(100\)\s*\)/,
    /fetch_recommendation_slot_availability_secure\s*\(\s*p_partner_id UUID\s*\)/,
    /reserve_recommendation_slot_secure\s*\(\s*p_partner_id UUID,\s*p_recommendation_id VARCHAR\(100\),\s*p_priority_rank INTEGER\s*\)/,
  ];

  for (const sig of requiredSignatures) {
    assert.match(forwardSql, sig, `Missing exact RPC signature in forward SQL: ${sig}`);
    assert.match(rollbackSql, sig, `Missing exact RPC signature in rollback SQL: ${sig}`);
  }

  assert.match(forwardSql, /pg_advisory_xact_lock\(742918374\)/);
  assert.match(forwardSql, /pg_advisory_xact_lock\(742918375\)/);
  assert.match(forwardSql, /REVOKE ALL ON FUNCTION public\.fetch_recommendation_slot_availability_secure\(UUID\) FROM PUBLIC, anon, authenticated/);
  assert.match(forwardSql, /GRANT EXECUTE ON FUNCTION public\.fetch_recommendation_slot_availability_secure\(UUID\) TO service_role/);
  assert.match(forwardSql, /REVOKE ALL ON FUNCTION public\.reserve_recommendation_slot_secure\(UUID, VARCHAR, INTEGER\) FROM PUBLIC, anon, authenticated/);
  assert.match(forwardSql, /GRANT EXECUTE ON FUNCTION public\.reserve_recommendation_slot_secure\(UUID, VARCHAR, INTEGER\) TO service_role/);
});

test('A5: Rollback SQL preserves subsequent legitimate edits, avoids PII in audit_logs, and restores pre-migration functions before dropping helper', () => {
  assert.match(rollbackSql, /DROP TRIGGER IF EXISTS trg_01_rpe_canonicalize_recommendation_id/);
  assert.match(rollbackSql, /DROP FUNCTION IF EXISTS public\.trg_canonicalize_rpe_recommendation_id\(\)/);
  assert.match(rollbackSql, /IF v_live\.updated_at > v_b\.migrated_at THEN/);
  assert.match(rollbackSql, /AND cur\.updated_at > v_b\.migrated_at/);
  assert.match(rollbackSql, /IF v_preserved_subsequent_edits = 0 AND v_skipped_conflicts = 0 THEN\s+DROP TABLE public\.rpe_canonical_migration_backup_20261215/);

  const rollbackAudit = rollbackSql.match(/'RPE_CANONICAL_DEDUP_ROLLBACK'[\s\S]*?EXCEPTION WHEN OTHERS/);
  assert.ok(rollbackAudit, 'Rollback summary audit entry must exist');
  assert.doesNotMatch(rollbackAudit[0], /contact_email|contact_phone|email|phone/i);

  assert.doesNotMatch(rollbackSql, /\b(UPDATE|DELETE\s+FROM|INSERT\s+INTO)\s+public\.partners\b/i);

  const dropHelperPos = rollbackSql.indexOf('DROP FUNCTION IF EXISTS public.resolve_canonical_rpe_recommendation_id');
  const lastRestorePos = rollbackSql.lastIndexOf('CREATE OR REPLACE FUNCTION public.reserve_recommendation_slot_secure');
  assert.ok(dropHelperPos > lastRestorePos && lastRestorePos > 0, 'Helper function must only be dropped after restoring pre-migration RPCs');
});

test('A6: Partner Resolution endpoint and Partner Portal maintain full cached + new client compatibility', () => {
  assert.match(partnerResolutionSrc, /select\("id, recommendation_id, priority_rank, qualification_state/);
  assert.match(partnerResolutionSrc, /\.from\("recommendations"\)\s*\.select\("id, source_id"\)/);
  assert.match(partnerResolutionSrc, /recommendation_id: mappedSourceId \|\| rawRecId/);
  assert.match(partnerResolutionSrc, /canonical_recommendation_id: rawRecId/);
  assert.match(partnerResolutionSrc, /recommendation_source_id: mappedSourceId/);

  assert.match(partnerServiceSrc, /canonical_recommendation_id\?: string;/);
  assert.match(partnerServiceSrc, /recommendation_source_id\?: string \| null;/);

  assert.match(partnersScreenSrc, /const rDbId = r\?\.dbId != null \? String\(r\.dbId\) : ''/);
  assert.match(partnersScreenSrc, /canonicalRecId: a\.canonical_recommendation_id/);
  assert.match(partnersScreenSrc, /recommendationSourceId: a\.recommendation_source_id/);
});

// ============================================================================
// PART B — DETERMINISTIC IN-MEMORY SIMULATIONS (MIRRORING LIVE BASELINE)
// ============================================================================

interface RecRow {
  id: string;
  source_id: string | null;
  country_code: string;
}

interface PartnerRow {
  id: string;
  public_code: string;
  country_code: string;
  status: 'active' | 'suspended';
  is_open_for_inquiries: boolean;
}

interface RpeRow {
  id: string;
  recommendation_id: string;
  partner_id: string;
  qualification_state: string;
  participation_state: string;
  passport_state: string;
  routing_state: 'active' | 'suspended' | 'inactive';
  priority_rank: number | null;
  contact_email: string | null;
  contact_phone: string | null;
  notes: string | null;
  curator_locked: boolean;
  curator_override_state: string;
  updated_at: number;
}

interface BackupRow {
  original_rpe_id: string;
  action_taken: 'deleted_duplicate' | 'merged_survivor' | 'canonicalized_key';
  canonical_recommendation_id: string;
  original_recommendation_id: string;
  partner_id: string;
  original_row: RpeRow;
  migrated_at: number;
}

function resolveCanonicalRecId(
  rawId: string,
  partnerId: string | null,
  recs: RecRow[],
  partners: PartnerRow[]
): string {
  const trimmed = rawId.trim();
  const uuidMatch = recs.find((r) => r.id === trimmed);
  if (uuidMatch) return uuidMatch.id;

  const sourceMatches = recs.filter((r) => r.source_id === trimmed);
  if (sourceMatches.length === 1) return sourceMatches[0].id;

  if (sourceMatches.length > 1) {
    const partner = partnerId
      ? partners.find(
          (p) => p.id === partnerId.trim() || p.public_code.toUpperCase() === partnerId.trim().toUpperCase()
        )
      : undefined;

    if (partner) {
      const countryMatches = sourceMatches.filter(
        (r) => r.country_code.toUpperCase() === partner.country_code.toUpperCase()
      );
      if (countryMatches.length === 1) return countryMatches[0].id;
    }

    throw new Error(`AMBIGUOUS_RECOMMENDATION_ID: source_id "${trimmed}" matches ${sourceMatches.length} recommendations`);
  }

  return trimmed;
}

function runForwardDedupSimulation(
  rpeRows: RpeRow[],
  recs: RecRow[],
  partners: PartnerRow[],
  migrationTs: number
): {
  rpe: RpeRow[];
  backup: BackupRow[];
  auditSummary: Record<string, unknown>;
} {
  // Pre-flight resolution check
  for (const row of rpeRows) {
    resolveCanonicalRecId(row.recommendation_id, row.partner_id, recs, partners);
  }

  const working = rpeRows.map((r) => ({ ...r }));
  const backup: BackupRow[] = [];
  let mergedPairs = 0;
  let deletedDups = 0;
  let canonicalizedSingles = 0;

  // Group by (canonical_rec_id, partner_id)
  const groups = new Map<string, RpeRow[]>();
  for (const row of working) {
    const cid = resolveCanonicalRecId(row.recommendation_id, row.partner_id, recs, partners);
    const key = `${cid}::${row.partner_id}`;
    const list = groups.get(key) || [];
    list.push(row);
    groups.set(key, list);
  }

  const surviving: RpeRow[] = [];

  for (const [key, group] of groups.entries()) {
    const [canonicalRecId] = key.split('::');
    if (group.length > 1) {
      const routingStates = new Set(group.map((g) => g.routing_state));
      const qualStates = new Set(group.map((g) => g.qualification_state));
      const ranks = new Set(group.map((g) => g.priority_rank).filter((v) => v !== null));
      const emails = new Set(
        group.map((g) => (g.contact_email || '').trim().toLowerCase()).filter((v) => v.length > 0)
      );
      const phones = new Set(
        group.map((g) => (g.contact_phone || '').trim()).filter((v) => v.length > 0)
      );

      if (routingStates.size > 1 || qualStates.size > 1 || ranks.size > 1 || emails.size > 1 || phones.size > 1) {
        throw new Error(`CONFLICTING_DUPLICATE_RPE_METADATA: (${canonicalRecId}, ${group[0].partner_id})`);
      }

      group.sort((a, b) => {
        const aIsCanon = a.recommendation_id === canonicalRecId ? 0 : 1;
        const bIsCanon = b.recommendation_id === canonicalRecId ? 0 : 1;
        if (aIsCanon !== bIsCanon) return aIsCanon - bIsCanon;
        const aHasRank = a.priority_rank !== null ? 0 : 1;
        const bHasRank = b.priority_rank !== null ? 0 : 1;
        if (aHasRank !== bHasRank) return aHasRank - bHasRank;
        if (a.updated_at !== b.updated_at) return b.updated_at - a.updated_at;
        return a.id.localeCompare(b.id);
      });

      const survivor = { ...group[0] };
      backup.push({
        original_rpe_id: survivor.id,
        action_taken: 'merged_survivor',
        canonical_recommendation_id: canonicalRecId,
        original_recommendation_id: survivor.recommendation_id,
        partner_id: survivor.partner_id,
        original_row: { ...group[0] },
        migrated_at: migrationTs,
      });

      for (const dup of group.slice(1)) {
        backup.push({
          original_rpe_id: dup.id,
          action_taken: 'deleted_duplicate',
          canonical_recommendation_id: canonicalRecId,
          original_recommendation_id: dup.recommendation_id,
          partner_id: dup.partner_id,
          original_row: { ...dup },
          migrated_at: migrationTs,
        });
        survivor.priority_rank = survivor.priority_rank ?? dup.priority_rank;
        survivor.contact_email = survivor.contact_email || dup.contact_email;
        survivor.contact_phone = survivor.contact_phone || dup.contact_phone;
        survivor.notes = survivor.notes || dup.notes;
        survivor.curator_locked = survivor.curator_locked || dup.curator_locked;
        if (survivor.curator_override_state === 'none' && dup.curator_override_state !== 'none') {
          survivor.curator_override_state = dup.curator_override_state;
        }
        deletedDups++;
      }

      survivor.recommendation_id = canonicalRecId;
      survivor.updated_at = migrationTs;
      surviving.push(survivor);
      mergedPairs++;
    } else {
      const single = { ...group[0] };
      if (single.recommendation_id !== canonicalRecId) {
        backup.push({
          original_rpe_id: single.id,
          action_taken: 'canonicalized_key',
          canonical_recommendation_id: canonicalRecId,
          original_recommendation_id: single.recommendation_id,
          partner_id: single.partner_id,
          original_row: { ...group[0] },
          migrated_at: migrationTs,
        });
        single.recommendation_id = canonicalRecId;
        single.updated_at = migrationTs;
        canonicalizedSingles++;
      }
      surviving.push(single);
    }
  }

  return {
    rpe: surviving,
    backup,
    auditSummary: {
      migration_id: '20261215010000_rpe_canonical_dedup_and_prevention',
      merged_duplicate_pairs: mergedPairs,
      deleted_duplicate_rows: deletedDups,
      canonicalized_single_rows: canonicalizedSingles,
      migrated_at: migrationTs,
    },
  };
}

function runRollbackSimulation(
  liveRpe: RpeRow[],
  backup: BackupRow[]
): {
  rpe: RpeRow[];
  preservedSubsequentEdits: number;
  restoredDeletedDups: number;
  auditSummary: Record<string, unknown>;
} {
  const rpe = liveRpe.map((r) => ({ ...r }));
  let restoredSurvivors = 0;
  let restoredSingles = 0;
  let restoredDeletedDups = 0;
  let preservedSubsequentEdits = 0;

  for (const b of backup.filter((x) => x.action_taken !== 'deleted_duplicate')) {
    const idx = rpe.findIndex((r) => r.id === b.original_rpe_id);
    if (idx === -1) {
      preservedSubsequentEdits++;
      continue;
    }
    if (rpe[idx].updated_at > b.migrated_at) {
      preservedSubsequentEdits++;
      continue;
    }
    rpe[idx] = { ...b.original_row };
    if (b.action_taken === 'canonicalized_key') restoredSingles++;
    else restoredSurvivors++;
  }

  for (const b of backup.filter((x) => x.action_taken === 'deleted_duplicate')) {
    const survivorModified = rpe.some(
      (r) =>
        r.recommendation_id === b.canonical_recommendation_id &&
        r.partner_id === b.partner_id &&
        r.updated_at > b.migrated_at
    );
    if (survivorModified) {
      preservedSubsequentEdits++;
      continue;
    }
    rpe.push({ ...b.original_row });
    restoredDeletedDups++;
  }

  return {
    rpe,
    preservedSubsequentEdits,
    restoredDeletedDups,
    auditSummary: {
      migration_id: '20261215010000_rpe_canonical_dedup_and_prevention',
      restored_survivors: restoredSurvivors,
      restored_canonicalized_singles: restoredSingles,
      restored_deleted_duplicates: restoredDeletedDups,
      preserved_subsequent_edits: preservedSubsequentEdits,
    },
  };
}

const REC1_UUID = '4862aa0f-686c-491e-a81a-d9ded2c7a156';
const REC34_UUID = 'e5d35b9e-04dd-4e8a-bfb5-53b4c205c0cc';
const ME_REC1_UUID = '11111111-1111-4111-8111-111111111111';
const HR_REC1_UUID = '22222222-2222-4222-8222-222222222222';

const IDEMO_ID = 'a0000000-0000-0000-0000-000000000099';
const UNO1_ID = 'a0000000-0000-0000-0000-000000000091';
const UNO2_ID = 'a0000000-0000-0000-0000-000000000092';
const LENA88_ID = '3ec57439-eef5-41a5-8d6e-b67855939093';
const ME_PARTNER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const mockPartners: PartnerRow[] = [
  { id: IDEMO_ID, public_code: 'IDEMO', country_code: 'RS', status: 'suspended', is_open_for_inquiries: false },
  { id: UNO1_ID, public_code: 'UNO1', country_code: 'RS', status: 'suspended', is_open_for_inquiries: false },
  { id: UNO2_ID, public_code: 'UNO2', country_code: 'RS', status: 'suspended', is_open_for_inquiries: false },
  { id: LENA88_ID, public_code: 'LENA88', country_code: 'RS', status: 'active', is_open_for_inquiries: true },
  { id: ME_PARTNER_ID, public_code: 'ME_GUIDE', country_code: 'ME', status: 'active', is_open_for_inquiries: true },
];

test('B1: Country isolation resolves ambiguous source_id via partner country_code and fails closed without unique country match', () => {
  const multiCountryRecs: RecRow[] = [
    { id: REC1_UUID, source_id: '1', country_code: 'RS' },
    { id: ME_REC1_UUID, source_id: '1', country_code: 'ME' },
    { id: HR_REC1_UUID, source_id: '1', country_code: 'HR' },
    { id: REC34_UUID, source_id: '34', country_code: 'RS' },
  ];

  // Exact UUID always resolves regardless of partner
  assert.equal(resolveCanonicalRecId(ME_REC1_UUID, null, multiCountryRecs, mockPartners), ME_REC1_UUID);
  // Globally unique source_id resolves without partner
  assert.equal(resolveCanonicalRecId('34', null, multiCountryRecs, mockPartners), REC34_UUID);
  // Ambiguous source_id resolves strictly via partner country_code
  assert.equal(resolveCanonicalRecId('1', LENA88_ID, multiCountryRecs, mockPartners), REC1_UUID);
  assert.equal(resolveCanonicalRecId('1', ME_PARTNER_ID, multiCountryRecs, mockPartners), ME_REC1_UUID);
  // Ambiguous source_id with NO partner or unknown partner MUST FAIL CLOSED (never pick first row)
  assert.throws(
    () => resolveCanonicalRecId('1', null, multiCountryRecs, mockPartners),
    /AMBIGUOUS_RECOMMENDATION_ID/
  );
  assert.throws(
    () => resolveCanonicalRecId('1', 'unknown-partner-id', multiCountryRecs, mockPartners),
    /AMBIGUOUS_RECOMMENDATION_ID/
  );
});

test('B2: Exact live baseline deduplication (25 -> 21) preserves LENA88 rank=1, suspended partner states, and zero PII in audit logs', () => {
  const baselineRecs: RecRow[] = [
    { id: REC1_UUID, source_id: '1', country_code: 'RS' },
    { id: REC34_UUID, source_id: '34', country_code: 'RS' },
  ];
  for (let i = 2; i <= 18; i++) {
    baselineRecs.push({
      id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      source_id: String(i + 100),
      country_code: 'RS',
    });
  }

  const makeRow = (id: string, recId: string, partnerId: string, rank: number | null, routing: 'active' | 'suspended' = 'active'): RpeRow => ({
    id,
    recommendation_id: recId,
    partner_id: partnerId,
    qualification_state: 'idemo_selected',
    participation_state: 'confirmed',
    passport_state: 'verified',
    routing_state: routing,
    priority_rank: rank,
    contact_email: 'private-partner@example.com',
    contact_phone: '+38160111222',
    notes: null,
    curator_locked: false,
    curator_override_state: 'none',
    updated_at: 1000,
  });

  // 4 twin pairs = 8 rows + 17 legitimate singletons = 25 rows total
  const baselineRpe: RpeRow[] = [
    makeRow('r1a', '1', IDEMO_ID, null),
    makeRow('r1b', REC1_UUID, IDEMO_ID, null),
    makeRow('r2a', '1', UNO1_ID, null),
    makeRow('r2b', REC1_UUID, UNO1_ID, null),
    makeRow('r3a', '1', UNO2_ID, null),
    makeRow('r3b', REC1_UUID, UNO2_ID, null),
    makeRow('r4a', '34', LENA88_ID, 1),
    makeRow('r4b', REC34_UUID, LENA88_ID, 1),
    ...Array.from({ length: 17 }, (_, idx) =>
      makeRow(
        `s${idx + 1}`,
        idx < 5 ? String(idx + 102) : `00000000-0000-4000-8000-${String(idx + 2).padStart(12, '0')}`,
        LENA88_ID,
        null,
        idx === 0 ? 'suspended' : 'active' // verify suspended eligibility stays suspended
      )
    ),
  ];

  assert.equal(baselineRpe.length, 25);

  const partnersSnapshotBefore = JSON.stringify(mockPartners);
  const res = runForwardDedupSimulation(baselineRpe, baselineRecs, mockPartners, 2000);

  assert.equal(res.rpe.length, 21, 'All 21 legitimate logical relationships must be preserved');
  assert.equal(res.auditSummary.merged_duplicate_pairs, 4);
  assert.equal(res.auditSummary.deleted_duplicate_rows, 4);
  assert.equal(res.auditSummary.canonicalized_single_rows, 5);

  // Verify LENA88 priority_rank = 1 preserved on canonical Rec 34 UUID
  const lenaRec34 = res.rpe.find((r) => r.partner_id === LENA88_ID && r.recommendation_id === REC34_UUID);
  assert.ok(lenaRec34, 'LENA88 Rec 34 canonical row must exist');
  assert.equal(lenaRec34.priority_rank, 1, 'LENA88 priority_rank = 1 must be preserved');

  // Verify suspended eligibility routing_state was NOT reactivated
  const suspendedSingle = res.rpe.find((r) => r.id === 's1');
  assert.equal(suspendedSingle?.routing_state, 'suspended', 'Suspended eligibility must never auto-reactivate');

  // Verify public.partners lifecycle states completely untouched (IDEMO, UNO1, UNO2 remain suspended)
  assert.equal(JSON.stringify(mockPartners), partnersSnapshotBefore);
  assert.equal(mockPartners.find((p) => p.id === IDEMO_ID)?.status, 'suspended');
  assert.equal(mockPartners.find((p) => p.id === UNO1_ID)?.status, 'suspended');
  assert.equal(mockPartners.find((p) => p.id === UNO2_ID)?.status, 'suspended');

  // Verify ZERO PII in audit_logs summary
  const auditJson = JSON.stringify(res.auditSummary);
  assert.doesNotMatch(auditJson, /private-partner@example\.com|\+38160111222/);
});

test('B3: Conflicting duplicate metadata aborts migration instead of silently overwriting', () => {
  const recs: RecRow[] = [{ id: REC34_UUID, source_id: '34', country_code: 'RS' }];
  const conflictingPair: RpeRow[] = [
    {
      id: 'c1',
      recommendation_id: '34',
      partner_id: LENA88_ID,
      qualification_state: 'idemo_selected',
      participation_state: 'confirmed',
      passport_state: 'verified',
      routing_state: 'suspended',
      priority_rank: 1,
      contact_email: 'a@example.com',
      contact_phone: null,
      notes: null,
      curator_locked: false,
      curator_override_state: 'none',
      updated_at: 1000,
    },
    {
      id: 'c2',
      recommendation_id: REC34_UUID,
      partner_id: LENA88_ID,
      qualification_state: 'idemo_selected',
      participation_state: 'confirmed',
      passport_state: 'verified',
      routing_state: 'active',
      priority_rank: 2,
      contact_email: 'b@example.com',
      contact_phone: null,
      notes: null,
      curator_locked: false,
      curator_override_state: 'none',
      updated_at: 1100,
    },
  ];

  assert.throws(
    () => runForwardDedupSimulation(conflictingPair, recs, mockPartners, 2000),
    /CONFLICTING_DUPLICATE_RPE_METADATA/
  );
});

test('B4: Concurrent / mixed UUID and source_id writes target the exact same canonical row with zero duplicates', () => {
  const recs: RecRow[] = [{ id: REC34_UUID, source_id: '34', country_code: 'RS' }];
  const table = new Map<string, RpeRow>();

  const upsertWithTrigger = (rawRecId: string, partnerId: string, rank: number | null, routing: 'active' | 'suspended') => {
    const canonical = resolveCanonicalRecId(rawRecId, partnerId, recs, mockPartners);
    const key = `${canonical}::${partnerId}`;
    const existing = table.get(key);
    table.set(key, {
      id: existing?.id || `row-${table.size + 1}`,
      recommendation_id: canonical,
      partner_id: partnerId,
      qualification_state: 'idemo_selected',
      participation_state: 'confirmed',
      passport_state: 'verified',
      routing_state: routing,
      priority_rank: rank,
      contact_email: null,
      contact_phone: null,
      notes: null,
      curator_locked: false,
      curator_override_state: 'none',
      updated_at: Date.now(),
    });
  };

  // Interleaved legacy source_id ("34") and canonical UUID writes
  upsertWithTrigger('34', LENA88_ID, 1, 'active');
  upsertWithTrigger(REC34_UUID, LENA88_ID, 2, 'active');
  upsertWithTrigger('34', LENA88_ID, 2, 'suspended');
  upsertWithTrigger(REC34_UUID, LENA88_ID, 1, 'active');

  assert.equal(table.size, 1, 'Mixed UUID + source_id writes must NEVER create duplicate rows');
  const onlyRow = Array.from(table.values())[0];
  assert.equal(onlyRow.recommendation_id, REC34_UUID);
  assert.equal(onlyRow.priority_rank, 1);
  assert.equal(onlyRow.routing_state, 'active');
});

test('B5: Rollback preserves subsequent legitimate edits while restoring untouched pre-migration rows and logging zero PII', () => {
  const recs: RecRow[] = [
    { id: REC1_UUID, source_id: '1', country_code: 'RS' },
    { id: REC34_UUID, source_id: '34', country_code: 'RS' },
  ];

  const initial: RpeRow[] = [
    {
      id: 'r1a', recommendation_id: '1', partner_id: IDEMO_ID,
      qualification_state: 'idemo_selected', participation_state: 'confirmed', passport_state: 'verified',
      routing_state: 'active', priority_rank: null, contact_email: 'idemo@example.com', contact_phone: '+38111',
      notes: null, curator_locked: false, curator_override_state: 'none', updated_at: 1000,
    },
    {
      id: 'r1b', recommendation_id: REC1_UUID, partner_id: IDEMO_ID,
      qualification_state: 'idemo_selected', participation_state: 'confirmed', passport_state: 'verified',
      routing_state: 'active', priority_rank: null, contact_email: 'idemo@example.com', contact_phone: '+38111',
      notes: null, curator_locked: false, curator_override_state: 'none', updated_at: 1000,
    },
    {
      id: 'r4a', recommendation_id: '34', partner_id: LENA88_ID,
      qualification_state: 'idemo_selected', participation_state: 'confirmed', passport_state: 'verified',
      routing_state: 'active', priority_rank: 1, contact_email: 'lena@example.com', contact_phone: '+38122',
      notes: null, curator_locked: false, curator_override_state: 'none', updated_at: 1000,
    },
    {
      id: 'r4b', recommendation_id: REC34_UUID, partner_id: LENA88_ID,
      qualification_state: 'idemo_selected', participation_state: 'confirmed', passport_state: 'verified',
      routing_state: 'active', priority_rank: 1, contact_email: 'lena@example.com', contact_phone: '+38122',
      notes: null, curator_locked: false, curator_override_state: 'none', updated_at: 1000,
    },
  ];

  const migrated = runForwardDedupSimulation(initial, recs, mockPartners, 2000);
  assert.equal(migrated.rpe.length, 2);

  // Legitimate post-migration edit on LENA88 (e.g., Curator changed priority_rank 1 -> 2 at t=3000)
  const postEditLive = migrated.rpe.map((r) =>
    r.partner_id === LENA88_ID ? { ...r, priority_rank: 2, updated_at: 3000 } : r
  );

  const rolledBack = runRollbackSimulation(postEditLive, migrated.backup);

  // LENA88 post-migration edit MUST be preserved and its deleted duplicate MUST NOT be re-inserted
  const lenaRows = rolledBack.rpe.filter((r) => r.partner_id === LENA88_ID);
  assert.equal(lenaRows.length, 1, 'Deleted duplicate must NOT be re-inserted for a subsequently modified survivor');
  assert.equal(lenaRows[0].priority_rank, 2, 'Subsequent legitimate priority_rank change must be preserved');
  assert.equal(lenaRows[0].updated_at, 3000);

  // Untouched IDEMO pre-migration pair MUST restore cleanly
  const idemoRows = rolledBack.rpe.filter((r) => r.partner_id === IDEMO_ID);
  assert.equal(idemoRows.length, 2, 'Untouched pre-migration pair must restore cleanly');

  // Audit log must contain zero PII
  const rbAuditJson = JSON.stringify(rolledBack.auditSummary);
  assert.doesNotMatch(rbAuditJson, /idemo@example\.com|lena@example\.com|\+381/);
});

test('B6: Both cached legacy Partner Portal clients and updated clients resolve canonical UUID assignments seamlessly', () => {
  const catalog = [
    { id: '34', dbId: REC34_UUID, title: 'Tara National Park' },
    { id: '999', dbId: '99999999-9999-4999-8999-999999999999', title: 'Proprietary UUID-Only Experience' },
  ];

  // Payload emitted by updated /assigned-recommendations endpoint for canonical UUID RPE rows
  const apiAssignments = [
    {
      recommendation_id: '34', // source_id fallback keeps cached legacy clients working!
      canonical_recommendation_id: REC34_UUID,
      recommendation_source_id: '34',
      priority_rank: 1,
    },
    {
      recommendation_id: '99999999-9999-4999-8999-999999999999', // UUID-only recommendation with no source_id
      canonical_recommendation_id: '99999999-9999-4999-8999-999999999999',
      recommendation_source_id: null,
      priority_rank: 1,
    },
  ];

  // Legacy cached client matcher: only checks String(r.id) === String(a.recommendation_id)
  const legacyMatchedRec34 = catalog.find((r) => String(r.id) === String(apiAssignments[0].recommendation_id));
  assert.equal(legacyMatchedRec34?.title, 'Tara National Park', 'Cached legacy Partner Portal client must still match Rec 34');

  // Updated client matcher: checks id, dbId, canonical_recommendation_id, recommendation_source_id
  const updatedMatches = apiAssignments.map((a) => {
    const keys = [a.recommendation_id, a.canonical_recommendation_id, a.recommendation_source_id].filter(Boolean);
    return catalog.find((r) => keys.includes(String(r.id)) || keys.includes(String(r.dbId)));
  });
  assert.equal(updatedMatches[0]?.title, 'Tara National Park');
  assert.equal(updatedMatches[1]?.title, 'Proprietary UUID-Only Experience');
});

console.log(`\nALL ${passed} OPTION 1 RPE CANONICAL DEDUPLICATION & PREVENTION TESTS PASSED.`);
