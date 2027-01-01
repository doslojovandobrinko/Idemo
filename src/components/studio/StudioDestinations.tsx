import React, { useState, useMemo, useEffect } from 'react';
import { MapPin, Globe, CheckCircle2, PackageCheck, Plus, Sparkles, AlertCircle, Activity } from 'lucide-react';
import { scanDestinationHealth, DestinationHealthReport } from '../../lib/idemo007v2/destinationHealthService';
import { scanLinkIntegrity, LinkIntegrityReport } from '../../lib/idemo007v2/linkIntegrityService';
import { DestinationHealthQueue } from './DestinationHealthQueue';
import { LinkIntegrityQueue } from './LinkIntegrityQueue';
import { INITIAL_RECOMMENDATIONS } from '../../data/recommendations/serbia';
import { CountryIsoCode, COUNTRY_BY_CODE, findCountryConfigStrict } from '../../config/countries';
import { StudioCountryScopeResult, StudioCountryAccessEntry } from '../../lib/studioCountryScopeService';
import { StudioTab, StudioUserSession } from './types';
import { StudioCountryOnboardingSection } from './StudioCountryOnboardingSection';
import { StudioCreatorPartnerOnboardingControls } from './StudioCreatorPartnerOnboardingControls';
import { Recommendation } from '../../types';
import { getLocalStudioDrafts } from '../../lib/recommendationWorkflowService';
import { isRecordForCountry } from '../../lib/destinationIsolation';
import { countryCodeToId } from '../../lib/studioCountryScopeService';
import { resolveStudioCountryMedia } from '../../lib/studioCountryMedia';

interface DestinationItem {
  id: string;
  name: string;
  country: string;
  countryCode: CountryIsoCode;
  recommendationCount: number;
  packageVersion: string;
  status: 'Production' | 'Review' | 'Draft';
  lastPublishedAt: string;
  curator: string;
}

const SERBIA_DESTINATIONS: DestinationItem[] = [
  {
    id: 'serbia-canonical',
    name: 'Serbia (Canonical Package)',
    country: 'Serbia',
    countryCode: 'RS',
    recommendationCount: 113,
    packageVersion: 'v1.2.0',
    status: 'Production',
    lastPublishedAt: '2026-07-02T03:00:00Z',
    curator: 'EXPO AI Lead Curator'
  },
  {
    id: 'belgrade-capital',
    name: 'Belgrade',
    country: 'Serbia',
    countryCode: 'RS',
    recommendationCount: 68,
    packageVersion: 'v1.2.0',
    status: 'Production',
    lastPublishedAt: '2026-07-02T03:00:00Z',
    curator: 'Lead Curator Milan'
  },
  {
    id: 'novi-sad-culture',
    name: 'Novi Sad & Fruška Gora',
    country: 'Serbia',
    countryCode: 'RS',
    recommendationCount: 22,
    packageVersion: 'v1.1.0',
    status: 'Production',
    lastPublishedAt: '2026-06-25T12:00:00Z',
    curator: 'Vojvodina Curation Team'
  },
  {
    id: 'zlatibor-tara',
    name: 'Zlatibor & Tara National Park',
    country: 'Serbia',
    countryCode: 'RS',
    recommendationCount: 14,
    packageVersion: 'v1.0.2',
    status: 'Production',
    lastPublishedAt: '2026-06-20T10:00:00Z',
    curator: 'Western Serbia Scout'
  },
  {
    id: 'nis-south',
    name: 'Niš & Southern Heritage',
    country: 'Serbia',
    countryCode: 'RS',
    recommendationCount: 9,
    packageVersion: 'v0.9.0',
    status: 'Review',
    lastPublishedAt: 'Pending',
    curator: 'Southern Serbia Curation Desk'
  }
];

