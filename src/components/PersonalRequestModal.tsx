import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  X,
  AlertCircle,
  CheckCircle2,
  Eye,
  ShieldCheck,
  Loader2,
  Sparkles,
  ChevronDown,
  Check,
  RefreshCw,
} from 'lucide-react';
import {
  createPersonalRequest,
  fetchPersonalRequestConfig,
  getPersonalRequestsUiCopy,
  parsePartySizeInput,
  PersonalRequestCategory,
  PersonalRequestConfig,
  sanitizePartySizeInput,
  saveVisitorPersonalRequestRef,
  screenForContactDetails,
  selectDefaultPersonalRequestLanguageId,
} from '../lib/personalRequestsApi';
import { CompanionHelpButton } from './travellersCompanion/CompanionHelpButton';
import { resolveAuthorizedVisitorPushExternalId } from '../lib/partnerBadgeStorage';

interface PersonalRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  countryCode: string;
  countryName: string;
  language: string;
  onOpenPlanner?: () => void;
}

const CATEGORIES: Array<{ id: PersonalRequestCategory; label: string }> = [
  { id: 'culture_heritage', label: 'Culture & Heritage' },
  { id: 'nature_outdoor', label: 'Nature & Outdoors' },
  { id: 'gastronomy_wine', label: 'Gastronomy & Wine' },
  { id: 'wellness_medical', label: 'Wellness & Medical' },
  { id: 'transfer_logistics', label: 'Private Transfer & Logistics' },
  { id: 'other', label: 'Other Bespoke Request' },
];

type DropdownKey = 'region' | 'language' | 'budgetScope' | 'category';

interface InlineSelectOption {
  value: string;
  label: string;
}

interface InlineSelectFieldProps {
  value: string;
  options: InlineSelectOption[];
  placeholder: string;
  isOpen: boolean;
  onToggle: () => void;
  onSelect: (val: string) => void;
  ariaLabel: string;
  testId?: string;
  compact?: boolean;
  disabled?: boolean;
}

