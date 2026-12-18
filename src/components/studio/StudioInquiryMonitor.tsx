import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Activity,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Search,
  Eye,
  Users,
  MapPin,
  Calendar,
  Filter
} from 'lucide-react';
import { Partner } from '../../types';
import {
  AdminInquiryDispatchItem,
  AdminInquiryMonitorStatusFilter,
  fetchAdminInquiryDispatchMonitor,
  parseStructuredInquiryNotes,
} from '../../lib/partnerService';
import { getSupabaseClient } from '../../lib/supabaseClient';
import { CountryIsoCode } from '../../config/countries';
import { countryCodeToId } from '../../lib/studioCountryScopeService';
import { isInquiryForCountry } from '../../lib/destinationIsolation';
import {
  fetchStudioPersonalRequests,
  moderateStudioPersonalRequest,
  toggleStudioPersonalRequestsCountry,
} from '../../lib/personalRequestsApi';

interface StudioInquiryMonitorProps {
  partners: Partner[];
  initialPartnerId?: string;
  activeCountryCode?: CountryIsoCode;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STATUS_TABS: Array<{ id: AdminInquiryMonitorStatusFilter; label: string }> = [
  { id: 'all', label: 'All Dispatches' },
  { id: 'offered', label: 'New / Waiting' },
  { id: 'active', label: 'Active Pipeline' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'needs_assistance', label: 'Concierge Fallback' },
  { id: 'closed', label: 'Declined / Expired' },
];

export function StudioInquiryMonitor({ partners, initialPartnerId, activeCountryCode = 'RS' }: StudioInquiryMonitorProps) {
  const activeCountryId = countryCodeToId(activeCountryCode);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>(
    initialPartnerId && UUID_REGEX.test(initialPartnerId) ? initialPartnerId : 'ALL'
  );
  const [statusFilter, setStatusFilter] = useState<AdminInquiryMonitorStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [items, setItems] = useState<AdminInquiryDispatchItem[]>([]);
  const [summary, setSummary] = useState<{ waiting: number; responded_or_confirmed: number; needs_assistance: number }>({
    waiting: 0,
    responded_or_confirmed: 0,
    needs_assistance: 0,
  });
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);

  // Personal Requests & Whiteboard Studio Controls (per active country, disabled by default)
  const [prEnabledCountries, setPrEnabledCountries] = useState<string[]>([]);
  const [prRequests, setPrRequests] = useState<any[]>([]);
  const [prLoading, setPrLoading] = useState<boolean>(false);
  const [prBusy, setPrBusy] = useState<boolean>(false);

  const loadPersonalRequestsAdmin = useCallback(async () => {
    setPrLoading(true);
    try {
      const supabase = getSupabaseClient();
      const token = (await supabase?.auth.getSession())?.data.session?.access_token;
      if (!token) return;
      const res = await fetchStudioPersonalRequests(token, activeCountryCode);
      if (res?.success) {
        setPrEnabledCountries(Array.isArray(res.enabled_countries) ? res.enabled_countries : []);
        setPrRequests(Array.isArray(res.requests) ? res.requests : []);
      }
    } finally {
      setPrLoading(false);
    }
  }, [activeCountryCode]);

  useEffect(() => {
    loadPersonalRequestsAdmin();
  }, [loadPersonalRequestsAdmin]);

  const isPrCountryActive = prEnabledCountries.includes(activeCountryCode.toUpperCase());

  const handleTogglePersonalRequests = async () => {
    setPrBusy(true);
    try {
      const supabase = getSupabaseClient();
      const token = (await supabase?.auth.getSession())?.data.session?.access_token;
      if (!token) return;
      const res = await toggleStudioPersonalRequestsCountry(token, activeCountryCode, !isPrCountryActive);
      if (res?.success && Array.isArray(res.enabled_countries)) {
        setPrEnabledCountries(res.enabled_countries);
      }
    } finally {
      setPrBusy(false);
    }
  };

