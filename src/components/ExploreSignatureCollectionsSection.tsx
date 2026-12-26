/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Compass, X } from 'lucide-react';
import { EditorialCollection, EditorialPillar, Recommendation } from '../types';
import {
  getLocalizedCollectionSubtitle,
  getLocalizedCollectionTitle,
  getLocalizedPillarLabelsForCollection,
} from '../lib/editorialCollectionService';
import { getApprovedPrimaryMedia } from '../lib/recommendationMediaService';
import { getOptimizedImageUrl } from '../utils/assetHelper';
import { LazyImage } from './LazyImage';
import { SupportedPlannerLang, normalizePlannerLang } from '../lib/plannerLocalization';
import { CompanionHelpButton } from './travellersCompanion/CompanionHelpButton';
import { CarouselIndicator } from './CarouselIndicator';
import { HorizontalScrollNav } from './HorizontalScrollNav';

export const SIGNATURE_COLLECTION_FEATURED_IDS = [
  'EC-006',
  'EC-007',
  'EC-008',
  'EC-009',
  'EC-010',
] as const;

interface ExploreSignatureCollectionsSectionProps {
  collections: EditorialCollection[];
  knownPillars?: EditorialPillar[];
  allRecommendations: Recommendation[];
  language: string;
  lowSignalMode?: boolean;
  onSelectCollection: (collection: EditorialCollection) => void;
}

const SECTION_COPY: Record<
  SupportedPlannerLang,
  {
    eyebrow: string;
    heading: string;
    viewAll: string;
    allCollectionsTitle: string;
    allPillars: string;
    stopsCount: (n: number) => string;
    closeLabel: string;
  }
> = {
  en: {
    eyebrow: 'CURATED BY IDEMO',
    heading: 'Signature Collections',
    viewAll: 'View All Collections',
    allCollectionsTitle: 'All Collections',
    allPillars: 'All',
    stopsCount: (n) => `${n} ${n === 1 ? 'experience' : 'experiences'}`,
    closeLabel: 'Close collections',
  },
  sr: {
    eyebrow: 'ODABIR IDEMO UREDNIŠTVA',
    heading: 'Prepoznatljive kolekcije',
    viewAll: 'Sve kolekcije',
    allCollectionsTitle: 'Sve kolekcije',
    allPillars: 'Sve',
    stopsCount: (n) => `${n} iskustava`,
    closeLabel: 'Zatvori kolekcije',
  },
  hu: {
    eyebrow: 'AZ IDEMO VÁLOGATÁSA',
    heading: 'Kiemelt válogatások',
    viewAll: 'Összes válogatás',
    allCollectionsTitle: 'Összes válogatás',
    allPillars: 'Összes',
    stopsCount: (n) => `${n} élmény`,
    closeLabel: 'Válogatások bezárása',
  },
  de: {
    eyebrow: 'VON IDEMO KURATIERT',
    heading: 'Signature-Kollektionen',
    viewAll: 'Alle Kollektionen',
    allCollectionsTitle: 'Alle Kollektionen',
    allPillars: 'Alle',
    stopsCount: (n) => `${n} Erlebnisse`,
    closeLabel: 'Kollektionen schließen',
  },
  es: {
    eyebrow: 'SELECCIÓN IDEMO',
    heading: 'Colecciones insignia',
    viewAll: 'Ver todas',
    allCollectionsTitle: 'Todas las colecciones',
    allPillars: 'Todas',
    stopsCount: (n) => `${n} experiencias`,
    closeLabel: 'Cerrar colecciones',
  },
  ru: {
    eyebrow: 'ВЫБОР РЕДАКЦИИ IDEMO',
    heading: 'Авторские коллекции',
    viewAll: 'Все коллекции',
    allCollectionsTitle: 'Все коллекции',
    allPillars: 'Все',
    stopsCount: (n) => `${n} впечатлений`,
    closeLabel: 'Закрыть коллекции',
  },
  zh: {
    eyebrow: 'IDEMO 编辑严选',
    heading: '典藏精选合集',
    viewAll: '查看全部合集',
    allCollectionsTitle: '全部精选合集',
    allPillars: '全部',
    stopsCount: (n) => `${n} 项体验`,
    closeLabel: '关闭合集列表',
  },
};

export function selectFeaturedSignatureCollections(
  collections: EditorialCollection[]
): EditorialCollection[] {
  const published = (Array.isArray(collections) ? collections : []).filter(
    (c) => c && c.isPublished === true
  );
  if (published.length === 0) return [];

  const byId = new Map(published.map((c) => [String(c.id).toUpperCase(), c]));
  const featured: EditorialCollection[] = [];

  for (const id of SIGNATURE_COLLECTION_FEATURED_IDS) {
    const match = byId.get(id);
    if (match) featured.push(match);
  }

  if (featured.length > 0) {
    return featured;
  }

  // Fallback when a country publishes collections under different IDs
  return [...published]
    .sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100))
    .slice(0, 5);
}

