/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, Clock, MapPin, CheckCircle2, AlertCircle, Send, RefreshCw } from 'lucide-react';
import {
  PublicPartnerPrivilege,
  formatPrivilegeTimeRemaining,
} from '../lib/partnerPrivilegesApi';
import { submitInquiry } from '../lib/inquiryService';
import { parsePartySizeInput, sanitizePartySizeInput } from '../lib/personalRequestsApi';
import type { Recommendation } from '../types';
import { getOptimizedImageUrl } from '../utils/assetHelper';
import { CompanionHelpButton } from './travellersCompanion/CompanionHelpButton';

interface PrivatePrivilegesModalProps {
  isOpen: boolean;
  onClose: () => void;
  countryName: string;
  countryCode: string;
  privileges: PublicPartnerPrivilege[];
  allRecommendations: Recommendation[];
  isSr?: boolean;
  onInquirySubmitted?: (privilege: PublicPartnerPrivilege, referenceCode: string) => void;
}

export function PrivatePrivilegesModal({
  isOpen,
  onClose,
  countryName,
  countryCode,
  privileges,
  allRecommendations,
  isSr = false,
  onInquirySubmitted,
}: PrivatePrivilegesModalProps) {
  const [activePrivilegeId, setActivePrivilegeId] = useState<string | null>(null);
  const [visitorName, setVisitorName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [partySizeInput, setPartySizeInput] = useState('2');
  const [preferredDate, setPreferredDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [personalNote, setPersonalNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedByPrivId, setSubmittedByPrivId] = useState<Record<string, { refCode: string; partnerName: string }>>({});

  if (!isOpen) return null;

  const handleRequestSubmit = async (e: React.FormEvent, priv: PublicPartnerPrivilege) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!visitorName.trim()) {
      setErrorMsg(isSr ? 'Unesite vaše ime.' : 'Please enter your name.');
      return;
    }
    const parsedPartySize = parsePartySizeInput(partySizeInput, 1, 20);
    if (parsedPartySize === null) {
      setErrorMsg(isSr ? 'Unesite broj gostiju (1–20).' : 'Please enter the number of guests (1–20).');
      return;
    }
    if (!email.trim() && !phone.trim()) {
      setErrorMsg(
        isSr
          ? 'Unesite email adresu ili broj telefona za potvrdu.'
          : 'Please provide an email address or phone number so the partner can respond.'
      );
      return;
    }

    setSubmitting(true);
    const matchedRec = priv.recommendation_id || priv.recommendation_source_id
      ? allRecommendations.find(
          (r) =>
            (priv.recommendation_id && r.dbId === priv.recommendation_id) ||
            (priv.recommendation_source_id && String(r.id) === String(priv.recommendation_source_id))
        )
      : undefined;

    const headerParts = [
      `Guest: ${visitorName.trim()}`,
      `Party of ${parsedPartySize}`,
      `Lang: ${isSr ? 'Serbian' : 'English'}`,
      `Start: ${preferredDate} 12:00`,
      `Pickup: ${priv.venue_name}, ${priv.locality}`,
    ];
    const offerPrefix = `Private Opening: ${priv.headline} — ${priv.venue_name}, ${priv.locality}${priv.indicative_rate ? ` (${priv.indicative_rate})` : ''}.`;
    const cleanPersonalNote = personalNote.trim();
    const structuredNotes = `[${headerParts.join(' | ')}] ${cleanPersonalNote ? `${offerPrefix} ${cleanPersonalNote}` : offerPrefix}`;

    const res = await submitInquiry({
      recommendation: matchedRec,
      partnerPrivilegeId: priv.id,
      countryCode: priv.country_code || countryCode,
      partySize: parsedPartySize,
      inquiryTitle: `${priv.headline} — ${priv.venue_name}`,
      visitorName: visitorName.trim(),
      email: email.trim() || undefined,
      phoneNumber: phone.trim() || undefined,
      visitorNotes: structuredNotes,
      preferredDate,
      preferredTime: '12:00',
    });

    setSubmitting(false);

    if (!res.success || !res.referenceCode) {
      setErrorMsg(
        res.error ||
          (isSr
            ? 'Trenutno nije moguće poslati zahtev. Pokušajte ponovo.'
            : 'Unable to send your request right now. Please try again.')
      );
      return;
    }

    setSubmittedByPrivId((prev) => ({
      ...prev,
      [priv.id]: { refCode: res.referenceCode!, partnerName: priv.partner_name },
    }));
    setActivePrivilegeId(null);
    setPersonalNote('');
    onInquirySubmitted?.(priv, res.referenceCode);
  };

  return (
    <div
      data-testid="private-privileges-modal"
      className="fixed inset-0 z-[120] bg-[#1D1F19]/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isSr ? 'Privatne ponude' : 'Private Openings'}
    >
      <div className="w-full max-w-xl max-h-[90vh] bg-[#F6F3EC] rounded-t-3xl sm:rounded-3xl border border-[#23251E]/15 shadow-2xl flex flex-col overflow-hidden">
        {/* Editorial Modal Header */}
        <div className="px-5 pt-5 pb-4 border-b border-[#23251E]/12 flex items-start justify-between gap-4 bg-[#FAF9F5]">
          <div>
            <div className="text-[11px] font-sans font-semibold uppercase tracking-[0.14em] text-[#800020]">
              {countryName} · {isSr ? 'Ograničena dostupnost' : 'Limited-Time Access'}
            </div>
            <h2 className="font-serif text-[24px] font-bold text-[#1D1F19] leading-tight mt-1">
              {isSr ? 'Privatne ponude' : 'Private Openings'}
            </h2>
            <p className="text-[13px] font-sans text-[#4E5047] mt-1 leading-relaxed">
              {isSr
                ? 'Neposredna mesta proverenih IDEMO partnera i lokalnih saradnika. Potvrda ide direktno kroz standardni Partner Pasoš postupak.'
                : 'Short-notice availability shared directly by trusted IDEMO partners and local associates. Every request follows our standard Partner Passport confirmation.'}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <CompanionHelpButton context="private_openings" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Private Openings"
              className="min-w-[44px] min-h-[44px] rounded-full border border-[#23251E]/15 bg-white hover:bg-[#EFECE3] flex items-center justify-center text-[#1D1F19] shrink-0 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Openings List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {privileges.length === 0 ? (
            <div className="p-6 rounded-2xl bg-white border border-[#23251E]/10 text-center text-[13.5px] text-[#5A5950]">
              {isSr
                ? 'Trenutno nema aktivnih privatnih ponuda za ovu destinaciju.'
                : 'No live Private Openings are available for this destination right now.'}
            </div>
          ) : (
            privileges.map((priv) => {
              const isFormOpen = activePrivilegeId === priv.id;
              const submitted = submittedByPrivId[priv.id];
              const hasCanonicalPhoto = Boolean(priv.recommendation_image);

              return (
                <article
                  key={priv.id}
                  data-testid={`visitor-privilege-card-${priv.id}`}
                  className={`rounded-2xl bg-white border border-[#23251E]/14 overflow-hidden shadow-[0_2px_10px_rgba(29,31,25,0.04)] ${
                    !hasCanonicalPhoto ? 'border-l-[3px] border-l-[#800020]' : ''
                  }`}
                >
                  {hasCanonicalPhoto && priv.recommendation_image && (
                    <div className="h-36 w-full overflow-hidden bg-[#1D1F19]">
                      <img
                        src={getOptimizedImageUrl(priv.recommendation_image)}
                        alt={priv.headline}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="p-4 sm:p-5 space-y-3">
                    {/* Unboxed typographic metadata */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-sans text-[#800020] font-medium">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} aria-hidden="true" />
                        {formatPrivilegeTimeRemaining(priv.expires_at)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {priv.spots_remaining}{' '}
                        {priv.spots_remaining === 1
                          ? isSr ? 'mesto dostupno' : 'opening left'
                          : isSr ? 'mesta dostupno' : 'openings left'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#5A5950] font-normal">
                        {isSr ? 'Partner:' : 'Via'} {priv.partner_name}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-serif text-[20px] font-bold text-[#1D1F19] leading-snug">
                        {priv.headline}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] font-sans text-[#4E5047] mt-1">
                        <span className="inline-flex items-center gap-1 font-medium text-[#1D1F19]">
                          <MapPin size={13} className="text-[#800020]" aria-hidden="true" />
                          {priv.venue_name}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{priv.locality}</span>
                      </div>
                      {priv.indicative_rate && (
                        <div className="text-[13.5px] font-sans font-semibold text-[#800020] mt-1.5">
                          {priv.indicative_rate}
                        </div>
                      )}
                    </div>

                    <p className="text-[14px] font-sans text-[#2E3028] leading-relaxed">
                      {priv.summary}
                    </p>

                    {submitted ? (
                      <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[13px] text-emerald-950 space-y-1">
                        <div className="font-semibold flex items-center gap-1.5">
                          <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
                          <span>
                            {isSr ? 'Zahtev je poslat partneru' : 'Request sent directly to partner'} ({submitted.refCode})
                          </span>
                        </div>
                        <p className="text-[12.5px] text-emerald-900/90 leading-relaxed">
                          {isSr
                            ? `${submitted.partnerName} je primio vaš zahtev i poslaće potvrdu sa svojim Partner Pasošem pre konačnog zaključavanja.`
                            : `${submitted.partnerName} has received your request and will reply with their Partner Passport for your final confirmation.`}
                        </p>
                      </div>
                    ) : !isFormOpen ? (
                      <button
                        type="button"
                        data-testid={`visitor-privilege-request-btn-${priv.id}`}
                        onClick={() => {
                          setActivePrivilegeId(priv.id);
                          setErrorMsg(null);
                        }}
                        className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#800020] hover:bg-[#66001A] text-white text-[14px] font-semibold transition-colors cursor-pointer"
                      >
                        {isSr ? 'Zatraži ovu privatnu ponudu' : 'Request This Opening'}
                      </button>
                    ) : (
                      <form
                        onSubmit={(e) => handleRequestSubmit(e, priv)}
                        className="pt-3 border-t border-[#ECE9E0] space-y-3"
                      >
                        {errorMsg && (
                          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-center gap-2">
                            <AlertCircle size={14} className="shrink-0" />
                            <span>{errorMsg}</span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5A5950] mb-1">
                              {isSr ? 'Vaše ime *' : 'Preferred Name *'}
                            </label>
                            <input
                              type="text"
                              required
                              value={visitorName}
                              onChange={(e) => setVisitorName(e.target.value)}
                              placeholder="Alex"
                              className="w-full h-11 px-3 rounded-xl bg-[#FAF9F5] border border-[#23251E]/20 text-[14px] text-[#1D1F19] outline-none focus:border-[#800020]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5A5950] mb-1">
                              {isSr ? 'Broj gostiju' : 'Party Size'}
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              autoComplete="off"
                              placeholder="2"
                              value={partySizeInput}
                              onChange={(e) => setPartySizeInput(sanitizePartySizeInput(e.target.value, 2))}
                              onBlur={() => {
                                const parsed = parsePartySizeInput(partySizeInput, 1, 20);
                                if (parsed !== null) setPartySizeInput(String(parsed));
                              }}
                              className="w-full h-11 px-3 rounded-xl bg-[#FAF9F5] border border-[#23251E]/20 text-[16px] sm:text-[14px] text-[#1D1F19] tabular-nums outline-none focus:border-[#800020]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5A5950] mb-1">
                              {isSr ? 'Email ili telefon *' : 'Email *'}
                            </label>
                            <input
                              type="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="guest@example.com"
                              className="w-full h-11 px-3 rounded-xl bg-[#FAF9F5] border border-[#23251E]/20 text-[14px] text-[#1D1F19] outline-none focus:border-[#800020]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5A5950] mb-1">
                              {isSr ? 'Telefon / WhatsApp' : 'Phone / WhatsApp'}
                            </label>
                            <input
                              type="tel"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder="+36 / +381 ..."
                              className="w-full h-11 px-3 rounded-xl bg-[#FAF9F5] border border-[#23251E]/20 text-[14px] text-[#1D1F19] outline-none focus:border-[#800020]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5A5950] mb-1">
                              {isSr ? 'Željeni datum dolaska' : 'Preferred Date'}
                            </label>
                            <input
                              type="date"
                              value={preferredDate}
                              onChange={(e) => setPreferredDate(e.target.value)}
                              className="w-full h-11 px-3 rounded-xl bg-[#FAF9F5] border border-[#23251E]/20 text-[14px] text-[#1D1F19] outline-none focus:border-[#800020]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5A5950] mb-1">
                              {isSr ? 'Kratka napomena (opciono)' : 'Short Note (optional)'}
                            </label>
                            <input
                              type="text"
                              maxLength={200}
                              value={personalNote}
                              onChange={(e) => setPersonalNote(e.target.value)}
                              placeholder={isSr ? 'Npr. 2 noćenja, kasni dolazak' : 'e.g. 2 nights, arriving late afternoon'}
                              className="w-full h-11 px-3 rounded-xl bg-[#FAF9F5] border border-[#23251E]/20 text-[14px] text-[#1D1F19] outline-none focus:border-[#800020]"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setActivePrivilegeId(null);
                              setErrorMsg(null);
                            }}
                            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#23251E]/20 text-[13px] font-medium text-[#23251E] hover:bg-[#FAF9F5] cursor-pointer"
                          >
                            {isSr ? 'Nazad' : 'Cancel'}
                          </button>
                          <button
                            type="submit"
                            disabled={submitting}
                            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#800020] hover:bg-[#66001A] disabled:opacity-50 text-white text-[13.5px] font-semibold flex items-center gap-2 cursor-pointer"
                          >
                            {submitting ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
                            <span>{isSr ? 'Pošalji zahtev' : 'Send Direct Request'}</span>
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
