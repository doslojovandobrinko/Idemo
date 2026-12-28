import React, { useEffect, useRef, useState } from 'react';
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
import { routeOutboundAction } from '../lib/outboundRouter';
import type { CountryId } from '../config/countries';
import {
  SOS_MINIMAL_UI_STRINGS,
  SOS_UI_STRINGS,
  SOS_UNAVAILABLE_UI_STRINGS,
  getCountryTravelSupportConfig,
  pickLocalizedSupportText,
  type CountryTravelSupportConfig,
} from '../data/countryTravelSupportData';

const triggerHaptic = (pattern: number | number[] = 10) => {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Suppress device or permission limitations
    }
  }
};

export interface ConciergeSosLocalState {
  selectedZone: string;
  selectedEmbassy: string;
  plateNumber: string;
  copiedText: string | null;
}

export function createInitialConciergeSosState(
  countrySupport: CountryTravelSupportConfig | null
): ConciergeSosLocalState {
  return {
    selectedZone: countrySupport?.parkingZones[0]?.id || '',
    selectedEmbassy: countrySupport?.embassies[0]?.code || '',
    plateNumber: '',
    copiedText: null,
  };
}

export function buildParkingSmsIntent(params: {
  countrySupport: CountryTravelSupportConfig | null;
  smsNumber: string;
  bodyText: string;
  userAgent?: string;
  isMSStream?: boolean;
}): { smsUrl: string; copyText: string } | null {
  const { countrySupport, smsNumber, bodyText, userAgent = '', isMSStream = false } = params;
  if (!countrySupport || countrySupport.supportTier === 'minimal_emergency_112') {
    return null;
  }
  const trimmedSms = smsNumber.trim();
  const trimmedBody = bodyText.trim();
  if (!trimmedSms || !trimmedBody) {
    return null;
  }
  const hasAuthorizedZone = countrySupport.parkingZones.some((zone) => zone.sms === trimmedSms);
  if (!hasAuthorizedZone) {
    return null;
  }
  const isIOS = /iPad|iPhone|iPod/.test(userAgent) && !isMSStream;
  const separator = isIOS ? '&' : '?';
  return {
    smsUrl: `sms:${trimmedSms}${separator}body=${encodeURIComponent(trimmedBody)}`,
    copyText: `${trimmedSms}: ${trimmedBody}`,
  };
}

export function resolveClipboardCopyPayload(params: {
  countrySupport: CountryTravelSupportConfig | null;
  text: string;
}): string | null {
  const { countrySupport, text } = params;
  if (
    !countrySupport ||
    countrySupport.supportTier === 'minimal_emergency_112' ||
    countrySupport.parkingZones.length === 0
  ) {
    return null;
  }
  const trimmed = text.trim();
  return trimmed ? trimmed : null;
}

export interface ConciergeSOSHubProps {
  language: string;
  selectedCountryId?: CountryId | string | null;
}

