import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { StudioSidebar } from './StudioSidebar';
import { StudioDashboard } from './StudioDashboard';
import { StudioDestinations } from './StudioDestinations';
import { StudioRecommendations } from './StudioRecommendations';
import { StudioEditorialReview } from './StudioEditorialReview';
import { StudioPartners } from './StudioPartners';
import { StudioPrivateEscapesPanel } from './StudioPrivateEscapesPanel';
import { StudioPartnerCoverage } from './StudioPartnerCoverage';
import { StudioPublications } from './StudioPublications';
import { StudioOperations } from './StudioOperations';
import { StudioSettings } from './StudioSettings';
import { StudioMadeInSerbia } from './StudioMadeInSerbia';
import { StudioTab, StudioUserSession } from './types';
import { Recommendation } from '../../types';
import { CountryIsoCode, COUNTRY_BY_CODE } from '../../config/countries';
import {
  StudioCountryScopeResult,
  buildFallbackStudioCountryScope,
  fetchMyStudioCountryScope,
} from '../../lib/studioCountryScopeService';
import { loadRecommendations } from '../../lib/recommendationsLoader';
import { safeStorage } from '../../lib/safeStorage';
import { ShieldCheck, ArrowLeft, Lock, Menu, Globe } from 'lucide-react';

const STUDIO_ACTIVE_COUNTRY_STORAGE_KEY = 'idemo_studio_active_country_v1';

