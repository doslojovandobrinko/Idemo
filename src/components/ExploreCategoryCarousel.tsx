/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import { Category } from '../types';
import type { CountryId } from '../config/countries';
import { LazyImage } from './LazyImage';
import { HorizontalScrollNav } from './HorizontalScrollNav';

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
  [Category.MADE_IN_SERBIA]: '/media/made-in-serbia/made_in_serbia_tile.jpg',
};

export const MONTENEGRO_CATEGORY_COVER_IMAGES: Record<string, string> = {
  all: '/assets/countries/montenegro/me-boka-01.jpg',
  [Category.GASTRONOMY]: '/assets/countries/montenegro/me-skadar-02.jpg',
  [Category.HISTORY]: '/assets/countries/montenegro/me-budva-02.jpg',
  [Category.MADE_IN_SERBIA]: '/media/made-in-montenegro/made_in_montenegro_tile.jpg',
  [Category.NATURE]: '/assets/countries/montenegro/me-durmitor-01.jpg',
  [Category.WELLBEING]: '/assets/countries/montenegro/me-budva-01.jpg',
  [Category.MEDICAL]: '/assets/countries/montenegro/me-boka-05.jpg',
  [Category.TRAVEL]: '/assets/countries/montenegro/me-lovcen-04.jpg',
  [Category.CLUBBING]: '/assets/countries/montenegro/me-boka-05.jpg',
};

export const CROATIA_CATEGORY_COVER_IMAGES: Record<string, string> = {
  all: '/assets/countries/croatia/hr-dubrovnik-01.jpg',
  [Category.GASTRONOMY]: '/assets/countries/croatia/hr-istria-03.jpg',
  [Category.HISTORY]: '/assets/countries/croatia/hr-split-01.jpg',
  [Category.MADE_IN_SERBIA]: '/media/made-in-croatia/made_in_croatia_tile.jpg',
  [Category.NATURE]: '/assets/countries/croatia/hr-zadar-01.jpg',
  [Category.WELLBEING]: '/assets/countries/croatia/hr-kvarner-04.jpg',
  [Category.MEDICAL]: '/assets/countries/croatia/hr-kvarner-01.jpg',
  [Category.TRAVEL]: '/assets/countries/croatia/hr-zadar-03.jpg',
  [Category.CLUBBING]: '/assets/countries/croatia/hr-split-03.jpg',
};

