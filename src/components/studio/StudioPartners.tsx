import React, { useState, useMemo, useEffect } from 'react';
import { 
  Users, 
  QrCode, 
  CheckCircle2, 
  ShieldCheck, 
  Plus, 
  ExternalLink, 
  Building2, 
  MapPin, 
  Search, 
  Filter, 
  Edit, 
  Phone, 
  Mail, 
  Globe, 
  AlertTriangle,
  Award,
  Compass,
  Link as LinkIcon,
  Check,
  FileCheck,
  MessageSquare,
  Send,
  Activity,
  Sparkles,
  PauseCircle,
  PlayCircle,
  RefreshCw
} from 'lucide-react';
import { Partner } from '../../types';
import { PARTNERS as INITIAL_PARTNERS } from '../../data/partners';
import { PartnerEditorModal, PartnerLifecycleStage } from './PartnerEditorModal';
import { calculatePartnerReadiness } from './utils/scoring';
import { getAllPartners, getPartnerLifecycleState, fetchPublicApprovedPartnersDirectory } from '../../lib/partnerLifecycleService';
import { 
  fetchPartnerProfileReviewQueue, 
  adminReviewPartnerProfile,
  resolveDeterministicPartnerPriorityRanks,
  getPartnerCoveragePriorityRank
} from '../../lib/partnerService';
import { loadRecommendations } from '../../lib/recommendationsLoader';
import { safeStorage } from '../../lib/safeStorage';
import { StudioUserSession } from './types';
import { StudioPassportReviewView } from './StudioPassportReviewView';
import { StudioPartnerCarousel } from './StudioPartnerCarousel';
import { StudioInquiryMonitor } from './StudioInquiryMonitor';
import { CountryIsoCode, COUNTRY_BY_CODE } from '../../config/countries';
import { isRecordForCountry, isPartnerForCountry } from '../../lib/destinationIsolation';
import { countryCodeToId, type StudioCountryScopeResult } from '../../lib/studioCountryScopeService';
import {
  AdminPartnerPrivilege,
  AdminPartnerPrivilegePermissionRow,
  fetchAdminPartnerPrivileges,
  formatPrivilegeTimeRemaining,
  pausePartnerPrivilegeAdmin,
  resumePartnerPrivilegeAdmin,
  togglePartnerPrivilegePermissionAdmin,
} from '../../lib/partnerPrivilegesApi';
import { StudioPrivateEscapesPanel } from './StudioPrivateEscapesPanel';
import { savePartnerProfile } from '../../lib/partnerLifecycleService';

interface StudioPartnersProps {
  activeCountryCode?: CountryIsoCode;
  targetPartnerId?: string;
  session?: StudioUserSession;
  countryScope?: StudioCountryScopeResult;
  initialSubTab?: 'directory' | 'passport-review' | 'gateway-carousel' | 'inquiry-monitor' | 'private-openings' | 'private-escapes';
}

