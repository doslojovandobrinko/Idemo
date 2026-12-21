/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES SHARED ANONYMOUS RECOMMENDATION CARD (GATE 3C.2)
 *
 * Single shared presentation component rendered identically across:
 *   1. Visitor discovery (PrivateEscapesVisitorModal)
 *   2. Partner anonymous preview (PartnerPrivateEscapesSection)
 *   3. Studio approval preview (StudioPrivateEscapesPanel)
 *
 * Strict Public Anonymity Contract:
 * Accepts ONLY Stage 1 public attributes (PublicPrivateEscapeCardPreview).
 * Physically cannot render regular price, preferential price, hotel identity,
 * exact location, property photos, contact details, or confidential reference.
 *
 * Gate 3C.2 Visual Differentiation:
 * - Deterministic 6-asset category artwork (/assets/private-escapes/*.webp)
 * - Compact mobile list proportion (~62.5% of card width via aspect-[16/10])
 *   with calibrated object-position preserving both upper/lower scenes & diagonal gold line
 * - Refined lower gradient overlay with dynamically rendered localised typography:
 *     * Experience title — Playfair Display (font-serif), ivory (#FAF9F5)
 *     * Region · duration/occupancy — Plus Jakarta Sans (font-sans), ivory (#FAF9F5/90)
 *     * Discount % — Playfair Display (font-serif), champagne gold (#E5C98E)
 * - Concise localised "Illustrative image" caption
 * - Expandable Offer Details revealing full 3:4 artwork + differentiated editorial description
 * - Body below photograph shows ONLY distinguishing inclusions, board basis, applicable
 *   dates/availability, details toggle, and CTA — zero repetition of overlay fields.
 */

import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  type AvailabilityPattern,
  type BoardBasis,
  type ExperienceCategory,
  type PublicPrivateEscapeCardPreview,
  formatDateRangeCompact,
  getMacroRegionLabel,
  getPrivateEscapeArtworkUrl,
  getPrivateEscapesCopy,
  normalizeSupportedLang,
} from '../lib/privateEscapesConfig';
import { buildPrivateEscapeEditorialDescription } from '../lib/privateEscapesVisitorCopy';

export interface PrivateEscapeAnonymousCardPreviewProps {
  card: PublicPrivateEscapeCardPreview;
  language?: string;
  compact?: boolean;
  /** 'visitor' enables interactive CTA; 'preview' keeps CTA disabled for Partner & Studio previews */
  mode?: 'visitor' | 'preview';
  /** Optional explicit artwork override (defaults to deterministic category mapping) */
  artworkSrc?: string;
  /** Optional editorial description override (defaults to buildPrivateEscapeEditorialDescription) */
  editorialDescription?: string;
  /** Show the disclosure explanation inside the card (true for standalone previews, false when shown once at list level) */
  showDisclosureCaption?: boolean;
  /** Initial expanded state (showing full 3:4 artwork + editorial description) */
  defaultExpanded?: boolean;
  /** Interactive CTA callback (visitor mode) */
  onRequestOffer?: () => void;
  /** Optional override test ids */
  cardTestId?: string;
  ctaTestId?: string;
  /** Optional slot below CTA (e.g. Visitor inline Stage 2 anonymous inquiry form) */
  children?: React.ReactNode;
}

