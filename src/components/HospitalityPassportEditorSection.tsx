/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — CONDITIONAL HOSPITALITY PASSPORT EDITOR (GATE 3B)
 *
 * Mounted inside PartnersScreen ONLY for Organisation partners.
 * - Non-hospitality organisations and individual partners experience zero extra complexity.
 * - Standalone day spas (property_category === 'spa_wellness') hide hotel star ratings
 *   and accommodation categories automatically.
 * - Strictly separates editable Draft from Studio-Approved (Published) hospitality data.
 * - Enforces maximum 4 private property photographs uploaded to <partnerId>/hospitality/.
 */

import React, { useRef, useState } from 'react';
import { Building2, CheckCircle2, ImagePlus, Trash2, AlertCircle } from 'lucide-react';
import {
  HOSPITALITY_FACILITIES,
  MAX_HOSPITALITY_PHOTOS,
  PROPERTY_CATEGORIES,
  STAR_CLASSIFICATIONS,
  type HospitalityProfileDraft,
  type HospitalityVerificationStatus,
  type PropertyCategory,
  type StarClassification,
  createEmptyHospitalityProfileDraft,
  getPrivateEscapesCopy,
  isStandaloneSpaCategory,
  normalizeSupportedLang,
} from '../lib/privateEscapesConfig';
import { uploadPartnerHospitalityPhoto } from '../lib/privateEscapesApi';
import {
  isUno1PrivateEscapesDemoActive,
  resetPrivateEscapesDemoStore,
  resolveDemoHospitalityPhotoPreviewUrl,
} from '../lib/privateEscapesDemoAdapter';

interface HospitalityPassportEditorSectionProps {
  language?: string;
  partnerId?: string | null;
  countryCode?: string | null;
  draft: HospitalityProfileDraft | null;
  published: HospitalityProfileDraft | null;
  verificationStatus: HospitalityVerificationStatus;
  fallbackPhone?: string | null;
  fallbackEmail?: string | null;
  fallbackWebsite?: string | null;
  onChange: (nextDraft: HospitalityProfileDraft | null) => void;
  /** Optional isolated photo upload handler (for offline demonstration harness) */
  onCustomPhotoUpload?: (file: File) => Promise<{ success: boolean; photoPath?: string; previewUrl?: string | null; error?: string }>;
}

