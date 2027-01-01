/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * IDEMO Studio — Partner Card Gateway Carousel Manager
 * Governs the 14-slot twice-daily rotating carousel for the Partner Card.
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Clock,
  Sun,
  Moon,
  RotateCcw,
  Plus,
  Edit3,
  Trash2,
  Check,
  X,
  Eye,
  AlertCircle,
  Lock,
  CloudOff,
} from 'lucide-react';
import {
  PartnerCarouselSlide,
  getCanonicalPartnerCarouselSlides,
  getPartnerCarouselDraftSlides,
  savePartnerCarouselDraftSlidesAuthorized,
  discardPartnerCarouselDraftAuthorized,
  hasPartnerCarouselUnpublishedDraft,
  hasPartnerCarouselLocalPreviewOverride,
  getPartnerCarouselSlides,
  savePartnerCarouselSlides,
  resetPartnerCarouselSlidesAuthorized,
  resolveStudioCarouselAuthority,
  validatePartnerCarouselSlidesForCountry,
  applyNeutralCarouselImageFallback,
  getActiveSlotIndex,
} from '../../lib/partnerCarouselStorage';
import { getOptimizedImageUrl } from '../../utils/assetHelper';
import {
  findCountryConfigStrict,
  getCountryCapabilities,
  type CountryId,
  type CountryIsoCode,
} from '../../config/countries';
import {
  countryCodeToId,
  type StudioCountryScopeResult,
} from '../../lib/studioCountryScopeService';
import { STUDIO_NEUTRAL_MEDIA } from '../../lib/studioCountryMedia';
import type { StudioUserSession } from './types';

const STUDIO_CAROUSEL_COUNTRIES: Array<{ id: CountryId; label: string; badge: string; defaultLocEn: string; defaultLocSr: string }> = [
  { id: 'serbia', label: 'Serbia (RS)', badge: 'SERBIA CONCIERGE', defaultLocEn: 'Belgrade, Serbia', defaultLocSr: 'Beograd, Srbija' },
  { id: 'montenegro', label: 'Montenegro (ME)', badge: 'MONTENEGRO CONCIERGE', defaultLocEn: 'Podgorica & Boka, Montenegro', defaultLocSr: 'Podgorica i Boka, Crna Gora' },
  { id: 'croatia', label: 'Croatia (HR)', badge: 'CROATIA CONCIERGE', defaultLocEn: 'Zagreb & Adriatic, Croatia', defaultLocSr: 'Zagreb i Jadran, Hrvatska' },
  { id: 'hungary', label: 'Hungary (HU)', badge: 'HUNGARY CONCIERGE', defaultLocEn: 'Budapest & Danube, Hungary', defaultLocSr: 'Budimpešta i Dunav, Mađarska' },
  { id: 'spain', label: 'Spain (ES)', badge: 'SPAIN CONCIERGE', defaultLocEn: 'Madrid & Castile, Spain', defaultLocSr: 'Madrid, Španija' },
  { id: 'greece', label: 'Greece (GR)', badge: 'GREECE CONCIERGE', defaultLocEn: 'Athens & Attica, Greece', defaultLocSr: 'Atina, Grčka' },
  { id: 'italy', label: 'Italy (IT)', badge: 'ITALY CONCIERGE', defaultLocEn: 'Rome & Lazio, Italy', defaultLocSr: 'Rim, Italija' },
  { id: 'turkey', label: 'Turkey (TR)', badge: 'TURKEY CONCIERGE', defaultLocEn: 'Istanbul, Turkey', defaultLocSr: 'Istanbul, Turska' },
];

// Available Curated Image Presets from local repository assets (Serbia only)
const CURATED_PRESETS = [
  { label: 'Uvac Canyon Meanders', url: '/src/assets/images/uvac_meanders_1778841048759.webp' },
  { label: 'Kalemegdan Terrace Sunset', url: '/src/assets/images/kalemegdanska_terasa_sunset_1778843501085.webp' },
  { label: 'Golubac Danube Fortress', url: '/src/assets/images/golubac_fortress_danube_1778842880053.webp' },
  { label: 'Silosi Belgrade Night Waterfront', url: '/src/assets/images/silosi_belgrade_industrial_night_1778842947193.webp' },
  { label: 'Manasija Royal Monastery', url: '/src/assets/images/manasija_monastery_1778841065960.webp' },
  { label: 'Salon 1905 Historical Dining', url: '/src/assets/images/salon_1905_interior_1778845083168.webp' },
  { label: 'Tara Forest Reset Hike', url: '/src/assets/images/tara_forest_reset_hike_1778848171218.webp' },
  { label: 'Zemun Danube Quay at Twilight', url: '/src/assets/images/zemun_danube_kafana_1778846414640.webp' },
  { label: 'Fruška Gora Monastic Vineyards', url: '/src/assets/images/fruska_gora_monastery_vineyard_1778842911981.webp' },
  { label: 'Hype Belgrade Splav Luxury', url: '/src/assets/images/hype_belgrade_splav_luxury_1778844082665.webp' },
  { label: 'Ovčar-Kablar Gorge Peak', url: '/src/assets/images/ovcar_kablar_gorge_monastery_1778844065335.webp' },
  { label: 'Rajačke Pimnice Medieval Cellars', url: '/src/assets/images/rajacke_pimnice_village_1778843436699.webp' },
  { label: 'Vrnjačka Banja Historic Park', url: '/src/assets/images/vrnjacka_banja_1778841098566.webp' },
  { label: 'Saint Sava Temple Gold Mosaics', url: '/src/assets/images/saint_sava_temple_interior_1778845911761.webp' },
  { label: 'Felix Romuliana Roman Palace', url: '/src/assets/images/felix_romuliana_ruins_1778841314415.webp' },
  { label: 'Subotica Sand Wines', url: '/src/assets/images/subotica_sand_wines_1778841182776.webp' },
  { label: 'Kopaonik Mountain Peaks', url: '/src/assets/images/kopaonik_mountain_winter_1778846397521.webp' },
  { label: 'Stara Planina Dramatic Ridge', url: '/src/assets/images/stara_planina_landscape_1778843454764.webp' },
];