const InlineSelectField: React.FC<InlineSelectFieldProps> = ({
  value,
  options,
  placeholder,
  isOpen,
  onToggle,
  onSelect,
  ariaLabel,
  testId,
  compact = false,
  disabled = false,
}) => {
  const selectedOpt = options.find((opt) => opt.value === value);
  return (
    <div className="w-full">
      <button
        type="button"
        disabled={disabled}
        onClick={onToggle}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        data-testid={testId}
        className={`w-full min-h-[44px] ${
          compact ? 'px-2.5 text-[12.5px]' : 'px-3.5 text-[14px]'
        } rounded-xl bg-white border ${
          isOpen ? 'border-[#800020] ring-1 ring-[#800020]/20' : 'border-[#D8D3C8]'
        } text-[#2D3025] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        <span className={`truncate ${selectedOpt ? 'text-[#2D3025] font-medium' : 'text-[#6E6C63]'}`}>
          {selectedOpt ? selectedOpt.label : placeholder}
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-[#5C5A52] transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#800020]' : ''
          }`}
        />
      </button>

      {isOpen && options.length > 0 && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          data-testid={testId ? `${testId}-listbox` : undefined}
          className="mt-1.5 max-h-[220px] overflow-y-auto rounded-xl border border-[#D8D3C8] bg-white shadow-lg divide-y divide-[#F0EDE6]"
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value || '__empty__'}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => onSelect(opt.value)}
                className={`w-full min-h-[44px] px-3.5 py-2 text-left flex items-center justify-between gap-2 ${
                  compact ? 'text-[13px]' : 'text-[14px]'
                } cursor-pointer transition-colors ${
                  selected
                    ? 'bg-[#800020]/8 text-[#800020] font-semibold'
                    : 'text-[#2D3025] hover:bg-[#FAF9F5]'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {selected && <Check size={16} className="shrink-0 text-[#800020]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const PersonalRequestModal: React.FC<PersonalRequestModalProps> = ({
  isOpen,
  onClose,
  countryCode,
  countryName,
  language,
  onOpenPlanner,
}) => {
  const copy = useMemo(() => getPersonalRequestsUiCopy(language), [language]);
  const [config, setConfig] = useState<PersonalRequestConfig | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(false);

  const [step, setStep] = useState<'form' | 'preview' | 'done'>('form');
  const [destination, setDestination] = useState('');
  const [serviceAreaId, setServiceAreaId] = useState<string>('');
  const [preferredDate, setPreferredDate] = useState('');
  const [alternativeDate, setAlternativeDate] = useState('');
  const [durationLabel, setDurationLabel] = useState('');
  const [partySizeInput, setPartySizeInput] = useState<string>('2');
  const [languageId, setLanguageId] = useState<string>('');
  const [budgetAmount, setBudgetAmount] = useState<string>('');
  const [budgetScope, setBudgetScope] = useState<'total' | 'per_person'>('total');
  const [category, setCategory] = useState<string>('');
  const [description, setDescription] = useState('');
  const [preferredName, setPreferredName] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdRefCode, setCreatedRefCode] = useState<string | null>(null);
  const [openDropdown, setOpenDropdown] = useState<DropdownKey | null>(null);

  const loadConfig = useCallback(async () => {
    setLoadingConfig(true);
    setErrorMsg(null);
    const res = await fetchPersonalRequestConfig(countryCode);
    setConfig(res);
    setLoadingConfig(false);
    if (res.languages?.length) {
      setLanguageId((prev) => {
        if (prev && res.languages.some((l) => l.id === prev)) return prev;
        return selectDefaultPersonalRequestLanguageId(res.languages, language);
      });
    }
  }, [countryCode, language]);

  useEffect(() => {
    if (!isOpen) {
      setOpenDropdown(null);
      return;
    }
    let active = true;
    setLoadingConfig(true);
    setErrorMsg(null);
    setStep('form');
    setOpenDropdown(null);
    fetchPersonalRequestConfig(countryCode).then((res) => {
      if (!active) return;
      setConfig(res);
      setLoadingConfig(false);
      if (res.languages?.length) {
        const defaultId = selectDefaultPersonalRequestLanguageId(res.languages, language);
        if (defaultId) setLanguageId(defaultId);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, countryCode, language]);

  useEffect(() => {
    if (!isOpen || !openDropdown) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDropdown(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, openDropdown]);

  if (!isOpen) return null;

  const minDateStr = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const destScreen = screenForContactDetails(destination);
  const descScreen = screenForContactDetails(description);

  const selectedLanguageName =
    config?.languages.find((l) => l.id === languageId)?.name || language.toUpperCase();
  const selectedRegionName =
    config?.service_areas.find((a) => a.id === serviceAreaId)?.name || null;

  const parsedPartySize = parsePartySizeInput(partySizeInput, 1, 50);

  const validateForm = (): string | null => {
    if (destination.trim().length < 2) return 'Please enter a destination or locality.';
    if (destScreen.blocked) return destScreen.reason || 'Contact details are not allowed in destination.';
    if (!preferredDate) return 'Please choose a preferred date.';
    if (new Date(`${preferredDate}T12:00:00Z`).getTime() <= Date.now()) {
      return 'Preferred date must be in the future.';
    }
    if (parsedPartySize === null) return 'Please enter the number of people (1–50).';
    if (!languageId) return 'Please select a preferred language.';
    if (description.trim().length < 10) return 'Please describe your request (at least 10 characters).';
    if (description.trim().length > 500) return 'Description must be 500 characters or fewer.';
    if (descScreen.blocked) return descScreen.reason || 'Contact details are not allowed in description.';
    return null;
  };

  const handleGoPreview = (e: React.FormEvent) => {
    e.preventDefault();
    setOpenDropdown(null);
    const err = validateForm();
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg(null);
    setStep('preview');
  };

  const handlePublish = async () => {
    if (parsedPartySize === null) {
      setErrorMsg('Please enter the number of people (1–50).');
      setStep('form');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const clientRequestId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : undefined;
      const authorizedPushExternalId = resolveAuthorizedVisitorPushExternalId(countryCode);
      const res = await createPersonalRequest({
        country_code: countryCode,
        service_area_id: serviceAreaId || null,
        destination_label: destination.trim(),
        preferred_date: `${preferredDate}T10:00:00.000Z`,
        alternative_date: alternativeDate ? `${alternativeDate}T10:00:00.000Z` : null,
        duration_label: durationLabel.trim() || null,
        party_size: parsedPartySize,
        preferred_language_id: languageId,
        budget_amount: budgetAmount.trim() ? Math.max(1, Math.round(Number(budgetAmount))) : null,
        budget_currency: 'EUR',
        budget_scope: budgetAmount.trim() ? budgetScope : null,
        experience_category: (category as PersonalRequestCategory) || null,
        description: description.trim(),
        visitor_preferred_name: preferredName.trim() || null,
        ...(authorizedPushExternalId ? { visitor_external_id: authorizedPushExternalId } : {}),
        client_request_id: clientRequestId,
      });

      if (!res?.success || !res?.request_id || !res?.raw_recovery_token) {
        setErrorMsg(res?.message || 'Unable to publish request right now.');
        setStep('form');
        return;
      }

      saveVisitorPersonalRequestRef({
        requestId: res.request_id,
        referenceCode: res.public_reference_code,
        rawToken: res.raw_recovery_token,
        countryCode: countryCode.toUpperCase(),
        destinationLabel: destination.trim(),
        createdAt: new Date().toISOString(),
      });

      setCreatedRefCode(res.public_reference_code);
      setStep('done');
    } catch {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[220] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={copy.modalTitle}
      data-testid="personal-request-modal"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] max-h-[90vh] overflow-y-auto bg-[#FAF9F5] border border-[#E2DFD6] rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 shadow-2xl space-y-4 text-[#2D3025]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E2DFD6] pb-3.5">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#800020] font-bold">
              <Sparkles size={12} />
              <span>{countryName}</span>
            </div>
            <h3 className="font-serif text-[22px] font-bold text-[#2D3025] leading-tight mt-0.5">
              {copy.modalTitle}
            </h3>
            <p className="text-[13px] text-[#5C5A52] mt-1 leading-snug">{copy.modalSubtitle}</p>
          </div>
          <div className="flex items-center gap-0.5 -mr-1.5 shrink-0">
            <CompanionHelpButton context="personal_requests" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-[#EFECE4] text-[#5C5A52] cursor-pointer shrink-0"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {loadingConfig ? (
          <div className="py-10 flex items-center justify-center gap-2 text-[13px] text-[#5C5A52]">
            <Loader2 size={18} className="animate-spin text-[#800020]" />
            <span>Loading...</span>
          </div>
        ) : step === 'done' ? (
          <div className="py-4 space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 size={24} />
            </div>
            <div className="space-y-1.5">
              <h4 className="font-serif text-[20px] font-bold text-[#2D3025]">{copy.submittedTitle}</h4>
              {createdRefCode && (
                <p className="font-mono text-[13px] font-bold text-[#800020] tracking-wider">
                  {createdRefCode}
                </p>
              )}
              <p className="text-[13.5px] text-[#5C5A52] leading-relaxed">{copy.submittedBody}</p>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              {onOpenPlanner && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPlanner();
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-[#800020] hover:bg-[#660019] text-white font-semibold text-[14.5px] cursor-pointer"
                >
                  {copy.openPlanner}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] rounded-xl border border-[#D8D3C8] bg-white text-[#2D3025] font-semibold text-[14px] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        ) : step === 'preview' ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[12px] font-mono uppercase tracking-wider font-bold text-[#800020]">
              <Eye size={14} />
              <span>{copy.previewHeading}</span>
            </div>

            {/* Anonymous Whiteboard Card Preview */}
            <div className="bg-white border border-[#D8D3C8] rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-[12px] font-mono text-[#5C5A52]">
                <span className="font-bold text-[#2D3025]">
                  {destination.trim()}
                  {selectedRegionName ? ` · ${selectedRegionName}` : ''}
                </span>
                <span>{countryCode.toUpperCase()}</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[#4A4942]">
                <span>Date: <strong>{preferredDate}</strong></span>
                {alternativeDate && <span>Alt: {alternativeDate}</span>}
                <span>Guests: <strong>{parsedPartySize ?? partySizeInput}</strong></span>
                <span>Language: <strong>{selectedLanguageName}</strong></span>
                {durationLabel.trim() && <span>Duration: {durationLabel.trim()}</span>}
                {budgetAmount.trim() && (
                  <span>
                    Budget: <strong>€{budgetAmount}</strong> ({budgetScope === 'per_person' ? copy.budgetPerPerson : copy.budgetTotal})
                  </span>
                )}
              </div>
              <p className="text-[14px] text-[#2D3025] leading-relaxed pt-1 border-t border-[#F0EDE6]">
                {description.trim()}
              </p>
            </div>

            {/* Mandatory Privacy Notice */}
            <div className="bg-[#FFF9ED] border border-[#E8D5A7] rounded-xl p-3.5 flex items-start gap-2.5 text-[12.5px] text-[#4A3B1C] leading-relaxed">
              <ShieldCheck size={18} className="text-[#800020] shrink-0 mt-0.5" />
              <p>{copy.privacyNotice}</p>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 text-[13px] text-[#800020] bg-[#800020]/5 border border-[#800020]/20 rounded-xl p-3">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep('form')}
                disabled={submitting}
                className="min-h-[48px] px-4 rounded-xl border border-[#D8D3C8] bg-white text-[#2D3025] font-semibold text-[14px] cursor-pointer"
              >
                {copy.backToEdit}
              </button>
              <button
                type="button"
                onClick={handlePublish}
                disabled={submitting}
                data-testid="personal-request-publish-btn"
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#800020] hover:bg-[#660019] text-white font-semibold text-[14.5px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {submitting && <Loader2 size={16} className="animate-spin" />}
                <span>{copy.publishButton}</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleGoPreview} className="space-y-3.5">
            {/* Destination / Locality */}
            <div className="space-y-1">
              <label className="text-[13px] font-semibold text-[#2D3025] block">
                {copy.destinationLabel} *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder={copy.destinationPlaceholder}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#D8D3C8] text-[14.5px] text-[#2D3025] focus:outline-none focus:border-[#800020]"
              />
            </div>

            {/* Region (optional, dynamic from service_areas) */}
            {config?.service_areas && config.service_areas.length > 0 && (
              <div className="space-y-1">
                <label className="text-[13px] font-semibold text-[#2D3025] block">
                  {copy.regionLabel}{' '}
                  <span className="text-[#6E6C63] font-normal">({copy.optionalTag})</span>
                </label>
                <InlineSelectField
                  value={serviceAreaId}
                  options={[
                    { value: '', label: copy.allRegions },
                    ...config.service_areas.map((sa) => ({ value: sa.id, label: sa.name })),
                  ]}
                  placeholder={copy.allRegions}
                  isOpen={openDropdown === 'region'}
                  onToggle={() => setOpenDropdown((cur) => (cur === 'region' ? null : 'region'))}
                  onSelect={(val) => {
                    setServiceAreaId(val);
                    setOpenDropdown(null);
                  }}
                  ariaLabel={copy.regionLabel}
                  testId="personal-request-region-select"
                />
              </div>
            )}

            {/* Preferred Date & Party Size */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[13px] font-semibold text-[#2D3025] block">
                  {copy.preferredDateLabel} *
                </label>
                <input
                  type="date"
                  required
                  min={minDateStr}
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#D8D3C8] text-[14px] text-[#2D3025]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[13px] font-semibold text-[#2D3025] block">
                  {copy.partySizeLabel} *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  enterKeyHint="next"
                  required
                  placeholder="2"
                  aria-label={copy.partySizeLabel}
                  data-testid="personal-request-party-size-input"
                  value={partySizeInput}
                  onChange={(e) => {
                    setPartySizeInput(sanitizePartySizeInput(e.target.value, 2));
                    setErrorMsg(null);
                  }}
                  onBlur={() => {
                    const parsed = parsePartySizeInput(partySizeInput, 1, 50);
                    if (parsed !== null) setPartySizeInput(String(parsed));
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#D8D3C8] text-[16px] sm:text-[14px] text-[#2D3025] tabular-nums focus:outline-none focus:border-[#800020]"
                />
              </div>
            </div>

            {/* Preferred Language */}
            <div className="space-y-1">
              <label className="text-[13px] font-semibold text-[#2D3025] block">
                {copy.languageLabel} *
              </label>
              {config?.languages && config.languages.length > 0 ? (
                <InlineSelectField
                  value={languageId}
                  options={config.languages.map((l) => ({ value: l.id, label: l.name }))}
                  placeholder={copy.languageLabel}
                  isOpen={openDropdown === 'language'}
                  onToggle={() => setOpenDropdown((cur) => (cur === 'language' ? null : 'language'))}
                  onSelect={(val) => {
                    setLanguageId(val);
                    setOpenDropdown(null);
                    setErrorMsg(null);
                  }}
                  ariaLabel={copy.languageLabel}
                  testId="personal-request-language-select"
                />
              ) : (
                <div className="rounded-xl border border-[#800020]/25 bg-[#800020]/5 p-3 flex items-center justify-between gap-2 text-[13px] text-[#800020]">
                  <span>Unable to load language list.</span>
                  <button
                    type="button"
                    onClick={() => loadConfig()}
                    className="min-h-[36px] px-3 rounded-lg bg-white border border-[#800020]/30 text-[#800020] font-semibold text-[12.5px] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <RefreshCw size={13} />
                    <span>{copy.refreshLabel}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Short Description */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[13px] font-semibold text-[#2D3025]">
                  {copy.descriptionLabel} *
                </label>
                <span className="text-[11.5px] font-mono text-[#6E6C63]">{description.length}/500</span>
              </div>
              <textarea
                required
                rows={4}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={copy.descriptionPlaceholder}
                className="w-full p-3 rounded-xl bg-white border border-[#D8D3C8] text-[14px] text-[#2D3025] leading-relaxed focus:outline-none focus:border-[#800020]"
              />
              {(descScreen.blocked || destScreen.blocked) && (
                <p className="text-[12.5px] text-[#800020] flex items-start gap-1.5">
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <span>{descScreen.reason || destScreen.reason}</span>
                </p>
              )}
            </div>

            {/* Optional Details Grid */}
            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[#ECE9E0]">
              <div className="space-y-1">
                <label className="text-[12.5px] font-semibold text-[#4A4942] block">
                  {copy.altDateLabel} ({copy.optionalTag})
                </label>
                <input
                  type="date"
                  min={minDateStr}
                  value={alternativeDate}
                  onChange={(e) => setAlternativeDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#D8D3C8] text-[13.5px]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[12.5px] font-semibold text-[#4A4942] block">
                  {copy.durationLabel} ({copy.optionalTag})
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={durationLabel}
                  onChange={(e) => setDurationLabel(e.target.value)}
                  placeholder={copy.durationPlaceholder}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#D8D3C8] text-[13.5px]"
                />
              </div>
            </div>

            {/* Optional Budget & Category */}
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[12.5px] font-semibold text-[#4A4942] block">
                  {copy.budgetLabel}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1}
                    placeholder="EUR"
                    value={budgetAmount}
                    onChange={(e) => setBudgetAmount(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#D8D3C8] text-[13.5px]"
                  />
                  <InlineSelectField
                    value={budgetScope}
                    options={[
                      { value: 'total', label: copy.budgetTotal },
                      { value: 'per_person', label: copy.budgetPerPerson },
                    ]}
                    placeholder={copy.budgetTotal}
                    isOpen={openDropdown === 'budgetScope'}
                    onToggle={() => setOpenDropdown((cur) => (cur === 'budgetScope' ? null : 'budgetScope'))}
                    onSelect={(val) => {
                      setBudgetScope(val as 'total' | 'per_person');
                      setOpenDropdown(null);
                    }}
                    ariaLabel={copy.budgetLabel}
                    testId="personal-request-budget-scope-select"
                    compact
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[12.5px] font-semibold text-[#4A4942] block">
                  {copy.categoryLabel}
                </label>
                <InlineSelectField
                  value={category}
                  options={[
                    { value: '', label: copy.optionalTag },
                    ...CATEGORIES.map((c) => ({ value: c.id, label: c.label })),
                  ]}
                  placeholder={copy.optionalTag}
                  isOpen={openDropdown === 'category'}
                  onToggle={() => setOpenDropdown((cur) => (cur === 'category' ? null : 'category'))}
                  onSelect={(val) => {
                    setCategory(val);
                    setOpenDropdown(null);
                  }}
                  ariaLabel={copy.categoryLabel}
                  testId="personal-request-category-select"
                />
              </div>
            </div>

            {/* Private Preferred Name */}
            <div className="space-y-3 pt-2 border-t border-[#ECE9E0]">
              <div className="space-y-1">
                <label className="text-[12.5px] font-semibold text-[#2D3025] block">
                  {copy.preferredNameLabel}{' '}
                  <span className="text-[#6E6C63] font-normal">({copy.optionalTag})</span>
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={preferredName}
                  onChange={(e) => setPreferredName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#D8D3C8] text-[14px]"
                />
                <p className="text-[11.5px] text-[#6E6C63]">{copy.preferredNameHint}</p>
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 text-[13px] text-[#800020] bg-[#800020]/5 border border-[#800020]/20 rounded-xl p-3">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={destScreen.blocked || descScreen.blocked}
              data-testid="personal-request-preview-btn"
              className="w-full min-h-[48px] rounded-xl bg-[#800020] hover:bg-[#660019] text-white font-semibold text-[14.5px] cursor-pointer disabled:opacity-50"
            >
              {copy.previewButton}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
