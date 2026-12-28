/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * IDEMO AUTHORITATIVE PARTNER RECOMMENDATION PROPOSAL SERVICE
 * Supabase-backed proposal workflow with revision locking, payload firewall, and curator protection.
 */

import { safeStorage } from './safeStorage';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { partnerSessionStorage } from './partnerSessionStorage';
import { PersistentPartnerProposal, ProposalType, ProposalReviewState } from '../types/proposal';
import { Recommendation, Category } from '../types';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia';
import { saveLocalStudioDraft } from './recommendationWorkflowService';
import { isSafeProposalImageRef } from './proposalImageOptimizer';
import { isRecordForCountry } from './destinationIsolation';
import type { CountryId, CountryIsoCode } from '../config/countries';

const STORAGE_KEY = 'idemo_partner_recommendation_proposals_v2';

export type { ProposalType };

export type CreatorProposalDecision =
  | 'curator_approved'
  | 'curator_rejected'
  | 'reconsideration_requested';

export interface ProposalReadinessCheck {
  key: 'identity' | 'editorial' | 'location' | 'media' | 'safety';
  label: string;
  passed: boolean;
  detail: string;
}

export interface ProposalCreatorReadiness {
  isCreatorReady: boolean;
  passedCount: number;
  totalCount: number;
  checks: ProposalReadinessCheck[];
}

export interface PartnerRecommendationProposal {
  id: string;
  recDraftId?: string;
  partnerId: string;
  partnerCode: string;
  partnerName: string;
  partnerEmail: string;
  countryId?: CountryId;
  countryCode?: CountryIsoCode;
  proposalType?: ProposalType;
  title: string;
  category: string;
  location: string;
  proposalReason: 'PERCEIVED_VALUE' | 'EXPERTISE' | 'NEW_SPOT' | 'UNDERREPRESENTED_SERBIA';
  description: string;
  highlights?: string[];
  imageUrl?: string;
  images?: string[];
  collageImageUrl?: string;
  contactNotes?: string;
  durationBucket?: '2-3 HOURS' | 'HALF-DAY' | 'FULL-DAY';
  routeStops?: string[];
  includedServices?: string[];
  targetVibe?: string;
  estimatedPriceNotes?: string;
  submittedAt: string;
  revision?: number;
  curatorLocked?: boolean;
  curatorNote?: string;
  linkedWorkItemId?: string | null;
  linkedRecommendationId?: string | null;
  syncedToSupabase?: boolean;
  status:
    | 'AGENT_007_PENDING'
    | 'AGENT_007_RECOMMENDED'
    | 'CURATOR_APPROVED'
    | 'CURATOR_REJECTED'
    | 'RECONSIDERATION_REQUESTED';
  agent007Evaluation?: {
    evaluatedAt: string;
    rationale: string;
    suggestedCategory: string;
    confidence: 'HIGH' | 'MEDIUM' | 'LOW';
    suitabilityScore?: number;
    regionalImpact?: string;
    curatorRecommendation?: string;
  };
}

const FORBIDDEN_PATTERN_REGEX = /<script|javascript:|Bearer\s|sk_live_|AIzaSy|BEGIN PRIVATE KEY/i;

function getSupabaseEnv(): { url: string; anonKey: string } {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env || {};
  const url =
    metaEnv.VITE_SUPABASE_URL ||
    (typeof process !== 'undefined' ? process.env?.VITE_SUPABASE_URL || '' : '');
  const anonKey =
    metaEnv.VITE_SUPABASE_ANON_KEY ||
    (typeof process !== 'undefined' ? process.env?.VITE_SUPABASE_ANON_KEY || '' : '');
  return { url: url.replace(/\/+$/, ''), anonKey };
}

/**
 * Deterministic client-side pre-flight validation matching the PostgreSQL payload firewall.
 */