export function StudioPartners({ activeCountryCode = 'RS', targetPartnerId, session, countryScope, initialSubTab = 'directory' }: StudioPartnersProps) {
  const activeCountryId = countryCodeToId(activeCountryCode);
  const activeCountryMeta = COUNTRY_BY_CODE[activeCountryCode] || COUNTRY_BY_CODE.RS;
  const [partnerList, setPartnerList] = useState<Partner[]>(() => getAllPartners());
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('P-001');
  const [activeSubTab, setActiveSubTab] = useState<'directory' | 'passport-review' | 'gateway-carousel' | 'inquiry-monitor' | 'private-openings' | 'private-escapes'>(initialSubTab);
  const [monitorPartnerFilterId, setMonitorPartnerFilterId] = useState<string | undefined>(undefined);
  const [adminPrivileges, setAdminPrivileges] = useState<AdminPartnerPrivilege[]>([]);
  const [adminPrivPartners, setAdminPrivPartners] = useState<AdminPartnerPrivilegePermissionRow[]>([]);
  const [adminPrivLoading, setAdminPrivLoading] = useState<boolean>(false);
  const [adminPrivError, setAdminPrivError] = useState<string | null>(null);
  const [adminPrivBusyId, setAdminPrivBusyId] = useState<string | null>(null);
  const [adminPrivPartnerErrors, setAdminPrivPartnerErrors] = useState<Record<string, string>>({});
  const [messageText, setMessageText] = useState<string>('');
  const [requestChangesWithMsg, setRequestChangesWithMsg] = useState<boolean>(false);
  const [sendingMessage, setSendingMessage] = useState<boolean>(false);
  const [messageFeedback, setMessageFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedQr, setCopiedQr] = useState<boolean>(false);
  const [catalogRecs, setCatalogRecs] = useState<Array<{ id: string; title: string; category?: string; location?: string }>>([]);

  useEffect(() => {
    if (targetPartnerId) {
      setSelectedPartnerId(targetPartnerId);
    }
  }, [targetPartnerId]);

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // Load full authorized partner & candidate application pool for Studio Curators
  useEffect(() => {
    setPartnerList(getAllPartners());
    fetchPartnerProfileReviewQueue(undefined, 'approved')
      .then(() => setPartnerList(getAllPartners()))
      .catch(() => {});
    const handleUpdate = () => {
      setPartnerList(getAllPartners());
    };
    window.addEventListener("idemo_partners_updated", handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener("idemo_partners_updated", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  // Country-isolated recommendation catalog for partner linking
  useEffect(() => {
    let cancelled = false;
    loadRecommendations()
      .then((res) => {
        if (cancelled) return;
        const rows = (res?.data || []).filter((r) =>
          isRecordForCountry(activeCountryId, r as any, {
            isKnownCanonicalSerbiaRecord: activeCountryCode === 'RS',
            idCandidates: [r.id, (r as any).serviceAreaId],
            textCandidates: [r.location, r.title],
          })
        );
        setCatalogRecs(
          rows.map((r) => ({
            id: String(r.id),
            title: r.title,
            category: typeof r.category === 'string' ? r.category : (r.category as any)?.name || 'General',
            location: r.location || '',
          }))
        );
      })
      .catch(() => {
        if (!cancelled) setCatalogRecs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCountryCode, activeCountryId]);

  // Refresh partner list whenever user navigates back to directory tab or switches Studio country
  useEffect(() => {
    if (activeSubTab === 'directory') {
      setPartnerList(getAllPartners());
      fetchPartnerProfileReviewQueue(undefined, 'approved')
        .then(() => setPartnerList(getAllPartners()))
        .catch(() => {});
    }
  }, [activeSubTab, activeCountryCode]);

  const loadAdminPrivileges = React.useCallback(async () => {
    setAdminPrivLoading(true);
    setAdminPrivError(null);
    const res = await fetchAdminPartnerPrivileges(activeCountryCode);
    if (res.success) {
      setAdminPrivileges(res.privileges);
      setAdminPrivPartners(res.partners);
    } else {
      setAdminPrivError(res.error || 'Could not load Private Openings.');
    }
    setAdminPrivLoading(false);
  }, [activeCountryCode]);

  useEffect(() => {
    if (activeSubTab === 'private-openings') {
      void loadAdminPrivileges();
    }
  }, [activeSubTab, loadAdminPrivileges]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStageFilter, setSelectedStageFilter] = useState<string>('ALL');

  // Modal State
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null);

  // Country-scoped Partners (strictly isolated so Serbia partners never bleed into Montenegro/Croatia/Hungary)
  const countryScopedPartners = useMemo(() => {
    return partnerList.filter((p) =>
      isPartnerForCountry(activeCountryId, p, {
        isKnownCanonicalSerbiaRecord: activeCountryCode === 'RS' && INITIAL_PARTNERS.some((sp) => sp.id === p.id),
      })
    );
  }, [partnerList, activeCountryCode, activeCountryId]);

  // Filtered Partners
  const filteredPartners = useMemo(() => {
    return countryScopedPartners.filter(p => {
      const q = searchQuery.toLowerCase();
      const matchesSearch = 
        !searchQuery ||
        Boolean(p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
        Boolean(p.nameSr && p.nameSr.toLowerCase().includes(q)) ||
        Boolean(p.category && p.category.toLowerCase().includes(q)) ||
        Boolean(p.locationEn && p.locationEn.toLowerCase().includes(q)) ||
        Boolean(p.email && p.email.toLowerCase().includes(q));

      if (!matchesSearch) return false;

      const st = getPartnerLifecycleState(p);
      if (selectedStageFilter === 'ACTIVE') return st.isActive;
      if (selectedStageFilter === 'CANDIDATE') return st.isCandidate;
      if (selectedStageFilter === 'VERIFICATION') return st.stage === 'Verification';
      if (selectedStageFilter === 'APPROVED') return st.stage === 'Approved' || (st.isVerified && !st.isActive);
      if (selectedStageFilter === 'SUSPENDED') return st.isSuspended;
      if (selectedStageFilter === 'ARCHIVED') return st.isRetired;

      // 'ALL' filter shows all non-retired partners (or retired if searchQuery explicitly matches)
      if (selectedStageFilter === 'ALL') return searchQuery ? true : !st.isRetired;

      return true;
    });
  }, [countryScopedPartners, searchQuery, selectedStageFilter]);

  const activePartner = useMemo(() => {
    if (countryScopedPartners.length === 0) return undefined;
    return countryScopedPartners.find(p => p.id === selectedPartnerId) || countryScopedPartners[0];
  }, [countryScopedPartners, selectedPartnerId]);

  const handleCreateNew = () => {
    setEditingPartner(null);
    setIsEditorOpen(true);
  };

  const handleEditActive = () => {
    if (activePartner) {
      setEditingPartner(activePartner);
      setIsEditorOpen(true);
    }
  };

  const handleSavePartner = (savedPartner: Partner, stage: PartnerLifecycleStage) => {
    setPartnerList(getAllPartners());
    setSelectedPartnerId(savedPartner.id);
  };

  const getPartnerStageLabel = (p: Partner): { label: string; color: string } => {
    const st = getPartnerLifecycleState(p);
    if (st.isRetired) return { label: 'Archived', color: 'bg-gray-100 text-gray-600 border-gray-200' };
    if (st.isSuspended) return { label: 'Suspended', color: 'bg-red-100 text-red-700 border-red-200' };
    if (st.stage === 'Approved' || (st.isVerified && !st.isActive)) return { label: 'Approved', color: 'bg-blue-50 text-blue-700 border-blue-200' };
    if (st.isActive) return { label: 'Active Partner', color: 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]' };
    if (st.stage === 'Verification') return { label: 'Verification', color: 'bg-[#FFF8E1] text-[#F57F17] border-[#FFE082]' };
    return { label: 'Candidate', color: 'bg-purple-50 text-purple-700 border-purple-200' };
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#1E2E20] tracking-tight">
            {activeCountryMeta.brandTitle} — Partner Management Studio
          </h1>
          <p className="text-[#8C8A7D] text-xs sm:text-sm font-sans mt-0.5">
            Operational desk for {activeCountryMeta.name.en} experience provider onboarding, recommendation mapping, and inquiry routing.
          </p>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs self-start sm:self-auto">
          <button
            onClick={handleCreateNew}
            className="px-4 py-2.5 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-bold flex items-center gap-2 cursor-pointer transition-all shadow-xs active:scale-95"
          >
            <Plus size={15} className="text-[#C5A059]" />
            <span>Onboard New Partner</span>
          </button>

          <span className="px-3 py-2 rounded-xl bg-white border border-[#E5E3DB] font-bold text-[#1E2E20]">
            {activeCountryCode} Partners: {countryScopedPartners.length}
          </span>
        </div>
      </div>

      {/* Sub-Tab Navigation Bar */}
      <div className="flex items-center gap-2 border-b border-[#E5E3DB] pb-3 overflow-x-auto">
        <button
          onClick={() => setActiveSubTab('directory')}
          className={`px-4 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
            activeSubTab === 'directory'
              ? 'bg-[#23251E] text-white shadow-xs'
              : 'bg-white text-[#8C8A7D] hover:text-[#1E2E20] border border-[#E5E3DB]'
          }`}
        >
          <Users size={14} />
          <span>Partner Directory</span>
        </button>

        <button
          onClick={() => {
            setMonitorPartnerFilterId(undefined);
            setActiveSubTab('inquiry-monitor');
          }}
          className={`px-4 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
            activeSubTab === 'inquiry-monitor'
              ? 'bg-[#23251E] text-white shadow-xs'
              : 'bg-white text-[#8C8A7D] hover:text-[#1E2E20] border border-[#E5E3DB]'
          }`}
        >
          <Activity size={14} className={activeSubTab === 'inquiry-monitor' ? 'text-[#C5A059]' : ''} />
          <span>Inquiry Monitor</span>
        </button>

        <button
          onClick={() => setActiveSubTab('passport-review')}
          className={`px-4 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
            activeSubTab === 'passport-review'
              ? 'bg-[#23251E] text-white shadow-xs'
              : 'bg-white text-[#8C8A7D] hover:text-[#1E2E20] border border-[#E5E3DB]'
          }`}
        >
          <FileCheck size={14} className={activeSubTab === 'passport-review' ? 'text-[#C5A059]' : ''} />
          <span>Passport Review</span>
        </button>

        <button
          onClick={() => setActiveSubTab('gateway-carousel')}
          className={`px-4 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
            activeSubTab === 'gateway-carousel'
              ? 'bg-[#23251E] text-white shadow-xs'
              : 'bg-white text-[#8C8A7D] hover:text-[#1E2E20] border border-[#E5E3DB]'
          }`}
        >
          <Compass size={14} className={activeSubTab === 'gateway-carousel' ? 'text-[#C5A059]' : ''} />
          <span>Gateway Carousel</span>
        </button>

        <button
          data-testid="studio-tab-private-openings"
          onClick={() => setActiveSubTab('private-openings')}
          className={`px-4 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
            activeSubTab === 'private-openings'
              ? 'bg-[#800020] text-white shadow-xs'
              : 'bg-white text-[#8C8A7D] hover:text-[#1E2E20] border border-[#E5E3DB]'
          }`}
        >
          <Sparkles size={14} className={activeSubTab === 'private-openings' ? 'text-[#F5E6CA]' : ''} />
          <span>Private Openings</span>
        </button>

        <button
          data-testid="studio-tab-private-escapes"
          onClick={() => setActiveSubTab('private-escapes')}
          className={`px-4 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
            activeSubTab === 'private-escapes'
              ? 'bg-[#800020] text-white shadow-xs'
              : 'bg-white text-[#8C8A7D] hover:text-[#1E2E20] border border-[#E5E3DB]'
          }`}
        >
          <Building2 size={14} className={activeSubTab === 'private-escapes' ? 'text-[#F5E6CA]' : ''} />
          <span>Private Escapes</span>
        </button>
      </div>

      {activeSubTab === 'private-escapes' ? (
        <StudioPrivateEscapesPanel
          activeCountryCode={activeCountryCode}
          countryName={activeCountryMeta.name.en}
          language="en"
          countryScopedPartners={countryScopedPartners}
          onPartnerEligibilityUpdated={(partnerId, allowed) => {
            const match = partnerList.find((p) => p.id === partnerId);
            if (match) {
              savePartnerProfile({ ...match, canPublishPrivateEscapes: allowed });
              setPartnerList(getAllPartners());
            }
          }}
        />
      ) : activeSubTab === 'private-openings' ? (
        <div className="space-y-6" data-testid="studio-private-openings-panel">
          <div className="bg-white border border-[#E5E3DB] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-lg font-bold text-[#1E2E20]">
                {activeCountryMeta.name.en} ({activeCountryCode}) — Private Openings Governance
              </h2>
              <p className="text-xs text-[#6B6A60] mt-0.5">
                Grant trusted partners instant-publish access (max 2 active openings, max 7 days) or pause any live offer immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadAdminPrivileges()}
              disabled={adminPrivLoading}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#E5E3DB] bg-[#FAF9F5] hover:bg-[#EFECE3] font-mono text-xs font-bold text-[#1E2E20] flex items-center gap-2 self-start sm:self-auto cursor-pointer"
            >
              <RefreshCw size={13} className={adminPrivLoading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>

          {adminPrivError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900">
              {adminPrivError}
            </div>
          )}

          {/* Live & Historical Openings with Kill Switch */}
          <div className="bg-white border border-[#E5E3DB] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E3DB] pb-3">
              <h3 className="font-serif text-base font-bold text-[#1E2E20]">
                Live & Recent Private Openings ({adminPrivileges.length})
              </h3>
            </div>

            {adminPrivileges.length === 0 ? (
              <p className="text-xs text-[#6B6A60] py-4">
                No Private Openings have been published in {activeCountryMeta.name.en} ({activeCountryCode}) yet.
              </p>
            ) : (
              <div className="space-y-3">
                {adminPrivileges.map((priv) => {
                  const busy = adminPrivBusyId === priv.id;
                  return (
                    <div
                      key={priv.id}
                      className="p-4 rounded-xl border border-[#E5E3DB] bg-[#FAF9F5] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="text-[11px] font-mono text-[#6B6A60]">
                          {priv.country_code} · {priv.partner_name} ({priv.partner_public_code || 'Partner'}) ·{' '}
                          <span className={priv.status === 'active' ? 'text-[#2E7D32] font-bold' : 'text-[#800020] font-bold'}>
                            {priv.status.toUpperCase().replace('_', ' ')}
                          </span>{' '}
                          · {priv.spots_remaining}/{priv.spots_total} spots · {formatPrivilegeTimeRemaining(priv.expires_at)}
                        </div>
                        <div className="font-serif text-sm font-bold text-[#1E2E20]">{priv.headline}</div>
                        <div className="text-xs text-[#5A5950]">
                          {priv.venue_name} · {priv.locality}
                          {priv.indicative_rate ? ` · ${priv.indicative_rate}` : ''}
                        </div>
                        <p className="text-xs text-[#43453C] leading-relaxed">{priv.summary}</p>
                        {priv.admin_pause_reason && (
                          <p className="text-[11px] text-[#800020]">Pause reason: {priv.admin_pause_reason}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {priv.status === 'active' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setAdminPrivBusyId(priv.id);
                              const res = await pausePartnerPrivilegeAdmin(priv.id, 'Paused by Studio Admin kill switch');
                              setAdminPrivBusyId(null);
                              if (!res.success) setAdminPrivError(res.error || 'Failed to pause opening.');
                              else await loadAdminPrivileges();
                            }}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#800020] hover:bg-[#66001A] disabled:opacity-50 text-white font-mono text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <PauseCircle size={14} />
                            <span>Pause Now</span>
                          </button>
                        )}
                        {priv.status === 'admin_paused' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setAdminPrivBusyId(priv.id);
                              const res = await resumePartnerPrivilegeAdmin(priv.id);
                              setAdminPrivBusyId(null);
                              if (!res.success) setAdminPrivError(res.error || 'Failed to resume opening.');
                              else await loadAdminPrivileges();
                            }}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#2E7D32] hover:bg-[#1B5E20] disabled:opacity-50 text-white font-mono text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <PlayCircle size={14} />
                            <span>Resume</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Trusted Partner Permissions Roster */}
          <div className="bg-white border border-[#E5E3DB] rounded-2xl p-5 space-y-4">
            <div className="border-b border-[#E5E3DB] pb-3">
              <h3 className="font-serif text-base font-bold text-[#1E2E20]">
                Trusted Partner Publishing Permissions ({adminPrivPartners.length})
              </h3>
              <p className="text-xs text-[#6B6A60] mt-0.5">
                Only Active partners in {activeCountryMeta.name.en} ({activeCountryCode}) can be enabled for instant publishing. Revoking hides their live offers immediately.
              </p>
            </div>

            {adminPrivPartners.length === 0 ? (
              <p className="text-xs text-[#6B6A60] py-2">
                No cloud partner records found for {activeCountryCode}.
              </p>
            ) : (
              <div className="divide-y divide-[#ECE9E0]">
                {adminPrivPartners.map((p) => {
                  const busy = adminPrivBusyId === p.id;
                  const isActivePartner = String(p.status || '').toLowerCase() === 'active';
                  const rowError = adminPrivPartnerErrors[p.id];
                  return (
                    <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="font-serif text-sm font-bold text-[#1E2E20] truncate">
                          {p.name}
                        </div>
                        <div className="text-[11px] font-mono text-[#6B6A60]">
                          {p.public_code || p.id.slice(0, 8)} · {p.country_code} · Status: {p.status} ·{' '}
                          {p.can_publish_privileges ? 'Trusted for Private Openings' : 'Standard partner'}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2.5 shrink-0">
                        {rowError && (
                          <span
                            role="alert"
                            className="max-w-[240px] text-[11px] font-mono font-medium text-[#800020] bg-[#FDF2F2] border border-[#F5C2C7] rounded-lg px-2.5 py-1 leading-snug"
                          >
                            {rowError}
                          </span>
                        )}
                        <div className="flex flex-col items-end gap-0.5">
                          <button
                            type="button"
                            title={
                              p.can_publish_privileges
                                ? 'Click to revoke Private Openings access'
                                : 'Grant Private Openings access'
                            }
                            disabled={busy || (!p.can_publish_privileges && !isActivePartner)}
                            onClick={async () => {
                              setAdminPrivBusyId(p.id);
                              setAdminPrivPartnerErrors((prev) => {
                                const next = { ...prev };
                                delete next[p.id];
                                return next;
                              });
                              const res = await togglePartnerPrivilegePermissionAdmin({
                                partnerId: p.id,
                                publicCode: p.public_code || undefined,
                                canPublishPrivileges: !p.can_publish_privileges,
                              });
                              setAdminPrivBusyId(null);
                              if (!res.success || typeof res.canPublishPrivileges !== 'boolean') {
                                const msg = res.error || 'Could not update permission.';
                                setAdminPrivPartnerErrors((prev) => ({ ...prev, [p.id]: msg }));
                              } else {
                                await loadAdminPrivileges();
                              }
                            }}
                            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl font-mono text-[11px] font-bold uppercase tracking-wide transition-colors cursor-pointer disabled:opacity-45 shrink-0 ${
                              p.can_publish_privileges
                                ? 'bg-[#2E7D32] hover:bg-[#1B5E20] text-white'
                                : 'bg-[#23251E] hover:bg-[#34372D] text-white'
                            }`}
                          >
                            {busy
                              ? 'SAVING…'
                              : p.can_publish_privileges
                                ? 'GRANTED ✓'
                                : 'GRANT ACCESS'}
                          </button>
                          {p.can_publish_privileges && !busy && (
                            <span className="text-[10px] font-mono text-[#6B6A60]">Click to revoke</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : activeSubTab === 'gateway-carousel' ? (
        <StudioPartnerCarousel activeCountryCode={activeCountryCode} session={session} countryScope={countryScope} />
      ) : activeSubTab === 'inquiry-monitor' ? (
        <StudioInquiryMonitor
          partners={countryScopedPartners}
          initialPartnerId={monitorPartnerFilterId}
          activeCountryCode={activeCountryCode}
        />
      ) : activeSubTab === 'passport-review' ? (
        <StudioPassportReviewView session={session} activeCountryCode={activeCountryCode} countryScope={countryScope} />
      ) : (
        <>
          {/* Filter Bar */}
      <div className="bg-white border border-[#E5E3DB] rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C8A7D]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search partners, guide names, locations..."
            className="w-full h-10 pl-9 pr-4 bg-[#FAF9F5] border border-[#E5E3DB] rounded-xl text-xs font-mono text-[#1E2E20] outline-none focus:border-[#23251E]"
          />
        </div>

        {/* Stage Filter */}
        <div className="flex items-center gap-1.5 font-mono text-xs w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          <Filter size={14} className="text-[#8C8A7D] mr-1 shrink-0" />
          {['ALL', 'ACTIVE', 'APPROVED', 'VERIFICATION', 'CANDIDATE', 'SUSPENDED'].map((st) => (
            <button
              key={st}
              onClick={() => setSelectedStageFilter(st)}
              className={`px-3 py-1.5 rounded-xl font-bold uppercase transition-all whitespace-nowrap cursor-pointer ${
                selectedStageFilter === st
                  ? 'bg-[#23251E] text-white'
                  : 'bg-[#FAF9F5] text-[#8C8A7D] hover:text-[#1E2E20] border border-[#E5E3DB]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Partner List */}
        <div className="space-y-3 max-h-[700px] overflow-y-auto pr-1">
          {filteredPartners.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-[#E5E3DB] text-xs font-mono text-[#8C8A7D]">
              No partners match current filter criteria.
            </div>
          ) : (
            filteredPartners.map(partner => {
              const isSelected = partner.id === activePartner?.id;
              const stage = getPartnerStageLabel(partner);

              const readiness = calculatePartnerReadiness(partner);

              return (
                <div
                  key={partner.id}
                  onClick={() => setSelectedPartnerId(partner.id)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-white border-[#23251E] shadow-sm ring-1 ring-[#23251E]/10'
                      : 'bg-[#FAF9F5] border-[#E5E3DB] hover:border-[#23251E]/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-serif font-bold text-[#1E2E20] text-sm truncate max-w-[180px]">
                      {partner.nameEn}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`text-[8.5px] font-mono px-1.5 py-0.5 rounded-md font-bold border ${
                        readiness.scorePercentage >= 90 ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]' :
                        readiness.scorePercentage >= 70 ? 'bg-[#FFF8E1] text-[#F57F17] border-[#FFE082]' :
                        'bg-[#FFEBEE] text-[#C62828] border-[#FFCDD2]'
                      }`}>
                        {readiness.scorePercentage}% Ready
                      </span>
                      <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full uppercase font-bold tracking-wider border ${stage.color}`}>
                        {stage.label}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 text-xs font-mono text-[#8C8A7D] flex items-center justify-between">
                    <span>{partner.category}</span>
                    <span className="text-[#1E2E20] font-bold truncate max-w-[120px]">
                      {partner.partnerType}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Partner Workspace Detail */}
        {activePartner && (
          <div className="lg:col-span-2 bg-white border border-[#E5E3DB] rounded-3xl p-6 shadow-xs space-y-6">
            {/* Top Bar */}
            <div className="flex items-center justify-between border-b border-[#E5E3DB] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#8C8A7D] font-bold">
                    Partner ID: {activePartner.id}
                  </span>
                  <span className={`text-[9.5px] font-mono px-2 py-0.5 rounded-full font-bold border ${getPartnerStageLabel(activePartner).color}`}>
                    {getPartnerStageLabel(activePartner).label}
                  </span>
                </div>
                <h2 className="font-serif text-xl font-bold text-[#1E2E20] mt-1">
                  {activePartner.nameEn}
                </h2>
                {activePartner.nameSr && (
                  <p className="text-xs font-sans text-[#8C8A7D] mt-0.5">
                    Serbian: {activePartner.nameSr}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMonitorPartnerFilterId(activePartner.id);
                    setActiveSubTab('inquiry-monitor');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#FAF9F5] hover:bg-[#F2F0E8] text-[#1E2E20] border border-[#E5E3DB] font-mono text-xs font-bold uppercase flex items-center gap-2 transition-all cursor-pointer"
                >
                  <Activity size={14} className="text-[#8A1F1F]" />
                  <span>View Inquiries</span>
                </button>

                <button
                  onClick={handleEditActive}
                  className="px-4 py-2 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-mono text-xs font-bold uppercase flex items-center gap-2 transition-all cursor-pointer shadow-xs active:scale-95"
                >
                  <Edit size={14} className="text-[#C5A059]" />
                  <span>Edit Partner Profile</span>
                </button>
              </div>
            </div>

            {/* Partner Readiness Indicator Card */}
            {(() => {
              const readiness = calculatePartnerReadiness(activePartner);
              return (
                <div className="p-4 bg-[#FAF9F5] border border-[#E5E3DB] rounded-2xl space-y-3 font-mono">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-[#8C8A7D] block">
                        Partner Operational Readiness Score
                      </span>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        <span className="font-serif text-2xl font-bold text-[#1E2E20]">
                          {readiness.scorePercentage}%
                        </span>
                        <span className="text-xs text-[#8C8A7D]">
                          ({readiness.completedItems.length} of {readiness.items.length} criteria satisfied)
                        </span>
                      </div>
                    </div>

                    <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase border ${
                      readiness.scorePercentage >= 90 ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]' :
                      readiness.scorePercentage >= 70 ? 'bg-[#FFF8E1] text-[#F57F17] border-[#FFE082]' :
                      'bg-[#FFEBEE] text-[#C62828] border-[#FFCDD2]'
                    }`}>
                      {readiness.scorePercentage >= 90 ? 'Activation Ready' : readiness.scorePercentage >= 70 ? 'Pending Profile' : 'Incomplete'}
                    </span>
                  </div>

                  <div className="w-full bg-[#E5E3DB] h-2 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-300 ${
                        readiness.scorePercentage >= 90 ? 'bg-[#2E7D32]' :
                        readiness.scorePercentage >= 70 ? 'bg-[#C5A059]' :
                        'bg-[#8A1F1F]'
                      }`}
                      style={{ width: `${readiness.scorePercentage}%` }}
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-[11px]">
                    <div className="flex items-center gap-1.5 text-[#2E7D32] font-bold">
                      <CheckCircle2 size={13} />
                      <span>{readiness.completedItems.length} Satisfied Criteria</span>
                    </div>

                    {readiness.missingItems.length > 0 && (
                      <div className="flex items-center gap-1.5 text-[#8A1F1F] font-bold">
                        <AlertTriangle size={13} />
                        <span>{readiness.missingItems.length} Missing Items ({readiness.missingItems[0]})</span>
                      </div>
                    )}

                    <span className={`px-2 py-0.5 rounded-md font-bold text-[9.5px] uppercase ${
                      readiness.isActivationEligible ? 'bg-[#E8F5E9] text-[#2E7D32]' : 'bg-[#FFF8E1] text-[#F57F17]'
                    }`}>
                      {readiness.isActivationEligible ? 'ROUTING ELIGIBLE' : 'NOT ROUTABLE YET'}
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Quick Metadata Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
              <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB]">
                <span className="text-[9.5px] uppercase font-bold text-[#8C8A7D] block">Category & Type</span>
                <span className="text-sm font-bold text-[#1E2E20] mt-1 block truncate">
                  {activePartner.category} ({activePartner.partnerType})
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB]">
                <span className="text-[9.5px] uppercase font-bold text-[#8C8A7D] block">Primary Email</span>
                <span className="text-xs font-bold text-[#1E2E20] mt-1 block truncate">
                  {activePartner.email || 'Not verified'}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB]">
                <span className="text-[9.5px] uppercase font-bold text-[#8C8A7D] block">Phone / WhatsApp</span>
                <span className="text-xs font-bold text-[#1E2E20] mt-1 block truncate">
                  {activePartner.phone || activePartner.whatsApp || 'Not verified'}
                </span>
              </div>
            </div>

            {/* Direct Message to Partner (In-App Portal + WhatsApp + Email) */}
            <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB] space-y-3 font-mono text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare size={16} className="text-[#8A1F1F]" />
                  <span className="text-xs uppercase font-bold text-[#1E2E20]">
                    Send Message to Partner ({activePartner.nameEn})
                  </span>
                </div>

                {/* Quick External Channels (WhatsApp / Email) */}
                <div className="flex items-center gap-2">
                  {(activePartner.phone || activePartner.whatsApp) && (
                    <a
                      href={`https://wa.me/${String(activePartner.whatsApp || activePartner.phone || '').replace(/[^0-9]/g, '')}${messageText.trim() ? `?text=${encodeURIComponent(messageText.trim())}` : ''}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-[#E8F5E9] hover:bg-[#C8E6C9] text-[#2E7D32] border border-[#C8E6C9] text-[10px] font-bold uppercase flex items-center gap-1.5 transition-all"
                    >
                      <Phone size={12} />
                      <span>WhatsApp</span>
                    </a>
                  )}
                  {activePartner.email && (
                    <a
                      href={`mailto:${activePartner.email}?subject=${encodeURIComponent(`IDEMO Studio — Message for ${activePartner.nameEn || activePartner.nameSr || activePartner.id || 'Partner'}`)}${messageText.trim() ? `&body=${encodeURIComponent(messageText.trim())}` : ''}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF9F5] text-[#1E2E20] border border-[#E5E3DB] text-[10px] font-bold uppercase flex items-center gap-1.5 transition-all"
                    >
                      <Mail size={12} />
                      <span>Email</span>
                    </a>
                  )}
                </div>
              </div>

              <textarea
                rows={2}
                value={messageText}
                onChange={(e) => {
                  setMessageText(e.target.value);
                  if (messageFeedback) setMessageFeedback(null);
                }}
                placeholder={`Write an in-app message or editorial note to ${activePartner.nameEn}...`}
                className="w-full p-3 rounded-xl bg-white border border-[#E5E3DB] text-xs font-sans text-[#1E2E20] outline-none focus:border-[#23251E]"
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-[11px] font-sans text-[#8C8A7D] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={requestChangesWithMsg}
                    onChange={(e) => setRequestChangesWithMsg(e.target.checked)}
                    className="rounded border-[#E5E3DB] text-[#8A1F1F] focus:ring-[#8A1F1F]"
                  />
                  <span>Also mark profile as "Changes Requested" (leave unchecked to keep current approval status)</span>
                </label>

                <button
                  type="button"
                  disabled={sendingMessage || !messageText.trim()}
                  onClick={async () => {
                    const trimmed = messageText.trim();
                    if (!trimmed) return;
                    setSendingMessage(true);
                    setMessageFeedback(null);
                    try {
                      const st = getPartnerLifecycleState(activePartner);
                      const keepApproved = !requestChangesWithMsg && (st.isVerified || st.isActive || st.stage === 'Approved');
                      const actionToUse = keepApproved ? 'approve' : 'request_changes';

                      // 1. Append to local Partner Portal Messages thread
                      try {
                        const rawMsgs = safeStorage.getItem('idemo_partner_portal_messages_v1');
                        const parsedMsgs = rawMsgs ? JSON.parse(rawMsgs) : {};
                        const existingThread = Array.isArray(parsedMsgs[activePartner.id]) ? parsedMsgs[activePartner.id] : [];
                        const newMsg = {
                          id: `msg-${Date.now()}`,
                          sender: 'IDEMO' as const,
                          text: trimmed,
                          timestamp: new Date().toISOString(),
                        };
                        parsedMsgs[activePartner.id] = [...existingThread, newMsg];
                        safeStorage.setItem('idemo_partner_portal_messages_v1', JSON.stringify(parsedMsgs));
                        window.dispatchEvent(new Event('idemo_partner_badge_change'));
                      } catch {}

                      // 2. Sync to Supabase partner_profile_content reviewer_note so Partner sees it on mobile/other devices
                      const res = await adminReviewPartnerProfile(
                        activePartner.id,
                        actionToUse,
                        trimmed,
                        (session as any)?.accessToken,
                        {
                          partner_name: activePartner.nameEn,
                          partner_code: activePartner.id,
                          partner_type: activePartner.partnerType,
                        }
                      );

                      if (res.success) {
                        setMessageText('');
                        setMessageFeedback({
                          type: 'success',
                          text: `Message sent to ${activePartner.nameEn}'s Partner Portal (Messages tab & Passport banner).`,
                        });
                      } else {
                        setMessageText('');
                        setMessageFeedback({
                          type: 'success',
                          text: `Message saved to ${activePartner.nameEn}'s Partner Portal locally.`,
                        });
                      }
                    } catch (err: any) {
                      setMessageFeedback({
                        type: 'error',
                        text: err?.message || 'Could not send message.',
                      });
                    } finally {
                      setSendingMessage(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-[#23251E] hover:bg-[#32352B] disabled:opacity-50 text-white font-mono text-xs font-bold uppercase flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0"
                >
                  <Send size={13} className="text-[#C5A059]" />
                  <span>{sendingMessage ? 'Sending...' : 'Send to Partner Portal'}</span>
                </button>
              </div>

              {messageFeedback && (
                <div className={`p-2.5 rounded-xl text-xs font-sans flex items-center gap-2 ${
                  messageFeedback.type === 'success'
                    ? 'bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]'
                    : 'bg-[#FFEBEE] text-[#C62828] border border-[#FFCDD2]'
                }`}>
                  <CheckCircle2 size={14} className="shrink-0" />
                  <span>{messageFeedback.text}</span>
                </div>
              )}
            </div>

            {/* Expertise Capabilities */}
            {activePartner.expertise && activePartner.expertise.length > 0 && (
              <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB] space-y-2 font-mono text-xs">
                <span className="text-[9.5px] uppercase font-bold text-[#8C8A7D] block">Key Capabilities & Expertise</span>
                <ul className="list-disc list-inside space-y-1 text-[#1E2E20] font-sans">
                  {activePartner.expertise.map((exp, idx) => (
                    <li key={idx} className="text-xs">{exp}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Mapped Recommendations */}
            <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB] space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Compass size={16} className="text-[#C5A059]" />
                  <span className="text-xs uppercase font-bold text-[#1E2E20]">
                    Mapped Recommendations ({activePartner.linkedRecommendations?.length || 0})
                  </span>
                </div>
              </div>

              {activePartner.linkedRecommendations && activePartner.linkedRecommendations.length > 0 ? (() => {
                const fallbackRanks = resolveDeterministicPartnerPriorityRanks(
                  activePartner.id,
                  activePartner.linkedRecommendations,
                  catalogRecs
                );
                return (
                  <div className="flex flex-wrap gap-2">
                    {activePartner.linkedRecommendations.map((recIdOrTitle, idx) => {
                      const matched = catalogRecs.find(
                        (r) => String(r.id) === String(recIdOrTitle) || r.title === recIdOrTitle
                      );
                      const displayLabel = matched ? `${matched.title} (#${matched.id})` : recIdOrTitle;
                      const rank =
                        getPartnerCoveragePriorityRank(String(recIdOrTitle), activePartner.id) ||
                        fallbackRanks[String(recIdOrTitle)];
                      return (
                        <span
                          key={idx}
                          className="px-3 py-1.5 bg-white border border-[#E5E3DB] rounded-xl text-xs font-sans text-[#1E2E20] font-medium inline-flex items-center gap-2"
                        >
                          <span>{displayLabel}</span>
                          {rank && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                                rank === 1
                                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                  : rank === 2
                                  ? 'bg-blue-100 text-blue-900 border border-blue-300'
                                  : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                              }`}
                            >
                              {rank === 1 ? '1st' : rank === 2 ? '2nd' : '3rd'}
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                );
              })() : (
                <p className="text-xs text-[#8C8A7D] italic">No recommendations mapped to this partner yet.</p>
              )}
            </div>

            {/* QR Code Attribution Box */}
            <div className="p-5 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <QrCode size={18} className="text-[#8A1F1F]" />
                  <h4 className="font-mono text-xs uppercase font-bold text-[#1E2E20]">
                    QR Code Attribution Tracker
                  </h4>
                </div>
                <span className="text-[10px] font-mono text-[#2E7D32] font-bold">
                  ACTIVE TRACKER
                </span>
              </div>

              <div className="flex items-center gap-3">
                {(() => {
                  const partnerSlug = String(activePartner.nameEn || activePartner.nameSr || activePartner.id || 'PARTNER')
                    .replace(/[^a-zA-Z0-9]/g, '_')
                    .toUpperCase();
                  const qrUrl = `https://idemo.travel/?src=QR_${partnerSlug}_${activePartner.id || 'PID'}`;
                  return (
                    <>
                      <input
                        type="text"
                        readOnly
                        value={qrUrl}
                        className="flex-1 h-10 px-3 bg-white border border-[#E5E3DB] rounded-xl text-xs font-mono text-[#1E2E20] select-all"
                      />
                      <button
                        onClick={() => {
                          navigator.clipboard?.writeText(qrUrl).catch(() => {});
                          setCopiedQr(true);
                          setTimeout(() => setCopiedQr(false), 2500);
                        }}
                        className="px-4 h-10 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-mono text-xs font-bold uppercase cursor-pointer"
                      >
                        {copiedQr ? 'Copied ✓' : 'Copy Link'}
                      </button>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Verification Details */}
            <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB] space-y-2 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[9.5px] uppercase font-bold text-[#8C8A7D]">Verification Record & Audit Notes</span>
                <span className="text-[10px] text-[#8C8A7D]">Last Verified: {activePartner.lastVerified || '2026-08-01'}</span>
              </div>
              <p className="text-xs text-[#1E2E20] font-sans">
                {activePartner.verificationDetails || 'Verified in official directory registry.'}
              </p>
            </div>
          </div>
        )}
      </div>
      </>
      )}

      {/* Modal */}
      <PartnerEditorModal
        isOpen={isEditorOpen}
        activeCountryCode={activeCountryCode}
        initialPartner={editingPartner}
        onClose={() => setIsEditorOpen(false)}
        onSave={handleSavePartner}
      />
    </div>
  );
}
