import React, { useState, useEffect, useMemo } from 'react';
import {
  Compass,
  MapPin,
  Users,
  PackageCheck,
  Activity,
  ShieldCheck,
  ArrowUpRight,
  AlertTriangle,
  Globe,
  UserPlus,
  Plus,
} from 'lucide-react';
import { StudioUserSession, StudioTab } from './types';
import { CuratorAttentionRadar } from './CuratorAttentionRadar';
import { aggregateCuratorTasks } from '../../lib/curatorTaskService';
import { Recommendation } from '../../types';
import { INITIAL_RECOMMENDATIONS } from '../../constants';
import { draftExpansionPool } from '../../data/recommendations/serbia/draft_expansion';
import { fetchPartnerProfileReviewQueue, PartnerProfileQueueItem } from '../../lib/partnerService';
import { getPartnerRecommendationProposals } from '../../lib/partnerProposalService';
import { getLocalStudioDrafts } from '../../lib/recommendationWorkflowService';
import { getSupabaseClient } from '../../lib/supabaseClient';
import { CountryIsoCode, COUNTRY_BY_CODE, findCountryConfigStrict } from '../../config/countries';
import {
  isRecordForCountry,
  isPartnerProfileQueueItemForCountry,
  isPartnerProposalForCountry,
} from '../../lib/destinationIsolation';
import { StudioCountryScopeResult, countryCodeToId } from '../../lib/studioCountryScopeService';

interface StudioDashboardProps {
  session: StudioUserSession;
  activeCountryCode?: CountryIsoCode;
  countryScope?: StudioCountryScopeResult;
  onNavigateTab: (tab: StudioTab, itemId?: string) => void;
  recommendationCount?: number;
  partnerCount?: number;
  customRecommendations?: Recommendation[];
  editorialStatuses?: Record<string, 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'>;
}

