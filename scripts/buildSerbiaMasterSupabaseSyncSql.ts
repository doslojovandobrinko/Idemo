import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const CDN_BASE = 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets';

interface RecEntry {
  sourceId: string;
  newImageUrl: string;
  prevFallbackUrl: string;
  provenance: string;
  approvingHuman: string;
  approvalTimestamp: string;
  reasonForChange: string;
  licenseType: string;
  attributionText: string;
  sha256: string | null;
  version: string;
  batch: string;
}

function toHttpsCdnUrl(relOrUrl: string): string {
  const s = relOrUrl.trim();
  if (s.startsWith('https://') || s.startsWith('http://')) return s;
  if (s.startsWith('/media/serbia-curated/')) {
    const file = s.slice('/media/serbia-curated/'.length);
    return `${CDN_BASE}/media/serbia-curated/${encodeURIComponent(file)}`;
  }
  if (s.startsWith('/src/assets/images/')) {
    const file = s.slice('/src/assets/images/'.length);
    return `${CDN_BASE}/${encodeURIComponent(file)}`;
  }
  throw new Error(`Unexpected relative media path: ${s}`);
}

function sqlQuote(v: string | null): string {
  if (v === null || v === undefined) return 'NULL';
  return `'${String(v).replace(/'/g, "''")}'`;
}

function parseValuesBlock(sql: string, expectedCols: number): (string | null)[][] {
  const valuesIdx = sql.indexOf('VALUES');
  if (valuesIdx === -1) throw new Error('VALUES block not found');
  const endIdx = sql.indexOf(')\nUPDATE', valuesIdx);
  if (endIdx === -1) throw new Error('End of VALUES block not found');
  const body = sql.slice(valuesIdx + 6, endIdx);

  const rows: (string | null)[][] = [];
  let i = 0;
  const n = body.length;

  while (i < n) {
    // skip whitespace & comments
    while (i < n) {
      if (/\s|,/.test(body[i])) {
        i++;
      } else if (body[i] === '-' && body[i + 1] === '-') {
        while (i < n && body[i] !== '\n') i++;
      } else {
        break;
      }
    }
    if (i >= n) break;
    if (body[i] !== '(') {
      i++;
      continue;
    }
    i++; // consume '('
    const cols: (string | null)[] = [];
    while (i < n) {
      while (i < n && /\s/.test(body[i])) i++;
      if (body[i] === ')') {
        i++;
        break;
      }
      if (body[i] === "'") {
        i++;
        let val = '';
        while (i < n) {
          if (body[i] === "'" && body[i + 1] === "'") {
            val += "'";
            i += 2;
          } else if (body[i] === "'") {
            i++;
            break;
          } else {
            val += body[i++];
          }
        }
        cols.push(val);
      } else {
        let tok = '';
        while (i < n && body[i] !== ',' && body[i] !== ')') {
          tok += body[i++];
        }
        const trimmed = tok.trim();
        cols.push(trimmed.toUpperCase() === 'NULL' ? null : trimmed);
      }
      while (i < n && /\s/.test(body[i])) i++;
      if (body[i] === ',') i++;
    }
    if (cols.length !== expectedCols) {
      throw new Error(`Expected ${expectedCols} columns, got ${cols.length} for row starting with ${cols[0]}`);
    }
    rows.push(cols);
  }
  return rows;
}

function sha256LocalCurated(url: string): string | null {
  const prefix = `${CDN_BASE}/media/serbia-curated/`;
  if (!url.startsWith(prefix)) return null;
  const filename = decodeURIComponent(url.slice(prefix.length));
  const fullPath = path.join('public', 'media', 'serbia-curated', filename);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`MISSING LOCAL CURATED ASSET: ${fullPath}`);
  }
  return crypto.createHash('sha256').update(fs.readFileSync(fullPath)).digest('hex');
}