  const handleModeratePr = async (requestId: string, action: 'hide' | 'close') => {
    setPrBusy(true);
    try {
      const supabase = getSupabaseClient();
      const token = (await supabase?.auth.getSession())?.data.session?.access_token;
      if (!token) return;
      await moderateStudioPersonalRequest(token, requestId, action);
      await loadPersonalRequestsAdmin();
    } finally {
      setPrBusy(false);
    }
  };

  useEffect(() => {
    if (initialPartnerId && UUID_REGEX.test(initialPartnerId)) {
      setSelectedPartnerId(initialPartnerId);
    }
  }, [initialPartnerId]);

  const uuidPartners = useMemo(
    () => partners.filter((p) => p.id && UUID_REGEX.test(p.id)),
    [partners]
  );

  const loadMonitorData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const supabase = getSupabaseClient();
      const token = (await supabase?.auth.getSession())?.data.session?.access_token;
      const res = await fetchAdminInquiryDispatchMonitor({
        partnerId: selectedPartnerId !== 'ALL' ? selectedPartnerId : null,
        status: statusFilter,
        limit: 100,
        studioToken: token || null,
      });

      if (!res.success) {
        setErrorMsg(res.message || res.error || 'Could not load live inquiry dispatches from Supabase.');
        setItems([]);
      } else {
        const scopedItems = (res.items || []).filter((item) =>
          isInquiryForCountry(activeCountryId, {
            ...item,
            country_code: (item as any).country_code,
            recommendation_id: item.recommendation_id,
            recommendation_title: item.recommendation_title,
          })
        );
        setItems(scopedItems);
        setSummary({
          waiting: scopedItems.filter((i) => (i.match_status || '').toLowerCase() === 'offered').length,
          responded_or_confirmed: scopedItems.filter((i) => {
            const ms = (i.match_status || '').toLowerCase();
            const is = (i.inquiry_status || '').toLowerCase();
            return ms === 'responded' || ms === 'selected' || is === 'confirmed' || is === 'awaiting_visitor';
          }).length,
          needs_assistance: scopedItems.filter((i) => (i.inquiry_status || '').toLowerCase() === 'needs_assistance').length,
        });
        setLastRefreshedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unexpected error loading inquiry monitor.');
    } finally {
      setLoading(false);
    }
  }, [selectedPartnerId, statusFilter, activeCountryId]);

  useEffect(() => {
    setSelectedPartnerId(initialPartnerId && UUID_REGEX.test(initialPartnerId) ? initialPartnerId : 'ALL');
  }, [activeCountryId, initialPartnerId]);

  useEffect(() => {
    loadMonitorData();
  }, [loadMonitorData]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const parsed = parseStructuredInquiryNotes(item.visitor_notes || '');
      return (
        (item.public_reference_code || '').toLowerCase().includes(q) ||
        (item.recommendation_title || '').toLowerCase().includes(q) ||
        (item.partner_name || '').toLowerCase().includes(q) ||
        (item.partner_code || '').toLowerCase().includes(q) ||
        (parsed.parsedGuest || '').toLowerCase().includes(q) ||
        (parsed.cleanFreeQuery || '').toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery]);

  const getStatusBadge = (item: AdminInquiryDispatchItem) => {
    const mStatus = (item.match_status || '').toLowerCase();
    const iStatus = (item.inquiry_status || '').toLowerCase();
    const isExpiredByTime = item.expires_at ? new Date(item.expires_at).getTime() <= Date.now() : false;

    if (iStatus === 'confirmed' || iStatus === 'in_progress' || iStatus === 'completed' || mStatus === 'selected') {
      return {
        label: 'Confirmed',
        className: 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]',
      };
    }
    if (mStatus === 'responded' || iStatus === 'awaiting_visitor') {
      return {
        label: 'Partner Responded (Awaiting Visitor)',
        className: 'bg-blue-50 text-blue-700 border-blue-200',
      };
    }
    if ((mStatus === 'offered' || mStatus === 'viewed') && !isExpiredByTime) {
      return {
        label: mStatus === 'viewed' || item.viewed_at ? 'Offered • Viewed by Partner' : 'Offered • Unread by Partner',
        className: 'bg-[#FFF8E1] text-[#B7791F] border-[#FFE082]',
      };
    }
    if (iStatus === 'needs_assistance') {
      return {
        label: 'Concierge Fallback',
        className: 'bg-[#FFEBEE] text-[#C62828] border-[#FFCDD2]',
      };
    }
    if (mStatus === 'declined' || mStatus === 'expired' || isExpiredByTime) {
      return {
        label: mStatus === 'declined' ? 'Declined' : 'Expired / Cascaded',
        className: 'bg-gray-100 text-gray-600 border-gray-200',
      };
    }
    return {
      label: (item.match_status || item.inquiry_status || 'Unknown').toUpperCase(),
      className: 'bg-[#FAF9F5] text-[#1E2E20] border-[#E5E3DB]',
    };
  };

  const formatTimestamp = (iso?: string | null) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-5 font-sans">
      {/* Personal Requests & Whiteboard Activation + Simple Moderation */}
      <div
        data-testid="studio-personal-requests-panel"
        className="bg-white border border-[#E5E3DB] rounded-2xl p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono uppercase font-bold text-[#8C8A7D] block">
              Personal Requests & Partner Whiteboard ({activeCountryCode})
            </span>
            <p className="text-xs text-[#5C5E54] mt-0.5">
              Status:{' '}
              <strong className={isPrCountryActive ? 'text-emerald-700' : 'text-[#800020]'}>
                {isPrCountryActive ? 'ENABLED' : 'DISABLED (DEFAULT)'}
              </strong>
              {prEnabledCountries.length > 0 ? ` · Active: ${prEnabledCountries.join(', ')}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={prLoading}
              onClick={loadPersonalRequestsAdmin}
              className="px-3 py-1.5 rounded-xl border border-[#E5E3DB] bg-[#FAF9F5] text-xs font-semibold text-[#1E2E20] cursor-pointer"
            >
              Refresh
            </button>
            <button
              type="button"
              disabled={prBusy}
              onClick={handleTogglePersonalRequests}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                isPrCountryActive
                  ? 'bg-[#800020]/10 text-[#800020] border border-[#800020]/30'
                  : 'bg-[#1E2E20] text-white'
              }`}
            >
              {isPrCountryActive ? `Disable for ${activeCountryCode}` : `Enable for ${activeCountryCode}`}
            </button>
          </div>
        </div>

        {prRequests.length > 0 && (
          <div className="divide-y divide-[#EFECE4] border-t border-[#EFECE4] pt-2">
            {prRequests.slice(0, 10).map((r) => (
              <div key={r.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0 flex-1">
                  <span className="font-mono font-bold text-[#800020] mr-2">{r.public_reference_code}</span>
                  <span className="font-semibold text-[#1E2E20]">{r.destination_label}</span>
                  <span className="ml-2 font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-[#FAF9F5] border border-[#E5E3DB] text-[#5C5E54]">
                    {r.status} · {r.proposal_count}/{r.max_proposals}
                  </span>
                  <p className="text-[#5C5E54] truncate mt-0.5">{r.description}</p>
                </div>
                {(r.status === 'open' || r.status === 'proposals_full') && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={prBusy}
                      onClick={() => handleModeratePr(r.id, 'hide')}
                      className="px-2.5 py-1 rounded-lg border border-[#D8D3C8] bg-[#FAF9F5] text-[11px] font-semibold text-[#2D3025] cursor-pointer"
                    >
                      Hide
                    </button>
                    <button
                      type="button"
                      disabled={prBusy}
                      onClick={() => handleModeratePr(r.id, 'close')}
                      className="px-2.5 py-1 rounded-lg border border-[#800020]/30 bg-[#800020]/5 text-[11px] font-semibold text-[#800020] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-[#E5E3DB] rounded-2xl p-4 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase font-bold text-[#8C8A7D] block">
              Waiting on Partner
            </span>
            <span className="text-2xl font-serif font-bold text-[#B7791F] mt-0.5 block">
              {summary.waiting}
            </span>
          </div>
          <span className="p-2.5 rounded-xl bg-[#FFF8E1] text-[#B7791F]">
            <Clock size={18} />
          </span>
        </div>

        <div className="bg-white border border-[#E5E3DB] rounded-2xl p-4 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase font-bold text-[#8C8A7D] block">
              Responded / Confirmed
            </span>
            <span className="text-2xl font-serif font-bold text-[#2E7D32] mt-0.5 block">
              {summary.responded_or_confirmed}
            </span>
          </div>
          <span className="p-2.5 rounded-xl bg-[#E8F5E9] text-[#2E7D32]">
            <CheckCircle2 size={18} />
          </span>
        </div>

        <div className="bg-white border border-[#E5E3DB] rounded-2xl p-4 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase font-bold text-[#8C8A7D] block">
              Concierge Fallback
            </span>
            <span className="text-2xl font-serif font-bold text-[#8A1F1F] mt-0.5 block">
              {summary.needs_assistance}
            </span>
          </div>
          <span className="p-2.5 rounded-xl bg-[#FFEBEE] text-[#8A1F1F]">
            <AlertTriangle size={18} />
          </span>
        </div>
      </div>

      {/* Filter & Partner Selection Bar */}
      <div className="bg-white border border-[#E5E3DB] rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
            <div className="flex items-center gap-2 min-w-[230px]">
              <Users size={15} className="text-[#8C8A7D] shrink-0" />
              <select
                aria-label="Filter dispatches by partner"
                value={selectedPartnerId}
                onChange={(e) => setSelectedPartnerId(e.target.value)}
                className="w-full h-11 px-3 bg-[#FAF9F5] border border-[#E5E3DB] rounded-xl text-xs font-mono font-bold text-[#1E2E20] outline-none focus:border-[#23251E]"
              >
                <option value="ALL">All Partners (Live Dispatch Feed)</option>
                {uuidPartners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C8A7D]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search IDM reference, partner, experience, or traveler..."
                className="w-full h-11 pl-9 pr-4 bg-[#FAF9F5] border border-[#E5E3DB] rounded-xl text-xs font-mono text-[#1E2E20] outline-none focus:border-[#23251E]"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={loadMonitorData}
            disabled={loading}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-mono text-xs font-bold uppercase flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50 shrink-0"
          >
            <RefreshCw size={14} className={`text-[#C5A059] ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Refreshing...' : 'Refresh Live Feed'}</span>
          </button>
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 font-mono text-xs overflow-x-auto pb-1">
          <Filter size={13} className="text-[#8C8A7D] mr-1 shrink-0" />
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl font-bold uppercase transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#23251E] text-white'
                  : 'bg-[#FAF9F5] text-[#8C8A7D] hover:text-[#1E2E20] border border-[#E5E3DB]'
              }`}
            >
              {tab.label}
            </button>
          ))}
          {lastRefreshedAt && (
            <span className="ml-auto text-[10px] text-[#8C8A7D] whitespace-nowrap pl-2">
              Updated {lastRefreshedAt}
            </span>
          )}
        </div>
      </div>

      {/* Error State */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-[#FFEBEE] border border-[#FFCDD2] text-[#C62828] text-xs font-mono flex items-start gap-2.5">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block">Could not load live inquiry feed</span>
            <span>{errorMsg}</span>
          </div>
        </div>
      )}

      {/* Dispatches List */}
      <div className="space-y-3">
        {loading && items.length === 0 ? (
          <div className="bg-white border border-[#E5E3DB] rounded-2xl p-10 text-center text-xs font-mono text-[#8C8A7D]">
            Loading live inquiry dispatches from Supabase...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white border border-[#E5E3DB] rounded-2xl p-10 text-center space-y-2">
            <Activity size={24} className="mx-auto text-[#8C8A7D]/50" />
            <p className="text-sm font-serif font-bold text-[#1E2E20]">
              No matching visitor inquiries found
            </p>
            <p className="text-xs font-mono text-[#8C8A7D]">
              {selectedPartnerId !== 'ALL'
                ? 'This partner has no routed inquiries matching the current status filter.'
                : 'No visitor inquiries match the selected status or search filter.'}
            </p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const badge = getStatusBadge(item);
            const parsed = parseStructuredInquiryNotes(item.visitor_notes || '');
            return (
              <div
                key={`${item.inquiry_id}-${item.match_id || 'unmatched'}`}
                className="bg-white border border-[#E5E3DB] rounded-2xl p-5 shadow-xs space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E3DB]/70 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#23251E] text-[#C5A059] font-mono text-[11px] font-bold">
                      {item.public_reference_code || 'INQUIRY'}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase border ${badge.className}`}>
                      {badge.label}
                    </span>
                    {item.partner_name ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FAF9F5] border border-[#E5E3DB] font-mono text-[10px] font-bold text-[#1E2E20]">
                        Partner: {item.partner_name}{item.partner_code && item.partner_code !== item.partner_name ? ` (${item.partner_code})` : ''}
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FFEBEE] border border-[#FFCDD2] font-mono text-[10px] font-bold text-[#8A1F1F]">
                        No Active Partner Match
                      </span>
                    )}
                  </div>

                  <span className="font-mono text-[10.5px] text-[#8C8A7D]">
                    Dispatched: {formatTimestamp(item.offered_at || item.inquiry_created_at)}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <h4 className="font-serif font-bold text-base text-[#1E2E20]">
                      {item.recommendation_title}
                    </h4>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#8C8A7D]">
                      {item.service_area && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} />
                          {item.service_area}
                        </span>
                      )}
                      {(parsed.parsedStart || item.requested_start_at) && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={12} />
                          {parsed.parsedStart || formatTimestamp(item.requested_start_at)}
                        </span>
                      )}
                      {parsed.parsedGuest && (
                        <span>Guest: <strong className="text-[#1E2E20]">{parsed.parsedGuest}</strong></span>
                      )}
                      {parsed.parsedParty && (
                        <span>Party: <strong className="text-[#1E2E20]">{parsed.parsedParty}</strong></span>
                      )}
                      {(parsed.parsedLang || item.preferred_language) && (
                        <span>Lang: <strong className="text-[#1E2E20]">{parsed.parsedLang || item.preferred_language}</strong></span>
                      )}
                    </div>
                    <p className="text-xs text-[#1E2E20]/80 leading-relaxed pt-1">
                      {parsed.cleanFreeQuery}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#E5E3DB] font-mono text-[11px] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[#8C8A7D] uppercase text-[9.5px] font-bold">Partner Match Telemetry</span>
                      {item.viewed_at && (
                        <span className="inline-flex items-center gap-1 text-[#2E7D32] font-bold text-[10px]">
                          <Eye size={12} />
                          Viewed {formatTimestamp(item.viewed_at)}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div>
                        <span className="text-[9.5px] text-[#8C8A7D] block">Match State</span>
                        <span className="font-bold text-[#1E2E20] uppercase">{item.match_status || '—'}</span>
                      </div>
                      <div>
                        <span className="text-[9.5px] text-[#8C8A7D] block">SLA Expires</span>
                        <span className="font-bold text-[#1E2E20]">{formatTimestamp(item.expires_at)}</span>
                      </div>
                      <div>
                        <span className="text-[9.5px] text-[#8C8A7D] block">Inquiry Lifecycle</span>
                        <span className="font-bold text-[#1E2E20] uppercase">{item.inquiry_status}</span>
                      </div>
                      <div>
                        <span className="text-[9.5px] text-[#8C8A7D] block">Partner Response</span>
                        <span className="font-bold text-[#1E2E20] uppercase">
                          {item.partner_response_type
                            ? `${item.partner_response_type} (${formatTimestamp(item.partner_responded_at)})`
                            : 'Pending'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