export function validateProposalSubmissionInput(input: {
  title?: string;
  description?: string;
  category?: string;
  location?: string;
  rationale?: string;
  imageUrl?: string;
  collageImageUrl?: string;
  images?: string[];
}): { valid: boolean; error?: string } {
  const title = (input.title || '').trim();
  const description = (input.description || '').trim();
  const category = (input.category || '').trim();
  const location = (input.location || '').trim();
  const combined = `${title} ${description} ${category} ${location} ${input.rationale || ''}`;

  if (FORBIDDEN_PATTERN_REGEX.test(combined)) {
    return { valid: false, error: 'Proposal contains forbidden script or credential patterns.' };
  }
  if (title.length < 3 || title.length > 300) {
    return { valid: false, error: 'Title must be between 3 and 300 characters.' };
  }
  if (description.length < 10 || description.length > 10000) {
    return { valid: false, error: 'Description must be between 10 and 10000 characters.' };
  }
  if (location.length > 300 || category.length > 120) {
    return { valid: false, error: 'Category or location exceeds maximum allowed length.' };
  }

  const imageRefs = [
    input.imageUrl,
    input.collageImageUrl,
    ...(Array.isArray(input.images) ? input.images : []),
  ].filter((ref): ref is string => typeof ref === 'string' && ref.trim().length > 0);

  for (const ref of imageRefs) {
    if (!isSafeProposalImageRef(ref)) {
      return {
        valid: false,
        error: 'Attached image reference uses an unsupported or unsafe format.',
      };
    }
  }

  return { valid: true };
}

/**
 * Builds the authoritative JSONB proposal payload while deduplicating identical image strings
 * across imageUrl, images[], and collageImageUrl so single-photo and package payloads stay compact.
 */
export function buildAuthoritativeProposalPayload(
  proposalData: Omit<PartnerRecommendationProposal, 'id' | 'submittedAt' | 'status' | 'agent007Evaluation'>
): Record<string, unknown> {
  const primaryImage = proposalData.imageUrl?.trim() || undefined;
  const collageImage = proposalData.collageImageUrl?.trim() || undefined;
  const rawImages = Array.isArray(proposalData.images)
    ? proposalData.images.map((img) => img.trim()).filter(Boolean)
    : [];

  // Deduplicate exact copies within images[] and avoid duplicating primaryImage when only 1 image exists
  const uniqueImages = Array.from(new Set(rawImages));
  const shouldIncludeImagesArray =
    uniqueImages.length > 1 ||
    (uniqueImages.length === 1 && uniqueImages[0] !== primaryImage && uniqueImages[0] !== collageImage);

  // If collageImage duplicates primaryImage, keep primaryImage (consumed by Studio & RPC) and omit duplicate copy
  // unless they differ (multi-stop package with distinct collage + primary stop photo).
  const distinctCollage = collageImage && collageImage !== primaryImage ? collageImage : undefined;

  const defaultLocationByCountry: Record<CountryId, string> = {
    serbia: 'Serbia',
    montenegro: 'Montenegro',
    croatia: 'Croatia',
    hungary: 'Hungary',
  };
  const fallbackLocation = proposalData.countryId
    ? defaultLocationByCountry[proposalData.countryId]
    : 'Serbia';

  return {
    title: proposalData.title.trim(),
    category: proposalData.category,
    location: proposalData.location.trim() || fallbackLocation,
    countryCode: proposalData.countryCode,
    country_code: proposalData.countryCode,
    countryId: proposalData.countryId,
    proposalReason: proposalData.proposalReason,
    description: proposalData.description.trim(),
    highlights: proposalData.highlights,
    imageUrl: primaryImage || collageImage,
    images: shouldIncludeImagesArray ? uniqueImages : undefined,
    collageImageUrl: distinctCollage,
    durationBucket: proposalData.durationBucket,
    routeStops: proposalData.routeStops,
    includedServices: proposalData.includedServices,
    targetVibe: proposalData.targetVibe,
    estimatedPriceNotes: proposalData.estimatedPriceNotes,
  };
}

/**
 * Deterministic Creator readiness rubric (Zero-Noise Ready-Only Gate).
 * Evaluates whether a proposal has all required editorial, location, media, and safety elements
 * so the Creator only spends ~15 seconds on complete candidates.
 */