function main() {
  const recMap = new Map<string, RecEntry>();

  // 1. Legacy 18 Wikimedia cleanup (lowest precedence — overwritten by Phase 2B/2C upgrades where applicable)
  {
    const sql = fs.readFileSync('supabase/migrations/20261216140000_phase1c_cleanup_18_legacy_wikimedia_urls_rs.sql', 'utf8');
    const rows = parseValuesBlock(sql, 3);
    for (const [sourceId, canonicalUrl, reason] of rows) {
      if (!sourceId || !canonicalUrl) continue;
      const httpsUrl = toHttpsCdnUrl(canonicalUrl);
      recMap.set(sourceId, {
        sourceId,
        newImageUrl: httpsUrl,
        prevFallbackUrl: canonicalUrl,
        provenance: 'original',
        approvingHuman: 'Creator (office@idemo.group)',
        approvalTimestamp: '2026-12-16T12:48:00Z',
        reasonForChange: reason || 'Phase 1C Legacy Wikimedia URL Remediation',
        licenseType: 'IDEMO Curated Archive',
        attributionText: `IDEMO Curated Archive (${path.basename(canonicalUrl)})`,
        sha256: null,
        version: 'v1',
        batch: 'PHASE_1C_LEGACY_CLEANUP',
      });
    }
  }

  // 2. Phase 1C Track A (14 recs) + Track B (2 recs: 133, 154)
  {
    const sql = fs.readFileSync('supabase/migrations/20261216130000_phase1c_serbia_curated_media_tracks_ab.sql', 'utf8');
    const rows = parseValuesBlock(sql, 10);
    for (const [sourceId, newUrl, prevUrl, human, ts, reason, lic, attr, _commons, sha] of rows) {
      if (!sourceId || !newUrl) continue;
      const httpsUrl = toHttpsCdnUrl(newUrl);
      const isCurated = newUrl.startsWith('/media/serbia-curated/');
      recMap.set(sourceId, {
        sourceId,
        newImageUrl: httpsUrl,
        prevFallbackUrl: prevUrl || newUrl,
        provenance: isCurated ? 'enhanced' : 'original',
        approvingHuman: 'Creator (office@idemo.group)',
        approvalTimestamp: ts || '2026-12-16T12:27:19Z',
        reasonForChange: reason || '',
        licenseType: lic || 'IDEMO Curated Archive',
        attributionText: attr || '',
        sha256: sha || null,
        version: 'v1',
        batch: isCurated ? 'PHASE_1C_TRACK_A' : 'PHASE_1C_TRACK_B',
      });
    }
  }

  // 3. Phase 2B Batch 1 (9 recs)
  {
    const sql = fs.readFileSync('supabase/migrations/20261216150000_phase2b_batch1_serbia_approved_media.sql', 'utf8');
    const rows = parseValuesBlock(sql, 10);
    for (const [sourceId, newUrl, prevUrl, prov, _human, ts, reason, lic, attr, sha] of rows) {
      if (!sourceId || !newUrl) continue;
      recMap.set(sourceId, {
        sourceId,
        newImageUrl: toHttpsCdnUrl(newUrl),
        prevFallbackUrl: prevUrl || '',
        provenance: prov || 'ai_generated',
        approvingHuman: 'Creator (office@idemo.group)',
        approvalTimestamp: ts || '2026-12-16T14:21:50.885Z',
        reasonForChange: reason || '',
        licenseType: lic || 'IDEMO Phase 2B Reference-Based Editorial',
        attributionText: attr || '',
        sha256: sha || null,
        version: 'v1',
        batch: 'PHASE_2B_BATCH_1',
      });
    }
  }

  // 4. Phase 2B Batch 2 (21 recs)
  {
    const sql = fs.readFileSync('supabase/migrations/20261216160000_phase2b_batch2_serbia_approved_media.sql', 'utf8');
    const rows = parseValuesBlock(sql, 11);
    for (const [sourceId, newUrl, prevUrl, prov, _human, ts, reason, lic, attr, sha, ver] of rows) {
      if (!sourceId || !newUrl) continue;
      recMap.set(sourceId, {
        sourceId,
        newImageUrl: toHttpsCdnUrl(newUrl),
        prevFallbackUrl: prevUrl || '',
        provenance: prov || 'ai_generated',
        approvingHuman: 'Creator (office@idemo.group)',
        approvalTimestamp: ts || '2026-12-16T15:34:58.467Z',
        reasonForChange: reason || '',
        licenseType: lic || 'IDEMO Phase 2B Reference-Based Editorial',
        attributionText: attr || '',
        sha256: sha || null,
        version: ver || 'v1',
        batch: 'PHASE_2B_BATCH_2',
      });
    }
  }

  // 5. Phase 2C Class B (7 recs — strictly excluding 156 Perkov Salaš)
  {
    const sql = fs.readFileSync('supabase/migrations/20261216170000_phase2c_class_b_serbia_approved_media.sql', 'utf8');
    const rows = parseValuesBlock(sql, 11);
    for (const [sourceId, newUrl, prevUrl, prov, _human, ts, reason, lic, attr, sha, ver] of rows) {
      if (!sourceId || !newUrl) continue;
      if (sourceId === '156') throw new Error('GOVERNANCE VIOLATION: 156 must never be overwritten by Class B');
      recMap.set(sourceId, {
        sourceId,
        newImageUrl: toHttpsCdnUrl(newUrl),
        prevFallbackUrl: prevUrl || '',
        provenance: prov || 'enhanced',
        approvingHuman: 'Creator (office@idemo.group)',
        approvalTimestamp: ts || '2026-12-16T16:15:21.755Z',
        reasonForChange: reason || '',
        licenseType: lic || 'IDEMO Authentic Photography (Non-Generative Darkroom)',
        attributionText: attr || '',
        sha256: sha || null,
        version: ver || 'v1',
        batch: 'PHASE_2C_CLASS_B',
      });
    }
  }

  // 6. Phase 2C Class C Photo v2 (3 recs: PKG-028, PKG-024, 129 — strictly excluding 125)
  {
    const sql = fs.readFileSync('supabase/migrations/20261216180000_phase2c_class_c_photo_v2_serbia_approved_media.sql', 'utf8');
    const rows = parseValuesBlock(sql, 11);
    for (const [sourceId, newUrl, prevUrl, prov, _human, ts, reason, lic, attr, sha, ver] of rows) {
      if (!sourceId || !newUrl) continue;
      if (sourceId === '125') throw new Error('GOVERNANCE VIOLATION: 125 must remain KEEP_ORIGINAL');
      recMap.set(sourceId, {
        sourceId,
        newImageUrl: toHttpsCdnUrl(newUrl),
        prevFallbackUrl: prevUrl || '',
        provenance: prov || 'ai_generated',
        approvingHuman: 'Creator (office@idemo.group)',
        approvalTimestamp: ts || '2026-12-16T17:02:55.064Z',
        reasonForChange: reason || '',
        licenseType: lic || 'IDEMO Phase 2C Reference-Based Editorial Photo',
        attributionText: attr || '',
        sha256: sha || null,
        version: ver || 'v2',
        batch: 'PHASE_2C_CLASS_C_PHOTO_V2',
      });
    }
  }

  // Verify every single curated file exists locally AND SHA-256 matches
  const entries = [...recMap.values()].sort((a, b) => a.sourceId.localeCompare(b.sourceId, undefined, { numeric: true }));
  let curatedRecCount = 0;
  let legacyRecCount = 0;
  for (const e of entries) {
    const actualSha = sha256LocalCurated(e.newImageUrl);
    if (actualSha) {
      curatedRecCount++;
      if (e.sha256 && e.sha256 !== actualSha) {
        throw new Error(`SHA-256 MISMATCH for ${e.sourceId}: SQL=${e.sha256} vs disk=${actualSha}`);
      }
      e.sha256 = actualSha;
    } else {
      legacyRecCount++;
    }
  }

  // Editorial Collections (8 collections, 12 approved curated WebP slots)
  const ecSlots: { id: string; hero?: string; gal1?: string; gal2?: string }[] = [
    {
      id: 'EC-001',
      hero: toHttpsCdnUrl('/media/serbia-curated/rs_ec_001_hero_palata_srbija_p2b.webp'),
      gal1: toHttpsCdnUrl('/media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp'),
    },
    {
      id: 'EC-002',
      hero: toHttpsCdnUrl('/media/serbia-curated/rs_ec_002_hero_sava_centar_p2b.webp'),
      gal1: toHttpsCdnUrl('/media/serbia-curated/rs_ec_002_gal1_palata_colonnade_p2b.webp'),
    },
    {
      id: 'EC-005',
      gal1: toHttpsCdnUrl('/media/serbia-curated/rs_ec_005_gal1_hidden_belgrade_p2b.webp'),
    },
    {
      id: 'EC-006',
      gal2: toHttpsCdnUrl('/media/serbia-curated/rs_ec_006_gal2_novo_hopovo_p2b.webp'),
    },
    {
      id: 'EC-007',
      hero: toHttpsCdnUrl('/media/serbia-curated/rs_ec_007_hero_stara_planina_p2b.webp'),
      gal2: toHttpsCdnUrl('/media/serbia-curated/rs_ec_007_gal2_divcibare_trail_p2b.webp'),
    },
    {
      id: 'EC-008',
      gal2: toHttpsCdnUrl('/media/serbia-curated/rs_ec_008_gal2_rajacke_doorway_p2b.webp'),
    },
    {
      id: 'EC-009',
      hero: toHttpsCdnUrl('/media/serbia-curated/rs_ec_009_hero_nature_trails.webp'),
      gal1: toHttpsCdnUrl('/media/serbia-curated/rs_ec_009_gal1_banjska_stena_p2b.webp'),
    },
    {
      id: 'EC-010',
      gal1: toHttpsCdnUrl('/media/serbia-curated/rs_ec_010_gal1_zagajicka_hills_p2c_cb.webp'),
    },
  ];

  // Verify all 12 editorial collection files exist locally
  let ecFileCount = 0;
  for (const ec of ecSlots) {
    for (const u of [ec.hero, ec.gal1, ec.gal2].filter(Boolean) as string[]) {
      sha256LocalCurated(u);
      ecFileCount++;
    }
  }

  // Verify explicitly protected exceptions
  if (recMap.has('125')) throw new Error('125 must remain untouched');
  if (recMap.has('F1-10')) throw new Error('F1-10 must remain untouched');
  if (recMap.get('156')?.newImageUrl !== `${CDN_BASE}/perkov_salas_neradin.jpg`) {
    throw new Error('156 must preserve perkov_salas_neradin.jpg');
  }

  const valuesSql = entries
    .map(
      (e) =>
        `    (${[
          sqlQuote(e.sourceId),
          sqlQuote(e.newImageUrl),
          sqlQuote(e.prevFallbackUrl),
          sqlQuote(e.provenance),
          sqlQuote(e.approvingHuman),
          sqlQuote(e.approvalTimestamp),
          sqlQuote(e.reasonForChange),
          sqlQuote(e.licenseType),
          sqlQuote(e.attributionText),
          sqlQuote(e.sha256),
          sqlQuote(e.version),
          sqlQuote(e.batch),
        ].join(', ')})`
    )
    .join(',\n');

  const ecSql = ecSlots
    .map((ec) => {
      const sets: string[] = [];
      if (ec.hero) sets.push(`  hero_image = ${sqlQuote(ec.hero)}`);
      if (ec.gal1) {
        sets.push(
          `  gallery = CASE
    WHEN gallery IS NULL OR array_length(gallery, 1) IS NULL THEN ARRAY[${sqlQuote(ec.gal1)}]
    WHEN array_length(gallery, 1) = 1 THEN ARRAY[${sqlQuote(ec.gal1)}]
    ELSE ARRAY[${sqlQuote(ec.gal1)}] || gallery[2:array_length(gallery, 1)]
  END`
        );
      }
      if (ec.gal2) {
        sets.push(
          `  gallery = CASE
    WHEN gallery IS NULL OR array_length(gallery, 1) IS NULL THEN ARRAY[COALESCE(hero_image, ${sqlQuote(ec.gal2)}), ${sqlQuote(ec.gal2)}]
    WHEN array_length(gallery, 1) = 1 THEN ARRAY[gallery[1], ${sqlQuote(ec.gal2)}]
    WHEN array_length(gallery, 1) = 2 THEN ARRAY[gallery[1], ${sqlQuote(ec.gal2)}]
    ELSE ARRAY[gallery[1], ${sqlQuote(ec.gal2)}] || gallery[3:array_length(gallery, 1)]
  END`
        );
      }
      return `UPDATE public.editorial_collections\nSET\n${sets.join(',\n')}\nWHERE id = ${sqlQuote(ec.id)}\n  AND country_code = 'RS';`;
    })
    .join('\n\n');

  const allSourceIdList = entries.map((e) => sqlQuote(e.sourceId)).join(',');

  const forwardSql = `-- ============================================================================
-- IDEMO SERBIA — MASTER VISUAL UPGRADE SUPABASE & PUBLISHED iOS SYNC
-- Migration: 20261217010000_serbia_visual_upgrade_master_ios_supabase_sync.sql
--
-- Purpose:
--   Single consolidated, atomic, idempotent migration syncing ALL Creator-approved
--   Serbia visual upgrades completed through Phase 1C, Phase 2B (Batches 1 & 2),
--   Phase 2C Class B, and Phase 2C Class C Photo v2 directly into live Supabase
--   using FULL CANONICAL HTTPS SUPABASE CDN URLs so the ALREADY-PUBLISHED iOS APP
--   reflects every approved recommendation & editorial collection immediately
--   WITHOUT requiring an App Store binary resubmission.
--
-- Prerequisite (RUN FIRST):
--   SUPABASE_SERVICE_ROLE_KEY="..." node scripts/upload_serbia_curated_assets_to_supabase.mjs
--   (Uploads all 75 WebP files to idemo-public-assets/media/serbia-curated/ and
--    verifies 75/75 public HTTP 200 responses.)
--
-- Scope Summary (Strictly country_code = 'RS'):
--   - public.recommendations: ${entries.length} rows (${curatedRecCount} curated WebP upgrades + ${legacyRecCount} legacy Wikimedia hotlink remediations)
--   - public.editorial_collections: ${ecSlots.length} Serbia collections (${ecFileCount} approved hero/gallery WebP slots)
--   - Approving Human: Creator (office@idemo.group)
--   - Preserved Creator Exceptions (NEVER overwritten):
--       * 156 (Perkov Salaš — KEEP_AS_IS: retains perkov_salas_neradin.jpg)
--       * 125 (Oplenac — KEEP_ORIGINAL: untouched)
--       * F1-10 (KEEP_ORIGINAL: untouched)
--       * SEASONAL-JUNE (KEEP_ORIGINAL: untouched)
--   - Zero DDL / RLS changes. Does NOT reference non-existent updated_at column.
--   - Instant Rollback:
--     supabase/migrations/rollbacks/20261217010000_serbia_visual_upgrade_master_ios_supabase_sync_rollback.sql
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- PART 1: ${entries.length} SERBIA RECOMMENDATIONS (FULL HTTPS SUPABASE CDN URLs + SIGNED metadata.mediaApproval)
-- ----------------------------------------------------------------------------
WITH master_media_updates (
  source_id,
  new_image_url,
  prev_fallback_url,
  provenance,
  approving_human,
  approval_timestamp,
  reason_for_change,
  license_type,
  attribution_text,
  asset_sha256,
  asset_version,
  batch_code
) AS (
  VALUES
${valuesSql}
)
UPDATE public.recommendations AS r
SET
  image_url = u.new_image_url,
  metadata = jsonb_set(
    jsonb_set(
      COALESCE(r.metadata, '{}'::jsonb),
      '{mediaApproval}',
      jsonb_strip_nulls(jsonb_build_object(
        'status', 'approved',
        'approvedImageUrl', u.new_image_url,
        'previousImageUrl', CASE
          WHEN r.image_url IS DISTINCT FROM u.new_image_url THEN r.image_url
          ELSE COALESCE(NULLIF(r.metadata->'mediaApproval'->>'previousImageUrl', ''), u.prev_fallback_url)
        END,
        'provenance', u.provenance,
        'approvingHuman', u.approving_human,
        'approvalTimestamp', u.approval_timestamp,
        'reasonForChange', u.reason_for_change,
        'licenseType', u.license_type,
        'attributionText', u.attribution_text,
        'sha256', u.asset_sha256,
        'version', u.asset_version,
        'batch', u.batch_code
      )),
      true
    ),
    '{mediaApprovalHistory}',
    CASE
      WHEN COALESCE(r.metadata->'mediaApproval'->>'approvedImageUrl', '') = u.new_image_url
        AND jsonb_typeof(r.metadata->'mediaApprovalHistory') = 'array'
      THEN r.metadata->'mediaApprovalHistory'
      ELSE COALESCE(
        CASE WHEN jsonb_typeof(r.metadata->'mediaApprovalHistory') = 'array' THEN r.metadata->'mediaApprovalHistory' ELSE '[]'::jsonb END,
        '[]'::jsonb
      ) || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
        'status', 'approved',
        'approvedImageUrl', u.new_image_url,
        'previousImageUrl', CASE WHEN r.image_url IS DISTINCT FROM u.new_image_url THEN r.image_url ELSE u.prev_fallback_url END,
        'provenance', u.provenance,
        'approvingHuman', u.approving_human,
        'approvalTimestamp', u.approval_timestamp,
        'reasonForChange', u.reason_for_change,
        'licenseType', u.license_type,
        'attributionText', u.attribution_text,
        'sha256', u.asset_sha256,
        'version', u.asset_version,
        'batch', u.batch_code
      )))
    END,
    true
  )
FROM master_media_updates AS u
WHERE r.source_id = u.source_id
  AND r.country_code = 'RS';

-- ----------------------------------------------------------------------------
-- PART 2: ${ecSlots.length} SERBIA EDITORIAL COLLECTIONS (${ecFileCount} FULL HTTPS SUPABASE CDN SLOTS)
-- ----------------------------------------------------------------------------
${ecSql}

-- ----------------------------------------------------------------------------
-- PART 3: OPTIONAL DESTINATION PACKAGE MANIFEST VERSION BUMP (FOR iOS CACHE SYNC)
-- Only runs if public.destination_manifests exists in this Supabase project.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.destination_manifests') IS NOT NULL THEN
    UPDATE public.destination_manifests
    SET
      package_version = '2026.12.17-rs-visual-v2',
      content_version = '2026.12.17-rs-visual-v2',
      published_at = NOW()
    WHERE destination_id IN ('serbia', 'RS', 'rs')
      AND status = 'published';
  END IF;
END $$;

COMMIT;

-- ----------------------------------------------------------------------------
-- POST-EXECUTION VERIFICATION QUERIES (RUN IN SUPABASE SQL EDITOR AFTER COMMIT)
-- ----------------------------------------------------------------------------
SELECT
  COUNT(*) AS updated_rs_recommendations,
  COUNT(*) FILTER (WHERE image_url LIKE '${CDN_BASE}/media/serbia-curated/%') AS curated_cdn_rows,
  COUNT(*) FILTER (WHERE metadata->'mediaApproval'->>'status' = 'approved'
                     AND metadata->'mediaApproval'->>'approvedImageUrl' = image_url) AS signed_priority2b_matches,
  COUNT(*) FILTER (WHERE image_url LIKE '%wikimedia.org%') AS remaining_wikimedia_hotlinks
FROM public.recommendations
WHERE country_code = 'RS'
  AND source_id IN (${allSourceIdList});

SELECT
  id,
  hero_image,
  gallery[1] AS gallery_1,
  gallery[2] AS gallery_2
FROM public.editorial_collections
WHERE country_code = 'RS'
  AND id IN ('EC-001','EC-002','EC-005','EC-006','EC-007','EC-008','EC-009','EC-010')
ORDER BY id;
`;

  const rollbackSql = `-- ============================================================================
-- ROLLBACK — IDEMO SERBIA MASTER VISUAL UPGRADE SUPABASE & iOS SYNC
-- Rollback for: 20261217010000_serbia_visual_upgrade_master_ios_supabase_sync.sql
--
-- Restores every updated RS recommendation to its preserved previousImageUrl
-- and marks metadata.mediaApproval.status = 'rolled_back'.
-- ============================================================================

BEGIN;

UPDATE public.recommendations AS r
SET
  image_url = COALESCE(NULLIF(r.metadata->'mediaApproval'->>'previousImageUrl', ''), r.image_url),
  metadata = jsonb_set(
    COALESCE(r.metadata, '{}'::jsonb),
    '{mediaApproval}',
    jsonb_set(
      COALESCE(r.metadata->'mediaApproval', '{}'::jsonb),
      '{status}',
      '"rolled_back"'::jsonb,
      true
    ),
    true
  )
WHERE r.country_code = 'RS'
  AND r.source_id IN (${allSourceIdList})
  AND NULLIF(r.metadata->'mediaApproval'->>'previousImageUrl', '') IS NOT NULL;

COMMIT;
`;

  const fwdPath = 'supabase/migrations/20261217010000_serbia_visual_upgrade_master_ios_supabase_sync.sql';
  const rbPath = 'supabase/migrations/rollbacks/20261217010000_serbia_visual_upgrade_master_ios_supabase_sync_rollback.sql';
  fs.mkdirSync(path.dirname(rbPath), { recursive: true });
  fs.writeFileSync(fwdPath, forwardSql);
  fs.writeFileSync(rbPath, rollbackSql);

  console.log('MASTER SUPABASE iOS SYNC SQL GENERATED & VERIFIED:');
  console.log({
    forwardSql: fwdPath,
    rollbackSql: rbPath,
    totalRecommendationRows: entries.length,
    curatedWebpRecs: curatedRecCount,
    legacyCleanupRecs: legacyRecCount,
    editorialCollectionsUpdated: ecSlots.length,
    editorialCollectionSlots: ecFileCount,
    totalDbBackedCuratedFiles: curatedRecCount + ecFileCount,
    attribution: 'Creator (office@idemo.group)',
  });
}

main();