export const HUNGARY_CATEGORY_COVER_IMAGES: Record<string, string> = {
  all: '/assets/countries/hungary/hu-budapest-01.jpg',
  [Category.GASTRONOMY]: '/assets/countries/hungary/hu-tokaj-01.jpg',
  [Category.HISTORY]: '/assets/countries/hungary/hu-gyor-01.jpg',
  [Category.MADE_IN_SERBIA]: '/media/made-in-hungary/made_in_hungary_tile.jpg',
  [Category.NATURE]: '/assets/countries/hungary/hu-balaton-01.jpg',
  [Category.WELLBEING]: '/assets/countries/hungary/hu-balaton-03.jpg',
  [Category.MEDICAL]: '/assets/countries/hungary/hu-budapest-02.jpg',
  [Category.TRAVEL]: '/assets/countries/hungary/hu-eger-03.jpg',
  [Category.CLUBBING]: '/assets/countries/hungary/hu-budapest-03.jpg',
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
  countryId?: CountryId;
}): ExploreCategoryCarouselItem[] {
  const {
    categories,
    selectedCategory,
    getCategoryCount,
    translations,
    recommendations = [],
    countryId = 'serbia',
  } = params;

  const isBuiltInFourCountry =
    countryId === 'serbia' ||
    countryId === 'montenegro' ||
    countryId === 'croatia' ||
    countryId === 'hungary';
  const coverMap: Record<string, string> =
    countryId === 'serbia'
      ? APPROVED_CATEGORY_COVER_IMAGES
      : countryId === 'montenegro'
        ? MONTENEGRO_CATEGORY_COVER_IMAGES
        : countryId === 'croatia'
          ? CROATIA_CATEGORY_COVER_IMAGES
          : countryId === 'hungary'
            ? HUNGARY_CATEGORY_COVER_IMAGES
            : {};
  const allFallback = findFirstLocalRecommendationImage(recommendations, null);
  const items: ExploreCategoryCarouselItem[] = [
    {
      id: null,
      key: 'all',
      label: translations.all || 'All',
      count: getCategoryCount(null),
      isActive: !selectedCategory,
      image: coverMap.all || allFallback,
      fallbackImage: allFallback,
      icon: <Sparkles size={11} />,
    },
  ];

  for (const cat of categories) {
    const count = getCategoryCount(cat.id);
    if (cat.id === Category.MADE_IN_SERBIA && !isBuiltInFourCountry && count === 0) {
      continue;
    }
    const recFallback = findFirstLocalRecommendationImage(recommendations, cat.id);
    const resolvedLabel =
      cat.id === Category.MADE_IN_SERBIA
        ? cat.label
        : translations['category_' + cat.id.toLowerCase()] || cat.label;
    items.push({
      id: cat.id,
      key: cat.id,
      label: resolvedLabel,
      count,
      isActive: selectedCategory === cat.id,
      image: coverMap[cat.id] || recFallback || coverMap.all || allFallback,
      fallbackImage: recFallback || allFallback,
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
  countryId?: CountryId;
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
  countryId = 'serbia',
  onLeadingCategoryChange,
}) => {
  const items = buildExploreCategoryItems({
    categories,
    selectedCategory,
    getCategoryCount,
    translations,
    recommendations,
    countryId,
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
    <HorizontalScrollNav
      className="-mx-4"
      trackRef={scrollTrackRef}
      onScroll={handleScroll}
      role="listbox"
      ariaLabel={translations.categories_label || 'Categories'}
      testId="explore-category-carousel"
      fadeBg="#FAF9F5"
      trackClassName="flex gap-2 pb-1 pt-0.5 px-4 scroll-pl-4 snap-x snap-proximity touch-pan-x items-stretch"
    >
        {items.map((item) => {
          const fallbackGraphic = (
            <div
              className={`w-full h-full flex items-center justify-center select-none ${
                item.isActive ? 'bg-[#800020]/[0.08] text-[#800020]' : 'bg-[#EFECE3] text-[#6E6C60]'
              }`}
              aria-hidden="true"
            >
              <span className="[&>svg]:w-4 [&>svg]:h-4">{item.icon}</span>
            </div>
          );

          return (
            <button
              key={item.key}
              type="button"
              role="option"
              aria-selected={item.isActive}
              data-category-id={item.id ?? 'all'}
              onClick={() => onSelectCategory(item.id)}
              className={`group shrink-0 snap-start w-[102px] h-[62px] rounded-[10px] overflow-hidden border text-left transition-all duration-150 active:scale-[0.98] cursor-pointer flex flex-col bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] ${
                item.isActive
                  ? 'border-[#800020] ring-1 ring-[#800020]/70 shadow-[0_1px_3px_rgba(128,0,32,0.12)]'
                  : 'border-[#E2DFD6] hover:border-[#C9C4B6]'
              }`}
            >
              <div className="w-full h-[38px] overflow-hidden relative shrink-0 bg-[#EFECE3]">
                {lowSignalMode ? (
                  fallbackGraphic
                ) : (
                  <LazyImage
                    src={item.image}
                    fallbackSrc={item.fallbackImage}
                    fallbackNode={fallbackGraphic}
                    alt=""
                    loading="eager"
                    containerClassName="w-full h-full bg-[#EFECE3]"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                )}
              </div>

              <div className="h-[24px] px-1.5 flex items-center justify-between gap-1 bg-white min-w-0 shrink-0">
                <span
                  className={`text-[11.5px] font-semibold leading-none truncate ${
                    item.isActive ? 'text-[#800020]' : 'text-[#2D3025]'
                  }`}
                >
                  {item.label}
                </span>
                <span className="text-[11px] font-medium tabular-nums leading-none text-[#6E6C60] shrink-0">
                  {item.count}
                </span>
              </div>
            </button>
          );
        })}
    </HorizontalScrollNav>
  );
};
