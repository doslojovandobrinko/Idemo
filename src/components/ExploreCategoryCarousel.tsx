/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import { Category } from '../types';
import { LazyImage } from './LazyImage';

export interface ExploreCategoryDef {
  id: string;
  icon: React.ReactNode;
  label: string;
}

export interface ExploreCategoryCarouselItem {
  id: string | null;
  key: string;
  label: string;
  count: number;
  isActive: boolean;
  image: string;
  fallbackImage: string;
  icon: React.ReactNode;
}

export const APPROVED_CATEGORY_COVER_IMAGES: Record<string, string> = {
  all: '/src/assets/images/kalemegdanska_terasa_sunset_1778843501085.webp',
  [Category.WELLBEING]: '/src/assets/images/vrnjacka_banja_1778841098566.webp',
  [Category.MEDICAL]: '/src/assets/images/kozarev_clinic_facade_1778841270253.webp',
  [Category.NATURE]: '/src/assets/images/uvac_meanders_1778841048759.webp',
  [Category.HISTORY]: '/src/assets/images/manasija_monastery_1778841065960.webp',
  [Category.GASTRONOMY]: '/src/assets/images/subotica_sand_wines_1778841182776.webp',
  [Category.TRAVEL]: '/src/assets/images/sremski_karlovci_town_1778841131222.webp',
  [Category.CLUBBING]: '/src/assets/images/belgrade_splavovi_1778841081901.webp',
};

function findFirstLocalRecommendationImage(recommendations: any[], catId: string | null): string {
  if (!Array.isArray(recommendations) || recommendations.length === 0) return '';
  const match = catId
    ? recommendations.find((r) => {
        if (!r?.category || !r?.image) return false;
        const rCats =
          typeof r.category === 'string'
            ? r.category.split(',').map((s: string) => s.trim())
            : [r.category];
        return rCats.includes(catId);
      })
    : recommendations.find((r) => Boolean(r?.image));
  return typeof match?.image === 'string' ? match.image : '';
}

export function buildExploreCategoryItems(params: {
  categories: ExploreCategoryDef[];
  selectedCategory: string | null;
  getCategoryCount: (catId: string | null) => number;
  translations: Record<string, string>;
  recommendations?: any[];
}): ExploreCategoryCarouselItem[] {
  const {
    categories,
    selectedCategory,
    getCategoryCount,
    translations,
    recommendations = [],
  } = params;

  const allFallback = findFirstLocalRecommendationImage(recommendations, null);
  const items: ExploreCategoryCarouselItem[] = [
    {
      id: null,
      key: 'all',
      label: translations.all || 'All',
      count: getCategoryCount(null),
      isActive: !selectedCategory,
      image: APPROVED_CATEGORY_COVER_IMAGES.all || allFallback,
      fallbackImage: allFallback,
      icon: <Sparkles size={11} />,
    },
  ];

  for (const cat of categories) {
    const recFallback = findFirstLocalRecommendationImage(recommendations, cat.id);
    items.push({
      id: cat.id,
      key: cat.id,
      label: translations['category_' + cat.id.toLowerCase()] || cat.label,
      count: getCategoryCount(cat.id),
      isActive: selectedCategory === cat.id,
      image: APPROVED_CATEGORY_COVER_IMAGES[cat.id] || recFallback || APPROVED_CATEGORY_COVER_IMAGES.all,
      fallbackImage: recFallback,
      icon: cat.icon,
    });
  }

  return items;
}

interface ExploreCategoryCarouselProps {
  categories: ExploreCategoryDef[];
  selectedCategory: string | null;
  onSelectCategory: (catId: string | null) => void;
  getCategoryCount: (catId: string | null) => number;
  translations: Record<string, string>;
  recommendations: any[];
  lowSignalMode?: boolean;
  onLeadingCategoryChange?: (categoryKey: string) => void;
}

