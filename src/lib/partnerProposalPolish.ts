/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO AGENT 007 EDITORIAL POLISH — PARTNER PROPOSAL HELPER
 * Reuses the governed server-side Agent 007 compilation pipeline to rewrite partner
 * proposal wording into IDEMO's calm, understated editorial luxury standard while
 * strictly enforcing:
 * - Principle 40: Human-only media approval (never replaces partner/curator photo)
 * - Governance Rule 8–10: Server-side AI only, schema-validated, never auto-published
 */

import type { Recommendation, Category } from '../types';
import type { PartnerRecommendationProposal } from './partnerProposalService';
import {
  compileRecommendationProposal,
  type AgentCompilationResult,
  type AgentProposalInput,
} from './recommendationAgentService';

const FORBIDDEN_OUTPUT_PATTERN = /<script|javascript:|Bearer\s|AIzaSy|BEGIN PRIVATE KEY/i;
const PLACEHOLDER_MARKER = '[Unresearched Structural Draft]';

export interface Agent007PolishedProposalDraft {
  proposalId: string;
  polishedAt: string;
  title: string;
  shortDescription: string;
  longDescription: string;
  location: string;
  insiderTip: string;
  bestTimeToVisit: string;
  duration: string;
  estimatedCost: string;
  translations: Record<string, any>;
  coordinates?: { lat: number; lng: number };
  coordinateX?: number;
  coordinateY?: number;
  practicalInfo?: Recommendation['practicalInfo'];
  serviceAreaId?: string;
  category?: string;
  usedAi: boolean;
  executionMode: 'GEMINI_GROUNDED' | 'DETERMINISTIC_FALLBACK';
  model: string;
  quotaExceeded: boolean;
  fallbackReason?: string;
  verifiedCount: number;
  supportedCount: number;
  unresolvedCount: number;
  languagesReady: string[];
  rawCompilation: AgentCompilationResult;
}

function sanitizePolishedText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(PLACEHOLDER_MARKER, '').trim();
  if (!cleaned || FORBIDDEN_OUTPUT_PATTERN.test(cleaned)) {
    return fallback;
  }
  return cleaned.slice(0, maxLen);
}

/**
 * Builds the governed Agent 007 input from a Partner Recommendation Proposal.
 * Preserves all factual partner context (stops, vibe, duration, inclusions) and passes
 * the human-selected photo as HUMAN_MANDATORY so media is never replaced automatically.
 */
export function buildProposalPolishInput(
  proposal: PartnerRecommendationProposal,
  approvedImageUrl?: string
): AgentProposalInput {
  const detailLines: string[] = [];
  if (proposal.description?.trim()) {
    detailLines.push(`Partner submission: ${proposal.description.trim()}`);
  }
  if (proposal.proposalType === 'PACKAGE') {
    if (proposal.durationBucket) detailLines.push(`Duration bucket: ${proposal.durationBucket}`);
    if (proposal.routeStops?.length) detailLines.push(`Route stops: ${proposal.routeStops.join(' -> ')}`);
    if (proposal.includedServices?.length) detailLines.push(`Included services: ${proposal.includedServices.join(', ')}`);
    if (proposal.targetVibe) detailLines.push(`Target vibe: ${proposal.targetVibe}`);
    if (proposal.estimatedPriceNotes) detailLines.push(`Partner price notes: ${proposal.estimatedPriceNotes}`);
  }
  if (proposal.highlights?.length) {
    detailLines.push(`Highlights: ${proposal.highlights.join('; ')}`);
  }

  const effectiveMedia = (approvedImageUrl || proposal.collageImageUrl || proposal.imageUrl || proposal.images?.[0] || '').trim();

  return {
    nameOrTitle: (proposal.title || 'Serbia Experience').trim(),
    destinationOrLocation: (proposal.location || 'Serbia').trim(),
    descriptionOrNotes: detailLines.join('\n'),
    additionalCuratorNotes: [
      'IDEMO EDITORIAL POLISH DIRECTIVE:',
      'Rewrite the partner submission into IDEMO Editorial Luxury standard: calm, literal, authoritative, understated, zero marketing hype or exclamation marks.',
      'Preserve all factual details (location, route stops, duration, inclusions, and genuine local value) without inventing unverified claims.',
      `Category context: ${proposal.category || 'Culture'}. Submitted by partner ${proposal.partnerCode} (${proposal.partnerName}).`,
    ].join(' '),
    humanProvidedMedia: effectiveMedia
      ? {
          url: effectiveMedia,
          source: `Partner Submission (${proposal.partnerCode})`,
          license: 'Human-Approved Partner Media (Principle 40)',
          altText: (proposal.title || 'Serbia Experience').trim(),
        }
      : undefined,
  };
}

