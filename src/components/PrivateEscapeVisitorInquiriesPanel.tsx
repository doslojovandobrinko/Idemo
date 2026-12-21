/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES VISITOR INQUIRIES PLANNER PANEL (GATE 3C)
 *
 * Mounted inside Visitor Planner strictly when the visitor has at least one
 * Private Escape inquiry. Ensures preserved historical inquiries and locked
 * commercial snapshots remain accessible even if the hotel later pauses or
 * closes its last active offer (which removes the Home discovery entry).
 * Renders 0 pixels when no inquiries exist.
 */

import React from 'react';
import { ChevronRight } from 'lucide-react';
import {
  type ExperienceCategory,
  getMacroRegionLabel,
  getPrivateEscapesCopy,
  normalizeSupportedLang,
} from '../lib/privateEscapesConfig';
import {
  type VisitorPrivateEscapeDisclosure,
  getPrivateEscapesVisitorCopy,
} from '../lib/privateEscapesVisitorCopy';

export interface PrivateEscapeVisitorInquiriesPanelProps {
  language?: string;
  inquiries: VisitorPrivateEscapeDisclosure[];
  onOpenInquiry: (inquiryId: string) => void;
}

export function PrivateEscapeVisitorInquiriesPanel({
  language = 'en',
  inquiries,
  onOpenInquiry,
}: PrivateEscapeVisitorInquiriesPanelProps) {
  if (!Array.isArray(inquiries) || inquiries.length === 0) {
    return null;
  }

  const lang = normalizeSupportedLang(language);
  const copy = getPrivateEscapesCopy(lang);
  const vCopy = getPrivateEscapesVisitorCopy(lang);

  const stageSummary = (inq: VisitorPrivateEscapeDisclosure): string => {
    switch (inq.disclosure_stage) {
      case 'locked_pre_response':
        return vCopy.stage2Badge;
      case 'stage_3_proposal':
        return vCopy.stage3Badge;
      case 'stage_4_confirmed':
        return vCopy.stage4Badge;
      case 'hotel_declined':
        return vCopy.declinedByHotelBadge;
      case 'visitor_declined':
        return vCopy.declinedByVisitorBadge;
      default:
        return vCopy.stage2Badge;
    }
  };

  const actionLabel = (inq: VisitorPrivateEscapeDisclosure): string => {
    if (inq.disclosure_stage === 'stage_3_proposal') return vCopy.plannerReviewAction;
    if (inq.disclosure_stage === 'stage_4_confirmed') return vCopy.plannerViewHandoffAction;
    return vCopy.plannerViewStatusAction;
  };

  return (
    <section
      data-testid="planner-private-escapes-panel"
      className="mt-3 rounded-2xl border border-[#2D3025]/15 bg-white/90 p-4 space-y-2.5 shadow-[0_2px_10px_rgba(29,31,25,0.04)]"
    >
      <div className="space-y-0.5">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#800020]">
          {vCopy.plannerSectionEyebrow}
        </p>
        <h2 className="font-serif text-[18px] font-semibold text-[#1D1F19] leading-snug">
          {vCopy.plannerSectionTitle} ({inquiries.length})
        </h2>
        <p className="text-[12px] text-[#5A5950] leading-snug">
          {vCopy.plannerSectionSubtitle}
        </p>
      </div>

      <div className="divide-y divide-[#2D3025]/10">
        {inquiries.map((inq) => {
          const expKey = inq.experience_category as ExperienceCategory;
          const title =
            copy.experienceTitles[expKey] ||
            copy.experienceCategories[expKey] ||
            vCopy.modalTitle;
          const regionLabel = getMacroRegionLabel(inq.country_code, inq.region_code, lang);
          const needsAttention = inq.disclosure_stage === 'stage_3_proposal';

          return (
            <button
              key={inq.inquiry_id}
              type="button"
              data-testid={`planner-pe-inquiry-${inq.inquiry_id}`}
              onClick={() => onOpenInquiry(inq.inquiry_id)}
              className="w-full min-h-[56px] py-2.5 flex flex-col gap-1.5 text-left hover:bg-[#FAF9F5]/70 rounded-xl px-1.5 -mx-1.5 transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-2 min-w-0">
                {needsAttention && (
                  <span
                    className="w-2 h-2 rounded-full bg-[#800020] shrink-0 mt-1.5"
                    aria-hidden="true"
                  />
                )}
                <span className="font-serif text-[15.5px] font-semibold text-[#1D1F19] leading-snug">
                  {inq.partner_name || title}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 w-full">
                <p className="text-[12px] text-[#5A5950] truncate">
                  {regionLabel} · {inq.discount_percent}% · {stageSummary(inq)}
                </p>
                <span className="text-[12px] font-medium text-[#800020] inline-flex items-center gap-0.5 shrink-0">
                  <span>{actionLabel(inq)}</span>
                  <ChevronRight className="w-4 h-4" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