export function resolveCollectionCardMedia(
  collection: EditorialCollection,
  allRecommendations: Recommendation[]
): { primarySrc: string; fallbackSrc: string } {
  const canonicalHero = collection.heroImage ? getOptimizedImageUrl(collection.heroImage) : '';
  const collectionCountry = String(collection.countryCode || '').trim().toUpperCase();
  const firstId = collection.recommendationIds?.[0];
  let recFallback = '';
  if (firstId) {
    const rec = allRecommendations.find((r) => {
      if (String(r.id) !== String(firstId)) return false;
      const recCountry = String(r.countryCode || '').trim().toUpperCase();
      if (collectionCountry && recCountry && recCountry !== collectionCountry) return false;
      const rawStatus = String((r as any).editorialStatus || (r as any).publicationStatus || (r as any).status || '').trim().toLowerCase();
      if ((r as any).isDraft === true || rawStatus === 'draft' || rawStatus === 'archived' || rawStatus === 'rejected') {
        return false;
      }
      return true;
    });
    if (rec) {
      recFallback = getOptimizedImageUrl(
        getApprovedPrimaryMedia(String(rec.id), rec.image, rec.mediaApproval ?? null)
      );
    }
  }

  if (canonicalHero) {
    return {
      primarySrc: canonicalHero,
      fallbackSrc: recFallback && recFallback !== canonicalHero ? recFallback : '',
    };
  }

  return {
    primarySrc: recFallback,
    fallbackSrc: '',
  };
}

export const ExploreSignatureCollectionsSection: React.FC<
  ExploreSignatureCollectionsSectionProps
