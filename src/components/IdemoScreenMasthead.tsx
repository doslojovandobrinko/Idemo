/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import { IdemoCountryBrand } from './IdemoLogo';
import { type CountryId, getInvariantBrandName } from '../config/countries';
import {
  getLanguagesForCountry,
  getLanguageBadgeForCountry,
} from '../data/montenegroCultureData';

export interface IdemoMastheadLanguageOption {
  code: string;
  label: string;
  badge?: string;
}

export interface IdemoScreenMastheadProps {
  language: string;
  setLanguage?: (code: string) => void;
  onEmblemTap?: () => void;
  triggerHaptic?: (pattern?: number | number[]) => void;
  t?: Record<string, string>;
  /**
   * Optional center slot rendered between the official logo and the language dropdown.
   */
  centerSlot?: React.ReactNode;
  /**
   * Optional full-width seasonal greeting stage rendered directly beneath the masthead row
   * and above the charcoal rule. Used strictly on HomeScreen.
   */
  seasonalBannerSlot?: React.ReactNode;
  /**
   * Optional discreet back navigation action rendered immediately to the left of the logo.
   * Used on Home (Welcome) screen to return to the Landing card when needed.
   */
  onBack?: () => void;
  backAriaLabel?: string;
  /**
   * Prefix for data-testid attributes (defaults to 'home' for backward compatibility).
   */
  testIdPrefix?: string;
  /**
   * Active country context (defaults to 'serbia'). Used to render country-authentic
   * local language label (e.g., Crnogorski / ME on Montenegro, Srpski / SR on Serbia).
   */
  selectedCountryId?: CountryId;
}

export const IdemoScreenMasthead: React.FC<IdemoScreenMastheadProps> = ({
  language,
  setLanguage,
  onEmblemTap,
  triggerHaptic,
  t,
  centerSlot,
  seasonalBannerSlot,
  onBack,
  backAriaLabel,
  testIdPrefix = 'home',
  selectedCountryId = 'serbia',
}) => {
  const mastheadLanguages = getLanguagesForCountry(selectedCountryId);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const langMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showLangMenu) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(event.target as Node)) {
        setShowLangMenu(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowLangMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showLangMenu]);

  return (
    <header className="relative" data-testid={`${testIdPrefix}-masthead`}>
      <div className="flex items-center justify-between gap-1 min-h-[42px]">
        <div className="flex items-center gap-0.5 min-w-0">
          {typeof onBack === 'function' && (
            <button
              type="button"
              data-testid={`${testIdPrefix}-back-to-landing`}
              onClick={() => {
                triggerHaptic?.(8);
                onBack();
              }}
              aria-label={backAriaLabel || t?.back || 'Back to landing'}
              title={backAriaLabel || t?.back || 'Back to landing'}
              className="-ml-2 min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center rounded-full text-[#1D1F19]/60 hover:text-[#800020] hover:bg-[#23251E]/5 active:scale-95 transition-colors cursor-pointer select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#800020]"
            >
              <ChevronLeft size={20} className="stroke-[1.75]" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            data-testid={`${testIdPrefix}-logo-btn`}
            onClick={onEmblemTap}
            aria-label={getInvariantBrandName(selectedCountryId)}
            className="p-0 min-h-[40px] shrink-0 flex items-center cursor-pointer select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#800020]"
          >
            <IdemoCountryBrand
              countryId={selectedCountryId}
              variant="masthead"
              testId={`${testIdPrefix}-brand-header`}
            />
          </button>
        </div>

        {centerSlot ?? null}

        <div ref={langMenuRef} className="relative shrink-0">
          <button
            type="button"
            data-testid={`${testIdPrefix}-lang-trigger`}
            aria-haspopup="listbox"
            aria-expanded={showLangMenu}
            aria-label={t?.language || 'Language'}
            onClick={() => {
              triggerHaptic?.(6);
              setShowLangMenu((prev) => !prev);
            }}
            className="min-h-[40px] pl-3 pr-0 inline-flex items-center gap-1 text-[15px] font-sans font-medium tracking-[0.04em] text-[#1D1F19] hover:text-[#800020] transition-colors cursor-pointer select-none"
          >
            <span>{getLanguageBadgeForCountry(language || 'en', selectedCountryId)}</span>
            <ChevronDown
              size={15}
              className={`stroke-[1.9] transition-transform duration-150 ${showLangMenu ? 'rotate-180' : ''}`}
            />
          </button>

          <AnimatePresence>
            {showLangMenu && (
              <motion.div
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                role="listbox"
                data-testid={`${testIdPrefix}-lang-menu`}
                className="absolute right-0 top-[42px] z-[130] w-[164px] rounded-[12px] bg-[#FAF9F5] border border-[#23251E]/25 shadow-[0_12px_32px_rgba(29,31,25,0.14)] py-1.5 overflow-hidden"
              >
                {mastheadLanguages.map((lang) => {
                  const active = language === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      role="option"
                      aria-selected={active}
                      data-testid={`${testIdPrefix}-lang-option-${lang.code}`}
                      onClick={() => {
                        triggerHaptic?.(8);
                        if (typeof setLanguage === 'function') {
                          setLanguage(lang.code);
                        }
                        setShowLangMenu(false);
                      }}
                      className={`w-full px-3.5 py-2.5 flex items-center justify-between text-left text-[13.5px] font-sans transition-colors cursor-pointer min-h-[40px] ${
                        active
                          ? 'bg-[#800020]/10 text-[#800020] font-bold'
                          : 'text-[#1D1F19] hover:bg-[#23251E]/5 font-medium'
                      }`}
                    >
                      <span>{lang.label}</span>
                      <span className="text-[11px] font-mono tracking-wider opacity-75">
                        {lang.badge}
                      </span>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {seasonalBannerSlot ?? null}

      <div
        data-testid={`${testIdPrefix}-masthead-rule`}
        className="h-[1px] w-full bg-[#23251E]/80 mt-1"
        aria-hidden="true"
      />
    </header>
  );
};
