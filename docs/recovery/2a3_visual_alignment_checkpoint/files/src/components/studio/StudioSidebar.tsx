import React from 'react';
import {
  LayoutDashboard,
  MapPin,
  Compass,
  FileCheck,
  Users,
  UserPlus,
  Globe,
  PackageCheck,
  Activity,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Award,
  Building2,
  X,
} from 'lucide-react';
import { StudioTab, StudioUserSession, StudioNavSection } from './types';
import { CountryIsoCode, COUNTRY_BY_CODE, findCountryConfigStrict } from '../../config/countries';
import { StudioCountryAccessEntry } from '../../lib/studioCountryScopeService';
import { getCountryFlagEmoji } from '../../lib/countryOnboardingSelfService';

interface StudioSidebarProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
  session: StudioUserSession;
  onLogout: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileDrawerOpen?: boolean;
  onCloseMobileDrawer?: () => void;
  activeCountryCode?: CountryIsoCode;
  allowedCountries?: StudioCountryAccessEntry[];
  onSelectCountry?: (code: CountryIsoCode) => void;
  isSuperAdmin?: boolean;
}

export const NAV_ITEMS: StudioNavSection[] = [
  { id: 'dashboard', label: 'Workspace', iconName: 'LayoutDashboard', group: 'Workspace' },
  { id: 'add-country', label: 'Add country', iconName: 'Globe', badge: 'Wizard', group: 'Workspace' },
  { id: 'destinations', label: 'Destinations', iconName: 'MapPin', badge: '5 Active', group: 'Curation' },
  { id: 'recommendations', label: 'Recommendations', iconName: 'Compass', badge: '113', group: 'Curation' },
  { id: 'made-in-serbia', label: 'Made in Serbia', iconName: 'Award', badge: 'Producers', group: 'Curation' },
  { id: 'editorial-review', label: 'Editorial Review', iconName: 'FileCheck', group: 'Curation' },
  { id: 'team-access', label: 'Team & access', iconName: 'UserPlus', group: 'Team & Partners' },
  { id: 'partners', label: 'Partners', iconName: 'Users', group: 'Team & Partners' },
  { id: 'private-escapes', label: 'Private Escapes', iconName: 'Building2', badge: 'RS', group: 'Team & Partners' },
  { id: 'partner-coverage', label: 'Partner Coverage', iconName: 'ShieldCheck', group: 'Team & Partners' },
  { id: 'publications', label: 'Releases', iconName: 'PackageCheck', badge: 'v1.2.0', group: 'Publishing & System' },
  { id: 'operations', label: 'Operations', iconName: 'Activity', group: 'Publishing & System' },
  { id: 'settings', label: 'Settings', iconName: 'Settings', group: 'Publishing & System' },
];

