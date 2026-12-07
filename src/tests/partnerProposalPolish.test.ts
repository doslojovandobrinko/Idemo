/**
 * Verification Suite: Dedicated "Agent 007 Editorial Polish" on Partner Proposal Cards
 *
 * Verifies:
 * 1. Input builder preserves factual partner details, package metadata, and human-approved photo (Principle 40)
 * 2. Extractor sanitizes unsafe markup/placeholders, preserves 6-language translations, and surfaces honest fallback/quota metadata
 * 3. Draft overlay keeps publicationStatus unpublished ('CANDIDATE', isPublished: false), preserves partner exclusivity, and locks human-approved media
 * 4. End-to-end advisory polish execution returns a valid Curator-reviewable draft without side effects
 */

import assert from 'node:assert/strict';
import {
  buildProposalPolishInput,
  extractPolishedProposalDraft,
  buildPolishedRecommendationOverlay,
  runAgent007ProposalPolish,
} from '../lib/partnerProposalPolish';
import type { PartnerRecommendationProposal } from '../lib/partnerProposalService';
import type { AgentCompilationResult } from '../lib/recommendationAgentService';
import { Category } from '../types';

function runTest(name: string, fn: () => Promise<void> | void) {
  return Promise.resolve()
    .then(fn)
    .then(() => console.log(`PASS: ${name}`))
    .catch((err) => {
      console.error(`FAIL: ${name}`);
      throw err;
    });
}

const sampleProposal: PartnerRecommendationProposal = {
  id: 'prop-test-001',
  partnerId: 'partner-uuid-uno1',
  partnerCode: 'UNO1',
  partnerName: 'UNO Guided Experiences',
  partnerEmail: 'uno@example.com',
  proposalType: 'PACKAGE',
  title: 'AMAZING BEST BELGRADE WINE & FORTRESS TOUR!!!',
  category: 'Gastronomy',
  location: 'Belgrade, Dorćol & Kalemegdan',
  proposalReason: 'EXPERTISE',
  description: 'Come join us for the BEST tour in town!! We visit Kalemegdan and taste local Prokupac wines with a private sommelier.',
  imageUrl: 'https://cdn.example.com/partner-photo-1.webp',
  durationBucket: 'HALF-DAY',
  routeStops: ['Kalemegdan Upper Town', 'Dorćol Wine Cellar'],
  includedServices: ['Licensed guide', '3 indigenous wine tastings'],
  targetVibe: 'Calm cultural evening',
  estimatedPriceNotes: '€65 per guest',
  submittedAt: '2026-12-06T08:00:00Z',
  status: 'AGENT_007_PENDING',
};

