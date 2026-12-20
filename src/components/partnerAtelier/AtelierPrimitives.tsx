/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner Atelier — Shared Visual Primitives (Batch A1)
 *
 * Editorial Luxury Design Language:
 * - Ivory #FAF9F5, Oxblood #800020, Charcoal #2D3025, Sage #5B7058, Antique Brass #9A7B4F
 * - Playfair Display (headings) + Plus Jakarta Sans (body & metadata)
 * - Zero static pill clutter, zero technical monospace prefixes, minimum 44px touch targets
 */

import React, { useState } from 'react';
import { ArrowRight, ChevronRight, LogOut, WifiOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  ATELIER_COLLABORATIVE_HERO,
  getAtelierInitials,
} from '../../utils/partnerAtelierMedia';
import {
  formatAtelierGreeting,
  getAtelierCopy,
  interpolateAtelierCount,
} from './atelierCopy';

/* -------------------------------------------------------------------------- */
/* 1. Atelier Collaborative Hero + Below-Image Ivory Greeting Bar             */
/* -------------------------------------------------------------------------- */

export interface AtelierHeroHeaderProps {
  partnerName?: string | null;
  countryDisplayName?: string | null;
  portalLang?: string | null;
  onSignOut?: () => void;
  showSignOut?: boolean;
  eyebrowOverride?: string;
  titleOverride?: string;
  subtitleOverride?: string;
  compact?: boolean;
}

export const AtelierHeroHeader: React.FC<AtelierHeroHeaderProps> = ({
  partnerName,
  countryDisplayName,
  portalLang,
  onSignOut,
  showSignOut = true,
  eyebrowOverride,
  titleOverride,
  subtitleOverride,
  compact = false,
}) => {
  const copy = getAtelierCopy(portalLang);
  const [heroFailed, setHeroFailed] = useState(false);

  const greetingText = titleOverride || formatAtelierGreeting(portalLang, partnerName);

  return (
    <header className="w-full bg-[#FAF9F5]">
      {/* Collaborative Atelier Artwork — Native 1586x992 aspect preserved, ZERO text overlaid */}
      <div
        className={`w-full overflow-hidden bg-[#EFECE4] ${
          compact ? 'rounded-2xl border border-[#2D3025]/10' : 'rounded-2xl border border-[#2D3025]/10'
        }`}
        style={{ aspectRatio: ATELIER_COLLABORATIVE_HERO.aspectRatio }}
      >
        {!heroFailed ? (
          <img
            src={ATELIER_COLLABORATIVE_HERO.src}
            srcSet={ATELIER_COLLABORATIVE_HERO.srcSet}
            sizes={ATELIER_COLLABORATIVE_HERO.sizes}
            width={ATELIER_COLLABORATIVE_HERO.width}
            height={ATELIER_COLLABORATIVE_HERO.height}
            alt={copy.heroAlt}
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setHeroFailed(true)}
            className="w-full h-full object-cover block"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#EFECE4] px-6 text-center">
            <span className="font-serif text-xl text-[#2D3025]/80 tracking-wide">IDEMO</span>
            <span className="text-xs text-[#2D3025]/55 mt-1">{copy.eyebrow}</span>
          </div>
        )}
      </div>

      {/* Greeting & Operational Controls cleanly on Ivory below the photograph */}
      <div className="pt-5 pb-4 border-b border-[#2D3025]/12 flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.14em] uppercase text-[#9A7B4F]">
            <span>{eyebrowOverride || copy.eyebrow}</span>
            {countryDisplayName && (
              <>
                <span aria-hidden="true" className="text-[#2D3025]/25">·</span>
                <span className="text-[#2D3025]/65 normal-case tracking-normal font-medium">
                  {countryDisplayName}
                </span>
              </>
            )}
          </div>
          <h1 className="font-serif text-[26px] sm:text-[30px] leading-[1.18] font-semibold text-[#2D3025] tracking-tight break-words">
            {greetingText}
          </h1>
          {subtitleOverride && (
            <p className="text-[14.5px] leading-relaxed text-[#2D3025]/72 max-w-xl pt-0.5">
              {subtitleOverride}
            </p>
          )}
        </div>

        {showSignOut && onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            className="shrink-0 min-h-[44px] px-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2D3025]/70 hover:text-[#800020] transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]/30 whitespace-nowrap"
          >
            <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{copy.signOut}</span>
          </button>
        )}
      </div>
    </header>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Option B Activity Counter Ledger                                        */
/* -------------------------------------------------------------------------- */

export interface AtelierActivityCounterRowProps {
  needsAttention: number | null;
  awaitingVisitor: number | null;
  toAcknowledge: number | null;
  isReliable: boolean;
  portalLang?: string | null;
  onSelectNeedsAttention?: () => void;
  onSelectAwaitingVisitor?: () => void;
  onSelectToAcknowledge?: () => void;
}

