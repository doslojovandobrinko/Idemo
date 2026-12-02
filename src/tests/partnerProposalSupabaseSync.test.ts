/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  validateProposalSubmissionInput,
  evaluateProposalCreatorReadiness,
  submitPartnerRecommendationProposal,
  fetchAuthoritativeProposals,
  curatorDecideProposalAction,
} from '../lib/partnerProposalService';
import { aggregateCuratorTasks } from '../lib/curatorTaskService';

const REPO_ROOT = process.cwd();

async function runTests() {
  let suites = 0;

  // 1. SQL Migration Contract & Security Model Verification
  const migrationPath = path.join(
    REPO_ROOT,
    'supabase/migrations/20261202000000_authoritative_partner_proposal_submission_and_fetch.sql'
  );
  const sql = fs.readFileSync(migrationPath, 'utf8');
  assert.ok(sql.includes('partner_id UUID NOT NULL REFERENCES public.partners(id)'), 'partner_proposals.partner_id must be UUID FK to public.partners(id)');
  assert.ok(sql.includes("SET search_path = ''"), 'All SECURITY DEFINER RPCs must set empty search_path');
  assert.ok(!sql.includes('SET search_path = public'), 'Migration must never use non-empty search_path');
  assert.ok(sql.includes('CREATE OR REPLACE FUNCTION public.submit_partner_recommendation_proposal_secure'), 'Submit RPC must exist');
  assert.ok(sql.includes('CREATE OR REPLACE FUNCTION public.fetch_authoritative_partner_proposals_secure'), 'Fetch RPC must exist');
  assert.ok(sql.includes('CREATE OR REPLACE FUNCTION public.curator_decide_proposal_secure'), 'Decide RPC must exist');
  assert.ok(sql.includes('RATE_LIMIT_EXCEEDED'), 'Partner proposal submission must enforce rate limiting');
  assert.ok(sql.includes('submit_recommendation_create_secure'), 'Approved NEW_RECOMMENDATION/PACKAGE proposals must enqueue governed editorial draft (never auto-publish)');
  assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.submit_partner_recommendation_proposal_secure'), 'Submit RPC must revoke PUBLIC/anon/authenticated execute');
  suites++;

  // 2. Edge Function Security & Route Contract Verification
  const edgePath = path.join(REPO_ROOT, 'supabase/functions/editorial_workflow_engine/index.ts');
  const edgeSrc = fs.readFileSync(edgePath, 'utf8');
  assert.ok(edgeSrc.includes('pathname.endsWith("/proposals/submit")'), 'Edge Function must expose /proposals/submit');
  assert.ok(edgeSrc.includes('x-partner-session') && edgeSrc.includes('validate_partner_session'), '/proposals/submit must authenticate via server-side validate_partner_session');
  assert.ok(edgeSrc.includes('pathname.endsWith("/admin/proposals")'), 'Edge Function must expose /admin/proposals');
  assert.ok(edgeSrc.includes('pathname.endsWith("/admin/proposals/decide")'), 'Edge Function must expose /admin/proposals/decide');
  suites++;

  // 3. Payload Firewall & Readiness Rubric Verification
  const xssAttempt = validateProposalSubmissionInput({
    title: 'Danube Gorge',
    description: '<script>alert(1)</script> Scenic viewpoint over the river.',
    category: 'Nature',
    location: 'Djerdap',
  });
  assert.equal(xssAttempt.valid, false, 'XSS script injection must be rejected');

  const secretAttempt = validateProposalSubmissionInput({
    title: 'Danube Gorge',
    description: 'Contact with Bearer secret_token_12345 for access.',
    category: 'Nature',
    location: 'Djerdap',
  });
  assert.equal(secretAttempt.valid, false, 'Credential/token leakage must be rejected');

  const validInput = validateProposalSubmissionInput({
    title: 'Golubac Sunrise Overlook',
    description: 'Quiet stone viewpoint above the Danube gorge with clear morning visibility and local guide access.',
    category: 'Nature',
    location: 'Golubac, Eastern Serbia',
  });
  assert.equal(validInput.valid, true, 'Clean proposal input must pass validation');

  const readyCheck = evaluateProposalCreatorReadiness({
    title: 'Golubac Sunrise Overlook',
    category: 'Nature',
    location: 'Golubac',
    description: 'Quiet stone viewpoint above the Danube gorge with clear morning visibility.',
    imageUrl: 'https://example.com/golubac.jpg',
  });
  assert.equal(readyCheck.isCreatorReady, true, 'Complete proposal with photo must be Creator-ready');
  assert.equal(readyCheck.passedCount, 5);

  const incompleteCheck = evaluateProposalCreatorReadiness({
    title: 'Golubac Sunrise Overlook',
    category: 'Nature',
    location: 'Golubac',
    description: 'Quiet stone viewpoint above the Danube gorge with clear morning visibility.',
  });
  assert.equal(incompleteCheck.isCreatorReady, false, 'Proposal without photo must NOT be marked Creator-ready');
  suites++;

  // 4. curatorTaskService.ts publishable property fix verification
  const publishableRec: any = {
    id: 'REC-READY-01',
    title: 'Uvac Canyon Boat Trail',
    category: 'Nature',
    shortDescription: 'Calm morning boat ride along the Uvac river meanders.',
    provenance: { source: 'editorial', verificationStatus: 'VERIFIED' },
    publicationStatus: 'PUBLISHABLE',
  };
  const blockedRec: any = {
    id: 'REC-BLOCKED-01',
    title: 'Incomplete Draft',
    category: 'Nature',
    shortDescription: '',
    publicationStatus: 'DRAFT',
  };
  const tasks = aggregateCuratorTasks({
    recommendations: [publishableRec, blockedRec],
    editorialStatuses: {
      'REC-READY-01': 'CANDIDATE',
      'REC-BLOCKED-01': 'CANDIDATE',
    },
  });
  const readyTask = tasks.find((t) => t.targetId === 'REC-READY-01');
  const blockedTask = tasks.find((t) => t.targetId === 'REC-BLOCKED-01');
  assert.ok(readyTask, 'Publishable candidate must produce a READY_FOR_CREATOR task');
  assert.equal(readyTask?.issueType, 'READY_FOR_CREATOR');
  assert.equal(readyTask?.isCreatorReady, true);
  assert.ok(blockedTask, 'Incomplete candidate must produce a blocker task');
  assert.equal(blockedTask?.isCreatorReady, false);
  suites++;

  // 5. Security Hardening B — StudioAuthShell plaintext credential removal
  const authShellSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'src/components/studio/StudioAuthShell.tsx'),
    'utf8'
  );
  assert.ok(!authShellSrc.includes('!2006Isabella100!'), 'StudioAuthShell must NOT contain any plaintext password');
  assert.ok(!authShellSrc.includes('AUTHORIZED_STUDIO_PASSWORD'), 'StudioAuthShell must NOT define AUTHORIZED_STUDIO_PASSWORD');
  assert.ok(authShellSrc.includes('isSupabaseConfigured()'), 'StudioAuthShell must require Supabase Auth configuration');
  assert.ok(authShellSrc.includes('parseAndValidateStudioRole(data.user.app_metadata?.role)'), 'StudioAuthShell must derive Studio role strictly from Supabase app_metadata.role');
  suites++;

  // 6. Local offline preview proposal lifecycle roundtrip (when VITE_SUPABASE_URL is unset)
  const submitRes = await submitPartnerRecommendationProposal({
    partnerId: 'partner-test-uuid',
    partnerCode: 'UNO',
    partnerName: 'Uno Serbia Guide',
    partnerEmail: 'uno@example.com',
    proposalType: 'NEW_RECOMMENDATION',
    title: 'Tara Pine Terrace',
    category: 'Nature',
    location: 'Tara National Park',
    proposalReason: 'NEW_SPOT',
    description: 'Panoramic wooden terrace overlooking the Drina canyon with local forest trail access.',
    imageUrl: 'https://example.com/tara.jpg',
  });
  assert.equal(submitRes.success, true, 'Local offline preview submit should succeed cleanly');
  assert.equal(submitRes.syncedToSupabase, false, 'Must truthfully report syncedToSupabase=false when Supabase env is unset');
  assert.ok(submitRes.proposal?.id, 'Submitted proposal must have an ID');

  const fetched = await fetchAuthoritativeProposals('all');
  assert.equal(fetched.success, true);
  assert.ok(fetched.proposals.some((p) => p.id === submitRes.proposal?.id), 'Submitted proposal must be fetchable');

  const returned = await curatorDecideProposalAction(
    submitRes.proposal!.id,
    'reconsideration_requested',
    1,
    'Needs clearer photo'
  );
  assert.equal(returned.success, true, '1-tap Return decision must succeed');

  const rejected = await curatorDecideProposalAction(
    submitRes.proposal!.id,
    'curator_rejected',
    2,
    'Duplicate spot'
  );
  assert.equal(rejected.success, true, '1-tap Reject & Lock decision must succeed');
  suites++;

  console.log(`PASS: partnerProposalSupabaseSync.test.ts (${suites} suites verified)`);
}

runTests().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