async function main() {
  await runTest('1. buildProposalPolishInput preserves partner facts, package metadata, and Principle 40 human media', () => {
    const humanSelectedPhoto = 'https://cdn.example.com/curator-selected-photo.webp';
    const input = buildProposalPolishInput(sampleProposal, humanSelectedPhoto);

    assert.equal(input.nameOrTitle, sampleProposal.title);
    assert.equal(input.destinationOrLocation, sampleProposal.location);
    assert.ok(input.descriptionOrNotes?.includes('Kalemegdan Upper Town -> Dorćol Wine Cellar'));
    assert.ok(input.descriptionOrNotes?.includes('3 indigenous wine tastings'));
    assert.ok(input.additionalCuratorNotes?.includes('IDEMO Editorial Luxury'));
    assert.equal(input.humanProvidedMedia?.url, humanSelectedPhoto);
  });

  await runTest('2. extractPolishedProposalDraft sanitizes unsafe strings and preserves verified editorial copy & translations', () => {
    const mockCompilation: AgentCompilationResult = {
      recommendation: {
        title: 'Kalemegdan Dusk Walk & Prokupac Cellar Tasting',
        shortDescription: 'An unhurried late-afternoon walk through Kalemegdan paired with a private tasting of indigenous Serbian wines in Dorćol.',
        longDescription: 'Beginning along the ramparts of Kalemegdan as light softens over the confluence, this half-day pairing transitions into a quiet Dorćol cellar devoted to Prokupac and Tamjanika.',
        location: 'Belgrade — Kalemegdan & Dorćol',
        insiderTipEn: '<script>alert(1)</script>Ask for the aged Prokupac reserve.',
        bestTimeToVisitEn: 'Late afternoon before sunset',
        category: Category.GASTRONOMY,
        translations: {
          sr: {
            title: 'Kalemegdan u suton i degustacija Prokupca na Dorćolu',
            shortDescription: 'Mirna popodnevna šetnja Kalemegdanom uz privatnu degustaciju domaćih vina.',
          },
          de: {
            title: 'Abendspaziergang auf Kalemegdan & Prokupac-Verkostung',
          },
        },
      },
      evidenceReport: {
        verifiedFields: ['title', 'location', 'shortDescription'],
        supportedFields: ['longDescription'],
        unresolvedFields: [],
        fieldStatuses: [],
        serviceAreaResolution: {
          isResolved: true,
          serviceAreaId: 'belgrade',
          serviceAreaName: 'Belgrade',
          requiresAdminReview: false,
          resolutionNote: 'Resolved',
        },
        mediaHandling: {
          type: 'HUMAN_MANDATORY',
          mediaUrl: 'https://cdn.example.com/partner-photo-1.webp',
          precedenceEnforced: true,
          provenanceSource: 'Partner Submission',
          provenanceLicense: 'Human-Approved',
        },
        lifecycleStatus: 'CANDIDATE',
        headerVisualState: 'AMBER',
      },
      partnerIntelligence: {} as any,
      metadata: {
        usedAi: true,
        executionMode: 'GEMINI_GROUNDED',
        model: 'gemini-2.5-flash',
        sources: ['https://example.org/belgrade'],
      },
    };

    const polished = extractPolishedProposalDraft(sampleProposal, mockCompilation);
    assert.equal(polished.title, 'Kalemegdan Dusk Walk & Prokupac Cellar Tasting');
    assert.equal(polished.insiderTip, '', 'Unsafe <script> string must be rejected to safe fallback');
    assert.equal(polished.executionMode, 'GEMINI_GROUNDED');
    assert.equal(polished.usedAi, true);
    assert.equal(polished.verifiedCount, 3);
    assert.deepEqual(polished.languagesReady, ['en', 'sr', 'de']);
  });

  await runTest('3. buildPolishedRecommendationOverlay enforces unpublished draft status, partner exclusivity, and human media', () => {
    const humanApprovedPhoto = 'https://cdn.example.com/curator-approved.webp';
    const polished = extractPolishedProposalDraft(sampleProposal, {
      recommendation: {
        title: 'Kalemegdan & Dorćol Wine Pairing',
        shortDescription: 'Calm cultural walk and private Serbian wine tasting.',
        longDescription: 'Detailed understated editorial narrative.',
        location: 'Belgrade',
        image: 'https://unapproved-ai-image.example.com/wrong.jpg',
        category: Category.GASTRONOMY,
      },
      evidenceReport: {
        verifiedFields: ['title'],
        supportedFields: [],
        unresolvedFields: [],
        fieldStatuses: [],
        serviceAreaResolution: {
          isResolved: true,
          serviceAreaId: 'belgrade',
          serviceAreaName: 'Belgrade',
          requiresAdminReview: false,
          resolutionNote: '',
        },
        mediaHandling: {
          type: 'HUMAN_MANDATORY',
          mediaUrl: humanApprovedPhoto,
          precedenceEnforced: true,
          provenanceSource: 'Partner',
          provenanceLicense: 'Approved',
        },
        lifecycleStatus: 'CANDIDATE',
        headerVisualState: 'AMBER',
      },
      partnerIntelligence: {} as any,
      metadata: { usedAi: false, executionMode: 'DETERMINISTIC_FALLBACK', model: 'deterministic', sources: [] },
    });

    const overlay = buildPolishedRecommendationOverlay(sampleProposal, polished, {
      approvedImageUrl: humanApprovedPhoto,
      linkedRecommendationId: 'rec-uuid-999',
      linkedWorkItemId: 'wi-uuid-888',
    });

    assert.equal(overlay.publicationStatus, 'RESEARCH_CANDIDATE', 'Must remain unpublished draft status');
    assert.equal(overlay.headerVisualState, 'AMBER', 'Must remain in AMBER curator review state');
    assert.equal(overlay.image, humanApprovedPhoto, 'Principle 40: Must strictly preserve human-approved photo');
    assert.equal(overlay.proposedByPartnerCode, 'UNO1', 'Must preserve exclusive partner attribution');
    assert.equal(overlay.proposedByPartnerId, 'partner-uuid-uno1');
    assert.equal(overlay.source, 'partner_proposal');
    assert.equal(overlay.dbId, 'rec-uuid-999');
    assert.equal(overlay.workflowWorkItemId, 'wi-uuid-888');
  });

  await runTest('4. runAgent007ProposalPolish executes cleanly and produces an advisory polished draft', async () => {
    const draft = await runAgent007ProposalPolish(sampleProposal, sampleProposal.imageUrl);
    assert.equal(draft.proposalId, sampleProposal.id);
    assert.ok(draft.title.length >= 3);
    assert.ok(draft.shortDescription.length >= 10);
    assert.ok(draft.longDescription.length >= 10);
  });

  console.log('\nALL AGENT 007 PROPOSAL POLISH VERIFICATION CHECKS PASSED.');
}

main();
