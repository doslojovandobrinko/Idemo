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
  Eye,
  X,
  BarChart3,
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
  canAccessIntelligence?: boolean;
}

export const NAV_ITEMS: StudioNavSection[] = [
  { id: 'dashboard', label: 'Workspace', iconName: 'LayoutDashboard', group: 'Workspace' },
  { id: 'intelligence', label: 'Intelligence', iconName: 'BarChart3', group: 'Workspace' },
  { id: 'preview', label: 'ES · GR · TR · IT Preview', iconName: 'Eye', group: 'Workspace' },
  { id: 'add-country', label: 'Add country', iconName: 'Globe', group: 'Workspace' },
  { id: 'destinations', label: 'Destinations', iconName: 'MapPin', group: 'Curation' },
  { id: 'recommendations', label: 'Recommendations', iconName: 'Compass', group: 'Curation' },
  { id: 'made-in-serbia', label: 'Made in Serbia', iconName: 'Award', group: 'Curation' },
  { id: 'editorial-review', label: 'Editorial Review', iconName: 'FileCheck', group: 'Curation' },
  { id: 'team-access', label: 'Team & access', iconName: 'UserPlus', group: 'Team & Partners' },
  { id: 'partners', label: 'Partners', iconName: 'Users', group: 'Team & Partners' },
  { id: 'private-escapes', label: 'Private Escapes', iconName: 'Building2', group: 'Team & Partners' },
  { id: 'partner-coverage', label: 'Partner Coverage', iconName: 'ShieldCheck', group: 'Team & Partners' },
  { id: 'publications', label: 'Releases', iconName: 'PackageCheck', group: 'Publishing & System' },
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
  canAccessIntelligence = false,
}: StudioSidebarProps) {
  const activeCountryAccess = allowedCountries.find((c) => c.countryCode === activeCountryCode);
  const activeCountryMeta = findCountryConfigStrict(activeCountryCode) || COUNTRY_BY_CODE[activeCountryCode];

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.id === 'intelligence' && !canAccessIntelligence) {
      return false;
    }
    if (item.id === 'made-in-serbia' && activeCountryCode !== 'RS') {
      return false;
    }
    if (item.id === 'add-country' && !isSuperAdmin) {
      return false;
    }
    return true;
  });

  const getIcon = (id: StudioTab) => {
    switch (id) {
      case 'dashboard': return <LayoutDashboard size={17} />;
      case 'intelligence': return <BarChart3 size={17} />;
      case 'preview': return <Eye size={17} />;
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
              collapsed ? 'p-2.5 justify-center' : 'px-4 py-3.5 justify-between'
            }`}
          >
            {!collapsed && (
              <div className="min-w-0">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#6E7063] block">
                  Workspace
                </span>
                <span className="font-serif text-[15px] font-bold text-[#1F2119] truncate block mt-0.5">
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
                className="min-w-[38px] min-h-[38px] rounded-xl text-[#5B5D51] hover:text-[#1F2119] hover:bg-black/[0.04] transition-colors cursor-pointer flex items-center justify-center shrink-0"
              >
                {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
              </button>
            ) : (
              <button
                type="button"
                onClick={onCloseMobileDrawer}
                aria-label="Close navigation menu"
                title="Close Menu"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white border border-[#DFDBD0] text-[#1F2119] transition-colors cursor-pointer flex items-center justify-center shrink-0"
              >
                <X size={18} />
              </button>
            )}
          </div>

          {/* Mobile Country Switcher inside Drawer */}
          {!collapsed && mode === 'mobile' && allowedCountries.length > 0 && (
            <div className="mx-3 mt-3 p-3 rounded-xl bg-white border border-[#E4E0D6]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.11em] text-[#6E7063] mb-2 px-0.5">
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
                      className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-[#800020] text-white'
                          : 'bg-[#FAF9F5] border border-[#E4E0D6] text-[#2D3025] hover:border-[#800020]'
                      }`}
                    >
                      <span>{getCountryFlagEmoji(entry.countryCode)}</span>
                      <span>{entry.nameEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Clean, Uncluttered, Badge-Free Navigation Items */}
        <nav
          aria-label={mode === 'mobile' ? 'Studio mobile navigation' : 'Studio desktop navigation'}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-3.5 space-y-0.5"
        >
          {visibleNavItems.map((item, idx) => {
            const isActive = activeTab === item.id;
            const prevGroup = idx > 0 ? visibleNavItems[idx - 1].group : undefined;
            const showGroupHeader = Boolean(item.group && item.group !== prevGroup);

            return (
              <React.Fragment key={item.id}>
                {showGroupHeader && (
                  collapsed ? (
                    idx > 0 && <div className="my-2.5 mx-2 border-t border-[#E4E0D6]" aria-hidden="true" />
                  ) : (
                    <div
                      className={`px-3 ${idx === 0 ? 'pt-0.5' : 'pt-4'} pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#75776A] select-none`}
                    >
                      {item.group === 'Publishing & System' ? 'Publishing' : item.group}
                    </div>
                  )
                )}
                <button
                  type="button"
                  data-testid={`studio-nav-${item.id}`}
                  onClick={() => handleSelectSection(item.id)}
                  title={collapsed ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full min-h-[42px] flex items-center gap-3 px-3 py-2 rounded-xl text-[14px] tracking-[-0.005em] transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#800020] text-white shadow-xs font-semibold'
                      : item.id === 'add-country'
                        ? 'text-[#800020] hover:bg-[#800020]/[0.08] font-semibold'
                        : 'text-[#2D3025] hover:bg-black/[0.04] font-medium'
                  } ${collapsed ? 'justify-center px-0' : ''}`}
                >
                  <span
                    className={`shrink-0 ${
                      isActive
                        ? 'text-white'
                        : item.id === 'add-country'
                          ? 'text-[#800020]'
                          : 'text-[#5D6B3C]'
                    }`}
                  >
                    {getIcon(item.id)}
                  </span>

                  {!collapsed && (
                    <span className="leading-snug whitespace-nowrap text-left">
                      {item.label}
                    </span>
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
            className={`w-full min-h-[42px] flex items-center gap-3 px-3 py-2 rounded-xl text-[#5B5D51] hover:text-[#800020] hover:bg-[#FBECEC]/70 text-sm font-medium transition-colors cursor-pointer ${
              collapsed ? 'justify-center px-0' : ''
            }`}
            title="Sign Out of Studio"
          >
            <LogOut size={16} className="shrink-0" />
            {!collapsed && <span className="whitespace-nowrap">Sign out</span>}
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
            className="relative z-10 w-[min(86vw,304px)] max-w-full h-full max-h-dvh bg-[#F4F2EA] text-[#2D3025] flex flex-col justify-between border-r border-[#E4E0D6] shadow-2xl overflow-hidden pt-[env(safe-area-inset-top,0px)]"
          >
            {renderSidebarContent('mobile')}
          </aside>
        </div>
      )}

      {/* Desktop Collapsible Editorial Rail (>= 768px) */}
      <aside
        className={`hidden md:flex bg-[#F4F2EA] text-[#2D3025] flex-col justify-between border-r border-[#E4E0D6] transition-all duration-200 relative shrink-0 h-full min-h-0 overflow-hidden ${
          isCollapsed ? 'w-[68px]' : 'w-[248px]'
        }`}
      >
        {renderSidebarContent('desktop')}
      </aside>
    </>
  );
}
