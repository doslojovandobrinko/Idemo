/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES HOMEPAGE PLACEMENT CARD
 *
 * Compact horizontal ivory editorial card positioned immediately below
 * "Make a personal request" and above "Curator's Picks".
 *
 * Invariants:
 *  - Renders ZERO layout space (returns null) when no eligible offers exist.
 *  - Displays dynamic eligible offer count and dynamic maximum discount.
 *  - Resolves artwork exclusively from the 6 Creator-approved generic category
 *    artworks using the earliest-expiring eligible offer.
 *  - Preserves country isolation, Stage 1 anonymity, all 4 countries (RS, ME,
 *    HR, HU), and all 7 languages (en, sr, de, es, hu, ru, zh).
 */

import React from 'react';
import { ArrowRight } from 'lucide-react';
import {
  type PublicPrivateEscapeCardPreview,
  getPrivateEscapeArtworkUrl,
  normalizeSupportedLang,
} from '../lib/privateEscapesConfig';
import { getPrivateEscapesVisitorCopy } from '../lib/privateEscapesVisitorCopy';

export interface PrivateEscapesHomeCardSummary {
  offerCount: number;
  maxDiscount: number;
  earliestOffer: PublicPrivateEscapeCardPreview;
  artworkUrl: string;
}

function getOfferExpiryTimestampMs(offer: PublicPrivateEscapeCardPreview): number {
  if (typeof offer.publication_end_at === 'string' && offer.publication_end_at.trim()) {
    const pubMs = Date.parse(offer.publication_end_at.trim());
    if (Number.isFinite(pubMs)) return pubMs;
  }
  if (typeof offer.stay_window_end === 'string' && offer.stay_window_end.trim()) {
    const raw = offer.stay_window_end.trim();
    const stayMs = Date.parse(raw.length === 10 ? `${raw}T23:59:59.999Z` : raw);
    if (Number.isFinite(stayMs)) return stayMs;
  }
  return Number.POSITIVE_INFINITY;
}

/**
 * Deterministically picks the earliest-expiring eligible offer for homepage artwork.
 * Uses `publication_end_at` when available and falls back cleanly to `stay_window_end`.
 */
export function selectEarliestExpiringPrivateEscapeOffer(
  offers: PublicPrivateEscapeCardPreview[]
): PublicPrivateEscapeCardPreview | null {
  if (!Array.isArray(offers) || offers.length === 0) return null;

  return [...offers].sort((a, b) => {
    const expiryDiff = getOfferExpiryTimestampMs(a) - getOfferExpiryTimestampMs(b);
    if (expiryDiff !== 0) return expiryDiff;

    const discountDiff = (Number(b.discount_percent) || 0) - (Number(a.discount_percent) || 0);
    if (discountDiff !== 0) return discountDiff;

    return String(a.public_code || a.offer_id || '').localeCompare(
      String(b.public_code || b.offer_id || '')
    );
  })[0];
}

/**
 * Pure summary builder used both by the React component and unit verification.
 */
export function buildPrivateEscapesHomeCardSummary(
  offers: PublicPrivateEscapeCardPreview[]
): PrivateEscapesHomeCardSummary | null {
  const earliestOffer = selectEarliestExpiringPrivateEscapeOffer(offers);
  if (!earliestOffer) return null;

  const maxDiscount = Math.max(
    ...offers.map((offer) => Math.max(0, Math.floor(Number(offer.discount_percent) || 0)))
  );

  return {
    offerCount: offers.length,
    maxDiscount,
    earliestOffer,
    artworkUrl: getPrivateEscapeArtworkUrl(earliestOffer.experience_category),
  };
}

export interface PrivateEscapesHomeCardProps {
  offers: PublicPrivateEscapeCardPreview[];
  language?: string;
  hasPendingStage3?: boolean;
  onOpen: () => void;
}

export function PrivateEscapesHomeCard({
  offers,
  language = 'en',
  hasPendingStage3 = false,
  onOpen,
}: PrivateEscapesHomeCardProps) {
  const summary = buildPrivateEscapesHomeCardSummary(offers);
  if (!summary) return null;

  const lang = normalizeSupportedLang(language);
  const copy = getPrivateEscapesVisitorCopy(lang);
  const metaLine = copy.homeCardMeta(summary.offerCount, summary.maxDiscount);

  return (
    <button
      type="button"
      data-testid="home-private-escapes-trigger"
      onClick={onOpen}
      aria-label={`${copy.homeCardTitle} — ${copy.homeCardSubtitle} ${metaLine}`}
      className="group mt-2.5 w-full rounded-[14px] border border-[#D4B886]/75 bg-[#FAF9F5] hover:bg-[#F5F2EA] hover:border-[#C2A064] active:scale-[0.99] px-3 py-2.5 flex items-center gap-3.5 text-left min-h-[84px] shadow-[0_2px_10px_rgba(35,37,30,0.05)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F5]"
    >
      <div className="relative w-[68px] h-[68px] sm:w-[74px] sm:h-[74px] rounded-[10px] overflow-hidden shrink-0 border border-[#D4B886]/45 bg-[#EFECE3]">
        <img
          src={summary.artworkUrl}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <span
            data-testid="home-private-escapes-heading"
            className="font-serif font-semibold text-[18px] sm:text-[19px] leading-[1.2] tracking-[-0.01em] text-[#800020] truncate"
          >
            {copy.homeCardTitle}
          </span>
          {hasPendingStage3 && (
            <span
              data-testid="home-private-escapes-stage3-dot"
              className="w-2 h-2 rounded-full bg-[#800020] shrink-0 ring-2 ring-[#800020]/20"
              aria-hidden="true"
            />
          )}
        </div>

        <span
          data-testid="home-private-escapes-subtitle"
          className="block mt-0.5 font-sans text-[13.5px] leading-[1.3] text-[#3E3F38] truncate"
        >
          {copy.homeCardSubtitle}
        </span>

        <span
          data-testid="home-private-escapes-meta"
          className="block mt-1 font-sans text-[12.5px] font-medium leading-[1.3] text-[#6B5A45] truncate"
        >
          {metaLine}
        </span>
      </div>

      <ArrowRight
        size={18}
        strokeWidth={1.85}
        className="text-[#800020] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </button>
  );
}