export function StudioDashboard({
  session,
  activeCountryCode = 'RS',
  countryScope,
  onNavigateTab,
  recommendationCount = 113,
  partnerCount = 5,
  customRecommendations = [],
  editorialStatuses = {},
}: StudioDashboardProps) {
  const activeCountryId = countryCodeToId(activeCountryCode);
  const activeCountryAccess = countryScope?.allowedCountries.find(
    (c) => c.countryCode === activeCountryCode
  );
  const activeCountryMeta =
    findCountryConfigStrict(activeCountryCode) || COUNTRY_BY_CODE[activeCountryCode];
  const activeCountryName =
    activeCountryAccess?.nameEn ||
    activeCountryMeta?.nativeName ||
    activeCountryMeta?.name?.en ||
    activeCountryCode;
  const activeLaunchStatus =
    activeCountryAccess?.publicLaunchStatus ||
    activeCountryMeta?.publicLaunchStatus ||
    'STUDIO_DRAFT';
  const isSuperAdmin = session.role === 'Super Admin' || Boolean(countryScope?.isSuperAdmin);

  const dynamicAreas: string[] = useMemo(() => {
    if (activeCountryCode === 'RS') {
      return ['Belgrade', 'Novi Sad', 'Zlatibor', 'Niš', 'Subotica'];
    }
    const cfgAreas = Array.isArray(activeCountryAccess?.config?.serviceAreas)
      ? activeCountryAccess.config.serviceAreas.map((s: any) => String(s?.name_en || s?.code || '')).filter(Boolean)
      : [];
    if (cfgAreas.length > 0) return cfgAreas;
    return (activeCountryMeta?.serviceAreas || []).map((s) => s.nameEn);
  }, [activeCountryCode, activeCountryAccess, activeCountryMeta]);

  const [partnerQueue, setPartnerQueue] = useState<PartnerProfileQueueItem[]>([]);
  const [refreshRevision, setRefreshRevision] = useState(0);

  useEffect(() => {
    async function loadQueue() {
      try {
        const supabase = getSupabaseClient();
        const token = (await supabase?.auth.getSession())?.data.session?.access_token;
        const res = await fetchPartnerProfileReviewQueue(token, 'pending_review');
        if (res.success && res.profiles) {
          setPartnerQueue(res.profiles);
        }
      } catch {
        // Fallback gracefully
      }
    }
    void loadQueue();

    const handleRefresh = () => setRefreshRevision((prev) => prev + 1);
    window.addEventListener('storage', handleRefresh);
    window.addEventListener('focus', handleRefresh);
    window.addEventListener('idemo_partner_proposals_updated', handleRefresh);
    window.addEventListener('idemo_studio_drafts_updated', handleRefresh);
    return () => {
      window.removeEventListener('storage', handleRefresh);
      window.removeEventListener('focus', handleRefresh);
      window.removeEventListener('idemo_partner_proposals_updated', handleRefresh);
      window.removeEventListener('idemo_studio_drafts_updated', handleRefresh);
    };
  }, []);

  const allRecs = useMemo(() => {
    let localDrafts: Recommendation[] = [];
    try {
      localDrafts = getLocalStudioDrafts() as Recommendation[];
    } catch {
      localDrafts = [];
    }
    const basePool =
      activeCountryCode === 'RS'
        ? [...localDrafts, ...customRecommendations, ...INITIAL_RECOMMENDATIONS, ...draftExpansionPool]
        : [...localDrafts, ...customRecommendations];

    const map = new Map<string, Recommendation>();
    basePool.forEach((r) => {
      if (!r || !r.id || map.has(r.id)) return;
      const belongs = isRecordForCountry(activeCountryId, r as any, {
        isKnownCanonicalSerbiaRecord:
          activeCountryCode === 'RS' && INITIAL_RECOMMENDATIONS.some((i) => i.id === r.id),
        idCandidates: [r.id, r.serviceAreaId],
        textCandidates: [r.location, r.title],
      });
      if (belongs) map.set(r.id, r);
    });
    return Array.from(map.values());
  }, [customRecommendations, refreshRevision, activeCountryCode, activeCountryId]);

  const scopedPartnerQueue = useMemo(
    () => partnerQueue.filter((item) => isPartnerProfileQueueItemForCountry(activeCountryId as any, item)),
    [partnerQueue, activeCountryId]
  );

  const proposals = useMemo(() => {
    try {
      return getPartnerRecommendationProposals().filter((p) =>
        isPartnerProposalForCountry(activeCountryId as any, p as any)
      );
    } catch {
      return [];
    }
  }, [refreshRevision, activeCountryId]);

  const pendingProposals = useMemo(() => {
    return proposals.filter((p) => {
      const isPending =
        p.status === 'AGENT_007_PENDING' ||
        p.status === 'AGENT_007_RECOMMENDED' ||
        (p as any).curatorReviewStatus === 'PENDING';
      const linkedStatus = p.recDraftId ? editorialStatuses[p.recDraftId] : undefined;
      return isPending && linkedStatus !== 'APPROVED' && linkedStatus !== 'RETIRED';
    });
  }, [proposals, editorialStatuses]);

  const curatorTasks = useMemo(() => {
    return aggregateCuratorTasks({
      recommendations: allRecs,
      editorialStatuses,
      partnerQueue: scopedPartnerQueue,
      proposals,
    });
  }, [allRecs, editorialStatuses, scopedPartnerQueue, proposals]);

  const approvedCount =
    activeCountryCode === 'RS'
      ? 64
      : allRecs.filter(
          (r) => editorialStatuses[r.id] === 'APPROVED' || r.publicationStatus === 'PUBLISHED'
        ).length;

  return (
    <div data-testid="studio-dashboard-workspace" className="space-y-6 font-sans text-[#2D3025]">
      {/* Editorial Workspace Welcome Card */}
      <div className="bg-white border border-[#E4E0D6] rounded-2xl p-6 sm:p-7 shadow-[0_1px_2px_rgba(45,48,37,0.03)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-1 rounded-lg bg-[#FAF6EC] border border-[#E2DBC7] text-[#2D3025] text-xs font-semibold">
                IDEMO {activeCountryName}
              </span>
              <span
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                  activeLaunchStatus === 'LIVE'
                    ? 'bg-[#EBF2E4] text-[#3B5728]'
                    : 'bg-[#EFE6C8] text-[#7A5A1A]'
                }`}
              >
                {activeLaunchStatus === 'LIVE' ? 'Live to visitors' : 'Private draft · Team only'}
              </span>
            </div>

            <h1 className="font-serif text-[30px] sm:text-[36px] font-bold text-[#2D3025] tracking-tight leading-tight">
              Welcome, {session.name}
            </h1>
            <p className="text-sm text-[#5B5D51] max-w-2xl leading-relaxed">
              {activeCountryCode === 'RS'
                ? 'Manage curated destinations, review recommendations, coordinate verified partners, and prepare country releases.'
                : `Work privately on ${activeCountryName}. Nothing in this workspace becomes visible to visitors until a Super Admin formally approves launch.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isSuperAdmin && (
              <button
                type="button"
                data-testid="dashboard-add-country-btn"
                onClick={() => onNavigateTab('add-country')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <Plus size={16} />
                <span>Add country</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigateTab('recommendations')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#D4CFC3] hover:border-[#800020] text-[#2D3025] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Compass size={16} className="text-[#800020]" />
              <span>Recommendations</span>
            </button>
          </div>
        </div>
      </div>

      {/* Top Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('destinations')}
          className="text-left bg-white p-5 rounded-2xl border border-[#E4E0D6] hover:border-[#800020]/50 transition-all cursor-pointer shadow-[0_1px_2px_rgba(45,48,37,0.03)] group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6B6D61]">Destinations</span>
            <div className="w-9 h-9 rounded-xl bg-[#FAF6EC] text-[#800020] flex items-center justify-center">
              <MapPin size={17} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-serif font-bold text-[#2D3025] tabular-nums">
              {dynamicAreas.length}
            </span>
            <span className="text-xs font-semibold text-[#5D6B3C]">
              {activeCountryCode === 'RS' ? 'Active regions' : 'Regions'}
            </span>
          </div>
          <p className="text-xs text-[#6B6D61] mt-1.5 truncate">
            {dynamicAreas.length > 0 ? dynamicAreas.slice(0, 4).join(', ') : 'Ready to configure'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('recommendations', pendingProposals[0]?.recDraftId)}
          className="text-left bg-white p-5 rounded-2xl border border-[#E4E0D6] hover:border-[#800020]/50 transition-all cursor-pointer shadow-[0_1px_2px_rgba(45,48,37,0.03)] group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6B6D61]">Recommendations</span>
            <div className="w-9 h-9 rounded-xl bg-[#FAF6EC] text-[#5D6B3C] flex items-center justify-center">
              <Compass size={17} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-serif font-bold text-[#2D3025] tabular-nums">
              {activeCountryCode === 'RS' ? allRecs.length || recommendationCount : allRecs.length}
            </span>
            <span className="text-xs font-semibold text-[#5D6B3C]">{approvedCount} approved</span>
          </div>
          {activeCountryCode === 'RS' && pendingProposals.length > 0 ? (
            <p className="text-xs text-[#8C5E14] font-semibold mt-1.5 flex items-center gap-1">
              <AlertTriangle size={12} className="shrink-0" />
              <span>{pendingProposals.length} partner proposal(s) pending</span>
            </p>
          ) : (
            <p className="text-xs text-[#6B6D61] mt-1.5 truncate">
              {activeCountryCode === 'RS'
                ? '49 draft expansion candidates'
                : `${allRecs.length} private ${activeCountryName} draft(s)`}
            </p>
          )}
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('team-access')}
          className="text-left bg-white p-5 rounded-2xl border border-[#E4E0D6] hover:border-[#800020]/50 transition-all cursor-pointer shadow-[0_1px_2px_rgba(45,48,37,0.03)] group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6B6D61]">Team &amp; access</span>
            <div className="w-9 h-9 rounded-xl bg-[#EEF4E8] text-[#5D6B3C] flex items-center justify-center">
              <UserPlus size={17} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-serif font-bold text-[#2D3025]">5 roles</span>
          </div>
          <p className="text-xs text-[#6B6D61] mt-1.5 truncate">
            Country-scoped invites · Publishing off
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('publications')}
          className="text-left bg-white p-5 rounded-2xl border border-[#E4E0D6] hover:border-[#800020]/50 transition-all cursor-pointer shadow-[0_1px_2px_rgba(45,48,37,0.03)] group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6B6D61]">Release status</span>
            <div className="w-9 h-9 rounded-xl bg-[#FAF6EC] text-[#2D3025] flex items-center justify-center">
              <PackageCheck size={17} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-serif font-bold text-[#2D3025]">
              {activeLaunchStatus === 'LIVE' ? 'v1.2.0' : 'Draft'}
            </span>
            <span className="text-xs font-semibold text-[#5D6B3C]">
              {activeLaunchStatus === 'LIVE' ? 'Active' : 'Team only'}
            </span>
          </div>
          <p className="text-xs text-[#6B6D61] mt-1.5 truncate">
            {activeLaunchStatus === 'LIVE'
              ? `${activeCountryName} package active`
              : 'Hidden from public app'}
          </p>
        </button>
      </div>

      {/* Main Overview + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-[#E4E0D6] rounded-2xl p-6 shadow-[0_1px_2px_rgba(45,48,37,0.03)] space-y-4">
            <h2 className="font-serif text-xl font-bold text-[#2D3025] border-b border-[#ECE8DE] pb-3">
              Curation &amp; partner summary
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div
                onClick={() => onNavigateTab('recommendations')}
                className="p-4 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6] space-y-2.5 cursor-pointer hover:border-[#800020]/40 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#2D3025]">Recommendations</span>
                  <Compass size={16} className="text-[#800020]" />
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#6B6D61]">Approved</span>
                    <span className="font-semibold text-[#3B5728]">{approvedCount} places</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B6D61]">In draft</span>
                    <span className="font-semibold text-[#8C5E14]">
                      {Math.max(0, allRecs.length - approvedCount)} places
                    </span>
                  </div>
                </div>
              </div>

              <div
                onClick={() => onNavigateTab('partners')}
                className="p-4 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6] space-y-2.5 cursor-pointer hover:border-[#800020]/40 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#2D3025]">Partners</span>
                  <Users size={16} className="text-[#5D6B3C]" />
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#6B6D61]">Directory total</span>
                    <span className="font-semibold text-[#2D3025]">
                      {activeCountryCode === 'RS' ? `${partnerCount} partners` : 'Country scoped'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B6D61]">Pending passport review</span>
                    <span className="font-semibold text-[#8C5E14]">{scopedPartnerQueue.length}</span>
                  </div>
                </div>
              </div>

              <div
                onClick={() => onNavigateTab('partner-coverage')}
                className="p-4 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6] space-y-1.5 cursor-pointer hover:border-[#800020]/40 transition-colors sm:col-span-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#2D3025] inline-flex items-center gap-1.5">
                    <ShieldCheck size={15} className="text-[#5D6B3C]" />
                    <span>Partner coverage matrix</span>
                  </span>
                  <span className="text-xs font-semibold text-[#3B5728] bg-[#EBF2E4] px-2 py-0.5 rounded-md">
                    Active
                  </span>
                </div>
                <p className="text-xs text-[#6B6D61]">
                  Review which recommendations have verified, active local partners ready to host visitors.
                </p>
              </div>
            </div>
          </div>

          <CuratorAttentionRadar tasks={curatorTasks} onNavigateTab={onNavigateTab} />
        </div>

        {/* Quick Actions Card */}
        <div className="bg-white border border-[#E4E0D6] rounded-2xl p-6 shadow-[0_1px_2px_rgba(45,48,37,0.03)] space-y-3 h-fit">
          <h2 className="font-serif text-xl font-bold text-[#2D3025] border-b border-[#ECE8DE] pb-3">
            Quick actions
          </h2>
          <div className="space-y-2.5">
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => onNavigateTab('add-country')}
                className="w-full p-3.5 rounded-xl border border-[#800020]/30 hover:border-[#800020] bg-[#FAF6EC] text-left transition-colors cursor-pointer flex items-center justify-between group"
              >
                <div>
                  <span className="text-sm font-semibold text-[#800020] flex items-center gap-1.5">
                    <Globe size={15} />
                    <span>Add a new country</span>
                  </span>
                  <p className="text-xs text-[#6B6D61] mt-0.5">
                    Guided 6-step setup, import &amp; team invites
                  </p>
                </div>
                <ArrowUpRight size={16} className="text-[#800020] shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigateTab('recommendations')}
              className="w-full p-3.5 rounded-xl border border-[#E4E0D6] hover:border-[#2D3025] bg-[#FAF9F5] hover:bg-white text-left transition-colors cursor-pointer flex items-center justify-between"
            >
              <div>
                <span className="text-sm font-semibold text-[#2D3025]">Recommendations</span>
                <p className="text-xs text-[#6B6D61] mt-0.5">Browse cards, import lists &amp; edit places</p>
              </div>
              <ArrowUpRight size={16} className="text-[#6B6D61] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('team-access')}
              className="w-full p-3.5 rounded-xl border border-[#E4E0D6] hover:border-[#2D3025] bg-[#FAF9F5] hover:bg-white text-left transition-colors cursor-pointer flex items-center justify-between"
            >
              <div>
                <span className="text-sm font-semibold text-[#2D3025]">Team &amp; access</span>
                <p className="text-xs text-[#6B6D61] mt-0.5">Invite local editors and manage roles</p>
              </div>
              <ArrowUpRight size={16} className="text-[#6B6D61] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('partners')}
              className="w-full p-3.5 rounded-xl border border-[#E4E0D6] hover:border-[#2D3025] bg-[#FAF9F5] hover:bg-white text-left transition-colors cursor-pointer flex items-center justify-between"
            >
              <div>
                <span className="text-sm font-semibold text-[#2D3025]">Partner directory</span>
                <p className="text-xs text-[#6B6D61] mt-0.5">Verify passports &amp; availability</p>
              </div>
              <ArrowUpRight size={16} className="text-[#6B6D61] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('operations')}
              className="w-full p-3.5 rounded-xl border border-[#E4E0D6] hover:border-[#2D3025] bg-[#FAF9F5] hover:bg-white text-left transition-colors cursor-pointer flex items-center justify-between"
            >
              <div>
                <span className="text-sm font-semibold text-[#5B5D51]">System health</span>
                <p className="text-xs text-[#6B6D61] mt-0.5">Diagnostics &amp; operations</p>
              </div>
              <Activity size={16} className="text-[#6B6D61] shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
