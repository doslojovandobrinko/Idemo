import React, { useState, useEffect, useMemo } from 'react';
import {
  Compass,
  MapPin,
  Users,
  PackageCheck,
  Activity,
  ShieldCheck,
  ArrowRight,
  AlertTriangle,
  UserPlus,
  Plus,
  FileCheck,
  Award,
  Building2,
  Eye,
} from 'lucide-react';
import { StudioUserSession, StudioTab } from './types';
import { CuratorAttentionRadar } from './CuratorAttentionRadar';
import { aggregateCuratorTasks } from '../../lib/curatorTaskService';
import { Recommendation } from '../../types';
import { INITIAL_RECOMMENDATIONS } from '../../constants';
import { draftExpansionPool } from '../../data/recommendations/serbia/draft_expansion';
import { fetchPartnerProfileReviewQueue, PartnerProfileQueueItem } from '../../lib/partnerService';
import {
  fetchAuthoritativeProposals,
  adaptPersistentProposalToUi,
  PartnerRecommendationProposal,
} from '../../lib/partnerProposalService';
import { getLocalStudioDrafts } from '../../lib/recommendationWorkflowService';
import { getSupabaseClient } from '../../lib/supabaseClient';
import { CountryIsoCode, COUNTRY_BY_CODE, findCountryConfigStrict } from '../../config/countries';
import {
  isRecordForCountry,
  isPartnerProfileQueueItemForCountry,
  isPartnerProposalForCountry,
} from '../../lib/destinationIsolation';
import { StudioCountryScopeResult, countryCodeToId } from '../../lib/studioCountryScopeService';
import {
  getCountryFlagEmoji,
  getStudioCardPreviewMedia,
} from '../../lib/countryOnboardingSelfService';
import {
  isAssetForeignToCountry,
  resolveStudioCountryMedia,
} from '../../lib/studioCountryMedia';
import { resolveMediaDisplayUrl } from '../../utils/assetHelper';
import { StudioAtAGlanceCard } from './StudioAtAGlanceCard';
import type { OverviewNavigationTarget } from '../../lib/studioOperationalOverviewService';

interface StudioDashboardProps {
  session: StudioUserSession;
  activeCountryCode?: CountryIsoCode;
  countryScope?: StudioCountryScopeResult;
  onNavigateTab: (tab: StudioTab, itemId?: string) => void;
  onNavigateOverviewTarget?: (target: OverviewNavigationTarget) => void;
  recommendationCount?: number;
  partnerCount?: number;
  customRecommendations?: Recommendation[];
  editorialStatuses?: Record<string, 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'>;
}

interface WorkspacePhotoCardSpec {
  id: StudioTab;
  testId: string;
  eyebrow: string;
  title: string;
  description: string;
  metaText: string;
  image: string;
  icon: React.ReactNode;
  attentionNotice?: string;
  targetItemId?: string;
}

