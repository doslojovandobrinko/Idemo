/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Bookmark } from 'lucide-react';
import MiniMoodGrid from './MiniMoodGrid';
import { formatCategory, getLocalizedValue } from '../lib/utils';
import { getDirectStaticImageUrl, getOptimizedImageUrl, resolveMediaDisplayUrl } from '../utils/assetHelper';
import { getMedicalLocalizedCopy, MedicalClinicMetadata } from '../lib/medicalTourismConfig';

export interface HomeRecommendationItem {
  id: string;
  title: string;
  category?: string;
  location?: string;
  shortDescription?: string;
  description?: string;
  image?: string;
  coordinateX?: number | null;
  coordinateY?: number | null;
  translations?: Record<string, Record<string, string>>;
  medicalClinic?: MedicalClinicMetadata;
}

export interface HomeRecommendationCardProps {
  item: HomeRecommendationItem;
  isCenter: boolean;
  language: string;
  t: Record<string, string>;
  lowSignalMode?: boolean;
  onSelect?: (id: string) => void;
  /**
   * Prefix for card test IDs (defaults to 'welcome' for Home carousel; 'explore' for Explore list).
   */
  testIdPrefix?: string;
  /**
   * When true (used on Explore list), tapping anywhere on the card opens the recommendation detail.
   */
  interactiveCard?: boolean;
  /**
   * Reuses the existing likedIds / toggleLike bookmark state without creating duplicate storage.
   */
  isLiked?: boolean;
  onToggleLike?: (id: string) => void;
  triggerHaptic?: (ms?: number) => void;
}

function getSafeLocalizedText(item: HomeRecommendationItem, field: string, language: string): string {
  const raw = getLocalizedValue(item, field, language);
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed === `[${field}]`) return '';
  return trimmed;
}

/**
 * Extracts one clean, concise editorial sentence from approved recommendation copy.
 * Never fabricates text when no approved editorial copy exists.
 */
export function extractSingleEditorialSentence(text?: string | null): string {
  if (!text || typeof text !== 'string') return '';
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return '';

  // Split at the first sentence terminator (. ! ? or CJK 。 ！ ？) followed by space or end-of-string.
  // Avoid breaking on short numeric/abbreviation tokens like "St." or "19th c." where possible.
  const sentenceMatch = normalized.match(/^(.+?[.!?。！？])(?:\s|$)/);
  let sentence = sentenceMatch ? sentenceMatch[1].trim() : normalized;

  // Keep extremely long single-clause descriptions readable within ~2 mobile lines.
  if (sentence.length > 132) {
    const clipped = sentence.slice(0, 128);
    const lastBreak = Math.max(clipped.lastIndexOf(' '), clipped.lastIndexOf('，'), clipped.lastIndexOf(','));
    sentence = (lastBreak > 70 ? clipped.slice(0, lastBreak) : clipped).replace(/[,;:\-–—]+$/, '').trim() + '…';
  }

  return sentence;
}

/**
 * Formats the unboxed uppercase category · region metadata line shown beneath the photo.
 * Uses only the primary localized category and localized region when available.
 */
export function formatHomeCategoryRegion(
  item: HomeRecommendationItem,
  language: string,
  t: Record<string, string>
): string {
  const primaryCategoryRaw = (item.category || '').split(',')[0]?.trim() || '';
  const localizedCategory = primaryCategoryRaw ? formatCategory(primaryCategoryRaw, t).trim() : '';
  const localizedLocation = getSafeLocalizedText(item, 'location', language);

  if (localizedCategory && localizedLocation) {
    return `${localizedCategory} · ${localizedLocation}`;
  }
  return localizedCategory || localizedLocation || '';
}

const UVAC_SHORT_PLACE_BY_LANG: Record<string, string> = {
  en: 'Uvac',
  sr: 'Uvac',
  es: 'Uvac',
  de: 'Uvac',
  ru: 'Увац',
  zh: '乌瓦茨',
};

function isUvacRecommendation(item: HomeRecommendationItem, localizedTitle: string): boolean {
  if (String(item.id) === '1') return true;
  const normalized = `${item.title || ''} ${localizedTitle}`.toLowerCase();
  return normalized.includes('uvac') || normalized.includes('увац') || normalized.includes('乌瓦茨');
}

/**
 * Formats the localized oxblood discovery action text (without trailing arrow).
 * - For Uvac: "Discover Uvac" in English (and localized equivalents across all 6 languages).
 * - For other short place names: localized "Discover {place}".
 * - For long destination names: concise localized fallback such as "Explore".
 */