function buildRegionalDestinationsForCountry(
  countryCode: CountryIsoCode,
  countryRecs: Recommendation[],
  countryAccess?: StudioCountryAccessEntry
): DestinationItem[] {
  if (countryCode === 'RS') return SERBIA_DESTINATIONS;
  const meta = findCountryConfigStrict(countryCode) || COUNTRY_BY_CODE[countryCode];
  const rawName = countryAccess?.nameEn || meta?.name?.en || countryCode;
  const countryTitle = rawName.charAt(0).toUpperCase() + rawName.slice(1).toLowerCase();
  const slugId = countryAccess?.slug || meta?.id || countryCode.toLowerCase();
  const canonicalItem: DestinationItem = {
    id: `${slugId}-canonical`,
    name: `${countryTitle} (Canonical Package)`,
    country: countryTitle,
    countryCode,
    recommendationCount: countryRecs.length,
    packageVersion: 'v0.1.0-draft',
    status: 'Draft',
    lastPublishedAt: 'Pending',
    curator: `IDEMO ${countryTitle} Curation Desk`,
  };
  const staticAreas = (meta?.serviceAreas || []).map((sa) => ({
    id: `sa-${countryCode.toLowerCase()}-${sa.slug}`,
    matchToken: sa.slug.split('_')[0].toLowerCase(),
    nameEn: sa.nameEn,
  }));
  const dynamicAreaMap = new Map<string, { id: string; matchToken: string; nameEn: string }>();
  for (const sa of staticAreas) dynamicAreaMap.set(sa.id.toLowerCase(), sa);
  const cfgAreas = Array.isArray(countryAccess?.config?.serviceAreas) ? countryAccess.config.serviceAreas : [];
  for (const sa of cfgAreas) {
    const code = String(sa?.code || sa?.id || '').trim();
    if (!code) continue;
    dynamicAreaMap.set(code.toLowerCase(), {
      id: code,
      matchToken: code.toLowerCase(),
      nameEn: String(sa?.name_en || sa?.nameEn || code),
    });
  }
  for (const r of countryRecs) {
    const code = String(r.serviceAreaId || '').trim();
    if (code && !dynamicAreaMap.has(code.toLowerCase())) {
      dynamicAreaMap.set(code.toLowerCase(), {
        id: code,
        matchToken: code.toLowerCase(),
        nameEn: code,
      });
    }
  }
  const regionalItems: DestinationItem[] = Array.from(dynamicAreaMap.values()).map((sa) => {
    const regionRecCount = countryRecs.filter((r) => {
      const saId = String(r.serviceAreaId || '').toLowerCase();
      const loc = String(r.location || '').toLowerCase();
      return saId === sa.id.toLowerCase() || saId.includes(sa.matchToken) || loc.includes(sa.nameEn.split(' ')[0].toLowerCase());
    }).length;
    return {
      id: sa.id,
      name: sa.nameEn,
      country: countryTitle,
      countryCode,
      recommendationCount: regionRecCount,
      packageVersion: 'v0.1.0-draft',
      status: 'Draft',
      lastPublishedAt: 'Pending',
      curator: `IDEMO ${countryTitle} Desk`,
    };
  });
  return [canonicalItem, ...regionalItems];
}

interface StudioDestinationsProps {
  session?: StudioUserSession;
  activeCountryCode?: CountryIsoCode;
  countryScope?: StudioCountryScopeResult;
  onSelectCountry?: (code: CountryIsoCode) => void;
  onRefreshCountryScope?: () => Promise<void> | void;
  onDraftCatalogLoaded?: (countryCode: CountryIsoCode, recs: Recommendation[]) => void;
  onNavigateTab?: (tab: StudioTab, itemId?: string) => void;
  customRecommendations?: Recommendation[];
}

