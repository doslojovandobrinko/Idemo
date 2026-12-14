/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  Minus,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  PartnerOwnedPrivilege,
  createPartnerPrivilege,
  fetchPartnerOwnedPrivileges,
  formatPrivilegeTimeRemaining,
  updatePartnerPrivilegeSpots,
  withdrawPartnerPrivilege,
} from '../lib/partnerPrivilegesApi';

interface PartnerPrivilegesSectionProps {
  isSr: boolean;
  countryCode: string;
  availableRecommendations?: Array<{ id: string; dbId?: string; title: string; location?: string }>;
}

const DURATION_OPTIONS = [
  { hours: 24, labelEn: '24 hours', labelSr: '24 sata' },
  { hours: 48, labelEn: '48 hours', labelSr: '48 sati' },
  { hours: 72, labelEn: '72 hours (3 days)', labelSr: '72 sata (3 dana)' },
  { hours: 120, labelEn: '5 days', labelSr: '5 dana' },
  { hours: 168, labelEn: '7 days (max)', labelSr: '7 dana (maks.)' },
];

export function PartnerPrivilegesSection({
  isSr,
  countryCode,
  availableRecommendations = [],
}: PartnerPrivilegesSectionProps) {
  const [loading, setLoading] = useState(true);
  const [canPublish, setCanPublish] = useState(false);
  const [partnerCountryCode, setPartnerCountryCode] = useState<string>(countryCode || 'RS');
  const [activeCount, setActiveCount] = useState(0);
  const [maxActive, setMaxActive] = useState(2);
  const [privileges, setPrivileges] = useState<PartnerOwnedPrivilege[]>([]);

  const [isExpanded, setIsExpanded] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // 30-second creation form state
  const [headline, setHeadline] = useState('');
  const [venueName, setVenueName] = useState('');
  const [locality, setLocality] = useState('');
  const [summary, setSummary] = useState('');
  const [indicativeRate, setIndicativeRate] = useState('');
  const [spotsTotal, setSpotsTotal] = useState(3);
  const [durationHours, setDurationHours] = useState(72);
  const [linkedRecId, setLinkedRecId] = useState('');

  const loadPrivileges = useCallback(async () => {
    setLoading(true);
    const res = await fetchPartnerOwnedPrivileges();
    if (res.success) {
      setCanPublish(res.canPublishPrivileges);
      if (res.partnerCountryCode) setPartnerCountryCode(res.partnerCountryCode);
      setActiveCount(res.activeCount);
      setMaxActive(res.maxActive);
      setPrivileges(res.privileges);
    } else {
      setCanPublish(false);
      setPrivileges([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadPrivileges();
  }, [loadPrivileges]);

  // Invisible when partner is not authorized and has no historical privileges
  if (loading || (!canPublish && privileges.length === 0)) {
    return null;
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    const res = await createPartnerPrivilege({
      headline: headline.trim(),
      venue_name: venueName.trim(),
      locality: locality.trim(),
      summary: summary.trim(),
      indicative_rate: indicativeRate.trim() || undefined,
      spots_total: spotsTotal,
      duration_hours: durationHours,
      recommendation_id: linkedRecId || null,
    });

    setSubmitting(false);
    if (!res.success) {
      setFeedback({ type: 'error', text: res.error || 'Could not publish Private Opening.' });
      return;
    }

    setHeadline('');
    setVenueName('');
    setLocality('');
    setSummary('');
    setIndicativeRate('');
    setSpotsTotal(3);
    setDurationHours(72);
    setLinkedRecId('');
    setShowCreateForm(false);
    setFeedback({
      type: 'success',
      text: isSr
        ? `Privatna ponuda je odmah objavljena za posetioce (${partnerCountryCode}).`
        : `Private Opening is now live for ${partnerCountryCode} visitors.`,
    });
    await loadPrivileges();
  };

  const handleAdjustSpots = async (priv: PartnerOwnedPrivilege, nextSpots: number) => {
    const clamped = Math.max(0, Math.min(50, nextSpots));
    setBusyId(priv.id);
    setFeedback(null);
    const res = await updatePartnerPrivilegeSpots(priv.id, clamped);
    setBusyId(null);
    if (!res.success) {
      setFeedback({ type: 'error', text: res.error || 'Failed to update spots.' });
      return;
    }
    await loadPrivileges();
  };

  const handleWithdraw = async (priv: PartnerOwnedPrivilege) => {
    setBusyId(priv.id);
    setFeedback(null);
    const res = await withdrawPartnerPrivilege(priv.id);
    setBusyId(null);
    if (!res.success) {
      setFeedback({ type: 'error', text: res.error || 'Failed to withdraw opening.' });
      return;
    }
    setFeedback({
      type: 'success',
      text: isSr ? 'Ponuda je povučena.' : 'Private Opening withdrawn.',
    });
    await loadPrivileges();
  };

  const livePrivileges = privileges.filter((p) => p.status === 'active');
  const pastPrivileges = privileges.filter((p) => p.status !== 'active');

  return (
    <section
      data-testid="partner-privileges-section"
      className="rounded-2xl border border-[#23251E]/18 bg-[#FAF9F5] overflow-hidden text-left"
    >
      {/* Calm collapsible header */}
      <div className="px-4 py-3.5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="flex-1 min-h-[44px] text-left flex items-center gap-3 cursor-pointer"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-[#800020] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <div className="font-serif text-[16px] font-bold text-[#1D1F19] leading-snug">
              {isSr ? 'Privatne ponude (Hitna mesta)' : 'Private Openings'}
            </div>
            <div className="text-[12px] font-sans text-[#5A5950] mt-0.5">
              {partnerCountryCode} · {activeCount} / {maxActive}{' '}
              {isSr ? 'aktivnih · trenutna objava' : 'live · instant publish enabled'}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {canPublish && activeCount < maxActive && (
            <button
              type="button"
              data-testid="partner-privileges-open-form"
              onClick={() => {
                setIsExpanded(true);
                setShowCreateForm((prev) => !prev);
                setFeedback(null);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#800020] hover:bg-[#66001A] text-white text-[12.5px] font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} />
              <span>{isSr ? 'Nova ponuda' : 'Publish'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-[#23251E]/15 bg-white text-[12px] font-medium text-[#23251E] hover:bg-[#F3EFE6] cursor-pointer"
          >
            {isExpanded ? (isSr ? 'Sakrij' : 'Hide') : (isSr ? 'Upravljaj' : 'Manage')}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="px-4 pb-4 pt-1 border-t border-[#23251E]/10 space-y-4">
          {feedback && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 size={15} className="shrink-0" />
              ) : (
                <AlertCircle size={15} className="shrink-0" />
              )}
              <span className="flex-1">{feedback.text}</span>
              <button type="button" onClick={() => setFeedback(null)} className="p-1 cursor-pointer">
                <X size={14} />
              </button>
            </div>
          )}

          {/* 30-second Publish Form */}
          {showCreateForm && canPublish && (
            <form
              onSubmit={handleCreate}
              data-testid="partner-privilege-create-form"
              className="p-4 rounded-xl bg-white border border-[#23251E]/15 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-[#E5E3DB] pb-2">
                <div>
                  <h4 className="font-serif text-[15px] font-bold text-[#1D1F19]">
                    {isSr ? 'Objavi ograničenu privatnu ponudu' : 'Publish Limited-Time Private Opening'}
                  </h4>
                  <p className="text-[11.5px] text-[#6B6A60]">
                    {isSr
                      ? `Vidljivo posetiocima u ${partnerCountryCode}. Automatski ističe po isteku roka ili kada se mesta popune.`
                      : `Published live for ${partnerCountryCode} visitors. Auto-expires when time or spots run out.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#6B6A60] hover:bg-[#FAF9F5] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5A5950] mb-1">
                    {isSr ? 'Naslov ponude *' : 'Headline *'}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={90}
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="3 Thermal Suites — Last-Minute Opening"
                    className="w-full h-11 px-3 rounded-xl bg-[#FAF9F5] border border-[#23251E]/20 text-[13.5px] text-[#1D1F19] outline-none focus:border-[#800020]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5A5950] mb-1">
                    {isSr ? 'Naziv objekta / saradnika *' : 'Venue / Associate Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={90}
                    value={venueName}
                    onChange={(e) => setVenueName(e.target.value)}
                    placeholder="Local Thermal Spa & Resort"
                    className="w-full h-11 px-3 rounded-xl bg-[#FAF9F5] border border-[#23251E]/20 text-[13.5px] text-[#1D1F19] outline-none focus:border-[#800020]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5A5950] mb-1">
                    {isSr ? 'Lokacija / regija *' : 'Locality / Region *'}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder="Lake Balaton Uplands"
                    className="w-full h-11 px-3 rounded-xl bg-[#FAF9F5] border border-[#23251E]/20 text-[13.5px] text-[#1D1F19] outline-none focus:border-[#800020]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5A5950] mb-1">
                    {isSr ? 'Ekskluzivna cena (opciono)' : 'Exclusive Rate (optional)'}
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={indicativeRate}
                    onChange={(e) => setIndicativeRate(e.target.value)}
                    placeholder="€165 / night (standard €290)"
                    className="w-full h-11 px-3 rounded-xl bg-[#FAF9F5] border border-[#23251E]/20 text-[13.5px] text-[#1D1F19] outline-none focus:border-[#800020]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5A5950] mb-1">
                  {isSr ? 'Opis i uslovi ponude (maks. 280 znakova) *' : 'What Is Included & Privilege Terms (max 280 chars) *'}
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  maxLength={280}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="3 lake-view suites available for the next 3 nights, including thermal bath access and breakfast. Direct confirmation through your IDEMO partner."
                  className="w-full p-3 rounded-xl bg-[#FAF9F5] border border-[#23251E]/20 text-[13.5px] text-[#1D1F19] outline-none focus:border-[#800020] leading-relaxed"
                />
                <div className="text-[11px] text-[#7A796E] text-right mt-0.5">{summary.length} / 280</div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5A5950] mb-1">
                    {isSr ? 'Broj slobodnih mesta / soba' : 'Spots / Rooms Available'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={spotsTotal}
                    onChange={(e) => setSpotsTotal(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                    className="w-full h-11 px-3 rounded-xl bg-[#FAF9F5] border border-[#23251E]/20 text-[13.5px] text-[#1D1F19] outline-none focus:border-[#800020]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5A5950] mb-1">
                    {isSr ? 'Važi narednih' : 'Valid Window'}
                  </label>
                  <select
                    value={durationHours}
                    onChange={(e) => setDurationHours(Number(e.target.value))}
                    className="w-full h-11 px-3 rounded-xl bg-[#FAF9F5] border border-[#23251E]/20 text-[13.5px] text-[#1D1F19] outline-none focus:border-[#800020]"
                  >
                    {DURATION_OPTIONS.map((opt) => (
                      <option key={opt.hours} value={opt.hours}>
                        {isSr ? opt.labelSr : opt.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5A5950] mb-1">
                    {isSr ? 'Poveži preporuku (opciono)' : 'Link Recommendation (optional)'}
                  </label>
                  <select
                    value={linkedRecId}
                    onChange={(e) => setLinkedRecId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-[#FAF9F5] border border-[#23251E]/20 text-[13px] text-[#1D1F19] outline-none focus:border-[#800020]"
                  >
                    <option value="">
                      {isSr ? 'Samostalni saradnik (bez preporuke)' : 'Standalone associate venue'}
                    </option>
                    {availableRecommendations.map((r) => (
                      <option key={r.dbId || r.id} value={r.dbId || r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#23251E]/20 text-[13px] font-medium text-[#23251E] hover:bg-[#FAF9F5] cursor-pointer"
                >
                  {isSr ? 'Otkaži' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#800020] hover:bg-[#66001A] disabled:opacity-50 text-white text-[13px] font-semibold cursor-pointer flex items-center gap-2"
                >
                  {submitting ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  <span>{isSr ? 'Objavi odmah' : 'Publish Live'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Live Privileges */}
          {livePrivileges.length === 0 && !showCreateForm ? (
            <div className="p-4 rounded-xl bg-white border border-[#23251E]/10 text-[13px] text-[#5A5950] leading-relaxed">
              {isSr
                ? 'Trenutno nemate aktivnih privatnih ponuda. Koristite dugme „Nova ponuda“ kada imate hitna ograničena mesta za putnike.'
                : 'No live Private Openings right now. Use Publish whenever you or a trusted local associate have limited last-minute availability.'}
            </div>
          ) : (
            <div className="space-y-3">
              {livePrivileges.map((priv) => {
                const isBusy = busyId === priv.id;
                return (
                  <div
                    key={priv.id}
                    data-testid={`partner-privilege-card-${priv.id}`}
                    className="p-4 rounded-xl bg-white border border-[#23251E]/15 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-medium text-[#800020] flex items-center gap-1.5">
                          <Clock size={12} />
                          <span>
                            Live · {formatPrivilegeTimeRemaining(priv.expires_at)} · {priv.country_code}
                          </span>
                        </div>
                        <h5 className="font-serif text-[16px] font-bold text-[#1D1F19] mt-0.5 leading-snug">
                          {priv.headline}
                        </h5>
                        <div className="text-[12.5px] text-[#5A5950] mt-0.5">
                          {priv.venue_name} · {priv.locality}
                          {priv.indicative_rate ? ` · ${priv.indicative_rate}` : ''}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-serif text-[20px] font-bold text-[#1D1F19] leading-none">
                          {priv.spots_remaining}
                          <span className="text-[12px] font-sans font-normal text-[#6B6A60]"> / {priv.spots_total}</span>
                        </div>
                        <div className="text-[11px] text-[#6B6A60] mt-0.5">
                          {isSr ? 'slobodno' : 'spots left'}
                        </div>
                      </div>
                    </div>

                    <p className="text-[13px] text-[#35372E] leading-relaxed">{priv.summary}</p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ECE9E0]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy || priv.spots_remaining <= 0}
                          onClick={() => handleAdjustSpots(priv, priv.spots_remaining - 1)}
                          aria-label="Decrease remaining spots"
                          className="min-w-[44px] min-h-[44px] rounded-xl border border-[#23251E]/20 bg-[#FAF9F5] hover:bg-[#EFECE3] disabled:opacity-40 flex items-center justify-center text-[#1D1F19] cursor-pointer"
                        >
                          <Minus size={15} />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy || priv.spots_remaining >= 50}
                          onClick={() => handleAdjustSpots(priv, priv.spots_remaining + 1)}
                          aria-label="Increase remaining spots"
                          className="min-w-[44px] min-h-[44px] rounded-xl border border-[#23251E]/20 bg-[#FAF9F5] hover:bg-[#EFECE3] disabled:opacity-40 flex items-center justify-center text-[#1D1F19] cursor-pointer"
                        >
                          <Plus size={15} />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAdjustSpots(priv, 0)}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#23251E]/20 bg-white hover:bg-[#FAF9F5] text-[12.5px] font-medium text-[#1D1F19] cursor-pointer"
                        >
                          {isSr ? 'Popunjeno' : 'Mark Filled'}
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleWithdraw(priv)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl text-[12.5px] font-medium text-[#800020] hover:bg-[#800020]/8 cursor-pointer"
                      >
                        {isSr ? 'Povuci ponudu' : 'Withdraw'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Recent Closed / Paused Openings */}
          {pastPrivileges.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#7A796E]">
                {isSr ? 'Prethodne / pauzirane ponude' : 'Recent Closed or Paused Openings'}
              </div>
              {pastPrivileges.slice(0, 5).map((priv) => (
                <div
                  key={priv.id}
                  className="px-3.5 py-2.5 rounded-xl bg-white/70 border border-[#E5E3DB] flex items-center justify-between gap-3 text-[12.5px]"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[#2D3025] truncate">{priv.headline}</div>
                    <div className="text-[11.5px] text-[#6B6A60]">
                      {priv.venue_name} · {priv.status.replace('_', ' ')}
                      {priv.status === 'admin_paused' && priv.admin_pause_reason
                        ? ` — ${priv.admin_pause_reason}`
                        : ''}
                    </div>
                  </div>
                  {priv.status === 'admin_paused' && (
                    <ShieldAlert size={15} className="text-[#800020] shrink-0" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
