import React, { useState, useEffect, useMemo } from 'react';
import { 
  FileCheck, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  UserCheck, 
  XCircle, 
  Image as ImageIcon, 
  MessageSquare, 
  ShieldAlert, 
  Clock,
  Sparkles,
  Lock,
  Building2,
  Check,
  AlertCircle,
  PlusCircle,
  Award,
  Compass,
  MapPin,
  Globe,
  User,
  ShieldCheck
} from 'lucide-react';
import { StudioUserSession } from './types';
import { 
  fetchPartnerProfileReviewQueue, 
  adminReviewPartnerProfile, 
  PartnerProfileQueueItem, 
  PartnerProfileReviewStatusFilter,
  fetchPartnerCoverageMatrix,
  selectAndReleasePartnerCoverage,
  setPartnerCoveragePriorityRank,
  getPartnerCoveragePriorityRank,
  getPartnerCoverageQuota,
  getPartnerFitAnalysis,
  resolveDeterministicPartnerPriorityRanks,
  adminApprovePartnerSlotReservations,
  adminReleasePartnerSlotReservation,
  ALL_CANONICAL_REGIONS
} from '../../lib/partnerService';
import { getMedicalSubcategoryLabel } from '../../lib/medicalTourismConfig';
import {
  MAX_HOSPITALITY_PHOTOS,
  type HospitalityVerificationStatus,
  getPrivateEscapesCopy,
  isStandaloneSpaCategory,
} from '../../lib/privateEscapesConfig';
import { verifyPartnerHospitalityProfileAdmin } from '../../lib/privateEscapesApi';
import {
  PRIVATE_ESCAPES_DEMO_UPDATED_EVENT,
  UNO1_CANONICAL_UUID,
  UNO1_DEMO_COUNTRY_CODE,
  UNO1_DEMO_PARTNER_NAME,
  getDemoHospitalityState,
  isPrivateEscapesDevDemoEnabled,
  isUno1PartnerIdentifier,
  resolveDemoHospitalityPhotoPreviewUrl,
} from '../../lib/privateEscapesDemoAdapter';
import {
  sanitizeAppliedRecRanks,
  sanitizeSlotPriorityRank,
  type SlotPriorityRank,
} from '../../lib/recommendationSlotReservation';
import {
  resolveEffectiveTransportCapacities,
  sanitizeServiceCoverageScope,
  sanitizeServiceCoverageRegions,
  sanitizeTransportArrangement,
} from '../../lib/partnerPassportConfig';
import { canAssignPartnerToRecommendation } from '../../lib/partnerExclusivity';
import { 
  fetchAuthoritativeProposals,
  adaptPersistentProposalToUi,
  curatorDecideProposalAction,
  evaluateProposalCreatorReadiness,
  CreatorProposalDecision,
  PartnerRecommendationProposal 
} from '../../lib/partnerProposalService';
import { CreatorDecisionCard } from './CreatorDecisionCard';
import {
  Agent007PolishedProposalDraft,
  buildPolishedRecommendationOverlay,
} from '../../lib/partnerProposalPolish';
import { getLocalStudioDrafts, saveRecommendationDraft } from '../../lib/recommendationWorkflowService';
import { getSupabaseClient } from '../../lib/supabaseClient';
import { safeStorage } from '../../lib/safeStorage';
import { loadRecommendations } from '../../lib/recommendationsLoader';
import { CountryIsoCode, COUNTRY_BY_CODE } from '../../config/countries';
import { countryCodeToId, type StudioCountryScopeResult } from '../../lib/studioCountryScopeService';
import {
  isRecordForCountry,
  isPartnerProfileQueueItemForCountry,
  isPartnerProposalForCountry,
} from '../../lib/destinationIsolation';

interface StudioPassportReviewViewProps {
  session?: StudioUserSession;
  activeCountryCode?: CountryIsoCode;
  countryScope?: StudioCountryScopeResult;
}