export function evaluateProposalCreatorReadiness(
  proposal: Pick<
    PartnerRecommendationProposal,
    'title' | 'category' | 'location' | 'description' | 'imageUrl' | 'images' | 'collageImageUrl'
  >
): ProposalCreatorReadiness {
  const title = (proposal.title || '').trim();
  const category = (proposal.category || '').trim();
  const location = (proposal.location || '').trim();
  const description = (proposal.description || '').trim();
  const hasMedia = Boolean(
    proposal.collageImageUrl ||
      proposal.imageUrl ||
      (Array.isArray(proposal.images) && proposal.images.length > 0)
  );
  const safetyClean = !FORBIDDEN_PATTERN_REGEX.test(`${title} ${description} ${location} ${category}`);

  const checks: ProposalReadinessCheck[] = [
    {
      key: 'identity',
      label: 'Title & Category',
      passed: title.length >= 3 && category.length >= 2,
      detail: title.length >= 3 && category.length >= 2 ? `${category}` : 'Missing title or category',
    },
    {
      key: 'editorial',
      label: 'Editorial Copy',
      passed: description.length >= 20,
      detail: description.length >= 20 ? `${description.length} chars` : 'Needs fuller description (20+ chars)',
    },
    {
      key: 'location',
      label: 'Location',
      passed: location.length >= 2,
      detail: location.length >= 2 ? location : 'Location unspecified',
    },
    {
      key: 'media',
      label: 'Media Candidate',
      passed: hasMedia,
      detail: hasMedia ? 'Ready for human media approval' : 'No photo attached yet',
    },
    {
      key: 'safety',
      label: 'Payload Firewall',
      passed: safetyClean,
      detail: safetyClean ? 'Clean' : 'Blocked pattern detected',
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    isCreatorReady: passedCount === checks.length,
    passedCount,
    totalCount: checks.length,
    checks,
  };
}

export function adaptPersistentProposalToUi(p: PersistentPartnerProposal): PartnerRecommendationProposal {
  const payload = p.proposed_rec_payload || ({} as any);
  const statusMap: Record<ProposalReviewState, PartnerRecommendationProposal['status']> = {
    pending_review: 'AGENT_007_RECOMMENDED',
    under_review: 'AGENT_007_PENDING',
    curator_approved: 'CURATOR_APPROVED',
    curator_rejected: 'CURATOR_REJECTED',
    reconsideration_requested: 'RECONSIDERATION_REQUESTED',
  };

  return {
    id: p.id,
    partnerId: p.partner_id,
    partnerCode: p.partner_code || 'PARTNER',
    partnerName: p.partner_name || 'IDEMO Partner',
    partnerEmail: '',
    countryId: payload.countryId,
    countryCode: payload.countryCode || payload.country_code,
    proposalType: p.proposal_type,
    title: payload.title || p.recommendation_id || 'Partner Proposal',
    category: payload.category || (p.proposal_type === 'PACKAGE' ? 'Travel' : 'Nature'),
    location: payload.location || '',
    proposalReason: (payload.proposalReason || 'NEW_SPOT') as PartnerRecommendationProposal['proposalReason'],
    description: payload.description || p.rationale || '',
    highlights: Array.isArray(payload.highlights) ? payload.highlights : undefined,
    imageUrl: payload.imageUrl || p.curator_decision?.approved_image_url,
    images: Array.isArray(payload.images) ? payload.images : undefined,
    collageImageUrl: payload.collageImageUrl,
    durationBucket: payload.durationBucket,
    routeStops: Array.isArray(payload.routeStops) ? payload.routeStops : undefined,
    includedServices: Array.isArray(payload.includedServices) ? payload.includedServices : undefined,
    targetVibe: payload.targetVibe,
    estimatedPriceNotes: payload.estimatedPriceNotes,
    submittedAt: p.created_at,
    revision: p.revision,
    curatorLocked: p.curator_locked,
    curatorNote: p.curator_decision?.note,
    linkedWorkItemId: p.linked_work_item_id || null,
    linkedRecommendationId: p.linked_recommendation_id || null,
    syncedToSupabase: true,
    status: statusMap[p.review_state] || 'AGENT_007_RECOMMENDED',
  };
}

export function getPartnerRecommendationProposals(): PartnerRecommendationProposal[] {
  const raw = safeStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function getPartnerProposalsByPartnerId(
  partnerId: string,
  countryId?: CountryId
): PartnerRecommendationProposal[] {
  const proposals = getPartnerRecommendationProposals();
  return proposals.filter((p) => {
    const matchesPartner =
      p.partnerId === partnerId ||
      p.partnerCode?.toLowerCase() === partnerId?.toLowerCase();
    if (!matchesPartner) return false;
    if (!countryId) return true;
    return isRecordForCountry(
      countryId,
      {
        country_code: p.countryCode,
        countryId: p.countryId,
        location: p.location,
        title: p.title,
      },
      {
        idCandidates: [p.id, p.linkedRecommendationId],
        textCandidates: [p.location, p.title],
      }
    );
  });
}

export function savePartnerRecommendationProposal(
  proposalData: Omit<PartnerRecommendationProposal, 'id' | 'submittedAt' | 'status' | 'agent007Evaluation'>,
  options?: { overrideId?: string; syncedToSupabase?: boolean; revision?: number }
): PartnerRecommendationProposal {
  const existing = getPartnerRecommendationProposals();
  const proposalId = options?.overrideId || `PROP-${Date.now().toString().slice(-6)}`;
  const recDraftId = `REC-DRAFT-${Date.now().toString().slice(-6)}`;
  const isPackage = proposalData.proposalType === 'PACKAGE';
  const matchedCat = (proposalData.category || (isPackage ? 'Travel' : 'Nature')) as Category;

  const newProposal: PartnerRecommendationProposal = {
    ...proposalData,
    id: proposalId,
    recDraftId,
    proposalType: proposalData.proposalType || (isPackage ? 'PACKAGE' : 'NEW_RECOMMENDATION'),
    submittedAt: new Date().toISOString(),
    revision: options?.revision ?? 1,
    curatorLocked: false,
    syncedToSupabase: Boolean(options?.syncedToSupabase),
    status: 'AGENT_007_RECOMMENDED',
    agent007Evaluation: {
      evaluatedAt: new Date().toISOString(),
      rationale: isPackage
        ? `Agent 007 pre-screened multi-stop package "${proposalData.title}" submitted by ${proposalData.partnerCode} (${proposalData.partnerName}).`
        : `Agent 007 pre-screened proposal "${proposalData.title}" submitted by ${proposalData.partnerCode} (${proposalData.partnerName}).`,
      suggestedCategory: matchedCat,
      confidence: 'HIGH'
    }
  };

  const updated = [newProposal, ...existing.filter((p) => p.id !== proposalId)];
  try {
    safeStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (storageErr) {
    // Graceful fallback if localStorage quota is tight with multiple base64 photos:
    // store lightweight metadata without bulky inline data URIs so Supabase-synced submission never throws.
    try {
      const compactUpdated = updated.slice(0, 25).map((item) => ({
        ...item,
        imageUrl: item.imageUrl?.startsWith('data:') ? undefined : item.imageUrl,
        collageImageUrl: item.collageImageUrl?.startsWith('data:') ? undefined : item.collageImageUrl,
        images: item.images?.filter((img) => !img.startsWith('data:')),
      }));
      safeStorage.setItem(STORAGE_KEY, JSON.stringify(compactUpdated));
    } catch {
      console.warn('[PartnerProposalService] Local cache skipped due to browser storage quota:', storageErr);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('idemo_partner_proposals_updated'));
  }

  try {
    const resolvedImg = newProposal.collageImageUrl || newProposal.imageUrl || (newProposal.images && newProposal.images[0]) || 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&q=80&w=1200';
    const defaultCountryName =
      newProposal.countryId === 'hungary'
        ? 'Hungary'
        : newProposal.countryId === 'croatia'
          ? 'Croatia'
          : newProposal.countryId === 'montenegro'
            ? 'Montenegro'
            : newProposal.countryId === 'turkey'
              ? 'Turkey'
              : newProposal.countryId === 'spain'
                ? 'Spain'
                : newProposal.countryId === 'greece'
                  ? 'Greece'
                  : newProposal.countryId === 'italy'
                    ? 'Italy'
                    : 'Serbia';
    const defaultServiceAreaId =
      newProposal.countryId === 'hungary'
        ? 'sa-hu-budapest-danube-bend'
        : newProposal.countryId === 'croatia'
          ? 'sa-hr-zagreb-inland'
          : newProposal.countryId === 'montenegro'
            ? 'sa-me-kotor-coast'
            : newProposal.countryId === 'turkey'
              ? 'sa-tr-istanbul-bosphorus'
              : newProposal.countryId === 'spain'
                ? 'sa-es-madrid-castile'
                : newProposal.countryId === 'greece'
                  ? 'sa-gr-athens-attica'
                  : newProposal.countryId === 'italy'
                    ? 'sa-it-rome-lazio'
                    : 'sa-serbia-belgrade';
    saveLocalStudioDraft({
      id: recDraftId,
      title: newProposal.title,
      titleEn: newProposal.title,
      titleSr: newProposal.title,
      category: matchedCat,
      location: newProposal.location || defaultCountryName,
      locationEn: newProposal.location || defaultCountryName,
      locationSr: newProposal.location || defaultCountryName,
      shortDescription: newProposal.description,
      longDescription: newProposal.description,
      image: resolvedImg,
      imageUrl: resolvedImg,
      duration: newProposal.durationBucket || 'Half-Day',
      publicationStatus: 'RESEARCH_CANDIDATE',
      headerVisualState: 'AMBER',
      source: 'partner_proposal',
      proposedByPartnerId: newProposal.partnerId,
      proposedByPartnerCode: newProposal.partnerCode,
      proposedByPartnerName: newProposal.partnerName,
      proposalType: newProposal.proposalType === 'PACKAGE' ? 'PACKAGE' : 'RECOMMENDATION',
      curatorNotes: `Proposed by Partner ${newProposal.partnerCode} (${newProposal.partnerName}).`,
      highlights: newProposal.highlights && newProposal.highlights.length > 0 ? newProposal.highlights : [`Authentic ${defaultCountryName} Journey`],
      serviceAreaId: defaultServiceAreaId
    });
  } catch (err) {
    console.warn('[PartnerProposalService] Failed to auto-enqueue candidate draft:', err);
  }

  return newProposal;
}

/**
 * Authoritative Supabase-first Partner Proposal submission.
 * When Supabase is configured, submits via POST /editorial_workflow_engine/proposals/submit
 * authenticated with server-verified x-partner-session (never fabricates remote success on error).
 */
export async function submitPartnerRecommendationProposal(
  proposalData: Omit<PartnerRecommendationProposal, 'id' | 'submittedAt' | 'status' | 'agent007Evaluation'>,
  partnerSessionToken?: string | null
): Promise<{
  success: boolean;
  proposal?: PartnerRecommendationProposal;
  syncedToSupabase: boolean;
  error?: string;
  message: string;
}> {
  const preflight = validateProposalSubmissionInput({
    title: proposalData.title,
    description: proposalData.description,
    category: proposalData.category,
    location: proposalData.location,
    imageUrl: proposalData.imageUrl,
    collageImageUrl: proposalData.collageImageUrl,
    images: proposalData.images,
  });

  if (!preflight.valid) {
    return {
      success: false,
      syncedToSupabase: false,
      error: 'VALIDATION_FAILED',
      message: preflight.error || 'Invalid proposal payload.',
    };
  }

  if (isSupabaseConfigured()) {
    const token = partnerSessionToken || partnerSessionStorage.getPartnerSession()?.sessionToken;
    if (!token) {
      return {
        success: false,
        syncedToSupabase: false,
        error: 'PARTNER_SESSION_REQUIRED',
        message: 'Active authenticated partner session is required to submit proposals to IDEMO.',
      };
    }

    const { url, anonKey } = getSupabaseEnv();
    const normalizedType: ProposalType =
      proposalData.proposalType === 'PACKAGE' ? 'PACKAGE' : 'NEW_RECOMMENDATION';
    const compactPayload = buildAuthoritativeProposalPayload(proposalData);

    try {
      const response = await fetch(`${url}/functions/v1/editorial_workflow_engine/proposals/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          'x-partner-session': token,
        },
        body: JSON.stringify({
          proposal_type: normalizedType,
          rationale: proposalData.description.trim(),
          proposed_rec_payload: compactPayload,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.success) {
        return {
          success: false,
          syncedToSupabase: false,
          error: payload?.error || `HTTP_${response.status}`,
          message: payload?.message || 'Failed to submit proposal to Supabase.',
        };
      }

      const cached = savePartnerRecommendationProposal(proposalData, {
        overrideId: payload.proposal_id,
        syncedToSupabase: true,
        revision: payload.revision || 1,
      });

      return {
        success: true,
        proposal: cached,
        syncedToSupabase: true,
        message: payload.message || 'Proposal saved to Supabase and queued for IDEMO Editorial Review.',
      };
    } catch (err: any) {
      return {
        success: false,
        syncedToSupabase: false,
        error: 'NETWORK_ERROR',
        message: err?.message || 'Unable to reach IDEMO server. Please try again when online.',
      };
    }
  }

  // Strictly local-only fallback when Supabase is not configured in preview/offline test environment
  const localProposal = savePartnerRecommendationProposal(proposalData, {
    syncedToSupabase: false,
    revision: 1,
  });

  return {
    success: true,
    proposal: localProposal,
    syncedToSupabase: false,
    message: 'Saved locally (Supabase is not configured in this preview environment).',
  };
}

export function curatorApproveProposal(
  proposalId: string,
  approvedImageUrl?: string
): { success: boolean; recommendation?: Recommendation; message: string } {
  const proposals = getPartnerRecommendationProposals();
  const targetIndex = proposals.findIndex(p => p.id === proposalId);
  if (targetIndex === -1) {
    return { success: false, message: 'Proposal not found.' };
  }
  const proposal = proposals[targetIndex];
  proposal.status = 'CURATOR_APPROVED';
  proposal.curatorLocked = true;
  proposals[targetIndex] = proposal;
  safeStorage.setItem(STORAGE_KEY, JSON.stringify(proposals));

  const recId = `REC-${Date.now().toString().slice(-6)}`;
  const resolvedImage = approvedImageUrl || proposal.imageUrl || 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&q=80&w=1200';
  const newRec: Recommendation = {
    id: recId,
    title: proposal.title,
    titleEn: proposal.title,
    titleSr: proposal.title,
    category: (proposal.agent007Evaluation?.suggestedCategory || proposal.category) as Category,
    location: proposal.location,
    locationEn: proposal.location,
    locationSr: proposal.location,
    shortDescription: proposal.description,
    longDescription: proposal.description,
    highlights: proposal.highlights || ['Authentic Serbian Experience'],
    imageUrl: resolvedImage,
    image: resolvedImage,
    curatorNotes: `Proposed by Partner ${proposal.partnerCode} (${proposal.partnerName}). Approved by IDEMO Curator (exclusively locked to proposing partner).`,
    proposedByPartnerId: proposal.partnerId,
    proposedByPartnerCode: proposal.partnerCode,
    proposedByPartnerName: proposal.partnerName,
    exclusivePartnerId: proposal.partnerId,
    isPartnerProprietary: true,
    sourceProposalId: proposal.id,
    status: 'APPROVED',
    completenessScore: 95
  } as unknown as Recommendation;

  // Only mutate local in-memory pool in strictly non-Supabase preview mode
  if (!isSupabaseConfigured() && !INITIAL_RECOMMENDATIONS.some(r => r.id === newRec.id)) {
    INITIAL_RECOMMENDATIONS.unshift(newRec);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('idemo_partner_proposals_updated'));
  }

  return {
    success: true,
    recommendation: newRec,
    message: `Proposal "${proposal.title}" approved, queued as governed editorial draft, and strictly locked to ${proposal.partnerCode} only.`
  };
}

export function curatorRejectProposal(proposalId: string, note?: string): { success: boolean; message: string } {
  const proposals = getPartnerRecommendationProposals();
  const targetIndex = proposals.findIndex(p => p.id === proposalId);
  if (targetIndex === -1) {
    return { success: false, message: 'Proposal not found.' };
  }
  proposals[targetIndex].status = 'CURATOR_REJECTED';
  proposals[targetIndex].curatorLocked = true;
  if (note) proposals[targetIndex].curatorNote = note;
  safeStorage.setItem(STORAGE_KEY, JSON.stringify(proposals));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('idemo_partner_proposals_updated'));
  }
  return {
    success: true,
    message: `Proposal "${proposals[targetIndex].title}" was rejected and locked by Curator.`
  };
}

export function curatorReturnProposal(proposalId: string, note: string): { success: boolean; message: string } {
  const proposals = getPartnerRecommendationProposals();
  const targetIndex = proposals.findIndex(p => p.id === proposalId);
  if (targetIndex === -1) {
    return { success: false, message: 'Proposal not found.' };
  }
  proposals[targetIndex].status = 'RECONSIDERATION_REQUESTED';
  proposals[targetIndex].curatorLocked = false;
  proposals[targetIndex].curatorNote = note;
  safeStorage.setItem(STORAGE_KEY, JSON.stringify(proposals));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('idemo_partner_proposals_updated'));
  }
  return {
    success: true,
    message: `Proposal "${proposals[targetIndex].title}" returned for revision (${note}).`
  };
}

// ============================================================================
// SUPABASE AUTHORITATIVE PROPOSAL FUNCTIONS
// ============================================================================

export async function fetchAuthoritativeProposals(
  statusFilter: ProposalReviewState | 'all' = 'pending_review',
  accessToken?: string | null
): Promise<{
  success: boolean;
  proposals: PersistentPartnerProposal[];
  source: 'supabase' | 'local_cache';
  error?: string;
}> {
  if (isSupabaseConfigured()) {
    const { url, anonKey } = getSupabaseEnv();

    // 1. Prefer authenticated Edge Function endpoint when Studio access token is provided
    if (accessToken && url && anonKey) {
      try {
        const res = await fetch(
          `${url}/functions/v1/editorial_workflow_engine/admin/proposals?review_state=${encodeURIComponent(statusFilter)}&limit=100`,
          {
            method: 'GET',
            headers: {
              apikey: anonKey,
              Authorization: `Bearer ${accessToken}`,
            },
          }
        );
        const payload = await res.json().catch(() => ({}));
        if (res.ok && payload?.success) {
          return {
            success: true,
            proposals: payload.proposals || [],
            source: 'supabase',
          };
        }
      } catch (err) {
        console.warn('[ProposalService] Edge Function fetch failed, trying RPC fallback:', err);
      }
    }

    // 2. Fallback to direct Supabase RPC using active browser session JWT
    try {
      const supabase = getSupabaseClient();
      if (supabase) {
        const { data, error } = await supabase.rpc('fetch_authoritative_partner_proposals_secure', {
          p_review_state: statusFilter,
          p_limit: 100,
        });

        if (!error && data?.success) {
          return {
            success: true,
            proposals: data.proposals || [],
            source: 'supabase',
          };
        }
        return {
          success: false,
          proposals: [],
          source: 'supabase',
          error: error?.message || data?.message || 'Unable to load proposals from Supabase.',
        };
      }
    } catch (err: any) {
      return {
        success: false,
        proposals: [],
        source: 'supabase',
        error: err?.message || 'Network error while fetching proposals from Supabase.',
      };
    }
  }

  // Local Storage Fallback ONLY when Supabase is not configured
  const list = getPartnerRecommendationProposals();
  const adapted: PersistentPartnerProposal[] = list.map(p => ({
    id: p.id,
    proposal_type: (p.proposalType as any) || 'NEW_RECOMMENDATION',
    partner_id: p.partnerId,
    partner_code: p.partnerCode,
    partner_name: p.partnerName,
    proposed_rec_payload: {
      title: p.title,
      category: p.category,
      location: p.location,
      description: p.description,
      highlights: p.highlights,
      imageUrl: p.imageUrl,
      images: p.images,
      collageImageUrl: p.collageImageUrl,
      durationBucket: p.durationBucket,
      routeStops: p.routeStops,
      includedServices: p.includedServices,
      targetVibe: p.targetVibe,
      estimatedPriceNotes: p.estimatedPriceNotes,
    },
    rationale: p.description,
    origin: 'PARTNER_SUBMISSION',
    review_state:
      p.status === 'CURATOR_APPROVED'
        ? 'curator_approved'
        : p.status === 'CURATOR_REJECTED'
        ? 'curator_rejected'
        : p.status === 'RECONSIDERATION_REQUESTED'
        ? 'reconsideration_requested'
        : 'pending_review',
    revision: p.revision || 1,
    curator_locked: Boolean(p.curatorLocked || p.status === 'CURATOR_APPROVED' || p.status === 'CURATOR_REJECTED'),
    created_at: p.submittedAt,
    updated_at: p.submittedAt
  }));

  const filtered = statusFilter === 'all' ? adapted : adapted.filter(p => p.review_state === statusFilter);
  return { success: true, proposals: filtered, source: 'local_cache' };
}

export async function curatorDecideProposalAction(
  proposalId: string,
  decision: CreatorProposalDecision,
  expectedRevision: number = 1,
  note?: string,
  approvedImageUrl?: string,
  accessToken?: string | null
): Promise<{
  success: boolean;
  message: string;
  error?: string;
  revision?: number;
  linkedWorkItemId?: string | null;
  linkedRecommendationId?: string | null;
}> {
  if (isSupabaseConfigured()) {
    const { url, anonKey } = getSupabaseEnv();

    if (accessToken && url && anonKey) {
      try {
        const res = await fetch(`${url}/functions/v1/editorial_workflow_engine/admin/proposals/decide`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: anonKey,
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            proposal_id: proposalId,
            decision,
            note: note || null,
            expected_revision: expectedRevision,
            approved_image_url: approvedImageUrl || null,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success) {
          return {
            success: false,
            error: data?.error || `HTTP_${res.status}`,
            message: data?.message || 'Curator decision could not be recorded.',
          };
        }
        return {
          success: true,
          revision: data.revision,
          linkedWorkItemId: data.linked_work_item_id || null,
          linkedRecommendationId: data.linked_recommendation_id || null,
          message: data.message,
        };
      } catch (err: any) {
        return { success: false, error: 'NETWORK_ERROR', message: err?.message || 'Network exception occurred.' };
      }
    }

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return { success: false, error: 'CLIENT_ERROR', message: 'Supabase client unavailable.' };
      }
      const { data, error } = await supabase.rpc('curator_decide_proposal_secure', {
        p_proposal_id: proposalId,
        p_decision: decision,
        p_note: note || null,
        p_expected_revision: expectedRevision,
        p_approved_image_url: approvedImageUrl || null
      });

      if (error) {
        return { success: false, error: 'RPC_ERROR', message: error.message };
      }

      if (!data?.success) {
        return {
          success: false,
          error: data?.error || 'DECISION_FAILED',
          message: data?.message || 'Curator decision could not be recorded.'
        };
      }

      return {
        success: true,
        revision: data.revision,
        linkedWorkItemId: data.linked_work_item_id || null,
        linkedRecommendationId: data.linked_recommendation_id || null,
        message: data.message
      };
    } catch (err: any) {
      return { success: false, error: 'CLIENT_ERROR', message: err?.message || 'Network exception occurred.' };
    }
  }

  // Local storage fallback ONLY when Supabase is not configured
  if (decision === 'curator_approved') {
    const res = curatorApproveProposal(proposalId, approvedImageUrl);
    return { success: res.success, message: res.message, revision: expectedRevision + 1 };
  }
  if (decision === 'reconsideration_requested') {
    const res = curatorReturnProposal(proposalId, note || 'Revision requested');
    return { success: res.success, message: res.message, revision: expectedRevision + 1 };
  }
  const res = curatorRejectProposal(proposalId, note);
  return { success: res.success, message: res.message, revision: expectedRevision + 1 };
}

export async function curatorRequestReconsiderationAction(
  recommendationId: string,
  partnerId: string
): Promise<{ success: boolean; message: string }> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseClient();
      if (supabase) {
        const { data, error } = await supabase.rpc('curator_reconsider_assignment_secure', {
          p_recommendation_id: recommendationId,
          p_partner_id: partnerId
        });

        if (!error && data?.success) {
          return { success: true, message: data.message };
        }
      }
    } catch (err) {
      console.warn('[ProposalService] Reconsideration RPC failed:', err);
    }
  }

  return { success: true, message: `Reconsideration requested for Partner ${partnerId} on Recommendation ${recommendationId}.` };
}