export function PrivateEscapeAnonymousCardPreview({
  card,
  language = 'en',
  compact = false,
  mode = 'preview',
  artworkSrc,
  editorialDescription,
  showDisclosureCaption = mode === 'preview',
  defaultExpanded = false,
  onRequestOffer,
  cardTestId,
  ctaTestId,
  children,
}: PrivateEscapeAnonymousCardPreviewProps) {
  const lang = normalizeSupportedLang(language);
  const copy = getPrivateEscapesCopy(lang);
  const resolvedArtwork = artworkSrc || getPrivateEscapeArtworkUrl(card.experience_category);

  const [imgFailed, setImgFailed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedArtwork]);

  const expKey = card.experience_category as ExperienceCategory;
  const title = copy.experienceTitles[expKey] || copy.experienceCategories[expKey] || 'Private Escape';
  const regionLabel = getMacroRegionLabel(card.country_code, card.region_code, lang);
  const durationLine = copy.durationOccupancyLine(
    card.duration_nights,
    card.occupancy_adults,
    card.occupancy_children,
    card.day_spa_access_label
  );
  const boardLabel = copy.boardBases[card.board_basis as BoardBasis] || card.board_basis;
  const availLabel =
    copy.availabilityPatterns[card.availability_pattern as AvailabilityPattern] ||
    card.availability_pattern;
  const dateRange = formatDateRangeCompact(card.stay_window_start, card.stay_window_end, lang);
  const inclusionLabels = (card.inclusions || [])
    .slice(0, 6)
    .map((code) => copy.inclusions[code] || code.replace(/_/g, ' '));
  const editorialDesc = editorialDescription || buildPrivateEscapeEditorialDescription(card, lang);
  const discountInt = Math.max(20, Math.min(80, Math.floor(Number(card.discount_percent) || 0)));

  const isVisitor = mode === 'visitor';
  const rootTestId = cardTestId || 'private-escape-anonymous-preview';

  return (
    <article
      data-testid={rootTestId}
      data-experience-category={card.experience_category}
      data-expanded={isExpanded ? 'true' : 'false'}
      className="bg-white border border-[#2D3025]/14 rounded-2xl overflow-hidden text-[#2D3025] shadow-[0_2px_12px_rgba(29,31,25,0.05)]"
    >
      {/* Category Editorial Artwork Frame
          - List proportion: aspect-[16/10] (62.5% of card width, within 55%-65% mobile target)
          - Expanded details: full 3:4 artwork (aspect-[3/4]) revealing complete upper & lower scenes */}
      <div
        data-testid={`pe-card-media-${card.offer_id}`}
        className={`relative w-full bg-[#1C1A17] overflow-hidden transition-all duration-300 ${
          isExpanded ? 'aspect-[3/4]' : 'aspect-[16/10]'
        }`}
      >
        {!imgFailed && resolvedArtwork ? (
          <img
            src={resolvedArtwork}
            alt={title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-cover transition-all duration-300 ${
              isExpanded ? 'object-center' : 'object-[50%_58%]'
            }`}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center px-6 text-center bg-gradient-to-b from-[#2B2722] to-[#1A1815]">
            <div className="w-10 h-px bg-[#E5C98E]/60 mb-2.5" />
            <p className="font-serif text-lg text-[#FAF9F5] tracking-tight">IDEMO</p>
            <p className="text-xs text-[#FAF9F5]/75 mt-1">{copy.atelierTitle}</p>
            <div className="w-10 h-px bg-[#E5C98E]/60 mt-2.5" />
          </div>
        )}

        {/* Concise localised illustrative caption (zero full-width repeated disclaimer block) */}
        <span
          data-testid={`pe-illustrative-disclaimer-${card.offer_id}`}
          title={copy.illustrativeArtworkDisclaimer}
          className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#141310]/50 backdrop-blur-[2px] text-[10px] font-sans font-medium tracking-[0.02em] text-[#FAF9F5]/90"
        >
          {copy.illustrativeImageShort}
        </span>

        {/* Refined Lower Gradient Overlay — Dynamic Localised Typography */}
        <div
          data-testid={`pe-card-overlay-${card.offer_id}`}
          className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#12110E]/92 via-[#12110E]/62 via-[62%] to-transparent pt-12 pb-3.5 px-4 text-left"
        >
          <h3
            data-testid={`pe-overlay-title-${card.offer_id}`}
            className="font-serif text-[19px] sm:text-[21px] leading-[1.18] font-semibold text-[#FAF9F5] tracking-[-0.01em] drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)] break-words"
          >
            {title}
          </h3>
          <p
            data-testid={`pe-overlay-meta-${card.offer_id}`}
            className="font-sans text-[12.5px] leading-snug font-normal text-[#FAF9F5]/92 mt-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] break-words"
          >
            {regionLabel} · {durationLine}
          </p>
          <p
            data-testid={`pe-discount-line-${card.offer_id}`}
            className="font-serif text-[16px] sm:text-[17px] leading-snug font-semibold text-[#E5C98E] tabular-nums mt-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]"
          >
            {copy.privateSavingLine(discountInt)}
          </p>
        </div>
      </div>

      {/* Card Content Below Photograph — Strictly Distinguishing Details Only
          (Zero repetition of title, region, duration/occupancy, or discount %) */}
      <div className={compact ? 'p-3.5 space-y-2.5' : 'p-4 space-y-3'}>
        {/* Expanded Differentiated Editorial Description (revealed alongside full 3:4 artwork) */}
        {isExpanded && (
          <p
            data-testid={`pe-editorial-desc-${card.offer_id}`}
            className="text-[13px] leading-relaxed text-[#3E4036] pb-2 border-b border-[#2D3025]/10"
          >
            {editorialDesc}
          </p>
        )}

        {/* Essential Board Condition & Distinguishing Inclusions */}
        <div className="space-y-1 text-[13px] leading-snug text-[#2D3025]">
          <p className="font-medium text-[#1D1F19]">{boardLabel}</p>
          {inclusionLabels.length > 0 && (
            <ul className="space-y-0.5 text-[12.5px] text-[#45473C]">
              {inclusionLabels.map((label) => (
                <li key={label} className="leading-snug">
                  · {label}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Applicable Dates, Availability Pattern & Expand Details Toggle */}
        <div className="pt-2 border-t border-[#2D3025]/10 flex items-center justify-between gap-2">
          <div className="min-w-0 leading-snug">
            <p className="text-[12px] font-medium text-[#1D1F19]">{dateRange}</p>
            <p className="text-[11.5px] text-[#5A5950]">{availLabel}</p>
          </div>

          <button
            type="button"
            data-testid={`pe-toggle-details-${card.offer_id}`}
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            className="min-h-[40px] px-2 -mr-1.5 rounded-lg text-[12px] font-sans font-medium text-[#800020] hover:bg-[#800020]/5 inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
          >
            <span>{isExpanded ? copy.hideOfferDetailsBtn : copy.viewOfferDetailsBtn}</span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            )}
          </button>
        </div>

        {/* Standalone Preview Disclosure Caption (retained once in preview contexts; rendered once at list level in Visitor modal) */}
        {showDisclosureCaption && (
          <p className="text-[11.5px] leading-relaxed text-[#5A5950] italic">
            {copy.identityRevealedCaption}
          </p>
        )}

        {/* Primary CTA */}
        {isVisitor ? (
          <button
            type="button"
            data-testid={ctaTestId || `pe-request-offer-${card.offer_id}`}
            onClick={onRequestOffer}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] text-[14px] font-sans font-medium tracking-wide transition-colors cursor-pointer"
          >
            {copy.requestPrivateOfferCta}
          </button>
        ) : (
          <button
            type="button"
            disabled
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#800020] text-[#FAF9F5] text-[13.5px] font-sans font-medium tracking-wide opacity-95 cursor-default"
          >
            {copy.requestPrivateOfferCta}
          </button>
        )}

        {/* Optional Visitor Inline Inquiry Form Slot */}
        {children}
      </div>
    </article>
  );
}
