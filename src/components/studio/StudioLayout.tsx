import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { StudioSidebar } from './StudioSidebar';
import { StudioDashboard } from './StudioDashboard';
import type { OverviewNavigationTarget } from '../../lib/studioOperationalOverviewService';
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
import { StudioAddCountryWizard } from './StudioAddCountryWizard';
import { StudioTeamAccessSection } from './StudioTeamAccessSection';
import { StudioAdminGuideDrawer } from './StudioAdminGuideDrawer';
import { StudioDestinationPreview } from './StudioDestinationPreview';
import { StudioCountryPreviewRequest, StudioTab, StudioUserSession } from './types';
import { Recommendation } from '../../types';
import { CountryIsoCode, COUNTRY_BY_CODE, findCountryConfigStrict } from '../../config/countries';
import {
  StudioCountryAccessEntry,
  StudioCountryScopeResult,
  activatePendingCountryTeamInvitationsOnLogin,
  buildFallbackStudioCountryScope,
  fetchMyStudioCountryScope,
} from '../../lib/studioCountryScopeService';
import { getCountryFlagEmoji } from '../../lib/countryOnboardingSelfService';
import { loadRecommendations } from '../../lib/recommendationsLoader';
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabaseClient';
import { isIntelligencePhase1Enabled } from '../../lib/studioIntelligenceService';
import { safeStorage } from '../../lib/safeStorage';
import IdemoLogo from '../IdemoLogo';

const StudioIntelligence = React.lazy(() =>
  import('./StudioIntelligence').then((m) => ({ default: m.StudioIntelligence }))
);
import {
  Menu,
  Eye,
  HelpCircle,
  ChevronDown,
  LogOut,
  ArrowLeft,
  Plus,
} from 'lucide-react';

const STUDIO_ACTIVE_COUNTRY_STORAGE_KEY = 'idemo_studio_active_country_v1';

export type StudioDraftCatalogStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'empty_verified'
  | 'denied'
  | 'error';

export interface StudioDraftCatalogState {
  status: StudioDraftCatalogStatus;
  countryCode: CountryIsoCode;
  authorityContextKey: string;
  previewAuthorized: boolean;
  errorMessage: string | null;
}

export interface StudioDraftCatalogLoadOutcome {
  state: StudioDraftCatalogState;
  recs: Recommendation[];
}

export function buildStudioAuthorityContextKey(params: {
  session: Pick<StudioUserSession, 'email' | 'role'>;
  countryScope: StudioCountryScopeResult;
  activeCountryCode: CountryIsoCode;
  activeCountryAccess?: StudioCountryAccessEntry;
}): string {
  const email = String(params.session?.email || '').trim().toLowerCase();
  const uiRole = String(params.session?.role || '').trim();
  const cc = String(params.activeCountryCode || '').trim().toUpperCase();
  const access = params.activeCountryAccess;
  return [
    email,
    uiRole,
    params.countryScope.source,
    params.countryScope.authenticated ? 'auth1' : 'auth0',
    params.countryScope.isCreator ? 'cr1' : 'cr0',
    params.countryScope.isSuperAdmin ? 'sa1' : 'sa0',
    cc,
    access ? access.assignedRole : 'no_access',
    access?.isCountrySuperAdmin ? 'csa1' : 'csa0',
    access?.canManageCountryDrafts ? 'draft1' : 'draft0',
    access?.publicLaunchStatus || 'UNKNOWN',
    access?.isTestCountry ? 'test1' : 'test0',
  ].join('|');
}

/**
 * Queries the authoritative database RLS helper (`public.idemo_user_can_preview_country_editorial`)
 * directly so an RLS-filtered zero-row response is never misclassified as a genuinely empty catalogue.
 */
export async function verifyAuthoritativeCountryPreviewPermission(
  supabaseClient: any,
  countryCode: string
): Promise<{ status: 'authorized' | 'denied' | 'error'; errorMessage: string | null }> {
  const cc = String(countryCode || '').trim().toUpperCase();
  if (!cc || !/^[A-Z]{2,8}$/.test(cc)) {
    return {
      status: 'denied',
      errorMessage: 'Invalid or unregistered country code.',
    };
  }
  if (!supabaseClient || typeof supabaseClient.rpc !== 'function') {
    return {
      status: 'error',
      errorMessage: 'Database connection is required to verify editorial preview authority.',
    };
  }
  try {
    const { data, error } = await supabaseClient.rpc('idemo_user_can_preview_country_editorial', {
      p_country_code: cc,
    });
    if (error) {
      return {
        status: 'error',
        errorMessage: `Unable to verify editorial preview authority (${error.message || 'RPC error'}).`,
      };
    }
    if (data === true) {
      return { status: 'authorized', errorMessage: null };
    }
    return {
      status: 'denied',
      errorMessage: `Editorial preview authority for ${cc} is not active for your account.`,
    };
  } catch (err: any) {
    return {
      status: 'error',
      errorMessage: `Unable to verify editorial preview authority (${String(err?.message || err || 'unexpected error')}).`,
    };
  }
}

/**
 * Executes authoritative country-scoped draft loading for Studio.
 * Enforces:
 *   1. Authoritative scope resolution & dynamic country registration before querying.
 *   2. Explicit server-side editorial preview authority check before classifying 0 rows as empty.
 *   3. Stale-response rejection bound to request generation, country, and authority context.
 *   4. Strict per-row country equality filtering (zero cross-country leakage).
 */