/**
 * Schema-validates and extracts a Curator-reviewable editorial polish object
 * from an Agent 007 compilation result.
 */
export function extractPolishedProposalDraft(
  proposal: PartnerRecommendationProposal,
  result: AgentCompilationResult
): Agent007PolishedProposalDraft {
  const rec = result.recommendation || {};
  const meta = result.metadata;

  const fallbackTitle = (proposal.title || '').trim();
  const fallbackDesc = (proposal.description || '').trim();
  const fallbackLoc = (proposal.location || 'Serbia').trim();

  const title = sanitizePolishedText(rec.title, fallbackTitle, 240);
  const shortDescription = sanitizePolishedText(rec.shortDescription, fallbackDesc.slice(0, 260), 420);
  const longDescription = sanitizePolishedText(rec.longDescription, fallbackDesc, 4000);
  const location = sanitizePolishedText(rec.location, fallbackLoc, 200);
  const insiderTip = sanitizePolishedText(
    rec.insiderTipEn ?? (rec as Record<string, unknown>).insiderTip,
    '',
    600
  );
  const bestTimeToVisit = sanitizePolishedText(
    rec.bestTimeToVisitEn ?? (rec as Record<string, unknown>).bestTimeToVisit,
    '',
    200
  );
  const duration = sanitizePolishedText(rec.duration, proposal.durationBucket || '', 120);
  const estimatedCost = sanitizePolishedText(rec.estimatedCost, proposal.estimatedPriceNotes || '', 160);

  const translations: Record<string, any> = {};
  if (rec.translations && typeof rec.translations === 'object') {
    for (const [lang, entry] of Object.entries(rec.translations)) {
      if (entry && typeof entry === 'object') {
        const e = entry as Record<string, unknown>;
        const cleanedEntry: Record<string, string> = {};
        for (const field of ['title', 'shortDescription', 'longDescription', 'location', 'insiderTip', 'bestTimeToVisit']) {
          const val = sanitizePolishedText(e[field], '', field === 'longDescription' ? 4000 : 600);
          if (val) cleanedEntry[field] = val;
        }
        if (Object.keys(cleanedEntry).length > 0) {
          translations[lang] = cleanedEntry;
        }
      }
    }
  }

  const languagesReady = Array.from(new Set(['en', ...Object.keys(translations)]));
  const quotaExceeded = Boolean(
    meta?.quotaExceeded ||
      meta?.classification === 'GEMINI_QUOTA_EXCEEDED' ||
      meta?.fallbackReason?.includes('429') ||
      meta?.fallbackReason?.includes('RESOURCE_EXHAUSTED')
  );

  return {
    proposalId: proposal.id,
    polishedAt: new Date().toISOString(),
    title,
    shortDescription,
    longDescription,
    location,
    insiderTip,
    bestTimeToVisit,
    duration,
    estimatedCost,
    translations,
    coordinates: rec.coordinates,
    coordinateX: typeof rec.coordinateX === 'number' ? rec.coordinateX : undefined,
    coordinateY: typeof rec.coordinateY === 'number' ? rec.coordinateY : undefined,
    practicalInfo: rec.practicalInfo,
    serviceAreaId: rec.serviceAreaId,
    category: rec.category ? String(rec.category) : proposal.category,
    usedAi: Boolean(meta?.usedAi) && !quotaExceeded,
    executionMode:
      meta?.executionMode === 'GEMINI_GROUNDED' && !quotaExceeded
        ? 'GEMINI_GROUNDED'
        : 'DETERMINISTIC_FALLBACK',
    model: meta?.model || 'deterministic_semantic_engine',
    quotaExceeded,
    fallbackReason: meta?.fallbackReason,
    verifiedCount: result.evidenceReport?.verifiedFields?.length || 0,
    supportedCount: result.evidenceReport?.supportedFields?.length || 0,
    unresolvedCount: result.evidenceReport?.unresolvedFields?.length || 0,
    languagesReady,
    rawCompilation: result,
  };
}

