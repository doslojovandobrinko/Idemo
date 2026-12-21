/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, Check } from 'lucide-react';
import type { CountryId } from '../config/countries';
import {
  MadeInSerbiaProducer,
  MadeInCountryRegionId,
  getLocalizedProducerFields,
  getMadeInCountryCopy,
  getMadeInCountryRegionOrder,
} from '../lib/madeInSerbiaConfig';
import { getOptimizedImageUrl } from '../utils/assetHelper';
import { CompanionHelpButton } from './travellersCompanion/CompanionHelpButton';

interface MadeInSerbiaCategoryViewProps {
  producers: MadeInSerbiaProducer[];
  selectedRegion: MadeInCountryRegionId;
  onSelectRegion: (region: MadeInCountryRegionId) => void;
  onSelectProducer: (producerId: string) => void;
  onBackToExplore: () => void;
  language: string;
  lowSignalMode?: boolean;
  countryId?: CountryId;
}

export const MadeInSerbiaCategoryView: React.FC<MadeInSerbiaCategoryViewProps> = ({
  producers,
  selectedRegion,
  onSelectRegion,
  onSelectProducer,
  onBackToExplore,
  language,
  lowSignalMode = false,
  countryId = 'serbia',
}) => {
  const copy = useMemo(() => getMadeInCountryCopy(language, countryId), [language, countryId]);
  const regionOrder = useMemo(() => getMadeInCountryRegionOrder(countryId), [countryId]);
  const [regionMenuOpen, setRegionMenuOpen] = useState(false);

  const publishedProducers = useMemo(
    () => producers.filter((p) => p.publicationStatus === 'published'),
    [producers]
  );

  const availableRegionIds = useMemo(() => {
    const present = new Set<MadeInCountryRegionId>(['all']);
    for (const p of publishedProducers) {
      present.add(p.originRegionId);
    }
    if (countryId === 'montenegro' || countryId === 'croatia' || countryId === 'hungary') {
      return regionOrder.filter((id) => present.has(id));
    }
    return regionOrder.filter(
      (id) => present.has(id) || id === 'vojvodina' || id === 'west_serbia' || id === 'belgrade'
    );
  }, [publishedProducers, regionOrder, countryId]);

  const filteredProducers = useMemo(() => {
    if (selectedRegion === 'all') return publishedProducers;
    return publishedProducers.filter((p) => p.originRegionId === selectedRegion);
  }, [publishedProducers, selectedRegion]);

  return (
    <section
      data-testid="made-in-serbia-category-view"
      aria-labelledby="made-in-serbia-heading"
      className="pt-1 pb-24"
    >
      {/* Back to Explore link matching editorial mockup */}
      <button
        type="button"
        data-testid="made-in-serbia-back-explore"
        onClick={onBackToExplore}
        className="min-h-[44px] -ml-1.5 px-1.5 inline-flex items-center gap-1 text-[#800020] hover:text-[#5E0017] font-sans text-[15px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] rounded-md"
      >
        <ChevronLeft size={18} strokeWidth={1.9} aria-hidden="true" />
        <span>{copy.backToExplore}</span>
      </button>

      {/* Playfair Display Heading */}
      <div className="mt-1 flex items-center justify-between gap-2">
        <h1
          id="made-in-serbia-heading"
          data-testid="made-in-serbia-heading"
          className="font-serif text-[34px] sm:text-[36px] leading-[1.08] font-bold tracking-[-0.02em] text-[#2D3025]"
        >
          {copy.categoryTitle}
        </h1>
        <CompanionHelpButton context="made_in_country" className="-mr-2 shrink-0" />
      </div>

      {/* Understated Hairline Region Selector: "Across Serbia ⌄" */}
      <div className="mt-4 relative border-y border-[#DFDAD0]">
        <button
          type="button"
          data-testid="made-in-serbia-region-selector"
          aria-expanded={regionMenuOpen}
          aria-haspopup="listbox"
          onClick={() => setRegionMenuOpen((prev) => !prev)}
          className="w-full min-h-[48px] py-2.5 flex items-center justify-between gap-2 text-left font-sans text-[16px] font-normal text-[#2D3025] hover:text-[#800020] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <span className="truncate">{copy.regions[selectedRegion] || copy.acrossSerbia}</span>
            <ChevronDown
              size={17}
              strokeWidth={1.8}
              aria-hidden="true"
              className={`shrink-0 text-[#2D3025] transition-transform duration-150 ${
                regionMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {regionMenuOpen && (
          <div
            role="listbox"
            aria-label={copy.regionSheetTitle}
            data-testid="made-in-serbia-region-menu"
            className="pb-2 border-t border-[#EAE5DC] bg-[#FAF9F5]"
          >
            {availableRegionIds.map((regionId) => {
              const isSelected = selectedRegion === regionId;
              const count =
                regionId === 'all'
                  ? publishedProducers.length
                  : publishedProducers.filter((p) => p.originRegionId === regionId).length;
              return (
                <button
                  key={regionId}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-testid={`made-in-serbia-region-option-${regionId}`}
                  onClick={() => {
                    onSelectRegion(regionId);
                    setRegionMenuOpen(false);
                  }}
                  className={`w-full min-h-[44px] px-1 py-2 flex items-center justify-between gap-3 text-left font-sans text-[15px] transition-colors cursor-pointer ${
                    isSelected
                      ? 'text-[#800020] font-semibold'
                      : 'text-[#2D3025] hover:text-[#800020]'
                  }`}
                >
                  <span className="truncate">{copy.regions[regionId]}</span>
                  <span className="inline-flex items-center gap-2 shrink-0 text-[13px] text-[#6E6C60] tabular-nums">
                    <span>{count}</span>
                    {isSelected && <Check size={15} className="text-[#800020]" aria-hidden="true" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Calm Photo-Led Producer Cards (Zero Card Buttons/Pills) */}
      {filteredProducers.length === 0 ? (
        <div
          data-testid="made-in-serbia-empty-region"
          className="mt-6 py-6 border-b border-[#DFDAD0] space-y-3"
        >
          <p className="font-sans text-[15px] text-[#524F45] leading-relaxed">
            {copy.emptyRegionNotice}
          </p>
          <button
            type="button"
            onClick={() => onSelectRegion('all')}
            className="min-h-[44px] px-4 rounded-[10px] border border-[#800020] text-[#800020] font-sans text-[14.5px] font-semibold hover:bg-[#800020]/5 transition-colors cursor-pointer"
          >
            {copy.showAllRegions}
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-7">
          {filteredProducers.map((producer) => {
            const loc = getLocalizedProducerFields(producer, language);
            const resolvedSrc = getOptimizedImageUrl(producer.heroImage);
            return (
              <article
                key={producer.id}
                data-testid={`made-in-serbia-card-${producer.id}`}
                className="group"
              >
                <button
                  type="button"
                  onClick={() => onSelectProducer(producer.id)}
                  className="w-full text-left block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] rounded-[14px]"
                >
                  <div className="w-full aspect-[16/10] rounded-[14px] overflow-hidden bg-[#ECE8DE]">
                    {!lowSignalMode && resolvedSrc ? (
                      <img
                        src={resolvedSrc}
                        alt={producer.heroAlt || loc.productName}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center px-6 text-center bg-[#EFECE3]">
                        <span className="font-serif text-[20px] font-bold text-[#45433A]">
                          {loc.productName}
                        </span>
                      </div>
                    )}
                  </div>

                  <h2 className="mt-3 font-serif text-[25px] leading-[1.14] font-bold tracking-[-0.015em] text-[#2D3025] group-hover:text-[#800020] transition-colors">
                    {loc.productName}
                  </h2>

                  {producer.makerVerified && producer.namedMaker?.trim() && (
                    <p className="mt-0.5 font-sans text-[14px] font-medium text-[#3D3F35]">
                      {producer.namedMaker.trim()}
                    </p>
                  )}

                  <p className="mt-1 font-sans text-[15px] leading-snug text-[#524F45]">
                    {loc.originPlace} · {loc.originRegionLabel}
                  </p>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default MadeInSerbiaCategoryView;