export function ConciergeSOSHub({ language, selectedCountryId }: ConciergeSOSHubProps) {
  const countrySupport = getCountryTravelSupportConfig(selectedCountryId);
  const activeCountryKey = countrySupport?.countryId ?? '__unavailable__';
  const initialState = createInitialConciergeSosState(countrySupport);

  const [stateCountryKey, setStateCountryKey] = useState<string>(activeCountryKey);
  const [selectedEmbassy, setSelectedEmbassy] = useState<string>(initialState.selectedEmbassy);
  const [copiedText, setCopiedText] = useState<string | null>(initialState.copiedText);
  const [plateNumber, setPlateNumber] = useState<string>(initialState.plateNumber);
  const [selectedZone, setSelectedZone] = useState<string>(initialState.selectedZone);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep selected parking zone, embassy, license plate & clipboard feedback strictly isolated per country.
  useEffect(() => {
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    const next = createInitialConciergeSosState(countrySupport);
    setStateCountryKey(activeCountryKey);
    setSelectedZone(next.selectedZone);
    setSelectedEmbassy(next.selectedEmbassy);
    setPlateNumber(next.plateNumber);
    setCopiedText(next.copiedText);

    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, [activeCountryKey]);

  const effectiveSelectedZone =
    stateCountryKey === activeCountryKey ? selectedZone : initialState.selectedZone;
  const effectiveSelectedEmbassy =
    stateCountryKey === activeCountryKey ? selectedEmbassy : initialState.selectedEmbassy;
  const effectivePlateNumber =
    stateCountryKey === activeCountryKey ? plateNumber : '';
  const effectiveCopiedText =
    stateCountryKey === activeCountryKey ? copiedText : null;

  // Fail-closed safe fallback for unknown, missing, invalid, ZZ, or future destinations:
  // zero tel: links, zero sms: links, zero clipboard actions, zero assumed 112.
  if (!countrySupport) {
    const unavailableCopy = SOS_UNAVAILABLE_UI_STRINGS[language] || SOS_UNAVAILABLE_UI_STRINGS.en;
    return (
      <div
        data-testid="concierge-sos-hub-unavailable"
        className="bg-[#FAF9F5] border border-[#E7E4DB] rounded-[32px] p-6 space-y-4 shadow-sm text-left"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert size={16} className="text-accent-red shrink-0" />
            <h4 className="text-[10px] uppercase tracking-[0.25em] text-brand-charcoal font-black truncate">
              {unavailableCopy.title}
            </h4>
          </div>
          <span className="text-[7.5px] font-mono uppercase bg-[#2D3025]/10 text-brand-charcoal font-bold px-2.5 py-0.5 rounded-full shrink-0">
            {unavailableCopy.badge}
          </span>
        </div>

        <div className="bg-white border border-[#E7E4DB] rounded-2xl p-4 space-y-2.5">
          <p className="text-[12px] font-sans font-bold text-brand-charcoal leading-snug">
            {unavailableCopy.heading}
          </p>
          <p className="text-[11px] text-brand-charcoal/80 leading-relaxed font-sans">
            {unavailableCopy.body}
          </p>
        </div>

        <div className="bg-[#FAF9F5] border border-[#E7E4DB] rounded-xl p-3 flex items-start gap-2.5">
          <Info size={11} className="text-[#8C8A7D] shrink-0 mt-0.5" />
          <p className="text-[10px] leading-normal text-[#8C8A7D] font-medium">
            {unavailableCopy.secondary_note}
          </p>
        </div>
      </div>
    );
  }

  const l = SOS_UI_STRINGS[language] || SOS_UI_STRINGS.en;
  const minimalCopy = SOS_MINIMAL_UI_STRINGS[language] || SOS_MINIMAL_UI_STRINGS.en;
  const isMinimal112Tier = countrySupport.supportTier === 'minimal_emergency_112';

  const handleCopy = (text: string, id: string) => {
    const payload = resolveClipboardCopyPayload({ countrySupport, text });
    if (!payload) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void Promise.resolve(navigator.clipboard.writeText(payload)).catch(() => {
        // Clipboard permission failures are handled safely
      });
    }
    setCopiedText(id);
    triggerHaptic(50);
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => setCopiedText(null), 2000);
  };

  const handleStartParking = (smsNumber: string, bodyText: string) => {
    const intent = buildParkingSmsIntent({
      countrySupport,
      smsNumber,
      bodyText,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      isMSStream:
        typeof window !== 'undefined'
          ? Boolean((window as unknown as { MSStream?: unknown }).MSStream)
          : false,
    });
    if (!intent) return;

    triggerHaptic(12);
    void routeOutboundAction({
      url: intent.smsUrl,
      type: 'EXTERNAL_INTENT',
      fallbackData: {
        copyText: intent.copyText,
      },
    });
  };

  const activeZone =
    countrySupport.parkingZones.find((z) => z.id === effectiveSelectedZone) ||
    countrySupport.parkingZones[0];

  const activeEmbassy =
    countrySupport.embassies.find((e) => e.code === effectiveSelectedEmbassy) ||
    countrySupport.embassies[0];

  return (
    <div
      data-testid={`concierge-sos-hub-${countrySupport.countryId}`}
      data-support-tier={isMinimal112Tier ? 'minimal_emergency_112' : 'full'}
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
        {isMinimal112Tier ? minimalCopy.subtitle : l.subtitle}
      </p>

      {/* 1. Country-Specific Official Emergency Contacts Grid */}
      <div className="space-y-3 pt-1">
        <div className="flex items-center gap-1.5">
          <Clock size={11} className="text-[#8C8A7D]" />
          <p className="text-[9px] uppercase tracking-widest text-[#8C8A7D] font-extrabold">
            {l.emergency_title}
          </p>
        </div>

        <div className={`grid grid-cols-1 ${isMinimal112Tier ? '' : 'sm:grid-cols-2'} gap-2`}>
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
                className={`${
                  isMinimal112Tier ? 'w-11 h-11' : 'w-8 h-8'
                } rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  contact.highlight
                    ? 'bg-accent-red/5 hover:bg-accent-red/15 text-accent-red'
                    : 'bg-[#2D3025]/5 hover:bg-[#2D3025]/15 text-brand-charcoal'
                }`}
              >
                <PhoneCall size={isMinimal112Tier ? 15 : 12} />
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

        {isMinimal112Tier && (
          <div className="bg-white border border-[#E7E4DB] rounded-xl p-3.5 space-y-2">
            <p className="text-[10px] leading-normal text-[#8C8A7D] font-sans">
              {minimalCopy.local_directory_pending}
            </p>
            {countrySupport.officialReferenceUrl && (
              <p className="text-[9.5px] leading-normal text-brand-charcoal/75 font-mono break-all">
                <span className="font-sans font-bold uppercase tracking-wider text-[8.5px] text-[#8C8A7D] mr-1.5">
                  {minimalCopy.reference_label}:
                </span>
                <a
                  href={countrySupport.officialReferenceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent-teal hover:underline"
                >
                  {countrySupport.officialReferenceUrl}
                </a>
              </p>
            )}
          </div>
        )}
      </div>

      {/* 2. Country-Specific Smart Parking SMS Assistant */}
      {!isMinimal112Tier && countrySupport.parkingZones.length > 0 && (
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
                value={effectivePlateNumber}
                onChange={(e) => setPlateNumber(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                className="w-full tracking-widest font-mono text-[13.5px] font-bold p-3 bg-[#FAF9F5] border border-[#E7E4DB] rounded-xl outline-none focus:border-accent-teal text-brand-charcoal placeholder-brand-charcoal/20"
              />
            </div>

            {effectivePlateNumber.length > 2 && activeZone && (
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
                      {effectivePlateNumber}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopy(effectivePlateNumber, 'sms')}
                    className={`py-2 px-3 rounded-lg border text-[8px] font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-all outline-none ${
                      effectiveCopiedText === 'sms'
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 shadow-inner'
                        : 'bg-white border-[#E7E4DB] hover:bg-brand-pearl text-[#8C8A7D]'
                    }`}
                  >
                    {effectiveCopiedText === 'sms' ? <Check size={11} /> : <Copy size={11} />}
                    <span>{effectiveCopiedText === 'sms' ? l.copied : l.copy_directive}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleStartParking(activeZone.sms, effectivePlateNumber)}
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
      )}

      {/* 3. Country-Specific Verified Licensed Taxis & Fleets */}
      {!isMinimal112Tier && countrySupport.taxis.length > 0 && (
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
      )}

      {/* 4. Country-Specific Diplomatic Referral Service */}
      {!isMinimal112Tier && countrySupport.embassies.length > 0 && (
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
      )}
    </div>
  );
}

