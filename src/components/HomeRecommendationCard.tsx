/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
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

async function isUrlPresentInBrowserCache(url: string): Promise<boolean> {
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
}: HomeRecommendationCardProps) {
  const rawImage = typeof item.image === 'string' ? item.image.trim() : '';
  const directCandidate = rawImage && !isGovernedStoragePath(rawImage)
    ? (getOptimizedImageUrl(rawImage) || getDirectStaticImageUrl(rawImage))
    : '';

  const [resolvedImgSrc, setResolvedImgSrc] = useState<string>(() => {
    if (!rawImage) return '';
    if (isGovernedStoragePath(rawImage)) return '';
    if (lowSignalMode && isRemoteHttpUrl(directCandidate)) return '';
    return directCandidate;
  });
  const [imageState, setImageState] = useState<'ready' | 'checking' | 'fallback'>(() => {
    if (!rawImage) return 'fallback';
    if (isGovernedStoragePath(rawImage)) return lowSignalMode ? 'fallback' : 'checking';
    if (!directCandidate) return 'fallback';
    if (lowSignalMode && isRemoteHttpUrl(directCandidate)) return 'checking';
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

    if (isLocallyAvailableUrl(candidate) || !lowSignalMode) {
      setResolvedImgSrc(candidate);
      setImageState('ready');
      return;
    }

    // In low-signal mode for a remote URL, prefer the approved image if already cached locally.
    setImageState('checking');
    isUrlPresentInBrowserCache(candidate).then((cached) => {
      if (!active) return;
      if (cached) {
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

  // Compact, text-led editorial fallback when no approved image is displayable locally or from cache.
  if (imageState === 'fallback' || (!resolvedImgSrc && imageState !== 'checking')) {
    return (
      <article
        data-testid={`${testIdPrefix}-rec-card-${item.id}`}
        data-card-mode="text-fallback"
        onClick={interactiveCard ? handleCardSelect : undefined}
        onKeyDown={interactiveCard ? handleCardKeyDown : undefined}
        role={interactiveCard ? 'button' : undefined}
        tabIndex={interactiveCard ? 0 : undefined}
        className={`w-full rounded-[14px] bg-[#FAF9F5] border border-[#E2DFD6] p-5 text-left shadow-[0_2px_12px_rgba(29,31,25,0.05)] ${
          interactiveCard ? 'cursor-pointer active:scale-[0.995] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 pt-0.5">
            {categoryRegion && (
              <p
                data-testid="home-card-meta"
                className="text-[11px] font-sans font-semibold tracking-[0.14em] uppercase text-[#5A584F] leading-snug"
              >
                {categoryRegion}
              </p>
            )}
            {clinicBadgeLabel && (
              <span
                data-testid="clinic-onboarding-badge"
                className={`mt-1.5 inline-flex items-center px-2 py-0.5 rounded-md text-[10.5px] font-sans font-semibold border ${
                  item.medicalClinic?.onboardingStatus === 'verified_partner'
                    ? 'bg-[#E8F1E9] text-[#1E4620] border-[#C5DEC7]'
                    : 'bg-[#F5EFE2] text-[#7A4B12] border-[#DFD2B8]'
                }`}
              >
                {clinicBadgeLabel}
              </span>
            )}
            <h3
              data-testid="home-card-title"
              className="font-serif text-[25px] leading-[1.12] font-bold tracking-[-0.015em] text-[#1D1F19] mt-1.5 line-clamp-2"
            >
              {title}
            </h3>
          </div>
          <MiniMoodGrid
            variant="home"
            coordinateX={item.coordinateX}
            coordinateY={item.coordinateY}
            language={language}
            className="shrink-0"
          />
        </div>

        {editorialSentence && (
          <p
            data-testid="home-card-editorial"
            className="font-serif text-[14.5px] leading-[1.36] text-[#23251E] mt-2.5 line-clamp-3"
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
      </article>
    );
  }

  return (
    <article
      data-testid={`${testIdPrefix}-rec-card-${item.id}`}
      data-card-mode="photo"
      onClick={interactiveCard ? handleCardSelect : undefined}
      onKeyDown={interactiveCard ? handleCardKeyDown : undefined}
      role={interactiveCard ? 'button' : undefined}
      tabIndex={interactiveCard ? 0 : undefined}
      className={`w-full text-left ${
        interactiveCard ? 'cursor-pointer active:scale-[0.995] transition-transform rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]' : ''
      }`}
    >
      {/* Dominant Approved Photograph with Modest Rounded Corners & Lower-Right Mood Orbit */}
      <div className="relative w-full aspect-[16/12.2] rounded-[14px] overflow-hidden bg-[#EAE6DC] border border-[#23251E]/10 shadow-[0_2px_10px_rgba(29,31,25,0.06)]">
        {resolvedImgSrc && (
          <img
            src={resolvedImgSrc}
            alt={title}
            loading={isCenter ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => {
              setResolvedImgSrc('');
              setImageState('fallback');
            }}
            className="w-full h-full object-cover object-center select-none pointer-events-none"
          />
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