export const AtelierActivityCounterRow: React.FC<AtelierActivityCounterRowProps> = ({
  needsAttention,
  awaitingVisitor,
  toAcknowledge,
  isReliable,
  portalLang,
  onSelectNeedsAttention,
  onSelectAwaitingVisitor,
  onSelectToAcknowledge,
}) => {
  const copy = getAtelierCopy(portalLang);

  const formatMetric = (val: number | null): string => {
    if (!isReliable || val === null || Number.isNaN(val)) return '—';
    return String(val);
  };

  const items = [
    {
      key: 'needs_attention',
      label: copy.counterNeedsAttention,
      value: formatMetric(needsAttention),
      accent: isReliable && (needsAttention ?? 0) > 0,
      onClick: onSelectNeedsAttention,
    },
    {
      key: 'awaiting_visitor',
      label: copy.counterAwaitingVisitor,
      value: formatMetric(awaitingVisitor),
      accent: false,
      onClick: onSelectAwaitingVisitor,
    },
    {
      key: 'to_acknowledge',
      label: copy.counterToAcknowledge,
      value: formatMetric(toAcknowledge),
      accent: isReliable && (toAcknowledge ?? 0) > 0,
      onClick: onSelectToAcknowledge,
    },
  ];

  return (
    <section aria-label="Activity summary" className="w-full py-4 border-b border-[#2D3025]/12">
      <div className="grid grid-cols-3 divide-x divide-[#2D3025]/12">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={item.onClick}
            disabled={!item.onClick}
            className="min-h-[60px] px-2 sm:px-4 py-1 text-left flex flex-col justify-between gap-1 hover:bg-[#2D3025]/[0.025] transition-colors rounded-lg disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]/30"
          >
            <span
              className={`font-serif text-[26px] sm:text-[30px] leading-none font-semibold tabular-nums ${
                item.accent ? 'text-[#800020]' : 'text-[#2D3025]'
              }`}
            >
              {item.value}
            </span>
            <span className="text-[12px] sm:text-[13px] leading-snug text-[#2D3025]/68 font-medium">
              {item.label}
            </span>
          </button>
        ))}
      </div>
      {!isReliable && (
        <p className="mt-2.5 text-[12.5px] text-[#2D3025]/62 flex items-center gap-1.5">
          <AlertCircle size={14} strokeWidth={1.75} className="text-[#9A7B4F] shrink-0" aria-hidden="true" />
          <span>{copy.countersUnavailableNotice}</span>
        </p>
      )}
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Urgent Action Strip                                                     */
/* -------------------------------------------------------------------------- */

export interface AtelierUrgentActionStripProps {
  toAcknowledgeCount: number;
  needsAttentionCount: number;
  portalLang?: string | null;
  onAction: () => void;
}

export const AtelierUrgentActionStrip: React.FC<AtelierUrgentActionStripProps> = ({
  toAcknowledgeCount,
  needsAttentionCount,
  portalLang,
  onAction,
}) => {
  const copy = getAtelierCopy(portalLang);

  if (toAcknowledgeCount <= 0 && needsAttentionCount <= 0) return null;

  const isConfirmationUrgent = toAcknowledgeCount > 0;
  const message = isConfirmationUrgent
    ? toAcknowledgeCount === 1
      ? copy.urgentConfirmOne
      : interpolateAtelierCount(copy.urgentConfirmMany, toAcknowledgeCount)
    : needsAttentionCount === 1
      ? copy.urgentIncomingOne
      : interpolateAtelierCount(copy.urgentIncomingMany, needsAttentionCount);

  const ctaLabel = isConfirmationUrgent ? copy.urgentConfirmCta : copy.urgentIncomingCta;

  return (
    <div
      role="region"
      aria-label={ctaLabel}
      className={`mt-4 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border transition-colors ${
        isConfirmationUrgent
          ? 'bg-[#800020]/[0.06] border-[#800020]/22'
          : 'bg-[#F3EFE6] border-[#2D3025]/14'
      }`}
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        {isConfirmationUrgent ? (
          <CheckCircle2
            size={18}
            strokeWidth={1.75}
            className="text-[#800020] shrink-0 mt-0.5 sm:mt-0"
            aria-hidden="true"
          />
        ) : (
          <AlertCircle
            size={18}
            strokeWidth={1.75}
            className="text-[#9A7B4F] shrink-0 mt-0.5 sm:mt-0"
            aria-hidden="true"
          />
        )}
        <p className="text-[14px] leading-snug font-medium text-[#2D3025]">{message}</p>
      </div>
      <button
        type="button"
        onClick={onAction}
        className={`shrink-0 min-h-[44px] px-4 rounded-xl text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
          isConfirmationUrgent
            ? 'bg-[#800020] text-[#FAF9F5] hover:bg-[#6A001A]'
            : 'bg-[#2D3025] text-[#FAF9F5] hover:bg-[#1E2019]'
        }`}
      >
        <span>{ctaLabel}</span>
        <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Editorial Section Header                                                */
/* -------------------------------------------------------------------------- */

export interface AtelierSectionHeaderProps {
  title: string;
  subtitle?: string;
  count?: number | null;
  actionLabel?: string;
  onAction?: () => void;
  id?: string;
}

export const AtelierSectionHeader: React.FC<AtelierSectionHeaderProps> = ({
  title,
  subtitle,
  count,
  actionLabel,
  onAction,
  id,
}) => (
  <div id={id} className="pt-7 pb-3 border-b border-[#2D3025]/12 flex items-end justify-between gap-3">
    <div className="min-w-0">
      <div className="flex items-baseline gap-2.5">
        <h2 className="font-serif text-[21px] sm:text-[23px] leading-tight font-semibold text-[#2D3025]">
          {title}
        </h2>
        {typeof count === 'number' && (
          <span className="text-[13px] font-medium text-[#2D3025]/55 tabular-nums">
            {count}
          </span>
        )}
      </div>
      {subtitle && (
        <p className="text-[13.5px] text-[#2D3025]/68 mt-1 leading-snug">{subtitle}</p>
      )}
    </div>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="shrink-0 min-h-[44px] px-2 -mr-2 inline-flex items-center gap-1 text-[13.5px] font-medium text-[#800020] hover:text-[#5F0018] transition-colors whitespace-nowrap"
      >
        <span>{actionLabel}</span>
        <ChevronRight size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>
    )}
  </div>
);