export async function executeScopedStudioDraftLoad(params: {
  targetCountryCode: CountryIsoCode;
  authorityContextKey: string;
  countryScope: StudioCountryScopeResult;
  activeCountryAccess?: StudioCountryAccessEntry;
  isRequestCurrent: () => boolean;
  supabaseClientOverride?: any;
  loadRecommendationsFn?: typeof loadRecommendations;
}): Promise<StudioDraftCatalogLoadOutcome | null> {
  const targetCc = String(params.targetCountryCode || '').trim().toUpperCase() as CountryIsoCode;
  const ctxKey = params.authorityContextKey;

  if (!params.isRequestCurrent()) return null;

  // Wait until authoritative server scope has resolved & registered dynamic countries
  if (params.countryScope.source !== 'supabase') {
    return {
      state: {
        status: 'loading',
        countryCode: targetCc,
        authorityContextKey: ctxKey,
        previewAuthorized: false,
        errorMessage: null,
      },
      recs: [],
    };
  }

  // Explicitly deny when unauthenticated or active country is outside server-verified scope
  if (!params.countryScope.authenticated || !params.activeCountryAccess) {
    return {
      state: {
        status: 'denied',
        countryCode: targetCc,
        authorityContextKey: ctxKey,
        previewAuthorized: false,
        errorMessage: `Your account does not have active Studio access to ${targetCc}.`,
      },
      recs: [],
    };
  }

  // Fail closed if country config is still not dynamically registered
  const registeredCfg = findCountryConfigStrict(targetCc);
  if (!registeredCfg) {
    return {
      state: {
        status: 'error',
        countryCode: targetCc,
        authorityContextKey: ctxKey,
        previewAuthorized: false,
        errorMessage: `Country configuration for ${targetCc} is not registered yet.`,
      },
      recs: [],
    };
  }

  const supabaseClient =
    params.supabaseClientOverride !== undefined
      ? params.supabaseClientOverride
      : isSupabaseConfigured()
        ? getSupabaseClient()
        : null;

  // Step 1: Establish authoritative server-side editorial preview authority BEFORE querying rows
  const previewCheck = await verifyAuthoritativeCountryPreviewPermission(supabaseClient, targetCc);
  if (!params.isRequestCurrent()) return null;

  if (previewCheck.status === 'denied') {
    return {
      state: {
        status: 'denied',
        countryCode: targetCc,
        authorityContextKey: ctxKey,
        previewAuthorized: false,
        errorMessage: previewCheck.errorMessage,
      },
      recs: [],
    };
  }

  if (previewCheck.status === 'error') {
    return {
      state: {
        status: 'error',
        countryCode: targetCc,
        authorityContextKey: ctxKey,
        previewAuthorized: false,
        errorMessage: previewCheck.errorMessage,
      },
      recs: [],
    };
  }

  // Step 2: Retrieve scoped draft recommendations only after authoritative preview permission is confirmed
  const loader = params.loadRecommendationsFn || loadRecommendations;
  try {
    const res = await loader({
      includeDraftsForCountryCode: targetCc,
      supabaseClientOverride: params.supabaseClientOverride,
    });
    if (!params.isRequestCurrent()) return null;

    if (res.error || !res.isLive || !Array.isArray(res.data)) {
      return {
        state: {
          status: 'error',
          countryCode: targetCc,
          authorityContextKey: ctxKey,
          previewAuthorized: true,
          errorMessage: res.error || `Failed to load ${targetCc} editorial recommendations.`,
        },
        recs: [],
      };
    }

    const strictlyScoped = res.data.filter(
      (r) => String(r?.countryCode || '').trim().toUpperCase() === targetCc
    );

    return {
      state: {
        status: strictlyScoped.length === 0 ? 'empty_verified' : 'ready',
        countryCode: targetCc,
        authorityContextKey: ctxKey,
        previewAuthorized: true,
        errorMessage: null,
      },
      recs: strictlyScoped,
    };
  } catch (err: any) {
    if (!params.isRequestCurrent()) return null;
    return {
      state: {
        status: 'error',
        countryCode: targetCc,
        authorityContextKey: ctxKey,
        previewAuthorized: true,
        errorMessage: String(err?.message || err || `Failed to load ${targetCc} editorial recommendations.`),
      },
      recs: [],
    };
  }
}