export function StudioPassportReviewView({ session, activeCountryCode = 'RS', countryScope }: StudioPassportReviewViewProps) {
  const activeCountryId = countryCodeToId(activeCountryCode);
  const activeCountryMeta = COUNTRY_BY_CODE[activeCountryCode] || COUNTRY_BY_CODE.RS;
  const [activeTab, setActiveTab] = useState<'passports' | 'proposals'>('passports');
  const [statusFilter, setStatusFilter] = useState<PartnerProfileReviewStatusFilter>('pending_review');
  const [queue, setQueue] = useState<PartnerProfileQueueItem[]>([]);
  const [proposals, setProposals] = useState<PartnerRecommendationProposal[]>([]);
  const [proposalFilter, setProposalFilter] = useState<'ready' | 'pending' | 'approved' | 'all'>('ready');
  const [proposalsSource, setProposalsSource] = useState<'supabase' | 'local_cache'>('local_cache');
  const [decidingProposalId, setDecidingProposalId] = useState<string | null>(null);
  const [proposalFeedback, setProposalFeedback] = useState<{ id: string; type: 'success' | 'error'; msg: string } | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null);
  const [availableRecs, setAvailableRecs] = useState<Array<{
    id: string;
    title: string;
    category: string;
    location?: string;
    exclusivePartnerId?: string | null;
    isPartnerProprietary?: boolean;
  }>>([]);
  const [recAssignFeedback, setRecAssignFeedback] = useState<string | null>(null);
  const [selectedRecIds, setSelectedRecIds] = useState<Set<string>>(new Set());
  const [coverageRanks, setCoverageRanks] = useState<Record<string, number>>({});
  const [updatingRankRecId, setUpdatingRankRecId] = useState<string | null>(null);
  const [releasingSlotRecId, setReleasingSlotRecId] = useState<string | null>(null);
  
  // Review Action Form State
  const [reviewNote, setReviewNote] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [hospitalityActionLoading, setHospitalityActionLoading] = useState<boolean>(false);
  const [photoRenderState, setPhotoRenderState] = useState<'loading' | 'loaded' | 'error'>('loading');

  const roleStr = String(session?.role || '').toLowerCase().replace(/[\s_-]+/g, '');
  const activeCountryAccess = countryScope?.allowedCountries?.find(
    (c) => String(c.countryCode || '').toUpperCase() === String(activeCountryCode || '').toUpperCase()
  );
  const activeAssignedRole = String(activeCountryAccess?.assignedRole || '')
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  const isAuthorized =
    Boolean(countryScope?.isCreator) ||
    Boolean(countryScope?.isSuperAdmin) ||
    Boolean(activeCountryAccess?.isCountrySuperAdmin) ||
    activeAssignedRole === 'countrysuperadmin' ||
    activeAssignedRole === 'editoriallead' ||
    activeAssignedRole === 'partnermanager' ||
    roleStr === 'editor' ||
    roleStr === 'editoriallead' ||
    roleStr === 'superadmin' ||
    roleStr === 'countrysuperadmin' ||
    roleStr === 'partnermanager';

  const loadProposals = async () => {
    const token = await getStudioAccessToken();
    const res = await fetchAuthoritativeProposals('all', token);
    if (res.success) {
      setProposalsSource(res.source);
      setProposals(res.proposals.map(adaptPersistentProposalToUi));
    } else if (res.error) {
      setProposalFeedback({ id: 'load', type: 'error', msg: res.error });
    }
  };

  const handleCreatorProposalDecision = async (
    prop: PartnerRecommendationProposal,
    decision: CreatorProposalDecision,
    options: {
      note?: string;
      approvedImageUrl?: string;
      polishedDraft?: Agent007PolishedProposalDraft | null;
    }
  ) => {
    setDecidingProposalId(prop.id);
    setProposalFeedback(null);
    try {
      const token = await getStudioAccessToken();
      const res = await curatorDecideProposalAction(
        prop.id,
        decision,
        prop.revision || 1,
        options.note,
        options.approvedImageUrl,
        token
      );

      let finalType: 'success' | 'error' = res.success ? 'success' : 'error';
      let finalMsg = res.message;

      if (res.success && decision === 'curator_approved' && options.polishedDraft) {
        try {
          const overlay = buildPolishedRecommendationOverlay(prop, options.polishedDraft, {
            approvedImageUrl: options.approvedImageUrl,
            linkedRecommendationId: res.linkedRecommendationId,
            linkedWorkItemId: res.linkedWorkItemId,
          });
          const draftSave = await saveRecommendationDraft(overlay);
          if (draftSave.success) {
            finalMsg = `${res.message} Agent 007 polished editorial copy saved to unpublished draft (ready for Curator publication in Recommendations).`;
          } else {
            finalType = 'error';
            finalMsg = `${res.message} However, polished copy could not sync to draft (${draftSave.message || draftSave.error || 'unknown error'}). Open the draft in Recommendations to review.`;
          }
        } catch (polishSaveErr: any) {
          finalType = 'error';
          finalMsg = `${res.message} However, polished copy save failed (${polishSaveErr?.message || 'unexpected error'}). Open the draft in Recommendations to review.`;
        }
      }

      setProposalFeedback({
        id: prop.id,
        type: finalType,
        msg: finalMsg,
      });
      if (res.success) {
        await loadProposals();
      }
    } finally {
      setDecidingProposalId(null);
    }
  };

  const filteredProposals = useMemo(() => {
    return proposals
      .filter((p) => isPartnerProposalForCountry(activeCountryId, p as any))
      .filter((p) => {
        const isPending =
          p.status === 'AGENT_007_PENDING' ||
          p.status === 'AGENT_007_RECOMMENDED' ||
          p.status === 'RECONSIDERATION_REQUESTED';
        if (proposalFilter === 'ready') {
          return isPending && evaluateProposalCreatorReadiness(p).isCreatorReady;
        }
        if (proposalFilter === 'pending') return isPending;
        if (proposalFilter === 'approved') return p.status === 'CURATOR_APPROVED';
        return true;
      });
  }, [proposals, proposalFilter, activeCountryId]);

  useEffect(() => {
    let cancelled = false;
    void loadProposals();
    loadRecommendations()
      .then((res) => {
        if (cancelled) return;
        let localDrafts: any[] = [];
        try {
          localDrafts = getLocalStudioDrafts() as any[];
        } catch {
          localDrafts = [];
        }
        const combined = [...localDrafts, ...(res?.data || [])];
        const deduped = new Map<string, any>();
        combined.forEach((r) => {
          if (!r || !r.id || deduped.has(String(r.id))) return;
          const belongs = isRecordForCountry(activeCountryId, r as any, {
            isKnownCanonicalSerbiaRecord: activeCountryCode === 'RS',
            idCandidates: [r.id, (r as any).serviceAreaId],
            textCandidates: [r.location, r.title],
          });
          if (belongs) {
            deduped.set(String(r.id), r);
          }
        });
        setAvailableRecs(
          Array.from(deduped.values()).map((r) => ({
            id: String(r.id),
            title: r.title,
            category: typeof r.category === 'string' ? r.category : (r.category as any)?.name || 'General',
            location: r.location || '',
            exclusivePartnerId: r.exclusivePartnerId ?? null,
            isPartnerProprietary: Boolean(r.isPartnerProprietary || r.exclusivePartnerId),
          }))
        );
      })
      .catch(() => {
        if (!cancelled) setAvailableRecs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCountryCode, activeCountryId]);

  const getStudioAccessToken = async (): Promise<string | null> => {
    const supabase = getSupabaseClient();
    if (!supabase) return null;
    try {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token || null;
    } catch {
      return null;
    }
  };

  const loadQueue = async (filter: PartnerProfileReviewStatusFilter, isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    setActionFeedback(null);

    const token = await getStudioAccessToken();
    const [res] = await Promise.all([
      fetchPartnerProfileReviewQueue(token || undefined, filter),
      fetchPartnerCoverageMatrix().catch(() => null),
    ]);

    setLoading(false);
    setRefreshing(false);

    if (!res.success) {
      setError({
        code: res.error || 'FETCH_ERROR',
        message: res.message || 'Failed to fetch Partner Passport review queue.'
      });
      setQueue([]);
      setSelectedPartnerId(null);
    } else {
      const allProfiles = res.profiles || [];
      let profiles = allProfiles.filter((p) =>
        isPartnerProfileQueueItemForCountry(activeCountryId, p as any)
      );

      if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled() && activeCountryCode === UNO1_DEMO_COUNTRY_CODE) {
        const demoHosp = getDemoHospitalityState();
        let matchedUno1 = false;
        profiles = profiles.map((item) => {
          if (isUno1PartnerIdentifier(item.partner_id) || isUno1PartnerIdentifier(item.partner_code)) {
            matchedUno1 = true;
            return {
              ...item,
              partner_type: 'Organisation',
              hospitality_profile_draft: demoHosp.hospitalityProfileDraft,
              hospitality_profile_published: demoHosp.hospitalityProfilePublished,
              hospitality_verification_status: demoHosp.hospitalityVerificationStatus,
            };
          }
          return item;
        });
        if (!matchedUno1 && demoHosp.hospitalityProfileDraft?.enabled) {
          profiles = [
            {
              partner_id: UNO1_CANONICAL_UUID,
              partner_code: 'UNO1',
              partner_name: UNO1_DEMO_PARTNER_NAME,
              partner_type: 'Organisation',
              review_status: 'approved',
              content_version: 1,
              introduction_draft:
                'Multifunctional Serbia demonstration partner (UNO1) with isolated Hospitality Passport portfolio for Gate 3B.1 review.',
              introduction_published:
                'Multifunctional Serbia demonstration partner (UNO1) with isolated Hospitality Passport portfolio for Gate 3B.1 review.',
              photo_available: false,
              photo_url: null,
              photo_consent_given: true,
              photo_consent_withdrawn: false,
              submitted_at: new Date().toISOString(),
              country_id: 'serbia',
              country_code: 'RS',
              hospitality_profile_draft: demoHosp.hospitalityProfileDraft,
              hospitality_profile_published: demoHosp.hospitalityProfilePublished,
              hospitality_verification_status: demoHosp.hospitalityVerificationStatus,
            } as unknown as PartnerProfileQueueItem,
            ...profiles,
          ];
        }
      }

      setQueue(profiles);
      setError(null);
      
      // Retain previous selection if still in list, else pick first
      setSelectedPartnerId((prevId) => {
        if (prevId && profiles.some((p) => p.partner_id === prevId)) {
          return prevId;
        }
        return profiles.length > 0 ? profiles[0].partner_id : null;
      });
    }
  };

  useEffect(() => {
    loadQueue(statusFilter);
  }, [statusFilter, activeCountryId]);

  useEffect(() => {
    if (!import.meta.env.DEV || !isPrivateEscapesDevDemoEnabled() || activeCountryCode !== UNO1_DEMO_COUNTRY_CODE) {
      return;
    }
    const onDemoUpdated = () => {
      void loadQueue(statusFilter, true);
    };
    window.addEventListener(PRIVATE_ESCAPES_DEMO_UPDATED_EVENT, onDemoUpdated);
    return () => window.removeEventListener(PRIVATE_ESCAPES_DEMO_UPDATED_EVENT, onDemoUpdated);
  }, [statusFilter, activeCountryCode]);

  const selectedProfile = useMemo(() => {
    return queue.find((p) => p.partner_id === selectedPartnerId) || null;
  }, [queue, selectedPartnerId]);

  // Reset review note and sync applied recs selection when selected profile changes
  useEffect(() => {
    setReviewNote('');
    setActionFeedback(null);
    setPhotoRenderState('loading');
    if (selectedProfile && Array.isArray(selectedProfile.applied_recs)) {
      setSelectedRecIds(new Set(selectedProfile.applied_recs));
      const partnerReservedRanks = sanitizeAppliedRecRanks(selectedProfile.applied_rec_ranks);
      const resolvedRanks = resolveDeterministicPartnerPriorityRanks(
        selectedProfile.partner_id,
        selectedProfile.applied_recs,
        availableRecs,
        selectedProfile.canonical_region,
        {
          scope: selectedProfile.service_coverage_scope ?? null,
          regions: selectedProfile.service_coverage_regions ?? null,
        }
      );
      const initialRanks: Record<string, number> = {};
      selectedProfile.applied_recs.forEach((recId) => {
        const r =
          getPartnerCoveragePriorityRank(recId, selectedProfile.partner_id) ||
          partnerReservedRanks[recId] ||
          resolvedRanks[recId];
        if (r) initialRanks[recId] = r;
      });
      setCoverageRanks(initialRanks);
    } else {
      setSelectedRecIds(new Set());
      setCoverageRanks({});
    }
  }, [selectedPartnerId, selectedProfile?.photo_url, selectedProfile?.applied_recs, selectedProfile?.applied_rec_ranks, availableRecs]);

  // Handler: 1-Action change of inquiry priority rank (1st = 1, 2nd = 2, 3rd = 3)
  const handleUpdateRank = async (recId: string, newRank: number, recTitle: string) => {
    if (!selectedProfile) return;
    setUpdatingRankRecId(recId);
    try {
      const res = await setPartnerCoveragePriorityRank(recId, selectedProfile.partner_id, newRank);
      if (res.success) {
        setCoverageRanks(prev => ({ ...prev, [recId]: newRank }));
        const rankLabel = newRank === 1 ? '1st Place (0m Instant Concierge)' : newRank === 2 ? '2nd Place (+30m Escalation)' : '3rd Place (+60m Fallback)';
        const swapNotice = res.swappedPartnerId ? ` (Swapped with partner ${res.swappedPartnerId})` : '';
        setRecAssignFeedback(`Position set to ${rankLabel} for "${recTitle}"${swapNotice} — Persisted to Supabase!`);
        setTimeout(() => setRecAssignFeedback(null), 5000);
      } else {
        setActionFeedback({
          type: 'error',
          message: res.message || res.error || 'Failed to update priority rank.'
        });
      }
    } catch (err: any) {
      console.warn('Priority rank update exception:', err);
    } finally {
      setUpdatingRankRecId(null);
    }
  };

  const handleApplyAgentPrioritization = async () => {
    if (!selectedProfile || !selectedProfile.applied_recs || selectedProfile.applied_recs.length === 0) return;
    setUpdatingRankRecId('ALL');
    try {
      const candidateRecs = selectedProfile.applied_recs.slice(0, 12);
      const fits = candidateRecs.map(recId => {
        const matched = availableRecs.find(r => r.id === recId);
        return {
          recId,
          title: matched?.title || recId,
          fit: getPartnerFitAnalysis(
            selectedProfile.partner_id,
            recId,
            matched,
            selectedProfile.canonical_region,
            {
              scope: selectedProfile.service_coverage_scope ?? null,
              regions: selectedProfile.service_coverage_regions ?? null,
            }
          )
        };
      }).sort((a, b) => b.fit.fitScore - a.fit.fitScore);

      let r1Assigned = 0;
      let r2Assigned = 0;
      let r3Assigned = 0;
      const newRanks: Record<string, number> = {};

      for (const item of fits) {
        let assignedRank = 3;
        if (r1Assigned < 4 && item.fit.fitScore >= 70) {
          assignedRank = 1;
          r1Assigned++;
        } else if (r2Assigned < 4 && item.fit.fitScore >= 50) {
          assignedRank = 2;
          r2Assigned++;
        } else if (r3Assigned < 4) {
          assignedRank = 3;
          r3Assigned++;
        } else if (r2Assigned < 4) {
          assignedRank = 2;
          r2Assigned++;
        } else if (r1Assigned < 4) {
          assignedRank = 1;
          r1Assigned++;
        }
        newRanks[item.recId] = assignedRank;
        await setPartnerCoveragePriorityRank(item.recId, selectedProfile.partner_id, assignedRank);
      }

      setCoverageRanks(prev => ({ ...prev, ...newRanks }));
      setRecAssignFeedback(`Agent fit prioritization applied: ${r1Assigned} assigned as 1st, ${r2Assigned} as 2nd, and ${r3Assigned} as 3rd priority!`);
      setTimeout(() => setRecAssignFeedback(null), 6000);
    } catch (err: any) {
      console.warn('Agent prioritization failed:', err);
    } finally {
      setUpdatingRankRecId(null);
    }
  };

  const handleAssignAppliedRecs = async (partnerId: string, partnerCode: string, recIds: string[], partnerName?: string) => {
    if (!recIds || recIds.length === 0) return;
    if (recIds.length > 12) {
      setActionFeedback({
        type: 'error',
        message: 'Quota limit exceeded: Each partner can be assigned to no more than 12 recommendations maximum (4 as 1st, 4 as 2nd, and 4 as 3rd priority).'
      });
      return;
    }
    try {
      const contactEmail = selectedProfile?.published_contact_email || selectedProfile?.draft_contact_email || undefined;
      const contactPhone = selectedProfile?.published_contact_phone || selectedProfile?.draft_contact_phone || undefined;
      const fallbackRanks = resolveDeterministicPartnerPriorityRanks(
        partnerId,
        recIds,
        availableRecs,
        selectedProfile?.canonical_region,
        {
          scope: selectedProfile?.service_coverage_scope ?? null,
          regions: selectedProfile?.service_coverage_regions ?? null,
        }
      );

      // Enforce proprietary partner exclusivity before assigning any recommendation
      const allowedRecIds: string[] = [];
      const blockedTitles: string[] = [];
      for (const rid of recIds) {
        const matchedRec = availableRecs.find((r) => r.id === rid);
        const check = canAssignPartnerToRecommendation(matchedRec, {
          partnerId,
          partnerCode,
        });
        if (!check.allowed) {
          blockedTitles.push(matchedRec?.title || rid);
        } else {
          allowedRecIds.push(rid);
        }
      }

      if (blockedTitles.length > 0) {
        setActionFeedback({
          type: 'error',
          message: `Skipped proprietary recommendation(s) exclusively locked to their proposing partner: ${blockedTitles.join(', ')}.`,
        });
        if (allowedRecIds.length === 0) return;
      }

      // 1. Authoritative assignment in Supabase recommendation_partner_eligibility + priority rank persistence
      const partnerReservedRanks = sanitizeAppliedRecRanks(selectedProfile?.applied_rec_ranks);
      const succeededRecIds: string[] = [];
      const approvedItems: Array<{ recommendation_id: string; priority_rank: SlotPriorityRank }> = [];
      for (const rid of allowedRecIds) {
        const assignRes = await selectAndReleasePartnerCoverage(rid, partnerId, contactEmail, contactPhone);
        if (assignRes && assignRes.success === false) {
          setActionFeedback({
            type: 'error',
            message: assignRes.message || assignRes.error || `Could not assign ${rid}.`,
          });
          continue;
        }
        succeededRecIds.push(rid);
        const rawRank =
          coverageRanks[rid] ||
          getPartnerCoveragePriorityRank(rid, partnerId) ||
          partnerReservedRanks[rid] ||
          fallbackRanks[rid] ||
          1;
        const explicitRank: SlotPriorityRank = sanitizeSlotPriorityRank(rawRank) || 1;
        await setPartnerCoveragePriorityRank(rid, partnerId, explicitRank);
        approvedItems.push({ recommendation_id: rid, priority_rank: explicitRank });
      }

      if (succeededRecIds.length === 0) return;

      // 1b. Promote approved reservations to permanent status and release any unselected reserved slots
      const studioToken = await getStudioAccessToken();
      const promoteRes = await adminApprovePartnerSlotReservations(
        partnerId,
        approvedItems,
        studioToken || undefined
      );
      if (!promoteRes.success) {
        setActionFeedback({
          type: 'error',
          message:
            promoteRes.message ||
            'Coverage assigned, but promoting reserved slots to permanent status failed.',
        });
      } else {
        const nextAppliedRanks: Record<string, SlotPriorityRank> = {};
        approvedItems.forEach((item) => {
          nextAppliedRanks[item.recommendation_id] = item.priority_rank;
        });
        setQueue((prev) =>
          prev.map((item) =>
            item.partner_id === partnerId
              ? {
                  ...item,
                  applied_recs: succeededRecIds,
                  applied_rec_ranks: nextAppliedRanks,
                }
              : item
          )
        );
      }

      // 2. Local SafeStorage snapshot update for portal partners
      const portalPartnersRaw = safeStorage.getItem('idemo_portal_partners');
      const list = portalPartnersRaw ? JSON.parse(portalPartnersRaw) : [];
      let found = false;
      const updated = list.map((p: any) => {
        if (p.id === partnerId || (p.publicCode && p.publicCode.toUpperCase() === partnerCode.toUpperCase()) || (p.pin && p.pin === partnerCode)) {
          found = true;
          const currentRecs = Array.isArray(p.assignedRecs) ? p.assignedRecs : [];
          const combined = Array.from(new Set([...currentRecs, ...succeededRecIds])).slice(0, 12);
          return { ...p, status: 'Active', eligibility: true, assignedRecs: combined };
        }
        return p;
      });
      if (!found) {
        updated.push({
          id: partnerId,
          name: partnerName || partnerCode,
          publicCode: partnerCode,
          pin: '',
          category: 'Tourist Guide',
          status: 'Active',
          capabilities: ['Local Guide', 'Cultural Tours'],
          languages: ['Serbian', 'English'],
          geography: 'Belgrade Metro & Serbia',
          channels: ['WhatsApp'],
          contactPhone: selectedProfile?.published_contact_phone || selectedProfile?.draft_contact_phone || '',
          instagram: `@${partnerCode.toLowerCase()}`,
          assignedRecs: succeededRecIds.slice(0, 12),
          contributions: Math.min(succeededRecIds.length, 12),
          reliability: 100,
          eligibility: true
        });
      }
      safeStorage.setItem('idemo_portal_partners', JSON.stringify(updated));

      // 3. Update passport snapshot with approved_recs
      try {
        const passKey = `idemo_partner_passport_${partnerId.toUpperCase()}`;
        const existingPass = safeStorage.getItem(passKey);
        if (existingPass) {
          const parsedPass = JSON.parse(existingPass);
          safeStorage.setItem(passKey, JSON.stringify({
            ...parsedPass,
            review_status: 'approved',
            approved_recs: succeededRecIds.slice(0, 12),
            updated_at: new Date().toISOString()
          }));
        }
      } catch {
        // ignore
      }

      const displayName = partnerName || partnerCode;
      setRecAssignFeedback(
        `Approved & permanently locked ${succeededRecIds.length} recommendation slot(s) for ${displayName}. Any unselected reserved slots were returned to the availability pool.`
      );
      setTimeout(() => setRecAssignFeedback(null), 6000);
    } catch (err: any) {
      console.warn('Failed assigning recommendations in studio:', err);
    }
  };

  const handleRejectSingleSlot = async (recId: string, recTitle: string) => {
    if (!selectedProfile || !isAuthorized) return;
    setReleasingSlotRecId(recId);
    setActionFeedback(null);
    try {
      const token = await getStudioAccessToken();
      const res = await adminReleasePartnerSlotReservation(
        selectedProfile.partner_id,
        recId,
        'curator_rejected_slot',
        token || undefined
      );
      if (!res.success) {
        setActionFeedback({
          type: 'error',
          message: res.message || res.error || `Could not reject reserved slot for "${recTitle}".`,
        });
        return;
      }

      setSelectedRecIds((prev) => {
        const next = new Set(prev);
        next.delete(recId);
        return next;
      });
      setCoverageRanks((prev) => {
        const next = { ...prev };
        delete next[recId];
        return next;
      });
      setQueue((prev) =>
        prev.map((item) => {
          if (item.partner_id !== selectedProfile.partner_id) return item;
          const nextApplied = (item.applied_recs || []).filter((id) => id !== recId);
          const nextRanks = { ...sanitizeAppliedRecRanks(item.applied_rec_ranks) };
          delete nextRanks[recId];
          return {
            ...item,
            applied_recs: nextApplied,
            applied_rec_ranks: nextRanks,
          };
        })
      );
      setRecAssignFeedback(
        `Rejected reserved slot for "${recTitle}" — returned immediately to the availability pool.`
      );
      setTimeout(() => setRecAssignFeedback(null), 6000);
    } finally {
      setReleasingSlotRecId(null);
    }
  };

  const handleReviewAction = async (action: 'approve' | 'request_changes' | 'reject') => {
    if (!selectedProfile) return;

    if (!isAuthorized) {
      setActionFeedback({
        type: 'error',
        message: 'Administrative authorization required. Global Creator, Country Super Admin, Editorial Lead, or Partner Manager access is required to review Partner Passports.'
      });
      return;
    }

    setActionLoading(true);
    setActionFeedback(null);

    const token = await getStudioAccessToken();

    const trimmedNote = reviewNote.trim();
    if ((action === 'request_changes' || action === 'reject') && !trimmedNote) {
      setActionLoading(false);
      setActionFeedback({
        type: 'error',
        message:
          action === 'reject'
            ? 'A review note explaining the rejection reason is required before rejecting and releasing reserved slots.'
            : 'A review note explaining requested changes is required when requesting changes.'
      });
      return;
    }

    const res = await adminReviewPartnerProfile(
      selectedProfile.partner_id,
      action,
      trimmedNote || undefined,
      token || undefined,
      selectedProfile
    );

    if (!res.success) {
      setActionLoading(false);
      setActionFeedback({
        type: 'error',
        message: res.message || res.error || `Failed to perform ${action} on partner profile.`
      });
      return;
    }

    if (action === 'approve') {
      const recsToAssign = selectedRecIds.size > 0 ? Array.from(selectedRecIds) : (selectedProfile.applied_recs || []);
      if (recsToAssign.length > 0) {
        await handleAssignAppliedRecs(selectedProfile.partner_id, selectedProfile.partner_code, recsToAssign, selectedProfile.partner_name);
      } else {
        await adminApprovePartnerSlotReservations(selectedProfile.partner_id, [], token || undefined);
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('idemo_partners_updated'));
      }
      setQueue((prev) =>
        prev.map((item) =>
          item.partner_id === selectedProfile.partner_id
            ? { ...item, review_status: 'approved' }
            : item
        )
      );
    } else if (action === 'reject') {
      await adminReleasePartnerSlotReservation(
        selectedProfile.partner_id,
        null,
        'curator_rejected',
        token || undefined
      );
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('idemo_partners_updated'));
      }
      setSelectedRecIds(new Set());
      setCoverageRanks({});
      setQueue((prev) =>
        prev.map((item) =>
          item.partner_id === selectedProfile.partner_id
            ? {
                ...item,
                review_status: 'rejected',
                applied_recs: [],
                applied_rec_ranks: {},
              }
            : item
        )
      );
    }

    setActionLoading(false);
    setActionFeedback({
      type: 'success',
      message:
        action === 'approve'
          ? `Partner Passport for ${selectedProfile.partner_name} (${selectedProfile.partner_code}) approved, published, and reserved slots locked permanently.`
          : action === 'reject'
            ? `Partner Passport for ${selectedProfile.partner_name} (${selectedProfile.partner_code}) rejected. All reserved recommendation slots have been returned to the availability pool.`
            : `Partner Passport submission for ${selectedProfile.partner_name} (${selectedProfile.partner_code}) successfully returned for changes.`
    });
    setReviewNote('');
    // Refresh queue after action
    await loadQueue(statusFilter, true);
  };

  return (
    <div className="space-y-6">
      {/* Top Subnav Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E5E3DB] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('passports')}
          className={`px-4 py-2 rounded-xl font-serif text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'passports'
              ? 'bg-[#1E2E20] text-white shadow-xs'
              : 'bg-white border border-[#E5E3DB] text-[#8C8A7D] hover:text-[#1E2E20]'
          }`}
        >
          <FileCheck size={14} className={activeTab === 'passports' ? 'text-[#C5A059]' : ''} />
          <span>Partner Passports</span>
          <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${activeTab === 'passports' ? 'bg-[#C5A059] text-[#1E2E20]' : 'bg-[#FAF9F5] text-[#8C8A7D]'}`}>
            {queue.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('proposals');
            loadProposals();
          }}
          className={`px-4 py-2 rounded-xl font-serif text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'proposals'
              ? 'bg-[#1E2E20] text-white shadow-xs'
              : 'bg-white border border-[#E5E3DB] text-[#8C8A7D] hover:text-[#1E2E20]'
          }`}
        >
          <Sparkles size={14} className={activeTab === 'proposals' ? 'text-[#C5A059]' : ''} />
          <span>New Recommendation Proposals</span>
          <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${activeTab === 'proposals' ? 'bg-[#C5A059] text-[#1E2E20]' : 'bg-[#FAF9F5] text-[#8C8A7D]'}`}>
            {proposals.length}
          </span>
        </button>
      </div>

      {activeTab === 'proposals' ? (
        /* CREATOR DECISION PROPOSALS DESK */
        <div className="space-y-4">
          <div className="bg-white border border-[#E5E3DB] rounded-2xl p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-base font-bold text-[#1E2E20] flex items-center gap-2">
                <Compass size={18} className="text-[#C5A059]" />
                <span>Creator Decision Queue — Partner Proposals</span>
                <span className="px-2 py-0.5 rounded-md text-[9.5px] font-mono uppercase font-bold bg-[#FAF9F5] border border-[#E5E3DB] text-[#5C5A4D]">
                  {proposalsSource === 'supabase' ? 'Supabase SSOT' : 'Local Preview'}
                </span>
              </h3>
              <p className="text-xs font-sans text-[#8C8A7D] mt-0.5">
                1-tap Creator review: green-checked Partner spots & packages with human media selection and governed draft enqueue.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 font-mono text-[11px] bg-[#FAF9F5] p-1 rounded-xl border border-[#E5E3DB]">
                {(
                  [
                    { id: 'ready', label: 'Ready for Creator' },
                    { id: 'pending', label: 'All Pending' },
                    { id: 'approved', label: 'Approved' },
                    { id: 'all', label: 'All' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setProposalFilter(f.id)}
                    className={`px-2.5 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                      proposalFilter === f.id
                        ? 'bg-[#23251E] text-white shadow-xs'
                        : 'text-[#8C8A7D] hover:text-[#1E2E20]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void loadProposals()}
                className="p-2 rounded-xl bg-[#FAF9F5] border border-[#E5E3DB] text-[#1E2E20] hover:bg-[#E5E3DB]/30 transition-all cursor-pointer"
                title="Refresh Proposals"
              >
                <RefreshCw size={15} />
              </button>
            </div>
          </div>

          {proposalFeedback && (
            <div
              className={`p-3.5 rounded-xl text-xs font-mono flex items-center gap-2 border ${
                proposalFeedback.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              {proposalFeedback.type === 'error' ? (
                <AlertTriangle size={16} className="text-red-600 shrink-0" />
              ) : (
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              )}
              <span>{proposalFeedback.msg}</span>
            </div>
          )}

          {filteredProposals.length === 0 ? (
            <div className="bg-white border border-[#E5E3DB] rounded-2xl p-8 text-center space-y-1.5">
              <CheckCircle2 size={24} className="mx-auto text-emerald-700" />
              <p className="font-serif text-base font-bold text-[#1E2E20]">
                {proposalFilter === 'ready'
                  ? 'No proposals waiting in Ready-for-Creator queue'
                  : 'No partner proposals in this view'}
              </p>
              <p className="text-xs font-sans text-[#8C8A7D]">
                {proposalFilter === 'ready'
                  ? 'Switch to "All Pending" to inspect proposals that still need editorial preparation.'
                  : 'New Partner proposals submitted via the Partner Portal will appear here automatically.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredProposals.map((prop) => (
                <CreatorDecisionCard
                  key={prop.id}
                  proposal={prop}
                  isSubmitting={decidingProposalId === prop.id}
                  onDecide={handleCreatorProposalDecision}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        /* PASSPORTS DESK */
        <>
          {/* Header & Filter Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#E5E3DB] rounded-2xl p-4 shadow-xs">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-lg font-bold text-[#1E2E20] tracking-tight">
                  Partner Passport Submissions
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#FAF9F5] border border-[#E5E3DB] text-[#8C8A7D] font-bold">
                  Queue: {queue.length}
                </span>
              </div>
              <p className="text-xs font-sans text-[#8C8A7D] mt-0.5">
                Editorial review desk for partner biography introductions, professional photography, and photo consent.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* Status Filter Tabs */}
          <div className="flex items-center gap-1 font-mono text-xs bg-[#FAF9F5] p-1 rounded-xl border border-[#E5E3DB]">
            {(
              [
                { id: 'pending_review', label: 'Pending' },
                { id: 'changes_requested', label: 'Changes Req.' },
                { id: 'approved', label: 'Approved' },
                { id: 'rejected', label: 'Rejected' },
                { id: 'all', label: 'All' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  statusFilter === f.id
                    ? 'bg-[#23251E] text-white shadow-xs'
                    : 'text-[#8C8A7D] hover:text-[#1E2E20]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => loadQueue(statusFilter, true)}
            disabled={refreshing || loading}
            className="p-2 rounded-xl bg-[#FAF9F5] border border-[#E5E3DB] text-[#1E2E20] hover:bg-[#E5E3DB]/30 transition-all cursor-pointer disabled:opacity-50"
            title="Refresh Queue"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin text-[#C5A059]' : ''} />
          </button>
        </div>
      </div>

      {/* Authorization Warning Banner if not authorized */}
      {!isAuthorized && session && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-center gap-2.5">
          <ShieldAlert size={16} className="text-amber-600 shrink-0" />
          <span>
            <strong>Read-Only Access:</strong> Your role ({session.role}) can view Passport submissions but cannot approve or request changes. Global Creator, Country Super Admin, Editorial Lead, or Partner Manager authorization is required for review actions.
          </span>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-900 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="text-red-600 shrink-0" />
            <span><strong>{error.code}:</strong> {error.message}</span>
          </div>
          <button
            onClick={() => loadQueue(statusFilter, true)}
            className="px-3 py-1 bg-red-100 hover:bg-red-200 text-red-800 rounded-lg font-mono font-bold text-[11px] cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Queue List */}
        <div className="space-y-3 max-h-[680px] overflow-y-auto pr-1">
          {loading ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-[#E5E3DB] text-xs font-mono text-[#8C8A7D]">
              <RefreshCw size={18} className="animate-spin mx-auto mb-2 text-[#C5A059]" />
              Loading Partner Passport review queue...
            </div>
          ) : queue.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-[#E5E3DB] text-xs font-mono text-[#8C8A7D]">
              No Partner Passport submissions found for status <span className="font-bold text-[#1E2E20]">"{statusFilter}"</span>.
            </div>
          ) : (
            queue.map((item) => {
              const isSelected = item.partner_id === selectedPartnerId;
              const isPending = item.review_status === 'pending_review';
              const isApprovedStatus = item.review_status === 'approved';

              return (
                <div
                  key={item.partner_id}
                  onClick={() => setSelectedPartnerId(item.partner_id)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-white border-[#23251E] shadow-sm ring-1 ring-[#23251E]/10'
                      : 'bg-[#FAF9F5] border-[#E5E3DB] hover:border-[#23251E]/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-serif font-bold text-[#1E2E20] text-sm truncate max-w-[170px]">
                        {item.partner_name}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#23251E]/5 font-bold text-[#23251E] shrink-0">
                        {item.partner_code}
                      </span>
                    </div>

                    <span
                      className={`text-[9px] font-mono px-2 py-0.5 rounded-full uppercase font-bold tracking-wider border shrink-0 ${
                        isApprovedStatus
                          ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]'
                          : item.review_status === 'rejected'
                          ? 'bg-red-50 text-red-800 border-red-200'
                          : isPending
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-purple-50 text-purple-800 border-purple-200'
                      }`}
                    >
                      {String(item.review_status || 'review').replace(/_/g, ' ')}
                    </span>
                  </div>

                  {/* Intro Snippet */}
                  <p className="mt-2 text-xs font-sans text-[#8C8A7D] line-clamp-2 italic">
                    "{item.introduction_draft || 'No introduction draft provided.'}"
                  </p>

                  <div className="mt-3 pt-2 border-t border-[#E5E3DB]/60 flex items-center justify-between text-[10px] font-mono text-[#8C8A7D]">
                    <span className="flex items-center gap-1">
                      <Clock size={11} />
                      {item.submitted_at ? new Date(item.submitted_at).toLocaleDateString() : 'N/A'}
                    </span>

                    <div className="flex items-center gap-2">
                      {/* Photo indicator */}
                      <span className={`flex items-center gap-1 font-bold ${item.photo_available ? 'text-emerald-700' : 'text-[#8C8A7D]'}`}>
                        <ImageIcon size={11} />
                        {item.photo_available ? 'Photo Available' : 'No Photo'}
                      </span>

                      {/* Consent badge */}
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                        item.photo_consent_given && !item.photo_consent_withdrawn
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {item.photo_consent_given && !item.photo_consent_withdrawn ? 'Consent' : 'No Consent'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Column: Detailed Review Panel */}
        <div className="lg:col-span-2">
          {!selectedProfile ? (
            <div className="bg-white border border-[#E5E3DB] rounded-3xl p-12 text-center text-xs font-mono text-[#8C8A7D] h-full flex flex-col items-center justify-center">
              <FileCheck size={32} className="text-[#8C8A7D]/40 mb-3" />
              Select a partner passport submission from the queue to review.
            </div>
          ) : (
            <div className="bg-white border border-[#E5E3DB] rounded-3xl p-6 shadow-xs space-y-6">
              {/* Header Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E5E3DB] pb-4 gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-[#8C8A7D] font-bold">
                      Partner Code: {selectedProfile.partner_code}
                    </span>
                    <span className="text-[10px] font-mono text-[#8C8A7D]">
                      ID: {selectedProfile.partner_id}
                    </span>
                  </div>
                  <h3 className="font-serif text-xl font-bold text-[#1E2E20] mt-0.5">
                    {selectedProfile.partner_name}
                  </h3>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#FAF9F5] border border-[#E5E3DB] font-bold text-[#1E2E20]">
                    v{selectedProfile.content_version}
                  </span>
                  <span className={`text-[10px] font-mono px-2.5 py-1 rounded-full font-bold uppercase tracking-wider border ${
                    selectedProfile.review_status === 'approved'
                      ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]'
                      : selectedProfile.review_status === 'rejected'
                      ? 'bg-red-50 text-red-800 border-red-200'
                      : selectedProfile.review_status === 'pending_review'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-purple-50 text-purple-800 border-purple-200'
                  }`}>
                    {String(selectedProfile.review_status || 'review').replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              {/* Submission Metadata */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#FAF9F5] p-3.5 rounded-2xl border border-[#E5E3DB] text-xs font-mono">
                <div>
                  <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Submitted</span>
                  <span className="text-[#1E2E20] font-semibold">
                    {selectedProfile.submitted_at ? new Date(selectedProfile.submitted_at).toLocaleString() : 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Partner Base</span>
                  <span className="text-[#1E2E20] font-semibold flex items-center gap-1 truncate" title={ALL_CANONICAL_REGIONS[selectedProfile.canonical_region || '']?.nameEn || selectedProfile.canonical_region || activeCountryMeta.name.en}>
                    <MapPin size={12} className="text-[#8A1F1F] shrink-0" />
                    <span className="truncate">{ALL_CANONICAL_REGIONS[selectedProfile.canonical_region || '']?.nameEn || selectedProfile.canonical_region || activeCountryMeta.name.en}</span>
                  </span>
                </div>
                <div>
                  <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Photo Consent</span>
                  <span className={`font-bold ${selectedProfile.photo_consent_given && !selectedProfile.photo_consent_withdrawn ? 'text-emerald-700' : 'text-red-700'}`}>
                    {selectedProfile.photo_consent_given ? (selectedProfile.photo_consent_withdrawn ? 'Consent Withdrawn' : 'Granted') : 'Not Granted'}
                  </span>
                </div>
                <div>
                  <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Word Count</span>
                  <span className="text-[#1E2E20] font-semibold">
                    {selectedProfile.introduction_word_count} words
                  </span>
                </div>
              </div>

              {/* Proposal 2: Credential & Operational Matching Profile Card */}
              <div className="p-4 bg-[#FAF9F5] rounded-2xl border border-[#E5E3DB] space-y-3">
                <div className="flex items-center justify-between border-b border-[#E5E3DB] pb-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={16} className="text-[#8A1F1F]" />
                    <span className="font-serif text-sm font-bold text-[#1E2E20]">
                      Credential & Operational Profile
                    </span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase border ${
                    selectedProfile.partner_type === 'Organisation'
                      ? 'bg-blue-50 text-blue-900 border-blue-200'
                      : 'bg-amber-50 text-amber-900 border-amber-200'
                  }`}>
                    {selectedProfile.partner_type === 'Organisation' ? '🏢 Agency / Organisation' : '👤 Individual Specialist'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs font-mono">
                  {/* Contact details */}
                  <div>
                    <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Contact Channel</span>
                    <span className="text-[#1E2E20] font-semibold block truncate">
                      📞 {selectedProfile.draft_contact_phone || selectedProfile.published_contact_phone || 'None'}
                    </span>
                    <span className="text-[#1E2E20] font-semibold block truncate">
                      ✉️ {selectedProfile.draft_contact_email || selectedProfile.published_contact_email || 'None'}
                    </span>
                  </div>

                  {/* Entity specific credentials */}
                  {selectedProfile.partner_type === 'Organisation' ? (
                    <>
                      <div>
                        <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Agency Website</span>
                        {selectedProfile.website ? (
                          <a
                            href={selectedProfile.website.startsWith('http') ? selectedProfile.website : `https://${selectedProfile.website}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#8A1F1F] font-semibold hover:underline flex items-center gap-1 truncate"
                          >
                            <span>{selectedProfile.website}</span>
                            <Globe size={11} />
                          </a>
                        ) : (
                          <span className="text-[#8C8A7D] italic">No website provided</span>
                        )}
                      </div>

                      <div>
                        <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">PIB (Registration Tax ID)</span>
                        {selectedProfile.pib ? (
                          <span className="font-semibold flex items-center gap-1 text-[#1E2E20]">
                            <span>{selectedProfile.pib}</span>
                            {/^\d{9}$/.test(selectedProfile.pib.trim()) && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] bg-emerald-100 text-emerald-800 font-bold">
                                ✓ Valid PIB
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-[#8C8A7D] italic">Unspecified</span>
                        )}
                      </div>
                    </>
                  ) : (
                    <div>
                      <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Tourist Guide Licence</span>
                      {selectedProfile.guide_licence ? (
                        <span className="font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-block mt-0.5">
                          🎖️ {selectedProfile.guide_licence}
                        </span>
                      ) : (
                        <span className="text-[#8C8A7D] italic">Unspecified</span>
                      )}
                    </div>
                  )}

                  {/* Transport arrangement & passenger capacities */}
                  <div>
                    <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Passenger Transport</span>
                    {(() => {
                      const arr = sanitizeTransportArrangement(selectedProfile.transport_arrangement);
                      const caps = resolveEffectiveTransportCapacities(
                        selectedProfile.transport_capacities,
                        selectedProfile.transport_capacity,
                        arr
                      );
                      const arrLabel =
                        arr === 'own_fleet'
                          ? 'We operate transport'
                          : arr === 'licensed_carriers'
                            ? 'Arranged via licensed carriers'
                            : arr === 'own_and_licensed'
                              ? 'Operate & arrange transport'
                              : arr === 'none'
                                ? 'No transport offered'
                                : caps.length > 0
                                  ? 'Arrangement unspecified (legacy)'
                                  : 'No transport (legacy / unspecified)';
                      const capLabels: Record<string, string> = {
                        '1-4': '1–4 pax',
                        '5-8': '5–8 pax',
                        '9-19': '9–19 pax',
                        '20+': '20+ pax',
                      };
                      return (
                        <div className="space-y-1 mt-0.5">
                          <span className="font-semibold text-[#1E2E20] block">{arrLabel}</span>
                          {caps.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {caps.map((cap) => (
                                <span
                                  key={cap}
                                  className="px-1.5 py-0.5 rounded bg-white border border-[#E5E3DB] text-[9.5px] font-bold text-[#1E2E20]"
                                >
                                  {capLabels[cap] || cap}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Service Coverage */}
                  <div>
                    <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Service Coverage</span>
                    {(() => {
                      const scope = sanitizeServiceCoverageScope(selectedProfile.service_coverage_scope);
                      const regions = sanitizeServiceCoverageRegions(selectedProfile.service_coverage_regions ?? []);
                      if (scope === 'nationwide') {
                        return (
                          <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px]">
                            All of {activeCountryMeta.name.en} (Nationwide)
                          </span>
                        );
                      }
                      if (scope === 'regional' && regions.length > 0) {
                        return (
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {regions.map((rid) => (
                              <span
                                key={rid}
                                className="px-1.5 py-0.5 rounded bg-white border border-[#E5E3DB] text-[9.5px] font-bold text-[#1E2E20]"
                              >
                                {ALL_CANONICAL_REGIONS[rid]?.nameEn || rid}
                              </span>
                            ))}
                          </div>
                        );
                      }
                      return (
                        <span className="text-[#8C8A7D] italic block mt-0.5">
                          Unconfirmed (using base: {ALL_CANONICAL_REGIONS[selectedProfile.canonical_region || '']?.nameEn || activeCountryMeta.name.en})
                        </span>
                      );
                    })()}
                  </div>

                  {/* Advance booking notice */}
                  <div>
                    <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Advance Booking Notice</span>
                    <span className="font-semibold text-[#1E2E20]">
                      {selectedProfile.notice_window === 'same_day' ? '⚡ Same Day' :
                       selectedProfile.notice_window === '48h' ? '⏱️ 48+ Hours' :
                       '🕒 24 Hours'}
                    </span>
                  </div>

                  {/* Languages */}
                  <div>
                    <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Languages</span>
                    <div className="flex flex-wrap gap-1 mt-0.5">
                      {(selectedProfile.languages && selectedProfile.languages.length > 0 ? selectedProfile.languages : ['Serbian', 'English']).map(l => (
                        <span key={l} className="px-1.5 py-0.2 rounded bg-white border border-[#E5E3DB] text-[9.5px] font-bold text-[#1E2E20]">
                          {l}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Medical Practice Credentials (shown when partner declares clinical practice) */}
              {selectedProfile.medical_credentials?.enabled && (
                <div
                  data-testid="studio-passport-medical-credentials"
                  className="bg-[#FAF9F5] p-4 rounded-2xl border border-[#800020]/20 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-serif text-sm font-bold text-[#1E2E20] flex items-center gap-2">
                      <ShieldCheck size={15} className="text-[#800020]" />
                      <span>Medical Practice Credentials</span>
                    </h4>
                    <span
                      className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                        selectedProfile.medical_verification_status === 'verified'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : selectedProfile.medical_verification_status === 'suspended'
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {selectedProfile.medical_verification_status === 'verified'
                        ? 'Verified Medical Practice'
                        : selectedProfile.medical_verification_status === 'suspended'
                          ? 'Clinical Verification Suspended'
                          : 'Pending Clinical Verification'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs font-sans">
                    <div>
                      <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Ministry License #</span>
                      <span className="font-mono font-semibold text-[#1E2E20]">
                        {selectedProfile.medical_credentials.ministryLicenseNumber || 'Not provided'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Chamber Reg. ID</span>
                      <span className="font-mono font-semibold text-[#1E2E20]">
                        {selectedProfile.medical_credentials.chamberRegistrationId || 'Not provided'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Lead Specialist</span>
                      <span className="font-semibold text-[#1E2E20]">
                        {selectedProfile.medical_credentials.leadSpecialistName || 'Not provided'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Typical Stay</span>
                      <span className="font-semibold text-[#1E2E20]">
                        {selectedProfile.medical_credentials.typicalStayDays || 'Not specified'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Recovery Pace</span>
                      <span className="font-semibold text-[#1E2E20]">
                        {selectedProfile.medical_credentials.recoveryPace === 'indoor_uv_safe'
                          ? 'Indoor / Sun-Protected'
                          : selectedProfile.medical_credentials.recoveryPace === 'same_day_active'
                            ? 'Same-Day Light Activity'
                            : 'Gentle & Unhurried'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Governance Attestations</span>
                      <span className="font-semibold text-[#1E2E20]">
                        {selectedProfile.medical_credentials.transparentFeeRangeConfirmed ? '✓ Transparent fees' : '✗ Fee range unconfirmed'}
                        {' · '}
                        {selectedProfile.medical_credentials.clinicalBoundaryAttested ? '✓ Non-emergency scope' : '✗ Scope unconfirmed'}
                      </span>
                    </div>
                  </div>

                  {selectedProfile.medical_credentials.specialties?.length > 0 && (
                    <div>
                      <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold mb-1">Clinical Specialties</span>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedProfile.medical_credentials.specialties.map((spec) => (
                          <span
                            key={spec}
                            className="px-2 py-0.5 rounded bg-white border border-[#800020]/25 text-[10px] font-bold text-[#800020]"
                          >
                            {getMedicalSubcategoryLabel(spec, 'en')}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedProfile.medical_credentials.accreditations?.length > 0 && (
                    <div>
                      <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold mb-1">Accreditations</span>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedProfile.medical_credentials.accreditations.map((acc) => (
                          <span
                            key={acc}
                            className="px-2 py-0.5 rounded bg-white border border-[#E5E3DB] text-[10px] font-semibold text-[#1E2E20]"
                          >
                            {acc}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 text-[10.5px] font-sans text-[#1E2E20]">
                    {selectedProfile.medical_credentials.internationalCoordinator && (
                      <span className="px-2 py-0.5 rounded bg-white border border-[#E5E3DB]">✓ International coordinator</span>
                    )}
                    {selectedProfile.medical_credentials.remotePreConsult && (
                      <span className="px-2 py-0.5 rounded bg-white border border-[#E5E3DB]">✓ Remote pre-consult</span>
                    )}
                    {selectedProfile.medical_credentials.airportTransferSupport && (
                      <span className="px-2 py-0.5 rounded bg-white border border-[#E5E3DB]">✓ Airport transfer support</span>
                    )}
                    {selectedProfile.medical_credentials.recoveryStayCoordination && (
                      <span className="px-2 py-0.5 rounded bg-white border border-[#E5E3DB]">✓ Recovery stay coordination</span>
                    )}
                  </div>

                  {selectedProfile.medical_credentials.betweenAppointmentsNote && (
                    <div className="bg-white rounded-xl border border-[#E5E3DB] p-2.5 text-xs text-[#1E2E20]">
                      <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold mb-0.5">Between-Appointments Visitor Note</span>
                      <p className="leading-relaxed">{selectedProfile.medical_credentials.betweenAppointmentsNote}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Hospitality Passport Verification (shown when Organisation partner submits Hospitality draft or published profile) */}
              {(selectedProfile.hospitality_profile_draft?.enabled || selectedProfile.hospitality_profile_published?.enabled) && (() => {
                const hDraft = selectedProfile.hospitality_profile_draft;
                const hPub = selectedProfile.hospitality_profile_published;
                const hActive = hDraft?.enabled ? hDraft : hPub!;
                const hCopy = getPrivateEscapesCopy('en');
                const hStatus: HospitalityVerificationStatus =
                  (selectedProfile.hospitality_verification_status as HospitalityVerificationStatus) || 'not_applicable';
                const isSpa = isStandaloneSpaCategory(hActive.property_category);

                const handleHospitalityAction = async (nextStatus: 'profile_complete' | 'suspended') => {
                  setHospitalityActionLoading(true);
                  setActionFeedback(null);
                  const res = await verifyPartnerHospitalityProfileAdmin({
                    partnerId: selectedProfile.partner_id,
                    status: nextStatus,
                    reviewNote: reviewNote.trim() || undefined,
                  });
                  setHospitalityActionLoading(false);
                  if (!res.success) {
                    setActionFeedback({
                      type: 'error',
                      message: res.error || 'Could not update Hospitality Profile status.',
                    });
                    return;
                  }
                  setQueue((prev) =>
                    prev.map((item) =>
                      item.partner_id === selectedProfile.partner_id
                        ? {
                            ...item,
                            hospitality_verification_status: nextStatus,
                            ...(nextStatus === 'profile_complete' && hDraft?.enabled
                              ? { hospitality_profile_published: hDraft }
                              : nextStatus === 'suspended'
                                ? { hospitality_profile_published: null }
                                : {}),
                          }
                        : item
                    )
                  );
                  setActionFeedback({
                    type: 'success',
                    message:
                      nextStatus === 'profile_complete'
                        ? 'Hospitality Profile suspension lifted and active profile restored.'
                        : 'Hospitality Profile suspended by IDEMO Studio.',
                  });
                };

                return (
                  <div
                    data-testid="studio-passport-hospitality-review"
                    className="bg-[#FAF9F5] p-4 rounded-2xl border border-[#800020]/25 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-serif text-sm font-bold text-[#1E2E20] flex items-center gap-2">
                        <Building2 size={15} className="text-[#800020]" />
                        <span>{hCopy.studioHospitalitySectionTitle}</span>
                      </h4>
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border bg-white border-[#800020]/25 text-[#800020]">
                        {hCopy.verificationStatuses[hStatus]}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs font-sans">
                      <div>
                        <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Property Category</span>
                        <span className="font-semibold text-[#1E2E20]">
                          {hCopy.propertyCategories[hActive.property_category] || hActive.property_category}
                        </span>
                      </div>
                      {!isSpa && (
                        <>
                          <div>
                            <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Classification</span>
                            <span className="font-semibold text-[#1E2E20]">
                              {hActive.star_classification
                                ? hCopy.starClassifications[hActive.star_classification]
                                : 'Not provided'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Accommodation Categories</span>
                            <span className="font-semibold text-[#1E2E20]">
                              {hActive.accommodation_categories?.length
                                ? hActive.accommodation_categories.join(', ')
                                : 'None listed'}
                            </span>
                          </div>
                        </>
                      )}
                      <div>
                        <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Reservation Contact</span>
                        <span className="font-semibold text-[#1E2E20]">
                          {[hActive.reservation_phone, hActive.reservation_email].filter(Boolean).join(' · ') || 'Not provided'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">Official Website</span>
                        <span className="font-mono text-[#1E2E20] break-all">
                          {hActive.official_website || 'Not provided'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold">
                          Private Property Photos ({hActive.property_photo_paths?.length || 0}/{MAX_HOSPITALITY_PHOTOS})
                        </span>
                        <span className="text-[#1E2E20]">
                          {hActive.property_photo_paths?.length
                            ? hActive.property_photo_paths.map((p) => p.split('/').pop()).join(', ')
                            : 'None uploaded'}
                        </span>
                      </div>
                    </div>

                    {hActive.property_photo_paths?.length > 0 &&
                      import.meta.env.DEV &&
                      isPrivateEscapesDevDemoEnabled() &&
                      isUno1PartnerIdentifier(selectedProfile.partner_id) && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                          {hActive.property_photo_paths.map((photoPath) => {
                            const url = resolveDemoHospitalityPhotoPreviewUrl(photoPath);
                            if (!url) return null;
                            return (
                              <div
                                key={photoPath}
                                className="rounded-xl overflow-hidden border border-[#E5E3DB] bg-white"
                              >
                                <img
                                  src={url}
                                  alt={photoPath.split('/').pop() || 'Property photo'}
                                  className="w-full h-20 object-cover"
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}

                    {hActive.facilities?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {hActive.facilities.map((fac) => (
                          <span
                            key={fac}
                            className="px-2 py-0.5 rounded bg-white border border-[#E5E3DB] text-[10px] font-semibold text-[#1E2E20]"
                          >
                            {hCopy.facilities[fac] || fac}
                          </span>
                        ))}
                      </div>
                    )}

                    {hActive.reservation_instructions && (
                      <div className="bg-white rounded-xl border border-[#E5E3DB] p-2.5 text-xs text-[#1E2E20]">
                        <span className="text-[#8C8A7D] block text-[10px] uppercase font-bold mb-0.5">
                          Direct Reservation Instructions
                        </span>
                        <p className="leading-relaxed">{hActive.reservation_instructions}</p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5E3DB]">
                      {hStatus === 'suspended' && (
                        <button
                          type="button"
                          data-testid="studio-restore-hospitality-btn"
                          disabled={!isAuthorized || hospitalityActionLoading}
                          onClick={() => void handleHospitalityAction('profile_complete')}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#2E6B42] hover:bg-[#235434] text-white text-xs font-semibold cursor-pointer disabled:opacity-45"
                        >
                          Lift Suspension & Restore Profile
                        </button>
                      )}
                      {hStatus !== 'suspended' && (
                        <button
                          type="button"
                          data-testid="studio-suspend-hospitality-btn"
                          disabled={!isAuthorized || hospitalityActionLoading}
                          onClick={() => void handleHospitalityAction('suspended')}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#800020]/30 bg-white hover:bg-[#800020]/5 text-[#800020] text-xs font-semibold cursor-pointer disabled:opacity-45"
                        >
                          {hCopy.studioSuspendHospitalityBtn}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Photo Preview & Consent */}
              <div className="space-y-2">
                <h4 className="font-serif text-sm font-bold text-[#1E2E20] flex items-center gap-2">
                  <ImageIcon size={15} className="text-[#C5A059]" />
                  <span>Professional Portrait Photo</span>
                </h4>

                {selectedProfile.photo_available && selectedProfile.photo_url ? (
                  <div className="flex flex-col sm:flex-row items-start gap-4 p-4 bg-[#FAF9F5] rounded-2xl border border-[#E5E3DB]">
                    <img
                      key={`${selectedProfile.partner_id}:${selectedProfile.photo_url}`}
                      ref={(el) => {
                        if (el && el.complete) {
                          if (el.naturalWidth > 0 && photoRenderState === 'loading') {
                            setPhotoRenderState('loaded');
                          } else if (el.naturalWidth === 0 && photoRenderState === 'loading') {
                            setPhotoRenderState('error');
                          }
                        }
                      }}
                      src={selectedProfile.photo_url}
                      alt={selectedProfile.partner_name}
                      referrerPolicy="no-referrer"
                      onLoad={() => setPhotoRenderState('loaded')}
                      onError={() => setPhotoRenderState('error')}
                      className="w-28 h-28 object-cover rounded-xl border border-[#E5E3DB] shadow-xs shrink-0"
                    />
                    <div className="text-xs font-sans text-[#1E2E20] space-y-1">
                      {photoRenderState === 'loaded' ? (
                        <p className="font-semibold text-emerald-800 flex items-center gap-1.5 font-mono text-[11px]">
                          <CheckCircle2 size={13} />
                          Signed image URL generated &amp; image loaded
                        </p>
                      ) : photoRenderState === 'error' ? (
                        <p className="font-semibold text-amber-800 flex items-center gap-1.5 font-mono text-[11px]">
                          <AlertTriangle size={13} />
                          Signed URL generated, but image failed to render (refresh queue to renew signed URL)
                        </p>
                      ) : (
                        <p className="font-semibold text-[#8C8A7D] flex items-center gap-1.5 font-mono text-[11px]">
                          <RefreshCw size={13} className="animate-spin text-[#C5A059]" />
                          Signed image URL generated — loading image...
                        </p>
                      )}
                      <p className="text-[#8C8A7D] text-[11px]">
                        Consent verified: {selectedProfile.photo_consent_given ? 'Subject provided explicit consent for publication.' : 'Consent pending.'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-[#FAF9F5] rounded-2xl border border-[#E5E3DB] text-xs font-mono text-[#8C8A7D] flex items-center gap-2">
                    <ImageIcon size={16} className="text-[#8C8A7D]/60 shrink-0" />
                    <span>
                      {!selectedProfile.photo_available
                        ? 'No professional photo uploaded in draft.'
                        : selectedProfile.photo_consent_withdrawn
                        ? 'Photo consent was explicitly withdrawn by partner.'
                        : 'Photo provided without required consent.'}
                    </span>
                  </div>
                )}
              </div>

              {/* Biography / Introduction Draft */}
              <div className="space-y-2">
                <h4 className="font-serif text-sm font-bold text-[#1E2E20] flex items-center gap-2">
                  <MessageSquare size={15} className="text-[#C5A059]" />
                  <span>Biography & Introduction Draft</span>
                </h4>

                <div className="p-4 bg-[#FAF9F5] rounded-2xl border border-[#E5E3DB] text-xs font-sans text-[#1E2E20] leading-relaxed whitespace-pre-wrap">
                  {selectedProfile.introduction_draft ? (
                    selectedProfile.introduction_draft
                  ) : (
                    <span className="text-[#8C8A7D] italic">No introduction draft submitted.</span>
                  )}
                </div>

                {/* Published Version Comparison if available */}
                {selectedProfile.introduction_published && (
                  <div className="mt-3 p-3.5 bg-blue-50/60 rounded-xl border border-blue-200/60 text-xs font-sans text-blue-950 space-y-1">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-blue-800 block">
                      Currently Published Version:
                    </span>
                    <p className="italic text-blue-900 leading-relaxed text-[11.5px]">
                      "{selectedProfile.introduction_published}"
                    </p>
                  </div>
                )}
              </div>

              {/* Legacy Passport-Attached Recommendation Suggestion (if saved on partner_profile_content) */}
              {selectedProfile.proposed_rec_title && (
                <div className="space-y-2 p-4 bg-amber-50/70 rounded-2xl border border-amber-200">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-serif text-sm font-bold text-[#1E2E20] flex items-center gap-2">
                      <Compass size={15} className="text-[#8A1F1F]" />
                      <span>Passport Recommendation Suggestion</span>
                    </h4>
                    {selectedProfile.proposed_rec_category && (
                      <span className="px-2 py-0.5 rounded bg-white border border-amber-200 text-[10px] font-mono font-bold text-[#1E2E20]">
                        {selectedProfile.proposed_rec_category}
                      </span>
                    )}
                  </div>
                  <p className="font-serif text-sm font-bold text-[#1E2E20]">
                    {selectedProfile.proposed_rec_title}
                  </p>
                  {selectedProfile.proposed_rec_location && (
                    <p className="text-[11px] font-mono text-[#5C5A4D] flex items-center gap-1">
                      <MapPin size={11} className="text-[#8A1F1F]" />
                      <span>{selectedProfile.proposed_rec_location}</span>
                    </p>
                  )}
                  {selectedProfile.proposed_rec_rationale && (
                    <p className="text-xs font-sans text-[#1E2E20] leading-relaxed whitespace-pre-wrap bg-white p-3 rounded-xl border border-amber-200/70">
                      {selectedProfile.proposed_rec_rationale}
                    </p>
                  )}
                </div>
              )}

              {/* Applied Recommendations for Verified Expertise */}
              {selectedProfile.applied_recs && selectedProfile.applied_recs.length > 0 && (
                <div className="space-y-3 p-4 bg-[#FAF9F5] rounded-2xl border border-[#E5E3DB]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E5E3DB] pb-2 gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles size={16} className="text-[#C5A059]" />
                      <h4 className="font-serif text-sm font-bold text-[#1E2E20]">
                        Applied Recommendations for Expertise Verification ({selectedProfile.applied_recs.length})
                      </h4>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedRecIds.size === selectedProfile.applied_recs!.length) {
                            setSelectedRecIds(new Set());
                          } else {
                            setSelectedRecIds(new Set(selectedProfile.applied_recs!));
                          }
                        }}
                        className="px-2 py-1 text-[10px] font-mono font-bold text-[#8C8A7D] hover:text-[#1E2E20] border border-[#E5E3DB] rounded-lg transition-colors cursor-pointer bg-white"
                      >
                        {selectedRecIds.size === selectedProfile.applied_recs.length ? 'Deselect All' : 'Select All'}
                      </button>

                      <button
                        type="button"
                        disabled={selectedRecIds.size === 0}
                        onClick={() => handleAssignAppliedRecs(selectedProfile.partner_id, selectedProfile.partner_code, Array.from(selectedRecIds), selectedProfile.partner_name)}
                        className="px-2.5 py-1 bg-[#1E2E20] hover:bg-[#2A3E2D] disabled:opacity-50 text-[#C5A059] font-mono text-[10px] font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1 shadow-xs"
                      >
                        <PlusCircle size={12} />
                        <span>Approve & Assign ({selectedRecIds.size}/{selectedProfile.applied_recs.length})</span>
                      </button>
                    </div>
                  </div>

                  {/* Quota breakdown meters: max 12 total, max 4 as 1st, 4 as 2nd, 4 as 3rd */}
                  {(() => {
                    const q = getPartnerCoverageQuota(selectedProfile.partner_id);
                    return (
                      <div className="p-3 bg-white border border-[#E5E3DB] rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Award size={15} className="text-[#C5A059]" />
                          <span className="font-bold text-[#1E2E20]">Allocation Quota (12 max):</span>
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 font-bold">
                            ⭐ 1st: {q.rank1Count}/4 max
                          </span>
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-900 border border-blue-200 font-bold">
                            🥈 2nd: {q.rank2Count}/4 max
                          </span>
                          <span className="px-2 py-0.5 rounded bg-stone-100 text-stone-800 border border-stone-200 font-bold">
                            🥉 3rd: {q.rank3Count}/4 max
                          </span>
                        </div>
                        <div className="text-[11px] font-bold text-[#1E2E20]">
                          Total: <span className={q.totalAssigned >= 12 ? 'text-[#8A1F1F]' : 'text-emerald-700'}>{q.totalAssigned} / 12</span>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Agent Fit Analysis & Proposition Banner */}
                  <div className="p-3 bg-gradient-to-r from-[#FAF9F5] to-amber-50/60 border border-[#C5A059]/40 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 font-bold text-[#1E2E20] font-mono text-[11px]">
                        <Sparkles size={13} className="text-[#C5A059]" />
                        <span>Agent Fit Analysis & Proposition</span>
                      </div>
                      <p className="text-[11px] text-[#8C8A7D] leading-relaxed">
                        Evaluated against{' '}
                        <strong className="text-[#1E2E20] font-mono">
                          {selectedProfile.service_coverage_scope === 'nationwide'
                            ? `All of ${activeCountryMeta.name.en} (Nationwide)`
                            : selectedProfile.service_coverage_scope === 'regional' && Array.isArray(selectedProfile.service_coverage_regions) && selectedProfile.service_coverage_regions.length > 0
                              ? selectedProfile.service_coverage_regions.map((rid) => ALL_CANONICAL_REGIONS[rid]?.nameEn || rid).join(', ')
                              : `${ALL_CANONICAL_REGIONS[selectedProfile.canonical_region || '']?.nameEn || activeCountryMeta.name.en} (base fallback)`}
                        </strong>
                        . Optimal fit recommendations are proposed into available 1st, 2nd, and 3rd slots (max 4 per tier, 12 total).
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={updatingRankRecId !== null}
                      onClick={handleApplyAgentPrioritization}
                      className="px-3 py-1.5 bg-[#1E2E20] hover:bg-[#2A3E2D] disabled:opacity-50 text-[#C5A059] font-mono text-[10px] font-bold uppercase rounded-lg transition-colors cursor-pointer shrink-0 shadow-xs flex items-center gap-1.5"
                    >
                      {updatingRankRecId === 'ALL' ? <RefreshCw size={12} className="animate-spin" /> : <Sparkles size={12} />}
                      <span>Apply Agent Prioritization</span>
                    </button>
                  </div>

                  {selectedProfile.applied_recs_note && (
                    <div className="text-xs font-sans text-[#1E2E20] bg-white p-2.5 rounded-xl border border-[#E5E3DB]">
                      <span className="font-mono text-[10px] uppercase font-bold text-[#8C8A7D] block mb-0.5">Partner Expertise Note:</span>
                      <p className="italic">"{selectedProfile.applied_recs_note}"</p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {selectedProfile.applied_recs.map((recId) => {
                      const matched = availableRecs.find(r => r.id === recId);
                      const title = matched?.title || `Recommendation #${recId}`;
                      const category = matched?.category || 'General';
                      const isChecked = selectedRecIds.has(recId);
                      const partnerReservedRank = sanitizeAppliedRecRanks(selectedProfile.applied_rec_ranks)[recId] || null;
                      const currentRank =
                        coverageRanks[recId] ||
                        getPartnerCoveragePriorityRank(recId, selectedProfile.partner_id) ||
                        partnerReservedRank ||
                        1;
                      const isUpdatingThis = updatingRankRecId === recId;
                      const isReleasingThis = releasingSlotRecId === recId;
                      const isAlreadyApproved = String(selectedProfile.review_status || '').toLowerCase() === 'approved';
                      const fit = getPartnerFitAnalysis(
                        selectedProfile.partner_id,
                        recId,
                        matched,
                        selectedProfile.canonical_region,
                        {
                          scope: selectedProfile.service_coverage_scope ?? null,
                          regions: selectedProfile.service_coverage_regions ?? null,
                        }
                      );
                      return (
                        <div
                          key={recId}
                          className={`p-3 bg-white border rounded-xl flex flex-col justify-between gap-2 shadow-xs transition-all ${
                            isChecked ? 'border-[#23251E] bg-[#FAF9F5] ring-1 ring-[#23251E]/10' : 'border-[#E5E3DB] opacity-80 hover:opacity-100'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div 
                              onClick={() => {
                                setSelectedRecIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(recId)) next.delete(recId);
                                  else next.add(recId);
                                  return next;
                                });
                              }}
                              className="flex items-start gap-2.5 min-w-0 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {}}
                                className="accent-[#23251E] rounded cursor-pointer mt-0.5"
                              />
                              <div className="min-w-0">
                                <span className="text-xs font-serif font-bold text-[#1E2E20] block truncate">
                                  {title}
                                </span>
                                <span className="text-[10px] font-mono text-[#8C8A7D] block">
                                  {category} • ID: {recId}
                                </span>
                                {partnerReservedRank && (
                                  <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[9px] font-mono font-bold">
                                    <Lock size={9} />
                                    {isAlreadyApproved
                                      ? `Permanent: ${partnerReservedRank === 1 ? '1st' : partnerReservedRank === 2 ? '2nd' : '3rd'}`
                                      : `Reserved: ${partnerReservedRank === 1 ? '1st' : partnerReservedRank === 2 ? '2nd' : '3rd'}`}
                                  </span>
                                )}
                              </div>
                            </div>

                            <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                              currentRank === 1
                                ? 'bg-[#1E2E20] text-[#C5A059] border-[#C5A059]/40'
                                : currentRank === 2
                                ? 'bg-[#FAF9F5] text-[#1E2E20] border-[#E5E3DB]'
                                : 'bg-white text-[#8C8A7D] border-[#E5E3DB]'
                            }`}>
                              {currentRank === 1 ? '1st (0m Instant)' : currentRank === 2 ? '2nd (+30m)' : '3rd (+60m)'}
                            </span>
                          </div>

                          {/* Fit proposition badge */}
                          <div className="flex items-center gap-1.5 text-[9.5px] font-mono py-1 px-1.5 rounded bg-[#FAF9F5] border border-[#E5E3DB]/60">
                            <span className={`font-bold px-1 py-0.2 rounded text-[8.5px] ${fit.fitTier === 'HIGH' ? 'bg-emerald-100 text-emerald-900' : fit.fitTier === 'MEDIUM' ? 'bg-blue-100 text-blue-900' : 'bg-stone-200 text-stone-800'}`}>
                              Fit: {fit.fitScore}%
                            </span>
                            <span className="text-stone-600 truncate">
                              {fit.regionMatch ? '🎯 Regional Match' : 'Scope: Secondary'}
                            </span>
                            {fit.proposedRank && (
                              <span className="text-[#8A1F1F] font-bold ml-auto shrink-0">
                                Agent: {fit.proposedRank === 1 ? '⭐ 1st' : fit.proposedRank === 2 ? '🥈 2nd' : '🥉 3rd'}
                              </span>
                            )}
                          </div>

                          {/* 1-Action Inquiry Queue Switcher & Single-Slot Reject */}
                          <div className="pt-2 border-t border-[#E5E3DB] flex flex-wrap items-center justify-between gap-1.5">
                            <span className="text-[9.5px] font-mono text-[#8C8A7D] uppercase font-semibold">Queue Position:</span>
                            <div className="flex items-center gap-1 flex-wrap">
                              {([
                                { rank: 1, label: '1st (0m)', title: '1st in line — Instant offer (0 min)' },
                                { rank: 2, label: '2nd (+30m)', title: '2nd in line — Escalation offer after 30 min' },
                                { rank: 3, label: '3rd (+60m)', title: '3rd in line — Fallback offer after 60 min' }
                              ] as const).map((r) => (
                                <button
                                  key={r.rank}
                                  type="button"
                                  disabled={currentRank === r.rank || isUpdatingThis || isReleasingThis}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleUpdateRank(recId, r.rank, title);
                                  }}
                                  title={r.title}
                                  className={`px-2 py-0.5 rounded font-mono text-[9px] font-bold uppercase transition-all ${
                                    currentRank === r.rank
                                      ? 'bg-[#1E2E20] text-[#C5A059] shadow-xs cursor-default'
                                      : 'bg-white border border-[#E5E3DB] text-[#57534E] hover:bg-[#FAF9F5] hover:text-[#1E2E20] cursor-pointer'
                                  }`}
                                >
                                  {r.label}
                                </button>
                              ))}
                              {!isAlreadyApproved && (
                                <button
                                  type="button"
                                  disabled={!isAuthorized || isReleasingThis || isUpdatingThis}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleRejectSingleSlot(recId, title);
                                  }}
                                  title="Reject this reserved slot and return it immediately to the availability pool"
                                  className="px-2 py-0.5 rounded font-mono text-[9px] font-bold uppercase border border-red-200 bg-red-50 text-red-800 hover:bg-red-100 transition-all cursor-pointer disabled:opacity-50"
                                >
                                  {isReleasingThis ? 'Releasing...' : 'Reject Slot'}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {recAssignFeedback && (
                    <div className="p-2 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono rounded-lg flex items-center gap-1.5">
                      <CheckCircle2 size={13} />
                      <span>{recAssignFeedback}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Previous Review Note if exists */}
              {selectedProfile.reviewer_note && (
                <div className="p-3 bg-amber-50/80 rounded-xl border border-amber-200 text-xs font-mono text-amber-900 space-y-0.5">
                  <span className="font-bold text-[10px] uppercase text-amber-800">Previous Reviewer Note:</span>
                  <p>{selectedProfile.reviewer_note}</p>
                </div>
              )}

              {/* Action Feedback Message */}
              {actionFeedback && (
                <div
                  className={`p-3.5 rounded-xl border text-xs font-mono flex items-center gap-2 ${
                    actionFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {actionFeedback.type === 'success' ? (
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle size={16} className="text-red-600 shrink-0" />
                  )}
                  <span>{actionFeedback.message}</span>
                </div>
              )}

              {/* Review Actions Form */}
              <div className="pt-4 border-t border-[#E5E3DB] space-y-4">
                <div>
                  <label className="block text-xs font-mono font-bold text-[#1E2E20] mb-1">
                    Review Note / Feedback (Optional for Approval, Required for Requesting Changes or Rejection):
                  </label>
                  <textarea
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Enter notes or explanation for requested changes or rejection..."
                    rows={3}
                    disabled={actionLoading || !isAuthorized}
                    className="w-full p-3 bg-[#FAF9F5] border border-[#E5E3DB] rounded-xl text-xs font-mono text-[#1E2E20] outline-none focus:border-[#23251E] disabled:opacity-50"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => handleReviewAction('reject')}
                    disabled={
                      actionLoading ||
                      !isAuthorized ||
                      String(selectedProfile.review_status || '').toLowerCase() === 'rejected'
                    }
                    className="px-4 py-2.5 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 text-red-900 font-bold flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50 active:scale-95"
                  >
                    <XCircle size={15} className="text-red-700" />
                    <span>Reject &amp; Release Slots</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleReviewAction('request_changes')}
                    disabled={actionLoading || !isAuthorized}
                    className="px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50 active:scale-95"
                  >
                    <AlertTriangle size={15} className="text-amber-700" />
                    <span>Request Changes</span>
                  </button>

                  {(() => {
                    const isSelectedApproved =
                      String(selectedProfile.review_status || '').toLowerCase() === 'approved';
                    return (
                      <button
                        type="button"
                        onClick={() => handleReviewAction('approve')}
                        disabled={actionLoading || !isAuthorized || isSelectedApproved}
                        className={
                          isSelectedApproved
                            ? 'px-5 py-2.5 rounded-xl bg-emerald-700 text-white font-bold flex items-center gap-2 cursor-default transition-all shadow-xs'
                            : 'px-5 py-2.5 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-bold flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50 active:scale-95 shadow-xs'
                        }
                      >
                        <CheckCircle2
                          size={15}
                          className={isSelectedApproved ? 'text-white' : 'text-[#C5A059]'}
                        />
                        <span>{isSelectedApproved ? 'Approved' : 'Approve & Publish Passport'}</span>
                      </button>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
        </>
      )}
    </div>
  );
}