> = ({
  collections,
  knownPillars,
  allRecommendations,
  language,
  lowSignalMode = false,
  onSelectCollection,
}) => {
  const safeLang = normalizePlannerLang(language);
  const copy = SECTION_COPY[safeLang] || SECTION_COPY.en;
  const [showAllModal, setShowAllModal] = useState(false);
  const [selectedPillarCode, setSelectedPillarCode] = useState<string>('all');
  const [activeCollectionIdx, setActiveCollectionIdx] = useState(0);
  const collectionsTrackRef = useRef<HTMLDivElement | null>(null);
  const collectionCardRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const publishedCollections = useMemo(
    () =>
      (Array.isArray(collections) ? collections : [])
        .filter((c) => c && c.isPublished === true)
        .sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100)),
    [collections]
  );

  const featuredCollections = useMemo(
    () => selectFeaturedSignatureCollections(publishedCollections),
    [publishedCollections]
  );

  const availablePillars = useMemo(() => {
    const presentCodes = new Set<string>();
    for (const col of publishedCollections) {
      for (const code of col.pillarCodes || []) {
        presentCodes.add(code);
      }
    }
    return (knownPillars || []).filter((p) => presentCodes.has(p.code));
  }, [publishedCollections, knownPillars]);

  const modalCollections = useMemo(() => {
    if (selectedPillarCode === 'all') return publishedCollections;
    return publishedCollections.filter((c) =>
      (c.pillarCodes || []).includes(selectedPillarCode)
    );
  }, [publishedCollections, selectedPillarCode]);

  useEffect(() => {
    if (!showAllModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAllModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAllModal]);

  useEffect(() => {
    setActiveCollectionIdx(0);
    collectionsTrackRef.current?.scrollTo({ left: 0, behavior: 'auto' });
  }, [featuredCollections.length]);

  const scrollToCollectionCard = (nextIdx: number) => {
    const safeIdx = Math.max(0, Math.min(featuredCollections.length - 1, nextIdx));
    setActiveCollectionIdx(safeIdx);
    const track = collectionsTrackRef.current;
    const card = collectionCardRefs.current[safeIdx];
    if (track && card) {
      const targetLeft = Math.max(0, card.offsetLeft - 20);
      const prefersReduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      track.scrollTo({ left: targetLeft, behavior: prefersReduced ? 'auto' : 'smooth' });
    }
  };

  const handleCollectionsScroll = () => {
    const track = collectionsTrackRef.current;
    if (!track || featuredCollections.length <= 1) return;
    const maxScroll = track.scrollWidth - track.clientWidth;
    if (maxScroll <= 0) {
      setActiveCollectionIdx(0);
      return;
    }
    const ratio = track.scrollLeft / maxScroll;
    const idx = Math.max(
      0,
      Math.min(featuredCollections.length - 1, Math.round(ratio * (featuredCollections.length - 1)))
    );
    setActiveCollectionIdx((prev) => (prev === idx ? prev : idx));
  };

  // Auto-hide completely when no published collections exist for the selected country
  if (publishedCollections.length === 0) {
    return null;
  }

  return (
    <section
      data-testid="explore-signature-collections-section"
      aria-label={copy.heading}
      className="space-y-2.5 pt-1"
    >
      {/* Compact Editorial Section Header */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-[1.5px] bg-[#800020] shrink-0" />
            <span className="text-[9.5px] font-sans font-extrabold uppercase tracking-[0.2em] text-[#800020] truncate">
              {copy.eyebrow}
            </span>
          </div>
          <h2 className="font-serif text-[21px] font-bold text-[#1D1F19] leading-tight">
            {copy.heading}
          </h2>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            data-testid="explore-view-all-collections-btn"
            onClick={() => {
              setSelectedPillarCode('all');
              setShowAllModal(true);
            }}
            className="min-h-[44px] px-1 inline-flex items-center gap-1 text-[12.5px] font-sans font-semibold text-[#800020] hover:text-[#660019] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <span>{copy.viewAll}</span>
            <ChevronRight size={14} className="shrink-0" />
          </button>
          <CompanionHelpButton context="editorial_collections" className="-mr-2 shrink-0" />
        </div>
      </div>

      {/* Horizontally Swipeable Photo-Dominant Signature Cards */}
      <div
        ref={collectionsTrackRef}
        onScroll={handleCollectionsScroll}
        data-testid="explore-signature-collections-carousel"
        className="flex gap-3 overflow-x-auto pb-1.5 -mx-5 px-5 no-scrollbar snap-x snap-mandatory touch-pan-x"
      >
        {featuredCollections.map((col, idx) => {
          const title = getLocalizedCollectionTitle(col, safeLang);
          const pillars = getLocalizedPillarLabelsForCollection(col, safeLang, knownPillars);
          const { primarySrc, fallbackSrc } = resolveCollectionCardMedia(col, allRecommendations);
          const stopCount = Array.isArray(col.recommendationIds)
            ? col.recommendationIds.length
            : 0;
          const ivoryFallbackPlate = (
            <div className="w-full h-full bg-[#EFECE4] flex flex-col items-center justify-center px-4 text-center select-none">
              <Compass size={22} className="text-[#800020]/55 mb-1.5" aria-hidden="true" />
              <span className="font-serif text-[13px] font-semibold text-[#2D3025]/80 line-clamp-2 leading-snug">
                {title}
              </span>
            </div>
          );

          return (
            <button
              key={col.id}
              ref={(el) => {
                collectionCardRefs.current[idx] = el;
              }}
              type="button"
              data-testid={`explore-signature-collection-card-${col.id}`}
              onClick={() => onSelectCollection(col)}
              className="w-[224px] shrink-0 snap-start bg-[#EFECE4] border border-[#E5E3DB] hover:border-[#800020]/45 rounded-[18px] overflow-hidden text-left shadow-[0_2px_10px_rgba(29,31,25,0.06)] active:scale-[0.99] transition-all cursor-pointer"
            >
              <div className="relative w-full aspect-[4/3] bg-[#EFECE4] overflow-hidden">
                {lowSignalMode || !primarySrc ? (
                  ivoryFallbackPlate
                ) : (
                  <LazyImage
                    src={primarySrc}
                    fallbackSrc={fallbackSrc}
                    fallbackNode={ivoryFallbackPlate}
                    placeholderClassName="bg-[#EFECE4]"
                    alt={title}
                    containerClassName="w-full h-full"
                    className="w-full h-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#1D1F19]/82 via-[#1D1F19]/24 to-transparent pointer-events-none" />
                {stopCount > 0 && (
                  <span className="absolute top-2.5 right-2.5 text-[10px] font-sans font-semibold tracking-wider uppercase text-[#FAF9F5] bg-[#1D1F19]/65 backdrop-blur-xs px-2 py-0.5 rounded-md">
                    {copy.stopsCount(stopCount)}
                  </span>
                )}
                <div className="absolute inset-x-3 bottom-2.5 space-y-0.5 pointer-events-none">
                  {pillars.length > 0 && (
                    <p className="text-[9.5px] font-sans font-bold uppercase tracking-[0.14em] text-[#FAF9F5]/80 truncate">
                      {pillars.map((p) => p.label).join(' · ')}
                    </p>
                  )}
                  <h3 className="font-serif text-[17px] font-bold text-[#FAF9F5] leading-snug line-clamp-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">
                    {title}
                  </h3>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {featuredCollections.length > 1 && (
        <CarouselIndicator
          total={featuredCollections.length}
          activeIndex={activeCollectionIdx}
          onChange={scrollToCollectionCard}
          ariaLabel={copy.heading}
          compact
        />
      )}

      {/* Discreet All Published Collections Sheet */}
      {showAllModal && (
        <div
          data-testid="explore-all-collections-modal"
          className="fixed inset-0 z-[260] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => setShowAllModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={copy.allCollectionsTitle}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] max-h-[86vh] bg-[#FAF9F5] border-t sm:border border-[#E5E3DB] rounded-t-[28px] sm:rounded-[28px] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 pt-4 pb-3 border-b border-[#E5E3DB] flex items-center justify-between gap-3 bg-[#FAF9F5]">
              <div>
                <p className="text-[9.5px] font-sans font-extrabold uppercase tracking-[0.2em] text-[#800020]">
                  {copy.eyebrow}
                </p>
                <h3 className="font-serif text-[22px] font-bold text-[#1D1F19] leading-tight">
                  {copy.allCollectionsTitle} ({publishedCollections.length})
                </h3>
              </div>
              <button
                type="button"
                aria-label={copy.closeLabel}
                onClick={() => setShowAllModal(false)}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#5C5E54] hover:text-[#1D1F19] hover:bg-[#EFECE4] cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {availablePillars.length > 0 && (
              <HorizontalScrollNav
                className="border-b border-[#E5E3DB]/70 shrink-0"
                fadeBg="#FAF9F5"
                trackClassName="px-5 py-2.5 flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => setSelectedPillarCode('all')}
                  className={`min-h-[36px] px-3.5 rounded-full text-[12px] font-sans font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selectedPillarCode === 'all'
                      ? 'bg-[#800020] text-white border-[#800020]'
                      : 'bg-white text-[#2D3025] border-[#D8D3C8] hover:border-[#800020]'
                  }`}
                >
                  {copy.allPillars}
                </button>
                {availablePillars.map((pillar) => {
                  const active = selectedPillarCode === pillar.code;
                  return (
                    <button
                      key={pillar.code}
                      type="button"
                      onClick={() => setSelectedPillarCode(pillar.code)}
                      className={`min-h-[36px] px-3.5 rounded-full text-[12px] font-sans font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#800020] text-white border-[#800020]'
                          : 'bg-white text-[#2D3025] border-[#D8D3C8] hover:border-[#800020]'
                      }`}
                    >
                      {pillar.translations?.[safeLang]?.label || pillar.translations?.en?.label || pillar.code}
                    </button>
                  );
                })}
              </HorizontalScrollNav>
            )}

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 no-scrollbar">
              {modalCollections.map((col) => {
                const title = getLocalizedCollectionTitle(col, safeLang);
                const subtitle = getLocalizedCollectionSubtitle(col, safeLang);
                const pillars = getLocalizedPillarLabelsForCollection(
                  col,
                  safeLang,
                  knownPillars
                );
                const { primarySrc, fallbackSrc } = resolveCollectionCardMedia(col, allRecommendations);
                const stopCount = Array.isArray(col.recommendationIds)
                  ? col.recommendationIds.length
                  : 0;
                const thumbFallbackPlate = (
                  <div className="w-full h-full bg-[#EFECE4] flex items-center justify-center text-[#800020]/60">
                    <Compass size={18} aria-hidden="true" />
                  </div>
                );

                return (
                  <button
                    key={col.id}
                    type="button"
                    data-testid={`all-collections-item-${col.id}`}
                    onClick={() => {
                      setShowAllModal(false);
                      onSelectCollection(col);
                    }}
                    className="w-full bg-white border border-[#E5E3DB] hover:border-[#800020]/50 rounded-2xl p-3 flex items-center gap-3.5 text-left transition-colors cursor-pointer"
                  >
                    <div className="w-[82px] h-[68px] rounded-xl bg-[#EFECE4] overflow-hidden shrink-0">
                      {lowSignalMode || !primarySrc ? (
                        thumbFallbackPlate
                      ) : (
                        <LazyImage
                          src={primarySrc}
                          fallbackSrc={fallbackSrc}
                          fallbackNode={thumbFallbackPlate}
                          placeholderClassName="bg-[#EFECE4]"
                          alt={title}
                          containerClassName="w-full h-full"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        {pillars.length > 0 && (
                          <span className="text-[9.5px] font-sans font-bold uppercase tracking-[0.14em] text-[#800020] truncate">
                            {pillars.map((p) => p.label).join(' · ')}
                          </span>
                        )}
                        {stopCount > 0 && (
                          <span className="text-[10.5px] font-sans font-medium text-[#6C6A5D] shrink-0">
                            {copy.stopsCount(stopCount)}
                          </span>
                        )}
                      </div>
                      <h4 className="font-serif text-[16.5px] font-bold text-[#1D1F19] leading-snug line-clamp-1">
                        {title}
                      </h4>
                      {subtitle && (
                        <p className="text-[12px] font-sans text-[#5C5E54] leading-snug line-clamp-2">
                          {subtitle}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default ExploreSignatureCollectionsSection;
