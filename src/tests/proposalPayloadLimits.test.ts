/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildAuthoritativeProposalPayload,
  validateProposalSubmissionInput,
} from '../lib/partnerProposalService';
import { isSafeProposalImageRef } from '../lib/proposalImageOptimizer';

const REPO_ROOT = process.cwd();

function runTests() {
  let suites = 0;

  // 1. Verify new Supabase alignment migration raises limits and preserves security invariants
  const migrationPath = path.join(
    REPO_ROOT,
    'supabase/migrations/20261206000000_increase_partner_proposal_limits.sql'
  );
  const sql = fs.readFileSync(migrationPath, 'utf8');
  assert.ok(sql.includes('CREATE OR REPLACE FUNCTION public.submit_partner_recommendation_proposal_secure'), 'Must update submit_partner_recommendation_proposal_secure');
  assert.ok(sql.includes('4194304'), 'Must increase JSONB payload cap to 4MB (4194304 bytes)');
  assert.ok(sql.includes('v_recent_count >= 50'), 'Must increase 24-hour partner rate limit to 50');
  assert.ok(sql.includes('LENGTH(v_description) > 10000'), 'Must increase description max length to 10000 chars');
  assert.ok(sql.includes("SET search_path = ''"), 'Must enforce empty search_path on SECURITY DEFINER RPC');
  assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.submit_partner_recommendation_proposal_secure'), 'Must keep EXECUTE revoked from PUBLIC/anon/authenticated');
  assert.ok(sql.includes('GRANT EXECUTE ON FUNCTION public.submit_partner_recommendation_proposal_secure(UUID, VARCHAR, JSONB, TEXT) TO service_role'), 'Must grant EXECUTE to service_role');
  assert.ok(sql.includes("data:image/svg%"), 'Must reject SVG data URIs in image fields');
  assert.ok(sql.includes("javascript:%"), 'Must reject javascript: URIs');
  suites++;

  // 2. Verify Edge Function /proposals/submit body size guard and auth intact
  const edgePath = path.join(REPO_ROOT, 'supabase/functions/editorial_workflow_engine/index.ts');
  const edgeSrc = fs.readFileSync(edgePath, 'utf8');
  assert.ok(edgeSrc.includes('PAYLOAD_TOO_LARGE') && edgeSrc.includes('5 * 1024 * 1024'), 'Edge Function must enforce 5MB body cap with 413 PAYLOAD_TOO_LARGE');
  assert.ok(edgeSrc.includes('validate_partner_session'), 'Edge Function must preserve server-side partner session validation');
  suites++;

  // 3. Verify image URI firewall
  assert.equal(isSafeProposalImageRef('https://cdn.example.com/monastery.jpg'), true);
  assert.equal(isSafeProposalImageRef('/assets/images/monastery.webp'), true);
  assert.equal(isSafeProposalImageRef('recommendation-media/monastery.jpg'), true);
  assert.equal(isSafeProposalImageRef('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(isSafeProposalImageRef('data:image/webp;base64,UklGRh4AAABXRUJQ'), true);
  assert.equal(isSafeProposalImageRef('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), false, 'SVG data URI must be rejected');
  assert.equal(isSafeProposalImageRef('javascript:alert(1)'), false, 'javascript: URI must be rejected');
  assert.equal(isSafeProposalImageRef('https://example.com/<script>alert(1)</script>'), false, 'Embedded script tag must be rejected');
  suites++;

  // 4. Verify client-side validation aligns with expanded limits and blocks unsafe images
  const longDesc = 'Authentic monastic heritage nestled in the wooded gorge of western Serbia. '.repeat(110); // ~8,030 chars
  assert.ok(longDesc.length > 5000 && longDesc.length < 10000);
  const longValid = validateProposalSubmissionInput({
    title: 'Manastir Rača',
    description: longDesc,
    category: 'Culture',
    location: 'Bajina Bašta, Tara',
    imageUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
  });
  assert.equal(longValid.valid, true, 'Descriptions up to 10,000 chars with raster JPEG data URL must pass');

  const unsafeImg = validateProposalSubmissionInput({
    title: 'Manastir Rača',
    description: 'Historic medieval monastery at the foot of Tara mountain.',
    category: 'Culture',
    location: 'Bajina Bašta',
    imageUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
  });
  assert.equal(unsafeImg.valid, false, 'Unsafe SVG attachment must be blocked');
  suites++;

  // 5. Verify wire payload deduplication eliminates duplicate base64 photo copies
  const sampleDataUri = 'data:image/jpeg;base64,' + 'A'.repeat(120_000);
  const singlePayload = buildAuthoritativeProposalPayload({
    partnerId: 'partner-1',
    partnerCode: 'UNO1',
    partnerName: 'Uno Serbia',
    partnerEmail: 'uno@idemo.group',
    proposalType: 'NEW_RECOMMENDATION',
    title: 'Manastir Rača',
    category: 'Culture',
    location: 'Tara',
    proposalReason: 'NEW_SPOT',
    description: 'Historic medieval monastery surrounded by beech forest and mountain stream.',
    imageUrl: sampleDataUri,
    images: [sampleDataUri],
  });
  assert.equal(singlePayload.imageUrl, sampleDataUri, 'Primary imageUrl must be preserved');
  assert.equal(singlePayload.images, undefined, 'Single duplicate image must NOT be sent twice in images[]');
  assert.ok(JSON.stringify(singlePayload).length < 130_000, 'Deduplicated single-photo payload must stay compact (~1x photo size, not 2x)');

  const photo1 = 'data:image/jpeg;base64,' + 'B'.repeat(40_000);
  const photo2 = 'data:image/jpeg;base64,' + 'C'.repeat(40_000);
  const collage = 'data:image/jpeg;base64,' + 'D'.repeat(50_000);
  const packagePayload = buildAuthoritativeProposalPayload({
    partnerId: 'partner-1',
    partnerCode: 'UNO1',
    partnerName: 'Uno Serbia',
    partnerEmail: 'uno@idemo.group',
    proposalType: 'PACKAGE',
    title: 'Tara & Drina Full Day',
    category: 'Travel',
    location: 'Western Serbia',
    proposalReason: 'EXPERTISE',
    description: 'Full-day guided journey across Tara viewpoints, Rača Monastery, and Drina river.',
    imageUrl: collage,
    collageImageUrl: collage,
    images: [photo1, photo2],
  });
  assert.equal(packagePayload.imageUrl, collage, 'Package imageUrl must hold collage');
  assert.equal(packagePayload.collageImageUrl, undefined, 'Duplicate collageImageUrl identical to imageUrl must not be sent twice');
  assert.deepEqual(packagePayload.images, [photo1, photo2], 'Multi-photo package must preserve all distinct stop photos');
  suites++;

  console.log(`PASS: proposalPayloadLimits.test.ts (${suites} suites verified)`);
}

runTests();