/* -------------------------------------------------------------------------- */
/* 5. Approved Editorial Thumbnail with Photography-Free Fallback             */
/* -------------------------------------------------------------------------- */

export interface AtelierThumbnailProps {
  src: string | null;
  alt: string;
  size?: 'sm' | 'md' | 'lg';
  rounded?: 'md' | 'full';
  className?: string;
}

export const AtelierThumbnail: React.FC<AtelierThumbnailProps> = ({
  src,
  alt,
  size = 'md',
  rounded = 'md',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-11 h-11 text-[12px]'
      : size === 'lg'
        ? 'w-20 h-20 text-[16px]'
        : 'w-14 h-14 text-[13px]';

  const radius = rounded === 'full' ? 'rounded-full' : 'rounded-xl';

  if (!src || failed) {
    return (
      <div
        aria-hidden="true"
        className={`${dims} ${radius} shrink-0 bg-[#EFECE4] border border-[#2D3025]/12 flex items-center justify-center font-serif font-semibold text-[#2D3025]/65 tracking-wider select-none ${className}`}
      >
        {getAtelierInitials(alt, 'ID')}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dims} ${radius} shrink-0 object-cover bg-[#EFECE4] border border-[#2D3025]/10 ${className}`}
    />
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Zero-Pill Metadata Line                                                 */
/* -------------------------------------------------------------------------- */

export interface AtelierMetaLineProps {
  items: Array<string | null | undefined | false>;
  className?: string;
}

export const AtelierMetaLine: React.FC<AtelierMetaLineProps> = ({ items, className = '' }) => {
  const clean = items.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  if (clean.length === 0) return null;

  return (
    <div className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-[#2D3025]/68 ${className}`}>
      {clean.map((text, idx) => (
        <React.Fragment key={`${text}-${idx}`}>
          {idx > 0 && (
            <span aria-hidden="true" className="text-[#2D3025]/30">
              ·
            </span>
          )}
          <span>{text}</span>
        </React.Fragment>
      ))}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. Calm Editorial Empty / Offline / Notice Surface                         */
/* -------------------------------------------------------------------------- */

export interface AtelierNoticeSurfaceProps {
  title: string;
  body: string;
  tone?: 'neutral' | 'offline' | 'warning';
  actionLabel?: string;
  onAction?: () => void;
}

export const AtelierNoticeSurface: React.FC<AtelierNoticeSurfaceProps> = ({
  title,
  body,
  tone = 'neutral',
  actionLabel,
  onAction,
}) => {
  const toneClasses =
    tone === 'warning'
      ? 'bg-[#800020]/[0.04] border-[#800020]/18'
      : tone === 'offline'
        ? 'bg-[#F3EFE6] border-[#9A7B4F]/28'
        : 'bg-[#F6F4EE] border-[#2D3025]/10';

  return (
    <div className={`rounded-2xl border px-5 py-5 space-y-2 ${toneClasses}`}>
      <div className="flex items-start gap-2.5">
        {tone === 'offline' && (
          <WifiOff size={17} strokeWidth={1.75} className="text-[#9A7B4F] shrink-0 mt-0.5" aria-hidden="true" />
        )}
        {tone === 'warning' && (
          <AlertCircle size={17} strokeWidth={1.75} className="text-[#800020] shrink-0 mt-0.5" aria-hidden="true" />
        )}
        <div className="space-y-1 min-w-0">
          <h3 className="font-serif text-[17px] font-semibold text-[#2D3025] leading-snug">
            {title}
          </h3>
          <p className="text-[14px] text-[#2D3025]/70 leading-relaxed">{body}</p>
        </div>
      </div>
      {actionLabel && onAction && (
        <div className="pt-1">
          <button
            type="button"
            onClick={onAction}
            className="min-h-[44px] px-4 rounded-xl bg-[#2D3025] text-[#FAF9F5] text-[13.5px] font-medium hover:bg-[#1E2019] transition-colors"
          >
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
};