export function formatHomeDiscoveryAction(
  item: HomeRecommendationItem,
  language: string,
  t: Record<string, string>
): string {
  const shortFallback = (t.home_discover_short || 'Explore').trim();
  const placeTemplate = (t.home_discover_place || 'Discover {place}').trim();
  const localizedTitle = getSafeLocalizedText(item, 'title', language);

  if (isUvacRecommendation(item, localizedTitle)) {
    const uvacPlace = UVAC_SHORT_PLACE_BY_LANG[language] || 'Uvac';
    return placeTemplate.replace('{place}', uvacPlace);
  }

  // Only use "Discover {place}" when the actual destination title itself is concise
  // (never truncate prefixes like "Medical Package: ..." into "Discover Medical Package").
  const hasColonOrParen = /[(:–—]/.test(localizedTitle);
  const isCjk = language === 'zh';
  const wordCount = localizedTitle ? localizedTitle.split(/\s+/).filter(Boolean).length : 0;
  const isShortPlaceName =
    !hasColonOrParen &&
    (isCjk
      ? localizedTitle.length >= 2 && localizedTitle.length <= 6
      : localizedTitle.length >= 2 && localizedTitle.length <= 15 && wordCount <= 2);

  if (isShortPlaceName && placeTemplate.includes('{place}')) {
    return placeTemplate.replace('{place}', localizedTitle);
  }

  return shortFallback;
}

function isLocallyAvailableUrl(url: string): boolean {
  return (
    url.startsWith('blob:') ||
    url.startsWith('data:') ||
    (url.startsWith('/') && !url.startsWith('//'))
  );
}

function isRemoteHttpUrl(url: string): boolean {
  return url.startsWith('http://') || url.startsWith('https://');
}

function isGovernedStoragePath(raw: string): boolean {
  const trimmed = raw.trim();
  return (
    trimmed.startsWith('recommendation-media/') ||
    trimmed.startsWith('/recommendation-media/') ||
    trimmed.startsWith('recommendations/') ||
    trimmed.startsWith('/recommendations/')
  );
}

const SESSION_LOADED_APPROVED_IMAGES = new Set<string>();

export function markApprovedImageLoaded(url?: string | null): void {
  if (!url || typeof url !== 'string') return;
  const trimmed = url.trim();
  if (trimmed) SESSION_LOADED_APPROVED_IMAGES.add(trimmed);
}

export function isApprovedImageSessionCached(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  return SESSION_LOADED_APPROVED_IMAGES.has(url.trim());
}

export async function isUrlPresentInBrowserCache(url: string): Promise<boolean> {
  if (isApprovedImageSessionCached(url)) return true;
  if (typeof window === 'undefined' || !('caches' in window)) return false;
  try {
    const exact = await window.caches.match(url);
    if (exact) return true;
    const relaxed = await window.caches.match(url, { ignoreSearch: true });
    return Boolean(relaxed);
  } catch {
    return false;
  }
}

export default function HomeRecommendationCard({
  item,
  isCenter,
  language,
  t,
  lowSignalMode = false,
  onSelect,
  testIdPrefix = 'welcome',
  interactiveCard = false,
  isLiked = false,
  onToggleLike,
  triggerHaptic,
}: HomeRecommendationCardProps) {
  const rawImage = typeof item.image === 'string' ? item.image.trim() : '';
  const directCandidate = rawImage && !isGovernedStoragePath(rawImage)
    ? (getOptimizedImageUrl(rawImage) || getDirectStaticImageUrl(rawImage))
    : '';

  const [resolvedImgSrc, setResolvedImgSrc] = useState<string>(() => {
    if (!rawImage) return '';
    if (isGovernedStoragePath(rawImage)) return '';
    if (lowSignalMode && isRemoteHttpUrl(directCandidate) && !isApprovedImageSessionCached(directCandidate)) return '';
    return directCandidate;
  });
  const [imageState, setImageState] = useState<'ready' | 'checking' | 'fallback'>(() => {
    if (!rawImage) return 'fallback';
    if (isGovernedStoragePath(rawImage)) return lowSignalMode ? 'fallback' : 'checking';
    if (!directCandidate) return 'fallback';
    if (lowSignalMode && isRemoteHttpUrl(directCandidate) && !isApprovedImageSessionCached(directCandidate)) return 'checking';
    return 'ready';
  });

  useEffect(() => {
    let active = true;

    if (!rawImage) {
      setResolvedImgSrc('');
      setImageState('fallback');
      return;
    }

    if (isGovernedStoragePath(rawImage)) {
      if (lowSignalMode) {
        // Avoid adding network requests while in low-signal mode unless already cached.
        setResolvedImgSrc('');
        setImageState('fallback');
        return;
      }

      setImageState('checking');
      resolveMediaDisplayUrl(rawImage)
        .then((url) => {
          if (!active) return;
          if (url) {
            setResolvedImgSrc(url);
            setImageState('ready');
          } else {
            setResolvedImgSrc('');
            setImageState('fallback');
          }
        })
        .catch(() => {
          if (!active) return;
          setResolvedImgSrc('');
          setImageState('fallback');
        });

      return () => {
        active = false;
      };
    }

    const candidate = getOptimizedImageUrl(rawImage) || getDirectStaticImageUrl(rawImage);
    if (!candidate) {
      setResolvedImgSrc('');
      setImageState('fallback');
      return;
    }

    if (isLocallyAvailableUrl(candidate) || !lowSignalMode || isApprovedImageSessionCached(candidate)) {
      setResolvedImgSrc(candidate);
      setImageState('ready');
      return;
    }

    // In low-signal mode for a remote URL, prefer the approved image if already cached locally.
    setImageState('checking');
    isUrlPresentInBrowserCache(candidate).then((cached) => {
      if (!active) return;
      if (cached) {
        markApprovedImageLoaded(candidate);
        setResolvedImgSrc(candidate);
        setImageState('ready');
      } else {
        setResolvedImgSrc('');
        setImageState('fallback');
      }
    });

    return () => {
      active = false;
    };
  }, [rawImage, lowSignalMode]);

  const title = getSafeLocalizedText(item, 'title', language);
  const categoryRegion = formatHomeCategoryRegion(item, language, t);
  const editorialSource =
    getSafeLocalizedText(item, 'shortDescription', language) ||
    getSafeLocalizedText(item, 'description', language);
  const editorialSentence = extractSingleEditorialSentence(editorialSource);
  const discoveryLabel = formatHomeDiscoveryAction(item, language, t);
  const medicalCopy = item.medicalClinic ? getMedicalLocalizedCopy(language) : null;
  const clinicBadgeLabel = item.medicalClinic
    ? item.medicalClinic.onboardingStatus === 'verified_partner'
      ? medicalCopy?.verifiedPartnerBadge
      : medicalCopy?.compactPendingBadge
    : null;

  const handleDiscoveryClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (isCenter && onSelect) {
      e.stopPropagation();
      onSelect(item.id);
    }
  };

  const handleCardSelect = () => {
    if (interactiveCard && onSelect) {
      onSelect(item.id);
    }
  };

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!interactiveCard || !onSelect) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(item.id);
    }
  };

  const isFallbackFrame = imageState === 'fallback' || (!resolvedImgSrc && imageState !== 'checking');
  const lowSignalCaption =
    language === 'sr'
      ? 'Sačuvan prikaz pri slabom signalu'
      : language === 'hu'
      ? 'Alacsony jelerősségű nézet'
      : language === 'de'
      ? 'Datenspar-Ansicht aktiv'
      : language === 'es'
      ? 'Vista preservada sin señal'
      : language === 'ru'
      ? 'Режим слабого сигнала'
      : language === 'zh'
      ? '弱信号精简视图'
      : 'Low-Signal Editorial Plate';

  return (
    <article
      data-testid={`${testIdPrefix}-rec-card-${item.id}`}
      data-card-mode={isFallbackFrame ? 'text-fallback' : 'photo'}
      onClick={interactiveCard ? handleCardSelect : undefined}
      onKeyDown={interactiveCard ? handleCardKeyDown : undefined}
      role={interactiveCard ? 'button' : undefined}
      tabIndex={interactiveCard ? 0 : undefined}
      className={`w-full text-left ${
        interactiveCard ? 'cursor-pointer active:scale-[0.995] transition-transform rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]' : ''
      }`}
    >
      {/* Dominant Approved Photograph (or Stable Branded Ivory Frame in Low-Signal Mode — Zero Height Collapse) */}
      <div
        className={`relative w-full aspect-[16/12.2] rounded-[14px] overflow-hidden border shadow-[0_2px_10px_rgba(29,31,25,0.06)] ${
          isFallbackFrame
            ? 'bg-[#F3EFE6] border-[#DED9CD]'
            : 'bg-[#EAE6DC] border-[#23251E]/10'
        }`}
      >
        {!isFallbackFrame && resolvedImgSrc ? (
          <img
            src={resolvedImgSrc}
            alt={title}
            loading={isCenter ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            draggable={false}
            onLoad={() => markApprovedImageLoaded(resolvedImgSrc)}
            onError={() => {
              setResolvedImgSrc('');
              setImageState('fallback');
            }}
            className="w-full h-full object-cover object-center select-none pointer-events-none"
          />
        ) : isFallbackFrame ? (
          <div className="w-full h-full flex flex-col items-center justify-center px-6 text-center select-none">
            <span aria-hidden="true" className="text-[28px] font-serif text-[#800020]/35 leading-none">✦</span>
            {categoryRegion && (
              <span className="mt-2.5 text-[10.5px] font-sans font-semibold uppercase tracking-[0.18em] text-[#5A584F]">
                {categoryRegion}
              </span>
            )}
            <span className="mt-2 text-[10px] font-sans tracking-[0.08em] text-[#7D7A6E]">
              {lowSignalCaption}
            </span>
          </div>
        ) : null}

        {typeof onToggleLike === 'function' && (
          <button
            type="button"
            data-testid={`${testIdPrefix}-rec-bookmark-${item.id}`}
            aria-label={isLiked ? (t.bookmark_remove || 'Remove from saved') : (t.bookmark_save || 'Save experience')}
            aria-pressed={isLiked}
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              triggerHaptic?.(8);
              onToggleLike(item.id);
            }}
            className="absolute top-1.5 right-1.5 z-20 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] rounded-full"
          >
            <span
              className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-xs border shadow-[0_2px_8px_rgba(29,31,25,0.14)] transition-all active:scale-95 ${
                isLiked
                  ? 'bg-[#800020] text-[#FAF9F5] border-[#800020]'
                  : 'bg-[#FAF9F5]/88 text-[#2D3025] border-[#23251E]/15 hover:text-[#800020]'
              }`}
            >
              <Bookmark size={16} strokeWidth={2} className={isLiked ? 'fill-current' : ''} aria-hidden="true" />
            </span>
          </button>
        )}

        <MiniMoodGrid
          variant="home"
          coordinateX={item.coordinateX}
          coordinateY={item.coordinateY}
          language={language}
          className="absolute bottom-2.5 right-2.5 z-10"
        />
      </div>

      {/* Editorial Copy on Existing Home Ivory Background */}
      <div className="pt-2.5 pr-1">
        {categoryRegion && (
          <p
            data-testid="home-card-meta"
            className="text-[11px] font-sans font-semibold tracking-[0.14em] uppercase text-[#5A584F] truncate leading-snug"
          >
            {categoryRegion}
          </p>
        )}

        {clinicBadgeLabel && (
          <div className="mt-1">
            <span
              data-testid="clinic-onboarding-badge"
              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10.5px] font-sans font-semibold border ${
                item.medicalClinic?.onboardingStatus === 'verified_partner'
                  ? 'bg-[#E8F1E9] text-[#1E4620] border-[#C5DEC7]'
                  : 'bg-[#F5EFE2] text-[#7A4B12] border-[#DFD2B8]'
              }`}
            >
              {clinicBadgeLabel}
            </span>
          </div>
        )}

        <h3
          data-testid="home-card-title"
          className="font-serif text-[26px] leading-[1.08] font-bold tracking-[-0.02em] text-[#1D1F19] mt-0.5 line-clamp-2"
        >
          {title}
        </h3>

        {editorialSentence && (
          <p
            data-testid="home-card-editorial"
            className="font-serif text-[14.5px] leading-[1.34] text-[#23251E] mt-1 line-clamp-2"
          >
            {editorialSentence}
          </p>
        )}

        <div className="mt-1">
          <button
            type="button"
            data-testid="home-card-action"
            onClick={handleDiscoveryClick}
            className="inline-flex items-center gap-1.5 min-h-[44px] -my-1.5 -ml-1 px-1 text-[15px] font-sans font-bold text-[#800020] hover:text-[#5E0017] active:opacity-75 transition-opacity"
          >
            <span>{discoveryLabel}</span>
            <span aria-hidden="true" className="text-[16px] font-semibold leading-none">→</span>
          </button>
        </div>
      </div>
    </article>
  );
}
