/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — The Traveller's Companion Modern Single-Screen Page Renderer
 *
 * Faithfully follows Creator-approved Image 1:
 * - Cover: Contemporary red linen hardcover + "1-MINUTE GUIDE" + "Open guide →"
 * - Interior Pages 01–08: Pure IDEMO ivory (#FAF9F5), oxblood (#800020) section
 *   label + tabular page indicator (e.g. 02 / 08), prominent Playfair Display
 *   heading (#2D3025), genuine cropped IDEMO screenshot (or Page 02 Mood Orbit
 *   demo / Page 06 exact-landmark country card), max 3 concise numbered steps,
 *   clean practical note, and full-width oxblood contextual action CTA.
 *
 * Strictly zero antique brass plaques, zero aged paper, zero decorative clutter.
 */

import React from 'react';
import { ArrowRight, KeyRound } from 'lucide-react';
import type { CountryId } from '../../config/countries';
import type { HandbookScreenshotSpec } from '../partnerAtelier/handbook/partnerHandbookContent';
import { HandbookScreenshotFrame } from '../partnerAtelier/handbook/HandbookScreenshotFrame';
import {
  COMPANION_INSTRUCTIONAL_PAGES,
  getCountryPersonalRequestExample,
  type CompanionActionId,
  type CompanionDictionary,
  type CompanionPageId,
} from './companionContent';
import { TravellersCompanionBookArt } from './TravellersCompanionCover';
import { MoodOrbitCompanionDemo } from './MoodOrbitCompanionDemo';

export interface TravellersCompanionPageProps {
  pageId: CompanionPageId;
  dict: CompanionDictionary;
  countryId?: CountryId | string;
  personalRequestsEnabled: boolean;
  hasStoredPersonalRequests: boolean;
  reducedMotion: boolean;
  hideCoverManualCta?: boolean;
  onStartGuide: () => void;
  onTriggerAction: (actionId: CompanionActionId) => void;
  onEnlargeScreenshot?: (shot: HandbookScreenshotSpec) => void;
  isInertSnapshot?: boolean;
}

export const TravellersCompanionPage: React.FC<TravellersCompanionPageProps> = ({
  pageId,
  dict,
  countryId,
  personalRequestsEnabled,
  hasStoredPersonalRequests,
  reducedMotion,
  hideCoverManualCta = false,
  onStartGuide,
  onTriggerAction,
  onEnlargeScreenshot,
  isInertSnapshot = false,
}) => {
  if (pageId === 'cover') {
    return (
      <TravellersCompanionBookArt
        title={dict.title}
        subtitle={dict.subtitle}
        language={dict.lang}
        ctaLabel={dict.coverCta}
        hideManualCta={hideCoverManualCta}
        onOpenGuide={isInertSnapshot ? undefined : onStartGuide}
        size="full-cover"
      />
    );
  }

  const page = dict.pages[pageId];
  const pageNumInt = COMPANION_INSTRUCTIONAL_PAGES.indexOf(pageId) + 1;
  const pageIndicator = dict.controls.pageOf(pageNumInt, COMPANION_INSTRUCTIONAL_PAGES.length);
  const isPersonalRequestsPage = pageId === 'page_06';
  const isMoodOrbitPage = pageId === 'page_02';
  const countryExample = isPersonalRequestsPage
    ? getCountryPersonalRequestExample(countryId, dict.lang)
    : null;

  const prCopy = dict.personalRequests;
  const effectiveSteps =
    isPersonalRequestsPage && !personalRequestsEnabled ? prCopy.unavailableSteps : page.steps;
  const effectiveNote =
    isPersonalRequestsPage && !personalRequestsEnabled ? prCopy.unavailableNote : page.note;
  const effectiveActionId: CompanionActionId =
    isPersonalRequestsPage && !personalRequestsEnabled
      ? 'explore_experiences'
      : page.actionId;
  const effectiveActionLabel =
    isPersonalRequestsPage && !personalRequestsEnabled
      ? prCopy.unavailableActionLabel
      : page.actionLabel;

  return (
    <article
      data-testid={`companion-page-${page.number}`}
      className="w-full h-full bg-[#FAF9F5] px-4 sm:px-5 py-1.5 sm:py-2.5 flex flex-col justify-between gap-2 sm:gap-2.5 overflow-y-auto overflow-x-hidden"
    >
      {/* Top: Small Oxblood Section Label + Right-Aligned Page Indicator (02 / 08) + Playfair Heading */}
      <header className="shrink-0 flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <span className="font-sans text-[11px] sm:text-[12px] font-bold uppercase tracking-[0.14em] text-[#800020] leading-none">
            {page.plaque}
          </span>
          <span
            data-testid={`companion-inline-counter-${page.number}`}
            className="font-sans text-[12px] sm:text-[13px] font-medium text-[#2D3025]/70 tabular-nums leading-none"
          >
            {pageIndicator}
          </span>
        </div>
        <h2 className="tc-page-title font-serif font-bold text-[#2D3025] tracking-[-0.02em] text-left">
          {page.title}
        </h2>
      </header>

      {/* Center Visual Stage */}
      {isMoodOrbitPage ? (
        <div className="shrink-0">
          <MoodOrbitCompanionDemo
            language={dict.lang}
            reducedMotion={reducedMotion}
            isInertSnapshot={isInertSnapshot}
            appliedFeedback={dict.moodDemo.appliedFeedback}
          />
        </div>
      ) : isPersonalRequestsPage && countryExample ? (
        personalRequestsEnabled ? (
          <div
            data-testid="companion-pr-country-card"
            className="flex-1 min-h-0 flex flex-col justify-center gap-2.5"
          >
            {/* Honest, exact-landmark approved country photograph */}
            <div className="relative w-full h-[132px] sm:h-[176px] rounded-2xl overflow-hidden border border-[#2D3025]/15 bg-[#2D3025] shrink-0">
              <img
                src={countryExample.imageSrc}
                alt={countryExample.imageAlt}
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/72 via-black/25 to-transparent px-3.5 py-2">
                <span
                  data-testid="companion-pr-country-caption"
                  className="font-sans text-[12.5px] font-semibold tracking-wide text-[#FAF9F5]"
                >
                  {countryExample.locationCaption}
                </span>
              </div>
            </div>

            {/* Localized sample request quote */}
            <blockquote
              data-testid="companion-pr-sample-quote"
              className="tc-page-body font-serif italic text-[#2D3025] border-l-[3px] border-[#800020] pl-3.5 py-1 text-left"
            >
              {countryExample.quote}
            </blockquote>

            {/* Discreet Key Privacy Reminder */}
            <div className="flex items-start gap-2 rounded-xl bg-white/75 border border-[#2D3025]/12 px-3 py-2 text-left">
              <KeyRound
                size={15}
                strokeWidth={2}
                className="text-[#800020] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="font-sans text-[13.5px] sm:text-[14.5px] font-medium text-[#2D3025]/85 leading-snug">
                {prCopy.privacyReminder}
              </p>
            </div>
          </div>
        ) : (
          <div
            data-testid="companion-pr-unavailable-box"
            className="shrink-0 rounded-xl bg-white border border-[#2D3025]/14 px-3.5 py-2.5 text-left"
          >
            <p className="font-sans text-[14.5px] sm:text-[15.5px] font-semibold text-[#2D3025] leading-snug">
              {prCopy.unavailableIntro}
            </p>
          </div>
        )
      ) : page.screenshot ? (
        <div className="flex-1 min-h-[124px] max-h-[212px] sm:max-h-[258px] flex items-center justify-center">
          <HandbookScreenshotFrame
            screenshot={page.screenshot}
            lang={dict.lang}
            onEnlarge={isInertSnapshot ? undefined : onEnlargeScreenshot}
            isInertSnapshot={isInertSnapshot}
          />
        </div>
      ) : null}

      {/* Maximum Three Concise Numbered Instructions */}
      {!(isPersonalRequestsPage && personalRequestsEnabled) && (
        <ol className="shrink-0 space-y-1.5 sm:space-y-2 text-left">
          {effectiveSteps.slice(0, 3).map((step) => (
            <li key={step.num} className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="mt-0.5 w-[22px] h-[22px] sm:w-6 sm:h-6 rounded-full bg-[#800020] text-[#FAF9F5] font-sans text-[12px] sm:text-[13px] font-bold flex items-center justify-center shrink-0 tabular-nums"
              >
                {step.num}
              </span>
              <span className="tc-page-body font-sans text-[#2D3025] font-normal flex-1 min-w-0">
                {step.lead && (
                  <strong className="font-bold text-[#2D3025] mr-1">{step.lead}</strong>
                )}
                {step.text}
              </span>
            </li>
          ))}
        </ol>
      )}

      {/* Clean Single Practical Note (matching Image 1's understated editorial footing) */}
      {effectiveNote && !(isPersonalRequestsPage && personalRequestsEnabled) && (
        <p className="shrink-0 font-sans text-[13.5px] sm:text-[15px] font-normal text-[#2D3025]/82 leading-snug text-center pt-0.5">
          {effectiveNote}
        </p>
      )}

      {/* Primary Contextual Action Button (Existing IDEMO Oxblood CTA Styling) */}
      <div className="shrink-0 pt-0.5 flex flex-col gap-1.5">
        <button
          type="button"
          disabled={isInertSnapshot}
          data-testid={`companion-action-${page.number}`}
          onClick={() => onTriggerAction(effectiveActionId)}
          className="w-full min-h-[46px] sm:min-h-[48px] px-4 py-2 rounded-xl bg-[#800020] hover:bg-[#660019] active:scale-[0.99] text-[#FAF9F5] font-sans font-semibold text-[16px] sm:text-[17px] inline-flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(128,0,32,0.2)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F5]"
        >
          <span>{effectiveActionLabel}</span>
          <ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" />
        </button>

        {/* Preserve direct access to previously submitted requests even when new creation is disabled */}
        {isPersonalRequestsPage && !personalRequestsEnabled && hasStoredPersonalRequests && (
          <button
            type="button"
            disabled={isInertSnapshot}
            data-testid="companion-action-06-saved-requests"
            onClick={() => onTriggerAction('view_my_requests')}
            className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-[#800020]/50 bg-[#FAF9F5] hover:bg-[#800020]/6 text-[#800020] font-sans font-semibold text-[14.5px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>{prCopy.savedRequestsActionLabel}</span>
            <ArrowRight size={15} strokeWidth={2.1} aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
};
