/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Studio — Dedicated Spain (ES) & Greece (GR) Draft Visitor Preview Section
 *
 * Governance 1.3 compliant:
 * - Strictly gated behind authenticated Supabase Studio sessions and server-side
 *   `idemo_user_can_preview_country_editorial` RLS verification.
 * - Never writes draft recommendations or draft country configs to public caches.
 * - Resolves private `recommendation-media` storage assets via short-lived signed URLs
 *   only for authorized Studio previewers.
 * - Supports launching the full interactive Visitor App in all 7 IDEMO languages
 *   (EN, SR, DE, ES, HU, RU, ZH) without activating public launch status.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Eye,
  Sparkles,
  CheckCircle2,
  Lock,
  RefreshCw,
  ArrowUpRight,
  Globe,
  Compass,
  Calendar,
  BookOpen,
  ShieldCheck,
  Image as ImageIcon,
  AlertCircle,
} from 'lucide-react';
import { Recommendation } from '../../types';
import { CountryIsoCode } from '../../config/countries';
import { StudioCountryScopeResult } from '../../lib/studioCountryScopeService';
import { StudioCountryPreviewRequest, StudioPreviewLanguage, StudioUserSession } from './types';
import {
  executeScopedStudioDraftLoad,
  buildStudioAuthorityContextKey,
} from './StudioLayout';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { getCountryFlagEmoji } from '../../lib/countryOnboardingSelfService';
import { getLocalizedValue } from '../../lib/utils';
import {
  PREVIEW_FEATURED_DESTINATIONS,
  ensureDraftPreviewCountryRegistered,
  resolveDraftPreviewRecommendations,
  type PreviewDestinationSpec,
  type PreviewFeaturedCode,
} from '../../lib/studioDestinationPreviewHelper';

const PREVIEW_LANGUAGES: readonly { code: StudioPreviewLanguage; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'sr', label: 'SR' },
  { code: 'de', label: 'DE' },
  { code: 'es', label: 'ES' },
  { code: 'hu', label: 'HU' },
  { code: 'ru', label: 'RU' },
  { code: 'zh', label: 'ZH' },
];

const START_SCREENS: readonly { id: 'home' | 'explore' | 'plan' | 'partners'; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'explore', label: 'Explore' },
  { id: 'plan', label: 'Planner' },
  { id: 'partners', label: 'Partners' },
];

interface CountryPreviewBucket {
  status: 'idle' | 'loading' | 'ready' | 'empty' | 'denied' | 'error';
  recs: Recommendation[];
  approvedPhotoCount: number;
  errorMessage: string | null;
}

interface StudioDestinationPreviewProps {
  session: StudioUserSession;
  countryScope: StudioCountryScopeResult;
  activeCountryCode: CountryIsoCode;
  onSelectCountry: (code: CountryIsoCode) => void;
  onLaunchCountryPreview?: (req: StudioCountryPreviewRequest) => void;
}