export const ExploreCategoryCarousel: React.FC<ExploreCategoryCarouselProps> = ({
  categories,
  selectedCategory,
  onSelectCategory,
  getCategoryCount,
  translations,
  recommendations,
  lowSignalMode = false,
  onLeadingCategoryChange,
}) => {
  const items = buildExploreCategoryItems({
    categories,
    selectedCategory,
    getCategoryCount,
    translations,
    recommendations,
  });

  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const lastLeadingKeyRef = useRef<string>('all');
  const rafRef = useRef<number | null>(null);

  const syncLeadingCategory = () => {
    const container = scrollTrackRef.current;
    if (!container || !onLeadingCategoryChange) return;

    const containerRect = container.getBoundingClientRect();
    const paddingLeft = parseFloat(window.getComputedStyle(container).paddingLeft || '0') || 0;
    const leadingEdgeX = containerRect.left + paddingLeft;

    const cards = container.querySelectorAll<HTMLButtonElement>('button[data-category-id]');
    let bestKey: string | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    cards.forEach((btn) => {
      const rect = btn.getBoundingClientRect();
      const distance = Math.abs(rect.left - leadingEdgeX);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestKey = btn.dataset.categoryId || null;
      }
    });

    if (bestKey && bestKey !== lastLeadingKeyRef.current) {
      lastLeadingKeyRef.current = bestKey;
      onLeadingCategoryChange(bestKey);
    }
  };

  const handleScroll = () => {
    if (!onLeadingCategoryChange) return;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      syncLeadingCategory();
    });
  };

  useEffect(() => {
    lastLeadingKeyRef.current = 'all';
    onLeadingCategoryChange?.('all');
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  return (
    <div className="relative" data-testid="explore-category-carousel">
      <div
        ref={scrollTrackRef}
        onScroll={handleScroll}
        role="listbox"
        aria-label={translations.categories_label || 'Categories'}
        className="flex gap-3 overflow-x-auto pb-2 pt-0.5 -mx-6 px-6 scroll-pl-6 snap-x snap-mandatory touch-pan-x items-stretch [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            role="option"
            aria-selected={item.isActive}
            data-category-id={item.id ?? 'all'}
            onClick={() => onSelectCategory(item.id)}
            className={`group shrink-0 snap-start w-[41.5vw] min-w-[152px] max-w-[172px] rounded-[20px] p-1.5 border text-left transition-all duration-200 shadow-xs active:scale-[0.97] cursor-pointer flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] min-h-[44px] ${
              item.isActive
                ? 'bg-[#800020] text-white border-[#800020] shadow-sm'
                : 'bg-white text-[#4A483D] border-[#E3E1D5] hover:border-[#C5C2B3] hover:bg-[#FAF9F5]'
            }`}
          >
            <div
              className={`w-full aspect-[3/4] rounded-[14px] overflow-hidden relative ${
                item.isActive ? 'bg-black/20' : 'bg-[#EFECE3]'
              }`}
            >
              {lowSignalMode ? (
                <div
                  className={`w-full h-full flex flex-col items-center justify-center gap-2 select-none ${
                    item.isActive ? 'bg-white/10 text-white' : 'bg-[#F6F5F2] text-[#8C8A7D]'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center ${
                      item.isActive ? 'bg-white/20 text-white' : 'bg-accent-teal/10 text-accent-teal'
                    }`}
                  >
                    {item.icon}
                  </div>
                </div>
              ) : (
                <LazyImage
                  src={item.image}
                  fallbackSrc={item.fallbackImage}
                  alt={item.label}
                  loading="eager"
                  containerClassName="w-full h-full bg-[#EFECE3]"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              )}
            </div>

            <div className="pt-2 pb-1 px-0.5 flex items-center justify-between gap-1 min-w-0">
              <div className="flex items-center gap-1 min-w-0 flex-1">
                <div
                  className={`w-4 h-4 rounded-full shrink-0 flex items-center justify-center [&>svg]:w-2.5 [&>svg]:h-2.5 ${
                    item.isActive ? 'bg-white/20 text-white' : 'bg-accent-teal/10 text-accent-teal'
                  }`}
                >
                  {item.icon}
                </div>
                <span className="text-[10px] font-extrabold uppercase tracking-[0.04em] leading-tight truncate">
                  {item.label}
                </span>
              </div>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold tabular-nums shrink-0 ${
                  item.isActive ? 'bg-white/20 text-white' : 'bg-[#EAE8DE] text-[#5C5A4D]'
                }`}
              >
                {item.count}
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