export function HospitalityPassportEditorSection({
  language = 'en',
  partnerId,
  countryCode = 'RS',
  draft,
  published,
  verificationStatus,
  fallbackPhone,
  fallbackEmail,
  fallbackWebsite,
  onChange,
  onCustomPhotoUpload,
}: HospitalityPassportEditorSectionProps) {
  const lang = normalizeSupportedLang(language);
  const copy = getPrivateEscapesCopy(lang);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [localPhotoPreviews, setLocalPhotoPreviews] = useState<Record<string, string>>({});

  const isEnabled = Boolean(draft?.enabled);
  const activeDraft: HospitalityProfileDraft =
    draft || createEmptyHospitalityProfileDraft(fallbackEmail, fallbackPhone, fallbackWebsite);
  const isDaySpa = isStandaloneSpaCategory(activeDraft.property_category);

  const handleToggleEnabled = (checked: boolean) => {
    setUploadError(null);
    if (!checked) {
      onChange(null);
      return;
    }
    const base = draft || published || createEmptyHospitalityProfileDraft(fallbackEmail, fallbackPhone, fallbackWebsite);
    onChange({
      ...base,
      enabled: true,
      reservation_phone: base.reservation_phone || fallbackPhone || null,
      reservation_email: base.reservation_email || fallbackEmail || null,
      official_website:
        base.official_website || (fallbackWebsite && /^https:\/\//i.test(fallbackWebsite) ? fallbackWebsite : null),
    });
  };

  const patchDraft = (patch: Partial<HospitalityProfileDraft>) => {
    const next: HospitalityProfileDraft = {
      ...activeDraft,
      enabled: true,
      ...patch,
    };
    if (isStandaloneSpaCategory(next.property_category)) {
      next.star_classification = 'boutique_unrated';
      next.accommodation_categories = [];
    }
    onChange(next);
  };

  const toggleFacility = (code: string) => {
    const exists = activeDraft.facilities.includes(code);
    const next = exists
      ? activeDraft.facilities.filter((f) => f !== code)
      : [...activeDraft.facilities, code].slice(0, 12);
    patchDraft({ facilities: next });
  };

  const handleAccommodationsTextChange = (text: string) => {
    const items = text
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
      .slice(0, 8);
    patchDraft({ accommodation_categories: items });
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);

    if (activeDraft.property_photo_paths.length >= MAX_HOSPITALITY_PHOTOS) {
      setUploadError(`Maximum ${MAX_HOSPITALITY_PHOTOS} private property photographs allowed.`);
      return;
    }

    setUploadingPhoto(true);
    try {
      const res = onCustomPhotoUpload
        ? await onCustomPhotoUpload(file)
        : await uploadPartnerHospitalityPhoto(file, { partnerId, countryCode });
      if (!res.success || !res.photoPath) {
        setUploadError(res.error || 'Could not upload property photograph.');
        return;
      }
      if (res.previewUrl) {
        setLocalPhotoPreviews((prev) => ({ ...prev, [res.photoPath!]: res.previewUrl! }));
      }
      patchDraft({
        property_photo_paths: [...activeDraft.property_photo_paths, res.photoPath].slice(0, MAX_HOSPITALITY_PHOTOS),
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const removePhoto = (pathToRemove: string) => {
    patchDraft({
      property_photo_paths: activeDraft.property_photo_paths.filter((p) => p !== pathToRemove),
    });
  };

  const isProfileComplete =
    (verificationStatus === 'profile_complete' || verificationStatus === 'verified') &&
    Boolean(published);
  const isSuspended = verificationStatus === 'suspended';
  const statusText = isProfileComplete
    ? copy.passportProfileCompleteBadge
    : copy.verificationStatuses[verificationStatus] || verificationStatus;
  const isDevDemo = import.meta.env.DEV && isUno1PrivateEscapesDemoActive(partnerId, countryCode);

  return (
    <section
      data-testid="hospitality-passport-section"
      className="bg-[#FAF9F5] border border-[#2D3025]/15 rounded-2xl p-4 sm:p-5 space-y-4 text-[#2D3025]"
    >
      {import.meta.env.DEV && isDevDemo && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F3EFE6] border border-[#800020]/25 text-[11px] text-[#2D3025]">
          <span>
            <strong className="text-[#800020]">DEV DEMO</strong> · UNO1 Vila Breza Wellness Hotel (synthetic local portfolio, zero live writes)
          </span>
          <button
            type="button"
            data-testid="reset-hospitality-demo-btn"
            onClick={() => {
              if (!import.meta.env.DEV) return;
              const reset = resetPrivateEscapesDemoStore();
              onChange(reset.hospitalityProfileDraft);
            }}
            className="px-2.5 py-1 rounded-lg bg-white border border-[#800020]/30 text-[#800020] font-medium hover:bg-[#800020]/5 cursor-pointer"
          >
            Reset demo data
          </button>
        </div>
      )}
      {/* Header & Profile Completion Status */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#2D3025]/10">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#800020] shrink-0" />
            <h4 className="font-serif text-base font-semibold text-[#2D3025]">
              {copy.passportSectionTitle}
            </h4>
          </div>
          <p className="text-xs text-[#2D3025]/70">{copy.passportSectionSubtitle}</p>
        </div>
        {isProfileComplete ? (
          <span
            data-testid="hospitality-profile-complete-badge"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EDF5EF] border border-[#2E6B42]/25 text-[#1F4E2F] text-xs font-semibold"
          >
            {copy.passportProfileCompleteBadge}
          </span>
        ) : verificationStatus !== 'not_applicable' ? (
          <span
            data-testid="hospitality-verification-status"
            className={`text-xs font-medium ${
              isSuspended ? 'text-[#800020] font-semibold' : 'text-[#2D3025]/70'
            }`}
          >
            {statusText}
          </span>
        ) : null}
      </div>

      {/* Explicit Studio Suspension Warning */}
      {isSuspended && (
        <div
          data-testid="hospitality-suspended-banner"
          role="alert"
          className="px-3.5 py-2.5 rounded-xl bg-[#800020]/8 border border-[#800020]/30 text-xs text-[#800020] font-medium"
        >
          {copy.passportSuspendedNotice}
        </div>
      )}

      {/* Opt-in Toggle (Zero Complexity for Non-Hospitality Organisations) */}
      <label className="flex items-start gap-3 min-h-[44px] cursor-pointer select-none">
        <input
          type="checkbox"
          data-testid="hospitality-passport-toggle"
          checked={isEnabled}
          disabled={isSuspended}
          onChange={(e) => handleToggleEnabled(e.target.checked)}
          className="mt-1 h-5 w-5 accent-[#800020] rounded shrink-0"
        />
        <span className="space-y-0.5">
          <span className="block text-sm font-medium text-[#2D3025]">{copy.passportEnableToggle}</span>
          <span className="block text-xs text-[#2D3025]/65">{copy.passportEnableHint}</span>
        </span>
      </label>

      {isEnabled && (
        <div className="space-y-4 pt-1">
          {/* Private Disclosure Notice */}
          <p className="text-xs text-[#2D3025]/75 bg-[#F3EFE6] px-3.5 py-2.5 rounded-xl">
            {copy.passportDraftVsApprovedNote}
          </p>

          {/* Property Category */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#2D3025]/85">
              {copy.passportPropertyCategoryLabel}
            </label>
            <select
              data-testid="hospitality-property-category"
              value={activeDraft.property_category}
              onChange={(e) => patchDraft({ property_category: e.target.value as PropertyCategory })}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#2D3025]/20 text-sm text-[#2D3025] focus:outline-none focus:border-[#800020]"
            >
              {PROPERTY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {copy.propertyCategories[cat]}
                </option>
              ))}
            </select>
          </div>

          {/* Conditional Hotel-Only Fields vs Standalone Spa Notice */}
          {isDaySpa ? (
            <div
              data-testid="standalone-spa-notice"
              className="px-3.5 py-2.5 rounded-xl bg-white border border-[#2D3025]/15 text-xs text-[#2D3025]/80"
            >
              {copy.passportStandaloneSpaNotice}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#2D3025]/85">
                  {copy.passportClassificationLabel}
                </label>
                <select
                  data-testid="hospitality-star-classification"
                  value={activeDraft.star_classification || 'boutique_unrated'}
                  onChange={(e) => patchDraft({ star_classification: e.target.value as StarClassification })}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#2D3025]/20 text-sm text-[#2D3025] focus:outline-none focus:border-[#800020]"
                >
                  {STAR_CLASSIFICATIONS.map((star) => (
                    <option key={star} value={star}>
                      {copy.starClassifications[star]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#2D3025]/85">
                  {copy.passportAccommodationLabel}
                </label>
                <input
                  type="text"
                  data-testid="hospitality-accommodations"
                  defaultValue={(activeDraft.accommodation_categories || []).join(', ')}
                  onBlur={(e) => handleAccommodationsTextChange(e.target.value)}
                  placeholder={copy.passportAccommodationPlaceholder}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#2D3025]/20 text-sm text-[#2D3025] focus:outline-none focus:border-[#800020]"
                />
              </div>
            </div>
          )}

          {/* Facilities Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#2D3025]/85">
              {copy.passportFacilitiesLabel}
            </label>
            <div className="flex flex-wrap gap-2">
              {HOSPITALITY_FACILITIES.map((code) => {
                const selected = activeDraft.facilities.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => toggleFacility(code)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border cursor-pointer ${
                      selected
                        ? 'bg-[#800020] text-[#FAF9F5] border-[#800020]'
                        : 'bg-white text-[#2D3025] border-[#2D3025]/20 hover:border-[#800020]/50'
                    }`}
                  >
                    {copy.facilities[code] || code}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reservation Desk Contact & Official Website (reusing/prefilling Passport values) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#2D3025]/85">
                {copy.passportReservationPhoneLabel}
              </label>
              <input
                type="tel"
                data-testid="hospitality-reservation-phone"
                value={activeDraft.reservation_phone || ''}
                onChange={(e) => patchDraft({ reservation_phone: e.target.value.trim() || null })}
                placeholder="+381 21 555 0199"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#2D3025]/20 text-sm text-[#2D3025] focus:outline-none focus:border-[#800020]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#2D3025]/85">
                {copy.passportReservationEmailLabel}
              </label>
              <input
                type="email"
                data-testid="hospitality-reservation-email"
                value={activeDraft.reservation_email || ''}
                onChange={(e) => patchDraft({ reservation_email: e.target.value.trim() || null })}
                placeholder="reservations@property.rs"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#2D3025]/20 text-sm text-[#2D3025] focus:outline-none focus:border-[#800020]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#2D3025]/85">
              {copy.passportWebsiteLabel}
            </label>
            <input
              type="url"
              data-testid="hospitality-official-website"
              value={activeDraft.official_website || ''}
              onChange={(e) => patchDraft({ official_website: e.target.value.trim() || null })}
              placeholder="https://www.property.rs"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#2D3025]/20 text-sm text-[#2D3025] focus:outline-none focus:border-[#800020]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#2D3025]/85">
              {copy.passportInstructionsLabel}
            </label>
            <textarea
              rows={2}
              maxLength={300}
              data-testid="hospitality-reservation-instructions"
              value={activeDraft.reservation_instructions || ''}
              onChange={(e) => patchDraft({ reservation_instructions: e.target.value || null })}
              placeholder={copy.passportInstructionsPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#2D3025]/20 text-sm text-[#2D3025] focus:outline-none focus:border-[#800020]"
            />
          </div>

          {/* Private Property Photographs (Max 4) */}
          <div className="space-y-2.5 pt-2 border-t border-[#2D3025]/10">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#2D3025]/85">
                  {copy.passportPhotosLabel} ({activeDraft.property_photo_paths.length}/{MAX_HOSPITALITY_PHOTOS})
                </p>
                <p className="text-[11px] text-[#2D3025]/65 mt-0.5">{copy.passportPhotosHint}</p>
              </div>
              {activeDraft.property_photo_paths.length < MAX_HOSPITALITY_PHOTOS && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleUploadFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#800020]/40 text-[#800020] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#800020]/5 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>{uploadingPhoto ? '...' : copy.passportUploadPhotoBtn}</span>
                  </button>
                </>
              )}
            </div>

            {uploadError && (
              <div className="flex items-center gap-2 text-xs text-[#800020] bg-[#800020]/5 px-3 py-2 rounded-lg">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {activeDraft.property_photo_paths.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5">
                {activeDraft.property_photo_paths.map((photoPath, idx) => {
                  const previewUrl =
                    localPhotoPreviews[photoPath] ||
                    (import.meta.env.DEV && isDevDemo ? resolveDemoHospitalityPhotoPreviewUrl(photoPath) : null);
                  const fileLabel = photoPath.split('/').pop() || `Photo ${idx + 1}`;
                  return (
                    <div
                      key={photoPath}
                      className="bg-white border border-[#2D3025]/15 rounded-xl p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {previewUrl ? (
                          <img
                            src={previewUrl}
                            alt={fileLabel}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-[#F2EFE8] flex items-center justify-center text-xs font-medium text-[#2D3025]/65 shrink-0">
                            {idx + 1}/{MAX_HOSPITALITY_PHOTOS}
                          </div>
                        )}
                        <span className="text-xs text-[#2D3025] truncate">{fileLabel}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removePhoto(photoPath)}
                        aria-label={copy.passportRemovePhotoBtn}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#800020] hover:bg-[#800020]/5 rounded-lg cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Read-only Summary of Persisted Active Hospitality Profile */}
          {isProfileComplete && published && (
            <div
              data-testid="hospitality-profile-complete-summary"
              className="pt-3 border-t border-[#2D3025]/10 space-y-1"
            >
              <p className="text-xs font-semibold text-[#1F4E2F] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#2E6B42]" />
                <span>{copy.passportApprovedSummaryTitle}</span>
              </p>
              <p className="text-xs text-[#2D3025]/70">
                {copy.propertyCategories[published.property_category]}
                {!isStandaloneSpaCategory(published.property_category) && published.star_classification
                  ? ` · ${copy.starClassifications[published.star_classification]}`
                  : ''}
                {' · '}
                {published.property_photo_paths?.length || 0}/{MAX_HOSPITALITY_PHOTOS} photos
                {published.reservation_email ? ` · ${published.reservation_email}` : ''}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
