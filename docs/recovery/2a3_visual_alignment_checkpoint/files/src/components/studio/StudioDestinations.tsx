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
import { Recommendation } from '../../types';
import { getLocalStudioDrafts } from '../../lib/recommendationWorkflowService';
import { isRecordForCountry } from '../../lib/destinationIsolation';
import { countryCodeToId } from '../../lib/studioCountryScopeService';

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
                    ? 'bg-white border-[#23251E] shadow-sm ring-1 ring-[#23251E]/10'
                    : 'bg-[#FAF9F5] border-[#E5E3DB] hover:border-[#23251E]/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin size={16} className={isSelected ? 'text-[#8A1F1F]' : 'text-[#8C8A7D]'} />
                    <span className="font-serif font-bold text-[#1E2E20] text-sm">
                      {dest.name}
                    </span>
                  </div>
                  <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full uppercase font-bold tracking-wider ${
                    dest.status === 'Production'
                      ? 'bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]'
                      : 'bg-[#FFF8E1] text-[#F57F17] border border-[#FFE082]'
                  }`}>
                    {dest.status}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs font-mono text-[#8C8A7D]">
                  <span>{dest.recommendationCount} Recommendations</span>
                  <span>Pkg {dest.packageVersion}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Destination Details */}
        <div className="lg:col-span-2 bg-white border border-[#E5E3DB] rounded-3xl p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between border-b border-[#E5E3DB] pb-4">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#8C8A7D] font-bold block">
                {activeDest.country}
              </span>
              <h2 className="font-serif text-xl font-bold text-[#1E2E20] mt-0.5">
                {activeDest.name}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-[#8C8A7D]">Curator:</span>
              <span className="text-xs font-mono font-bold text-[#1E2E20]">{activeDest.curator}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB]">
              <span className="text-[9.5px] font-mono uppercase font-bold text-[#8C8A7D] block">
                Catalog Items
              </span>
              <span className="text-2xl font-serif font-bold text-[#1E2E20] block mt-1">
                {activeDest.recommendationCount}
              </span>
              <span className="text-[10.5px] text-[#8C8A7D]">Curated experiences</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB]">
              <span className="text-[9.5px] font-mono uppercase font-bold text-[#8C8A7D] block">
                Active Package
              </span>
              <span className="text-2xl font-serif font-bold text-[#1E2E20] block mt-1">
                {activeDest.packageVersion}
              </span>
              <span className="text-[10.5px] text-[#2E7D32] font-mono">SHA-256 Verified</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB]">
              <span className="text-[9.5px] font-mono uppercase font-bold text-[#8C8A7D] block">
                Publication Date
              </span>
              <span className="text-sm font-mono font-bold text-[#1E2E20] block mt-2 truncate">
                {activeDest.lastPublishedAt !== 'Pending' ? new Date(activeDest.lastPublishedAt).toLocaleDateString() : 'Pending Release'}
              </span>
              <span className="text-[10.5px] text-[#8C8A7D]">UTC Server Timestamp</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB] space-y-2">
            <h4 className="font-mono text-xs uppercase font-bold text-[#1E2E20]">
              Operational Guidelines
            </h4>
            <p className="text-xs text-[#8C8A7D] leading-relaxed">
              Every recommendation in this destination adheres strictly to the IDEMO Editorial Luxury Design Language and Privacy-First Local State Engine. Releases are published as immutable bundles signed by SHA-256 hashes.
            </p>
          </div>
        </div>
      </div>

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