export function StudioDestinations({
  session,
  activeCountryCode = 'RS',
  countryScope,
  onSelectCountry,
  onRefreshCountryScope,
  onDraftCatalogLoaded,
  onNavigateTab,
  customRecommendations = [],
}: StudioDestinationsProps) {
  const activeCountryId = countryCodeToId(activeCountryCode);
  const activeCountryAccess = countryScope?.allowedCountries.find((c) => c.countryCode === activeCountryCode);
  const activeCountryMeta = findCountryConfigStrict(activeCountryCode) || COUNTRY_BY_CODE[activeCountryCode] || COUNTRY_BY_CODE.RS;

  const scopedRecommendations = useMemo(() => {
    if (activeCountryCode === 'RS') return INITIAL_RECOMMENDATIONS;
    let localDrafts: Recommendation[] = [];
    try {
      localDrafts = getLocalStudioDrafts() as Recommendation[];
    } catch {
      localDrafts = [];
    }
    return [...localDrafts, ...customRecommendations].filter((r) =>
      isRecordForCountry(activeCountryId, r as any, {
        idCandidates: [r.id, r.serviceAreaId],
        textCandidates: [r.location, r.title],
      })
    );
  }, [activeCountryCode, activeCountryId, customRecommendations]);

  const destinations = useMemo(
    () => buildRegionalDestinationsForCountry(activeCountryCode, scopedRecommendations, activeCountryAccess),
    [activeCountryCode, scopedRecommendations, activeCountryAccess]
  );

  const [selectedDestId, setSelectedDestId] = useState<string>(destinations[0]?.id || 'serbia-canonical');

  useEffect(() => {
    setSelectedDestId(destinations[0]?.id || 'serbia-canonical');
  }, [activeCountryCode, destinations]);

  const activeDest = destinations.find(d => d.id === selectedDestId) || destinations[0];

  const healthReport: DestinationHealthReport = useMemo(() => {
    return scanDestinationHealth({
      id: activeDest.id,
      name: activeDest.name,
      recommendations: scopedRecommendations,
    });
  }, [activeDest, scopedRecommendations]);

  const linkReport: LinkIntegrityReport = useMemo(() => {
    return scanLinkIntegrity(scopedRecommendations);
  }, [scopedRecommendations]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-[30px] sm:text-[36px] font-bold text-[#2D3025] tracking-tight leading-tight">
            {activeCountryAccess?.nameEn || activeCountryMeta.nativeName || activeCountryCode} — Destinations
          </h1>
          <p className="text-[#5B5D51] text-sm font-sans mt-1">
            Manage regional travel areas, package health, and draft readiness for {activeCountryAccess?.nameEn || activeCountryMeta.name.en}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {(session?.role === "Super Admin" || countryScope?.isSuperAdmin) && onNavigateTab && (
            <button
              type="button"
              data-testid="destinations-open-wizard-btn"
              onClick={() => onNavigateTab("add-country")}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>+ Add country</span>
            </button>
          )}
          <span className="px-3.5 py-2 rounded-xl bg-white border border-[#E4E0D6] text-[#2D3025] text-xs font-semibold flex items-center gap-2">
            <Globe size={14} className="text-[#5D6B3C]" />
            <span>{activeCountryCode} · {activeCountryAccess?.publicLaunchStatus === "LIVE" ? "Live" : "Draft"}</span>
          </span>
        </div>
      </div>

      {/* Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Destinations List */}
        <div className="space-y-3">
          {destinations.map(dest => {
            const isSelected = dest.id === selectedDestId;
            return (
              <div
                key={dest.id}
                onClick={() => setSelectedDestId(dest.id)}
                className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white border-[#800020] shadow-xs ring-1 ring-[#800020]/10'
                    : 'bg-white/75 border-[#DDD8CC] hover:border-[#800020]/45 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin size={15} className={isSelected ? 'text-[#800020] shrink-0' : 'text-[#5D6B3C] shrink-0'} />
                    <span className="font-serif font-bold text-[#1F2119] text-[16px] truncate">
                      {dest.name}
                    </span>
                  </div>
                  <span className={`text-[11px] px-2.5 py-0.5 rounded-md font-semibold shrink-0 ${
                    dest.status === 'Production'
                      ? 'bg-[#EBF2E4] text-[#3B5728]'
                      : 'bg-[#EFE6C8] text-[#6B4E14]'
                  }`}>
                    {dest.status}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-xs text-[#5B5D51] tabular-nums">
                  <span>{dest.recommendationCount} recommendations</span>
                  <span>{dest.packageVersion}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Destination Details */}
        <div className="lg:col-span-2 bg-white border border-[#DDD8CC] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(45,48,37,0.03)]">
          <div className="relative h-40 w-full overflow-hidden bg-[#ECE8DE]">
            {(() => {
              const destMedia = resolveStudioCountryMedia(
                activeCountryCode,
                activeCountryAccess?.config
              );
              return (
                <img
                  key={`dest-hero-${activeCountryCode}`}
                  src={destMedia.hero.src}
                  alt={`${activeDest.name} destination overview`}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.fallbackApplied) {
                      img.dataset.fallbackApplied = '1';
                      img.src = destMedia.neutralFallbacks.hero;
                    }
                  }}
                  className="w-full h-full object-cover object-center"
                />
              );
            })()}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(31,33,25,0.08) 0%, rgba(31,33,25,0.58) 100%)',
              }}
            />
            <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-end justify-between gap-2 text-white">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/85 block">
                  {activeDest.country}
                </span>
                <h2 className="font-serif text-2xl font-bold leading-tight mt-0.5">
                  {activeDest.name}
                </h2>
              </div>
              <span className="text-xs font-medium bg-black/35 backdrop-blur-xs px-3 py-1 rounded-full">
                {activeDest.curator}
              </span>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6]">
                <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#5B5D51] block">
                  Catalog items
                </span>
                <span className="text-2xl font-serif font-bold text-[#1F2119] tabular-nums block mt-1">
                  {activeDest.recommendationCount}
                </span>
                <span className="text-xs text-[#6B6D61]">Curated experiences</span>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6]">
                <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#5B5D51] block">
                  Active package
                </span>
                <span className="text-2xl font-serif font-bold text-[#1F2119] tabular-nums block mt-1">
                  {activeDest.packageVersion}
                </span>
                <span className="text-xs text-[#3B5728] font-medium">Integrity verified</span>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6]">
                <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#5B5D51] block">
                  Last published
                </span>
                <span className="text-base font-serif font-bold text-[#1F2119] block mt-1.5 truncate">
                  {activeDest.lastPublishedAt !== 'Pending' ? new Date(activeDest.lastPublishedAt).toLocaleDateString() : 'Pending release'}
                </span>
                <span className="text-xs text-[#6B6D61]">Release timestamp</span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6] space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-[0.09em] text-[#2D3025]">
                Editorial &amp; release standard
              </h4>
              <p className="text-sm text-[#525447] leading-relaxed">
                Every recommendation in this destination adheres strictly to the IDEMO Editorial Luxury standard and Privacy-First local architecture. Releases are published as verified destination packages.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Global Creator-Exclusive Per-Country Partner Onboarding Controls */}
      <StudioCreatorPartnerOnboardingControls
        countryScope={countryScope}
        onRefreshCountryScope={onRefreshCountryScope}
      />

      {/* Creator-Controlled Country Onboarding, Draft Import & Team Provisioning (Package 2A.3) */}
      <StudioCountryOnboardingSection
        session={session}
        activeCountryCode={activeCountryCode}
        countryScope={countryScope}
        onSelectCountry={onSelectCountry}
        onRefreshCountryScope={onRefreshCountryScope}
        onDraftCatalogLoaded={onDraftCatalogLoaded}
        onNavigateTab={onNavigateTab}
      />

      {/* Dedicated Destination Health Monitor Queue */}
      <DestinationHealthQueue report={healthReport} />

      {/* Dedicated Link Integrity Monitor Queue */}
      <LinkIntegrityQueue report={linkReport} />
    </div>
  );
}