export function StudioDestinationPreview({
  session,
  countryScope,
  activeCountryCode,
  onSelectCountry,
  onLaunchCountryPreview,
}: StudioDestinationPreviewProps) {
  const [previewLang, setPreviewLang] = useState<StudioPreviewLanguage>('en');
  const [startScreen, setStartScreen] = useState<'home' | 'explore' | 'plan' | 'partners'>('home');
  const [selectedDeckCountry, setSelectedDeckCountry] = useState<PreviewFeaturedCode>(() =>
    activeCountryCode === 'GR'
      ? 'GR'
      : activeCountryCode === 'TR'
        ? 'TR'
        : activeCountryCode === 'IT'
          ? 'IT'
          : 'ES'
  );
  const [buckets, setBuckets] = useState<Record<PreviewFeaturedCode, CountryPreviewBucket>>({
    ES: { status: 'loading', recs: [], approvedPhotoCount: 0, errorMessage: null },
    GR: { status: 'loading', recs: [], approvedPhotoCount: 0, errorMessage: null },
    TR: { status: 'loading', recs: [], approvedPhotoCount: 0, errorMessage: null },
    IT: { status: 'loading', recs: [], approvedPhotoCount: 0, errorMessage: null },
  });
  const [reloadNonce, setReloadNonce] = useState(0);

  const loadFeaturedCountry = useCallback(
    async (code: PreviewFeaturedCode, isCancelled: () => boolean) => {
      setBuckets((prev) => ({
        ...prev,
        [code]: { ...prev[code], status: 'loading', errorMessage: null },
      }));

      if (!isSupabaseConfigured()) {
        if (!isCancelled()) {
          setBuckets((prev) => ({
            ...prev,
            [code]: {
              status: 'error',
              recs: [],
              approvedPhotoCount: 0,
              errorMessage: 'Supabase is not configured in this environment.',
            },
          }));
        }
        return;
      }

      const accessEntry = countryScope.allowedCountries.find((c) => c.countryCode === code);
      const authorityContextKey = buildStudioAuthorityContextKey({
        session,
        countryScope,
        activeCountryCode: code,
        activeCountryAccess: accessEntry,
      });

      if (countryScope.authenticated && accessEntry) {
        ensureDraftPreviewCountryRegistered(code);
      }

      const outcome = await executeScopedStudioDraftLoad({
        targetCountryCode: code,
        authorityContextKey,
        countryScope,
        activeCountryAccess: accessEntry,
        isRequestCurrent: () => !isCancelled(),
      });

      if (!outcome || isCancelled()) return;

      if (outcome.state.status === 'denied') {
        setBuckets((prev) => ({
          ...prev,
          [code]: {
            status: 'denied',
            recs: [],
            approvedPhotoCount: 0,
            errorMessage: outcome.state.errorMessage || `Preview access for ${code} is restricted.`,
          },
        }));
        return;
      }

      if (outcome.state.status === 'error') {
        setBuckets((prev) => ({
          ...prev,
          [code]: {
            status: 'error',
            recs: [],
            approvedPhotoCount: 0,
            errorMessage: outcome.state.errorMessage || `Could not load ${code} drafts.`,
          },
        }));
        return;
      }

      const { resolvedRecs, approvedPhotoCount } = await resolveDraftPreviewRecommendations(
        outcome.recs,
        code
      );

      if (isCancelled()) return;

      setBuckets((prev) => ({
        ...prev,
        [code]: {
          status: resolvedRecs.length > 0 ? 'ready' : 'empty',
          recs: resolvedRecs,
          approvedPhotoCount,
          errorMessage: null,
        },
      }));
    },
    [session, countryScope]
  );

  useEffect(() => {
    let cancelled = false;
    const isCancelled = () => cancelled;
    void Promise.all([
      loadFeaturedCountry('ES', isCancelled),
      loadFeaturedCountry('GR', isCancelled),
      loadFeaturedCountry('TR', isCancelled),
      loadFeaturedCountry('IT', isCancelled),
    ]);
    return () => {
      cancelled = true;
    };
  }, [loadFeaturedCountry, reloadNonce]);

  const handleLaunch = useCallback(
    (spec: PreviewDestinationSpec, targetRecId?: string) => {
      const bucket = buckets[spec.code];
      if (!onLaunchCountryPreview || bucket.status !== 'ready' || bucket.recs.length === 0) {
        return;
      }
      ensureDraftPreviewCountryRegistered(spec.code);
      onLaunchCountryPreview({
        countryCode: spec.code,
        countryId: spec.countryId,
        recommendations: bucket.recs,
        language: previewLang,
        initialScreen: targetRecId ? 'details' : startScreen,
        targetRecId,
      });
    },
    [buckets, onLaunchCountryPreview, previewLang, startScreen]
  );

  const activeDeckSpec = useMemo(
    () => PREVIEW_FEATURED_DESTINATIONS.find((d) => d.code === selectedDeckCountry)!,
    [selectedDeckCountry]
  );
  const activeDeckBucket = buckets[selectedDeckCountry];

  const liveStatusByCode = useMemo(() => {
    const map: Record<PreviewFeaturedCode, boolean> = {
      ES: false,
      GR: false,
      TR: false,
      IT: false,
    };
    for (const spec of PREVIEW_FEATURED_DESTINATIONS) {
      const entry = countryScope.allowedCountries.find((c) => c.countryCode === spec.code);
      map[spec.code] =
        entry?.publicLaunchStatus === 'LIVE' && entry?.isTestCountry !== true;
    }
    return map;
  }, [countryScope.allowedCountries]);

  const liveCountryCount = useMemo(
    () => PREVIEW_FEATURED_DESTINATIONS.filter((d) => liveStatusByCode[d.code]).length,
    [liveStatusByCode]
  );
  const allFourLive = liveCountryCount === PREVIEW_FEATURED_DESTINATIONS.length;
  const activeDeckIsLive = liveStatusByCode[selectedDeckCountry];

  return (
    <div className="space-y-6 pb-10" data-testid="studio-destination-preview-section">
      {/* Header Banner */}
      <div className="bg-white border border-[#E4E0D6] rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className={`inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] ${allFourLive ? 'text-[#3B5728]' : 'text-[#800020]'}`}>
              {allFourLive ? <CheckCircle2 size={13} /> : <Lock size={13} />}
              <span>
                {allFourLive
                  ? 'All 4 Destinations Publicly Live · Governance 1.3'
                  : liveCountryCount > 0
                    ? `Mixed Release Status (${liveCountryCount}/4 Live) · Governance 1.3`
                    : 'Private Studio Draft Preview · Governance 1.3'}
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-[28px] font-bold text-[#1F2119] tracking-tight leading-tight">
              Spain, Greece, Turkey &amp; Italy Visitor Preview
            </h1>
            <p className="text-sm text-[#5B5D51] max-w-2xl leading-relaxed">
              {allFourLive
                ? 'Inspect the full interactive IDEMO Visitor App for Spain, Greece, Turkey, and Italy across all seven languages. All four destinations are currently marked LIVE in Supabase.'
                : 'Inspect the full interactive IDEMO Visitor App for Spain, Greece, Turkey, and Italy across all seven languages. LIVE destinations are visible publicly; draft destinations remain strictly private until public release.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#DED9CD] hover:border-[#2D3025] text-xs font-semibold text-[#2D3025] inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw size={14} />
              <span>{allFourLive ? 'Refresh Status' : 'Refresh Drafts'}</span>
            </button>
          </div>
        </div>

        {/* Interactive Launch Controls: Language + Start Screen */}
        <div className="mt-5 pt-4 border-t border-[#ECE8DF] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E7063] inline-flex items-center gap-1.5 mr-1">
              <Globe size={13} />
              Preview Language:
            </span>
            <div className="inline-flex flex-wrap gap-1 bg-[#FAF9F5] p-1 rounded-xl border border-[#E4E0D6]">
              {PREVIEW_LANGUAGES.map((lang) => {
                const isSelected = previewLang === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    data-testid={`preview-lang-btn-${lang.code}`}
                    onClick={() => setPreviewLang(lang.code)}
                    className={`min-h-[34px] min-w-[38px] px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#800020] text-white shadow-xs'
                        : 'text-[#4A4C42] hover:bg-white hover:text-[#1F2119]'
                    }`}
                  >
                    {lang.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E7063] inline-flex items-center gap-1.5 mr-1">
              <Compass size={13} />
              Start Screen:
            </span>
            <div className="inline-flex flex-wrap gap-1 bg-[#FAF9F5] p-1 rounded-xl border border-[#E4E0D6]">
              {START_SCREENS.map((scr) => {
                const isSelected = startScreen === scr.id;
                return (
                  <button
                    key={scr.id}
                    type="button"
                    onClick={() => setStartScreen(scr.id)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#2D3025] text-[#FAF9F5] shadow-xs'
                        : 'text-[#4A4C42] hover:bg-white hover:text-[#1F2119]'
                    }`}
                  >
                    {scr.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Side-by-Side Spain, Greece, Turkey & Italy Destination Preview Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-4 gap-5">
        {PREVIEW_FEATURED_DESTINATIONS.map((spec) => {
          const bucket = buckets[spec.code];
          const isReady = bucket.status === 'ready' && bucket.recs.length > 0;
          const isLoading = bucket.status === 'loading';
          const isSelectedDeck = selectedDeckCountry === spec.code;
          const isCountryLive = liveStatusByCode[spec.code];
          const publishedCount = bucket.recs.filter((r) => (r as any).isPublished !== false).length;

          return (
            <article
              key={spec.code}
              data-testid={`studio-preview-card-${spec.code}`}
              className={`bg-white rounded-2xl overflow-hidden border transition-all flex flex-col ${
                isSelectedDeck
                  ? 'border-[#800020]/50 shadow-md ring-1 ring-[#800020]/15'
                  : 'border-[#E4E0D6] shadow-xs hover:border-[#C5B99A]'
              }`}
            >
              {/* Destination Hero Image */}
              <div className="relative h-48 sm:h-52 w-full overflow-hidden bg-[#ECE8DF]">
                <img
                  src={spec.heroImage}
                  alt={spec.heroAlt}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1A1C16]/85 via-[#1A1C16]/25 to-transparent" />

                <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF9F5]/95 text-[#1F2119] text-xs font-semibold shadow-xs">
                    <span>{getCountryFlagEmoji(spec.code)}</span>
                    <span>{isCountryLive ? `${spec.code} · Live` : `${spec.code} · Draft Preview`}</span>
                  </span>
                  {isCountryLive ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2E4A21]/90 text-[#FAF9F5] text-[11px] font-medium backdrop-blur-xs">
                      <CheckCircle2 size={12} className="text-[#C8E6B5]" />
                      <span>Publicly Live</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1F2119]/80 text-[#FAF9F5] text-[11px] font-medium backdrop-blur-xs">
                      <ShieldCheck size={12} className="text-[#D4B675]" />
                      <span>Publicly Hidden</span>
                    </span>
                  )}
                </div>

                <div className="absolute bottom-3.5 left-4 right-4 text-white">
                  <div className="flex items-baseline gap-2">
                    <h2 className="font-serif text-2xl font-bold tracking-tight leading-none">
                      IDEMO {spec.nameEn}
                    </h2>
                    <span className="text-xs text-white/80 font-medium">{spec.nativeName}</span>
                  </div>
                  <p className="text-xs text-white/85 mt-1.5 line-clamp-1">{spec.subtitle}</p>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  {/* Live Draft Metrics */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="bg-[#FAF9F5] border border-[#ECE8DF] rounded-xl p-3">
                      <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E7063]">
                        Curations
                      </div>
                      <div className="mt-1 font-serif text-xl font-bold text-[#1F2119]">
                        {isLoading ? '…' : bucket.recs.length}
                      </div>
                      <div className="text-[11px] text-[#5B5D51]">
                        {isLoading
                          ? 'Loading…'
                          : isCountryLive
                            ? `${publishedCount} published`
                            : 'Live drafts'}
                      </div>
                    </div>

                    <div className="bg-[#FAF9F5] border border-[#ECE8DF] rounded-xl p-3">
                      <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E7063] flex items-center gap-1">
                        <ImageIcon size={11} />
                        <span>Photos</span>
                      </div>
                      <div className="mt-1 font-serif text-xl font-bold text-[#1F2119]">
                        {isLoading ? '…' : `${bucket.approvedPhotoCount}/${bucket.recs.length || 30}`}
                      </div>
                      <div className="text-[11px] text-[#3B5728] font-medium">Approved</div>
                    </div>

                    <div className="bg-[#FAF9F5] border border-[#ECE8DF] rounded-xl p-3">
                      <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6E7063]">
                        Languages
                      </div>
                      <div className="mt-1 font-serif text-xl font-bold text-[#1F2119]">
                        7 / 7
                      </div>
                      <div className="text-[11px] text-[#5B5D51]">Croatia parity</div>
                    </div>
                  </div>

                  {/* Editorial & Cultural Parity Checklist */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6E7063] flex items-center gap-1.5">
                      <BookOpen size={12} className="text-[#800020]" />
                      <span>Included Editorial &amp; Cultural Layers</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {spec.culturalModules.map((mod) => (
                        <span
                          key={mod}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F4F2EB] text-[#2D3025] text-[11.5px] font-medium"
                        >
                          <CheckCircle2 size={12} className="text-[#3B5728] shrink-0" />
                          <span>{mod}</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Status / Error Notice */}
                  {(bucket.status === 'denied' || bucket.status === 'error') && (
                    <div className="rounded-xl bg-[#FDF2F2] border border-[#EBC6C6] p-3 text-xs text-[#7D1E2E] flex items-start gap-2">
                      <AlertCircle size={15} className="shrink-0 mt-0.5" />
                      <span>{bucket.errorMessage}</span>
                    </div>
                  )}

                  {bucket.status === 'empty' && (
                    <div className="rounded-xl bg-[#FAF6EC] border border-[#E2DBC7] p-3 text-xs text-[#7A5A1A]">
                      No draft recommendations were returned for {spec.nameEn}.
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="pt-3 border-t border-[#ECE8DF] flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    data-testid={`launch-visitor-preview-${spec.code}`}
                    disabled={!isReady || !onLaunchCountryPreview}
                    onClick={() => handleLaunch(spec)}
                    className={`flex-1 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all ${
                      isReady && onLaunchCountryPreview
                        ? 'bg-[#800020] hover:bg-[#660019] active:scale-[0.99] text-white shadow-xs cursor-pointer'
                        : 'bg-[#E6E2D8] text-[#8C8A7D] cursor-not-allowed'
                    }`}
                  >
                    <Eye size={16} />
                    <span>
                      {isLoading
                        ? `Loading ${spec.nameEn} drafts…`
                        : `Launch ${spec.nameEn} Visitor Preview (${previewLang.toUpperCase()})`}
                    </span>
                    <ArrowUpRight size={15} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedDeckCountry(spec.code)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      isSelectedDeck
                        ? 'bg-[#2D3025] text-[#FAF9F5] border-[#2D3025]'
                        : 'bg-white text-[#2D3025] border-[#DED9CD] hover:border-[#2D3025]'
                    }`}
                  >
                    {isSelectedDeck ? 'Viewing Cards Below' : 'Browse Cards'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectCountry(spec.code)}
                    className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium bg-[#FAF9F5] text-[#5B5D51] border border-[#E4E0D6] hover:border-[#2D3025] hover:text-[#1F2119] transition-colors cursor-pointer"
                    title={`Switch Studio workspace to ${spec.nameEn}`}
                  >
                    Edit in Studio
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Live Draft Recommendation Deck Preview (Switchable between Spain & Greece) */}
      <section className="bg-white border border-[#E4E0D6] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="text-[#800020]" />
              <h3 className="font-serif text-xl font-bold text-[#1F2119]">
                {getCountryFlagEmoji(activeDeckSpec.code)} {activeDeckSpec.nameEn}{' '}
                {activeDeckIsLive ? 'Live Visitor Deck' : 'Live Draft Deck'}
              </h3>
              <span className="px-2 py-0.5 rounded-md bg-[#FAF6EC] border border-[#E2DBC7] text-[11px] font-semibold text-[#7A5A1A]">
                {previewLang.toUpperCase()}
              </span>
            </div>
            <p className="text-xs text-[#5B5D51] mt-1">
              Tap any curation below to open its full Visitor App Detail Screen with hero &amp; gallery photography.
            </p>
          </div>

          <div className="inline-flex bg-[#FAF9F5] p-1 rounded-xl border border-[#E4E0D6] self-start sm:self-auto">
            {PREVIEW_FEATURED_DESTINATIONS.map((spec) => (
              <button
                key={spec.code}
                type="button"
                onClick={() => setSelectedDeckCountry(spec.code)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  selectedDeckCountry === spec.code
                    ? 'bg-[#800020] text-white shadow-xs'
                    : 'text-[#4A4C42] hover:text-[#1F2119]'
                }`}
              >
                <span>{getCountryFlagEmoji(spec.code)}</span>
                <span>{spec.nameEn}</span>
                <span className="opacity-80">({buckets[spec.code].recs.length})</span>
              </button>
            ))}
          </div>
        </div>

        {activeDeckBucket.status === 'loading' ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-[#6E7063]">
            <div className="w-7 h-7 border-2 border-[#2D3025] border-t-[#800020] rounded-full animate-spin" />
            <span className="text-xs font-medium">
              Authorizing &amp; signing {activeDeckSpec.nameEn} preview media…
            </span>
          </div>
        ) : activeDeckBucket.recs.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#6E7063] bg-[#FAF9F5] rounded-xl border border-dashed border-[#DFDBD0]">
            {activeDeckBucket.errorMessage || `No draft curations loaded for ${activeDeckSpec.nameEn}.`}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeDeckBucket.recs.map((rec) => {
              const title = getLocalizedValue(rec, 'title', previewLang) || rec.title;
              const location = getLocalizedValue(rec, 'location', previewLang) || rec.location;
              const tagline =
                getLocalizedValue(rec, 'tagline', previewLang) ||
                getLocalizedValue(rec, 'shortDescription', previewLang) ||
                (rec as any).tagline ||
                rec.shortDescription;

              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => handleLaunch(activeDeckSpec, rec.id)}
                  className="group text-left bg-[#FAF9F5] hover:bg-white border border-[#E4E0D6] hover:border-[#800020]/50 rounded-xl overflow-hidden transition-all flex flex-col cursor-pointer shadow-2xs hover:shadow-sm"
                >
                  <div className="relative h-36 w-full bg-[#E8E4DA] overflow-hidden">
                    <img
                      src={rec.image}
                      alt={title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-white/90 text-[#1F2119] text-[10px] font-semibold uppercase tracking-wider">
                      {rec.category}
                    </span>
                    <span className="absolute bottom-2 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#800020]/90 text-white text-[10.5px] font-semibold opacity-95 group-hover:bg-[#800020]">
                      <Eye size={11} />
                      <span>Inspect</span>
                    </span>
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-1.5">
                    <div>
                      <h4 className="font-serif text-[15px] font-bold text-[#1F2119] leading-snug line-clamp-1 group-hover:text-[#800020] transition-colors">
                        {title}
                      </h4>
                      <p className="text-[11.5px] text-[#6E7063] mt-0.5 line-clamp-1">
                        {location}
                      </p>
                    </div>
                    {tagline && (
                      <p className="text-xs text-[#4A4C42] line-clamp-2 leading-relaxed mt-1">
                        {tagline}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#6E7063] border-t border-[#ECE8DF]">
          <span className="inline-flex items-center gap-1.5">
            <Calendar size={13} className="text-[#800020]" />
            <span>
              Curated Visitor Guide preview — local partner concierge actions stay safely hidden until partners are verified.
            </span>
          </span>
          <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#8C8A7D]">
            Zero public cache writes
          </span>
        </div>
      </section>
    </div>
  );
}