interface StudioLayoutProps {
  session: StudioUserSession;
  onLogout: () => void;
  onReturnToApp?: () => void;
  customRecommendations?: Recommendation[];
  editorialStatuses?: Record<string, 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'>;
  onUpdateEditorialStatuses?: (statuses: Record<string, 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'>) => void;
  onPreviewInTravelerApp?: (recId: string) => void;
}

export function StudioLayout({
  session,
  onLogout,
  onReturnToApp,
  customRecommendations = [],
  editorialStatuses = {},
  onUpdateEditorialStatuses,
  onPreviewInTravelerApp
}: StudioLayoutProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [targetRecId, setTargetRecId] = useState<string | undefined>();
  const [targetPartnerId, setTargetPartnerId] = useState<string | undefined>();
  const [partnersInitialSubTab, setPartnersInitialSubTab] = useState<
    'directory' | 'passport-review' | 'gateway-carousel' | 'inquiry-monitor' | 'private-openings' | 'private-escapes'
  >('directory');

  // Multi-country Studio scope (RS / ME / HR) bounded by IDEMO Group RBAC
  const [countryScope, setCountryScope] = useState<StudioCountryScopeResult>(() =>
    buildFallbackStudioCountryScope(session.role)
  );
  const [activeCountryCode, setActiveCountryCode] = useState<CountryIsoCode>(() => {
    try {
      const saved = safeStorage.getItem(STUDIO_ACTIVE_COUNTRY_STORAGE_KEY);
      if (saved === 'RS' || saved === 'ME' || saved === 'HR' || saved === 'HU') return saved;
    } catch {
      // ignore storage errors
    }
    return 'RS';
  });

  const refreshCountryScope = useCallback(async () => {
    const scope = await fetchMyStudioCountryScope(session.role);
    setCountryScope(scope);
    if (scope.allowedCountries.length > 0) {
      setActiveCountryCode((prev) => {
        const stillAllowed = scope.allowedCountries.some((c) => c.countryCode === prev);
        return stillAllowed ? prev : scope.allowedCountries[0].countryCode;
      });
    }
  }, [session.role]);

  // Authoritative live Supabase recommendations across all IDEMO Group countries (RS / ME / HR / HU)
  const [liveSupabaseRecs, setLiveSupabaseRecs] = useState<Recommendation[]>([]);

  useEffect(() => {
    let cancelled = false;
    const fetchLiveCatalog = () => {
      loadRecommendations()
        .then((res) => {
          if (!cancelled && Array.isArray(res?.data)) {
            setLiveSupabaseRecs(res.data);
          }
        })
        .catch(() => {
          // Keep existing recommendations if offline
        });
    };
    fetchLiveCatalog();
    window.addEventListener('idemo_recommendations_updated', fetchLiveCatalog);
    return () => {
      cancelled = true;
      window.removeEventListener('idemo_recommendations_updated', fetchLiveCatalog);
    };
  }, []);

  const mergedStudioRecommendations = useMemo<Recommendation[]>(() => {
    const map = new Map<string, Recommendation>();
    customRecommendations.forEach((r) => {
      if (r && r.id) map.set(r.id, r);
    });
    liveSupabaseRecs.forEach((r) => {
      if (r && r.id && !map.has(r.id)) {
        map.set(r.id, r);
      }
    });
    return Array.from(map.values());
  }, [customRecommendations, liveSupabaseRecs]);

  useEffect(() => {
    refreshCountryScope();
  }, [refreshCountryScope]);

  const handleSelectCountry = (nextCode: CountryIsoCode) => {
    const allowed = countryScope.allowedCountries.some((c) => c.countryCode === nextCode);
    if (!allowed) return;
    setActiveCountryCode(nextCode);
    setTargetRecId(undefined);
    setTargetPartnerId(undefined);
    if (nextCode !== 'RS' && activeTab === 'made-in-serbia') {
      setActiveTab('dashboard');
    }
    try {
      safeStorage.setItem(STUDIO_ACTIVE_COUNTRY_STORAGE_KEY, nextCode);
    } catch {
      // ignore storage errors
    }
  };

  const activeCountryMeta = COUNTRY_BY_CODE[activeCountryCode] || COUNTRY_BY_CODE.RS;
  const activeCountryAccess = countryScope.allowedCountries.find(
    (c) => c.countryCode === activeCountryCode
  );

  // Keep mobile drawer state and scroll lock consistent when crossing mobile/desktop widths (768px)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const desktopMediaQuery = window.matchMedia('(min-width: 768px)');
    const handleViewportChange = (e: MediaQueryListEvent | MediaQueryList) => {
      if (e.matches) {
        setIsMobileDrawerOpen(false);
      }
    };

    handleViewportChange(desktopMediaQuery);

    if (typeof desktopMediaQuery.addEventListener === 'function') {
      desktopMediaQuery.addEventListener('change', handleViewportChange);
      return () => desktopMediaQuery.removeEventListener('change', handleViewportChange);
    } else if (typeof desktopMediaQuery.addListener === 'function') {
      desktopMediaQuery.addListener(handleViewportChange);
      return () => desktopMediaQuery.removeListener(handleViewportChange);
    }
  }, []);

  // Close mobile drawer on Escape key and lock document body scroll only while mobile drawer is open
  useEffect(() => {
    if (!isMobileDrawerOpen || typeof window === 'undefined') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileDrawerOpen(false);
      }
    };

    const prevBodyOverflow = document.body?.style?.overflow;
    if (document.body?.style) {
      document.body.style.overflow = 'hidden';
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (document.body?.style) {
        document.body.style.overflow = prevBodyOverflow || '';
      }
    };
  }, [isMobileDrawerOpen]);

  const handleSelectTab = (tab: StudioTab) => {
    setActiveTab(tab);
    setIsMobileDrawerOpen(false);
  };

  const handleNavigateTab = (tab: StudioTab, itemId?: string) => {
    if ((tab === 'recommendations' || tab === 'editorial-review') && itemId) {
      setTargetRecId(itemId);
    } else if (tab === 'partners' && itemId) {
      setTargetPartnerId(itemId);
    }
    setActiveTab(tab);
    setIsMobileDrawerOpen(false);
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <StudioDashboard
            session={session}
            activeCountryCode={activeCountryCode}
            onNavigateTab={handleNavigateTab}
            customRecommendations={mergedStudioRecommendations}
            editorialStatuses={editorialStatuses}
          />
        );
      case 'destinations':
        return (
          <StudioDestinations
            activeCountryCode={activeCountryCode}
            customRecommendations={mergedStudioRecommendations}
          />
        );
      case 'recommendations':
        return (
          <StudioRecommendations
            activeCountryCode={activeCountryCode}
            customRecommendations={mergedStudioRecommendations}
            editorialStatuses={editorialStatuses}
            onUpdateEditorialStatuses={onUpdateEditorialStatuses}
            targetRecId={targetRecId}
            onPreviewInTravelerApp={onPreviewInTravelerApp}
          />
        );
      case 'made-in-serbia':
        return <StudioMadeInSerbia customRecommendations={mergedStudioRecommendations} />;
      case 'editorial-review':
        return (
          <StudioEditorialReview
            activeCountryCode={activeCountryCode}
            customRecommendations={mergedStudioRecommendations}
            editorialStatuses={editorialStatuses}
            onUpdateEditorialStatuses={onUpdateEditorialStatuses}
            onNavigateTab={handleNavigateTab}
            targetRecId={targetRecId}
            onPreviewInTravelerApp={onPreviewInTravelerApp}
          />
        );
      case 'partners':
        return (
          <StudioPartners
            session={session}
            activeCountryCode={activeCountryCode}
            targetPartnerId={targetPartnerId}
            initialSubTab={partnersInitialSubTab}
          />
        );
      case 'private-escapes':
        return (
          <div className="space-y-4">
            <StudioPrivateEscapesPanel
              activeCountryCode={activeCountryCode}
              countryName={(COUNTRY_BY_CODE[activeCountryCode] || COUNTRY_BY_CODE.RS).name.en}
              language="en"
              onOpenHospitalityVerification={() => {
                setPartnersInitialSubTab('passport-review');
                setActiveTab('partners');
              }}
            />
          </div>
        );
      case 'partner-coverage':
        return (
          <StudioPartnerCoverage
            session={session}
            activeCountryCode={activeCountryCode}
            customRecommendations={mergedStudioRecommendations}
          />
        );
      case 'publications':
        return (
          <StudioPublications
            activeCountryCode={activeCountryCode}
            customRecommendations={mergedStudioRecommendations}
            onNavigateTab={handleNavigateTab}
          />
        );
      case 'operations':
        return <StudioOperations />;
      case 'settings':
        return (
          <StudioSettings
            session={session}
            activeCountryCode={activeCountryCode}
            countryScope={countryScope}
            onSelectCountry={handleSelectCountry}
            onRefreshCountryScope={refreshCountryScope}
          />
        );
      default:
        return (
          <StudioDashboard
            session={session}
            activeCountryCode={activeCountryCode}
            onNavigateTab={handleNavigateTab}
            customRecommendations={mergedStudioRecommendations}
            editorialStatuses={editorialStatuses}
          />
        );
    }
  };

  return (
    <div className="h-dvh max-h-dvh w-full max-w-full overflow-hidden bg-[#FAF9F5] text-[#1E2E20] flex flex-col font-sans">
      {/* Top Banner */}
      <header className="bg-[#23251E] text-white min-h-[56px] px-3 sm:px-6 pt-[env(safe-area-inset-top,0px)] flex items-center justify-between gap-2 border-b border-[#32352B] shrink-0 z-30">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* Mobile Navigation Drawer Trigger (< 768px) — Minimum 44x44px touch target */}
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen((prev) => !prev)}
            aria-label={isMobileDrawerOpen ? 'Close Studio navigation' : 'Open Studio navigation'}
            aria-expanded={isMobileDrawerOpen}
            aria-controls="studio-mobile-drawer"
            className="md:hidden min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 active:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Menu size={20} className="text-[#C5A059]" />
          </button>

          {onReturnToApp && (
            <button
              type="button"
              onClick={() => {
                setIsMobileDrawerOpen(false);
                onReturnToApp();
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 active:bg-white/25 text-xs font-mono font-bold uppercase tracking-wider text-white flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft size={14} className="text-[#C5A059] shrink-0" />
              <span className="truncate">Back to App</span>
            </button>
          )}

          {/* Authoritative Active Country Workspace Switcher */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 border border-[#C5A059]/40 text-xs font-mono shrink-0">
            <Globe size={14} className="text-[#C5A059] shrink-0" />
            {countryScope.allowedCountries.length > 1 ? (
              <select
                aria-label="Active IDEMO Country Workspace"
                value={activeCountryCode}
                onChange={(e) => handleSelectCountry(e.target.value as CountryIsoCode)}
                className="bg-transparent text-white font-bold uppercase tracking-wider text-[11px] outline-none cursor-pointer pr-1"
              >
                {countryScope.allowedCountries.map((c) => (
                  <option key={c.countryCode} value={c.countryCode} className="bg-[#23251E] text-white">
                    {c.countryCode} · {c.nameEn.toUpperCase()} ({c.publicLaunchStatus === 'LIVE' ? 'LIVE' : 'DRAFT'})
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-white font-bold uppercase tracking-wider text-[11px]">
                {activeCountryCode} · {activeCountryMeta.name.en}
              </span>
            )}
          </div>

          <div className="hidden lg:flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/10 text-[10px] font-mono text-white/70 shrink-0">
            <Lock size={12} className="text-[#C5A059]" />
            <span>FROZEN CORE ARCHITECTURE v1.2</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {activeCountryCode !== 'RS' && (
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full bg-[#C5A059]/20 border border-[#C5A059]/50 text-[#F3E2B8] text-[10px] font-mono font-bold uppercase tracking-wider shrink-0">
              {activeCountryAccess?.publicLaunchStatus || activeCountryMeta.publicLaunchStatus} · ISOLATED
            </span>
          )}
          <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 bg-white/10 rounded-full border border-white/15 text-[11px] font-mono text-white min-w-0 max-w-[160px] sm:max-w-none">
            <ShieldCheck size={14} className="text-[#C5A059] shrink-0" />
            <span className="font-bold truncate">{session.role}</span>
            <span className="hidden sm:inline text-white/50 truncate">({session.name})</span>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative w-full max-w-full">
        {/* Navigation (Mobile Overlay Drawer + Desktop Collapsible Sidebar) */}
        <StudioSidebar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          session={session}
          onLogout={onLogout}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
          isMobileDrawerOpen={isMobileDrawerOpen}
          onCloseMobileDrawer={() => setIsMobileDrawerOpen(false)}
          activeCountryCode={activeCountryCode}
          allowedCountries={countryScope.allowedCountries}
          onSelectCountry={handleSelectCountry}
        />

        {/* Work Canvas Area — Full width on mobile, independent vertical scrolling, zero page-level horizontal overflow */}
        <main
          className={`flex-1 min-w-0 w-full max-w-full bg-[#FAF9F5] p-4 sm:p-6 lg:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] overflow-x-hidden overscroll-y-contain no-scrollbar ${
            isMobileDrawerOpen ? 'overflow-y-hidden md:overflow-y-auto' : 'overflow-y-auto'
          }`}
        >
          <div className="max-w-7xl mx-auto w-full min-w-0">
            {renderTabContent()}
          </div>
        </main>
      </div>
    </div>
  );
}


