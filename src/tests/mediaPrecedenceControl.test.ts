/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Serbia Phase 1C — Track D Verification Suite
 * Verifies Controlled Media Precedence Chain reconciling:
 *   - Principle 36 (Supabase SSOT across reloads & devices)
 *   - Principle 40 (Human-Only Media Change Authority & unapproved drift blocking)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  approveMediaChangeSecure,
  clearHumanMediaApprovalsForTesting,
  extractPersistedMediaApproval,
  getApprovedPrimaryMedia,
  resolveControlledPrimaryMedia,
  validatePublicationMediaGate,
  type PersistedMediaApprovalMeta,
} from '../lib/recommendationMediaService';
import { getCanonicalRecommendations } from '../lib/destinationPackageManager';
import { mapCanonicalDbRowToRecommendation } from '../lib/recommendationWorkflowService';
import { CANONICAL_PRIMARY_MEDIA_MAP } from '../data/canonicalPrimaryMediaMap';
import { getDirectStaticImageUrl, getOptimizedImageUrl } from '../utils/assetHelper';
import type { Recommendation } from '../types';

function runTests() {
  clearHumanMediaApprovalsForTesting();
  let passed = 0;

  const sampleMap: Record<string, string> = {
    '7': '/media/serbia-curated/rs_7_nikola_tesla_museum.webp',
    '106': '/media/serbia-curated/rs_106_serbia_s_layered_canyon_rosomaca_can.webp',
  };

  // 1. Priority 1: Active session human approval overrides Supabase & static map
  approveMediaChangeSecure({
    recommendationId: '7',
    currentImage: sampleMap['7'],
    proposedImage: '/media/serbia-curated/rs_7_preview_session.webp',
    canonicalMediaRef: '/media/serbia-curated/rs_7_preview_session.webp',
    approvingHuman: 'creator@idemo.rs',
    approvalTimestamp: '2026-12-16T12:30:00Z',
    reasonForChange: 'Studio live preview',
  });
  const p1Url = getApprovedPrimaryMedia('7', 'https://unapproved.example.com/bad.jpg', {
    status: 'approved',
    approvedImageUrl: 'https://unapproved.example.com/bad.jpg',
    approvingHuman: 'creator@idemo.rs',
    approvalTimestamp: '2026-12-16T12:00:00Z',
  });
  assert.equal(p1Url, '/media/serbia-curated/rs_7_preview_session.webp');
  clearHumanMediaApprovalsForTesting();
  console.log('PASS [1]: Priority 1 (session human approval) takes top precedence');
  passed++;

  // 2. Priority 2a: RPC-governed private storage ref `recommendation-media/...` wins over static map
  const p2a = resolveControlledPrimaryMedia({
    recommendationId: '7',
    supabaseImageUrl: 'recommendation-media/rs/rec-7-commissioned.webp',
    supabaseApproval: null,
    sessionApproval: null,
    canonicalStaticMap: sampleMap,
  });
  assert.equal(p2a.authoritySource, 'supabase_governed_storage');
  assert.equal(p2a.resolvedUrl, 'recommendation-media/rs/rec-7-commissioned.webp');
  assert.equal(p2a.driftWarning, undefined);
  console.log('PASS [2]: Priority 2a (recommendation-media/ governed storage) authoritative over static map');
  passed++;

  // 3. Priority 2b: Valid persisted Supabase metadata.mediaApproval wins over static map (Principle 36 SSOT)
  const validApproval: PersistedMediaApprovalMeta = {
    status: 'approved',
    approvedImageUrl: 'https://cdn.idemo.rs/storage/v1/object/public/idemo-public-assets/rs_7_v2.webp',
    previousImageUrl: sampleMap['7'],
    approvingHuman: 'Creator (IDEMO)',
    approvalTimestamp: '2026-12-16T12:35:00Z',
    reasonForChange: 'Phase 1C Creator-approved upgrade',
    licenseType: 'CC BY-SA 4.0',
  };
  const p2b = resolveControlledPrimaryMedia({
    recommendationId: '7',
    supabaseImageUrl: validApproval.approvedImageUrl,
    supabaseApproval: validApproval,
    sessionApproval: null,
    canonicalStaticMap: sampleMap,
  });
  assert.equal(p2b.authoritySource, 'supabase_human_approved_ssot');
  assert.equal(p2b.resolvedUrl, validApproval.approvedImageUrl);
  assert.equal(p2b.driftWarning, undefined);
  assert.equal(getApprovedPrimaryMedia('7', validApproval.approvedImageUrl, validApproval), validApproval.approvedImageUrl);
  console.log('PASS [3]: Priority 2b (signed Supabase metadata.mediaApproval) wins across reloads/devices');
  passed++;

  // 4. Priority 3 (Principle 40 Drift Guard): Unapproved Supabase URL is BLOCKED and preserves canonical map
  const p3Unapproved = resolveControlledPrimaryMedia({
    recommendationId: '7',
    supabaseImageUrl: 'https://upload.wikimedia.org/wikipedia/commons/unapproved_script_edit.jpg',
    supabaseApproval: null,
    sessionApproval: null,
    canonicalStaticMap: sampleMap,
  });
  assert.equal(p3Unapproved.authoritySource, 'canonical_static_safeguard');
  assert.equal(p3Unapproved.resolvedUrl, sampleMap['7']);
  assert.equal(p3Unapproved.driftWarning?.code, 'UNAPPROVED_SUPABASE_DRIFT_BLOCKED');
  assert.equal(
    p3Unapproved.driftWarning?.blockedSupabaseUrl,
    'https://upload.wikimedia.org/wikipedia/commons/unapproved_script_edit.jpg'
  );
  assert.equal(p3Unapproved.driftWarning?.preservedCanonicalUrl, sampleMap['7']);
  console.log('PASS [4]: Priority 3 blocks unapproved Supabase drift and emits UNAPPROVED_SUPABASE_DRIFT_BLOCKED');
  passed++;

  // 5. Priority 3 (Tampered/Mismatched Approval Guard): Approval for URL A MUST NOT authorize URL B
  const p3Tampered = resolveControlledPrimaryMedia({
    recommendationId: '7',
    supabaseImageUrl: 'https://tampered.example.com/substituted.jpg',
    supabaseApproval: {
      ...validApproval,
      approvedImageUrl: 'https://cdn.idemo.rs/other-approved.webp',
    },
    sessionApproval: null,
    canonicalStaticMap: sampleMap,
  });
  assert.equal(p3Tampered.authoritySource, 'canonical_static_safeguard');
  assert.equal(p3Tampered.resolvedUrl, sampleMap['7']);
  assert.equal(p3Tampered.driftWarning?.code, 'UNAPPROVED_SUPABASE_DRIFT_BLOCKED');

  // Pending or rolled_back status also must NOT override canonical safeguard
  const p3Pending = resolveControlledPrimaryMedia({
    recommendationId: '7',
    supabaseImageUrl: 'https://pending.example.com/candidate.webp',
    supabaseApproval: {
      status: 'pending',
      approvedImageUrl: 'https://pending.example.com/candidate.webp',
      approvingHuman: 'Creator',
      approvalTimestamp: '2026-12-16T12:35:00Z',
    },
    sessionApproval: null,
    canonicalStaticMap: sampleMap,
  });
  assert.equal(p3Pending.authoritySource, 'canonical_static_safeguard');
  assert.equal(p3Pending.resolvedUrl, sampleMap['7']);
  console.log('PASS [5]: Mismatched URL or pending status cannot bypass Principle 40 canonical safeguard');
  passed++;

  // 6. Priority 4: Newly created recommendation absent from static map resolves supabaseImageUrl
  const p4New = resolveControlledPrimaryMedia({
    recommendationId: 'rec-new-curated-999',
    supabaseImageUrl: '/media/serbia-curated/new_curated_gem.webp',
    supabaseApproval: null,
    sessionApproval: null,
    canonicalStaticMap: sampleMap,
  });
  assert.equal(p4New.authoritySource, 'supabase_new_record');
  assert.equal(p4New.resolvedUrl, '/media/serbia-curated/new_curated_gem.webp');
  assert.equal(p4New.driftWarning, undefined);
  console.log('PASS [6]: Priority 4 permits new recommendations without prior canonical entry');
  passed++;

  // 7. Rollback guarantee: Human-signed rollback restores previousImageUrl cleanly
  const rollbackApproval: PersistedMediaApprovalMeta = {
    status: 'approved',
    approvedImageUrl: sampleMap['106'],
    previousImageUrl: 'https://cdn.idemo.rs/v2.webp',
    approvingHuman: 'Creator (IDEMO)',
    approvalTimestamp: '2026-12-16T13:00:00Z',
    reasonForChange: 'Rollback to previous approved media',
  };
  const extracted = extractPersistedMediaApproval({ mediaApproval: rollbackApproval });
  assert.ok(extracted);
  assert.equal(extracted.approvedImageUrl, sampleMap['106']);
  const pRollback = resolveControlledPrimaryMedia({
    recommendationId: '106',
    supabaseImageUrl: sampleMap['106'],
    supabaseApproval: extracted,
    sessionApproval: null,
    canonicalStaticMap: { '106': 'https://cdn.idemo.rs/v2.webp' },
  });
  assert.equal(pRollback.authoritySource, 'supabase_human_approved_ssot');
  assert.equal(pRollback.resolvedUrl, sampleMap['106']);
  assert.equal(extractPersistedMediaApproval({}), null);
  assert.equal(extractPersistedMediaApproval({ mediaApproval: { status: 'approved' } }), null);
  console.log('PASS [7]: Rollback metadata extraction & instant SSOT restoration verified');
  passed++;

  // 8. Phase 1C Track A self-hosted sanity check: zero Wikimedia hotlinks in CANONICAL_PRIMARY_MEDIA_MAP
  const wikimediaHotlinks = Object.entries(CANONICAL_PRIMARY_MEDIA_MAP).filter(([, url]) =>
    /wikimedia\.org|wikipedia\.org/i.test(url)
  );
  assert.equal(
    wikimediaHotlinks.length,
    0,
    `Zero Wikimedia hotlinks permitted in CANONICAL_PRIMARY_MEDIA_MAP, found: ${JSON.stringify(wikimediaHotlinks)}`
  );
  assert.equal(CANONICAL_PRIMARY_MEDIA_MAP['7'], '/media/serbia-curated/rs_7_nikola_tesla_museum.webp');
  assert.equal(CANONICAL_PRIMARY_MEDIA_MAP['134'], '/media/serbia-curated/rs_134_wine_behind_monastery_walls_bukovo_m.webp');
  assert.equal(CANONICAL_PRIMARY_MEDIA_MAP['F1-03'], '/media/serbia-curated/rs_f1_03_suva_planina_ridge_traverse_trem_pea.webp');
  console.log('PASS [8]: Zero Wikimedia hotlinks & all Track A self-hosted canonical entries verified');
  passed++;

  // 9. Defect #1 End-to-End Persistence: A future Supabase-approved URL different from CANONICAL_PRIMARY_MEDIA_MAP
  // must survive workflow row mapping, JSON cache round-trip, destination package building, and publication media gate.
  const futureCommissionedUrl = 'https://cdn.idemo.rs/storage/v1/object/public/idemo-public-assets/rs_7_commissioned_v3.webp';
  assert.notEqual(futureCommissionedUrl, CANONICAL_PRIMARY_MEDIA_MAP['7']);
  const futureApproval: PersistedMediaApprovalMeta = {
    status: 'approved',
    approvedImageUrl: futureCommissionedUrl,
    previousImageUrl: CANONICAL_PRIMARY_MEDIA_MAP['7'],
    approvingHuman: 'Creator (office@idemo.group)',
    approvalTimestamp: '2026-12-20T10:00:00Z',
    reasonForChange: 'Phase 2 commissioned shoot upgrade without app rebuild',
  };

  // 9a. Workflow canonical row mapper preserves both image and mediaApproval
  const mappedDbRec = mapCanonicalDbRowToRecommendation({
    id: 'uuid-7',
    source_id: '7',
    title_en: 'Nikola Tesla Museum',
    category: 'History',
    image_url: futureCommissionedUrl,
    metadata: { mediaApproval: futureApproval },
  });
  assert.equal(mappedDbRec.image, futureCommissionedUrl);
  assert.equal(mappedDbRec.mediaApproval?.approvedImageUrl, futureCommissionedUrl);

  // 9b. Simulated localStorage cache serialize/deserialize round-trip + getCanonicalRecommendations (Packages)
  const cachedRec = JSON.parse(
    JSON.stringify({
      id: '7',
      title: 'Nikola Tesla Museum',
      category: 'History',
      shortDescription: 'Museum',
      longDescription: 'Museum',
      image: futureCommissionedUrl,
      mediaApproval: futureApproval,
      duration: '2h',
      travelTime: '15m',
      location: 'Belgrade',
      estimatedCost: '€10',
      preferredTransport: 'Walk',
      coordinateX: 0,
      coordinateY: 0,
    } as Recommendation)
  ) as Recommendation;

  const pkgRecs = getCanonicalRecommendations([cachedRec]);
  assert.equal(pkgRecs.length, 1);
  assert.equal(
    pkgRecs[0].image,
    futureCommissionedUrl,
    'Destination package builder must NOT revert signed Supabase approval to CANONICAL_PRIMARY_MEDIA_MAP'
  );

  // 9c. Publication media gate accepts signed Supabase approval
  const pubGate = validatePublicationMediaGate(pkgRecs);
  assert.equal(pubGate.valid, true, `Publication media gate unexpectedly blocked signed Supabase approval: ${pubGate.errors.join('; ')}`);

  // 9d. Unapproved drift on the same ID is STILL blocked even across packages
  const driftedRec: Recommendation = {
    ...cachedRec,
    image: 'https://unapproved-script.example.com/bad.jpg',
    mediaApproval: null,
  };
  const sanitizedPkgRecs = getCanonicalRecommendations([driftedRec]);
  assert.equal(sanitizedPkgRecs[0].image, CANONICAL_PRIMARY_MEDIA_MAP['7']);
  console.log('PASS [9]: Future Supabase-only approvals survive reload/cache, packages, and publication gate (while unapproved drift stays blocked)');
  passed++;

  // 10. Static Call-Site Audit: Every runtime caller of getApprovedPrimaryMedia passes 3 arguments (preserving mediaApproval)
  const runtimeCallSiteFiles = [
    'src/App.tsx',
    'src/lib/recommendationsLoader.ts',
    'src/lib/destinationPackageManager.ts',
    'src/lib/recommendationWorkflowService.ts',
    'src/components/EditorialCollectionViewer.tsx',
    'src/components/ExploreSignatureCollectionsSection.tsx',
  ];
  const extractCallArgs = (source: string, fnName: string): string[] => {
    const calls: string[] = [];
    const marker = `${fnName}(`;
    let idx = source.indexOf(marker);
    while (idx !== -1) {
      let depth = 0;
      let start = idx + marker.length;
      let end = start;
      for (let i = start; i < source.length; i++) {
        if (source[i] === '(') depth++;
        else if (source[i] === ')') {
          if (depth === 0) {
            end = i;
            break;
          }
          depth--;
        }
      }
      calls.push(source.slice(start, end));
      idx = source.indexOf(marker, end + 1);
    }
    return calls;
  };

  for (const relPath of runtimeCallSiteFiles) {
    const src = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
    const callArgsList = extractCallArgs(src, 'getApprovedPrimaryMedia');
    assert.ok(callArgsList.length > 0, `Expected getApprovedPrimaryMedia call(s) in ${relPath}`);
    for (const argStr of callArgsList) {
      // Verify 3rd argument (mediaApproval / effectiveMediaApproval / persistedMediaApproval / extractPersistedMediaApproval) is present
      assert.ok(
        /mediaApproval|MediaApproval|extractPersistedMediaApproval/.test(argStr),
        `Missing 3rd mediaApproval argument in ${relPath}: getApprovedPrimaryMedia(${argStr})`
      );
    }
  }
  console.log(`PASS [10]: All runtime callers across ${runtimeCallSiteFiles.length} core files forward mediaApproval (zero silent static-map overrides)`);
  passed++;

  // 11. Serbia Curated Supabase Storage CDN Resolution (Web + iOS compatibility)
  const expectedCuratedCdn =
    'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_104_vratna_natural_bridges_p2b.webp';
  assert.equal(
    getDirectStaticImageUrl('/media/serbia-curated/rs_104_vratna_natural_bridges_p2b.webp'),
    expectedCuratedCdn
  );
  assert.equal(
    getOptimizedImageUrl('/media/serbia-curated/rs_104_vratna_natural_bridges_p2b.webp'),
    expectedCuratedCdn
  );
  const fullHttpsCdn =
    'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_pkg_028_kovacica_ateliers_p2c_v2.webp';
  assert.equal(getOptimizedImageUrl(fullHttpsCdn), fullHttpsCdn);
  console.log('PASS [11]: /media/serbia-curated/* resolves to canonical Supabase Storage CDN & full HTTPS URLs pass through for published iOS');
  passed++;

  console.log(`\nALL ${passed}/11 PHASE 1C/1D MEDIA PRECEDENCE, PERSISTENCE & CDN TESTS PASSED.`);
}

runTests();