const DAYS_OF_WEEK = [
  { index: 1, name: 'Monday', nameSr: 'Ponedeljak' },
  { index: 2, name: 'Tuesday', nameSr: 'Utorak' },
  { index: 3, name: 'Wednesday', nameSr: 'Sreda' },
  { index: 4, name: 'Thursday', nameSr: 'Četvrtak' },
  { index: 5, name: 'Friday', nameSr: 'Petak' },
  { index: 6, name: 'Saturday', nameSr: 'Subota' },
  { index: 0, name: 'Sunday', nameSr: 'Nedelja' },
];

export interface StudioPartnerCarouselProps {
  activeCountryCode?: CountryIsoCode;
  session?: StudioUserSession;
  countryScope?: StudioCountryScopeResult;
}

export function StudioPartnerCarousel({
  activeCountryCode = 'RS',
  session,
  countryScope,
}: StudioPartnerCarouselProps) {
  const initialCountryId = countryCodeToId(activeCountryCode);
  const [selectedCountry, setSelectedCountry] = useState<CountryId>(initialCountryId);
  const [slides, setSlides] = useState<PartnerCarouselSlide[]>(() =>
    getPartnerCarouselDraftSlides(initialCountryId)
  );
  const [hasUnpublishedDraft, setHasUnpublishedDraft] = useState<boolean>(() =>
    hasPartnerCarouselUnpublishedDraft(initialCountryId)
  );
  const [hasLocalPreviewOverride, setHasLocalPreviewOverride] = useState<boolean>(() =>
    hasPartnerCarouselLocalPreviewOverride(initialCountryId)
  );
  const [activePreviewIndex, setActivePreviewIndex] = useState<number>(() =>
    getActiveSlotIndex(getPartnerCarouselDraftSlides(initialCountryId))
  );
  const [editingSlide, setEditingSlide] = useState<PartnerCarouselSlide | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [formState, setFormState] = useState<Partial<PartnerCarouselSlide>>({});

  // Authoritative operator scope evaluation (strictly fail-closed when missing/unresolved)
  const authority = useMemo(
    () => resolveStudioCarouselAuthority(selectedCountry, countryScope, session),
    [selectedCountry, countryScope, session]
  );

  // Scoped country switcher options: strictly limited to operator's authoritative allowed countries
  const scopedCountries = useMemo(() => {
    if (!countryScope || !countryScope.authenticated || countryScope.source !== 'supabase') {
      return [];
    }
    const allowedSet = new Set(authority.allowedCountryIds);
    const knownEntries = STUDIO_CAROUSEL_COUNTRIES.filter((c) => allowedSet.has(c.id));
    const knownIds = new Set(knownEntries.map((c) => c.id));
    const dynamicEntries = authority.allowedCountryIds
      .filter((id) => !knownIds.has(id) && id !== 'zz')
      .map((id) => {
        const cfg = findCountryConfigStrict(id);
        const enName = cfg?.name?.en || String(id).toUpperCase();
        return {
          id,
          label: cfg ? `${enName} (${cfg.countryCode})` : enName,
          badge: `${enName.toUpperCase()} CONCIERGE`,
          defaultLocEn: enName,
          defaultLocSr: cfg?.nativeName || cfg?.name?.sr || enName,
        };
      });
    return [...knownEntries, ...dynamicEntries];
  }, [authority.allowedCountryIds, countryScope]);

  // Synchronize selectedCountry with StudioLayout activeCountryCode and clamp strictly to authorized countries
  useEffect(() => {
    const requestedId = countryCodeToId(activeCountryCode);
    if (!countryScope || !countryScope.authenticated || countryScope.source !== 'supabase') {
      setSelectedCountry(requestedId);
      setEditingSlide(null);
      setIsAddingNew(false);
      setConfirmResetOpen(false);
      return;
    }
    const allowedSet = new Set(authority.allowedCountryIds);
    if (authority.isGlobalCreator || authority.isSuperAdmin || allowedSet.has(requestedId)) {
      setSelectedCountry(requestedId);
    } else if (authority.allowedCountryIds.length > 0) {
      setSelectedCountry(authority.allowedCountryIds[0]);
    } else {
      setSelectedCountry(requestedId);
    }
    setEditingSlide(null);
    setIsAddingNew(false);
    setConfirmResetOpen(false);
  }, [activeCountryCode, countryScope, authority.isGlobalCreator, authority.isSuperAdmin, authority.allowedCountryIds]);

  const strictCfg = findCountryConfigStrict(selectedCountry);
  const activeCountryCapabilities = getCountryCapabilities(selectedCountry);
  const isCountryCarouselConfigured = activeCountryCapabilities.partnerCarouselConfigured;
  const activeCountryConfig = STUDIO_CAROUSEL_COUNTRIES.find((c) => c.id === selectedCountry) || {
    id: selectedCountry,
    label: strictCfg ? `${strictCfg.name?.en || selectedCountry} (${strictCfg.countryCode})` : String(selectedCountry).toUpperCase(),
    badge: strictCfg?.name?.en ? `${strictCfg.name.en.toUpperCase()} CONCIERGE` : 'IDEMO CONCIERGE',
    defaultLocEn: strictCfg?.name?.en || '',
    defaultLocSr: strictCfg?.nativeName || strictCfg?.name?.sr || '',
  };

  const countryPresets =
    selectedCountry === 'serbia'
      ? CURATED_PRESETS
      : getCanonicalPartnerCarouselSlides(selectedCountry).map((s) => ({
          label: `${s.titleEn} (${s.slotTime})`,
          url: s.imageUrl,
        }));

  useEffect(() => {
    const loaded = getPartnerCarouselDraftSlides(selectedCountry);
    setSlides(loaded);
    setHasUnpublishedDraft(hasPartnerCarouselUnpublishedDraft(selectedCountry));
    setHasLocalPreviewOverride(hasPartnerCarouselLocalPreviewOverride(selectedCountry));
    setActivePreviewIndex(getActiveSlotIndex(loaded));
    setEditingSlide(null);
    setIsAddingNew(false);
    setConfirmResetOpen(false);
  }, [selectedCountry]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const currentSystemActiveIndex = getActiveSlotIndex(slides);
  const previewSlide = slides[activePreviewIndex] || slides[0];

  const handleSelectCountry = (targetId: CountryId) => {
    const targetAuth = resolveStudioCarouselAuthority(targetId, countryScope, session);
    if (!targetAuth.canView) {
      showToast(targetAuth.reason);
      return;
    }
    setSelectedCountry(targetId);
  };

  const handleOpenEdit = (slide: PartnerCarouselSlide) => {
    const currentAuth = resolveStudioCarouselAuthority(selectedCountry, countryScope, session);
    if (!currentAuth.authorized || !currentAuth.canEditDraft) {
      showToast(currentAuth.reason);
      return;
    }
    setEditingSlide(slide);
    setIsAddingNew(false);
    setFormState({ ...slide });
  };

  const handleOpenAddNew = () => {
    const currentAuth = resolveStudioCarouselAuthority(selectedCountry, countryScope, session);
    if (!currentAuth.authorized || !currentAuth.canEditDraft) {
      showToast(currentAuth.reason);
      return;
    }
    setIsAddingNew(true);
    setEditingSlide(null);
    setFormState({
      id: `${selectedCountry}-custom-slot-${Date.now()}`,
      dayIndex: 1,
      slotTime: 'AM',
      slotLabelEn: 'CUSTOM SLOT • 06:00–18:00',
      slotLabelSr: 'PRILAGOĐENI SLOT • 06:00–18:00',
      titleEn: 'New Partner Curation Experience',
      titleSr: 'Novo Kustosko Partnersko Iskustvo',
      locationEn: activeCountryConfig.defaultLocEn,
      locationSr: activeCountryConfig.defaultLocSr,
      tagEn: 'PARTNER PORTFOLIO',
      tagSr: 'PARTNERSKI PORTFOLIO',
      imageUrl: countryPresets[0]?.url || STUDIO_NEUTRAL_MEDIA.landscapeCard,
      isCustom: true,
    });
  };

  const handleSaveForm = () => {
    const currentAuth = resolveStudioCarouselAuthority(selectedCountry, countryScope, session);
    if (!currentAuth.authorized || !currentAuth.canEditDraft) {
      showToast(currentAuth.reason);
      return;
    }
    if (!formState.titleEn || !formState.imageUrl) {
      showToast('Title and Image are required.');
      return;
    }

    let updatedList: PartnerCarouselSlide[];
    if (isAddingNew) {
      const newSlide: PartnerCarouselSlide = {
        id: formState.id || `${selectedCountry}-slot-${Date.now()}`,
        dayIndex: formState.dayIndex ?? 1,
        slotTime: formState.slotTime || 'AM',
        slotLabelEn: formState.slotLabelEn || `${DAYS_OF_WEEK.find((d) => d.index === formState.dayIndex)?.name || 'Custom'} Daylight`,
        slotLabelSr: formState.slotLabelSr || `${DAYS_OF_WEEK.find((d) => d.index === formState.dayIndex)?.nameSr || 'Prilagođeni'} Dan`,
        titleEn: formState.titleEn || 'Featured Partner Highlight',
        titleSr: formState.titleSr || 'Istaknuti Partnerski Sadržaj',
        locationEn: formState.locationEn || activeCountryConfig.defaultLocEn,
        locationSr: formState.locationSr || activeCountryConfig.defaultLocSr,
        tagEn: formState.tagEn || 'PARTNER PORTFOLIO',
        tagSr: formState.tagSr || 'PARTNERSKI PORTFOLIO',
        imageUrl: formState.imageUrl,
        isCustom: true,
      };
      updatedList = [...slides, newSlide];
    } else if (editingSlide) {
      updatedList = slides.map((s) =>
        s.id === editingSlide.id ? ({ ...s, ...formState, isCustom: true } as PartnerCarouselSlide) : s
      );
    } else {
      return;
    }

    const saveResult = savePartnerCarouselDraftSlidesAuthorized(
      updatedList,
      selectedCountry,
      countryScope,
      session
    );
    if (!saveResult.ok) {
      showToast(saveResult.reason);
      return;
    }

    setSlides(updatedList);
    setHasUnpublishedDraft(true);
    setEditingSlide(null);
    setIsAddingNew(false);
    showToast(`Saved ${activeCountryConfig.label} changes to Local Draft (browser only — not publicly published).`);
  };

  const handleRemoveSlide = (slideId: string) => {
    const currentAuth = resolveStudioCarouselAuthority(selectedCountry, countryScope, session);
    if (!currentAuth.authorized || !currentAuth.canEditDraft) {
      showToast(currentAuth.reason);
      return;
    }
    if (slides.length <= 1) {
      showToast('Cannot delete the last remaining carousel slide.');
      return;
    }
    const filtered = slides.filter((s) => s.id !== slideId);
    const saveResult = savePartnerCarouselDraftSlidesAuthorized(
      filtered,
      selectedCountry,
      countryScope,
      session
    );
    if (!saveResult.ok) {
      showToast(saveResult.reason);
      return;
    }
    setSlides(filtered);
    setHasUnpublishedDraft(true);
    if (activePreviewIndex >= filtered.length) {
      setActivePreviewIndex(0);
    }
    showToast('Slot removed in Local Draft (browser only).');
  };

  const handleApplyLocalPreview = () => {
    const currentAuth = resolveStudioCarouselAuthority(selectedCountry, countryScope, session);
    if (!currentAuth.authorized || !currentAuth.canEditDraft) {
      showToast(currentAuth.reason);
      return;
    }
    if (!isCountryCarouselConfigured || !currentAuth.canSaveLocalPreview) {
      showToast(`${activeCountryConfig.label} carousel is fail-closed until country capability is approved.`);
      return;
    }
    if (slides.length === 0) {
      showToast('Cannot save an empty carousel schedule.');
      return;
    }
    const updatedList = [...slides];
    const validation = validatePartnerCarouselSlidesForCountry(updatedList, selectedCountry);
    if (!validation.valid) {
      showToast(`Local preview blocked: ${validation.reason || 'invalid slide content for country'}.`);
      return;
    }
    const ok = savePartnerCarouselSlides(updatedList, selectedCountry);
    if (ok) {
      setHasUnpublishedDraft(false);
      setHasLocalPreviewOverride(true);
      showToast(
        `Applied ${activeCountryConfig.label} schedule to Local Preview (this browser only — cross-device publication unavailable).`
      );
    } else {
      showToast(`Local preview blocked for ${activeCountryConfig.label}.`);
    }
  };

  const handleDiscardDraft = () => {
    const res = discardPartnerCarouselDraftAuthorized(selectedCountry, countryScope, session);
    if (!res.ok) {
      showToast(res.reason);
      return;
    }
    const restored = res.slides || getPartnerCarouselSlides(selectedCountry);
    setSlides(restored);
    setHasUnpublishedDraft(false);
    setHasLocalPreviewOverride(hasPartnerCarouselLocalPreviewOverride(selectedCountry));
    setActivePreviewIndex(getActiveSlotIndex(restored));
    showToast(`Discarded local draft for ${activeCountryConfig.label}.`);
  };

  const handleResetToCanonical = () => {
    const res = resetPartnerCarouselSlidesAuthorized(selectedCountry, countryScope, session);
    if (!res.ok) {
      showToast(res.reason);
      setConfirmResetOpen(false);
      return;
    }
    const canonical = res.slides || getPartnerCarouselSlides(selectedCountry);
    setSlides(canonical);
    setHasUnpublishedDraft(false);
    setHasLocalPreviewOverride(false);
    setConfirmResetOpen(false);
    setActivePreviewIndex(getActiveSlotIndex(canonical));
    showToast(`Reset ${activeCountryConfig.label} to compiled canonical baseline.`);
  };

  const statusBadgeLabel = !authority.authorized
    ? authority.canView
      ? 'READ-ONLY ROLE'
      : 'AUTHORITY LOCKED · FAIL-CLOSED'
    : !isCountryCarouselConfigured
      ? 'UNCONFIGURED · FAIL-CLOSED'
      : hasUnpublishedDraft
        ? 'LOCAL DRAFT (THIS BROWSER)'
        : hasLocalPreviewOverride
          ? 'LOCAL PREVIEW OVERRIDE (THIS BROWSER)'
          : 'CANONICAL BASELINE · SYNC UNAVAILABLE';

  const statusBadgeClasses = !authority.authorized
    ? 'bg-red-50 text-red-800 border-red-200'
    : !isCountryCarouselConfigured
      ? 'bg-neutral-100 text-[#6E6C60] border-[#E5E3DB]'
      : hasUnpublishedDraft
        ? 'bg-amber-50 text-amber-900 border-amber-300'
        : hasLocalPreviewOverride
          ? 'bg-sky-50 text-sky-900 border-sky-200'
          : 'bg-neutral-100 text-[#2D3025] border-[#D6D3C7]';

  const canMutate = authority.authorized && authority.canEditDraft;

  return (
    <div className="space-y-8 animate-fade-in text-left">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-[#23251E] text-white border border-[#C5A059]/40 font-mono text-xs shadow-xl flex items-center gap-2 max-w-md">
          <Check size={14} className="text-[#C5A059] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Hero Overview */}
      <div className="bg-white border border-[#E5E3DB] rounded-3xl p-6 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-xl">
          <div className="flex flex-wrap items-center gap-2 text-[#C5A059] font-mono text-xs font-bold uppercase tracking-widest">
            <Sparkles size={14} />
            <span>PARTNER CARD TOP IMAGE CAROUSEL</span>
            <span
              data-testid="studio-carousel-publish-state"
              className={`ml-1 px-2 py-0.5 rounded-md text-[10px] border ${statusBadgeClasses}`}
            >
              {statusBadgeLabel}
            </span>
          </div>
          <h2 className="font-serif text-2xl font-bold text-[#1E2E20] tracking-tight">
            Twice-Daily Automated Rotation (7 Days a Week)
          </h2>
          <p className="text-xs text-[#8C8A7D] leading-relaxed">
            Country-scoped carousel workspace. Local drafts and local preview overrides are isolated to this browser only; authoritative cross-device publication is currently unavailable pending Wave 3B server synchronization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs">
          {scopedCountries.length > 1 ? (
            <div
              data-testid="studio-carousel-country-switcher"
              className="flex items-center gap-1 p-1 rounded-xl bg-[#FAF9F5] border border-[#E5E3DB] flex-wrap"
            >
              {scopedCountries.map((country) => (
                <button
                  key={country.id}
                  type="button"
                  onClick={() => handleSelectCountry(country.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    selectedCountry === country.id
                      ? 'bg-[#800020] text-white shadow-xs'
                      : 'text-[#6E6C60] hover:text-[#1E2E20] hover:bg-white'
                  }`}
                >
                  {country.label}
                </button>
              ))}
            </div>
          ) : scopedCountries.length === 1 ? (
            <div
              data-testid="studio-carousel-country-locked-pill"
              className="px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#E5E3DB] text-[#1E2E20] text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5"
            >
              <Lock size={11} className="text-[#800020]" />
              <span>{scopedCountries[0].label}</span>
            </div>
          ) : null}

          {canMutate && hasUnpublishedDraft && (
            <button
              type="button"
              data-testid="studio-carousel-discard-draft"
              onClick={handleDiscardDraft}
              className="px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 font-bold flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <X size={13} />
              <span>Discard Local Draft</span>
            </button>
          )}

          {canMutate && hasUnpublishedDraft && (
            <button
              type="button"
              data-testid="studio-carousel-apply-local-preview"
              disabled={!isCountryCarouselConfigured || !authority.canSaveLocalPreview || slides.length === 0}
              onClick={handleApplyLocalPreview}
              className={`px-4 py-2 rounded-xl font-bold flex items-center gap-2 transition-all shadow-xs ${
                isCountryCarouselConfigured && authority.canSaveLocalPreview && slides.length > 0
                  ? 'bg-[#1F4E2F] hover:bg-[#173C24] text-white cursor-pointer'
                  : 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
              }`}
            >
              <Check size={14} />
              <span>Apply Local Preview (This Browser)</span>
            </button>
          )}

          {canMutate &&
            (!confirmResetOpen ? (
              <button
                type="button"
                data-testid="studio-carousel-reset-btn"
                onClick={() => setConfirmResetOpen(true)}
                className="px-3.5 py-2 rounded-xl border border-[#E5E3DB] hover:bg-neutral-50 text-[#8C8A7D] hover:text-[#1E2E20] font-bold flex items-center gap-2 cursor-pointer transition-all"
              >
                <RotateCcw size={14} />
                <span>Reset Defaults</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleResetToCanonical}
                  className="px-3 py-2 rounded-xl bg-[#800020] text-white font-bold cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="px-2.5 py-2 rounded-xl border border-[#E5E3DB] text-[#8C8A7D] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ))}

          {canMutate && (
            <button
              type="button"
              data-testid="studio-carousel-add-slide"
              onClick={handleOpenAddNew}
              className="px-4 py-2 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-bold flex items-center gap-2 cursor-pointer transition-all shadow-xs"
            >
              <Plus size={14} className="text-[#C5A059]" />
              <span>Add Custom Slide</span>
            </button>
          )}
        </div>
      </div>

      {/* Authority Fail-Closed Notice */}
      {!authority.authorized && (
        <div
          data-testid="studio-carousel-authority-locked-banner"
          className="bg-red-50/70 border border-red-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-red-950"
        >
          <Lock size={16} className="text-[#800020] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-[#800020]">
              {authority.canView
                ? `Read-Only Carousel Access (${activeCountryConfig.label})`
                : 'Carousel Management Locked (Fail-Closed)'}
            </p>
            <p className="mt-0.5 text-red-900/80">{authority.reason}</p>
          </div>
        </div>
      )}

      {/* Honest Cross-Device Synchronization Status Banner */}
      <div
        data-testid="studio-carousel-sync-unavailable-banner"
        className="bg-[#FAF9F5] border border-[#E2DBC7] rounded-2xl p-4 flex items-start gap-3 text-xs text-[#2D3025]"
      >
        <CloudOff size={16} className="text-[#7A5A1A] shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-[#1E2E20]">
            Authoritative Cross-Device Publication Unavailable (Local Preview Mode Only)
          </p>
          <p className="mt-0.5 text-[#5B5D51]">
            Edits saved here are stored strictly in this browser&apos;s local storage as a Local Draft or Local Preview override. Independent partner devices do not receive browser-local edits and continue showing the compiled canonical baseline (RS/ME/HR/HU) or neutral fallback (ES/IT/GR/TR) until authoritative Supabase carousel synchronization (Wave 3B) is deployed.
          </p>
        </div>
      </div>

      {!isCountryCarouselConfigured && (
        <div
          data-testid="studio-carousel-unconfigured-banner"
          className="bg-[#FAF9F5] border border-[#E5E3DB] rounded-2xl p-4 flex items-start gap-3 text-xs text-[#2D3025]/80"
        >
          <AlertCircle size={16} className="text-[#9A7B4F] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-[#1E2E20]">
              {activeCountryConfig.label} Partner Carousel Is Unconfigured (Fail-Closed)
            </p>
            <p className="mt-0.5 text-[#6E6C60]">
              This country does not have an approved carousel capability yet. Public visitors see a neutral country card with zero Serbian fallback images, and local preview activation stays locked until country capability approval.
            </p>
          </div>
        </div>
      )}

      {/* Live Preview & Simulation Bar (only shown when operator has at least view authority) */}
      {authority.canView && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Live Card Simulation (Exact container size h-48 sm:h-52) */}
            <div className="lg:col-span-6 space-y-4">
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="font-bold text-[#1E2E20] uppercase tracking-wider flex items-center gap-2">
                  <Eye size={14} className="text-[#C5A059]" />
                  <span>Local Card Preview (Exact Dimensions)</span>
                </span>
                <span className="text-[10px] text-[#8C8A7D] bg-neutral-100 px-2 py-0.5 rounded-md font-bold">
                  Slot {slides.length > 0 ? activePreviewIndex + 1 : 0} of {slides.length}
                </span>
              </div>

              {/* SIMULATED CARD CONTAINER — EXACT h-48 sm:h-52 */}
              <div className="bg-white border border-[#E5E3DB] rounded-[32px] shadow-[0_12px_40px_rgba(35,37,30,0.06)] overflow-hidden text-left flex flex-col max-w-md mx-auto">
                {/* Top Panoramic Hero Strip */}
                <div className="relative w-full h-48 sm:h-52 overflow-hidden bg-[#23251E]">
                  <img
                    key={`preview-${selectedCountry}-${previewSlide?.id || 'neutral'}-${previewSlide?.imageUrl || ''}`}
                    src={
                      previewSlide
                        ? getOptimizedImageUrl(previewSlide.imageUrl) || STUDIO_NEUTRAL_MEDIA.landscapeCard
                        : STUDIO_NEUTRAL_MEDIA.landscapeCard
                    }
                    alt={previewSlide?.titleEn || activeCountryConfig.label}
                    onError={(e) => applyNeutralCarouselImageFallback(e.currentTarget)}
                    className="w-full h-full object-cover object-center transition-all duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/20" />

                  {/* Badges */}
                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
                    <span className="px-3 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/20 text-[9px] font-mono font-bold tracking-[0.25em] text-[#C5A059] uppercase">
                      {previewSlide?.tagEn || 'PARTNER PORTFOLIO'}
                    </span>
                    <span className="text-[9px] font-mono text-white/70 uppercase tracking-widest font-semibold">
                      {activeCountryConfig.badge}
                    </span>
                  </div>

                  {/* Title & Timing */}
                  <div className="absolute bottom-4 left-6 right-6">
                    <h2 className="text-xl sm:text-2xl font-serif font-black text-white tracking-tight leading-tight">
                      {previewSlide?.titleEn || `${activeCountryConfig.label} Partner Portal`}
                    </h2>
                    <div className="flex items-center justify-between mt-1">
                      <p className="text-[10px] font-mono text-[#C5A059] uppercase tracking-widest font-bold">
                        {previewSlide ? `📍 ${previewSlide.locationEn}` : activeCountryConfig.defaultLocEn}
                      </p>
                      <span className="text-[8.5px] font-mono text-white/60 bg-black/50 px-2 py-0.5 rounded-full border border-white/10 uppercase tracking-wider">
                        {previewSlide ? (previewSlide.slotTime === 'AM' ? '☀️ DAYLIGHT' : '🌙 EVENING') : 'NEUTRAL'}
                      </span>
                    </div>
                  </div>

                  {/* Real-time Indicator Pill */}
                  {previewSlide && activePreviewIndex === currentSystemActiveIndex && (
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-emerald-500/90 text-white font-mono text-[8px] font-black uppercase tracking-wider flex items-center gap-1 shadow-md">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      <span>ACTIVE SLOT</span>
                    </div>
                  )}
                </div>

                {/* Bottom Card Mock Strip */}
                <div className="p-4 bg-[#FAF9F5] border-t border-[#E5E3DB] flex items-center justify-between text-xs text-[#8C8A7D]">
                  <span className="font-mono text-[10px] uppercase font-bold text-[#8A1F1F]">
                    {previewSlide?.slotLabelEn || 'UNCONFIGURED'}
                  </span>
                  <span className="text-[10px] font-mono font-medium">
                    Locked container: 100% responsive
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Active Status & Quick Simulation Switcher */}
            <div className="lg:col-span-6 space-y-4">
              <div className="bg-[#FAF9F5] border border-[#E5E3DB] rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#1E2E20] uppercase tracking-wider">
                  <Clock size={14} className="text-[#C5A059]" />
                  <span>Current System Time Simulation</span>
                </div>
                <p className="text-xs text-[#8C8A7D] leading-relaxed">
                  Based on your device clock, the slot automatically active right now is:
                </p>
                <div className="p-3.5 bg-white border border-[#E5E3DB] rounded-xl flex items-center justify-between">
                  <div>
                    <p className="font-serif text-sm font-bold text-[#1E2E20]">
                      {slides[currentSystemActiveIndex]?.titleEn || 'Neutral Country Fallback'}
                    </p>
                    <p className="font-mono text-[10px] text-[#C5A059] uppercase tracking-widest mt-0.5">
                      {slides[currentSystemActiveIndex]?.slotLabelEn || 'Unconfigured'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePreviewIndex(currentSystemActiveIndex)}
                    className="px-3 py-1.5 rounded-lg bg-[#23251E] text-white font-mono text-[10px] font-bold hover:bg-[#32352B] transition-all cursor-pointer"
                  >
                    Inspect Active
                  </button>
                </div>
              </div>

              <div className="bg-white border border-[#E5E3DB] rounded-2xl p-5 space-y-3">
                <span className="font-mono text-xs font-bold text-[#1E2E20] uppercase tracking-wider block">
                  Quick Simulation Picker
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {slides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActivePreviewIndex(idx)}
                      className={`p-2 rounded-xl border text-left font-mono transition-all cursor-pointer ${
                        activePreviewIndex === idx
                          ? 'bg-[#23251E] text-white border-[#23251E] shadow-xs'
                          : 'bg-neutral-50 hover:bg-neutral-100 text-[#8C8A7D] border-[#E5E3DB]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[9px] uppercase font-bold">
                        <span>{s.id.split('-')[0]}</span>
                        <span>{s.slotTime}</span>
                      </div>
                      <p className="text-[10px] font-sans font-bold truncate mt-1">
                        {s.titleEn}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Scheduled 14-Slot Management Grid */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E3DB] pb-3">
              <div className="space-y-0.5">
                <h3 className="font-serif text-lg font-bold text-[#1E2E20]">
                  Weekly Rotation Schedule ({slides.length} Slots)
                </h3>
                <p className="text-xs text-[#8C8A7D]">
                  {canMutate
                    ? 'Click "Edit" on any slot to stage local draft changes for this country.'
                    : 'Read-only schedule view for your assigned role.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {slides.map((slide, idx) => (
                <div
                  key={slide.id}
                  className={`bg-white border rounded-2xl p-4 shadow-xs space-y-3 transition-all relative ${
                    activePreviewIndex === idx ? 'border-[#C5A059] ring-2 ring-[#C5A059]/20' : 'border-[#E5E3DB]'
                  }`}
                >
                  {/* Header Badges */}
                  <div className="flex items-center justify-between">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 ${
                        slide.slotTime === 'AM'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                      }`}
                    >
                      {slide.slotTime === 'AM' ? <Sun size={10} /> : <Moon size={10} />}
                      <span>{slide.slotLabelEn}</span>
                    </span>

                    {idx === currentSystemActiveIndex && (
                      <span className="text-[8px] font-mono font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                        Active Slot
                      </span>
                    )}
                  </div>

                  {/* Image & Title Preview */}
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#23251E] border border-[#E5E3DB] shrink-0">
                      <img
                        key={`thumb-${selectedCountry}-${slide.id}-${slide.imageUrl}`}
                        src={getOptimizedImageUrl(slide.imageUrl) || STUDIO_NEUTRAL_MEDIA.landscapeCard}
                        alt={slide.titleEn}
                        onError={(e) => applyNeutralCarouselImageFallback(e.currentTarget)}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <h4 className="font-serif text-sm font-bold text-[#1E2E20] truncate">
                        {slide.titleEn}
                      </h4>
                      <p className="font-sans text-xs text-[#8C8A7D] truncate mt-0.5">
                        {slide.titleSr}
                      </p>
                      <p className="font-mono text-[9px] text-[#C5A059] truncate mt-1">
                        📍 {slide.locationEn}
                      </p>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-2 border-t border-[#E5E3DB] flex items-center justify-between text-xs font-mono">
                    <button
                      type="button"
                      onClick={() => setActivePreviewIndex(idx)}
                      className="text-[#8C8A7D] hover:text-[#1E2E20] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Eye size={12} />
                      <span>Preview</span>
                    </button>

                    {canMutate && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(slide)}
                          className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-[#1E2E20] font-bold flex items-center gap-1 cursor-pointer transition-all"
                        >
                          <Edit3 size={11} />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemoveSlide(slide.id)}
                          className="p-1 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-all cursor-pointer"
                          title="Remove Slot"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* EDIT / ADD MODAL */}
      {canMutate && (editingSlide || isAddingNew) && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E3DB] shadow-2xl w-full max-w-lg p-6 space-y-5 animate-scale-in text-left max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E5E3DB] pb-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#1E2E20]">
                  {isAddingNew ? 'Add Carousel Slot' : `Edit "${editingSlide?.titleEn}"`}
                </h3>
                <p className="text-xs text-[#8C8A7D]">
                  Configure country-scoped image asset, title, and day scheduling for {activeCountryConfig.label}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingSlide(null);
                  setIsAddingNew(false);
                }}
                className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Form Fields */}
            <div className="space-y-4 text-xs font-mono">
              {/* Day & Slot Selector */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-[#8C8A7D] uppercase font-bold mb-1">
                    Day of the Week
                  </label>
                  <select
                    value={formState.dayIndex ?? 1}
                    onChange={(e) => setFormState({ ...formState, dayIndex: parseInt(e.target.value, 10) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E3DB] bg-neutral-50 font-sans font-medium"
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d.index} value={d.index}>
                        {d.name} ({d.nameSr})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-[#8C8A7D] uppercase font-bold mb-1">
                    Slot Time Window
                  </label>
                  <select
                    value={formState.slotTime || 'AM'}
                    onChange={(e) => setFormState({ ...formState, slotTime: e.target.value as 'AM' | 'PM' })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E3DB] bg-neutral-50 font-sans font-medium"
                  >
                    <option value="AM">☀️ Daylight (06:00 – 18:00)</option>
                    <option value="PM">🌙 Evening (18:00 – 06:00)</option>
                  </select>
                </div>
              </div>

              {/* Title EN & SR */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-[#8C8A7D] uppercase font-bold mb-1">
                    Title (English)
                  </label>
                  <input
                    type="text"
                    value={formState.titleEn || ''}
                    onChange={(e) => setFormState({ ...formState, titleEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E3DB] font-sans font-bold text-sm"
                    placeholder="Country-specific title"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#8C8A7D] uppercase font-bold mb-1">
                    Title (Local / Secondary)
                  </label>
                  <input
                    type="text"
                    value={formState.titleSr || ''}
                    onChange={(e) => setFormState({ ...formState, titleSr: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E3DB] font-sans font-bold text-sm"
                    placeholder="Localized title"
                  />
                </div>
              </div>

              {/* Location EN & SR */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-[#8C8A7D] uppercase font-bold mb-1">
                    Location (English)
                  </label>
                  <input
                    type="text"
                    value={formState.locationEn || ''}
                    onChange={(e) => setFormState({ ...formState, locationEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E3DB] font-sans"
                    placeholder={activeCountryConfig.defaultLocEn || 'Region, Country'}
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#8C8A7D] uppercase font-bold mb-1">
                    Location (Local / Secondary)
                  </label>
                  <input
                    type="text"
                    value={formState.locationSr || ''}
                    onChange={(e) => setFormState({ ...formState, locationSr: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E3DB] font-sans"
                    placeholder={activeCountryConfig.defaultLocSr || 'Region'}
                  />
                </div>
              </div>

              {/* Preset Image Asset Picker */}
              {countryPresets.length > 0 && (
                <div>
                  <label className="block text-[10px] text-[#8C8A7D] uppercase font-bold mb-1">
                    Choose Curated Country Image Preset
                  </label>
                  <select
                    value={formState.imageUrl || ''}
                    onChange={(e) => setFormState({ ...formState, imageUrl: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E3DB] bg-neutral-50 font-sans"
                  >
                    {countryPresets.map((p, pIdx) => (
                      <option key={pIdx} value={p.url}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Custom Image URL (Direct Override) */}
              <div>
                <label className="block text-[10px] text-[#8C8A7D] uppercase font-bold mb-1">
                  Image Path / Direct URL
                </label>
                <input
                  type="text"
                  value={formState.imageUrl || ''}
                  onChange={(e) => setFormState({ ...formState, imageUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E3DB] font-mono text-xs"
                  placeholder="https://... or /assets/countries/..."
                />
              </div>

              {/* Image Preview inside Modal */}
              {formState.imageUrl && (
                <div className="w-full h-24 rounded-xl overflow-hidden bg-[#23251E] border border-[#E5E3DB]">
                  <img
                    key={`modal-${selectedCountry}-${formState.imageUrl}`}
                    src={getOptimizedImageUrl(formState.imageUrl) || STUDIO_NEUTRAL_MEDIA.landscapeCard}
                    alt="Preview"
                    onError={(e) => applyNeutralCarouselImageFallback(e.currentTarget)}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>

            {/* Modal Action Buttons */}
            <div className="pt-3 border-t border-[#E5E3DB] flex items-center justify-end gap-2.5 font-mono text-xs">
              <button
                type="button"
                onClick={() => {
                  setEditingSlide(null);
                  setIsAddingNew(false);
                }}
                className="px-4 py-2 rounded-xl border border-[#E5E3DB] text-[#8C8A7D] hover:bg-neutral-50 cursor-pointer font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveForm}
                className="px-5 py-2 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-bold cursor-pointer shadow-xs"
              >
                Save to Local Draft
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
