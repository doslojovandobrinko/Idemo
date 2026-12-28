/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Calendar, Check, Clock, MapPin, Trash2 } from 'lucide-react';
import type { CountryId } from '../config/countries';
import {
  ProducerPlannerState,
  SavedProducerPlanItem,
  getMadeInCountryCopy,
} from '../lib/madeInSerbiaConfig';
import {
  MADE_IN_SERBIA_PLANNER_UPDATED_EVENT,
  getSavedProducerPlanItems,
  removeSavedProducerPlanItem,
} from '../lib/madeInSerbiaStore';
import { getAllInquiriesV2, getConfirmedArrangementByServerId } from '../lib/inquiryStorage';
import { getConciergeUnavailabilityCopy } from '../lib/conciergeUnavailabilityCopy';
import { getOptimizedImageUrl } from '../utils/assetHelper';

interface MadeInSerbiaPlannerSectionProps {
  language: string;
  lowSignalMode?: boolean;
  countryId?: CountryId;
  onOpenProducer: (producerId: string) => void;
}

/**
 * Reconciles a saved Made in Serbia Planner item with authoritative Concierge
 * inquiry records (if linked) so partner alternative proposals and mutual
 * confirmations surface automatically with agreed date, local time, and venue.
 */
export function resolveEffectiveProducerPlanState(
  item: SavedProducerPlanItem
): {
  state: ProducerPlannerState;
  agreedDate?: string;
  agreedLocalTime?: string;
  agreedVenue?: string;
} {
  let state: ProducerPlannerState = item.state;
  let agreedDate = item.agreedDate;
  let agreedLocalTime = item.agreedLocalTime;
  let agreedVenue = item.agreedVenue;

  try {
    const inquiries = getAllInquiriesV2();
    const matched = inquiries.find(
      (inq) =>
        (item.inquiryReferenceCode && inq.public_reference_code === item.inquiryReferenceCode) ||
        (item.inquiryLocalQueueId &&
          (inq.local_queue_id === item.inquiryLocalQueueId ||
            inq.server_inquiry_id === item.inquiryLocalQueueId))
    );

    if (matched) {
      const confirmed = matched.server_inquiry_id
        ? getConfirmedArrangementByServerId(matched.server_inquiry_id)
        : null;
      const proposalResponseType = String(
        matched.cached_proposal?.response_type || ''
      ).toLowerCase();

      const rawServerStatus = String(
        (matched as any).server_status || matched.status || ''
      ).toLowerCase();

      if (confirmed) {
        state =
          rawServerStatus === 'canceled' || rawServerStatus === 'cancelled'
            ? 'cancelled'
            : 'confirmed';
        if (confirmed.proposed_start_at) {
          const dt = new Date(confirmed.proposed_start_at);
          if (!Number.isNaN(dt.getTime())) {
            agreedDate = dt.toISOString().slice(0, 10);
            agreedLocalTime = dt.toISOString().slice(11, 16);
          }
        }
      } else if (rawServerStatus === 'canceled' || rawServerStatus === 'cancelled') {
        state = 'cancelled';
      } else if (rawServerStatus === 'needs_assistance' || rawServerStatus === 'declined') {
        state = 'declined';
      } else if (matched.cached_proposal && proposalResponseType) {
        state = 'alternative_proposed';
      } else if (matched.status === 'submitted' || matched.status === 'submitting') {
        state = 'requested';
      }
    }
  } catch {
    // Offline/storage fallback keeps local item state intact
  }

  return { state, agreedDate, agreedLocalTime, agreedVenue };
}