export function StudioSidebar({
  activeTab,
  onSelectTab,
  session,
  onLogout,
  isCollapsed,
  onToggleCollapse,
  isMobileDrawerOpen = false,
  onCloseMobileDrawer,
  activeCountryCode = 'RS',
  allowedCountries = [],
  onSelectCountry,
  isSuperAdmin = session.role === 'Super Admin',
}: StudioSidebarProps) {
  const activeCountryAccess = allowedCountries.find((c) => c.countryCode === activeCountryCode);
  const activeCountryMeta = findCountryConfigStrict(activeCountryCode) || COUNTRY_BY_CODE[activeCountryCode];
  const regionCount =
    Array.isArray(activeCountryAccess?.config?.serviceAreas) &&
    activeCountryAccess.config.serviceAreas.length > 0
      ? activeCountryAccess.config.serviceAreas.length
      : activeCountryMeta?.serviceAreas?.length ?? 0;

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.id === 'made-in-serbia' && activeCountryCode !== 'RS') {
      return false;
    }
    if (item.id === 'add-country' && !isSuperAdmin) {
      return false;
    }
    return true;
  }).map((item) => {
    if (item.id === 'private-escapes') {
      return { ...item, badge: activeCountryCode };
    }
    if (activeCountryCode === 'RS') return item;
    if (item.id === 'destinations') {
      return { ...item, badge: regionCount > 0 ? `${regionCount} Areas` : 'Draft' };
    }
    if (item.id === 'recommendations') {
      return { ...item, badge: activeCountryCode };
    }
    if (item.id === 'publications') {
      return {
        ...item,
        badge: activeCountryAccess?.publicLaunchStatus === 'LIVE' ? 'Live' : 'Draft',
      };
    }
    return item;
  });

  const getIcon = (id: StudioTab) => {
    switch (id) {
      case 'dashboard': return <LayoutDashboard size={17} />;
      case 'add-country': return <Globe size={17} />;
      case 'destinations': return <MapPin size={17} />;
      case 'recommendations': return <Compass size={17} />;
      case 'made-in-serbia': return <Award size={17} />;
      case 'editorial-review': return <FileCheck size={17} />;
      case 'team-access': return <UserPlus size={17} />;
      case 'partners': return <Users size={17} />;
      case 'private-escapes': return <Building2 size={17} />;
      case 'partner-coverage': return <ShieldCheck size={17} />;
      case 'publications': return <PackageCheck size={17} />;
      case 'operations': return <Activity size={17} />;
      case 'settings': return <Settings size={17} />;
      default: return <LayoutDashboard size={17} />;
    }
  };

  const handleSelectSection = (tab: StudioTab) => {
    onSelectTab(tab);
    if (onCloseMobileDrawer) {
      onCloseMobileDrawer();
    }
  };

  const handleSignOut = () => {
    if (onCloseMobileDrawer) {
      onCloseMobileDrawer();
    }
    onLogout();
  };

  const renderSidebarContent = (mode: 'mobile' | 'desktop') => {
    const collapsed = mode === 'desktop' && isCollapsed;

    return (
      <>
        {/* Top Control Row */}
        <div className="shrink-0">
          <div
            className={`border-b border-[#E4E0D6] flex items-center ${
              collapsed ? 'p-2 justify-center' : 'px-4 py-3 justify-between'
            }`}
          >
            {!collapsed && (
              <div className="min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-[0.11em] text-[#6B6D61] block">
                  Navigation
                </span>
                <span className="font-serif text-sm font-bold text-[#2D3025] truncate block mt-0.5">
                  {activeCountryAccess?.nameEn || activeCountryMeta?.nativeName || activeCountryCode}
                </span>
              </div>
            )}

            {mode === 'desktop' ? (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!collapsed}
                title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
                className="min-w-[40px] min-h-[40px] rounded-xl text-[#5B5D51] hover:text-[#2D3025] hover:bg-black/5 transition-colors cursor-pointer flex items-center justify-center shrink-0"
              >
                {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
              </button>
            ) : (
              <button
                type="button"
                onClick={onCloseMobileDrawer}
                aria-label="Close navigation menu"
                title="Close Menu"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white border border-[#DFDBD0] text-[#2D3025] transition-colors cursor-pointer flex items-center justify-center shrink-0"
              >
                <X size={18} />
              </button>
            )}
          </div>

          {/* Mobile Country Switcher inside Drawer */}
          {!collapsed && mode === 'mobile' && allowedCountries.length > 0 && (
            <div className="mx-3 mt-3 p-2.5 rounded-xl bg-white border border-[#E4E0D6]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#6B6D61] mb-1.5 px-1">
                Country workspace
              </p>
              <div className="flex flex-wrap gap-1.5">
                {allowedCountries.map((entry) => {
                  const isSelected = entry.countryCode === activeCountryCode;
                  return (
                    <button
                      key={entry.countryCode}
                      type="button"
                      onClick={() => onSelectCountry?.(entry.countryCode)}
                      className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1 ${
                        isSelected
                          ? 'bg-[#800020] text-white'
                          : 'bg-[#FAF9F5] border border-[#E4E0D6] text-[#2D3025] hover:border-[#800020]'
                      }`}
                    >
                      <span>{getCountryFlagEmoji(entry.countryCode)}</span>
                      <span>{entry.countryCode}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Independently Vertically Scrollable Navigation Items */}
        <nav
          aria-label={mode === 'mobile' ? 'Studio mobile navigation' : 'Studio desktop navigation'}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2.5 py-3 space-y-1"
        >
          {visibleNavItems.map((item, idx) => {
            const isActive = activeTab === item.id;
            const prevGroup = idx > 0 ? visibleNavItems[idx - 1].group : undefined;
            const showGroupHeader = Boolean(item.group && item.group !== prevGroup);

            return (
              <React.Fragment key={item.id}>
                {showGroupHeader && (
                  collapsed ? (
                    idx > 0 && <div className="my-2 mx-2 border-t border-[#E4E0D6]" aria-hidden="true" />
                  ) : (
                    <div
                      className={`px-3 ${idx === 0 ? 'pt-0.5' : 'pt-3.5'} pb-1 text-[10px] font-semibold uppercase tracking-[0.11em] text-[#7B7D6F] select-none`}
                    >
                      {item.group}
                    </div>
                  )
                )}
                <button
                  type="button"
                  data-testid={`studio-nav-${item.id}`}
                  onClick={() => handleSelectSection(item.id)}
                  title={collapsed ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium tracking-tight transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#800020] text-white shadow-xs font-semibold'
                      : item.id === 'add-country'
                        ? 'text-[#800020] hover:bg-[#800020]/10 font-semibold'
                        : 'text-[#2D3025] hover:bg-black/[0.04]'
                  } ${collapsed ? 'justify-center px-0' : ''}`}
                >
                  <div
                    className={`shrink-0 ${
                      isActive
                        ? 'text-white'
                        : item.id === 'add-country'
                          ? 'text-[#800020]'
                          : 'text-[#5D6B3C]'
                    }`}
                  >
                    {getIcon(item.id)}
                  </div>

                  {!collapsed && (
                    <div className="flex-1 flex items-center justify-between gap-2 min-w-0 text-left">
                      <span className="leading-snug truncate">{item.label}</span>
                      {item.badge && (
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-md font-semibold shrink-0 ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : item.id === 'add-country'
                                ? 'bg-[#800020]/10 text-[#800020]'
                                : 'bg-white border border-[#E4E0D6] text-[#5B5D51]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Footer / Sign Out */}
        <div
          className={`shrink-0 p-3 border-t border-[#E4E0D6] ${
            mode === 'mobile' ? 'pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]' : ''
          }`}
        >
          <button
            type="button"
            onClick={handleSignOut}
            className={`w-full min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-[#5B5D51] hover:text-[#800020] hover:bg-[#FBECEC]/70 text-sm font-medium transition-colors cursor-pointer ${
              collapsed ? 'justify-center px-0' : ''
            }`}
            title="Sign Out of Studio"
          >
            <LogOut size={16} className="shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </>
    );
  };

  return (
    <>
      {/* Mobile Overlay Drawer (< 768px) */}
      {isMobileDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#2D3025]/45 backdrop-blur-[1px] transition-opacity"
            onClick={onCloseMobileDrawer}
            aria-hidden="true"
          />
          <aside
            id="studio-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="IDEMO Studio Navigation"
            className="relative z-10 w-[min(86vw,300px)] max-w-full h-full max-h-dvh bg-[#F4F2EA] text-[#2D3025] flex flex-col justify-between border-r border-[#E4E0D6] shadow-2xl overflow-hidden pt-[env(safe-area-inset-top,0px)]"
          >
            {renderSidebarContent('mobile')}
          </aside>
        </div>
      )}

      {/* Desktop Collapsible Editorial Rail (>= 768px) */}
      <aside
        className={`hidden md:flex bg-[#F4F2EA] text-[#2D3025] flex-col justify-between border-r border-[#E4E0D6] transition-all duration-200 relative shrink-0 h-full min-h-0 overflow-hidden ${
          isCollapsed ? 'w-16' : 'w-[232px]'
        }`}
      >
        {renderSidebarContent('desktop')}
      </aside>
    </>
  );
}
