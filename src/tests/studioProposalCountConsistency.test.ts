/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Studio proposal count consistency verification.
 * Confirms StudioDashboard and StudioEditorialReview align with the authoritative
 * Supabase proposal loader used by StudioPassportReviewView, preserve country isolation,
 * deduplicate by id, fail closed when online errors occur, avoid polling, and preserve
 * non-Supabase local simulator behaviour.
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {
  adaptPersistentProposalToUi,
  fetchAuthoritativeProposals,
  type PartnerRecommendationProposal,
} from '../lib/partnerProposalService';
import { isPartnerProposalForCountry } from '../lib/destinationIsolation';
import { aggregateCuratorTasks } from '../lib/curatorTaskService';
import { safeStorage } from '../lib/safeStorage';
import type { PersistentPartnerProposal } from '../types/proposal';

let passed = 0;
let failed = 0;

function check(id: string, name: string, fn: () => void | Promise<void>) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      console.log(`PASS [${id}] ${name}`);
      passed += 1;
    })
    .catch((err: any) => {
      console.error(`FAIL [${id}] ${name}: ${err?.message || String(err)}`);
      failed += 1;
    });
}

function dedupeAndAdapt(rows: PersistentPartnerProposal[]): PartnerRecommendationProposal[] {
  const deduped = new Map<string, PartnerRecommendationProposal>();
  for (const rawProposal of rows) {
    const adapted = adaptPersistentProposalToUi(rawProposal);
    if (adapted.id && !deduped.has(adapted.id)) {
      deduped.set(adapted.id, adapted);
    }
  }
  return Array.from(deduped.values());
}