/**
 * Executes server-side Agent 007 Editorial Polish for a Partner Recommendation Proposal.
 * Strictly advisory: returns a reviewable draft without altering proposal state or media.
 */
export async function runAgent007ProposalPolish(
  proposal: PartnerRecommendationProposal,
  approvedImageUrl?: string
): Promise<Agent007PolishedProposalDraft> {
  const input = buildProposalPolishInput(proposal, approvedImageUrl);
  const compilation = await compileRecommendationProposal(input);
  return extractPolishedProposalDraft(proposal, compilation);
}

/**
 * Builds the governed Recommendation Draft overlay applied right after Curator clicks
 * "Approve Polished Draft". Keeps status unpublished ('NEEDS_REVIEW' / draft),
 * preserves exclusive partner ownership, and strictly enforces the human-approved photo.
 */
export function buildPolishedRecommendationOverlay(
  proposal: PartnerRecommendationProposal,
  polished: Agent007PolishedProposalDraft,
  options: {
    approvedImageUrl?: string;
    linkedRecommendationId?: string | null;
    linkedWorkItemId?: string | null;
  }
): Partial<Recommendation> {
  const humanApprovedPhoto =
    options.approvedImageUrl ||
    proposal.collageImageUrl ||
    proposal.imageUrl ||
    proposal.images?.[0] ||
    '';

  const overlay: Partial<Recommendation> = {
    id: options.linkedRecommendationId || proposal.linkedRecommendationId || proposal.recDraftId || `rec-prop-${proposal.id}`,
    dbId: options.linkedRecommendationId || proposal.linkedRecommendationId || undefined,
    workflowWorkItemId: options.linkedWorkItemId || proposal.linkedWorkItemId || undefined,
    serviceAreaId: polished.serviceAreaId,
    title: polished.title,
    titleEn: polished.title,
    category: (polished.category || proposal.category) as Category,
    location: polished.location,
    locationEn: polished.location,
    shortDescription: polished.shortDescription,
    shortDescriptionEn: polished.shortDescription,
    longDescription: polished.longDescription,
    longDescriptionEn: polished.longDescription,
    insiderTipEn: polished.insiderTip || undefined,
    bestTimeToVisitEn: polished.bestTimeToVisit || undefined,
    duration: polished.duration || proposal.durationBucket || undefined,
    estimatedCost: polished.estimatedCost || proposal.estimatedPriceNotes || undefined,
    image: humanApprovedPhoto,
    coordinates: polished.coordinates,
    coordinateX: polished.coordinateX,
    coordinateY: polished.coordinateY,
    practicalInfo: polished.practicalInfo,
    translations: Object.keys(polished.translations).length > 0 ? polished.translations : undefined,
    publicationStatus: 'RESEARCH_CANDIDATE',
    headerVisualState: 'AMBER',
    source: 'partner_proposal',
    proposalType: proposal.proposalType === 'PACKAGE' ? 'PACKAGE' : 'RECOMMENDATION',
    proposedByPartnerId: proposal.partnerId,
    proposedByPartnerCode: proposal.partnerCode,
    proposedByPartnerName: proposal.partnerName,
  };

  return overlay;
}