export const MadeInSerbiaPlannerSection: React.FC<MadeInSerbiaPlannerSectionProps> = ({
  language,
  lowSignalMode = false,
  countryId = 'serbia',
  onOpenProducer,
}) => {
  const copy = useMemo(() => getMadeInCountryCopy(language, countryId), [language, countryId]);
  const unavailabilityCopy = useMemo(
    () => getConciergeUnavailabilityCopy(language, countryId),
    [language, countryId]
  );
  const [allItems, setAllItems] = useState<SavedProducerPlanItem[]>(() => getSavedProducerPlanItems());

  useEffect(() => {
    const sync = () => setAllItems(getSavedProducerPlanItems());
    sync();
    if (typeof window !== 'undefined') {
      window.addEventListener(MADE_IN_SERBIA_PLANNER_UPDATED_EVENT, sync);
      window.addEventListener('idemo_inquiries_updated', sync);
      window.addEventListener('idemo_inquiry_updated', sync);
      window.addEventListener('idemo_proposal_state_change', sync);
      return () => {
        window.removeEventListener(MADE_IN_SERBIA_PLANNER_UPDATED_EVENT, sync);
        window.removeEventListener('idemo_inquiries_updated', sync);
        window.removeEventListener('idemo_inquiry_updated', sync);
        window.removeEventListener('idemo_proposal_state_change', sync);
      };
    }
  }, []);

  const items = useMemo(
    () =>
      allItems.filter((item) => {
        const pid = String(item.producerId || '').toLowerCase();
        const isMe = pid.startsWith('mim-') || pid.startsWith('mis-me-');
        const isHr = pid.startsWith('mic-') || pid.startsWith('mis-hr-');
        const isHu = pid.startsWith('mih-') || pid.startsWith('mis-hu-');
        const isTr = pid.startsWith('mit-') || pid.startsWith('mis-tr-');
        const isEs = pid.startsWith('mies-') || pid.startsWith('mis-es-');
        const isGr = pid.startsWith('migr-') || pid.startsWith('mis-gr-');
        const isIt = pid.startsWith('miit-') || pid.startsWith('mis-it-');
        if (countryId === 'montenegro') return isMe;
        if (countryId === 'croatia') return isHr;
        if (countryId === 'hungary') return isHu;
        if (countryId === 'turkey') return isTr;
        if (countryId === 'spain') return isEs;
        if (countryId === 'greece') return isGr;
        if (countryId === 'italy') return isIt;
        if (countryId === 'serbia') return !isMe && !isHr && !isHu && !isTr && !isEs && !isGr && !isIt;
        return false;
      }),
    [allItems, countryId]
  );

  if (items.length === 0) return null;

  const getStatusPresentation = (state: ProducerPlannerState) => {
    switch (state) {
      case 'confirmed':
        return {
          label: copy.plannerStateConfirmed,
          badgeClass: 'bg-[#E3EFE5] text-[#1E4620] border border-[#BFD8C4]',
          showCheck: true,
        };
      case 'alternative_proposed':
        return {
          label: copy.plannerStateAlternative,
          badgeClass: 'bg-[#F8EAEF] text-[#800020] border border-[#E5C4CE]',
          showCheck: false,
        };
      case 'cancelled':
        return {
          label: language === 'sr' ? 'Otkazano' : 'Cancelled by host',
          badgeClass: 'bg-[#FDECEB] text-[#9B1C1C] border border-[#F5C6C2]',
          showCheck: false,
        };
      case 'declined':
        return {
          label: unavailabilityCopy.statusBadge,
          badgeClass: 'bg-[#F4F1EA] text-[#4B463B] border border-[#D7D0C2]',
          showCheck: false,
        };
      case 'requested':
        return {
          label: copy.plannerStateRequested,
          badgeClass: 'bg-[#F7EFE2] text-[#7A4B12] border border-[#E5D3B3]',
          showCheck: false,
        };
      default:
        return {
          label: copy.plannerStateSaved,
          badgeClass: 'bg-[#ECE7DC] text-[#45433A] border border-[#DDD6C7]',
          showCheck: false,
        };
    }
  };

  return (
    <section
      data-testid="made-in-serbia-planner-section"
      aria-label={copy.plannerSectionHeading}
      className="pt-2 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-serif text-[20px] font-bold text-[#2D3025] leading-snug">
          {copy.plannerSectionHeading}
        </h3>
      </div>

      <div className="space-y-3">
        {items.map((item) => {
          const resolved = resolveEffectiveProducerPlanState(item);
          const statusUi = getStatusPresentation(resolved.state);
          const imgSrc = getOptimizedImageUrl(item.heroImage);

          return (
            <article
              key={item.id}
              data-testid={`made-in-serbia-planner-item-${item.id}`}
              data-plan-state={resolved.state}
              className="rounded-[14px] bg-white border border-[#E2DDD2] p-3.5 space-y-2.5 shadow-[0_1px_4px_rgba(45,48,37,0.04)]"
            >
              <div className="flex items-start gap-3">
                {!lowSignalMode && imgSrc && (
                  <img
                    src={imgSrc}
                    alt={item.producerName}
                    className="w-16 h-16 rounded-[10px] object-cover shrink-0 bg-[#EFECE3]"
                  />
                )}

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      data-testid={`made-in-serbia-planner-state-${item.id}`}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-sans text-[11.5px] font-semibold leading-tight ${statusUi.badgeClass}`}
                    >
                      {statusUi.showCheck && <Check size={12} strokeWidth={2.3} aria-hidden="true" />}
                      <span>{statusUi.label}</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => setAllItems(removeSavedProducerPlanItem(item.id))}
                      aria-label={copy.plannerRemove}
                      className="min-w-[36px] min-h-[36px] -mt-1 -mr-1 rounded-lg flex items-center justify-center text-[#7A776B] hover:text-[#800020] hover:bg-[#FAF9F5] transition-colors cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenProducer(item.producerId)}
                    className="text-left group cursor-pointer block"
                  >
                    <h4 className="font-serif text-[18px] font-bold text-[#2D3025] group-hover:text-[#800020] transition-colors leading-snug">
                      {item.producerName}
                    </h4>
                    <p className="font-sans text-[13px] text-[#5B584E] leading-snug">
                      {item.originDisplay}
                    </p>
                  </button>
                </div>
              </div>

              {/* Confirmed Session or Submitted Request Schedule Details */}
              {(resolved.state === 'confirmed' ||
                resolved.state === 'requested' ||
                resolved.state === 'alternative_proposed') && (
                <div
                  data-testid={`made-in-serbia-planner-schedule-${item.id}`}
                  className={`rounded-[10px] px-3 py-2 text-[13px] font-sans space-y-1 ${
                    resolved.state === 'confirmed'
                      ? 'bg-[#EEF5EF] text-[#1E4620]'
                      : 'bg-[#FAF9F5] text-[#45433A]'
                  }`}
                >
                  {(resolved.agreedDate || resolved.agreedLocalTime) && (
                    <p className="flex items-center gap-1.5 font-medium">
                      <Calendar size={13} className="shrink-0" aria-hidden="true" />
                      <span>{resolved.agreedDate}</span>
                      {resolved.agreedLocalTime && (
                        <>
                          <Clock size={13} className="shrink-0 ml-1" aria-hidden="true" />
                          <span>{resolved.agreedLocalTime}</span>
                        </>
                      )}
                    </p>
                  )}

                  {resolved.agreedVenue && (
                    <p className="flex items-center gap-1.5">
                      <MapPin size={13} className="shrink-0" aria-hidden="true" />
                      <span>{resolved.agreedVenue}</span>
                    </p>
                  )}

                  {item.fulfilmentPartnerName && (
                    <p className="text-[12px] opacity-85">
                      {item.kind === 'delivery' ? copy.deliveredByLabel : copy.hostedByLabel}:{' '}
                      {item.fulfilmentPartnerName}
                      {item.partySize ? ` · ${copy.partySizeLabel}: ${item.partySize}` : ''}
                    </p>
                  )}

                  {item.inquiryReferenceCode && (
                    <p className="font-mono text-[11px] opacity-75">
                      Ref: {item.inquiryReferenceCode}
                    </p>
                  )}
                </div>
              )}

              {resolved.state === 'declined' && (
                <div
                  data-testid={`made-in-serbia-unavailability-${item.id}`}
                  className="rounded-[12px] bg-[#FAF8F4] border border-[#DDD5C7] px-3.5 py-3 space-y-2 text-left"
                >
                  <p className="font-serif text-[15px] font-bold text-[#1D1F19] leading-snug">
                    {unavailabilityCopy.heading}
                  </p>
                  <p className="font-sans text-[13px] text-[#2D3025] leading-relaxed">
                    {unavailabilityCopy.bodyPrimary}
                  </p>
                  <p className="font-sans text-[13px] text-[#45433A] leading-relaxed">
                    {unavailabilityCopy.bodySecondary}
                  </p>
                  <p className="font-serif text-[13.5px] font-semibold text-[#800020] leading-snug">
                    {unavailabilityCopy.closingLine}
                  </p>
                </div>
              )}

              <div className="pt-0.5 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => onOpenProducer(item.producerId)}
                  className="min-h-[36px] inline-flex items-center gap-1 font-sans text-[13.5px] font-semibold text-[#800020] hover:text-[#5E0017] transition-colors cursor-pointer"
                >
                  <span>{copy.backToMadeInSerbia}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

export default MadeInSerbiaPlannerSection;