export function StudioDashboard({
  session,
  activeCountryCode = 'RS',
  countryScope,
  onNavigateTab,
  onNavigateOverviewTarget,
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

  const countryMedia = useMemo(
    () => resolveStudioCountryMedia(activeCountryCode, activeCountryAccess?.config),
    [activeCountryCode, activeCountryAccess?.config]
  );
  const heroImage = countryMedia.hero.src;
  const flagEmoji = getCountryFlagEmoji(activeCountryCode);
  const cardPhotos = countryMedia.cards;

  const dynamicAreas: string[] = useMemo(() => {
    if (activeCountryCode === 'RS') {
      return ['Belgrade', 'Novi Sad', 'Zlatibor', 'Niš', 'Subotica'];
    }
    const cfgAreas = Array.isArray(activeCountryAccess?.config?.serviceAreas)
      ? activeCountryAccess.config.serviceAreas
          .map((s: any) => String(s?.name_en || s?.code || ''))
          .filter(Boolean)
      : [];
    if (cfgAreas.length > 0) return cfgAreas;
    return (activeCountryMeta?.serviceAreas || []).map((s) => s.nameEn);
  }, [activeCountryCode, activeCountryAccess, activeCountryMeta]);

  const [partnerQueue, setPartnerQueue] = useState<PartnerProfileQueueItem[]>([]);
  const [authoritativeProposals, setAuthoritativeProposals] = useState<PartnerRecommendationProposal[]>([]);
  const [refreshRevision, setRefreshRevision] = useState(0);
  const [proposalRefreshRevision, setProposalRefreshRevision] = useState(0);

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
    const handleProposalRefresh = () => setProposalRefreshRevision((prev) => prev + 1);
    const handleStorage = (event: StorageEvent) => {
      handleRefresh();
      if (!event.key || event.key === 'idemo_partner_recommendation_proposals_v2') {
        handleProposalRefresh();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleRefresh);
    window.addEventListener('focus', handleProposalRefresh);
    window.addEventListener('idemo_partner_proposals_updated', handleProposalRefresh);
    window.addEventListener('idemo_studio_drafts_updated', handleRefresh);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleRefresh);
      window.removeEventListener('focus', handleProposalRefresh);
      window.removeEventListener('idemo_partner_proposals_updated', handleProposalRefresh);
      window.removeEventListener('idemo_studio_drafts_updated', handleRefresh);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadAuthoritativeProposals() {
      try {
        const supabase = getSupabaseClient();
        let token: string | null = null;
        try {
          token = (await supabase?.auth.getSession())?.data.session?.access_token || null;
        } catch {
          token = null;
        }
        const res = await fetchAuthoritativeProposals('all', token);
        if (cancelled) return;
        if (!res.success) {
          const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
          if (!isOffline) {
            setAuthoritativeProposals([]);
          }
          return;
        }
        const deduped = new Map<string, PartnerRecommendationProposal>();
        for (const rawProposal of res.proposals) {
          const adapted = adaptPersistentProposalToUi(rawProposal);
          if (adapted.id && !deduped.has(adapted.id)) {
            deduped.set(adapted.id, adapted);
          }
        }
        setAuthoritativeProposals(Array.from(deduped.values()));
      } catch {
        if (cancelled) return;
        const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
        if (!isOffline) {
          setAuthoritativeProposals([]);
        }
      }
    }
    void loadAuthoritativeProposals();
    return () => {
      cancelled = true;
    };
  }, [proposalRefreshRevision]);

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
    return authoritativeProposals.filter((p) =>
      isPartnerProposalForCountry(activeCountryId as any, p as any)
    );
  }, [authoritativeProposals, activeCountryId]);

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

  const activeRecTotal =
    activeCountryCode === 'RS' ? allRecs.length || recommendationCount : allRecs.length;
  const approvedCount =
    activeCountryCode === 'RS'
      ? 64
      : allRecs.filter(
          (r) => editorialStatuses[r.id] === 'APPROVED' || r.publicationStatus === 'PUBLISHED'
        ).length;
  const draftCount = Math.max(0, activeRecTotal - approvedCount);

  const featuredRecMedia = useMemo(() => {
    if (cardPhotos.recommendations.isCountryPhotograph) {
      return { src: cardPhotos.recommendations.src, privateStoragePath: undefined as string | undefined };
    }
    for (const r of allRecs) {
      const resolved = getStudioCardPreviewMedia(r as any, activeCountryCode);
      if (
        resolved.isApprovedMedia &&
        (resolved.privateStoragePath || resolved.src) &&
        !isAssetForeignToCountry(resolved.privateStoragePath || resolved.src, activeCountryCode)
      ) {
        return {
          src: resolved.src,
          privateStoragePath: resolved.privateStoragePath,
        };
      }
    }
    return { src: cardPhotos.recommendations.src, privateStoragePath: undefined as string | undefined };
  }, [allRecs, activeCountryCode, cardPhotos.recommendations]);

  const [resolvedFeaturedPrivateUrl, setResolvedFeaturedPrivateUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const privPath = featuredRecMedia.privateStoragePath;
    if (!privPath) {
      setResolvedFeaturedPrivateUrl(null);
      return;
    }
    void resolveMediaDisplayUrl(privPath, 3600)
      .then((url) => {
        if (!cancelled && url) setResolvedFeaturedPrivateUrl(url);
      })
      .catch(() => {
        if (!cancelled) setResolvedFeaturedPrivateUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [featuredRecMedia.privateStoragePath, activeCountryCode]);

  const featuredRecImage = resolvedFeaturedPrivateUrl || featuredRecMedia.src;

  const primaryWorkspaceCards: WorkspacePhotoCardSpec[] = [
    {
      id: 'destinations',
      testId: 'workspace-card-destinations',
      eyebrow: 'Regions & hubs',
      title: 'Destinations',
      description:
        dynamicAreas.length > 0
          ? dynamicAreas.slice(0, 4).join(', ')
          : `Configure service areas and hubs for ${activeCountryName}.`,
      metaText:
        dynamicAreas.length > 0
          ? `${dynamicAreas.length} ${activeCountryCode === 'RS' ? 'active regions' : 'regions'}`
          : 'Ready to configure',
      image: cardPhotos.destinations.src,
      icon: <MapPin size={14} className="text-[#800020] shrink-0" />,
    },
    {
      id: 'recommendations',
      testId: 'workspace-card-recommendations',
      eyebrow: 'Curated catalog',
      title: 'Recommendations',
      description: `Browse photographic cards, import lists, and refine places in ${activeCountryName}.`,
      metaText: `${activeRecTotal} places · ${approvedCount} approved`,
      image: featuredRecImage,
      icon: <Compass size={14} className="text-[#800020] shrink-0" />,
      attentionNotice:
        pendingProposals.length > 0
          ? `${pendingProposals.length} proposal${pendingProposals.length > 1 ? 's' : ''} pending`
          : undefined,
      targetItemId: pendingProposals[0]?.recDraftId,
    },
    {
      id: 'partners',
      testId: 'workspace-card-partners',
      eyebrow: 'Local hosts & guides',
      title: 'Partners',
      description: 'Review vetted partner passports, hospitality credentials, and availability.',
      metaText:
        activeCountryCode === 'RS'
          ? `${partnerCount} partners · ${scopedPartnerQueue.length} to review`
          : `Country scoped · ${scopedPartnerQueue.length} to review`,
      image: cardPhotos.partners.src,
      icon: <Users size={14} className="text-[#800020] shrink-0" />,
      attentionNotice:
        scopedPartnerQueue.length > 0
          ? `${scopedPartnerQueue.length} passport review${scopedPartnerQueue.length > 1 ? 's' : ''}`
          : undefined,
    },
    {
      id: 'team-access',
      testId: 'workspace-card-team-access',
      eyebrow: 'Country-scoped roles',
      title: 'Team & access',
      description: `Invite local editors, curators, and translators for ${activeCountryName}.`,
      metaText: '5 country roles · Publishing off',
      image: cardPhotos.teamAccess.src,
      icon: <UserPlus size={14} className="text-[#800020] shrink-0" />,
    },
    {
      id: 'editorial-review',
      testId: 'workspace-card-editorial-review',
      eyebrow: 'Quality governance',
      title: 'Editorial Review',
      description: 'Verify copy accuracy, translations, coordinates, and photo approvals.',
      metaText:
        draftCount > 0 ? `${draftCount} draft${draftCount > 1 ? 's' : ''} in curation` : 'All places reviewed',
      image: cardPhotos.editorialReview.src,
      icon: <FileCheck size={14} className="text-[#800020] shrink-0" />,
    },
    {
      id: 'publications',
      testId: 'workspace-card-publications',
      eyebrow: 'Package releases',
      title: 'Releases',
      description:
        activeLaunchStatus === 'LIVE'
          ? `Manage live destination package versions and launch readiness for ${activeCountryName}.`
          : `Track private launch readiness. Visitors cannot see ${activeCountryName} yet.`,
      metaText: activeLaunchStatus === 'LIVE' ? 'v1.2.0 · Live to visitors' : 'Draft · Team only',
      image: cardPhotos.releases.src,
      icon: <PackageCheck size={14} className="text-[#800020] shrink-0" />,
    },
  ];

  const secondaryModules: Array<{
    id: StudioTab;
    title: string;
    subtitle: string;
    image: string;
    icon: React.ReactNode;
  }> = [
    ...(activeCountryCode === 'RS'
      ? [
          {
            id: 'made-in-serbia' as StudioTab,
            title: 'Made in Serbia',
            subtitle: 'Artisan producers, heritage makers & regional craft directory',
            image: cardPhotos.madeInSerbia.src,
            icon: <Award size={15} className="text-[#800020] shrink-0" />,
          },
        ]
      : []),
    {
      id: 'private-escapes',
      title: 'Private Escapes',
      subtitle: `Exclusive hospitality retreats & private openings in ${activeCountryName}`,
      image: cardPhotos.privateEscapes.src,
      icon: <Building2 size={15} className="text-[#800020] shrink-0" />,
    },
    {
      id: 'partner-coverage',
      title: 'Partner Coverage',
      subtitle: 'Check which curated places have verified local hosts ready',
      image: cardPhotos.partnerCoverage.src,
      icon: <ShieldCheck size={15} className="text-[#5D6B3C] shrink-0" />,
    },
    ...(activeCountryCode !== 'RS'
      ? [
          {
            id: 'operations' as StudioTab,
            title: 'Operations',
            subtitle: 'System checks, offline package integrity & diagnostics',
            image: cardPhotos.operations.src,
            icon: <Activity size={15} className="text-[#5D6B3C] shrink-0" />,
          },
        ]
      : []),
  ];

  return (
    <div data-testid="studio-dashboard-workspace" className="space-y-7 font-sans text-[#2D3025]">
      {/* Compact Premium Operational Overview ("At a glance") */}
      <StudioAtAGlanceCard
        session={session}
        countryScope={countryScope}
        activeCountryCode={activeCountryCode}
        activeCountryName={activeCountryName}
        onNavigateTarget={(target) => {
          if (onNavigateOverviewTarget) {
            onNavigateOverviewTarget(target);
          } else {
            onNavigateTab(target.tab, target.itemId);
          }
        }}
      />

      {/* Country-Specific Panoramic Editorial Hero Card (Matches Render 01 Composition) */}
      <section
        data-testid="dashboard-country-hero"
        className="relative rounded-2xl border border-[#DDD8CC] bg-[#FAF9F5] overflow-hidden shadow-[0_1px_3px_rgba(45,48,37,0.04)]"
      >
        {/* Mobile Hero Top Panorama */}
        <div className="sm:hidden relative h-44 w-full overflow-hidden">
          <img
            key={`${activeCountryCode}-hero-mobile`}
            src={heroImage}
            alt={
              countryMedia.hero.isNeutralIllustration
                ? `${activeCountryName} editorial illustration`
                : `${activeCountryName} panoramic landscape`
            }
            referrerPolicy="no-referrer"
            onError={(e) => {
              const img = e.currentTarget;
              if (!img.dataset.fallbackApplied) {
                img.dataset.fallbackApplied = '1';
                img.src = countryMedia.neutralFallbacks.hero;
              }
            }}
            className="w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(250,249,245,0) 45%, rgba(250,249,245,0.92) 92%, #FAF9F5 100%)',
            }}
          />
        </div>

        {/* Desktop & Tablet Full-Bleed Right Panorama with Ivory Editorial Dissolve */}
        <div className="hidden sm:block absolute inset-y-0 right-0 w-[68%] overflow-hidden">
          <img
            key={`${activeCountryCode}-hero-desktop`}
            src={heroImage}
            alt={
              countryMedia.hero.isNeutralIllustration
                ? `${activeCountryName} editorial illustration`
                : `${activeCountryName} panoramic landscape`
            }
            referrerPolicy="no-referrer"
            onError={(e) => {
              const img = e.currentTarget;
              if (!img.dataset.fallbackApplied) {
                img.dataset.fallbackApplied = '1';
                img.src = countryMedia.neutralFallbacks.hero;
              }
            }}
            className="w-full h-full object-cover object-center"
          />
        </div>
        <div
          className="hidden sm:block absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, #FAF9F5 0%, #FAF9F5 33%, rgba(250,249,245,0.93) 47%, rgba(250,249,245,0.16) 69%, rgba(250,249,245,0) 100%)',
          }}
        />

        {/* Editorial Hero Copy & Primary Actions */}
        <div className="relative z-10 px-5 pb-6 pt-1 sm:p-8 lg:px-9 lg:py-8 sm:max-w-[64%] min-h-[196px] sm:min-h-[228px] flex flex-col justify-center space-y-3.5">
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.13em] text-[#5D6B3C]">
              Welcome back, {session.name}
            </p>
            <h1 className="font-serif text-[36px] sm:text-[44px] font-bold text-[#1F2119] leading-[1.03] tracking-tight">
              {activeCountryName}
            </h1>
            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              <span className="text-xl leading-none select-none" role="img" aria-label={activeCountryName}>
                {flagEmoji}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                  activeLaunchStatus === 'LIVE'
                    ? 'bg-[#EBF2E4] text-[#3B5728]'
                    : 'bg-[#EFE6C8] text-[#6B4E14]'
                }`}
              >
                {activeLaunchStatus === 'LIVE' ? 'Live to visitors' : 'Draft'}
              </span>
              <span className="text-xs font-medium text-[#525447] tabular-nums">
                {dynamicAreas.length} regions · {activeRecTotal} places
              </span>
            </div>
          </div>

          <p className="text-sm text-[#4A4C40] leading-relaxed max-w-[390px]">
            {activeLaunchStatus === 'LIVE'
              ? `Curate destinations, review editorial quality, and coordinate verified local hosts across ${activeCountryName}.`
              : `Only your team can see this draft. Prepare destinations, places, and local editors privately.`}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {isSuperAdmin && (
              <button
                type="button"
                data-testid="dashboard-add-country-btn"
                onClick={() => onNavigateTab('add-country')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] active:bg-[#570015] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
              >
                <Plus size={16} />
                <span>Add country</span>
              </button>
            )}

            <button
              type="button"
              data-testid="dashboard-preview-es-gr-btn"
              onClick={() => onNavigateTab('preview')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF6EC] border border-[#2D3025]/40 hover:border-[#800020] text-[#2D3025] hover:text-[#800020] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
            >
              <Eye size={16} className="text-[#800020]" />
              <span>Preview ES · GR · TR · IT</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('recommendations')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/95 border border-[#CFCAC0] hover:border-[#800020] hover:text-[#800020] text-[#1F2119] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Compass size={16} className="text-[#800020]" />
              <span>Recommendations</span>
            </button>
          </div>
        </div>
      </section>

      {/* Primary Photographic Operational Workspace Cards (3-col Desktop / 2-col Tablet / 1-col Mobile) */}
      <section aria-label={`${activeCountryName} workspace sections`} className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-[24px] sm:text-[26px] font-bold text-[#1F2119] tracking-tight leading-tight">
              Country workspace
            </h2>
            <p className="text-sm text-[#5B5D51] mt-0.5">
              Select a workspace area to curate, review, or coordinate {activeCountryName}.
            </p>
          </div>
        </div>

        <div
          data-testid="dashboard-photo-cards-grid"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5"
        >
          {primaryWorkspaceCards.map((card) => (
            <button
              key={card.id}
              type="button"
              data-testid={card.testId}
              onClick={() => onNavigateTab(card.id, card.targetItemId)}
              className="group text-left bg-white border border-[#DDD8CC] hover:border-[#800020]/65 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(45,48,37,0.04)] hover:shadow-md transition-all cursor-pointer flex flex-col"
            >
              {/* Photographic 16:10 Card Header */}
              <div className="relative aspect-[16/10] w-full bg-[#ECE8DE] overflow-hidden">
                <img
                  key={`${activeCountryCode}-card-${card.id}`}
                  src={card.image}
                  alt={`${card.title} — ${activeCountryName}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.fallbackApplied) {
                      img.dataset.fallbackApplied = '1';
                      img.src = countryMedia.neutralFallbacks.landscapeCard;
                    }
                  }}
                  className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-300"
                />
                {card.attentionNotice && (
                  <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#F7DC79] text-[#4A3408] text-xs font-semibold shadow-xs inline-flex items-center gap-1">
                    <AlertTriangle size={12} className="shrink-0" />
                    <span>{card.attentionNotice}</span>
                  </span>
                )}
              </div>

              {/* Editorial Card Copy */}
              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5 w-full">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#525447]">
                    {card.icon}
                    <span>{card.eyebrow}</span>
                  </div>
                  <h3 className="font-serif text-[21px] font-bold text-[#1F2119] leading-snug group-hover:text-[#800020] transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-[13px] text-[#5B5D51] leading-relaxed line-clamp-2">
                    {card.description}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#F0ECE2]">
                  <span className="text-xs font-semibold text-[#3F4136] tabular-nums truncate">
                    {card.metaText}
                  </span>
                  <span className="w-7 h-7 rounded-lg text-[#800020] group-hover:bg-[#FBECEC] flex items-center justify-center transition-colors shrink-0">
                    <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Specialized Collections & Coverage Photographic Strip */}
      <section aria-label="Additional country programs" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {secondaryModules.map((mod) => (
          <button
            key={mod.id}
            type="button"
            data-testid={`workspace-secondary-${mod.id}`}
            onClick={() => onNavigateTab(mod.id)}
            className="group text-left bg-white border border-[#DDD8CC] hover:border-[#800020]/60 rounded-2xl p-3 flex items-center gap-3.5 shadow-[0_1px_2px_rgba(45,48,37,0.03)] hover:shadow-sm transition-all cursor-pointer"
          >
            <div className="w-20 h-16 rounded-xl overflow-hidden bg-[#ECE8DE] shrink-0">
              <img
                key={`${activeCountryCode}-secondary-${mod.id}`}
                src={mod.image}
                alt={mod.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallbackApplied) {
                    img.dataset.fallbackApplied = '1';
                    img.src = countryMedia.neutralFallbacks.editorialCard;
                  }
                }}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5">
                {mod.icon}
                <span className="font-serif text-[16px] font-bold text-[#1F2119] group-hover:text-[#800020] transition-colors truncate">
                  {mod.title}
                </span>
              </div>
              <p className="text-xs text-[#5B5D51] line-clamp-2 leading-snug">
                {mod.subtitle}
              </p>
            </div>
            <ArrowRight
              size={15}
              className="text-[#800020] opacity-70 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0 mr-1"
            />
          </button>
        ))}
      </section>

      {/* Preserved Curator Attention Radar (Actionable Editorial Tasks) */}
      <CuratorAttentionRadar tasks={curatorTasks} onNavigateTab={onNavigateTab} />
    </div>
  );
}