async function main() {
  const dashboardSrc = fs.readFileSync(
    path.resolve('src/components/studio/StudioDashboard.tsx'),
    'utf8'
  );
  const editorialSrc = fs.readFileSync(
    path.resolve('src/components/studio/StudioEditorialReview.tsx'),
    'utf8'
  );

  await check('SPCC-01', 'StudioDashboard and StudioEditorialReview use fetchAuthoritativeProposals without local-only reads', () => {
    for (const [label, src] of [
      ['StudioDashboard.tsx', dashboardSrc],
      ['StudioEditorialReview.tsx', editorialSrc],
    ] as const) {
      assert.equal(src.includes('getPartnerRecommendationProposals'), false, `${label} must not call getPartnerRecommendationProposals`);
      assert.equal(src.includes("fetchAuthoritativeProposals('all', token)"), true, `${label} must call fetchAuthoritativeProposals('all', token)`);
      assert.equal(src.includes('adaptPersistentProposalToUi'), true, `${label} must use adaptPersistentProposalToUi`);
      assert.equal(src.includes('isPartnerProposalForCountry('), true, `${label} must preserve country isolation`);
      assert.equal(src.includes('new Map<string, PartnerRecommendationProposal>()'), true, `${label} must deduplicate proposals by id`);
      assert.equal(src.includes('setInterval('), false, `${label} must not introduce polling`);
      assert.equal(src.includes('idemo_partner_proposals_updated'), true, `${label} must listen for proposal update events`);
      assert.equal(src.includes("navigator.onLine === false"), true, `${label} must fail closed online and preserve in-memory state only offline`);
    }
    assert.equal(
      dashboardSrc.includes("activeCountryCode === 'RS' && pendingProposals.length > 0"),
      false,
      'StudioDashboard pending notice must reflect any active country scoped proposals'
    );
  });

  const baseTimestamp = new Date().toISOString();
  const sampleRemoteRows: PersistentPartnerProposal[] = [
    {
      id: 'prop-rs-pending-1',
      proposal_type: 'NEW_RECOMMENDATION',
      partner_id: 'partner-rs-1',
      partner_code: 'RS01',
      partner_name: 'Danube River Guide',
      proposed_rec_payload: {
        title: 'Belgrade Quiet Terrace',
        category: 'Food',
        location: 'Belgrade, Serbia',
        description: 'A calm courtyard overlooking the Sava.',
        countryId: 'serbia',
        countryCode: 'RS',
      } as any,
      rationale: 'Local hidden spot',
      origin: 'PARTNER_SUBMISSION',
      review_state: 'pending_review',
      revision: 1,
      curator_locked: false,
      created_at: baseTimestamp,
      updated_at: baseTimestamp,
    },
    // Duplicate of prop-rs-pending-1 (e.g., returned across merged query or repeated event)
    {
      id: 'prop-rs-pending-1',
      proposal_type: 'NEW_RECOMMENDATION',
      partner_id: 'partner-rs-1',
      partner_code: 'RS01',
      partner_name: 'Danube River Guide',
      proposed_rec_payload: {
        title: 'Belgrade Quiet Terrace',
        category: 'Food',
        location: 'Belgrade, Serbia',
        description: 'A calm courtyard overlooking the Sava.',
        countryId: 'serbia',
        countryCode: 'RS',
      } as any,
      rationale: 'Local hidden spot',
      origin: 'PARTNER_SUBMISSION',
      review_state: 'pending_review',
      revision: 1,
      curator_locked: false,
      created_at: baseTimestamp,
      updated_at: baseTimestamp,
    },
    {
      id: 'prop-rs-under-review-1',
      proposal_type: 'PACKAGE',
      partner_id: 'partner-rs-2',
      partner_code: 'RS02',
      partner_name: 'Novi Sad Walks',
      proposed_rec_payload: {
        title: 'Fruska Gora Monastery Loop',
        category: 'Travel',
        location: 'Novi Sad, Serbia',
        description: 'Half-day curated loop.',
        countryId: 'serbia',
        countryCode: 'RS',
      } as any,
      rationale: 'Slow morning itinerary',
      origin: 'PARTNER_SUBMISSION',
      review_state: 'under_review',
      revision: 2,
      curator_locked: false,
      created_at: baseTimestamp,
      updated_at: baseTimestamp,
    },
    {
      id: 'prop-rs-approved-1',
      proposal_type: 'NEW_RECOMMENDATION',
      partner_id: 'partner-rs-1',
      partner_code: 'RS01',
      partner_name: 'Danube River Guide',
      proposed_rec_payload: {
        title: 'Already Approved Place',
        category: 'Nature',
        location: 'Belgrade, Serbia',
        description: 'Approved already.',
        countryId: 'serbia',
        countryCode: 'RS',
      } as any,
      rationale: 'Done',
      origin: 'PARTNER_SUBMISSION',
      review_state: 'curator_approved',
      revision: 3,
      curator_locked: true,
      created_at: baseTimestamp,
      updated_at: baseTimestamp,
    },
    {
      id: 'prop-rs-rejected-1',
      proposal_type: 'NEW_RECOMMENDATION',
      partner_id: 'partner-rs-1',
      partner_code: 'RS01',
      partner_name: 'Danube River Guide',
      proposed_rec_payload: {
        title: 'Rejected Place',
        category: 'Nature',
        location: 'Belgrade, Serbia',
        description: 'Rejected.',
        countryId: 'serbia',
        countryCode: 'RS',
      } as any,
      rationale: 'No',
      origin: 'PARTNER_SUBMISSION',
      review_state: 'curator_rejected',
      revision: 2,
      curator_locked: true,
      created_at: baseTimestamp,
      updated_at: baseTimestamp,
    },
    {
      id: 'prop-hr-pending-1',
      proposal_type: 'NEW_RECOMMENDATION',
      partner_id: 'partner-hr-1',
      partner_code: 'HR01',
      partner_name: 'Istria Host',
      proposed_rec_payload: {
        title: 'Rovinj Morning Cove',
        category: 'Nature',
        location: 'Rovinj, Croatia',
        description: 'Quiet pebble cove at dawn.',
        countryId: 'croatia',
        countryCode: 'HR',
      } as any,
      rationale: 'Calm early swim',
      origin: 'PARTNER_SUBMISSION',
      review_state: 'pending_review',
      revision: 1,
      curator_locked: false,
      created_at: baseTimestamp,
      updated_at: baseTimestamp,
    },
  ];

  await check('SPCC-02', 'Deduplication prevents duplicate proposal IDs and counts only pending states', () => {
    const adapted = dedupeAndAdapt(sampleRemoteRows);
    assert.equal(adapted.length, 5, 'Duplicate prop-rs-pending-1 must be collapsed to 1');

    const rsProposals = adapted.filter((p) => isPartnerProposalForCountry('serbia' as any, p as any));
    assert.equal(rsProposals.length, 4, 'Serbia must see 4 unique RS proposals and 0 HR proposals');

    const rsPending = rsProposals.filter(
      (p) =>
        p.status === 'AGENT_007_PENDING' ||
        p.status === 'AGENT_007_RECOMMENDED' ||
        (p as any).curatorReviewStatus === 'PENDING'
    );
    assert.equal(rsPending.length, 2, 'Serbia pending count must equal 2 (pending_review + under_review)');

    const rsTasks = aggregateCuratorTasks({
      recommendations: [],
      editorialStatuses: {},
      partnerQueue: [],
      proposals: rsProposals,
    });
    const rsProposalTasks = rsTasks.filter((t) => t.entityType === 'proposal');
    assert.equal(rsProposalTasks.length, 2, 'CuratorAttentionRadar proposal task count must match pending count (2)');
  });

  await check('SPCC-03', 'Country isolation keeps Croatia proposals isolated from Serbia', () => {
    const adapted = dedupeAndAdapt(sampleRemoteRows);
    const hrProposals = adapted.filter((p) => isPartnerProposalForCountry('croatia' as any, p as any));
    assert.equal(hrProposals.length, 1);
    assert.equal(hrProposals[0].id, 'prop-hr-pending-1');

    const hrTasks = aggregateCuratorTasks({
      recommendations: [],
      editorialStatuses: {},
      partnerQueue: [],
      proposals: hrProposals,
    });
    assert.equal(hrTasks.filter((t) => t.entityType === 'proposal').length, 1);
  });

  await check('SPCC-04', 'Non-Supabase local simulator continues to work through fetchAuthoritativeProposals', async () => {
    const prevKey = 'idemo_partner_recommendation_proposals_v2';
    const previous = safeStorage.getItem(prevKey);
    try {
      safeStorage.setItem(
        prevKey,
        JSON.stringify([
          {
            id: 'local-sim-rs-1',
            partnerId: 'sim-partner-1',
            partnerCode: 'SIM01',
            partnerName: 'Local Sim Partner',
            partnerEmail: '',
            proposalType: 'NEW_RECOMMENDATION',
            title: 'Belgrade Sim Spot',
            category: 'Nature',
            location: 'Belgrade, Serbia',
            proposalReason: 'NEW_SPOT',
            description: 'Local simulator proposal for offline testing.',
            submittedAt: baseTimestamp,
            status: 'AGENT_007_RECOMMENDED',
          },
        ])
      );
      const res = await fetchAuthoritativeProposals('all', null);
      assert.equal(res.success, true);
      assert.equal(res.source, 'local_cache');
      const adapted = dedupeAndAdapt(res.proposals);
      assert.equal(adapted.some((p) => p.id === 'local-sim-rs-1'), true);
    } finally {
      if (previous === null) {
        safeStorage.removeItem(prevKey);
      } else {
        safeStorage.setItem(prevKey, previous);
      }
    }
  });

  console.log(`\nSummary: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

void main();