interface StudioLayoutProps {
  session: StudioUserSession;
  onLogout: () => void;
  onReturnToApp?: () => void;
  initialTab?: StudioTab;
  customRecommendations?: Recommendation[];
  editorialStatuses?: Record<string, 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'>;
  onUpdateEditorialStatuses?: (statuses: Record<string, 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'>) => void;
  onPreviewInTravelerApp?: (recId: string) => void;
  onLaunchCountryPreview?: (req: StudioCountryPreviewRequest) => void;
}

function getInitials(name: string, email: string): string {
  const clean = (name || email || 'SA').trim();
  const parts = clean.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

export function StudioLayout({
  session,
  onLogout,
  onReturnToApp,
  initialTab = 'dashboard',
  customRecommendations = [],
  editorialStatuses = {},
  onUpdateEditorialStatuses,
  onPreviewInTravelerApp,
  onLaunchCountryPreview,
}: StudioLayoutProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>(initialTab);
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isAdminGuideOpen, setIsAdminGuideOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1024;
    }
    return true;
  });
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [targetRecId, setTargetRecId] = useState<string | undefined>();
  const [targetPartnerId, setTargetPartnerId] = useState<string | undefined>();
  const [partnersInitialSubTab, setPartnersInitialSubTab] = useState<
    'directory' | 'passport-review' | 'gateway-carousel' | 'inquiry-monitor' | 'private-openings' | 'private-escapes'
  >('directory');

  // Multi-country Studio scope bounded by IDEMO Group RBAC
  const [countryScope, setCountryScope] = useState<StudioCountryScopeResult>(() =>
    buildFallbackStudioCountryScope(session.role)
  );
  const [activeCountryCode, setActiveCountryCode] = useState<CountryIsoCode>(() => {
    try {
      const saved = safeStorage.getItem(STUDIO_ACTIVE_COUNTRY_STORAGE_KEY);
      if (saved && /^[A-Z]{2,8}$/.test(saved.trim().toUpperCase())) return saved.trim().toUpperCase();
    } catch {
      // ignore storage errors
    }
    return 'RS';
  });

  const isCreator = countryScope.source === 'supabase' && countryScope.isCreator === true;
  const isSuperAdmin = session.role === 'Super Admin' || Boolean(countryScope.isSuperAdmin);

  // Authoritative live Supabase recommendations
  const [liveSupabaseRecs, setLiveSupabaseRecs] = useState<Recommendation[]>([]);
  // Scoped Studio draft recommendations bound to (countryCode, authorityContextKey)
  const [activeCountryDraftCatalog, setActiveCountryDraftCatalog] = useState<{
    countryCode: CountryIsoCode;
    authorityContextKey: string;
    recs: Recommendation[];
  }>({
    countryCode: 'RS',
    authorityContextKey: '',
    recs: [],
  });
  const [draftReloadNonce, setDraftReloadNonce] = useState<number>(0);

  const scopeRequestSeqRef = useRef<number>(0);
  const draftRequestRef = useRef<{
    requestId: number;
    countryCode: CountryIsoCode;
    authorityContextKey: string;
  }>({
    requestId: 0,
    countryCode: activeCountryCode,
    authorityContextKey: '',
  });

  const refreshCountryScope = useCallback(async (preferredCode?: CountryIsoCode) => {
    const seq = ++scopeRequestSeqRef.current;
    const scope = await fetchMyStudioCountryScope(session.role);
    if (seq !== scopeRequestSeqRef.current) return;
    setCountryScope(scope);
    if (scope.allowedCountries.length > 0) {
      setActiveCountryCode((prev) => {
        if (preferredCode && scope.allowedCountries.some((c) => c.countryCode === preferredCode)) {
          return preferredCode;
        }
        const stillAllowed = scope.allowedCountries.some((c) => c.countryCode === prev);
        return stillAllowed ? prev : scope.allowedCountries[0].countryCode;
      });
    }
  }, [session.role, session.email]);

  const activeCountryAccess = countryScope.allowedCountries.find(
    (c) => c.countryCode === activeCountryCode
  );
  const activeCountryMeta = findCountryConfigStrict(activeCountryCode) || COUNTRY_BY_CODE[activeCountryCode];
  const activeCountryDisplayName =
    activeCountryAccess?.nameEn ||
    activeCountryMeta?.nativeName ||
    activeCountryMeta?.name?.en ||
    activeCountryCode;
  const activeLaunchStatus =
    activeCountryAccess?.publicLaunchStatus ||
    activeCountryMeta?.publicLaunchStatus ||
    'STUDIO_DRAFT';

  const isCountrySuperAdmin = Boolean(activeCountryAccess?.isCountrySuperAdmin === true);
  const canApproveMedia = Boolean(activeCountryAccess?.canApproveMedia === true);
  const canManageCountryTeam = Boolean(activeCountryAccess?.canManageCountryTeam === true);
  const canManageCountryDrafts = Boolean(activeCountryAccess?.canManageCountryDrafts === true);
  const canPublishLiveUpdates = Boolean(activeCountryAccess?.canPublishLiveUpdates === true);
  const canActivateCountry = Boolean(activeCountryAccess?.canActivateCountry === true);
  const canAdminActiveCountry = isCreator || isSuperAdmin || isCountrySuperAdmin;
  const canAccessIntelligence = Boolean(
    isIntelligencePhase1Enabled() &&
      countryScope.source === 'supabase' &&
      countryScope.authenticated === true &&
      (isCreator ||
        (isCountrySuperAdmin &&
          activeCountryCode !== 'ZZ' &&
          !activeCountryAccess?.isTestCountry))
  );
  const displayAuthorityLabel = isCreator
    ? 'Global Creator'
    : isCountrySuperAdmin
      ? 'Country Super Admin'
      : session.role;

  const isDraftCountryActive = Boolean(
    activeCountryCode !== 'RS' &&
      (activeLaunchStatus !== 'LIVE' || activeCountryAccess?.isTestCountry)
  );

  const authorityContextKey = useMemo(
    () =>
      buildStudioAuthorityContextKey({
        session,
        countryScope,
        activeCountryCode,
        activeCountryAccess,
      }),
    [session, countryScope, activeCountryCode, activeCountryAccess]
  );

  const [draftCatalogState, setDraftCatalogState] = useState<StudioDraftCatalogState>(() => ({
    status: isDraftCountryActive ? 'loading' : 'idle',
    countryCode: activeCountryCode,
    authorityContextKey: '',
    previewAuthorized: false,
    errorMessage: null,
  }));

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
      setDraftReloadNonce((n) => n + 1);
    };
    fetchLiveCatalog();
    window.addEventListener('idemo_recommendations_updated', fetchLiveCatalog);
    return () => {
      cancelled = true;
      window.removeEventListener('idemo_recommendations_updated', fetchLiveCatalog);
    };
  }, []);

  useEffect(() => {
    const requestId = draftRequestRef.current.requestId + 1;
    const normalizedCc = String(activeCountryCode || '').trim().toUpperCase() as CountryIsoCode;
    draftRequestRef.current = {
      requestId,
      countryCode: normalizedCc,
      authorityContextKey,
    };

    // Immediate catalogue invalidation on any country, identity, or authority context change
    setActiveCountryDraftCatalog({
      countryCode: normalizedCc,
      authorityContextKey,
      recs: [],
    });

    if (!isDraftCountryActive) {
      setDraftCatalogState({
        status: 'idle',
        countryCode: normalizedCc,
        authorityContextKey,
        previewAuthorized: false,
        errorMessage: null,
      });
      return;
    }

    setDraftCatalogState({
      status: 'loading',
      countryCode: normalizedCc,
      authorityContextKey,
      previewAuthorized: false,
      errorMessage: null,
    });

    let cancelled = false;
    const isRequestCurrent = () =>
      !cancelled &&
      draftRequestRef.current.requestId === requestId &&
      draftRequestRef.current.countryCode === normalizedCc &&
      draftRequestRef.current.authorityContextKey === authorityContextKey;

    void executeScopedStudioDraftLoad({
      targetCountryCode: normalizedCc,
      authorityContextKey,
      countryScope,
      activeCountryAccess,
      isRequestCurrent,
    }).then((outcome) => {
      if (!outcome || !isRequestCurrent()) return;
      setActiveCountryDraftCatalog({
        countryCode: normalizedCc,
        authorityContextKey,
        recs: outcome.recs,
      });
      setDraftCatalogState(outcome.state);
    });

    return () => {
      cancelled = true;
    };
  }, [
    activeCountryCode,
    isDraftCountryActive,
    authorityContextKey,
    countryScope,
    activeCountryAccess,
    draftReloadNonce,
  ]);

  const handleDraftCatalogLoaded = useCallback(
    (countryCode: CountryIsoCode, recs: Recommendation[]) => {
      const targetCc = String(countryCode || '').trim().toUpperCase() as CountryIsoCode;
      const activeCc = String(activeCountryCode || '').trim().toUpperCase();
      if (
        !targetCc ||
        targetCc !== activeCc ||
        countryScope.source !== 'supabase' ||
        !countryScope.authenticated ||
        !activeCountryAccess ||
        draftRequestRef.current.countryCode !== targetCc ||
        draftRequestRef.current.authorityContextKey !== authorityContextKey
      ) {
        return;
      }
      const strictlyScoped = Array.isArray(recs)
        ? recs.filter((r) => String(r?.countryCode || '').trim().toUpperCase() === targetCc)
        : [];
      setActiveCountryDraftCatalog({
        countryCode: targetCc,
        authorityContextKey,
        recs: strictlyScoped,
      });
      if (strictlyScoped.length > 0) {
        setDraftCatalogState({
          status: 'ready',
          countryCode: targetCc,
          authorityContextKey,
          previewAuthorized: true,
          errorMessage: null,
        });
      }
    },
    [activeCountryCode, countryScope, activeCountryAccess, authorityContextKey]
  );

  // Guard rendered draft recs against current country + authority context (prevents transitional flash)
  const activeCountryDraftRecs = useMemo<Recommendation[]>(() => {
    const activeCc = String(activeCountryCode || '').trim().toUpperCase();
    if (
      activeCountryDraftCatalog.countryCode !== activeCc ||
      activeCountryDraftCatalog.authorityContextKey !== authorityContextKey
    ) {
      return [];
    }
    return activeCountryDraftCatalog.recs;
  }, [activeCountryDraftCatalog, activeCountryCode, authorityContextKey]);

  const effectiveDraftCatalogState = useMemo<StudioDraftCatalogState>(() => {
    const activeCc = String(activeCountryCode || '').trim().toUpperCase() as CountryIsoCode;
    if (!isDraftCountryActive) {
      return {
        status: 'idle',
        countryCode: activeCc,
        authorityContextKey,
        previewAuthorized: false,
        errorMessage: null,
      };
    }
    if (
      draftCatalogState.countryCode !== activeCc ||
      draftCatalogState.authorityContextKey !== authorityContextKey
    ) {
      return {
        status: 'loading',
        countryCode: activeCc,
        authorityContextKey,
        previewAuthorized: false,
        errorMessage: null,
      };
    }
    return draftCatalogState;
  }, [draftCatalogState, activeCountryCode, authorityContextKey, isDraftCountryActive]);

  const mergedStudioRecommendations = useMemo<Recommendation[]>(() => {
    const map = new Map<string, Recommendation>();
    activeCountryDraftRecs.forEach((r) => {
      if (r && r.id) map.set(r.id, r);
    });
    customRecommendations.forEach((r) => {
      if (r && r.id && !map.has(r.id)) map.set(r.id, r);
    });
    liveSupabaseRecs.forEach((r) => {
      if (r && r.id && !map.has(r.id)) {
        map.set(r.id, r);
      }
    });
    return Array.from(map.values());
  }, [activeCountryDraftRecs, customRecommendations, liveSupabaseRecs]);

  useEffect(() => {
    let cancelled = false;
    // Immediately invalidate previous scope/catalogue whenever authenticated identity changes
    draftRequestRef.current.requestId += 1;
    setCountryScope(buildFallbackStudioCountryScope(session.role));
    setActiveCountryDraftCatalog({
      countryCode: activeCountryCode,
      authorityContextKey: '',
      recs: [],
    });
    void activatePendingCountryTeamInvitationsOnLogin()
      .catch(() => ({ activatedCountryCodes: [], errors: [] }))
      .finally(() => {
        if (!cancelled) {
          void refreshCountryScope();
        }
      });
    return () => {
      cancelled = true;
    };
  }, [refreshCountryScope, session.email, session.role]);

  const handleSelectCountry = (nextCode: CountryIsoCode) => {
    const allowed = countryScope.allowedCountries.some((c) => c.countryCode === nextCode);
    if (!allowed) return;
    // Immediately invalidate prior country's catalogue and pending request generation
    draftRequestRef.current.requestId += 1;
    setActiveCountryDraftCatalog({
      countryCode: nextCode,
      authorityContextKey: '',
      recs: [],
    });
    setDraftCatalogState({
      status: nextCode === 'RS' ? 'idle' : 'loading',
      countryCode: nextCode,
      authorityContextKey: '',
      previewAuthorized: false,
      errorMessage: null,
    });
    setActiveCountryCode(nextCode);
    setTargetRecId(undefined);
    setTargetPartnerId(undefined);
    if (nextCode !== 'RS' && activeTab === 'made-in-serbia') {
      setActiveTab('dashboard');
    }
    const nextAccess = countryScope.allowedCountries.find((c) => c.countryCode === nextCode);
    if (
      activeTab === 'intelligence' &&
      !isCreator &&
      (!nextAccess?.isCountrySuperAdmin || nextCode === 'ZZ' || nextAccess?.isTestCountry)
    ) {
      setActiveTab('dashboard');
    }
    try {
      safeStorage.setItem(STUDIO_ACTIVE_COUNTRY_STORAGE_KEY, nextCode);
    } catch {
      // ignore storage errors
    }
  };

  // Close mobile drawer when crossing to desktop breakpoint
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
    }
  }, []);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!isMobileDrawerOpen || typeof window === 'undefined') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileDrawerOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileDrawerOpen]);

  const prevTabRef = useRef<StudioTab | null>(null);
  const guideStateBeforeIntelligenceRef = useRef<boolean | null>(null);

  useEffect(() => {
    const prevTab = prevTabRef.current;
    if (prevTab === null) {
      if (activeTab === 'intelligence') {
        guideStateBeforeIntelligenceRef.current = isAdminGuideOpen;
        setIsAdminGuideOpen(false);
      }
      prevTabRef.current = activeTab;
      return;
    }
    if (prevTab !== activeTab) {
      if (activeTab === 'intelligence') {
        guideStateBeforeIntelligenceRef.current = isAdminGuideOpen;
        setIsAdminGuideOpen(false);
      } else if (prevTab === 'intelligence' && guideStateBeforeIntelligenceRef.current !== null) {
        setIsAdminGuideOpen(guideStateBeforeIntelligenceRef.current);
        guideStateBeforeIntelligenceRef.current = null;
      }
      prevTabRef.current = activeTab;
    }
  }, [activeTab, isAdminGuideOpen]);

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

  const handleNavigateOverviewTarget = (target: OverviewNavigationTarget) => {
    if (
      target.countryCode &&
      target.countryCode !== activeCountryCode &&
      countryScope.allowedCountries.some((c) => c.countryCode === target.countryCode)
    ) {
      handleSelectCountry(target.countryCode);
    }
    if (target.partnersSubTab) {
      setPartnersInitialSubTab(target.partnersSubTab);
    }
    handleNavigateTab(target.tab, target.itemId);
  };

  const guideContextKey = useMemo(() => {
    if (activeTab === 'add-country') return `add-country:${wizardStep}`;
    return activeTab;
  }, [activeTab, wizardStep]);

  const renderTabContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <StudioDashboard
            session={session}
            activeCountryCode={activeCountryCode}
            countryScope={countryScope}
            onNavigateTab={handleNavigateTab}
            onNavigateOverviewTarget={handleNavigateOverviewTarget}
            customRecommendations={mergedStudioRecommendations}
            editorialStatuses={editorialStatuses}
          />
        );
      case 'intelligence':
        if (!canAccessIntelligence) {
          return (
            <StudioDashboard
              session={session}
              activeCountryCode={activeCountryCode}
              countryScope={countryScope}
              onNavigateTab={handleNavigateTab}
              onNavigateOverviewTarget={handleNavigateOverviewTarget}
              customRecommendations={mergedStudioRecommendations}
              editorialStatuses={editorialStatuses}
            />
          );
        }
        return (
          <React.Suspense
            fallback={
              <div className="py-12 px-4 text-center text-sm text-[#6E7063]">
                Loading IDEMO Intelligence…
              </div>
            }
          >
            <StudioIntelligence
              countryScope={countryScope}
              activeCountryCode={activeCountryCode}
              activeCountryAccess={activeCountryAccess}
            />
          </React.Suspense>
        );
      case 'preview':
        return (
          <StudioDestinationPreview
            session={session}
            countryScope={countryScope}
            activeCountryCode={activeCountryCode}
            onSelectCountry={(code) => {
              handleSelectCountry(code);
              setActiveTab('recommendations');
            }}
            onLaunchCountryPreview={onLaunchCountryPreview}
          />
        );
      case 'add-country':
        return (
          <StudioAddCountryWizard
            isSuperAdmin={canAdminActiveCountry}
            isCreator={isCreator}
            activeCountryCode={activeCountryCode}
            canManageCountryDrafts={canManageCountryDrafts}
            canApproveMedia={canApproveMedia}
            canManageCountryTeam={canManageCountryTeam}
            countryScope={countryScope}
            approvingHumanLabel={session.email || session.name || displayAuthorityLabel}
            onStepChange={setWizardStep}
            onCountryCreatedOrUpdated={async (code) => {
              await refreshCountryScope(code);
            }}
            onDraftCatalogLoaded={handleDraftCatalogLoaded}
            onExitToWorkspace={() => setActiveTab('dashboard')}
            onFinishOpenCountry={async (code) => {
              draftRequestRef.current.requestId += 1;
              setActiveCountryDraftCatalog({
                countryCode: code,
                authorityContextKey: '',
                recs: [],
              });
              await refreshCountryScope(code);
              setActiveCountryCode(code);
              try {
                safeStorage.setItem(STUDIO_ACTIVE_COUNTRY_STORAGE_KEY, code);
              } catch {
                // ignore
              }
              setActiveTab('recommendations');
            }}
          />
        );
      case 'team-access':
        return (
          <StudioTeamAccessSection
            countryCode={activeCountryCode}
            countryName={activeCountryDisplayName}
            isSuperAdmin={isSuperAdmin}
            isCreator={isCreator}
            isCountrySuperAdmin={isCountrySuperAdmin}
            canManageCountryTeam={canManageCountryTeam}
            allowFranchiseDirectPublish={Boolean(activeCountryAccess?.allowFranchiseDirectPublish)}
            isTestCountry={Boolean(activeCountryAccess?.isTestCountry)}
            isDesignatedSuccessor={Boolean(countryScope.isDesignatedSuccessor)}
            onCreatorAuthorityChanged={() => void refreshCountryScope()}
            onBackToWorkspace={() => setActiveTab('dashboard')}
          />
        );
      case 'destinations':
        return (
          <StudioDestinations
            session={session}
            activeCountryCode={activeCountryCode}
            countryScope={countryScope}
            onSelectCountry={handleSelectCountry}
            onRefreshCountryScope={() => refreshCountryScope()}
            onDraftCatalogLoaded={handleDraftCatalogLoaded}
            onNavigateTab={handleNavigateTab}
            customRecommendations={mergedStudioRecommendations}
          />
        );
      case 'recommendations':
        return (
          <StudioRecommendations
            activeCountryCode={activeCountryCode}
            countryScope={countryScope}
            isSuperAdmin={isSuperAdmin}
            canApproveMedia={canApproveMedia}
            canManageCountryDrafts={canManageCountryDrafts}
            customRecommendations={mergedStudioRecommendations}
            draftCatalogState={effectiveDraftCatalogState}
            onRetryDraftCatalogLoad={() => setDraftReloadNonce((n) => n + 1)}
            editorialStatuses={editorialStatuses}
            onUpdateEditorialStatuses={onUpdateEditorialStatuses}
            targetRecId={targetRecId}
            onPreviewInTravelerApp={onPreviewInTravelerApp}
            onNavigateTab={handleNavigateTab}
            onDraftCatalogLoaded={handleDraftCatalogLoaded}
            onRefreshCountryScope={() => refreshCountryScope()}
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
            countryScope={countryScope}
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
              countryName={activeCountryDisplayName}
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
            isCreator={isCreator}
            isCountrySuperAdmin={isCountrySuperAdmin}
            canPublishLiveUpdates={canPublishLiveUpdates}
            canActivateCountry={canActivateCountry}
            onRefreshCountryScope={() => refreshCountryScope()}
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
            onRefreshCountryScope={() => refreshCountryScope()}
          />
        );
      default:
        return (
          <StudioDashboard
            session={session}
            activeCountryCode={activeCountryCode}
            countryScope={countryScope}
            onNavigateTab={handleNavigateTab}
            customRecommendations={mergedStudioRecommendations}
            editorialStatuses={editorialStatuses}
          />
        );
    }
  };

  return (
    <div className="h-dvh max-h-dvh w-full max-w-full overflow-hidden bg-[#FAF9F5] text-[#2D3025] flex flex-col font-sans">
      {/* Editorial Top Bar (Matches Approved Renders 01–03) */}
      <header className="bg-[#FAF9F5] text-[#2D3025] min-h-[64px] px-2.5 sm:px-6 pt-[env(safe-area-inset-top,0px)] flex items-center justify-between gap-2 sm:gap-3 border-b border-[#E4E0D6] shrink-0 z-30">
        <div className="flex items-center gap-1.5 sm:gap-3.5 min-w-0 flex-1">
          {/* Mobile Navigation Drawer Trigger (< 768px) */}
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen((prev) => !prev)}
            aria-label={isMobileDrawerOpen ? 'Close Studio navigation' : 'Open Studio navigation'}
            aria-expanded={isMobileDrawerOpen}
            aria-controls="studio-mobile-drawer"
            className="md:hidden min-w-[40px] min-h-[40px] w-10 h-10 rounded-xl bg-white border border-[#E4E0D6] hover:border-[#2D3025] text-[#2D3025] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Menu size={19} />
          </button>

          {/* Authentic IDEMO Triangular Logo | Studio Wordmark */}
          <button
            type="button"
            data-testid="studio-brand-home-btn"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2 sm:gap-3 cursor-pointer shrink-0 group py-1"
            aria-label="IDEMO Studio Home"
          >
            <IdemoLogo
              showBg={false}
              tight
              className="h-[19px] sm:h-[23px] w-auto shrink-0"
            />
            <span className="h-4 sm:h-5 w-px bg-[#CFCAC0]" aria-hidden="true" />
            <span className="font-serif text-[17px] sm:text-[23px] font-bold tracking-tight text-[#1F2119] leading-none group-hover:text-[#800020] transition-colors">
              Studio
            </span>
          </button>

          {/* Country Selector Pill + Status Chip */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <div className="relative flex items-center rounded-xl bg-[#FAF6EC] border border-[#E2DBC7] hover:border-[#C5B99A] transition-colors shrink-0">
              <span className="pl-2.5 sm:pl-3 pr-1 text-sm sm:text-base leading-none select-none shrink-0" aria-hidden="true">
                {getCountryFlagEmoji(activeCountryCode)}
              </span>
              {countryScope.allowedCountries.length > 1 ? (
                <>
                  {/* Compact mobile label (no ellipsis truncation on 390px) */}
                  <span className="sm:hidden min-h-[36px] pl-0.5 pr-6 py-1 text-xs font-semibold text-[#2D3025] inline-flex items-center whitespace-nowrap pointer-events-none">
                    {activeCountryCode}
                  </span>
                  <ChevronDown
                    size={13}
                    className="sm:hidden absolute right-2 text-[#5B5D51] pointer-events-none"
                    aria-hidden="true"
                  />
                  <select
                    aria-label="Active IDEMO Country Workspace"
                    data-testid="studio-header-country-select"
                    value={activeCountryCode}
                    onChange={(e) => {
                      if (e.target.value === '__ADD_COUNTRY__') {
                        setActiveTab('add-country');
                        return;
                      }
                      handleSelectCountry(e.target.value as CountryIsoCode);
                    }}
                    className="absolute inset-0 opacity-0 sm:static sm:opacity-100 min-h-[36px] sm:min-h-[38px] bg-transparent pl-1 pr-3 py-1 text-sm font-semibold text-[#2D3025] outline-none cursor-pointer sm:max-w-[170px]"
                  >
                    {countryScope.allowedCountries.map((c) => (
                      <option key={c.countryCode} value={c.countryCode} className="bg-white text-[#2D3025]">
                        {c.nameEn}
                      </option>
                    ))}
                    {isCreator && (
                      <option value="__ADD_COUNTRY__" className="bg-white text-[#800020] font-semibold">
                        + Add country...
                      </option>
                    )}
                  </select>
                </>
              ) : (
                <span className="min-h-[38px] px-2.5 py-1.5 text-sm font-semibold text-[#2D3025] flex items-center whitespace-nowrap">
                  <span className="sm:hidden">{activeCountryCode}</span>
                  <span className="hidden sm:inline truncate max-w-[160px]">{activeCountryDisplayName}</span>
                </span>
              )}
            </div>

            <span
              data-testid="studio-header-status-chip"
              className={`hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0 ${
                activeLaunchStatus === 'LIVE'
                  ? 'bg-[#EBF2E4] text-[#3B5728]'
                  : 'bg-[#EFE6C8] text-[#7A5A1A]'
              }`}
            >
              {activeLaunchStatus === 'LIVE' ? 'Live' : 'Draft'}
            </span>
          </div>
        </div>

        {/* Right Controls: Visitor preview + Sage Help Guide Button + Oxblood Role Avatar */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {onReturnToApp && (
            <button
              type="button"
              data-testid="studio-visitor-preview-btn"
              onClick={() => {
                setIsMobileDrawerOpen(false);
                if (
                  (activeCountryCode === 'ES' || activeCountryCode === 'GR' || activeCountryCode === 'TR' || activeCountryCode === 'IT') &&
                  activeTab !== 'preview'
                ) {
                  setActiveTab('preview');
                  return;
                }
                onReturnToApp();
              }}
              className="hidden sm:inline-flex min-h-[40px] px-2.5 lg:px-3.5 py-1.5 rounded-xl bg-white border border-[#2D3025]/55 hover:border-[#800020] hover:text-[#800020] text-[#2D3025] text-xs lg:text-sm font-medium items-center gap-1.5 lg:gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Eye size={16} className="text-[#800020]" />
              <span>
                {(activeCountryCode === 'ES' || activeCountryCode === 'GR' || activeCountryCode === 'TR' || activeCountryCode === 'IT') && activeTab !== 'preview'
                  ? `Preview ${activeCountryCode}`
                  : 'Visitor preview'}
              </span>
            </button>
          )}

          {/* Standardised Dark Sage Studio Handbook Help Button (#596B50 / #FAF9F5) */}
          <button
            type="button"
            data-testid="studio-admin-guide-toggle-btn"
            onClick={() => setIsAdminGuideOpen((prev) => !prev)}
            aria-expanded={isAdminGuideOpen}
            aria-label={isAdminGuideOpen ? 'Hide Studio Handbook' : 'Open Studio Handbook'}
            className={`min-h-[38px] min-w-[38px] sm:min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50] focus-visible:ring-offset-1 focus-visible:ring-offset-[#FAF9F5] ${
              isAdminGuideOpen
                ? 'bg-[#42503B] text-[#FAF9F5] shadow-xs ring-2 ring-[#596B50]/35'
                : 'bg-[#596B50] text-[#FAF9F5] hover:bg-[#4C5C44] active:bg-[#42503B] shadow-xs'
            }`}
          >
            <HelpCircle size={17} />
            <span className="hidden md:inline">Guide</span>
          </button>

          {/* Oxblood Super Admin Avatar Menu */}
          <div className="relative">
            <button
              type="button"
              data-testid="studio-account-menu-btn"
              onClick={() => setIsAccountMenuOpen((prev) => !prev)}
              className="min-h-[40px] pl-1 pr-2 py-1 rounded-full hover:bg-black/[0.04] inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-[#800020] text-white text-xs font-bold tracking-wide flex items-center justify-center shrink-0">
                {getInitials(session.name, session.email)}
              </span>
              <span className="hidden md:inline text-sm font-medium text-[#2D3025] max-w-[140px] truncate">
                {displayAuthorityLabel}
              </span>
              <ChevronDown size={15} className="hidden md:inline text-[#5B5D51]" />
            </button>

            {isAccountMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setIsAccountMenuOpen(false)}
                  aria-hidden="true"
                />
                <div className="absolute right-0 mt-2 w-60 bg-white border border-[#E4E0D6] rounded-2xl shadow-xl py-2 z-40 text-sm">
                  <div className="px-4 py-2.5 border-b border-[#ECE8DE]">
                    <p className="font-serif font-bold text-[#2D3025] truncate">{session.name}</p>
                    <p className="text-xs text-[#6B6D61] truncate">{session.email}</p>
                    <span className="inline-block mt-1.5 px-2 py-0.5 rounded-md bg-[#FAF6EC] text-[#800020] text-[11px] font-semibold">
                      {displayAuthorityLabel}
                    </span>
                  </div>

                  {isCreator && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsAccountMenuOpen(false);
                        setActiveTab('add-country');
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-[#FAF9F5] text-[#800020] font-semibold flex items-center gap-2 cursor-pointer"
                    >
                      <Plus size={15} />
                      <span>Add a new country</span>
                    </button>
                  )}

                  {onReturnToApp && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsAccountMenuOpen(false);
                        onReturnToApp();
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-[#FAF9F5] text-[#2D3025] flex items-center gap-2 cursor-pointer"
                    >
                      <ArrowLeft size={15} className="text-[#5D6B3C]" />
                      <span>Return to Visitor App</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-4 py-2.5 hover:bg-[#FBECEC] text-[#800020] flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut size={15} />
                    <span>Sign out</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Studio Body: Left Editorial Rail + Center Canvas + Right Context Admin Guide */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative w-full max-w-full">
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
          isSuperAdmin={canAdminActiveCountry}
          canAccessIntelligence={canAccessIntelligence}
        />

        <main
          className={`flex-1 min-w-0 w-full max-w-full bg-[#FAF9F5] px-4 py-5 sm:px-7 sm:py-6 lg:px-8 lg:py-7 pb-[max(2rem,env(safe-area-inset-bottom,0px))] overflow-x-hidden overscroll-y-contain ${
            isMobileDrawerOpen ? 'overflow-y-hidden md:overflow-y-auto' : 'overflow-y-auto'
          }`}
        >
          <div className="max-w-[1140px] mx-auto w-full min-w-0">
            {renderTabContent()}
          </div>
        </main>

        <StudioAdminGuideDrawer
          isOpen={isAdminGuideOpen}
          onClose={() => setIsAdminGuideOpen(false)}
          contextKey={guideContextKey}
          role={session.role}
          isCreator={isCreator}
          isSuperAdmin={isSuperAdmin}
          isCountrySuperAdmin={isCountrySuperAdmin}
          canPublishLiveUpdates={canPublishLiveUpdates}
          activeCountryCode={activeCountryCode}
        />
      </div>
    </div>
  );
}
