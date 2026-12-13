import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  PhoneCall,
  Clock,
  Car,
  Building,
  Check,
  Copy,
  ChevronDown,
  Info,
  MessageSquare,
} from 'lucide-react';
import { triggerHaptic } from '../App';
import { routeOutboundAction } from '../lib/outboundRouter';
import type { CountryId } from '../config/countries';
import {
  SOS_UI_STRINGS,
  getCountryTravelSupportConfig,
  pickLocalizedSupportText,
} from '../data/countryTravelSupportData';

interface ConciergeSOSHubProps {
  language: string;
  selectedCountryId?: CountryId;
}

export function ConciergeSOSHub({ language, selectedCountryId = 'serbia' }: ConciergeSOSHubProps) {
  const countrySupport = getCountryTravelSupportConfig(selectedCountryId);
  const defaultZoneId = countrySupport.parkingZones[0]?.id || '';
  const defaultEmbassyCode = countrySupport.embassies[0]?.code || 'de';

  const [selectedEmbassy, setSelectedEmbassy] = useState<string>(defaultEmbassyCode);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [plateNumber, setPlateNumber] = useState('');
  const [selectedZone, setSelectedZone] = useState<string>(defaultZoneId);

  // Keep selected parking zone & embassy strictly synchronized with the active country.
  useEffect(() => {
    setSelectedZone(countrySupport.parkingZones[0]?.id || '');
    setSelectedEmbassy(countrySupport.embassies[0]?.code || 'de');
    setPlateNumber('');
    setCopiedText(null);
  }, [countrySupport.countryId]);

  const l = SOS_UI_STRINGS[language] || SOS_UI_STRINGS.en;

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(id);
    triggerHaptic(50);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const handleStartParking = (smsNumber: string, bodyText: string) => {
    triggerHaptic(12);

    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    const separator = isIOS ? '&' : '?';
    const smsUrl = `sms:${smsNumber}${separator}body=${encodeURIComponent(bodyText)}`;

    routeOutboundAction({
      url: smsUrl,
      type: 'EXTERNAL_INTENT',
      fallbackData: {
        copyText: `${smsNumber}: ${bodyText}`,
      },
    });
  };

  const activeZone =
    countrySupport.parkingZones.find((z) => z.id === selectedZone) ||
    countrySupport.parkingZones[0];

  const activeEmbassy =
    countrySupport.embassies.find((e) => e.code === selectedEmbassy) ||
    countrySupport.embassies[0];

  return (
    <div
      data-testid={`concierge-sos-hub-${countrySupport.countryId}`}
      className="bg-[#FAF9F5] border border-[#E7E4DB] rounded-[32px] p-6 space-y-6 shadow-sm text-left"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldAlert size={16} className="text-accent-red shrink-0" />
          <h4 className="text-[10px] uppercase tracking-[0.25em] text-brand-charcoal font-black truncate">
            {l.title}
          </h4>
        </div>
        <span className="text-[7.5px] font-mono uppercase bg-accent-red/10 text-accent-red font-bold px-2.5 py-0.5 rounded-full shrink-0">
          {pickLocalizedSupportText(countrySupport.badge, language)}
        </span>
      </div>

      <p className="text-[11px] text-[#8C8A7D] leading-relaxed font-sans italic">
        {l.subtitle}
      </p>

      {/* 1. Country-Specific Official Emergency Contacts Grid */}
      <div className="space-y-3 pt-1">
        <div className="flex items-center gap-1.5">
          <Clock size={11} className="text-[#8C8A7D]" />
          <p className="text-[9px] uppercase tracking-widest text-[#8C8A7D] font-extrabold">
            {l.emergency_title}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {countrySupport.emergencyContacts.map((contact) => (
            <div
              key={contact.id}
              className="bg-white border border-[#E7E4DB] hover:border-accent-red p-3.5 rounded-2xl flex items-center justify-between transition-all group"
            >
              <div className="min-w-0">
                <p className="text-[10px] font-sans font-semibold text-brand-charcoal">
                  {pickLocalizedSupportText(contact.label, language)}
                </p>
                <p
                  className={`text-[15px] font-serif tracking-tight ${
                    contact.highlight
                      ? 'text-accent-red font-black'
                      : 'text-brand-charcoal font-bold'
                  }`}
                >
                  {contact.number}
                </p>
              </div>
              <a
                href={contact.dialHref}
                onClick={() => triggerHaptic(15)}
                aria-label={`${pickLocalizedSupportText(contact.label, language)} ${contact.number}`}
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  contact.highlight
                    ? 'bg-accent-red/5 hover:bg-accent-red/15 text-accent-red'
                    : 'bg-[#2D3025]/5 hover:bg-[#2D3025]/15 text-brand-charcoal'
                }`}
              >
                <PhoneCall size={12} />
              </a>
            </div>
          ))}
        </div>

        <div className="bg-accent-red/5 border border-accent-red/10 rounded-xl p-3 flex items-start gap-2.5">
          <Info size={11} className="text-accent-red shrink-0 mt-0.5" />
          <p className="text-[10px] leading-normal text-brand-charcoal/80 font-medium">
            {pickLocalizedSupportText(countrySupport.operatorNotice, language)}
          </p>
        </div>
      </div>

      {/* 2. Country-Specific Smart Parking SMS Assistant */}
      <div className="pt-2 border-t border-[#F0EDE6] space-y-3">
        <div className="flex items-center gap-1.5">
          <Car size={11} className="text-[#8C8A7D]" />
          <p className="text-[9px] uppercase tracking-widest text-[#8C8A7D] font-extrabold">
            {pickLocalizedSupportText(countrySupport.parkingTitle, language)}
          </p>
        </div>

        <div className="bg-white border border-[#E7E4DB] rounded-2xl p-4 space-y-4 shadow-xs">
          <p className="text-[11px] text-brand-charcoal/70 leading-normal font-sans">
            {pickLocalizedSupportText(countrySupport.parkingSubtitle, language)}
          </p>

          <div className="grid grid-cols-2 gap-1.5">
            {countrySupport.parkingZones.map((zone) => {
              const isSelected = activeZone?.id === zone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => {
                    setSelectedZone(zone.id);
                    triggerHaptic(8);
                  }}
                  className={`p-2 rounded-xl text-left border flex items-center gap-2 cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-[#FAF9F5] border-accent-teal ring-1 ring-accent-teal/20 text-brand-charcoal shadow-xs'
                      : 'bg-white border-[#E7E4DB] text-brand-charcoal/50 hover:bg-[#FAF9F5]'
                  }`}
                >
                  <div className={`w-2.5 h-2.5 rounded-full ${zone.colorClass} shrink-0`} />
                  <div className="min-w-0">
                    <p className="text-[9.5px] font-bold truncate leading-none">
                      {pickLocalizedSupportText(zone.name, language)}
                    </p>
                    <p className="text-[8px] text-[#8C8A7D] mt-0.5 leading-none">
                      {zone.fee} • {pickLocalizedSupportText(zone.duration, language)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <label className="text-[9.5px] uppercase font-black text-[#8C8A7D] tracking-wider block">
              {pickLocalizedSupportText(countrySupport.plateLabel, language)}
            </label>
            <input
              type="text"
              placeholder={countrySupport.platePlaceholder}
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value.toUpperCase().replace(/\s+/g, ''))}
              className="w-full tracking-widest font-mono text-[13.5px] font-bold p-3 bg-[#FAF9F5] border border-[#E7E4DB] rounded-xl outline-none focus:border-accent-teal text-brand-charcoal placeholder-brand-charcoal/20"
            />
          </div>

          {plateNumber.length > 2 && activeZone && (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 bg-[#FAF9F5] border border-dashed border-[#E7E4DB] p-3 rounded-xl justify-between">
                <div>
                  <p className="text-[8px] uppercase font-black tracking-widest text-[#8C8A7D] leading-none">
                    {l.sms_recipient}
                  </p>
                  <p className="text-[13.5px] font-mono text-brand-charcoal font-black mt-0.5">
                    {activeZone.sms}
                  </p>
                  <p className="text-[8px] uppercase font-black tracking-widest text-[#8C8A7D] mt-1.5 leading-none">
                    {l.sms_body}
                  </p>
                  <p className="text-[13.5px] font-mono text-accent-red font-black mt-0.5">
                    {plateNumber}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(plateNumber, 'sms')}
                  className={`py-2 px-3 rounded-lg border text-[8px] font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-all outline-none ${
                    copiedText === 'sms'
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 shadow-inner'
                      : 'bg-white border-[#E7E4DB] hover:bg-brand-pearl text-[#8C8A7D]'
                  }`}
                >
                  {copiedText === 'sms' ? <Check size={11} /> : <Copy size={11} />}
                  <span>{copiedText === 'sms' ? l.copied : l.copy_directive}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleStartParking(activeZone.sms, plateNumber)}
                className="w-full py-3 px-4 bg-[#800020] hover:bg-[#660019] text-white rounded-xl font-sans text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer border border-[#660019]/40 outline-none focus:ring-2 focus:ring-[#800020]/30 active:scale-[0.98]"
              >
                <MessageSquare size={12} className="text-white" />
                <span>{l.start_sms_payment}</span>
              </button>

              <div className="space-y-1 text-center px-1">
                <p className="text-[9px] text-brand-charcoal/75 leading-normal font-sans">
                  {l.sms_helper}
                </p>
                <p className="text-[8px] text-[#8C8A7D] leading-normal font-mono">
                  {l.sms_fallback}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Country-Specific Verified Licensed Taxis & Fleets */}
      <div className="pt-2 border-t border-[#F0EDE6] space-y-3">
        <div className="flex items-center gap-1.5">
          <Car size={11} className="text-[#8C8A7D]" />
          <p className="text-[9px] uppercase tracking-widest text-[#8C8A7D] font-extrabold">
            {pickLocalizedSupportText(countrySupport.taxiTitle, language)}
          </p>
        </div>

        <div className="bg-white border border-[#E7E4DB] rounded-2xl p-4 space-y-3 shadow-xs">
          <p className="text-[10.5px] text-[#8C8A7D] leading-normal font-sans italic">
            {pickLocalizedSupportText(countrySupport.taxiTip, language)}
          </p>

          <div className="space-y-2">
            {countrySupport.taxis.map((taxi) => (
              <div
                key={taxi.id}
                className="p-3 bg-[#FAF9F5] border border-[#E7E4DB] hover:border-[#D5D3C8] rounded-xl flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-sans font-bold text-brand-charcoal">
                    {taxi.name}
                  </p>
                  <p className="text-[10px] text-[#8C8A7D] mt-0.5">
                    {pickLocalizedSupportText(taxi.detail, language)}
                  </p>
                </div>
                <a
                  href={`tel:${taxi.dialNumber}`}
                  onClick={() => triggerHaptic(15)}
                  className="py-1.5 px-3 rounded-lg bg-[#800020] hover:bg-[#660019] text-white text-[9px] font-black uppercase tracking-widest flex items-center gap-1 shrink-0 transition-all active:scale-95 shadow-xs border border-[#660019]/30"
                >
                  <PhoneCall size={9} />
                  <span>{l.taxi_button}</span>
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Country-Specific Diplomatic Referral Service */}
      <div className="pt-2 border-t border-[#F0EDE6] space-y-3">
        <div className="flex items-center gap-1.5">
          <Building size={11} className="text-[#8C8A7D]" />
          <p className="text-[9px] uppercase tracking-widest text-[#8C8A7D] font-extrabold">
            {pickLocalizedSupportText(countrySupport.embassyTitle, language)}
          </p>
        </div>

        <div className="bg-white border border-[#E7E4DB] rounded-2xl p-4 space-y-4 shadow-xs">
          <div className="space-y-1.5">
            <label className="text-[9.5px] uppercase font-black text-[#8C8A7D] tracking-wider block">
              {l.embassy_select}
            </label>
            <div className="relative">
              <select
                value={activeEmbassy?.code || ''}
                onChange={(e) => {
                  setSelectedEmbassy(e.target.value);
                  triggerHaptic(7);
                }}
                className="w-full text-xs font-semibold p-3 pr-8 bg-[#FAF9F5] border border-[#E7E4DB] rounded-xl outline-none appearance-none cursor-pointer text-brand-charcoal"
              >
                {countrySupport.embassies.map((emb) => (
                  <option key={emb.code} value={emb.code}>
                    {emb.optionLabel}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={11}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-brand-charcoal/40 pointer-events-none"
              />
            </div>
          </div>

          {activeEmbassy && (
            <div className="bg-[#FAF9F5] border border-[#E7E4DB] p-4 rounded-xl space-y-3.5 text-[11px]">
              <div>
                <p className="text-[8px] uppercase tracking-wider text-brand-charcoal/40 font-black leading-none">
                  {pickLocalizedSupportText(activeEmbassy.name, language)}
                </p>
                <p className="text-[10px] uppercase font-black text-brand-charcoal mt-2.5 leading-none">
                  {pickLocalizedSupportText(countrySupport.embassyAddressLabel, language)}
                </p>
                <p className="font-semibold text-brand-charcoal/80 mt-1">{activeEmbassy.address}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#F0EDE6]">
                <div className="space-y-0.5">
                  <span className="text-[9px] uppercase font-black text-[#8C8A7D] leading-none">
                    {l.embassy_phone}
                  </span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="font-mono font-medium text-brand-charcoal">
                      {activeEmbassy.phone}
                    </span>
                    <a
                      href={`tel:${activeEmbassy.phone.replace(/\s+/g, '')}`}
                      onClick={() => triggerHaptic(10)}
                      className="text-accent-teal hover:underline"
                    >
                      {l.call_action}
                    </a>
                  </div>
                </div>

                <div className="space-y-0.5">
                  <span className="text-[9px] uppercase font-black text-accent-red leading-none">
                    {l.embassy_sos}
                  </span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="font-mono font-bold text-accent-red">
                      {activeEmbassy.emergencyPhone}
                    </span>
                    <a
                      href={`tel:${activeEmbassy.emergencyPhone.replace(/\s+/g, '')}`}
                      onClick={() => triggerHaptic(15)}
                      className="text-accent-red hover:underline font-bold"
                    >
                      {l.call_action}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
